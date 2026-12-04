/**
 * Operações de edição sobre o projeto. Funções puras: recebem um Projeto e devolvem outro.
 * A timeline, os menus, o palco e (na etapa 5) os agentes usam estas mesmas funções.
 *
 * Regras das "cenas presas à voz":
 *  - cenas não se sobrepõem;
 *  - arrastar a borda entre duas cenas coladas é um ROLL: uma cresce e a outra encolhe,
 *    o resto do vídeo (e a voz) não sai do lugar;
 *  - os sons ficam presos ao TEMPO; cada som pertence à cena que contém o seu tempo.
 */
import { novaCena } from './exemplo';
import {
  type Cena,
  duracaoTotal,
  type ElementoComJanela,
  JANELAS_PADRAO,
  janelaEfetiva,
  type Projeto,
  type Som,
} from './schema';

export const DURA_MIN = 0.2;
const EPS = 0.006;

export const r2 = (v: number) => Math.round(v * 100) / 100;
const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const fim = (c: Cena) => c.em + c.dura;
const ordenadas = (cenas: Cena[]) => [...cenas].sort((a, b) => a.em - b.em);
const clonar = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export interface LocalSom {
  cenaId: string;
  indice: number;
}

export function proximoIdCena(p: Projeto): string {
  let max = 0;
  for (const c of p.cenas) {
    const m = c.id.match(/^s(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `s${max + 1}`;
}

/** Cena que está no ar no tempo t (ou null se t cai num buraco). */
export function cenaNoTempo(p: Projeto, t: number): Cena | null {
  const cenas = ordenadas(p.cenas);
  const ultima = cenas[cenas.length - 1];
  return cenas.find((c) => t >= c.em - EPS && t < fim(c) - EPS) ?? (ultima && t >= fim(ultima) - EPS ? ultima : null);
}

/** Cada som vai para a cena que contém o seu tempo; sons ordenados por tempo. */
export function reorganizarSons(p: Projeto): Projeto {
  const listas = new Map<string, Som[]>(p.cenas.map((c) => [c.id, []]));
  for (const c of p.cenas) {
    for (const s of c.sons) {
      const dono = cenaNoTempo(p, s.tempo) ?? c;
      listas.get(dono.id)!.push(s);
    }
  }
  return {
    ...p,
    cenas: p.cenas.map((c) => ({ ...c, sons: listas.get(c.id)!.sort((a, b) => a.tempo - b.tempo) })),
  };
}

export function localizarSom(p: Projeto, som: Som): LocalSom | null {
  for (const c of p.cenas) {
    const i = c.sons.indexOf(som);
    if (i >= 0) return { cenaId: c.id, indice: i };
  }
  return null;
}

/* ───────────────────────── cenas ───────────────────────── */

/** Move a cena inteira (com seus sons), sem invadir as vizinhas. */
export function moverCena(p: Projeto, id: string, novoEm: number): Projeto {
  const cenas = ordenadas(p.cenas);
  const i = cenas.findIndex((c) => c.id === id);
  if (i < 0) return p;
  const c = cenas[i];
  const min = i > 0 ? fim(cenas[i - 1]) : 0;
  const max = i < cenas.length - 1 ? cenas[i + 1].em - c.dura : Infinity;
  if (max < min - EPS) return p;
  const em = r2(limitar(novoEm, min, max));
  const delta = r2(em - c.em);
  if (Math.abs(delta) < EPS) return p;
  cenas[i] = { ...c, em, sons: c.sons.map((s) => ({ ...s, tempo: r2(Math.max(0, s.tempo + delta)) })) };
  return { ...p, cenas };
}

/** Redimensiona pela borda. Borda colada na vizinha = roll edit (a vizinha compensa). */
export function redimensionarCena(p: Projeto, id: string, lado: 'inicio' | 'fim', t: number): Projeto {
  const cenas = ordenadas(p.cenas);
  const i = cenas.findIndex((c) => c.id === id);
  if (i < 0) return p;
  const c = cenas[i];

  if (lado === 'fim') {
    const prox = cenas[i + 1];
    if (prox && Math.abs(prox.em - fim(c)) < EPS) {
      const fimProx = fim(prox);
      const novoFim = r2(limitar(t, c.em + DURA_MIN, fimProx - DURA_MIN));
      cenas[i] = { ...c, dura: r2(novoFim - c.em) };
      cenas[i + 1] = { ...prox, em: novoFim, dura: r2(fimProx - novoFim) };
    } else {
      const novoFim = r2(limitar(t, c.em + DURA_MIN, prox ? prox.em : Infinity));
      cenas[i] = { ...c, dura: r2(novoFim - c.em) };
    }
  } else {
    const ant = cenas[i - 1];
    const fimC = fim(c);
    if (ant && Math.abs(fim(ant) - c.em) < EPS) {
      const novoIni = r2(limitar(t, ant.em + DURA_MIN, fimC - DURA_MIN));
      cenas[i - 1] = { ...ant, dura: r2(novoIni - ant.em) };
      cenas[i] = { ...c, em: novoIni, dura: r2(fimC - novoIni) };
    } else {
      const novoIni = r2(limitar(t, ant ? fim(ant) : 0, fimC - DURA_MIN));
      cenas[i] = { ...c, em: novoIni, dura: r2(fimC - novoIni) };
    }
  }
  return reorganizarSons({ ...p, cenas });
}

/** Nova cena de 2 s no fim, herdando o visual da cena de referência. */
export function adicionarCenaNoFim(p: Projeto, refId?: string): { projeto: Projeto; id: string } {
  const ref = p.cenas.find((c) => c.id === refId) ?? p.cenas[p.cenas.length - 1];
  const id = proximoIdCena(p);
  const em = r2(p.cenas.length ? duracaoTotal(p) : 0);
  const nova = novaCena({
    id,
    nome: `Cena ${p.cenas.length + 1}`,
    em,
    dura: 2,
    texto: 'Novo *texto*',
    fundo: ref?.fundo ?? 'claro',
    personagem: ref?.personagem ? { ...ref.personagem } : null,
    movimento: ref ? clonar(ref.movimento) : undefined,
    transicao: { tipo: 'blur', dura: 0.3, cor: null },
  });
  return { projeto: { ...p, cenas: [...p.cenas, nova] }, id };
}

/** Duplica logo depois da original; as cenas seguintes (e seus sons) andam para a frente. */
export function duplicarCena(p: Projeto, id: string): { projeto: Projeto; id: string } {
  const c = p.cenas.find((x) => x.id === id);
  if (!c) return { projeto: p, id };
  const novoId = proximoIdCena(p);
  const corte = fim(c);
  const anda = (s: Som) => ({ ...s, tempo: r2(s.tempo + c.dura) });
  const cenas = p.cenas.map((x) =>
    x.em >= corte - EPS ? { ...x, em: r2(x.em + c.dura), sons: x.sons.map(anda) } : x,
  );
  const copia: Cena = { ...clonar(c), id: novoId, nome: `${c.nome} (cópia)`, em: r2(corte), sons: c.sons.map(anda) };
  return { projeto: { ...p, cenas: ordenadas([...cenas, copia]) }, id: novoId };
}

/**
 * Exclui a cena sem deixar buraco: a anterior (ou a seguinte, se for a primeira) cobre o tempo dela.
 * Os sons da cena excluída saem junto.
 */
export function excluirCena(p: Projeto, id: string): Projeto {
  const cenas = ordenadas(p.cenas);
  if (cenas.length <= 1) return p;
  const i = cenas.findIndex((c) => c.id === id);
  if (i < 0) return p;
  const c = cenas[i];
  if (i > 0) {
    const ant = cenas[i - 1];
    cenas[i - 1] = { ...ant, dura: r2(fim(c) - ant.em) };
  } else {
    const prox = cenas[1];
    cenas[1] = { ...prox, em: c.em, dura: r2(fim(prox) - c.em) };
  }
  cenas.splice(i, 1);
  return { ...p, cenas };
}

/** Divide a cena no tempo t: a segunda metade vira uma cena nova (sem transição). */
export function dividirCena(p: Projeto, id: string, t: number): { projeto: Projeto; id: string | null } {
  const c = p.cenas.find((x) => x.id === id);
  if (!c || t <= c.em + DURA_MIN - EPS || t >= fim(c) - DURA_MIN + EPS) return { projeto: p, id: null };
  const novoId = proximoIdCena(p);
  const meio = r2(t);
  const a: Cena = { ...c, dura: r2(meio - c.em) };
  const b: Cena = {
    ...clonar(c),
    id: novoId,
    nome: `${c.nome} 2`,
    em: meio,
    dura: r2(fim(c) - meio),
    transicao: { tipo: 'corte', dura: 0, cor: null },
    janelas: clonar(JANELAS_PADRAO) as Cena['janelas'],
    sons: [],
  };
  const cenas = ordenadas(p.cenas.map((x) => (x.id === id ? a : x)).concat(b));
  return { projeto: reorganizarSons({ ...p, cenas }), id: novoId };
}

/* ───────────────────────── janelas (personagem, texto, interface) ───────────────────────── */

/** Define quando o elemento aparece dentro da cena (segundos relativos ao início da cena). */
export function definirJanela(p: Projeto, id: string, elemento: ElementoComJanela, de: number, ate: number): Projeto {
  return {
    ...p,
    cenas: p.cenas.map((c) => {
      if (c.id !== id) return c;
      const a = r2(limitar(ate, 0.05, c.dura));
      const d = r2(limitar(de, 0, a - 0.05));
      return {
        ...c,
        janelas: { ...c.janelas, [elemento]: { de: d, ate: a >= c.dura - EPS ? null : a } },
      };
    }),
  };
}

export function moverJanela(p: Projeto, id: string, elemento: ElementoComJanela, novoDe: number): Projeto {
  const c = p.cenas.find((x) => x.id === id);
  if (!c) return p;
  const j = janelaEfetiva(c, elemento);
  const largura = j.ate - j.de;
  const de = limitar(novoDe, 0, c.dura - largura);
  return definirJanela(p, id, elemento, de, de + largura);
}

/* ───────────────────────── sons ───────────────────────── */

export function adicionarSom(p: Projeto, nome: string, tempo: number): { projeto: Projeto; local: LocalSom | null } {
  if (!p.cenas.length) return { projeto: p, local: null };
  const t = r2(limitar(tempo, 0, duracaoTotal(p)));
  const dono = cenaNoTempo(p, t) ?? p.cenas[p.cenas.length - 1];
  const som: Som = { nome, tempo: t, volumeDb: 0 };
  const projeto = reorganizarSons({
    ...p,
    cenas: p.cenas.map((c) => (c.id === dono.id ? { ...c, sons: [...c.sons, som] } : c)),
  });
  return { projeto, local: localizarSom(projeto, som) };
}

export function atualizarSom(p: Projeto, local: LocalSom, patch: Partial<Som>): { projeto: Projeto; local: LocalSom | null } {
  const c = p.cenas.find((x) => x.id === local.cenaId);
  const atual = c?.sons[local.indice];
  if (!c || !atual) return { projeto: p, local: null };
  const novo: Som = { ...atual, ...patch };
  if (patch.tempo !== undefined) novo.tempo = r2(limitar(patch.tempo, 0, duracaoTotal(p)));
  const projeto = reorganizarSons({
    ...p,
    cenas: p.cenas.map((x) => (x.id === c.id ? { ...x, sons: x.sons.map((s, i) => (i === local.indice ? novo : s)) } : x)),
  });
  return { projeto, local: localizarSom(projeto, novo) };
}

export function removerSom(p: Projeto, local: LocalSom): Projeto {
  return {
    ...p,
    cenas: p.cenas.map((c) => (c.id === local.cenaId ? { ...c, sons: c.sons.filter((_, i) => i !== local.indice) } : c)),
  };
}

/* ───────────────────────── duração total ───────────────────────── */

/**
 * Estica/encolhe o comercial inteiro para `novaDur` segundos (ex.: chegou a narração de verdade):
 * cenas, janelas e sons mantêm as proporções.
 */
export function ajustarDuracao(p: Projeto, novaDur: number): Projeto {
  const atual = p.cenas.reduce((m, c) => Math.max(m, fim(c)), 0);
  if (atual <= 0 || novaDur <= 0 || Math.abs(novaDur - atual) < 0.01) return p;
  const k = novaDur / atual;
  const esc = (v: number) => r2(v * k);
  const ord = ordenadas(p.cenas);
  const cenas = ord.map((c, i) => {
    const em = esc(c.em);
    const fimNovo = i === ord.length - 1 ? r2(novaDur) : esc(fim(c));
    // o atraso de entrada (de) é ritmo, não proporção: só o fim da janela acompanha
    const j = (x: { de: number; ate: number | null }) => ({ de: x.de, ate: x.ate === null ? null : Math.max(x.de + 0.1, esc(x.ate)) });
    return {
      ...c,
      em,
      dura: Math.max(DURA_MIN, r2(fimNovo - em)),
      sons: c.sons.map((s) => ({ ...s, tempo: esc(s.tempo) })),
      janelas: { personagem: j(c.janelas.personagem), texto: j(c.janelas.texto), interface: j(c.janelas.interface) },
    };
  });
  return reorganizarSons({ ...p, cenas });
}
