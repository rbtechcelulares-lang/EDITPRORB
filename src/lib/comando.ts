/**
 * Comandos em linguagem natural (barra de comando e chat dos agentes):
 *  "cria um vídeo de 20 s da troca de tela, tom urgente" → briefing completo;
 *  "cria um personagem polvo técnico" → descrição do personagem novo.
 */
import type { Brief } from './agentes-partes';

/** "cria um vídeo de…" (ou comercial, anúncio, reels…). Pede o artigo "um/outro/novo" para não pegar "faz um zoom no vídeo". */
export const PEDE_VIDEO = /^\s*(?:me\s+)?(cri[ae]|ger[ae]|faz|fa[cç]a|mont[ae]|produz[ae]?|quero)\s+(?:(?:um|uma|outro|outra|novo|nova)\s+)+(?:novo\s+)?(v[ií]deo|comercial|an[uú]ncio|reels?|propaganda|motion)\b/i;
/** "cria/desenha um personagem…" (não pega "faz o personagem pular") */
export const PEDE_PERSONAGEM = /^\s*(?:me\s+)?(cri[ae]|desenh[ae]|ger[ae]|invent[ae])\s+(?:(?:um|uma|outro|outra|novo|nova)\s+)+(personagem|emoji|mascote|boneco)\b/i;

/** Tira do comando o pedido em si ("cria um vídeo de 15 s sobre…") e deixa o assunto. */
export function assuntoDoComando(comando: string): string {
  const limpo = comando
    .trim()
    .replace(PEDE_VIDEO, '')
    .replace(/^[\s,:.-]*/, '')
    .replace(/^((de|com|em)\s+)?\d{1,2}\s*(s|seg|segundos)\b[\s,]*/i, '')
    .replace(/^(,?\s*(no |em )?(formato )?(9:16|16:9|4:5|vertical|horizontal|reels|stories|feed)\b[\s,]*)+/i, '')
    .replace(/^((de|do|da|dos|das|sobre|para|pra|pro|com|um|uma|o|a)\s+)+/i, '')
    .trim();
  return limpo.length >= 3 ? limpo[0].toUpperCase() + limpo.slice(1) : comando.trim();
}

/** Briefing a partir de uma frase: formato, tom e duração saem do próprio texto. */
export function briefDoComando(comando: string): Partial<Brief> & { assunto: string } {
  const original = comando.trim();
  const assunto = assuntoDoComando(original);
  const segundos = Number(original.match(/(\d{1,2})\s*(s|seg|segundos)\b/i)?.[1]);
  const formato = /16[:x]9|horizontal|youtube/i.test(original) ? '16:9' : /4[:x]5|feed/i.test(original) ? '4:5' : '9:16';
  const tom = /urgente|promo|oferta|black friday|liquida/i.test(original)
    ? 'urgente'
    : /premium|luxo|elegante|sofistic/i.test(original)
      ? 'premium'
      : /explica|passo a passo|como (funciona|fazer)|dica/i.test(original)
        ? 'didatico'
        : 'divertido';
  return { assunto, formato, tom, duracao: segundos >= 6 && segundos <= 60 ? segundos : 15, voz: true };
}

/** "cria um personagem de um polvo técnico" → "polvo técnico" */
export function descricaoDoPersonagem(texto: string): string {
  const resto = texto
    .replace(PEDE_PERSONAGEM, '')
    .replace(/^[\s:,.-]*/, '')
    .replace(/^((de|do|da|com|um|uma|novo|nova|que seja|que [eé])\s+)+/i, '')
    .trim();
  return resto || texto.trim();
}
