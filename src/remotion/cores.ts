import type { Cena, Paleta } from '@/lib/schema';

function rgb(hex: string) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}

export function luminancia(hex: string) {
  const [r, g, b] = rgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(a: string, b: string) {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

export function comAlfa(hex: string, alfa: number) {
  const [r, g, b] = rgb(hex).map((c) => Math.round(c * 255));
  return `rgba(${r},${g},${b},${alfa})`;
}

export interface CoresCena {
  fundo: string;
  escuro: boolean;
  texto: string;
  destaque: string;
  cartao: string;
  cartaoTexto: string;
  cartaoSutil: string;
}

/** Cores derivadas do fundo da cena, garantindo contraste do texto e do destaque. */
export function coresDaCena(cena: Cena, paleta: Paleta): CoresCena {
  const fundo = cena.fundo === 'claro' ? paleta.claro : cena.fundo === 'escuro' ? paleta.escuro : cena.fundo;
  const escuro = luminancia(fundo) < 0.35;
  const texto = escuro ? '#FFFFFF' : paleta.texto;
  const candidatos = [paleta.destaque, ...paleta.extras, escuro ? '#FFE04D' : '#2F6BFF'];
  const destaque = candidatos.find((c) => contraste(c, fundo) >= 2.6) ?? texto;
  return {
    fundo,
    escuro,
    texto,
    destaque,
    cartao: escuro && cena.fundo === 'escuro' ? '#1D1B2B' : '#FFFFFF',
    cartaoTexto: escuro && cena.fundo === 'escuro' ? '#FFFFFF' : '#16141F',
    cartaoSutil: escuro && cena.fundo === 'escuro' ? '#9C97B8' : '#7A7590',
  };
}
