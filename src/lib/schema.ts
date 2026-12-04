/**
 * Modelo de dados do Motion Studio — a FONTE ÚNICA DA VERDADE.
 *
 * Palco (Remotion), código (DSL), camadas, timeline e agentes leem e escrevem
 * este mesmo JSON. Cada agente altera apenas a sua parte (ver AGENTES em agentes.ts).
 */
import { z } from 'zod';

/* ───────────────────────── formatos ───────────────────────── */

export const FORMATOS = {
  '16:9': { largura: 1920, altura: 1080, rotulo: '16:9 · 1920×1080' },
  '9:16': { largura: 1080, altura: 1920, rotulo: '9:16 · 1080×1920' },
  '4:5': { largura: 1080, altura: 1350, rotulo: '4:5 · 1080×1350' },
} as const;

export const FormatoSchema = z.enum(['16:9', '9:16', '4:5']);
export type Formato = z.infer<typeof FormatoSchema>;

/* ───────────────────────── primitivos ───────────────────────── */

const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'cor em hexadecimal, ex.: #2F6BFF');

/** Curva bezier cúbica [x1, y1, x2, y2], como no CSS cubic-bezier(). */
export const EasingSchema = z.tuple([z.number(), z.number(), z.number(), z.number()]);
export type Easing = z.infer<typeof EasingSchema>;

/** Tempo de uma palavra da narração (ElevenLabs "with-timestamps"). */
export const PalavraSchema = z.object({
  palavra: z.string(),
  inicio: z.number().min(0),
  fim: z.number().min(0),
});
export type Palavra = z.infer<typeof PalavraSchema>;

/* ───────────────────────── projeto ───────────────────────── */

export const PaletaSchema = z.object({
  destaque: Hex,
  claro: Hex,
  escuro: Hex,
  texto: Hex,
  extras: z.array(Hex).default([]),
});
export type Paleta = z.infer<typeof PaletaSchema>;

export const FontesSchema = z.object({
  titulo: z.string(),
  corpo: z.string(),
  mono: z.string(),
});

export const TrilhaSchema = z.object({
  nome: z.string(),
  arquivo: z.string().nullable(),
  /** volume em dB (0 = original, -18 = bem baixo) */
  volumeDb: z.number().min(-60).max(6),
  /** abaixa a trilha embaixo da voz */
  ducking: z.boolean(),
});

export const NarracaoSchema = z.object({
  texto: z.string(),
  arquivo: z.string().nullable(),
  voz: z.string().nullable(),
  palavras: z.array(PalavraSchema),
});

/* ───────────────────────── cena ───────────────────────── */

export const PRESETS_MOVIMENTO = ['quica', 'pop', 'balanca', 'desliza', 'rola', 'nenhum'] as const;
export const SAIDAS = ['nenhuma', 'some', 'encolhe', 'desliza'] as const;
export const ESTADOS_PERSONAGEM = ['parado', 'quicar', 'balancar', 'tremer', 'tonto', 'dormir', 'comemorar'] as const;
export const ESTILOS_TEXTO = ['palavra', 'linha', 'gigante', 'maquina'] as const;
export const TRANSICOES = ['corte', 'blur', 'wipe', 'zoom', 'desliza', 'flash'] as const;

export const MovimentoSchema = z.object({
  preset: z.enum(PRESETS_MOVIMENTO),
  saida: z.enum(SAIDAS),
  /** deslocamento em px a partir da posição padrão do personagem */
  x: z.number(),
  y: z.number(),
  /** 1 = 100% */
  escala: z.number().min(0).max(5),
  /** graus */
  rotacao: z.number().min(-360).max(360),
  /** 0 a 1 */
  opacidade: z.number().min(0).max(1),
  easing: EasingSchema,
  /** física (agente "fisica") */
  mola: z.object({ rigidez: z.number().min(1), amortecimento: z.number().min(1) }),
  /** squash & stretch, 0 = rígido */
  squash: z.number().min(0).max(1),
});
export type Movimento = z.infer<typeof MovimentoSchema>;

export const PersonagemCenaSchema = z.object({
  id: z.string(),
  estado: z.enum(ESTADOS_PERSONAGEM),
});

export const AnimTextoSchema = z.object({
  estilo: z.enum(ESTILOS_TEXTO),
  /** tl.from(el.texto, { y, opacity }) */
  y: z.number(),
  opacidade: z.number().min(0).max(1),
});

