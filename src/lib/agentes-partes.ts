/**
 * O contrato dos 12 agentes, usado no servidor (Claude) e no navegador (montagem ao vivo).
 *
 *  - SAIDAS: o JSON que cada agente devolve (validado com zod; é também o formato
 *    exigido do Claude via structured outputs).
 *  - eventosDoAgente: transforma a saída em pequenas ações ("destaque “morre”", "pop-bolha-2 @ 0.00")
 *    que a montagem ao vivo aplica uma a uma, com o cursor do agente.
 *  - restringir: a TRAVA. Depois de cada ação, só a parte do JSON que é daquele agente
 *    é aceita; qualquer outra mudança é descartada.
 */
import { z } from 'zod';
import type { AgenteId } from './agentes';
import { novaCena } from './exemplo';
import { EMOJIS } from './emojis';
import { lerInterface } from './interface';
import { r2 } from './operacoes';
import {
  type Cena,
  ESTADOS_PERSONAGEM,
  ESTILOS_TEXTO,
  FormatoSchema,
  type Fundo,
  type Palavra,
  palavrasDoTexto,
  PRESETS_MOVIMENTO,
  type Projeto,
  ProjetoSchema,
  SAIDAS as SAIDAS_PERSONAGEM,
  type Som,
  LAYOUTS,
  TRANSICOES,
} from './schema';
import { SONS } from './sons';

/* ───────────────────────── briefing ───────────────────────── */

export const TONS = ['divertido', 'urgente', 'premium', 'didatico'] as const;
export const ROTULO_TOM: Record<(typeof TONS)[number], string> = {
  divertido: 'Divertido',
  urgente: 'Urgente / oferta',
  premium: 'Premium',
  didatico: 'Didático',
};

export const DicaCenaSchema = z.object({
  /** texto em tela (com *destaque*) */
  texto: z.string().trim().min(1).max(80).optional(),
  /** cartão de UI ("garantia 3 meses"); null = sem cartão */
  cartao: z.string().trim().min(1).max(80).nullable().optional(),
  /** id de um personagem da biblioteca */
  personagem: z.string().trim().min(1).max(60).optional(),
});

/** A direção de arte sorteada (src/lib/direcao.ts), resumida para os agentes. */
export const DirecaoBriefSchema = z.object({
  look: z.string(),
  angulo: z.string(),
  layoutsSugeridos: z.array(z.enum(LAYOUTS)),
  fundosSugeridos: z.array(z.string()),
  transicoesDoLook: z.array(z.enum(TRANSICOES)),
  estilosDeTextoDoLook: z.array(z.enum(ESTILOS_TEXTO)),
  movimentosDoLook: z.array(z.enum(PRESETS_MOVIMENTO)),
  tracoDosPersonagensNovos: z.string(),
});
export type DirecaoBrief = z.infer<typeof DirecaoBriefSchema>;

export const BriefSchema = z.object({
  /** o que o vídeo vende ou conta */
  assunto: z.string().trim().min(3, 'conte do que é o vídeo').max(2000),
  /** narração pronta (opcional): se vier vazia, o agente Voz escreve */
  narracao: z.string().trim().max(2000).default(''),
  publico: z.string().trim().max(300).default(''),
  tom: z.enum(TONS).default('divertido'),
  /** duração alvo em segundos */
  duracao: z.number().min(6).max(60).default(15),
  formato: FormatoSchema.default('9:16'),
  /** gerar a voz com o ElevenLabs (se configurado) */
  voz: z.boolean().default(true),
  /** nome do projeto (opcional; sem ele o agente Voz escolhe) */
  nome: z.string().trim().max(60).default(''),
  /** pedidos de direção para os agentes (ex.: "cena 1: cartão de bateria baixa"), vindos do arquivo de prompt */
  instrucoes: z.array(z.string().trim().min(1).max(300)).max(12).default([]),
  /** dicas por cena, na ordem (a 1ª vale para a cena 1…): o que vier aqui vence a escolha dos agentes */
  cenas: z.array(DicaCenaSchema).max(6).default([]),
  /** look pedido ("neon", "pop", "editorial"…); vazio = sortear um diferente a cada vídeo */
  look: z.string().trim().max(30).default(''),
  /** ângulo do roteiro ("pov", "pergunta", "contagem"…); vazio = sortear */
  angulo: z.string().trim().max(30).default(''),
  /** a IA desenha personagens novos do zero (com o Claude) em vez de só usar a biblioteca */
  criarPersonagens: z.boolean().default(true),
  /** mantém a cor de destaque da marca */
  manterCores: z.boolean().default(false),
  /** preenchida pelo app: a direção de arte sorteada para este vídeo */
  direcao: DirecaoBriefSchema.optional(),
});
export type DicaCena = z.infer<typeof DicaCenaSchema>;
export type Brief = z.infer<typeof BriefSchema>;

/* ───────────────────────── personagens que vêm com o app ───────────────────────── */

export const PERSONAGENS_BASE: { id: string; uso: string }[] = [
  { id: 'pilha-vazia', uso: 'bateria fraca, problema, cansaço' },
  { id: 'pilha-cheia', uso: 'bateria nova, energia, solução' },
  { id: 'celular', uso: 'o aparelho, WhatsApp, chamada para ação' },
  { id: 'relogio', uso: 'tempo, rapidez, prazo' },
  { id: 'estrela', uso: 'qualidade, avaliação, destaque' },
  { id: 'moeda', uso: 'preço, economia, pagamento' },
  { id: 'sacola', uso: 'compra, oferta, loja' },
];

