'use client';

/** Envio de arquivos para a biblioteca e prévia de som. */
import { apagarDoNavegador, duracaoDoAudio, ehLocal, guardarArquivo, lerDoNavegador, slug, urlParaTocar } from '@/lib/armazenamento';
import type { Palavra } from '@/lib/schema';
import { ajustarDuracao } from '@/lib/operacoes';
import { PERSONAGENS_EMBUTIDOS } from '@/remotion/personagens';
import { SONS, TRILHAS_EMBUTIDAS } from '@/lib/sons';
import { estimarPalavras } from '@/lib/voz';
import { useEditor } from './editor';
import { carregarServicos } from './montagem';

const st = () => useEditor.getState();

function idUnico(base: string, usados: string[]) {
  let id = base;
  for (let i = 2; usados.includes(id); i++) id = `${base}-${i}`;
  return id;
}

function anotar(acao: string) {
  useEditor.setState((s) => ({ log: [...s.log, { id: Date.now(), agente: 'você', acao }].slice(-200) }));
}

export const ehImagem = (f: File) => f.type.startsWith('image/');
export const ehAudio = (f: File) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|webm)$/i.test(f.name);

export async function enviarPersonagens(arquivos: File[]) {
  const imgs = arquivos.filter(ehImagem);
  for (const f of imgs) {
    const url = await guardarArquivo(f);
    const p = st().projeto;
    const usados = [...Object.keys(PERSONAGENS_EMBUTIDOS), ...p.ativos.personagens.map((a) => a.id)];
    const id = idUnico(slug(f.name), usados);
    const nome = f.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 28);
    st().alterar((x) => ({ ...x, ativos: { ...x.ativos, personagens: [...x.ativos.personagens, { id, nome, url }] } }), { origem: 'arquivo' });
    anotar(`enviou personagem “${nome}”`);
  }
  return imgs.length;
}

export async function enviarSons(arquivos: File[]) {
  const auds = arquivos.filter(ehAudio);
  for (const f of auds) {
    const url = await guardarArquivo(f);
    const dura = Math.round((await duracaoDoAudio(await urlParaTocar(url))) * 100) / 100;
    const p = st().projeto;
    const id = idUnico(`enviado-${slug(f.name)}`, [...SONS.map((s) => s.id), ...p.ativos.sons.map((a) => a.id)]);
    const nome = f.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 28);
    st().alterar((x) => ({ ...x, ativos: { ...x.ativos, sons: [...x.ativos.sons, { id, nome, url, dura }] } }), { origem: 'arquivo' });
    anotar(`enviou som “${nome}” · ${dura.toFixed(1)} s`);
  }
  return auds.length;
}

/** Arquivos soltos na biblioteca: imagem vira personagem, áudio vira efeito. */
export async function enviarVarios(arquivos: File[]) {
  const a = await enviarPersonagens(arquivos);
  const b = await enviarSons(arquivos);
  return a + b;
}

export async function enviarTrilha(f: File) {
  const url = await guardarArquivo(f);
  st().alterar((p) => ({ ...p, trilha: { ...p.trilha, nome: f.name, arquivo: url } }), { origem: 'arquivo' });
  anotar(`trocou a trilha por “${f.name}”`);
}

export function trilhaPadrao() {
  st().alterar((p) => ({ ...p, trilha: { ...p.trilha, nome: 'lofi-tech.wav', arquivo: TRILHAS_EMBUTIDAS['lofi-tech.wav'] } }), { origem: 'arquivo' });
}

export function semTrilha() {
  st().alterar((p) => ({ ...p, trilha: { ...p.trilha, nome: 'sem trilha', arquivo: null } }), { origem: 'arquivo' });
}

/**
 * Narração enviada: as palavras ganham tempo (estimado pelo texto) e as cenas
 * esticam/encolhem para acompanhar a duração da voz.
 */
export async function enviarNarracao(f: File, texto?: string) {
  const url = await guardarArquivo(f);
  const dura = await duracaoDoAudio(await urlParaTocar(url));
  const t = texto ?? st().projeto.narracao.texto;
  const reais = await alinharComElevenLabs(f, t);
  aplicarNarracao(url, dura, t, null, reais ?? estimarPalavras(t, dura));
  anotar(`enviou narração · ${dura.toFixed(1)} s${reais ? ` · ${reais.length} palavras alinhadas` : ''}`);
}

