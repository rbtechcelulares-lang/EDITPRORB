import type { Formato } from '@/lib/schema';

/** Margens que nada importante pode cruzar (Reels/Stories têm UI em cima e embaixo). */
export function areaSegura(formato: Formato, w: number, h: number) {
  if (formato === '9:16') return { esquerda: w * 0.07, direita: w * 0.07, topo: h * 0.11, base: h * 0.2 };
  if (formato === '4:5') return { esquerda: w * 0.07, direita: w * 0.07, topo: h * 0.07, base: h * 0.09 };
  return { esquerda: w * 0.06, direita: w * 0.06, topo: h * 0.08, base: h * 0.08 };
}

export interface LayoutCena {
  personagem: { cx: number; cy: number; tam: number };
  interface: { cx: number; cy: number; escala: number };
  texto: { x: number; y: number; largura: number; alinhar: 'left' | 'center'; fonte: number };
}

/** Onde cada elemento fica em cada formato (dentro da área segura). */
export function layoutDoFormato(formato: Formato, w: number, h: number): LayoutCena {
  const seg = areaSegura(formato, w, h);
  if (formato === '16:9') {
    const tam = h * 0.6;
    return {
      personagem: { cx: w * 0.3, cy: h * 0.53, tam },
      interface: { cx: w * 0.3 + tam * 0.52, cy: h * 0.26, escala: 1 },
      texto: { x: w * 0.53, y: h * 0.5, largura: w - seg.direita - w * 0.53, alinhar: 'left', fonte: 104 },
    };
  }
  const tam = formato === '9:16' ? w * 0.62 : w * 0.5;
  const cy = formato === '9:16' ? h * 0.4 : h * 0.38;
  return {
    personagem: { cx: w * 0.5, cy, tam },
    interface: { cx: w * 0.5 + tam * 0.42, cy: cy - tam * 0.5, escala: 1 },
    texto: {
      x: seg.esquerda,
      y: formato === '9:16' ? h * 0.68 : h * 0.74,
      largura: w - seg.esquerda - seg.direita,
      alinhar: 'center',
      fonte: formato === '9:16' ? 96 : 84,
    },
  };
}
