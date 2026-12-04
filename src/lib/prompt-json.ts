/**
 * "Abrir JSON…" do editor aceita dois tipos de arquivo:
 * - o projeto pronto (o que "Baixar JSON" gera);
 * - um PROMPT: o pedido para os 12 agentes montarem o vídeo (com o Claude; sem chave, no modo demonstração).
 *
 * Prompt mínimo: { "tipo": "prompt", "assunto": "do que é o anúncio" }.
 * Campos opcionais: narracao, publico, tom, duracao, formato, voz, nome, instrucoes e cenas
 * (dicas por cena, na ordem: { texto, cartao, personagem }; "personagens": [...] é um atalho)
 * (veja public/exemplos/anuncio-reparo-simples.json). Aceita chaves com acento ("narração"),
 * "vertical/horizontal", "15s" e instruções/personagens numa string só.
 */
import { type Brief, BriefSchema, TONS } from './agentes-partes';
import { type Projeto, ProjetoSchema } from './schema';

export type JsonDoEditor =
  | { tipo: 'projeto'; projeto: Projeto }
  | { tipo: 'prompt'; brief: Brief }
  | { tipo: 'erro'; mensagem: string };

type Obj = Record<string, unknown>;
const ehObjeto = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const CAMPOS = ['assunto', 'narracao', 'publico', 'tom', 'duracao', 'formato', 'voz', 'nome', 'instrucoes', 'cenas', 'personagens'] as const;
const FORMATO_POR_NOME: Record<string, string> = { vertical: '9:16', reels: '9:16', stories: '9:16', horizontal: '16:9', paisagem: '16:9', feed: '4:5', retrato: '4:5' };

/** Deixa o prompt escrito à mão no formato do briefing (sem mudar o sentido de nada). */
function normalizarPrompt(bruto: Obj): Obj {
  const o: Obj = {};
  for (const [k, v] of Object.entries(bruto)) {
    const chave = semAcento(k);
    if ((CAMPOS as readonly string[]).includes(chave)) o[chave] = v;
  }
  if (typeof o.tom === 'string') {
    const t = semAcento(o.tom);
    o.tom = (TONS as readonly string[]).find((x) => x === t) ?? o.tom;
  }
  if (typeof o.duracao === 'string') {
    const n = Number(o.duracao.replace(',', '.').replace(/[^\d.]/g, ''));
    if (Number.isFinite(n) && n > 0) o.duracao = n;
  }
  if (typeof o.formato === 'string') {
    const f = semAcento(o.formato).replace(/\s+/g, '');
    o.formato = FORMATO_POR_NOME[f] ?? f.replace('x', ':');
  }
  if (typeof o.instrucoes === 'string') o.instrucoes = o.instrucoes.split(/\n+/).map((x) => x.trim()).filter(Boolean);
  // dicas por cena: chaves sem acento ("cartão"), cartão vazio/"nenhum" = sem cartão
  if (Array.isArray(o.cenas)) {
    o.cenas = o.cenas.map((c) => {
      if (!ehObjeto(c)) return c;
      const d: Obj = {};
      for (const [k, v] of Object.entries(c)) d[semAcento(k)] = v;
      if (typeof d.cartao === 'string' && /^(|nenhum|sem cartao|null)$/.test(semAcento(d.cartao))) d.cartao = null;
      return d;
    });
  }
  // atalho: "personagens": ["a", "b"] = o personagem de cada cena, na ordem
  const lista = typeof o.personagens === 'string' ? o.personagens.split(/[,;\s]+/).filter(Boolean) : o.personagens;
  if (Array.isArray(lista)) {
    const cenas = Array.isArray(o.cenas) ? [...o.cenas] : [];
    lista.forEach((id, i) => {
      if (typeof id !== 'string' || !id.trim()) return;
      const atual = ehObjeto(cenas[i]) ? (cenas[i] as Obj) : {};
      cenas[i] = { ...atual, personagem: atual.personagem ?? id.trim() };
    });
    o.cenas = cenas;
  }
  delete o.personagens;
  return o;
}

const motivo = (i: { path: PropertyKey[]; message: string } | undefined) =>
  i ? `${i.path.length ? i.path.map(String).join('.') + ': ' : ''}${i.message}` : 'formato desconhecido';

export function lerJsonDoEditor(texto: string): JsonDoEditor {
  let dado: unknown;
  try {
    dado = JSON.parse(texto.replace(/^﻿/, ''));
  } catch {
    return { tipo: 'erro', mensagem: 'o arquivo não é um JSON válido' };
  }
  if (!ehObjeto(dado)) return { tipo: 'erro', mensagem: 'o JSON precisa ser um objeto { … }' };

  // prompt: "tipo": "prompt", ou { "prompt": { … } }, ou tem assunto e não é projeto (projeto sempre tem "versao")
  const embrulhado = ehObjeto(dado.prompt) ? dado.prompt : null;
  const ehPrompt = embrulhado !== null || semAcento(String(dado.tipo ?? '')) === 'prompt' || ('assunto' in dado && !('versao' in dado));
  if (ehPrompt) {
    const r = BriefSchema.safeParse(normalizarPrompt(embrulhado ?? dado));
    if (!r.success) return { tipo: 'erro', mensagem: `prompt inválido · ${motivo(r.error.issues[0])}` };
    return { tipo: 'prompt', brief: r.data };
  }

  const r = ProjetoSchema.safeParse(dado);
  if (!r.success) return { tipo: 'erro', mensagem: `JSON inválido · ${motivo(r.error.issues[0])}` };
  return { tipo: 'projeto', projeto: r.data };
}
