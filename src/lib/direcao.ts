/**
 * Direção de arte sorteada: cada comando gera um vídeo com outra cara.
 *
 * Um LOOK é uma combinação curada (fundo, tipografia, destaque, acabamento do personagem, textura,
 * legenda, barra, tremor) com várias paletas, um ritmo de fundos, layouts, transições, estilos de
 * texto e o traço dos personagens desenhados pela IA. A semente sorteia o look (evitando os últimos
 * usados e puxando pelo tom), a paleta, a ordem dos layouts e o ÂNGULO do roteiro (POV, pergunta,
 * contagem…). Os agentes recebem a direção; no modo demonstração ela é aplicada direto.
 */
import type { Brief, DirecaoBrief } from './agentes-partes';
import type { Cena, Estilo, Fundo, Paleta, Projeto } from './schema';
import { EstiloSchema } from './schema';

/* ───────────────────────── sorteio com semente ───────────────────────── */

/** gerador pseudoaleatório (mulberry32): mesma semente, mesmo vídeo */
export function sorteador(semente: number) {
  let a = semente >>> 0 || 1;
  const prox = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const um = <T,>(xs: readonly T[]) => xs[Math.floor(prox() * xs.length) % xs.length];
  return { prox, um };
}

export const novaSemente = () => Math.floor(Math.random() * 2 ** 31) + 1;

/* ───────────────────────── looks ───────────────────────── */

type Ritmo = ('claro' | 'escuro' | 'destaque' | 'extra0' | 'extra1')[];
type PaletaBase = Omit<Paleta, 'extras'> & { extras: string[] };

export interface Look {
  id: string;
  nome: string;
  descricao: string;
  estilo: Omit<Estilo, 'look'>;
  paletas: PaletaBase[];
  /** fundos das cenas, em ciclo (a última cena usa `fim`) */
  ritmo: Ritmo;
  fim: Ritmo[number];
  layouts: Cena['layout'][];
  gancho: Cena['layout'][];
  transicoes: Cena['transicao']['tipo'][];
  estilosTexto: Cena['animTexto']['estilo'][];
  movimentos: Cena['movimento']['preset'][];
  /** como a IA desenha os personagens novos neste look */
  desenho: string;
  tons: Brief['tom'][];
}

const E = (e: Partial<Estilo>): Omit<Estilo, 'look'> => {
  const { look: _l, ...resto } = EstiloSchema.parse(e);
  return resto;
};