/* ───────────────────────── o que cada agente devolve ───────────────────────── */

const id = z.string();

export const CAMPOS_AJUSTE = [
  'dura',
  'nome',
  'texto',
  'personagem',
  'estado',
  'interface',
  'preset',
  'saida',
  'estiloTexto',
  'rigidez',
  'amortecimento',
  'squash',
  'sons',
  'trilhaVolumeDb',
  'ducking',
  'glow',
  'sombra',
  'brilho',
  'zoom',
  'panX',
  'panY',
  'transicao',
  'transicaoDura',
  'layout',
  'destaque',
  'claro',
  'escuro',
  'corTexto',
  'fundo',
] as const;
export type CampoAjuste = (typeof CAMPOS_AJUSTE)[number];

/** Que agente pode mexer em cada campo do chat de ajustes. */
export const CAMPOS_DO_AGENTE: Record<Exclude<AgenteId, 'voz' | 'revisao'>, CampoAjuste[]> = {
  cenas: ['dura', 'nome'],
  texto: ['texto'],
  personagem: ['personagem', 'estado'],
  interface: ['interface'],
  anim: ['preset', 'saida', 'estiloTexto'],
  fisica: ['rigidez', 'amortecimento', 'squash'],
  som: ['sons', 'trilhaVolumeDb', 'ducking'],
  luz: ['glow', 'sombra', 'brilho'],
  camera: ['zoom', 'panX', 'panY', 'transicao', 'transicaoDura', 'layout'],
  cor: ['destaque', 'claro', 'escuro', 'corTexto', 'fundo'],
};
const AGENTES_AJUSTE = Object.keys(CAMPOS_DO_AGENTE) as (keyof typeof CAMPOS_DO_AGENTE)[];

export const SAIDAS = {
  roteiro: z.object({ nome: z.string(), narracao: z.string() }),
  cenas: z.object({ cenas: z.array(z.object({ nome: z.string(), ultimaPalavra: z.number().int() })) }),
  texto: z.object({ cenas: z.array(z.object({ id, texto: z.string() })) }),
  personagem: z.object({
    /** personagens que ainda não existem e devem ser desenhados (no máximo 2; ids "novo-1", "novo-2") */
    novos: z.array(z.object({ id: z.string(), descricao: z.string() })),
    cenas: z.array(z.object({ id, personagem: z.string().nullable(), estado: z.enum(ESTADOS_PERSONAGEM) })),
  }),
  interface: z.object({ cenas: z.array(z.object({ id, interface: z.string().nullable() })) }),
  anim: z.object({
    cenas: z.array(
      z.object({ id, preset: z.enum(PRESETS_MOVIMENTO), saida: z.enum(SAIDAS_PERSONAGEM), estiloTexto: z.enum(ESTILOS_TEXTO) }),
    ),
  }),
  fisica: z.object({ cenas: z.array(z.object({ id, rigidez: z.number(), amortecimento: z.number(), squash: z.number() })) }),
  som: z.object({
    cenas: z.array(z.object({ id, sons: z.array(z.object({ nome: z.string(), tempo: z.number(), volumeDb: z.number() })) })),
    trilhaVolumeDb: z.number(),
    ducking: z.boolean(),
  }),
  luz: z.object({ cenas: z.array(z.object({ id, glow: z.number(), sombra: z.number(), brilho: z.boolean() })) }),
  camera: z.object({
    cenas: z.array(
      z.object({ id, layout: z.enum(LAYOUTS), zoom: z.number(), panX: z.number(), panY: z.number(), transicao: z.enum(TRANSICOES), transicaoDura: z.number() }),
    ),
  }),
  cor: z.object({
    paleta: z.object({ destaque: z.string(), claro: z.string(), escuro: z.string(), texto: z.string() }),
    cenas: z.array(z.object({ id, fundo: z.string() })),
  }),
  revisao: z.object({ ok: z.boolean(), observacoes: z.array(z.string()) }),
  ajuste: z.object({
    resposta: z.string(),
    alteracoes: z.array(
      z.object({ agente: z.enum(AGENTES_AJUSTE), cenaId: z.string().nullable(), campo: z.enum(CAMPOS_AJUSTE), valor: z.string() }),
    ),
  }),
} as const;

export type Etapa = keyof typeof SAIDAS;
export type Saida<E extends Etapa> = z.infer<(typeof SAIDAS)[E]>;
export const ETAPAS = Object.keys(SAIDAS) as Etapa[];

/** Os 9 agentes que trabalham em paralelo depois que as cenas existem. */
export const AGENTES_PARALELOS = ['texto', 'personagem', 'interface', 'anim', 'fisica', 'som', 'luz', 'camera', 'cor'] as const;
export type AgenteParalelo = (typeof AGENTES_PARALELOS)[number];

/* ───────────────────────── a trava: cada agente só na sua parte ───────────────────────── */

const porId = (p: Projeto) => new Map(p.cenas.map((c) => [c.id, c]));

function cenasCom(antes: Projeto, depois: Projeto, pega: (a: Cena, d: Cena) => Cena): Projeto {
  const d = porId(depois);
  return {
    ...antes,
    cenas: antes.cenas.map((a) => {
      const x = d.get(a.id);
      return x ? pega(a, x) : a;
    }),
  };
}

