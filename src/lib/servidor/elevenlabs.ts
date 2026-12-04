/** ElevenLabs no servidor: a chave (ELEVENLABS_API_KEY) nunca vai para o navegador. */
import type { Palavra } from '../schema';
import { palavrasDosCaracteres } from '../voz';

const BASE = 'https://api.elevenlabs.io';
export const temElevenLabs = () => !!process.env.ELEVENLABS_API_KEY;

export class ErroVoz extends Error {
  constructor(msg: string, public status = 502) {
    super(msg);
  }
}

const cabecalho = () => ({ 'xi-api-key': process.env.ELEVENLABS_API_KEY ?? '' });

async function falha(r: Response, oque: string): Promise<never> {
  let detalhe = '';
  try {
    const j = (await r.json()) as { detail?: { message?: string; status?: string } | string };
    detalhe = typeof j.detail === 'string' ? j.detail : j.detail?.message ?? j.detail?.status ?? '';
  } catch {
    /* sem corpo */
  }
  if (r.status === 401) throw new ErroVoz('chave do ElevenLabs inválida (ELEVENLABS_API_KEY)');
  throw new ErroVoz(`${oque}: ElevenLabs respondeu ${r.status}${detalhe ? ` (${String(detalhe).slice(0, 140)})` : ''}`);
}

let vozPadrao: { id: string; nome: string } | null = null;

/** Voz usada: ELEVENLABS_VOICE_ID, ou a primeira voz da conta. */
async function escolherVoz(): Promise<{ id: string; nome: string }> {
  const fixa = process.env.ELEVENLABS_VOICE_ID;
  if (fixa) return { id: fixa, nome: process.env.ELEVENLABS_VOICE_NAME || fixa };
  if (vozPadrao) return vozPadrao;
  const r = await fetch(`${BASE}/v1/voices`, { headers: cabecalho() });
  if (!r.ok) await falha(r, 'listar vozes');
  const j = (await r.json()) as { voices?: { voice_id: string; name: string }[] };
  const v = j.voices?.[0];
  if (!v) throw new ErroVoz('a conta do ElevenLabs não tem nenhuma voz; defina ELEVENLABS_VOICE_ID', 400);
  vozPadrao = { id: v.voice_id, nome: v.name };
  return vozPadrao;
}

/** Texto → áudio MP3 + tempo de cada palavra (endpoint "with-timestamps"). */
export async function gerarVoz(texto: string): Promise<{ audio: string; palavras: Palavra[]; voz: string }> {
  const voz = await escolherVoz();
  const r = await fetch(`${BASE}/v1/text-to-speech/${encodeURIComponent(voz.id)}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { ...cabecalho(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: texto,
      model_id: process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2',
      voice_settings: { stability: 0.45, similarity_boost: 0.75, style: 0.2, use_speaker_boost: true },
    }),
  });
  if (!r.ok) await falha(r, 'gerar a voz');
  const j = (await r.json()) as {
    audio_base64: string;
    alignment: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] } | null;
  };
  const a = j.alignment;
  const palavras = a ? palavrasDosCaracteres(a.characters, a.character_start_times_seconds, a.character_end_times_seconds) : [];
  return { audio: j.audio_base64, palavras, voz: voz.nome };
}

/** Áudio enviado + texto → tempo de cada palavra (forced alignment). */
export async function alinharAudio(arquivo: Blob, nome: string, texto: string): Promise<Palavra[]> {
  const form = new FormData();
  form.append('file', arquivo, nome);
  form.append('text', texto);
  const r = await fetch(`${BASE}/v1/forced-alignment`, { method: 'POST', headers: cabecalho(), body: form });
  if (!r.ok) await falha(r, 'alinhar o áudio');
  const j = (await r.json()) as { words?: { text: string; start: number; end: number }[] };
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return (j.words ?? [])
    .filter((w) => w.text.trim())
    .map((w) => ({ palavra: w.text.trim(), inicio: r2(w.start), fim: r2(Math.max(w.end, w.start)) }));
}
