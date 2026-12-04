import { NextResponse } from 'next/server';
import { z } from 'zod';
import { desenharPersonagem, mensagemDeErro, temClaude } from '@/lib/servidor/claude';
import { limparSvg } from '@/lib/svg-seguro';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const HEX = /^#[0-9a-fA-F]{6}$/;
const CorpoSchema = z.object({
  descricao: z.string().trim().min(2).max(400),
  paleta: z.object({ destaque: z.string().regex(HEX).optional(), escuro: z.string().regex(HEX).optional() }).optional(),
  /** traço do look (ex.: "figurinha cartoon flat com contorno grosso") */
  traco: z.string().trim().max(300).optional(),
});

const erro = (msg: string, status = 400) => NextResponse.json({ erro: msg }, { status });

/** POST /api/agentes/desenhar { descricao } → { nome, svg } — um personagem novo desenhado pelo Claude (SVG limpo). */
export async function POST(req: Request) {
  if (!temClaude()) return erro('sem ANTHROPIC_API_KEY: no modo demonstração o app usa o emoji mais parecido', 503);
  const r = CorpoSchema.safeParse(await req.json().catch(() => null));
  if (!r.success) return erro('descreva o personagem em poucas palavras');
  const { descricao, paleta, traco } = r.data;

  // até 2 tentativas: às vezes o desenho vem quebrado ou grande demais
  let ultimo = 'o desenho veio inválido';
  for (let i = 0; i < 2; i++) {
    try {
      const d = await desenharPersonagem(descricao, paleta, traco);
      const svg = limparSvg(d.svg);
      if (svg) return NextResponse.json({ nome: d.nome.trim().slice(0, 32) || 'Personagem', svg });
    } catch (e) {
      console.error('[desenhar]', e);
      ultimo = mensagemDeErro(e);
    }
  }
  return erro(ultimo, 502);
}