/** Aceita de `depois` somente o que pertence ao agente; o resto continua como em `antes`. */
export function restringir(agente: AgenteId, antes: Projeto, depois: Projeto): Projeto {
  if (antes === depois) return antes;
  switch (agente) {
    case 'cenas': {
      // estrutura das cenas: quais existem, nome, início e duração. Os sons acompanham o tempo da cena.
      const a = porId(antes);
      return {
        ...antes,
        cenas: depois.cenas.map((d) => {
          const x = a.get(d.id);
          if (!x) return novaCena({ id: d.id, nome: d.nome, em: d.em, dura: d.dura });
          const sons = x.sons.length === d.sons.length ? x.sons.map((s, i) => ({ ...s, tempo: d.sons[i].tempo })) : x.sons;
          return { ...x, nome: d.nome, em: d.em, dura: d.dura, sons };
        }),
      };
    }
    case 'texto':
      return cenasCom(antes, depois, (a, d) => ({ ...a, texto: d.texto, janelas: { ...a.janelas, texto: d.janelas.texto } }));
    case 'personagem': {
      // além das cenas, pode ACRESCENTAR personagens à biblioteca (os desenhados pela IA); nunca tira nem troca
      const r = cenasCom(antes, depois, (a, d) => ({ ...a, personagem: d.personagem, janelas: { ...a.janelas, personagem: d.janelas.personagem } }));
      const ja = new Set(antes.ativos.personagens.map((a) => a.id));
      const novos = depois.ativos.personagens.filter((a) => !ja.has(a.id));
      return novos.length ? { ...r, ativos: { ...r.ativos, personagens: [...antes.ativos.personagens, ...novos] } } : r;
    }
    case 'interface':
      return cenasCom(antes, depois, (a, d) => ({ ...a, interface: d.interface, janelas: { ...a.janelas, interface: d.janelas.interface } }));
    case 'anim':
      return cenasCom(antes, depois, (a, d) => ({
        ...a,
        animTexto: d.animTexto,
        movimento: { ...a.movimento, preset: d.movimento.preset, saida: d.movimento.saida, easing: d.movimento.easing },
      }));
    case 'fisica':
      return cenasCom(antes, depois, (a, d) => ({ ...a, movimento: { ...a.movimento, mola: d.movimento.mola, squash: d.movimento.squash } }));
    case 'som':
      return { ...cenasCom(antes, depois, (a, d) => ({ ...a, sons: d.sons })), trilha: depois.trilha };
    case 'luz':
      return cenasCom(antes, depois, (a, d) => ({ ...a, luz: d.luz }));
    case 'camera':
      return cenasCom(antes, depois, (a, d) => ({ ...a, camera: d.camera, transicao: d.transicao, layout: d.layout }));
    case 'cor':
      return { ...cenasCom(antes, depois, (a, d) => ({ ...a, fundo: d.fundo })), paleta: depois.paleta };
    case 'voz':
      return { ...antes, narracao: depois.narracao };
    case 'revisao':
    default:
      return antes; // a revisão só lê
  }
}

/* ───────────────────────── ações da montagem ao vivo ───────────────────────── */

export interface Evento {
  agente: AgenteId;
  cenaId?: string;
  acao: string;
  aplicar: (p: Projeto) => Projeto;
}

const limitar = (v: number, min: number, max: number) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min);
const HEX = /^#[0-9a-fA-F]{6}$/;
const hexOu = (v: string, padrao: string) => (HEX.test(v.trim()) ? v.trim().toUpperCase() : padrao);
const naCena = (id: string, f: (c: Cena) => Cena) => (p: Projeto): Projeto => ({
  ...p,
  cenas: p.cenas.map((c) => (c.id === id ? f(c) : c)),
});

/** Todo id de personagem que existe: enviados/criados pela IA, os desenhados em código e os emojis. */
export function personagensDisponiveis(p: Projeto): string[] {
  return [...p.ativos.personagens.map((a) => a.id), ...PERSONAGENS_BASE.map((x) => x.id), ...EMOJIS.map((e) => e.id)];
}

export function sonsDisponiveis(p: Projeto): string[] {
  return [...SONS.map((s) => s.id), ...p.ativos.sons.map((s) => s.id)];
}

export function fundoValido(v: string, p: Projeto): Fundo {
  const s = v.trim().toLowerCase();
  if (s === 'claro' || s === 'escuro') return s;
  if (s === 'destaque') return p.paleta.destaque;
  return HEX.test(v.trim()) ? (v.trim().toUpperCase() as Fundo) : 'claro';
}

/** Texto curto para o log: "Seu celular *morre*" → destaque “morre”. */
function resumoTexto(texto: string) {
  const d = palavrasDoTexto(texto).filter((w) => w.destaque).map((w) => w.palavra);
  if (d.length) return `destaque “${d.join(' ')}”`;
  return texto ? `texto “${texto.length > 26 ? texto.slice(0, 25) + '…' : texto}”` : 'sem texto';
}

const fmt = (v: number) => v.toFixed(2);