export const LOOKS: Look[] = [
  {
    id: 'neon',
    nome: 'Neon',
    descricao: 'noite, grade luminosa, letras condensadas em caixa alta com brilho neon',
    estilo: E({ fundo: 'grade', tipografia: 'condensada', maiusculas: true, destaque: 'neon', personagem: 'brilho', textura: 'linhas', barra: true, tremor: true }),
    paletas: [
      { destaque: '#39FF88', claro: '#EDEBFF', escuro: '#07060F', texto: '#0E0C18', extras: ['#FF2BD6', '#00E5FF', '#FFE600'] },
      { destaque: '#FF2BD6', claro: '#FFEAF9', escuro: '#0A0614', texto: '#140A1E', extras: ['#00E5FF', '#39FF88', '#FFE600'] },
      { destaque: '#00E5FF', claro: '#E6FBFF', escuro: '#050B14', texto: '#07131F', extras: ['#FF2BD6', '#B6FF3B', '#FFB800'] },
    ],
    ritmo: ['escuro'],
    fim: 'escuro',
    layouts: ['texto-gigante', 'padrao', 'personagem-gigante', 'lado'],
    gancho: ['texto-gigante', 'personagem-gigante'],
    transicoes: ['flash', 'zoom', 'corte'],
    estilosTexto: ['gigante', 'palavra'],
    movimentos: ['pop', 'quica', 'desliza'],
    desenho: 'neon line art: contornos grossos e luminosos em cores neon, poucos preenchimentos, sem fundo',
    tons: ['urgente', 'divertido'],
  },
  {
    id: 'pop',
    nome: 'Pop',
    descricao: 'cores chapadas, bolinhas, palavra-destaque numa caixa torta, personagens como figurinha',
    estilo: E({ fundo: 'bolinhas', tipografia: 'arredondada', destaque: 'caixa', personagem: 'adesivo', textura: 'pontos', tremor: true }),
    paletas: [
      { destaque: '#FF3D7F', claro: '#FFF4D6', escuro: '#1B1033', texto: '#1B1033', extras: ['#FFC800', '#3D7BFF', '#00C2A8'] },
      { destaque: '#3D5AFE', claro: '#FFE9F3', escuro: '#10122B', texto: '#10122B', extras: ['#FF8A00', '#FF3D7F', '#00D68F'] },
      { destaque: '#FF6A00', claro: '#EAF7FF', escuro: '#151026', texto: '#151026', extras: ['#7C4DFF', '#FFD400', '#00BFA5'] },
    ],
    ritmo: ['claro', 'extra0', 'claro', 'destaque'],
    fim: 'destaque',
    layouts: ['padrao', 'lado', 'invertido', 'personagem-gigante'],
    gancho: ['personagem-gigante', 'texto-gigante'],
    transicoes: ['wipe', 'desliza', 'zoom'],
    estilosTexto: ['palavra', 'gigante'],
    movimentos: ['quica', 'pop', 'balanca', 'rola'],
    desenho: 'figurinha cartoon flat com cores chapadas e saturadas, contorno escuro grosso, olhos grandes e expressivos',
    tons: ['divertido', 'urgente'],
  },
  {
    id: 'editorial',
    nome: 'Editorial',
    descricao: 'papel creme, serifa elegante, marca-texto, grão de filme e legenda',
    estilo: E({ fundo: 'liso', tipografia: 'serifa', destaque: 'marca-texto', personagem: 'adesivo', textura: 'grao', legenda: true }),
    paletas: [
      { destaque: '#FF5A36', claro: '#F4EFE6', escuro: '#1D1A16', texto: '#1D1A16', extras: ['#2B59FF', '#F2C94C'] },
      { destaque: '#2B59FF', claro: '#EFEDE8', escuro: '#15171C', texto: '#15171C', extras: ['#FF7A59', '#9ED0A8'] },
      { destaque: '#0F8F6B', claro: '#F3F0E8', escuro: '#18201C', texto: '#18201C', extras: ['#FFB547', '#E86A92'] },
    ],
    ritmo: ['claro', 'claro', 'escuro'],
    fim: 'claro',
    layouts: ['lado', 'texto-gigante', 'invertido', 'padrao'],
    gancho: ['texto-gigante'],
    transicoes: ['blur', 'desliza', 'corte'],
    estilosTexto: ['linha', 'palavra', 'maquina'],
    movimentos: ['desliza', 'pop', 'balanca'],
    desenho: 'ilustração editorial de revista: formas simples, textura de papel, paleta reduzida, traço de pincel',
    tons: ['premium', 'didatico'],
  },
  {
    id: 'tech',
    nome: 'Tech',
    descricao: 'grade azul, grotesca moderna, barra de progresso, legenda e linhas de monitor',
    estilo: E({ fundo: 'grade', tipografia: 'grotesca', destaque: 'sublinhado', personagem: 'brilho', textura: 'linhas', legenda: true, barra: true }),
    paletas: [
      { destaque: '#4D7CFF', claro: '#E8EEFF', escuro: '#0A1020', texto: '#0A1020', extras: ['#00E0B8', '#FFB020'] },
      { destaque: '#00E0B8', claro: '#E6FFF9', escuro: '#061513', texto: '#061513', extras: ['#4D7CFF', '#FF5C8A'] },
    ],
    ritmo: ['escuro', 'claro'],
    fim: 'escuro',
    layouts: ['lado', 'padrao', 'invertido', 'texto-gigante'],
    gancho: ['texto-gigante', 'lado'],
    transicoes: ['zoom', 'wipe', 'blur'],
    estilosTexto: ['maquina', 'palavra'],
    movimentos: ['desliza', 'pop'],
    desenho: 'ícone 3D isométrico de tecnologia, vidro e metal, luz azul de borda, cantos arredondados',
    tons: ['didatico', 'premium'],
  },
  {
    id: 'aurora',
    nome: 'Aurora',
    descricao: 'malha de gradiente girando, glow, grão suave e legenda',
    estilo: E({ fundo: 'malha', tipografia: 'inter', destaque: 'cor', personagem: 'brilho', textura: 'grao', legenda: true }),
    paletas: [
      { destaque: '#FF6AD5', claro: '#F6F0FF', escuro: '#140B2E', texto: '#140B2E', extras: ['#7B5CFF', '#FFB86B', '#38E1FF'] },
      { destaque: '#FFB86B', claro: '#FFF5EC', escuro: '#1B0F24', texto: '#1B0F24', extras: ['#FF5E87', '#8A5CFF', '#4DD9FF'] },
      { destaque: '#38E1FF', claro: '#ECFBFF', escuro: '#0A1430', texto: '#0A1430', extras: ['#9B5CFF', '#FF6AD5', '#7CFFB2'] },
    ],
    ritmo: ['escuro', 'escuro', 'claro'],
    fim: 'escuro',
    layouts: ['personagem-gigante', 'padrao', 'texto-gigante', 'invertido'],
    gancho: ['personagem-gigante', 'texto-gigante'],
    transicoes: ['blur', 'zoom', 'flash'],
    estilosTexto: ['palavra', 'gigante', 'linha'],
    movimentos: ['pop', 'balanca', 'desliza'],
    desenho: 'estilo 3D fofo de brinquedo de vinil, gradientes suaves, brilho especular, sombras macias',
    tons: ['premium', 'divertido'],
  },
  {
    id: 'oferta',
    nome: 'Oferta',
    descricao: 'raios girando, vermelho e amarelo, caixa alta condensada, tremida nos impactos',
    estilo: E({ fundo: 'raios', tipografia: 'condensada', maiusculas: true, destaque: 'caixa', personagem: 'adesivo', tremor: true, barra: true }),
    paletas: [
      { destaque: '#FFE14D', claro: '#FFF6D9', escuro: '#14080A', texto: '#14080A', extras: ['#E8132B', '#FF7A00'] },
      { destaque: '#FFD400', claro: '#FFF8E1', escuro: '#0B0B12', texto: '#0B0B12', extras: ['#2B3BFF', '#FF2E63'] },
    ],
    ritmo: ['extra0', 'escuro', 'extra0', 'claro'],
    fim: 'extra0',
    layouts: ['texto-gigante', 'personagem-gigante', 'padrao'],
    gancho: ['texto-gigante'],
    transicoes: ['flash', 'zoom', 'wipe'],
    estilosTexto: ['gigante', 'palavra'],
    movimentos: ['quica', 'pop', 'rola'],
    desenho: 'figurinha de promoção estilo varejo: cores chapadas vibrantes, contorno branco grosso, expressão empolgada',
    tons: ['urgente'],
  },
  {
    id: 'minimal',
    nome: 'Minimal',
    descricao: 'branco, preto e uma cor só, grotesca limpa, muito respiro',
    estilo: E({ fundo: 'liso', tipografia: 'grotesca', destaque: 'cor', personagem: 'sombra' }),
    paletas: [
      { destaque: '#0057FF', claro: '#FFFFFF', escuro: '#0B0B0C', texto: '#0B0B0C', extras: ['#FF4D00'] },
      { destaque: '#FF4D00', claro: '#F7F7F5', escuro: '#111111', texto: '#111111', extras: ['#0057FF'] },
      { destaque: '#111111', claro: '#FFFFFF', escuro: '#111111', texto: '#111111', extras: ['#00C853'] },
    ],
    ritmo: ['claro', 'claro', 'escuro'],
    fim: 'claro',
    layouts: ['lado', 'texto-gigante', 'padrao', 'invertido'],
    gancho: ['texto-gigante', 'lado'],
    transicoes: ['corte', 'desliza', 'blur'],
    estilosTexto: ['linha', 'palavra'],
    movimentos: ['desliza', 'pop', 'nenhum'],
    desenho: 'ícone minimalista geométrico, duas cores no máximo, linhas limpas, sem contorno',
    tons: ['premium', 'didatico'],
  },
  {
    id: 'retro',
    nome: 'Retrô',
    descricao: 'listras anos 70, cores quentes, caixa alta condensada e retícula',
    estilo: E({ fundo: 'listras', tipografia: 'condensada', maiusculas: true, destaque: 'caixa', personagem: 'adesivo', textura: 'pontos' }),
    paletas: [
      { destaque: '#E85D2A', claro: '#FFF1D6', escuro: '#2A1B12', texto: '#2A1B12', extras: ['#2E8B88', '#F2B134'] },
      { destaque: '#D7263D', claro: '#FBEBD3', escuro: '#22181C', texto: '#22181C', extras: ['#F49D37', '#3F88C5'] },
    ],
    ritmo: ['claro', 'extra0', 'destaque', 'claro'],
    fim: 'destaque',
    layouts: ['padrao', 'invertido', 'personagem-gigante', 'lado'],
    gancho: ['personagem-gigante', 'texto-gigante'],
    transicoes: ['wipe', 'desliza', 'corte'],
    estilosTexto: ['palavra', 'gigante'],
    movimentos: ['rola', 'quica', 'balanca'],
    desenho: 'cartoon retrô anos 30 (rubber hose): olhos de torta, luvas brancas, cores quentes desbotadas',
    tons: ['divertido'],
  },
  {
    id: 'verao',
    nome: 'Verão',
    descricao: 'ondas no rodapé, cores tropicais, letras arredondadas e marca-texto',
    estilo: E({ fundo: 'ondas', tipografia: 'arredondada', destaque: 'marca-texto', personagem: 'adesivo', legenda: true }),
    paletas: [
      { destaque: '#FF6B4A', claro: '#E9FBFF', escuro: '#06303A', texto: '#06303A', extras: ['#00B8A9', '#FFD23F'] },
      { destaque: '#00B8A9', claro: '#FFF7E8', escuro: '#173042', texto: '#173042', extras: ['#FF8FAB', '#FFC93C'] },
    ],
    ritmo: ['claro', 'claro', 'destaque'],
    fim: 'claro',
    layouts: ['padrao', 'personagem-gigante', 'lado', 'invertido'],
    gancho: ['personagem-gigante'],
    transicoes: ['desliza', 'wipe', 'blur'],
    estilosTexto: ['palavra', 'linha'],
    movimentos: ['balanca', 'quica', 'pop'],
    desenho: 'ilustração flat alegre de verão, formas orgânicas, cores tropicais, sombras simples',
    tons: ['divertido'],
  },
  {
    id: 'luxo',
    nome: 'Luxo',
    descricao: 'preto e dourado, serifa, brilho e grão de cinema',
    estilo: E({ fundo: 'suave', tipografia: 'serifa', destaque: 'cor', personagem: 'brilho', textura: 'grao' }),
    paletas: [
      { destaque: '#D4AF37', claro: '#F3EEE4', escuro: '#0C0B0A', texto: '#0C0B0A', extras: ['#8C7A5B', '#F5E6C4'] },
      { destaque: '#C9A86A', claro: '#F1ECE3', escuro: '#101418', texto: '#101418', extras: ['#5B6B7A', '#E8D5B0'] },
    ],
    ritmo: ['escuro'],
    fim: 'escuro',
    layouts: ['personagem-gigante', 'lado', 'texto-gigante'],
    gancho: ['personagem-gigante'],
    transicoes: ['blur', 'corte', 'zoom'],
    estilosTexto: ['linha', 'palavra'],
    movimentos: ['desliza', 'pop', 'nenhum'],
    desenho: 'render 3D de produto premium, materiais metálicos e vidro, iluminação de estúdio, reflexos dourados',
    tons: ['premium'],
  },
  {
    id: 'story',
    nome: 'Story',
    descricao: 'malha clara, caixa alta, marca-texto, legenda grande, barra e tremida — cara de Reels',
    estilo: E({ fundo: 'malha', tipografia: 'inter', maiusculas: true, destaque: 'marca-texto', personagem: 'adesivo', legenda: true, barra: true, tremor: true }),
    paletas: [
      { destaque: '#7C3AED', claro: '#F5F3FF', escuro: '#121022', texto: '#121022', extras: ['#22C55E', '#F59E0B', '#EC4899'] },
      { destaque: '#EC4899', claro: '#FFF1F7', escuro: '#1A0F1A', texto: '#1A0F1A', extras: ['#06B6D4', '#FACC15', '#8B5CF6'] },
    ],
    ritmo: ['claro', 'escuro', 'claro'],
    fim: 'destaque',
    layouts: ['texto-gigante', 'padrao', 'personagem-gigante', 'lado', 'invertido'],
    gancho: ['texto-gigante'],
    transicoes: ['zoom', 'flash', 'desliza'],
    estilosTexto: ['gigante', 'palavra'],
    movimentos: ['pop', 'quica', 'desliza'],
    desenho: 'emoji 3D brilhante estilo Fluent, gradientes suaves, expressão exagerada',
    tons: ['divertido', 'urgente', 'didatico'],
  },
  {
    id: 'classico',
    nome: 'Clássico',
    descricao: 'o visual original do Motion Studio: gradiente suave, sublinhado e sombra',
    estilo: E({}),
    paletas: [{ destaque: '#2F6BFF', claro: '#F3F1FF', escuro: '#11101A', texto: '#16141F', extras: ['#FF4D8D', '#FFC83D', '#22D3EE', '#7CFF6B'] }],
    ritmo: ['claro', 'escuro'],
    fim: 'destaque',
    layouts: ['padrao', 'lado', 'invertido'],
    gancho: ['padrao'],
    transicoes: ['blur', 'wipe', 'zoom'],
    estilosTexto: ['palavra', 'gigante', 'linha'],
    movimentos: ['quica', 'pop', 'desliza'],
    desenho: 'emoji 3D brilhante estilo Fluent, gradientes suaves',
    tons: ['divertido', 'didatico'],
  },
];

