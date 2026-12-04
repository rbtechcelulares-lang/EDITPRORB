import type { Cena, Formato } from '@/lib/schema';

/** Margens que nada importante pode cruzar (Reels/Stories têm UI em cima e embaixo). */
export function areaSegura(formato: Formato, w: number, h: number) {
  if (formato === '9:16') return { esquerda: w * 0.07, direita: w * 0.07, topo: h * 0.11, base: h * 0.2 };
  if (formato === '4:5') return { esquerda: w * 0.07, direita: w * 0.07, topo: h * 0.07, base: h * 0.09 };
  return { esquerda: w * 0.06, direita: w * 0.06, topo: h * 0.08, base: h * 0.08 };
}

export interface LayoutCena {
  personagem: { cx: number; cy: number; tam: number };
  interface: { cx: number; cy: number; escala: number };
  /** y = centro da faixa do texto; alto = altura da faixa (a fonte encolhe até o texto caber nela) */
  texto: { x: number; y: number; largura: number; alinhar: 'left' | 'center'; fonte: number; alto: number };
}

/** Faixa vertical [topo, fim] → centro e altura do texto. */
const faixa = (topo: number, fim: number) => ({ y: (topo + fim) / 2, alto: Math.max(40, fim - topo) });

/** Onde fica a legenda da fala (centro vertical) quando o estilo pede legenda. */
export function posicaoLegenda(formato: Formato, w: number, h: number) {
  const seg = areaSegura(formato, w, h);
  const y = formato === '9:16' ? h * 0.755 : formato === '4:5' ? h * 0.855 : h * 0.86;
  return { y, x: seg.esquerda, largura: w - seg.esquerda - seg.direita, fonte: formato === '16:9' ? 58 : formato === '9:16' ? 70 : 60 };
}

type TipoLayout = Cena['layout'];

/**
 * Onde cada elemento fica, por formato e por layout da cena (sempre dentro da área segura).
 * Com legenda, o conteúdo sobe um pouco para deixar a faixa de baixo livre.
 */
