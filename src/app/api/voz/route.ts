import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ErroVoz, gerarVoz, temElevenLabs } from '@/lib/servidor/elevenlabs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** POST { texto } → { audio (MP3 em base64), palavras, voz } */
export async function POST(req: Request) {
  if (!temElevenLabs()) return NextResponse.json({ erro: 'ElevenLabs não configurado (ELEVENLABS_API_KEY)' }, { status: 503 });
  const r = z.object({ texto: z.string().trim().min(1).max(2500) }).safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ erro: 'texto inválido' }, { status: 400 });
  try {
    return NextResponse.json(await gerarVoz(r.data.texto));
  } catch (e) {
    console.error('[voz]', e);
    const st = e instanceof ErroVoz ? e.status : 502;
    return NextResponse.json({ erro: e instanceof ErroVoz ? e.message : 'falha ao gerar a voz' }, { status: st });
  }
}