/** Cenas a partir dos cortes na fala (índice da última palavra de cada cena). */
export function dividirCenas(palavras: Palavra[], cortes: { nome: string; ultimaPalavra: number }[], duracao: number) {
  const n = palavras.length;
  const fimTotal = n ? r2(Math.max(palavras[n - 1].fim + 0.7, 1)) : Math.max(2, duracao);
  if (!n) {
    const k = Math.max(1, Math.min(6, cortes.length || 3));
    const d = r2(fimTotal / k);
    return Array.from({ length: k }, (_, i) => ({
      id: `s${i + 1}`,
      nome: cortes[i]?.nome?.trim() || `Cena ${i + 1}`,
      em: r2(i * d),
      dura: i === k - 1 ? r2(fimTotal - i * d) : d,
    }));
  }
  // cortes válidos: crescentes, dentro da fala; a última cena vai até a última palavra
  const limpos: { nome: string; ultima: number }[] = [];
  for (const c of cortes) {
    const u = Math.round(limitar(c.ultimaPalavra, 0, n - 1));
    if (limpos.length && u <= limpos[limpos.length - 1].ultima) continue;
    limpos.push({ nome: c.nome.trim() || `Cena ${limpos.length + 1}`, ultima: u });
  }
  if (!limpos.length) limpos.push({ nome: 'Cena 1', ultima: n - 1 });
  limpos[limpos.length - 1].ultima = n - 1;

  // limites entre cenas: logo antes da primeira palavra da próxima
  const inicios = [0];
  for (let i = 0; i < limpos.length - 1; i++) {
    const a = palavras[limpos[i].ultima];
    const b = palavras[limpos[i].ultima + 1];
    inicios.push(r2(Math.min(b.inicio, Math.max(a.fim + 0.05, b.inicio - 0.15))));
  }
  const cenas = limpos.map((c, i) => {
    const em = inicios[i];
    const ate = i < limpos.length - 1 ? inicios[i + 1] : fimTotal;
    return { id: `s${i + 1}`, nome: c.nome, em, dura: r2(ate - em) };
  });
  // cenas curtas demais se juntam à anterior
  const final: typeof cenas = [];
  for (const c of cenas) {
    const ant = final[final.length - 1];
    if (ant && c.dura < 0.6) ant.dura = r2(ant.dura + c.dura);
    else final.push({ ...c });
  }
  return final.map((c, i) => ({ ...c, id: `s${i + 1}` }));
}

export interface ContextoEventos {
  palavras: Palavra[];
  duracao: number;
}

/** Saída do agente → ações pequenas, aplicadas uma a uma na montagem ao vivo. */
/**
 * O que o briefing fixa por cena (texto, cartão, personagem) vence o que o agente escolheu,
 * com o Claude ou no modo demonstração. Personagem só vale se existir no projeto.
 */
export function comDicas<A extends AgenteParalelo>(agente: A, saida: Saida<A>, brief: Brief, p: Projeto): Saida<A> {
  if (!brief.cenas.length) return saida;
  const dicas = new Map(p.cenas.map((c, i) => [c.id, brief.cenas[i]] as const));
  const existe = new Set(personagensDisponiveis(p));
  // todas as cenas do projeto, na ordem; o que o agente não devolveu entra só se houver dica
  const juntar = <T extends { id: string }>(lista: T[], mudar: (d: DicaCena, atual: T | undefined, id: string) => T | undefined): T[] => {
    const porId = new Map(lista.map((x) => [x.id, x]));
    const fora = lista.filter((x) => !dicas.has(x.id));
    const dentro = p.cenas.flatMap((c) => {
      const atual = porId.get(c.id);
      const d = dicas.get(c.id);
      const novo = d ? mudar(d, atual, c.id) : undefined;
      return novo ? [novo] : atual ? [atual] : [];
    });
    return [...dentro, ...fora];
  };
  switch (agente) {
    case 'texto': {
      const s = saida as Saida<'texto'>;
      return { ...s, cenas: juntar(s.cenas, (d, _a, id) => (d.texto ? { id, texto: d.texto } : undefined)) } as Saida<A>;
    }
    case 'interface': {
      const s = saida as Saida<'interface'>;
      return { ...s, cenas: juntar(s.cenas, (d, _a, id) => (d.cartao !== undefined ? { id, interface: d.cartao } : undefined)) } as Saida<A>;
    }
    case 'personagem': {
      const s = saida as Saida<'personagem'>;
      return {
        ...s,
        cenas: juntar(s.cenas, (d, a, id) => (d.personagem && existe.has(d.personagem) ? { id, personagem: d.personagem, estado: a?.estado ?? 'quicar' } : undefined)),
      } as Saida<A>;
    }
    default:
      return saida;
  }
}

