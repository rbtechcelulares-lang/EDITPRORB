/**
 * Biblioteca de personagens emoji (Microsoft Fluent Emoji, versão Color, licença MIT).
 * Os SVGs ficam em public/emoji/<id>.svg; a lista com nome e etiquetas em português está em emojis.json
 * (é dela que o script `npm run baixar-emojis` baixa os arquivos).
 */
import lista from './emojis.json';

export const CATEGORIAS_EMOJI = {
  tecnologia: { nome: 'Tecnologia', glyph: '📱' },
  loja: { nome: 'Loja e dinheiro', glyph: '🛍️' },
  tempo: { nome: 'Tempo', glyph: '⏱️' },
  rostos: { nome: 'Rostos', glyph: '😀' },
  gestos: { nome: 'Gestos', glyph: '👍' },
  pessoas: { nome: 'Pessoas', glyph: '🧑‍🔧' },
  simbolos: { nome: 'Efeitos e símbolos', glyph: '✨' },
  comida: { nome: 'Comida', glyph: '🍕' },
  bichos: { nome: 'Bichos', glyph: '🐶' },
  lugares: { nome: 'Lugares e transporte', glyph: '🚚' },
} as const;
export type CategoriaEmoji = keyof typeof CATEGORIAS_EMOJI;

export interface Emoji {
  id: string;
  nome: string;
  glyph: string;
  categoria: CategoriaEmoji;
  tags: string[];
  /** caminho no repositório do Fluent Emoji (só o script de download usa) */
  fluent: string;
}

export const EMOJIS = lista as Emoji[];
const POR_ID = new Map(EMOJIS.map((e) => [e.id, e]));

export const emoji = (id: string): Emoji | undefined => POR_ID.get(id);
export const ehEmoji = (id: string) => POR_ID.has(id);
/** Caminho do app ("/emoji/foguete.svg"): no render vira staticFile ou base + caminho (ver absoluta). */
export const urlDoEmoji = (id: string) => `/emoji/${id}.svg`;

/** minúsculas sem acento */
export const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

/** Busca por nome, id ou etiqueta (sem acento), opcionalmente numa categoria. */
export function buscarEmojis(termo: string, categoria?: CategoriaEmoji | null): Emoji[] {
  const t = normalizar(termo.trim());
  const base = categoria ? EMOJIS.filter((e) => e.categoria === categoria) : EMOJIS;
  if (!t) return base;
  const pontos = (e: Emoji) => {
    const nome = normalizar(e.nome);
    if (nome === t || e.id === t) return 4;
    if (nome.startsWith(t)) return 3;
    if (e.tags.some((g) => normalizar(g) === t)) return 2.5;
    if (nome.includes(t) || e.tags.some((g) => normalizar(g).includes(t))) return 1;
    return 0;
  };
  return base
    .map((e) => [e, pontos(e)] as const)
    .filter(([, p]) => p > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([e]) => e);
}

const PALAVRAS_VAZIAS = new Set('a o as os de da do das dos e em no na nos nas um uma com para por que se seu sua mais muito ja la ou te voce tem ta esta isso esse essa'.split(' '));

/** O emoji que mais combina com um texto livre (para o modo demonstração e para "crie um personagem…" sem Claude). */
export function emojiMaisProximo(texto: string, evitar: string[] = []): Emoji | null {
  const palavras = normalizar(texto)
    .split(/[^a-z0-9%]+/)
    .filter((w) => w.length > 2 && !PALAVRAS_VAZIAS.has(w));
  if (!palavras.length) return null;
  let melhor: Emoji | null = null;
  let max = 0;
  for (const e of EMOJIS) {
    if (evitar.includes(e.id)) continue;
    const nome = normalizar(e.nome);
    const alvo = [nome, ...e.tags.map(normalizar)];
    let p = 0;
    palavras.forEach((w, i) => {
      // vale o melhor encaixe da palavra (sem somar nome e etiqueta iguais); o nome desempata e a 1ª palavra pesa mais
      let m = 0;
      for (const a of alvo) {
        if (a === w) m = Math.max(m, 3);
        else if (a.split(' ').includes(w)) m = Math.max(m, 2);
        else if (w.length > 3 && (a.startsWith(w) || (w.startsWith(a.split(' ')[0]) && a.split(' ')[0].length > 3))) m = Math.max(m, 1);
      }
      if (m && nome === w) m += 1;
      p += m * (i === 0 ? 1.5 : 1);
    });
    if (p > max) {
      max = p;
      melhor = e;
    }
  }
  return melhor;
}

/** Catálogo compacto para os agentes: "id: etiqueta, etiqueta" por categoria. */
export function catalogoParaAgentes(): Record<string, string[]> {
  const r: Record<string, string[]> = {};
  for (const e of EMOJIS) (r[e.categoria] ??= []).push(`${e.id}: ${e.tags.slice(0, 3).join(', ')}`);
  return r;
}