export const lookPorId = (id: string) => LOOKS.find((l) => l.id === id || normal(l.nome) === normal(id));
const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/* ───────────────────────── ângulos do roteiro ───────────────────────── */

export const ANGULOS = [
  { id: 'pergunta', instrucao: 'Abra com uma pergunta que o cliente já se fez ("Seu celular…?").', gancho: (a: string) => `Você também sofre com ${a.toLowerCase()}?` },
  { id: 'pov', instrucao: 'Abra com "POV:" descrevendo, em primeira pessoa, a situação do cliente.', gancho: (a: string) => `POV: você precisa de ${a.toLowerCase()} e não sabe onde.` },
  { id: 'contagem', instrucao: 'Estruture como contagem: "3 motivos…", "2 sinais…", numerando cada cena.', gancho: () => '3 motivos pra resolver isso hoje.' },
  { id: 'antes-depois', instrucao: 'Mostre o antes (problema) e o depois (resultado), com uma virada clara no meio.', gancho: () => 'Antes: dor de cabeça. Depois: tudo resolvido.' },
  { id: 'mito', instrucao: 'Abra derrubando um mito ("Não, não precisa…") e mostre a verdade.', gancho: () => 'Não, você não precisa gastar uma fortuna.' },
  { id: 'segredo', instrucao: 'Abra prometendo um segredo/bastidor que pouca gente conta.', gancho: () => 'Ninguém te conta isso.' },
  { id: 'desafio', instrucao: 'Abra com um desafio ou contra-relógio ("Em 15 segundos…").', gancho: () => 'Em 15 segundos você vai entender.' },
  { id: 'cliente', instrucao: 'Conte como a história curta de um cliente (sem inventar nome nem número).', gancho: () => 'Chegou aqui desesperado. Saiu sorrindo.' },
] as const;
export type Angulo = (typeof ANGULOS)[number]['id'];