export function eventosDoAgente<E extends Etapa>(etapa: E, saidaBruta: Saida<E>, projeto: Projeto, ctx: ContextoEventos): Evento[] {
  const saida = saidaBruta as Saida<Etapa>;
  const existe = new Set(projeto.cenas.map((c) => c.id));
  const doProjeto = <T extends { id: string }>(lista: T[]) => lista.filter((x) => existe.has(x.id));

  switch (etapa) {
    case 'cenas': {
      const s = saida as Saida<'cenas'>;
      const cenas = dividirCenas(ctx.palavras, s.cenas, ctx.duracao);
      return cenas.map((c, i) => ({
        agente: 'cenas',
        cenaId: c.id,
        acao: i === 0 ? `dividiu a voz em ${cenas.length} cenas · ${c.nome}` : `${c.nome} · ${c.em.toFixed(2)}–${(c.em + c.dura).toFixed(2)} s`,
        // cada passo mostra as cenas até aqui; a última estica até o fim do vídeo
        aplicar: (p: Projeto) => {
          const ate = cenas.slice(0, i + 1);
          const fimTotal = cenas[cenas.length - 1].em + cenas[cenas.length - 1].dura;
          const lista = ate.map((x, k) => ({ ...x, dura: k === ate.length - 1 ? r2(fimTotal - x.em) : x.dura }));
          const atuais = porId(p);
          return {
            ...p,
            cenas: lista.map((x) => {
              const c0 = atuais.get(x.id);
              return c0 ? { ...c0, nome: x.nome, em: x.em, dura: x.dura } : novaCena({ ...x });
            }),
          };
        },
      }));
    }
    case 'texto':
      return doProjeto((saida as Saida<'texto'>).cenas).map((c) => {
        const texto = c.texto.replace(/\s+/g, ' ').trim().slice(0, 90);
        return { agente: 'texto', cenaId: c.id, acao: resumoTexto(texto), aplicar: naCena(c.id, (x) => ({ ...x, texto })) };
      });
    case 'personagem': {
      const validos = personagensDisponiveis(projeto);
      return doProjeto((saida as Saida<'personagem'>).cenas).map((c) => {
        const pid = c.personagem && validos.includes(c.personagem) ? c.personagem : null;
        return {
          agente: 'personagem',
          cenaId: c.id,
          acao: pid ? `${pid} · ${c.estado}` : 'sem personagem',
          aplicar: naCena(c.id, (x) => ({ ...x, personagem: pid ? { id: pid, estado: c.estado } : null })),
        };
      });
    }
    case 'interface':
      return doProjeto((saida as Saida<'interface'>).cenas).map((c) => {
        const ui = c.interface?.trim() ? c.interface.trim().slice(0, 80) : null;
        return {
          agente: 'interface',
          cenaId: c.id,
          acao: ui ? (lerInterface(ui)?.tipo === 'rotulo' ? `rótulo “${ui}”` : ui) : 'sem cartão',
          aplicar: naCena(c.id, (x) => ({ ...x, interface: ui })),
        };
      });
    case 'anim':
      return doProjeto((saida as Saida<'anim'>).cenas).map((c) => ({
        agente: 'anim',
        cenaId: c.id,
        acao: `entrada ${c.preset}${c.saida !== 'nenhuma' ? ` · saída ${c.saida}` : ''} · texto ${c.estiloTexto}`,
        aplicar: naCena(c.id, (x) => ({
          ...x,
          movimento: { ...x.movimento, preset: c.preset, saida: c.saida },
          animTexto: { ...x.animTexto, estilo: c.estiloTexto },
        })),
      }));
    case 'fisica':
      return doProjeto((saida as Saida<'fisica'>).cenas).map((c) => {
        const mola = { rigidez: Math.round(limitar(c.rigidez, 40, 400)), amortecimento: Math.round(limitar(c.amortecimento, 4, 40)) };
        const squash = r2(limitar(c.squash, 0, 0.6));
        return {
          agente: 'fisica',
          cenaId: c.id,
          acao: `mola ${mola.rigidez}/${mola.amortecimento} · squash ${squash.toFixed(2)}`,
          aplicar: naCena(c.id, (x) => ({ ...x, movimento: { ...x.movimento, mola, squash } })),
        };
      });
    case 'som': {
      const s = saida as Saida<'som'>;
      const validos = sonsDisponiveis(projeto);
      const evs: Evento[] = [];
      for (const c of doProjeto(s.cenas)) {
        const cena = projeto.cenas.find((x) => x.id === c.id)!;
        const sons: Som[] = c.sons
          .filter((x) => validos.includes(x.nome))
          .slice(0, 5)
          .map((x) => ({
            nome: x.nome,
            tempo: r2(limitar(x.tempo, cena.em, cena.em + cena.dura - 0.05)),
            volumeDb: r2(limitar(x.volumeDb, -24, 3)),
          }))
          .sort((a, b) => a.tempo - b.tempo);
        if (!sons.length) {
          evs.push({ agente: 'som', cenaId: c.id, acao: 'cena sem efeitos', aplicar: naCena(c.id, (x) => ({ ...x, sons: [] })) });
        }
        sons.forEach((som, i) =>
          evs.push({
            agente: 'som',
            cenaId: c.id,
            acao: `${som.nome} @ ${fmt(som.tempo)}`,
            aplicar: naCena(c.id, (x) => ({ ...x, sons: sons.slice(0, i + 1) })),
          }),
        );
      }
      const vol = r2(limitar(s.trilhaVolumeDb, -30, 0));
      evs.push({
        agente: 'som',
        acao: `trilha ${vol} dB${s.ducking ? ' · ducking' : ''}`,
        aplicar: (p) => ({ ...p, trilha: { ...p.trilha, volumeDb: vol, ducking: s.ducking } }),
      });
      return evs;
    }
    case 'luz':
      return doProjeto((saida as Saida<'luz'>).cenas).map((c) => {
        const luz = { glow: r2(limitar(c.glow, 0, 1)), sombra: r2(limitar(c.sombra, 0, 1)), brilho: c.brilho };
        return {
          agente: 'luz',
          cenaId: c.id,
          acao: `glow ${luz.glow.toFixed(1)}${luz.brilho ? ' + brilho' : ''} · sombra ${luz.sombra.toFixed(1)}`,
          aplicar: naCena(c.id, (x) => ({ ...x, luz })),
        };
      });
    case 'camera':
      return doProjeto((saida as Saida<'camera'>).cenas).map((c, i) => {
        const camera = { zoom: r2(limitar(c.zoom, 0.8, 2)), panX: Math.round(limitar(c.panX, -200, 200)), panY: Math.round(limitar(c.panY, -200, 200)) };
        const tipo = i === 0 ? 'corte' : c.transicao;
        const dura = tipo === 'corte' ? 0 : r2(limitar(c.transicaoDura, 0.15, 1.2));
        return {
          agente: 'camera',
          cenaId: c.id,
          acao: `${c.layout !== 'padrao' ? `layout ${c.layout} · ` : ''}zoom ${camera.zoom.toFixed(2)}${tipo !== 'corte' ? ` · ${tipo} ${dura.toFixed(2).replace('.', ',')} s` : ''}`,
          // o wipe usa a cor de destaque da paleta
          aplicar: (p: Projeto) =>
            naCena(c.id, (x) => ({
              ...x,
              layout: c.layout,
              camera,
              transicao: { tipo, dura, cor: tipo === 'wipe' ? x.transicao.cor ?? p.paleta.destaque : null },
            }))(p),
        };
      });
    case 'cor': {
      const s = saida as Saida<'cor'>;
      const atual = projeto.paleta;
      const paleta = {
        ...atual,
        destaque: hexOu(s.paleta.destaque, atual.destaque),
        claro: hexOu(s.paleta.claro, atual.claro),
        escuro: hexOu(s.paleta.escuro, atual.escuro),
        texto: hexOu(s.paleta.texto, atual.texto),
      };
      const evs: Evento[] = [
        { agente: 'cor', acao: `paleta ${paleta.destaque} / ${paleta.escuro}`, aplicar: (p) => ({ ...p, paleta: { ...p.paleta, ...paleta } }) },
      ];
      for (const c of doProjeto(s.cenas)) {
        const tmp = { ...projeto, paleta };
        const fundo = fundoValido(c.fundo, tmp);
        evs.push({
          agente: 'cor',
          cenaId: c.id,
          acao: fundo.startsWith('#') ? `fundo sólido ${fundo}` : `fundo ${fundo}`,
          aplicar: naCena(c.id, (x) => ({ ...x, fundo })),
        });
      }
      return evs;
    }
    default:
      return [];
  }
}