/**
 * Tempo REAL de cada palavra (forced alignment do ElevenLabs), quando a chave está configurada.
 * Sem chave ou se falhar, devolve null e o tempo é estimado pelo texto.
 */
async function alinharComElevenLabs(audio: Blob, texto: string): Promise<Palavra[] | null> {
  if (!texto.trim()) return null;
  const servicos = await carregarServicos();
  if (!servicos.elevenlabs) return null;
  try {
    const form = new FormData();
    form.append('arquivo', audio, (audio as File).name ?? 'narracao.mp3');
    form.append('texto', texto);
    const r = await fetch('/api/voz/alinhar', { method: 'POST', body: form });
    const j = await r.json();
    if (!r.ok) throw new Error(j.erro ?? r.status);
    return Array.isArray(j.palavras) && j.palavras.length ? j.palavras : null;
  } catch (e) {
    anotar(`alinhamento falhou (${e instanceof Error ? e.message : e}) — tempo estimado`);
    return null;
  }
}

async function blobDoAudio(url: string): Promise<Blob | null> {
  try {
    if (ehLocal(url)) return await lerDoNavegador(url);
    const r = await fetch(url);
    return r.ok ? await r.blob() : null;
  } catch {
    return null;
  }
}

export function aplicarNarracao(url: string | null, dura: number, texto: string, voz: string | null, palavras = estimarPalavras(texto, dura)) {
  st().alterar(
    (p) => {
      const comVoz = { ...p, narracao: { texto, arquivo: url, voz, palavras } };
      return dura > 0 ? ajustarDuracao(comVoz, Math.round((dura + 0.35) * 100) / 100) : comVoz;
    },
    { origem: 'arquivo' },
  );
}

/** Texto da narração mudou: recalcula o tempo das palavras (sem mexer nas cenas). */
export async function realinharTexto(texto: string) {
  const p = st().projeto;
  let dura = 0;
  if (p.narracao.arquivo) dura = await duracaoDoAudio(await urlParaTocar(p.narracao.arquivo));
  if (!dura) dura = p.cenas.reduce((m, c) => Math.max(m, c.em + c.dura), 0);
  const audio = p.narracao.arquivo ? await blobDoAudio(p.narracao.arquivo) : null;
  const reais = audio ? await alinharComElevenLabs(audio, texto) : null;
  st().alterar((x) => ({ ...x, narracao: { ...x.narracao, texto, palavras: reais ?? estimarPalavras(texto, dura) } }), { origem: 'painel' });
}

export async function removerNarracao() {
  const url = st().projeto.narracao.arquivo;
  st().alterar((p) => ({ ...p, narracao: { ...p.narracao, arquivo: null, voz: null } }), { origem: 'arquivo' });
  if (url) apagarDoNavegador(url).catch(() => {});
}

export async function enviarLogo(f: File) {
  const url = await guardarArquivo(f);
  st().alterar((p) => ({ ...p, logo: url, logoModo: p.logoModo === 'oculto' ? 'canto' : p.logoModo }), { origem: 'arquivo' });
  anotar('enviou a logo');
}

export function removerAtivo(tipo: 'personagens' | 'sons', id: string) {
  st().alterar((p) => ({ ...p, ativos: { ...p.ativos, [tipo]: p.ativos[tipo].filter((a) => a.id !== id) } }), { origem: 'arquivo' });
}

/* ───────── prévia de som ───────── */

let tocador: HTMLAudioElement | null = null;
let tocandoChave: string | null = null;
const ouvintes = new Set<(c: string | null) => void>();
const avisar = () => ouvintes.forEach((f) => f(tocandoChave));

export function ouvirPrevia(f: (c: string | null) => void) {
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
  };
}

export async function alternarPrevia(chave: string, url: string | null) {
  if (tocador) {
    tocador.pause();
    tocador = null;
  }
  if (tocandoChave === chave || !url) {
    tocandoChave = null;
    return avisar();
  }
  const src = await urlParaTocar(url);
  if (!src) return;
  tocador = new Audio(src);
  tocandoChave = chave;
  tocador.onended = () => {
    tocandoChave = null;
    tocador = null;
    avisar();
  };
  tocador.play().catch(() => {
    tocandoChave = null;
    avisar();
  });
  avisar();
}
