import type { Palavra } from './schema';

/**
 * Estima o tempo de cada palavra quando não há alinhamento de verdade:
 * distribui a duração pelo tamanho das palavras, com pausas maiores em vírgulas e pontos.
 */
export function estimarPalavras(texto: string, duracao: number, inicio = 0.15, fimFolga = 0.25): Palavra[] {
  const palavras = texto.split(/\s+/).filter(Boolean);
  if (!palavras.length || duracao <= 0) return [];
  const pausa = (w: string) => (/[.!?…]$/.test(w) ? 3.2 : /[,;:]$/.test(w) ? 1.6 : 0.5);
  const peso = palavras.map((w) => Math.max(2, w.replace(/[^\p{L}\p{N}]/gu, '').length) + 1.5);
  const pausas = palavras.map(pausa);
  const util = Math.max(0.2, duracao - inicio - fimFolga);
  const total = peso.reduce((a, b) => a + b, 0) + pausas.slice(0, -1).reduce((a, b) => a + b, 0);
  const k = util / total;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  let t = inicio;
  return palavras.map((w, i) => {
    const ini = t;
    const fim = t + peso[i] * k;
    t = fim + pausas[i] * k;
    return { palavra: w, inicio: r2(ini), fim: r2(fim) };
  });
}

/** Palavras com tempo a partir do alinhamento por caractere do ElevenLabs (with-timestamps). */
export function palavrasDosCaracteres(chars: string[], inicios: number[], fins: number[]): Palavra[] {
  const out: Palavra[] = [];
  let atual = '';
  let ini = 0;
  let fim = 0;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  chars.forEach((c, i) => {
    if (/\s/.test(c)) {
      if (atual) out.push({ palavra: atual, inicio: r2(ini), fim: r2(fim) });
      atual = '';
      return;
    }
    if (!atual) ini = inicios[i];
    atual += c;
    fim = fins[i];
  });
  if (atual) out.push({ palavra: atual, inicio: r2(ini), fim: r2(fim) });
  return out;
}