/* ───────────────────────── a direção sorteada ───────────────────────── */

export interface Direcao {
  semente: number;
  look: string;
  nomeLook: string;
  descricaoLook: string;
  angulo: Angulo;
  instrucaoAngulo: string;
  estilo: Estilo;
  paleta: Paleta;
  /** um por cena (até 8), na ordem */
  layouts: Cena['layout'][];
  fundos: ('claro' | 'escuro' | 'destaque' | string)[];
  transicoes: Cena['transicao']['tipo'][];
  estilosTexto: Cena['animTexto']['estilo'][];
  movimentos: Cena['movimento']['preset'][];
  desenho: string;
}

export interface PedidoDirecao {
  semente: number;
  tom: Brief['tom'];
  /** look pedido pelo usuário ("estilo neon"); vazio = sortear */
  look?: string;
  angulo?: string;
  /** looks usados por último (não repetir) */
  recentes?: string[];
  /** cores da marca: mantém o destaque do projeto */
  destaqueDaMarca?: string | null;
  /** ângulo usado na versão anterior (não repetir quando nenhum foi pedido) */
  anguloAnterior?: string;
}

export function sortearDirecao(pedido: PedidoDirecao): Direcao {
  const { um, prox } = sorteador(pedido.semente);
  const forcado = pedido.look ? lookPorId(pedido.look) : undefined;
  let look = forcado;
  if (!look) {
    // peso: 3 se combina com o tom, 1 se não; os recentes ficam de fora (se sobrar algum)
    const recentes = new Set(pedido.recentes ?? []);
    const livres = LOOKS.filter((l) => l.id !== 'classico' && !recentes.has(l.id));
    const opcoes = livres.length ? livres : LOOKS.filter((l) => l.id !== 'classico');
    const pesos = opcoes.map((l) => (l.tons.includes(pedido.tom) ? 3 : 1));
    let r = prox() * pesos.reduce((a, b) => a + b, 0);
    look = opcoes[opcoes.length - 1];
    for (let i = 0; i < opcoes.length; i++) {
      r -= pesos[i];
      if (r <= 0) {
        look = opcoes[i];
        break;
      }
    }
  }
  const base = um(look.paletas);
  const paleta: Paleta = { ...base, extras: [...base.extras] };
  if (pedido.destaqueDaMarca && /^#[0-9a-f]{6}$/i.test(pedido.destaqueDaMarca)) {
    // marca manda no destaque; o destaque do look vira uma cor extra
    if (paleta.destaque.toLowerCase() !== pedido.destaqueDaMarca.toLowerCase()) paleta.extras = [paleta.destaque, ...paleta.extras].slice(0, 4);
    paleta.destaque = pedido.destaqueDaMarca.toUpperCase();
  }

  const livresA = ANGULOS.filter((a) => a.id !== pedido.anguloAnterior);
  const angulo = (ANGULOS.find((a) => a.id === pedido.angulo) ?? um(livresA.length ? livresA : [...ANGULOS])).id;

  // layouts: o gancho abre, depois embaralha sem repetir o vizinho
  const layouts: Cena['layout'][] = [um(look.gancho)];
  for (let i = 1; i < 8; i++) {
    const opcoes = look.layouts.filter((l) => l !== layouts[i - 1]);
    layouts.push(um(opcoes.length ? opcoes : look.layouts));
  }
  const desloc = Math.floor(prox() * look.ritmo.length);
  const fundos = Array.from({ length: 8 }, (_, i) => corDoRitmo(look.ritmo[(i + desloc) % look.ritmo.length], paleta));
  const embaralhar = <T,>(xs: T[]) => [...xs].sort(() => prox() - 0.5);

  return {
    semente: pedido.semente,
    look: look.id,
    nomeLook: look.nome,
    descricaoLook: look.descricao,
    angulo,
    instrucaoAngulo: ANGULOS.find((a) => a.id === angulo)!.instrucao,
    estilo: { ...look.estilo, look: look.nome },
    paleta,
    layouts,
    fundos: [...fundos, corDoRitmo(look.fim, paleta)],
    transicoes: embaralhar(look.transicoes),
    estilosTexto: embaralhar(look.estilosTexto),
    movimentos: embaralhar(look.movimentos),
    desenho: look.desenho,
  };
}