export function layoutDoFormato(formato: Formato, w: number, h: number, tipo: TipoLayout = 'padrao', legenda = false): LayoutCena {
  const seg = areaSegura(formato, w, h);
  const larguraUtil = w - seg.esquerda - seg.direita;
  // o texto não pode descer até a faixa da legenda (nem até a interface do Reels)
  const leg = posicaoLegenda(formato, w, h);
  const pisoLegenda = leg.y - leg.fonte * 1.25 - 28; // cabe uma legenda de 2 linhas
  const piso = legenda ? pisoLegenda : h - seg.base;
  const folga = h * 0.012;

  if (formato === '16:9') {
    const sobe = legenda ? h * 0.06 : 0;
    switch (tipo) {
      case 'invertido': {
        const tam = h * 0.6;
        return {
          personagem: { cx: w * 0.7, cy: h * 0.53 - sobe, tam },
          interface: { cx: w * 0.7 - tam * 0.52, cy: h * 0.26 - sobe, escala: 1 },
          texto: { x: seg.esquerda, ...faixa(seg.topo, piso), largura: w * 0.47 - seg.esquerda, alinhar: 'left', fonte: 104 },
        };
      }
      case 'texto-gigante': {
        const tam = h * 0.3;
        return {
          personagem: { cx: w * 0.84, cy: seg.topo + tam * 0.55, tam },
          interface: { cx: w * 0.17, cy: seg.topo + tam * 0.45, escala: 0.9 },
          texto: { x: seg.esquerda, ...faixa(seg.topo + tam * 1.1 + folga, piso), largura: larguraUtil, alinhar: 'center', fonte: 150 },
        };
      }
      case 'personagem-gigante': {
        const tam = h * (legenda ? 0.66 : 0.72);
        const cy = h * 0.42 - sobe;
        return {
          personagem: { cx: w * 0.5, cy, tam },
          interface: { cx: w * 0.5 + tam * 0.55, cy: h * 0.24, escala: 1 },
          texto: { x: seg.esquerda, ...faixa(cy + tam * 0.46 + folga, piso), largura: larguraUtil, alinhar: 'center', fonte: 84 },
        };
      }
      case 'lado': {
        const tam = h * 0.48;
        const cy = h * 0.37 - sobe;
        return {
          personagem: { cx: w * 0.5, cy, tam },
          interface: { cx: w * 0.5 + tam * 0.6, cy: h * 0.2, escala: 1 },
          texto: { x: seg.esquerda, ...faixa(cy + tam * 0.5 + folga, piso), largura: larguraUtil, alinhar: 'center', fonte: 96 },
        };
      }
      default: {
        const tam = h * 0.6;
        return {
          personagem: { cx: w * 0.3, cy: h * 0.53 - sobe, tam },
          interface: { cx: w * 0.3 + tam * 0.52, cy: h * 0.26 - sobe, escala: 1 },
          texto: { x: w * 0.53, ...faixa(seg.topo, piso), largura: w - seg.direita - w * 0.53, alinhar: 'left', fonte: 104 },
        };
      }
    }
  }

  const vertical = formato === '9:16';
  const fonte = vertical ? 96 : 84;
  // quanto o conteúdo sobe com legenda (a faixa da legenda fica embaixo)
  const sobe = legenda ? h * (vertical ? 0.06 : 0.05) : 0;
  const menor = legenda ? 0.9 : 1;
  switch (tipo) {
    case 'invertido': {
      // texto em cima, personagem embaixo; o cartão vai do lado de baixo do personagem (longe do texto)
      const tam = (vertical ? w * 0.6 : w * 0.44) * menor;
      const cy = Math.min((vertical ? h * 0.6 : h * 0.62) - sobe, piso - tam * 0.5);
      return {
        personagem: { cx: w * 0.5, cy, tam },
        interface: { cx: w * 0.5 + tam * 0.4, cy: cy + tam * 0.4, escala: 1 },
        texto: { x: seg.esquerda, ...faixa(seg.topo, cy - tam * 0.46 - folga), largura: larguraUtil, alinhar: 'center', fonte },
      };
    }
    case 'texto-gigante': {
      const tam = vertical ? w * 0.3 : w * 0.25;
      return {
        personagem: { cx: w * 0.73, cy: seg.topo + tam * 0.55, tam },
        interface: { cx: w * 0.3, cy: seg.topo + tam * 0.5, escala: 0.92 },
        texto: { x: seg.esquerda, ...faixa(seg.topo + tam * 1.12 + folga, piso), largura: larguraUtil, alinhar: 'center', fonte: fonte * 1.45 },
      };
    }
    case 'personagem-gigante': {
      const tam = vertical ? w * (legenda ? 0.76 : 0.84) : w * 0.62;
      const cy = (vertical ? h * 0.39 : h * 0.38) - sobe;
      return {
        personagem: { cx: w * 0.5, cy, tam },
        interface: { cx: w * 0.5 + tam * 0.32, cy: Math.max(seg.topo + 60, cy - tam * 0.44), escala: 1 },
        texto: { x: seg.esquerda, ...faixa(cy + tam * 0.46 + folga, piso), largura: larguraUtil, alinhar: 'center', fonte: fonte * 0.9 },
      };
    }
    case 'lado': {
      const tam = (vertical ? w * 0.52 : w * 0.44) * menor;
      const cy = (vertical ? h * 0.43 : h * 0.4) - sobe;
      return {
        personagem: { cx: w * 0.31, cy, tam },
        interface: { cx: w * 0.73, cy: cy - tam * 0.22, escala: 1 },
        texto: { x: seg.esquerda, ...faixa(cy + tam * 0.5 + folga, piso), largura: larguraUtil, alinhar: 'left', fonte },
      };
    }
    default: {
      const tam = (vertical ? w * 0.62 : w * 0.5) * menor;
      const cy = (vertical ? h * 0.4 : h * 0.38) - sobe;
      return {
        personagem: { cx: w * 0.5, cy, tam },
        interface: { cx: w * 0.5 + tam * 0.42, cy: cy - tam * 0.5, escala: 1 },
        texto: { x: seg.esquerda, ...faixa(cy + tam * 0.5 + folga, piso), largura: larguraUtil, alinhar: 'center', fonte },
      };
    }
  }
}
