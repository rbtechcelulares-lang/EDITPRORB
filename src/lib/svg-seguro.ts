/**
 * Limpa um SVG gerado pela IA antes de virar personagem. O app só mostra SVG por <img>
 * (o navegador já não roda script nem busca nada externo assim), mas o arquivo também é
 * baixado no pacote e pode ser aberto solto: então nada ativo passa daqui.
 */
const PROIBIDAS = /<\s*\/?\s*(script|foreignObject|iframe|object|embed|audio|video|image|style|link|meta|animate\w*|set|a|switch|font|font-face)\b[^>]*>/gi;
const BLOCOS = /<\s*(script|foreignObject|style|iframe|object)\b[\s\S]*?<\s*\/\s*\1\s*>/gi;

export const TAMANHO_MAX_SVG = 60_000;

export function limparSvg(bruto: string): string | null {
  let s = bruto.trim();
  // às vezes vem em bloco de código
  s = s.replace(/^```(?:svg|xml|html)?\s*/i, '').replace(/```\s*$/, '').trim();
  const ini = s.search(/<svg\b/i);
  const fim = s.lastIndexOf('</svg>');
  if (ini < 0 || fim < ini) return null;
  s = s.slice(ini, fim + 6);
  if (s.length > TAMANHO_MAX_SVG) return null;

  s = s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(BLOCOS, '')
    .replace(PROIBIDAS, '')
    // eventos (onload=…) e qualquer href que não seja âncora interna (#id)
    .replace(/\s(on[a-z]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(?:xlink:)?href\s*=\s*("(?!#)[^"]*"|'(?!#)[^']*')/gi, '')
    // url(...) só para gradientes/filtros internos
    .replace(/url\(\s*(['"]?)(?!#)[^)]*\)/gi, 'none')
    .replace(/javascript:/gi, '');

  if (!/^<svg\b[^>]*\bxmlns=/i.test(s)) s = s.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  if (!/viewBox=/i.test(s.slice(0, 300))) return null;
  // precisa desenhar alguma coisa
  if (!/<(path|circle|ellipse|rect|polygon|polyline|line)\b/i.test(s)) return null;
  return s;
}

/** SVG → data: URL (vai junto no JSON do projeto, então exporta sem precisar subir arquivo). */
export function svgParaDataUrl(svg: string): string {
  const b64 = typeof window === 'undefined' ? Buffer.from(svg, 'utf8').toString('base64') : btoa(unescape(encodeURIComponent(svg)));
  return `data:image/svg+xml;base64,${b64}`;
}