function corDoRitmo(r: Ritmo[number], p: Paleta): string {
  if (r === 'extra0') return p.extras[0] ?? p.destaque;
  if (r === 'extra1') return p.extras[1] ?? p.destaque;
  return r;
}

/** Fundo da cena i (de n) segundo a direção: a última cena usa o fundo de fechamento. */
export function fundoDaDirecao(d: Direcao, i: number, n: number, p: Projeto): Fundo {
  const f = i === n - 1 ? d.fundos[d.fundos.length - 1] : d.fundos[i % (d.fundos.length - 1)];
  if (f === 'destaque') return p.paleta.destaque as Fundo;
  return f as Fundo;
}

/** Aplica estilo e paleta da direção ao projeto (layouts e fundos vão por cena, nos agentes). */
export function aplicarDirecao(p: Projeto, d: Direcao): Projeto {
  return { ...p, estilo: { ...d.estilo }, paleta: { ...d.paleta, extras: [...d.paleta.extras] } };
}

/**
 * Veste o vídeo atual com outra direção de arte, sem chamar os agentes: o roteiro, a fala, os
 * personagens e os cartões ficam; mudam estilo, paleta e, por cena, layout, fundo, transição de
 * entrada, estilo do texto e o movimento do personagem. É instantâneo e não gasta crédito.
 */