export const CameraSchema = z.object({
  /** zoom ao fim da cena (1 = sem zoom) */
  zoom: z.number().min(0.5).max(4),
  panX: z.number(),
  panY: z.number(),
});

export const TransicaoSchema = z.object({
  tipo: z.enum(TRANSICOES),
  /** segundos */
  dura: z.number().min(0).max(2),
  /** cor do wipe */
  cor: Hex.nullable(),
});

export const LuzSchema = z.object({
  glow: z.number().min(0).max(1),
  sombra: z.number().min(0).max(1),
  brilho: z.boolean(),
});

export const SomSchema = z.object({
  /** id do som na biblioteca, ex.: "pop-bolha-2" */
  nome: z.string(),
  /** tempo ABSOLUTO no vídeo, em segundos */
  tempo: z.number().min(0),
  /** ganho em dB */
  volumeDb: z.number().min(-60).max(6).default(0),
});
export type Som = z.infer<typeof SomSchema>;

/**
 * Janela de tempo de um elemento DENTRO da cena, em segundos a partir do início da cena.
 * `ate: null` = até o fim da cena.
 */
export const JanelaSchema = z.object({
  de: z.number().min(0),
  ate: z.number().min(0).nullable(),
});
export type Janela = z.infer<typeof JanelaSchema>;

export const JANELAS_PADRAO = {
  personagem: { de: 0, ate: null },
  texto: { de: 0.3, ate: null },
  interface: { de: 0.4, ate: null },
} as const satisfies Record<string, Janela>;

export type ElementoComJanela = keyof typeof JANELAS_PADRAO;

/* ───────────────────────── estilo (direção de arte do vídeo) ───────────────────────── */

/** desenho do fundo de todas as cenas */
export const FUNDOS_ESTILO = ['suave', 'malha', 'grade', 'listras', 'raios', 'bolinhas', 'ondas', 'liso'] as const;
/** família do texto em tela (fontes em src/remotion/estilo.ts) */
export const TIPOGRAFIAS = ['inter', 'condensada', 'serifa', 'arredondada', 'grotesca', 'mono'] as const;
/** como a palavra-destaque aparece */
export const DESTAQUES_TEXTO = ['sublinhado', 'marca-texto', 'caixa', 'cor', 'contorno', 'neon'] as const;
/** acabamento do personagem: sombra no chão, adesivo (contorno branco) ou brilho */
export const ACABAMENTOS = ['sombra', 'adesivo', 'brilho'] as const;
export const TEXTURAS = ['nenhuma', 'grao', 'linhas', 'pontos'] as const;
/** onde personagem, texto e cartão ficam em cada cena */
export const LAYOUTS = ['padrao', 'invertido', 'texto-gigante', 'personagem-gigante', 'lado'] as const;

export const EstiloSchema = z.object({
  /** nome do look sorteado (ex.: "neon"), só para mostrar */
  look: z.string().default('clássico'),
  fundo: z.enum(FUNDOS_ESTILO).default('suave'),
  tipografia: z.enum(TIPOGRAFIAS).default('inter'),
  maiusculas: z.boolean().default(false),
  destaque: z.enum(DESTAQUES_TEXTO).default('sublinhado'),
  personagem: z.enum(ACABAMENTOS).default('sombra'),
  textura: z.enum(TEXTURAS).default('nenhuma'),
  /** legenda da fala embaixo, palavra por palavra (estilo Reels) */
  legenda: z.boolean().default(false),
  /** barra de progresso no topo */
  barra: z.boolean().default(false),
  /** a tela treme nos sons de impacto */
  tremor: z.boolean().default(false),
});
export type Estilo = z.infer<typeof EstiloSchema>;
export const estiloPadrao = (): Estilo => EstiloSchema.parse({});

/** "claro" | "escuro" | cor sólida em hex */
export const FundoSchema = z.union([z.literal('claro'), z.literal('escuro'), Hex]);
export type Fundo = z.infer<typeof FundoSchema>;

