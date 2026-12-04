/** Biblioteca de efeitos sonoros. A cor de cada categoria pinta os pontos na trilha EFEITOS. */
export const CATEGORIAS_SOM = {
  pop: { nome: 'pop', cor: '#F472B6' },
  whoosh: { nome: 'whoosh', cor: '#60A5FA' },
  ding: { nome: 'ding', cor: '#FACC15' },
  brilho: { nome: 'brilho', cor: '#FDE68A' },
  glitch: { nome: 'glitch', cor: '#22D3EE' },
  caixa: { nome: 'caixa', cor: '#FB923C' },
  swish: { nome: 'swish', cor: '#A78BFA' },
  riser: { nome: 'riser', cor: '#34D399' },
  notificacao: { nome: 'notificação', cor: '#38BDF8' },
  impacto: { nome: 'impacto', cor: '#EF4444' },
  sucesso: { nome: 'sucesso', cor: '#A3E635' },
  relogio: { nome: 'relógio', cor: '#E2E8F0' },
} as const;

export type CategoriaSom = keyof typeof CATEGORIAS_SOM;

export const SONS: { id: string; categoria: CategoriaSom; nome: string; dura: number }[] = [
  { id: 'pop-bolha-1', categoria: 'pop', nome: 'Pop bolha 1', dura: 0.18 },
  { id: 'pop-bolha-2', categoria: 'pop', nome: 'Pop bolha 2', dura: 0.2 },
  { id: 'whoosh-1', categoria: 'whoosh', nome: 'Whoosh', dura: 0.6 },
  { id: 'ding-1', categoria: 'ding', nome: 'Ding', dura: 0.9 },
  { id: 'brilho-1', categoria: 'brilho', nome: 'Brilho', dura: 0.8 },
  { id: 'glitch-1', categoria: 'glitch', nome: 'Glitch', dura: 0.35 },
  { id: 'caixa-1', categoria: 'caixa', nome: 'Caixa registradora', dura: 0.7 },
  { id: 'swish-1', categoria: 'swish', nome: 'Swish', dura: 0.4 },
  { id: 'riser-1', categoria: 'riser', nome: 'Riser', dura: 1.6 },
  { id: 'notificacao-1', categoria: 'notificacao', nome: 'Notificação', dura: 0.5 },
  { id: 'impacto-1', categoria: 'impacto', nome: 'Impacto grave', dura: 0.7 },
  { id: 'impacto-2', categoria: 'impacto', nome: 'Impacto seco', dura: 0.5 },
  { id: 'sucesso-1', categoria: 'sucesso', nome: 'Sucesso', dura: 1.0 },
  { id: 'relogio-1', categoria: 'relogio', nome: 'Tique-taque', dura: 1.2 },
];

export function categoriaDoSom(nome: string): CategoriaSom {
  const exato = SONS.find((s) => s.id === nome);
  if (exato) return exato.categoria;
  const prefixo = nome.split('-')[0].normalize('NFD').replace(/[̀-ͯ]/g, '') as CategoriaSom;
  return prefixo in CATEGORIAS_SOM ? prefixo : 'pop';
}

export function corDoSom(nome: string) {
  if (!SONS.some((s) => s.id === nome) && !(nome.split('-')[0] in CATEGORIAS_SOM)) return '#E2E8F0';
  return CATEGORIAS_SOM[categoriaDoSom(nome)].cor;
}

/** Trilhas que já vêm com o app (geradas por scripts/gerar-sons.mjs). */
export const TRILHAS_EMBUTIDAS: Record<string, string> = {
  'lofi-tech.wav': '/trilhas/lofi-tech.wav',
  'lofi-tech.mp3': '/trilhas/lofi-tech.wav',
  'lofi-tech': '/trilhas/lofi-tech.wav',
};

/** Endereço do arquivo de um som: enviado pelo usuário ou da biblioteca embutida. */
export function urlDoSom(nome: string, enviados: { id: string; url: string }[]): string | null {
  const e = enviados.find((s) => s.id === nome);
  if (e) return e.url;
  return SONS.some((s) => s.id === nome) ? `/sons/${nome}.wav` : null;
}

export function duracaoDoSom(nome: string, enviados: { id: string; dura?: number }[]): number {
  return SONS.find((s) => s.id === nome)?.dura ?? enviados.find((s) => s.id === nome)?.dura ?? 2;
}

export function urlDaTrilha(t: { nome: string; arquivo: string | null }): string | null {
  return t.arquivo ?? TRILHAS_EMBUTIDAS[t.nome] ?? null;
}

/** dB → ganho linear */
export const dbParaGanho = (db: number) => Math.pow(10, db / 20);