/* ───────────────────────── chat de ajustes ───────────────────────── */

export type Alteracao = Saida<'ajuste'>['alteracoes'][number];

const num = (v: string) => Number(String(v).replace(',', '.'));
const bool = (v: string) => /^(1|true|sim|s|yes|ligad[oa]|on)$/i.test(v.trim());

/** Muda a duração de uma cena e empurra as seguintes (os sons da cena esticam junto). */
export function mudarDuracaoCena(p: Projeto, id: string, novaDura: number): Projeto {
  const ord = [...p.cenas].sort((a, b) => a.em - b.em);
  const i = ord.findIndex((c) => c.id === id);
  if (i < 0) return p;
  const c = ord[i];
  const dura = r2(limitar(novaDura, 0.4, 30));
  const delta = r2(dura - c.dura);
  if (Math.abs(delta) < 0.01) return p;
  const k = dura / c.dura;
  return {
    ...p,
    cenas: p.cenas.map((x) => {
      if (x.id === id) {
        return { ...x, dura, sons: x.sons.map((s) => ({ ...s, tempo: r2(x.em + Math.min((s.tempo - x.em) * k, dura - 0.05)) })) };
      }
      if (x.em > c.em) return { ...x, em: r2(Math.max(0, x.em + delta)), sons: x.sons.map((s) => ({ ...s, tempo: r2(Math.max(0, s.tempo + delta)) })) };
      return x;
    }),
  };
}