export const CenaSchema = z.object({
  id: z.string(),
  nome: z.string(),
  /** início em segundos */
  em: z.number().min(0),
  /** duração em segundos */
  dura: z.number().min(0.1),
  personagem: PersonagemCenaSchema.nullable(),
  /** texto em tela; a palavra-destaque vai entre asteriscos: "Seu celular *morre* cedo?" */
  texto: z.string(),
  animTexto: AnimTextoSchema,
  /** cartão de UI em texto livre: "bateria 12%", "contador 100→12", "relógio 07:40"… */
  interface: z.string().nullable(),
  fundo: FundoSchema,
  /** composição da cena (onde personagem, texto e cartão ficam) */
  layout: z.enum(LAYOUTS).default('padrao'),
  movimento: MovimentoSchema,
  camera: CameraSchema,
  transicao: TransicaoSchema,
  luz: LuzSchema,
  sons: z.array(SomSchema),
  /** quando personagem, texto e interface aparecem dentro da cena */
  janelas: z
    .object({
      personagem: JanelaSchema.default({ ...JANELAS_PADRAO.personagem }),
      texto: JanelaSchema.default({ ...JANELAS_PADRAO.texto }),
      interface: JanelaSchema.default({ ...JANELAS_PADRAO.interface }),
    })
    .default({
      personagem: { ...JANELAS_PADRAO.personagem },
      texto: { ...JANELAS_PADRAO.texto },
      interface: { ...JANELAS_PADRAO.interface },
    }),
});
export type Cena = z.infer<typeof CenaSchema>;

/* ───────────────────────── ativos enviados ───────────────────────── */

export const AtivoSchema = z.object({
  id: z.string(),
  nome: z.string(),
  /** http(s)://…, /caminho no app ou idb:<chave> (arquivo guardado no navegador) */
  url: z.string(),
  /** duração em segundos (sons) */
  dura: z.number().optional(),
});
export type Ativo = z.infer<typeof AtivoSchema>;

export const ProjetoSchema = z.object({
  versao: z.literal(1),
  nome: z.string(),
  formato: FormatoSchema,
  fps: z.number().int().min(1).max(120),
  paleta: PaletaSchema,
  fontes: FontesSchema,
  logo: z.string().nullable(),
  /** onde a logo aparece: no canto o tempo todo, grande no fim, ou escondida */
  logoModo: z.enum(['canto', 'fim', 'oculto']).default('canto'),
  /** direção de arte: fundo, tipografia, destaque, acabamento, textura, legenda… */
  estilo: EstiloSchema.default(estiloPadrao),
  trilha: TrilhaSchema,
  narracao: NarracaoSchema,
  ativos: z.object({
    personagens: z.array(AtivoSchema),
    sons: z.array(AtivoSchema),
  }),
  cenas: z.array(CenaSchema),
});
export type Projeto = z.infer<typeof ProjetoSchema>;

/* ───────────────────────── utilidades ───────────────────────── */

export function duracaoTotal(projeto: Projeto): number {
  return projeto.cenas.reduce((max, c) => Math.max(max, c.em + c.dura), 0);
}

export function totalQuadros(projeto: Projeto): number {
  return Math.max(1, Math.round(duracaoTotal(projeto) * projeto.fps));
}

export function dimensoes(projeto: Projeto) {
  return FORMATOS[projeto.formato];
}

/** Separa "Seu celular *morre* cedo?" em palavras com a marcação de destaque. */
export function palavrasDoTexto(texto: string): { palavra: string; destaque: boolean }[] {
  const saida: { palavra: string; destaque: boolean }[] = [];
  // pontuação logo depois do destaque ("*quebrada*?") fica grudada na última palavra destacada
  const re = /\*([^*]+)\*([^\s*]*)|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    if (m[1]) {
      const ps = m[1].split(/\s+/).filter(Boolean);
      ps.forEach((p, i) => saida.push({ palavra: i === ps.length - 1 ? p + m![2] : p, destaque: true }));
    } else if (m[3]) {
      saida.push({ palavra: m[3].replace(/\*/g, ''), destaque: false });
    }
  }
  return saida;
}

/** Janela efetiva (em segundos dentro da cena), sempre dentro de [0, dura]. */
export function janelaEfetiva(cena: Cena, elemento: ElementoComJanela): { de: number; ate: number } {
  const j = cena.janelas[elemento];
  const ate = Math.min(cena.dura, j.ate ?? cena.dura);
  const de = Math.max(0, Math.min(j.de, ate - 0.05));
  return { de, ate };
}

export function textoSemMarcas(texto: string): string {
  return texto.replace(/\*/g, '');
}
