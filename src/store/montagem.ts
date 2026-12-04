'use client';

/**
 * Montagem ao vivo. Orquestra os 12 agentes:
 *   voz (roteiro + áudio) → cenas → 9 agentes em paralelo → revisão.
 * Cada resposta vira pequenas ações numa FILA; a fila aplica uma ação por vez (com o cursor
 * colorido do agente na timeline e no palco), passando sempre pela trava `restringir`:
 * cada agente só consegue mudar a sua parte do JSON.
 */
import { create } from 'zustand';
import { AGENTES, type AgenteId } from '@/lib/agentes';
import {
  demoAjuste,
  demoAnim,
  demoCamera,
  demoCenas,
  demoCor,
  demoFisica,
  demoInterface,
  demoLuz,
  demoPersonagem,
  demoRoteiro,
  demoSom,
  demoTexto,
} from '@/lib/agentes-demo';
import {
  AGENTES_PARALELOS,
  type AgenteParalelo,
  type Brief,
  BriefSchema,
  type Etapa,
  type Evento,
  eventoDaAlteracao,
  eventosDoAgente,
  restringir,
  revisarProjeto,
  rotuloInstancia,
  type Saida,
  SAIDAS,
} from '@/lib/agentes-partes';
import { guardarArquivo } from '@/lib/armazenamento';
import { novaCena } from '@/lib/exemplo';
import { r2 } from '@/lib/operacoes';
import type { Palavra, Projeto } from '@/lib/schema';
import { estimarPalavras } from '@/lib/voz';
import { buscar, pausar } from './acoes';
import { useEditor } from './editor';

/* ───────────────────────── estado ───────────────────────── */

export interface StatusServicos {
  claude: boolean;
  modelo: string | null;
  elevenlabs: boolean;
  nuvem: boolean;
  lambda: boolean;
}

export type TrilhaCursor = 'cenas' | 'personagem' | 'texto' | 'interface' | 'efeitos' | 'voz';

export interface Cursor {
  instancia: string;
  agente: AgenteId;
  cenaId?: string;
  trilha: TrilhaCursor;
  acao: string;
  ts: number;
}

interface EstadoMontagem {
  servicos: StatusServicos | null;
  /** gerando o vídeo inteiro */
  gerando: boolean;
  /** atendendo um pedido do chat */
  ajustando: boolean;
  /** alguma resposta veio do modo demonstração (sem chave do Claude) */
  demo: boolean;
  inicio: number;
  fim: number;
  /** ações aplicadas nesta montagem */
  acoes: number;
  /** ações esperando na fila */
  naFila: number;
  cursores: Record<string, Cursor>;
  modalAberto: boolean;
  erro: string | null;
}

export const useMontagem = create<EstadoMontagem>()(() => ({
  servicos: null,
  gerando: false,
  ajustando: false,
  demo: false,
  inicio: 0,
  fim: 0,
  acoes: 0,
  naFila: 0,
  cursores: {},
  modalAberto: false,
  erro: null,
}));

const ed = () => useEditor.getState();
const mt = () => useMontagem.getState();
const setMt = (p: Partial<EstadoMontagem>) => useMontagem.setState(p);

export const abrirGerar = () => setMt({ modalAberto: true });
export const fecharGerar = () => setMt({ modalAberto: false });

export const TRILHA_DO_AGENTE: Record<AgenteId, TrilhaCursor> = {
  cenas: 'cenas',
  texto: 'texto',
  voz: 'voz',
  personagem: 'personagem',
  interface: 'interface',
  anim: 'personagem',
  fisica: 'personagem',
  som: 'efeitos',
  luz: 'cenas',
  camera: 'cenas',
  cor: 'cenas',
  revisao: 'cenas',
};

let promessaServicos: Promise<StatusServicos> | null = null;