/** Uma alteração pedida no chat → ação da montagem (ou o motivo de recusar). */
export function eventoDaAlteracao(alt: Alteracao, p: Projeto): Evento | { erro: string } {
  const permitidos = CAMPOS_DO_AGENTE[alt.agente];
  if (!permitidos?.includes(alt.campo)) return { erro: `${alt.agente} não mexe em “${alt.campo}”` };
  const ag = alt.agente;
  const v = alt.valor;
  const ehDoProjeto = ['trilhaVolumeDb', 'ducking', 'destaque', 'claro', 'escuro', 'corTexto'].includes(alt.campo);
  const cena = alt.cenaId ? p.cenas.find((c) => c.id === alt.cenaId) : undefined;
  // sem cena: vale para todas
  const alvo = ehDoProjeto ? [] : cena ? [cena] : p.cenas;
  if (!ehDoProjeto && alt.cenaId && !cena) return { erro: `cena ${alt.cenaId} não existe` };
  const cenaId = cena?.id;
  const emTodas = (f: (c: Cena) => Cena) => (x: Projeto) => ({ ...x, cenas: x.cenas.map((c) => (alvo.some((a) => a.id === c.id) ? f(c) : c)) });
  const onde = cena ? '' : alvo.length > 1 ? ' · todas as cenas' : '';
  const ev = (acao: string, aplicar: (x: Projeto) => Projeto): Evento => ({ agente: ag, cenaId, acao: acao + onde, aplicar });

  switch (alt.campo) {
    case 'dura': {
      const d = num(v);
      if (!Number.isFinite(d) || d <= 0) return { erro: 'duração inválida' };
      return ev(`duração ${d.toFixed(2)} s`, (x) => alvo.reduce((acc, c) => mudarDuracaoCena(acc, c.id, d), x));
    }
    case 'nome':
      return ev(`nome “${v}”`, emTodas((c) => ({ ...c, nome: v.slice(0, 40) })));
    case 'texto':
      return ev(resumoTexto(v), emTodas((c) => ({ ...c, texto: v.slice(0, 90) })));
    case 'personagem': {
      const vazio = /^(nenhum|null|sem|-)?$/i.test(v.trim());
      if (!vazio && !personagensDisponiveis(p).includes(v.trim())) return { erro: `personagem “${v}” não existe` };
      return ev(vazio ? 'sem personagem' : `personagem ${v.trim()}`, emTodas((c) => ({ ...c, personagem: vazio ? null : { id: v.trim(), estado: c.personagem?.estado ?? 'quicar' } })));
    }
    case 'estado': {
      const e = ESTADOS_PERSONAGEM.find((x) => x === v.trim());
      if (!e) return { erro: `estado “${v}” não existe` };
      return ev(`estado ${e}`, emTodas((c) => (c.personagem ? { ...c, personagem: { ...c.personagem, estado: e } } : c)));
    }
    case 'interface': {
      const vazio = /^(nenhum|null|sem|-)?$/i.test(v.trim());
      return ev(vazio ? 'sem cartão' : v.trim(), emTodas((c) => ({ ...c, interface: vazio ? null : v.trim().slice(0, 80) })));
    }
    case 'preset': {
      const e = PRESETS_MOVIMENTO.find((x) => x === v.trim());
      if (!e) return { erro: `preset “${v}” não existe` };
      return ev(`entrada ${e}`, emTodas((c) => ({ ...c, movimento: { ...c.movimento, preset: e } })));
    }
    case 'saida': {
      const e = SAIDAS_PERSONAGEM.find((x) => x === v.trim());
      if (!e) return { erro: `saída “${v}” não existe` };
      return ev(`saída ${e}`, emTodas((c) => ({ ...c, movimento: { ...c.movimento, saida: e } })));
    }
    case 'estiloTexto': {
      const e = ESTILOS_TEXTO.find((x) => x === v.trim());
      if (!e) return { erro: `estilo “${v}” não existe` };
      return ev(`texto ${e}`, emTodas((c) => ({ ...c, animTexto: { ...c.animTexto, estilo: e } })));
    }
    case 'rigidez':
    case 'amortecimento': {
      const n = Math.round(limitar(num(v), alt.campo === 'rigidez' ? 40 : 4, alt.campo === 'rigidez' ? 400 : 40));
      const campo = alt.campo;
      return ev(`${campo} ${n}`, emTodas((c) => ({ ...c, movimento: { ...c.movimento, mola: { ...c.movimento.mola, [campo]: n } } })));
    }
    case 'squash': {
      const n = r2(limitar(num(v), 0, 0.6));
      return ev(`squash ${n.toFixed(2)}`, emTodas((c) => ({ ...c, movimento: { ...c.movimento, squash: n } })));
    }
    case 'sons': {
      if (!cena) return { erro: 'diga em qual cena ficam os sons' };
      let lista: unknown;
      try {
        lista = JSON.parse(v);
      } catch {
        return { erro: 'lista de sons inválida' };
      }
      const r = z.array(z.object({ nome: z.string(), tempo: z.number(), volumeDb: z.number().default(0) })).safeParse(lista);
      if (!r.success) return { erro: 'lista de sons inválida' };
      const validos = sonsDisponiveis(p);
      const sons = r.data
        .filter((s) => validos.includes(s.nome))
        .map((s) => ({ nome: s.nome, tempo: r2(limitar(s.tempo, cena.em, cena.em + cena.dura - 0.05)), volumeDb: r2(limitar(s.volumeDb, -24, 3)) }));
      return ev(sons.length ? sons.map((s) => `${s.nome} @ ${fmt(s.tempo)}`).join(', ') : 'sem efeitos', naCena(cena.id, (c) => ({ ...c, sons })));
    }
    case 'trilhaVolumeDb': {
      const n = r2(limitar(num(v), -40, 0));
      return ev(`trilha ${n} dB`, (x) => ({ ...x, trilha: { ...x.trilha, volumeDb: n } }));
    }
    case 'ducking':
      return ev(`ducking ${bool(v) ? 'ligado' : 'desligado'}`, (x) => ({ ...x, trilha: { ...x.trilha, ducking: bool(v) } }));
    case 'glow':
    case 'sombra': {
      const n = r2(limitar(num(v), 0, 1));
      const campo = alt.campo;
      return ev(`${campo} ${n.toFixed(2)}`, emTodas((c) => ({ ...c, luz: { ...c.luz, [campo]: n } })));
    }
    case 'brilho':
      return ev(`brilho ${bool(v) ? 'ligado' : 'desligado'}`, emTodas((c) => ({ ...c, luz: { ...c.luz, brilho: bool(v) } })));
    case 'zoom': {
      const n = r2(limitar(num(v), 0.8, 2));
      return ev(`zoom ${n.toFixed(2)}`, emTodas((c) => ({ ...c, camera: { ...c.camera, zoom: n } })));
    }
    case 'panX':
    case 'panY': {
      const n = Math.round(limitar(num(v), -200, 200));
      const campo = alt.campo;
      return ev(`${campo} ${n}`, emTodas((c) => ({ ...c, camera: { ...c.camera, [campo]: n } })));
    }
    case 'layout': {
      const l = LAYOUTS.find((x) => x === v.trim());
      if (!l) return { erro: `layout “${v}” não existe (use ${LAYOUTS.join(', ')})` };
      return ev(`layout ${l}`, emTodas((c) => ({ ...c, layout: l })));
    }
    case 'transicao': {
      const e = TRANSICOES.find((x) => x === v.trim());
      if (!e) return { erro: `transição “${v}” não existe` };
      return ev(`transição ${e}`, emTodas((c) => ({
        ...c,
        transicao: { ...c.transicao, tipo: e, dura: e === 'corte' ? 0 : c.transicao.dura || 0.35, cor: e === 'wipe' ? c.transicao.cor ?? p.paleta.destaque : c.transicao.cor },
      })));
    }
    case 'transicaoDura': {
      const n = r2(limitar(num(v), 0, 1.5));
      return ev(`transição ${n.toFixed(2)} s`, emTodas((c) => ({ ...c, transicao: { ...c.transicao, dura: n } })));
    }
    case 'destaque':
    case 'claro':
    case 'escuro':
    case 'corTexto': {
      if (!HEX.test(v.trim())) return { erro: `cor “${v}” inválida` };
      const chave = alt.campo === 'corTexto' ? 'texto' : alt.campo;
      return ev(`${chave} ${v.trim().toUpperCase()}`, (x) => ({ ...x, paleta: { ...x.paleta, [chave]: v.trim().toUpperCase() } }));
    }
    case 'fundo': {
      const f = fundoValido(v, p);
      return ev(f.startsWith('#') ? `fundo sólido ${f}` : `fundo ${f}`, emTodas((c) => ({ ...c, fundo: f })));
    }
    default:
      return { erro: `campo “${alt.campo}” desconhecido` };
  }
}

