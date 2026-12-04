import { NextResponse } from 'next/server';
import { alinharAudio, ErroVoz, temElevenLabs } from '@/lib/servidor/elevenlabs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** POST multipart { arquivo, texto } → { palavras } com o tempo real de cada palavra. */
export async function POST(req: Request) {
  if (!temElevenLabs()) return NextResponse.json({ erro: 'ElevenLabs não configurado (ELEVENLABS_API_KEY)' }, { status: 503 });
  const form = await req.formData().catch(() => null);
  const arquivo = form?.get('arquivo');
  const texto = String(form?.get('texto') ?? '').trim();
  if (!(arquivo instanceof Blob) || !texto) return NextResponse.json({ erro: 'envie o áudio e o texto' }, { status: 400 });
  if (arquivo.size > 25 * 1024 * 1024) return NextResponse.json({ erro: 'áudio grande demais (máx. 25 MB)' }, { status: 413 });
  try {
    const nome = arquivo instanceof File ? arquivo.name : 'narracao.mp3';
    return NextResponse.json({ palavras: await alinharAudio(arquivo, nome, texto.slice(0, 5000)) });
  } catch (e) {
    console.error('[alinhar]', e);
    return NextResponse.json({ erro: e instanceof ErroVoz ? e.message : 'falha ao alinhar' }, { status: 502 });
  }
}