/** Quais serviços o servidor tem configurados (Claude, ElevenLabs, Blob, Lambda). */
export function carregarServicos(forcar = false): Promise<StatusServicos> {
  if (!promessaServicos || forcar) {
    promessaServicos = fetch('/api/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .catch(() => ({ claude: false, modelo: null, elevenlabs: false, nuvem: false, lambda: false }))
      .then((s: StatusServicos) => {
        setMt({ servicos: s });
        return s;
      });
  }
  return promessaServicos;
}

/* ───────────────────────── log, progresso e instâncias ───────────────────────── */

let idLog = Date.now();

export function anotarLog(agente: string, acao: string, extra: { cenaId?: string; tipo?: 'voce' | 'resposta' | 'erro' } = {}) {
  useEditor.setState((s) => ({ log: [...s.log, { id: ++idLog, agente, acao, ...extra }].slice(-400) }));
}

function setProgresso(agente: AgenteId, v: number) {
  useEditor.setState((s) => ({ progresso: { ...s.progresso, [agente]: Math.max(0, Math.min(100, v)) } }));
}

/** Instâncias numeradas: cada montagem usa a próxima ("som-03", depois "som-04"). */
function proximasInstancias(): Record<AgenteId, string> {
  let cont: Record<string, number> = {};
  try {
    cont = JSON.parse(localStorage.getItem('motion-studio:instancias') ?? '{}');
  } catch {
    /* começa do zero */
  }
  const out = {} as Record<AgenteId, string>;
  for (const a of AGENTES) {
    cont[a.id] = (cont[a.id] ?? 0) + 1;
    out[a.id] = rotuloInstancia(a.id, cont[a.id]);
  }
  try {
    localStorage.setItem('motion-studio:instancias', JSON.stringify(cont));
  } catch {
    /* sem armazenamento: tudo bem */
  }
  return out;
}

/* ───────────────────────── a fila ───────────────────────── */

interface ItemFila extends Evento {
  instancia: string;
  chave: string;
}

const filas = new Map<AgenteId, ItemFila[]>();
const total = new Map<AgenteId, number>();
const feitos = new Map<AgenteId, number>();
/** agentes esperando resposta (a barra sobe devagar enquanto pensam) */
const pensando = new Set<AgenteId>();
let relogio: ReturnType<typeof setInterval> | null = null;
let ultimo: AgenteId | null = null;
let esperando: (() => void)[] = [];

function contarFila() {
  let n = 0;
  filas.forEach((f) => (n += f.length));
  return n;
}

function enfileirar(eventos: Evento[], instancia: string, chave: string) {
  for (const ev of eventos) {
    const lista = filas.get(ev.agente) ?? [];
    lista.push({ ...ev, instancia, chave });
    filas.set(ev.agente, lista);
    total.set(ev.agente, (total.get(ev.agente) ?? 0) + 1);
  }
  setMt({ naFila: contarFila() });
  ligarRelogio();
}

/** Próximo agente com ação na fila, em rodízio: parece que todos trabalham juntos. */
function proximo(): ItemFila | null {
  const ids = AGENTES.map((a) => a.id).filter((id) => (filas.get(id)?.length ?? 0) > 0);
  if (!ids.length) return null;
  const i = ultimo ? ids.findIndex((id) => AGENTES.findIndex((a) => a.id === id) > AGENTES.findIndex((a) => a.id === ultimo)) : 0;
  const id = ids[i < 0 ? 0 : i];
  ultimo = id;
  return filas.get(id)!.shift()!;
}

function aplicarItem(item: ItemFila) {
  const s = ed();
  s.alterar((p) => restringir(item.agente, p, item.aplicar(p)), { origem: 'agente', chave: item.chave });
  anotarLog(item.instancia, item.acao, { cenaId: item.cenaId });

  const n = (feitos.get(item.agente) ?? 0) + 1;
  feitos.set(item.agente, n);
  setProgresso(item.agente, 40 + (60 * n) / Math.max(1, total.get(item.agente) ?? 1));

  const agora = Date.now();
  setMt({
    acoes: mt().acoes + 1,
    naFila: contarFila(),
    cursores: { ...mt().cursores, [item.instancia]: { instancia: item.instancia, agente: item.agente, cenaId: item.cenaId, trilha: TRILHA_DO_AGENTE[item.agente], acao: item.acao, ts: agora } },
  });

  // o preview acompanha a cena que está sendo montada
  if (item.cenaId && !ed().tocando) {
    const c = ed().projeto.cenas.find((x) => x.id === item.cenaId);
    if (c) {
      const fps = ed().projeto.fps;
      const quadro = Math.round((c.em + Math.min(c.dura * 0.6, 1.4)) * fps);
      if (ed().cenaSelecionadaId !== c.id || Math.abs(ed().frame - quadro) > fps * 2) buscar(quadro);
    }
  }
}

function tique() {
  // barras de quem está pensando sobem devagar até ~38%
  pensando.forEach((a) => {
    const v = ed().progresso[a] ?? 0;
    if (v < 38) setProgresso(a, v + (38 - v) * 0.06 + 0.2);
  });
  // cursores somem depois de um tempo parados
  const agora = Date.now();
  const cur = mt().cursores;
  const vivos = Object.fromEntries(Object.entries(cur).filter(([, c]) => agora - c.ts < 2600));
  if (Object.keys(vivos).length !== Object.keys(cur).length) setMt({ cursores: vivos });

  const item = proximo();
  if (item) aplicarItem(item);
  else if (contarFila() === 0) {
    const fila = esperando;
    esperando = [];
    fila.forEach((f) => f());
    if (!pensando.size && !mt().gerando && !mt().ajustando && !Object.keys(vivos).length) desligarRelogio();
  }
}

/** Ritmo: rápido quando a fila cresce, para não fazer ninguém esperar à toa. */
function ligarRelogio() {
  if (relogio) return;
  let intervalo = 0;
  const passo = () => {
    tique();
    const n = contarFila();
    const novo = n > 40 ? 70 : n > 15 ? 120 : 190;
    if (novo !== intervalo && relogio) {
      clearInterval(relogio);
      intervalo = novo;
      relogio = setInterval(passo, intervalo);
    }
  };
  intervalo = 190;
  relogio = setInterval(passo, intervalo);
}

function desligarRelogio() {
  if (relogio) clearInterval(relogio);
  relogio = null;
}

/** Espera a fila esvaziar. */
function filaVazia(): Promise<void> {
  if (contarFila() === 0) return Promise.resolve();
  return new Promise((ok) => esperando.push(ok));
}

/* ───────────────────────── chamadas ao servidor ───────────────────────── */

interface Resposta<E extends Etapa> {
  saida: Saida<E>;
  demo: boolean;
}

async function chamar<E extends Etapa>(etapa: E, corpo: Record<string, unknown>): Promise<Resposta<E>> {
  const r = await fetch(`/api/agentes/${etapa}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({ erro: `resposta inválida (${r.status})` }));
  if (!r.ok) throw new Error(j.erro ?? `erro ${r.status}`);
  const ok = SAIDAS[etapa].safeParse(j.saida);
  if (!ok.success) throw new Error('resposta fora do formato');
  if (j.demo) setMt({ demo: true });
  return { saida: ok.data as Saida<E>, demo: !!j.demo };
}

/** Saída automática (regras simples) usada quando o Claude falha num agente. */
function reserva(etapa: AgenteParalelo, p: Projeto, b: Brief): Saida<AgenteParalelo> {
  switch (etapa) {
    case 'texto':
      return demoTexto(p);
    case 'personagem':
      return demoPersonagem(p);
    case 'interface':
      return demoInterface(p);
    case 'anim':
      return demoAnim(p, b);
    case 'fisica':
      return demoFisica(p, b);
    case 'som':
      return demoSom(p, b);
    case 'luz':
      return demoLuz(p, b);
    case 'camera':
      return demoCamera(p, b);
    case 'cor':
      return demoCor(p);
  }
}

function base64ParaBlob(b64: string, tipo: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: tipo });
}

const curto = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 140);

/* ───────────────────────── gerar com agentes ───────────────────────── */

export async function gerarComAgentes(entrada: Partial<Brief> & { assunto: string }) {
  if (mt().gerando || mt().ajustando) return;
  const brief = BriefSchema.parse(entrada);
  const servicos = await carregarServicos();
  const chave = `gesto:agentes-${Date.now()}`;
  const inst = proximasInstancias();

  pausar();
  filas.clear();
  total.clear();
  feitos.clear();
  pensando.clear();
  setMt({ gerando: true, demo: !servicos.claude, inicio: Date.now(), fim: 0, acoes: 0, naFila: 0, cursores: {}, modalAberto: false, erro: null });
  useEditor.setState({
    status: 'montando',
    log: [],
    progresso: Object.fromEntries(AGENTES.map((a) => [a.id, 0])) as Record<AgenteId, number>,
    selecao: null,
  });
  anotarLog('você', `gerar: ${brief.assunto.slice(0, 80)}${brief.assunto.length > 80 ? '…' : ''}`, { tipo: 'voce' });
  if (!servicos.claude) anotarLog(inst.revisao, 'modo demonstração: sem ANTHROPIC_API_KEY, os agentes usam regras simples', { tipo: 'erro' });

  // começa do zero, mantendo a marca (paleta, logo, fontes, arquivos enviados e trilha)
  ed().alterar(
    (p) => ({
      ...p,
      formato: brief.formato,
      narracao: { texto: '', arquivo: null, voz: null, palavras: [] },
      cenas: [novaCena({ id: 's1', nome: 'montando…', em: 0, dura: brief.duracao })],
    }),
    { origem: 'agente', chave },
  );
  buscar(0);

  try {
    /* 1 · VOZ: roteiro + áudio */
    pensando.add('voz');
    ligarRelogio();
    let roteiro: Saida<'roteiro'>;
    try {
      roteiro = (await chamar('roteiro', { brief })).saida;
    } catch (e) {
      anotarLog(inst.voz, `Claude falhou (${curto(e)}) — roteiro automático`, { tipo: 'erro' });
      roteiro = demoRoteiro(brief);
    }
    const texto = roteiro.narracao.replace(/\s+/g, ' ').trim();
    ed().alterar((p) => ({ ...p, nome: roteiro.nome || p.nome }), { origem: 'agente', chave });
    anotarLog(inst.voz, `escreveu o roteiro · ${texto.split(' ').length} palavras`);

    let palavras: Palavra[] = [];
    let arquivo: string | null = null;
    let nomeVoz: string | null = null;
    if (brief.voz && servicos.elevenlabs) {
      try {
        const r = await fetch('/api/voz', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto }) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.erro ?? `erro ${r.status}`);
        palavras = j.palavras;
        nomeVoz = j.voz;
        arquivo = await guardarArquivo(base64ParaBlob(j.audio, 'audio/mpeg'), `${roteiro.nome || 'narracao'}-voz.mp3`);
      } catch (e) {
        anotarLog(inst.voz, `ElevenLabs falhou (${curto(e)}) — tempo estimado`, { tipo: 'erro' });
      }
    }
    if (!palavras.length) {
      const estimada = Math.max(4, Math.min(60, texto.split(' ').length / 2.6 + 0.6));
      palavras = estimarPalavras(texto, estimada);
    }
    const duracao = r2((palavras[palavras.length - 1]?.fim ?? brief.duracao) + 0.7);
    pensando.delete('voz');
    enfileirar(
      [
        {
          agente: 'voz',
          acao: arquivo ? `gerou a voz (${nomeVoz}) · ${palavras.length} palavras · ${duracao.toFixed(1)} s` : `alinhou ${palavras.length} palavras · ${duracao.toFixed(1)} s (estimado)`,
          aplicar: (p) => ({ ...p, narracao: { texto, arquivo, voz: nomeVoz, palavras } }),
        },
      ],
      inst.voz,
      chave,
    );
    // a cena provisória acompanha a duração da voz (estrutura é do agente Cenas)
    enfileirar([{ agente: 'cenas', acao: `vídeo com ${duracao.toFixed(1)} s`, aplicar: (p) => ({ ...p, cenas: p.cenas.map((c) => ({ ...c, dura: duracao })) }) }], inst.cenas, chave);
    await filaVazia();
    setProgresso('voz', 100);

    /* 2 · CENAS */
    pensando.add('cenas');
    let cortes: Saida<'cenas'>;
    try {
      cortes = (await chamar('cenas', { brief, narracao: texto, palavras })).saida;
    } catch (e) {
      anotarLog(inst.cenas, `Claude falhou (${curto(e)}) — cortes automáticos`, { tipo: 'erro' });
      cortes = demoCenas(palavras, brief);
    }
    pensando.delete('cenas');
    enfileirar(eventosDoAgente('cenas', cortes, ed().projeto, { palavras, duracao }), inst.cenas, chave);
    await filaVazia();
    setProgresso('cenas', 100);

    /* 3 · os 9 agentes em paralelo, cada um na sua parte */
    const base = ed().projeto;
    AGENTES_PARALELOS.forEach((a) => pensando.add(a));
    await Promise.all(
      AGENTES_PARALELOS.map(async (a) => {
        let saida: Saida<AgenteParalelo>;
        try {
          saida = (await chamar(a, { brief, projeto: base })).saida;
        } catch (e) {
          anotarLog(inst[a], `Claude falhou (${curto(e)}) — versão automática`, { tipo: 'erro' });
          saida = reserva(a, base, brief);
        }
        pensando.delete(a);
        const evs = eventosDoAgente(a, saida, base, { palavras, duracao });
        if (!evs.length) setProgresso(a, 100);
        enfileirar(evs, inst[a], chave);
      }),
    );
    await filaVazia();
    AGENTES_PARALELOS.forEach((a) => setProgresso(a, 100));

    /* 4 · REVISÃO (só lê) */
    await revisar(inst.revisao, brief);
  } catch (e) {
    anotarLog(inst.revisao, `a montagem parou: ${curto(e)}`, { tipo: 'erro' });
    setMt({ erro: curto(e) });
  } finally {
    pensando.clear();
    setMt({ gerando: false, fim: Date.now() });
    useEditor.setState({ status: 'salvo' });
    buscar(0);
  }
}

async function revisar(instancia: string, brief?: Brief) {
  pensando.add('revisao');
  setProgresso('revisao', 10);
  const p = ed().projeto;
  const locais = revisarProjeto(p);
  let notas: string[] = [];
  if (brief) {
    try {
      const r = (await chamar('revisao', { brief, projeto: p })).saida;
      notas = r.ok ? [] : r.observacoes.slice(0, 4);
    } catch (e) {
      anotarLog(instancia, `revisão do Claude indisponível (${curto(e)})`, { tipo: 'erro' });
    }
  }
  pensando.delete('revisao');
  for (const n of [...locais, ...notas.filter((n) => !locais.includes(n))]) anotarLog(instancia, `observação: ${n}`);
  setProgresso('revisao', 100);
  // problemas que quebram o vídeo impedem o "ok"; observações de estilo, não
  const graves = locais.filter((x) => /JSON inválido|invade|nenhuma cena/.test(x));
  anotarLog(instancia, graves.length ? `revisão: ${graves.length} problema(s) para corrigir` : 'revisão ok');
}

/* ───────────────────────── chat de ajustes ───────────────────────── */

export async function pedirAjuste(pedido: string) {
  const texto = pedido.trim();
  if (!texto || mt().gerando || mt().ajustando) return;
  const servicos = await carregarServicos();
  const chave = `gesto:ajuste-${Date.now()}`;
  const inst = proximasInstancias();
  const historico = ed()
    .log.filter((e) => e.tipo === 'voce' || e.tipo === 'resposta')
    .slice(-8)
    .map((e) => ({ quem: e.tipo === 'voce' ? ('voce' as const) : ('agentes' as const), texto: e.acao.slice(0, 900) }));

  pausar();
  anotarLog('você', texto, { tipo: 'voce' });
  setMt({ ajustando: true, inicio: Date.now(), acoes: 0, erro: null });
  useEditor.setState({ status: 'montando' });
  pensando.add('revisao');
  ligarRelogio();

  try {
    let r: Saida<'ajuste'>;
    let demo = !servicos.claude;
    try {
      const resp = await chamar('ajuste', { projeto: ed().projeto, pedido: texto, historico });
      r = resp.saida;
      demo = resp.demo;
    } catch (e) {
      anotarLog(inst.revisao, `Claude falhou (${curto(e)}) — tentei entender sozinho`, { tipo: 'erro' });
      r = demoAjuste(texto, ed().projeto);
      demo = true;
    }
    pensando.delete('revisao');

    const recusas: string[] = [];
    let n = 0;
    for (const alt of r.alteracoes) {
      const ev = eventoDaAlteracao(alt, ed().projeto);
      if ('erro' in ev) recusas.push(ev.erro);
      else {
        enfileirar([ev], inst[ev.agente], chave);
        n++;
      }
    }
    await filaVazia();
    for (const x of recusas) anotarLog(inst.revisao, `ignorado: ${x}`, { tipo: 'erro' });
    anotarLog(demo ? 'agentes · demo' : 'agentes', r.resposta, { tipo: 'resposta' });
    if (n) await revisar(inst.revisao);
  } finally {
    pensando.clear();
    setMt({ ajustando: false, fim: Date.now() });
    useEditor.setState({ status: 'salvo' });
  }
}