/* ───────────────────────── revisão ───────────────────────── */

/** Conferência local do agente Revisão (só lê o projeto). */
export function revisarProjeto(p: Projeto): string[] {
  const problemas: string[] = [];
  const r = ProjetoSchema.safeParse(p);
  if (!r.success) problemas.push(`JSON inválido: ${r.error.issues[0]?.path.join('.')} ${r.error.issues[0]?.message}`);
  const ord = [...p.cenas].sort((a, b) => a.em - b.em);
  if (!ord.length) problemas.push('nenhuma cena');
  ord.forEach((c, i) => {
    const prox = ord[i + 1];
    if (prox && c.em + c.dura > prox.em + 0.01) problemas.push(`${c.id} invade ${prox.id}`);
    if (!c.texto.trim() && !c.personagem && !c.interface) problemas.push(`${c.id} está vazia`);
    if (palavrasDoTexto(c.texto).length > 9) problemas.push(`${c.id}: texto longo para ler na tela`);
    for (const s of c.sons) if (s.tempo < c.em - 0.01 || s.tempo > c.em + c.dura + 0.01) problemas.push(`${c.id}: ${s.nome} fora da cena`);
  });
  return problemas;
}

/* ───────────────────────── contexto para os agentes ───────────────────────── */

/** Resumo compacto do projeto que vai para o Claude (sem arquivos nem URLs). */
export function resumoDoProjeto(p: Projeto) {
  const pal = p.narracao.palavras;
  return {
    nome: p.nome,
    formato: p.formato,
    duracao: r2(p.cenas.reduce((m, c) => Math.max(m, c.em + c.dura), 0)),
    paleta: { destaque: p.paleta.destaque, claro: p.paleta.claro, escuro: p.paleta.escuro, texto: p.paleta.texto },
    trilha: { volumeDb: p.trilha.volumeDb, ducking: p.trilha.ducking },
    narracao: p.narracao.texto,
    personagensDisponiveis: [
      ...p.ativos.personagens.map((a) => ({ id: a.id, uso: `enviado pelo usuário (${a.nome})` })),
      ...PERSONAGENS_BASE,
    ],
    sonsDisponiveis: [...SONS.map((s) => ({ id: s.id, nome: s.nome, dura: s.dura })), ...p.ativos.sons.map((s) => ({ id: s.id, nome: s.nome, dura: s.dura ?? 1 }))],
    cenas: [...p.cenas]
      .sort((a, b) => a.em - b.em)
      .map((c) => ({
        id: c.id,
        nome: c.nome,
        em: c.em,
        dura: c.dura,
        fala: pal
          .filter((w) => w.inicio >= c.em - 0.01 && w.inicio < c.em + c.dura)
          .map((w) => `${w.palavra}@${w.inicio.toFixed(2)}`)
          .join(' '),
        texto: c.texto,
        personagem: c.personagem,
        interface: c.interface,
        fundo: c.fundo,
        movimento: { preset: c.movimento.preset, saida: c.movimento.saida, mola: c.movimento.mola, squash: c.movimento.squash },
        animTexto: c.animTexto.estilo,
        camera: c.camera,
        transicao: { tipo: c.transicao.tipo, dura: c.transicao.dura },
        luz: c.luz,
        sons: c.sons,
      })),
  };
}

/** Instância numerada do agente: "som" + 3 → "som-03". */
export function rotuloInstancia(agente: string, n: number) {
  return `${agente}-${String(((n - 1) % 99) + 1).padStart(2, '0')}`;
}
