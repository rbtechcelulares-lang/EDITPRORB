import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  demoAjuste,
  demoAnim,
  demoCamera,
  demoCenas,
  demoCor,
  demoFisica,
  demoInterface,
  demoLuz,
  demoPersonagem,
  demoRevisao,
  demoRoteiro,
  demoSom,
  demoTexto,
} from '@/lib/agentes-demo';
import { BriefSchema, type Etapa, ETAPAS, resumoDoProjeto, revisarProjeto } from '@/lib/agentes-partes';
import { catalogoParaAgentes } from '@/lib/emojis';
import { PalavraSchema, ProjetoSchema } from '@/lib/schema';
import { executarAgente, mensagemDeErro, MODELO, temClaude } from '@/lib/servidor/claude';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
/** cada agente é uma chamada curta, mas o Claude pode pensar um pouco */
export const maxDuration = 300;

const CorpoSchema = z.object({
  brief: BriefSchema.optional(),
  projeto: ProjetoSchema.optional(),
  narracao: z.string().max(4000).optional(),
  palavras: z.array(PalavraSchema).max(1500).optional(),
  pedido: z.string().trim().min(1).max(1000).optional(),
  historico: z.array(z.object({ quem: z.enum(['voce', 'agentes']), texto: z.string().max(1000) })).max(12).optional(),
});

const erro = (msg: string, status = 400) => NextResponse.json({ erro: msg }, { status });

/** POST /api/agentes/<etapa> → { saida, demo } — uma etapa da montagem (ou o chat de ajustes). */
export async function POST(req: Request, { params }: { params: { etapa: string } }) {
  const etapa = params.etapa as Etapa;
  if (!ETAPAS.includes(etapa)) return erro('etapa desconhecida', 404);

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return erro('corpo inválido');
  }
  const r = CorpoSchema.safeParse(json);
  if (!r.success) return erro(`dados inválidos: ${r.error.issues[0]?.path.join('.')} ${r.error.issues[0]?.message}`);
  const { brief, projeto, narracao, palavras, pedido, historico } = r.data;

  if (etapa !== 'ajuste' && !brief) return erro('falta o briefing');
  if (['texto', 'personagem', 'interface', 'anim', 'fisica', 'som', 'luz', 'camera', 'cor', 'revisao', 'ajuste'].includes(etapa) && !projeto) {
    return erro('falta o projeto');
  }
  if (etapa === 'ajuste' && !pedido) return erro('falta o pedido');

  // contexto que cada agente recebe
  let contexto: unknown;
  if (etapa === 'roteiro') {
    // narração escrita pelo usuário: o agente Voz só a usa
    if (brief!.narracao) return NextResponse.json({ saida: demoRoteiro(brief!), demo: false, fonte: 'usuario' });
    contexto = { duracaoAlvo: brief!.duracao, palavrasAlvo: Math.round(brief!.duracao * 2.6) };
  } else if (etapa === 'cenas') {
    const pal = palavras ?? [];
    contexto = { narracao, duracaoAlvo: brief!.duracao, palavras: pal.map((w, i) => `${i}: ${w.palavra}@${w.inicio.toFixed(2)}`) };
  } else if (etapa === 'revisao') {
    contexto = { ...resumoDoProjeto(projeto!), problemasLocais: revisarProjeto(projeto!) };
  } else if (etapa === 'personagem' || etapa === 'ajuste') {
    // só quem escolhe personagem recebe o catálogo de emojis
    contexto = { ...resumoDoProjeto(projeto!), emojis: catalogoParaAgentes() };
  } else {
    contexto = resumoDoProjeto(projeto!);
  }

  if (!temClaude()) {
    const b = brief ?? BriefSchema.parse({ assunto: projeto?.nome ?? 'comercial' });
    const p = projeto!;
    const demo: Record<Etapa, () => unknown> = {
      roteiro: () => demoRoteiro(b),
      cenas: () => demoCenas(palavras ?? [], b),
      texto: () => demoTexto(p),
      personagem: () => demoPersonagem(p, b),
      interface: () => demoInterface(p),
      anim: () => demoAnim(p, b),
      fisica: () => demoFisica(p, b),
      som: () => demoSom(p, b),
      luz: () => demoLuz(p, b),
      camera: () => demoCamera(p, b),
      cor: () => demoCor(p, b),
      revisao: () => demoRevisao(revisarProjeto(p)),
      ajuste: () => demoAjuste(pedido!, p),
    };
    return NextResponse.json({ saida: demo[etapa](), demo: true });
  }

  try {
    const saida = await executarAgente(etapa, { brief, contexto, pedido, historico });
    return NextResponse.json({ saida, demo: false, modelo: MODELO });
  } catch (e) {
    console.error(`[agente ${etapa}]`, e);
    return erro(mensagemDeErro(e), 502);
  }
}