export function vestirProjeto(p: Projeto, d: Direcao): Projeto {
  const base = aplicarDirecao(p, d);
  const n = base.cenas.length;
  const cenas = base.cenas.map((c, i) => ({
    ...c,
    layout: d.layouts[i % d.layouts.length],
    fundo: fundoDaDirecao(d, i, n, base),
    transicao: { ...c.transicao, tipo: i === 0 ? ('corte' as const) : d.transicoes[(i - 1) % d.transicoes.length], cor: null },
    animTexto: { ...c.animTexto, estilo: d.estilosTexto[i % d.estilosTexto.length] },
    movimento: { ...c.movimento, preset: d.movimentos[i % d.movimentos.length] },
  }));
  return { ...base, cenas };
}

/** Resumo curto que vai no briefing dos agentes do Claude. */
export function direcaoParaAgentes(d: Direcao): DirecaoBrief {
  return {
    look: `${d.nomeLook}: ${d.descricaoLook}`,
    angulo: `${d.angulo}: ${d.instrucaoAngulo}`,
    layoutsSugeridos: d.layouts,
    fundosSugeridos: d.fundos,
    transicoesDoLook: d.transicoes,
    estilosDeTextoDoLook: d.estilosTexto,
    movimentosDoLook: d.movimentos,
    tracoDosPersonagensNovos: d.desenho,
  };
}

/* ───────────────────────── memória dos looks usados ───────────────────────── */

const CHAVE_RECENTES = 'motion-studio:looks-recentes';

export function looksRecentes(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_RECENTES) ?? '[]');
  } catch {
    return [];
  }
}

export function lembrarLook(id: string) {
  try {
    const l = [id, ...looksRecentes().filter((x) => x !== id)].slice(0, 4);
    localStorage.setItem(CHAVE_RECENTES, JSON.stringify(l));
  } catch {
    /* sem localStorage (render) */
  }
}
