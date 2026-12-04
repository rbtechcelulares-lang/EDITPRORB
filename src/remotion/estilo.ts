/**
 * Tipografias do estilo do vídeo (fontes self-hosted via @fontsource, carregadas em
 * src/app/layout.tsx para o editor e em Raiz.tsx para o render).
 */
import type { Estilo } from '@/lib/schema';

export interface Tipo {
  familia: string;
  peso: number;
  espaco: string;
  altura: number;
  /** largura média de uma letra em "em" (para a palavra mais longa caber na tela) */
  largura: number;
}

export const TIPOS: Record<Estilo['tipografia'], Tipo> = {
  inter: { familia: 'Inter', peso: 800, espaco: '-0.03em', altura: 1.04, largura: 0.6 },
  condensada: { familia: 'Anton', peso: 400, espaco: '0.005em', altura: 1.02, largura: 0.47 },
  serifa: { familia: 'DM Serif Display', peso: 400, espaco: '-0.015em', altura: 1.05, largura: 0.56 },
  arredondada: { familia: 'Fredoka', peso: 700, espaco: '-0.01em', altura: 1.04, largura: 0.6 },
  grotesca: { familia: 'Space Grotesk', peso: 700, espaco: '-0.035em', altura: 1.02, largura: 0.6 },
  mono: { familia: 'JetBrains Mono', peso: 700, espaco: '-0.04em', altura: 1.08, largura: 0.62 },
};

/** Fonte do texto em tela: o estilo manda, a não ser no "inter" (aí vale a fonte do projeto). */
export function tipoDoEstilo(estilo: Estilo, fonteDoProjeto: string): Tipo {
  const t = TIPOS[estilo.tipografia];
  if (estilo.tipografia === 'inter') return { ...t, familia: fonteDoProjeto || t.familia };
  return t;
}

/** Largura efetiva por letra, contando as maiúsculas (que são mais largas). */
export const larguraLetra = (t: Tipo, maiusculas: boolean) => t.largura * (maiusculas ? 1.14 : 1);
