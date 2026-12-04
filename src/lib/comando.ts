/**
 * Comandos em linguagem natural (barra de comando e chat dos agentes):
 *  "cria um vídeo de 20 s da troca de tela, tom urgente" → briefing completo;
 *  "cria um personagem polvo técnico" → descrição do personagem novo.
 */
import type { Brief } from './agentes-partes';
import { lookPorId, LOOKS } from './direcao';

/** "cria um vídeo de…" (ou comercial, anúncio, reels…). Pede o artigo "um/outro/novo" para não pegar "faz um zoom no vídeo". */
export const PEDE_VIDEO = /^\s*(?:me\s+)?(cri[ae]|ger[ae]|faz|fa[cç]a|mont[ae]|produz[ae]?|quero)\s+(?:(?:um|uma|outro|outra|novo|nova)\s+)+(?:novo\s+)?(v[ií]deo|comercial|an[uú]ncio|reels?|propaganda|motion)\b/i;
/** "cria/desenha um personagem…" (não pega "faz o personagem pular") */
export const PEDE_PERSONAGEM = /^\s*(?:me\s+)?(cri[ae]|desenh[ae]|ger[ae]|invent[ae])\s+(?:(?:um|uma|outro|outra|novo|nova)\s+)+(personagem|emoji|mascote|boneco)\b/i;

/** "muda o visual", "outro estilo", "troca o look pra neon" (chat): veste o vídeo com outro look, sem refazer. */
export const PEDE_VISUAL = /\b(outr[oa]|nov[oa]|mud[ae]r?|troc[ae]r?|sorteia|sortear)\s+(?:o\s+|a\s+|de\s+)?(visual|look|estilo|cara|est[eé]tica|vibe)\b/i;
/** "outra versão", "refaz diferente", "gera de novo" (chat): os agentes refazem o último pedido com outra direção. */
export const PEDE_VERSAO = /\b(outra\s+vers[aã]o|nova\s+vers[aã]o|refa[zç]a?\s+(?:tudo\s+)?diferente|ger[ae]\s+de\s+novo|faz(?:er)?\s+de\s+novo)\b/i;

const NOMES_LOOK = LOOKS.map((l) => l.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()).join('|');
/** "estilo neon", "look retrô", "visual de luxo", "vibe verão", "pra neon" */
const LOOK_NO_TEXTO = new RegExp(`(?:,?\\s*(?:no|com|em)?\\s*(?:estilo|look|visual|vibe|cara|est[eé]tica|clima)\\s+(?:de\\s+|do\\s+|da\\s+)?|\\b(?:pra|para|pro)\\s+(?:o\\s+)?)(${NOMES_LOOK})\\b`, 'i');

/** Look pedido no texto ("estilo neon" → "neon"); vazio se não pediu. */
export function lookDoTexto(texto: string): string {
  const sem = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const m = sem.match(LOOK_NO_TEXTO);
  return m ? (lookPorId(m[1])?.id ?? '') : '';
}

/** Ângulo do roteiro pedido no texto ("POV", "3 motivos", "antes e depois"…); vazio se não pediu. */
export function anguloDoTexto(texto: string): string {
  if (/\bpov\b/i.test(texto)) return 'pov';
  if (/\bantes\s+e\s+depois\b/i.test(texto)) return 'antes-depois';
  if (/\b(\d|tr[eê]s|dois|duas|cinco)\s+(motivos|sinais|dicas|raz[oõ]es|erros|coisas)\b|\bcontagem\b|\btop\s*\d/i.test(texto)) return 'contagem';
  if (/\bmito\b/i.test(texto)) return 'mito';
  if (/\bsegredo|ningu[eé]m\s+(te\s+)?conta/i.test(texto)) return 'segredo';
  if (/\bdesafio|contra[\s-]?rel[oó]gio/i.test(texto)) return 'desafio';
  if (/\bhist[oó]ria\s+de\s+(um\s+)?cliente|depoimento/i.test(texto)) return 'cliente';
  if (/\b(em|como)\s+pergunta\b|\bcom\s+uma\s+pergunta\b/i.test(texto)) return 'pergunta';
  return '';
}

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
  const look = lookDoTexto(original);
  const angulo = anguloDoTexto(original);
  // o look não faz parte do assunto ("troca de tela estilo neon" → "Troca de tela")
  const semLook = look ? original.normalize('NFC').replace(new RegExp(`[,\\s]*(?:no|com|em)?\\s*(?:estilo|look|visual|vibe|cara|est[eé]tica|clima)\\s+(?:de\\s+|do\\s+|da\\s+)?\\S+`, 'i'), '') : original;
  const assunto = assuntoDoComando(semLook);
  const segundos = Number(original.match(/(\d{1,2})\s*(s|seg|segundos)\b/i)?.[1]);
  const formato = /16[:x]9|horizontal|youtube/i.test(original) ? '16:9' : /4[:x]5|feed/i.test(original) ? '4:5' : '9:16';
  const tom = /urgente|promo|oferta|black friday|liquida/i.test(original)
    ? 'urgente'
    : /premium|luxo|elegante|sofistic/i.test(original)
      ? 'premium'
      : /explica|passo a passo|como (funciona|fazer)|dica/i.test(original)
        ? 'didatico'
        : 'divertido';
  return { assunto, formato, tom, duracao: segundos >= 6 && segundos <= 60 ? segundos : 15, voz: true, look, angulo };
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
