import assert from 'node:assert/strict';
import { test } from 'node:test';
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
} from '../src/lib/agentes-demo';
import {
  AGENTES_PARALELOS,
  BriefSchema,
  dividirCenas,
  eventoDaAlteracao,
  eventosDoAgente,
  mudarDuracaoCena,
  restringir,
  revisarProjeto,
  SAIDAS,
} from '../src/lib/agentes-partes';
import { novaCena, projetoExemplo } from '../src/lib/exemplo';
import { type Projeto, ProjetoSchema } from '../src/lib/schema';
import { estimarPalavras } from '../src/lib/voz';

const aplicar = (p: Projeto, evs: ReturnType<typeof eventosDoAgente>) => evs.reduce((acc, ev) => restringir(ev.agente, acc, ev.aplicar(acc)), p);

test('a trava: cada agente só muda a sua parte do JSON', () => {
  const p = projetoExemplo();
  // um "agente texto" que tenta mexer em tudo
  const bagunca: Projeto = {
    ...p,
    paleta: { ...p.paleta, destaque: '#000000' },
    trilha: { ...p.trilha, volumeDb: -40 },
    cenas: p.cenas.map((c) => ({ ...c, texto: 'NOVO *texto*', fundo: '#FF0000', dura: 99, sons: [], personagem: null })),
  };
  const r = restringir('texto', p, bagunca);
  assert.equal(r.cenas[0].texto, 'NOVO *texto*');
  assert.equal(r.cenas[0].fundo, p.cenas[0].fundo);
  assert.equal(r.cenas[0].dura, p.cenas[0].dura);
  assert.deepEqual(r.cenas[0].sons, p.cenas[0].sons);
  assert.deepEqual(r.cenas[0].personagem, p.cenas[0].personagem);
  assert.equal(r.paleta.destaque, p.paleta.destaque);
  assert.equal(r.trilha.volumeDb, p.trilha.volumeDb);

  const cor = restringir('cor', p, bagunca);
  assert.equal(cor.paleta.destaque, '#000000');
  assert.equal(cor.cenas[0].fundo, '#FF0000');
  assert.equal(cor.cenas[0].texto, p.cenas[0].texto);

  const som = restringir('som', p, bagunca);
  assert.equal(som.trilha.volumeDb, -40);
  assert.deepEqual(som.cenas[0].sons, []);
  assert.equal(som.cenas[0].texto, p.cenas[0].texto);

  // a revisão só lê
  assert.equal(restringir('revisao', p, bagunca), p);
});

test('dividirCenas: cortes viram cenas coladas, presas à fala', () => {
  const p = projetoExemplo();
  const pal = p.narracao.palavras;
  const cenas = dividirCenas(pal, [{ nome: 'Gancho', ultimaPalavra: 5 }, { nome: 'Virada', ultimaPalavra: 15 }, { nome: 'Chamada', ultimaPalavra: 23 }], 10);
  assert.equal(cenas.length, 3);
  assert.equal(cenas[0].em, 0);
  for (let i = 1; i < cenas.length; i++) assert.ok(Math.abs(cenas[i - 1].em + cenas[i - 1].dura - cenas[i].em) < 0.011, 'sem buracos');
  // a cena 2 começa antes da primeira palavra dela ("Na" @ 3.62)
  assert.ok(cenas[1].em <= 3.62 && cenas[1].em > 2.6);
  // índices fora de ordem ou repetidos são ignorados; a última cena sempre vai até a última palavra
  const ruins = dividirCenas(pal, [{ nome: 'a', ultimaPalavra: 5 }, { nome: 'b', ultimaPalavra: 3 }, { nome: 'c', ultimaPalavra: 99 }], 10);
  assert.equal(ruins.length, 2);
  assert.ok(ruins[1].em + ruins[1].dura >= pal[pal.length - 1].fim);
});

test('montagem completa em modo demonstração gera um projeto válido e revisado', () => {
  const brief = BriefSchema.parse({ assunto: 'Troca de bateria de iPhone em 30 minutos na RBTech, com garantia de 3 meses.', tom: 'divertido', duracao: 15 });
  const rot = demoRoteiro(brief);
  assert.ok(SAIDAS.roteiro.safeParse(rot).success);
  const palavras = estimarPalavras(rot.narracao, rot.narracao.split(' ').length / 2.6 + 0.6);
  let p: Projeto = { ...projetoExemplo(), cenas: [novaCena({ id: 's1', em: 0, dura: 15 })], narracao: { texto: rot.narracao, arquivo: null, voz: null, palavras } };
  const duracao = palavras[palavras.length - 1].fim + 0.7;
  const cortes = demoCenas(palavras, brief);
  assert.ok(SAIDAS.cenas.safeParse(cortes).success);
  p = aplicar(p, eventosDoAgente('cenas', cortes, p, { palavras, duracao }));
  assert.ok(p.cenas.length >= 2);

  const base = p;
  const saidas = {
    texto: demoTexto(base),
    personagem: demoPersonagem(base),
    interface: demoInterface(base),
    anim: demoAnim(base, brief),
    fisica: demoFisica(base, brief),
    som: demoSom(base, brief),
    luz: demoLuz(base, brief),
    camera: demoCamera(base, brief),
    cor: demoCor(base),
  };
  for (const a of AGENTES_PARALELOS) {
    assert.ok(SAIDAS[a].safeParse(saidas[a]).success, `saída do agente ${a} no formato`);
    p = aplicar(p, eventosDoAgente(a, saidas[a] as never, base, { palavras, duracao }));
  }
  assert.ok(ProjetoSchema.safeParse(p).success);
  assert.deepEqual(revisarProjeto(p), []);
  assert.ok(p.cenas.every((c) => c.texto.length > 0));
  assert.equal(p.cenas[0].transicao.tipo, 'corte');
});

test('chat de ajustes: “cena 2 mais rápida” encurta a cena e empurra as seguintes', () => {
  const p = projetoExemplo();
  const r = demoAjuste('deixa a cena 2 mais rápida', p);
  assert.ok(r.alteracoes.some((a) => a.agente === 'cenas' && a.campo === 'dura' && a.cenaId === 's2'));
  let q = p;
  for (const alt of r.alteracoes) {
    const ev = eventoDaAlteracao(alt, q);
    assert.ok(!('erro' in ev));
    if (!('erro' in ev)) q = restringir(ev.agente, q, ev.aplicar(q));
  }
  const s2 = q.cenas.find((c) => c.id === 's2')!;
  const s3 = q.cenas.find((c) => c.id === 's3')!;
  assert.ok(s2.dura < 3.65);
  assert.ok(Math.abs(s2.em + s2.dura - s3.em) < 0.011, 's3 encosta na s2');
  assert.ok(s3.sons.every((s) => s.tempo >= s3.em - 0.01));
  assert.deepEqual(revisarProjeto(q), []);
});

test('chat de ajustes: campo de outro agente é recusado', () => {
  const p = projetoExemplo();
  const ev = eventoDaAlteracao({ agente: 'texto', cenaId: 's1', campo: 'fundo', valor: 'escuro' }, p);
  assert.ok('erro' in ev);
  const ok = eventoDaAlteracao({ agente: 'cor', cenaId: null, campo: 'fundo', valor: 'escuro' }, p);
  assert.ok(!('erro' in ok));
  if (!('erro' in ok)) {
    const q = restringir('cor', p, ok.aplicar(p));
    assert.ok(q.cenas.every((c) => c.fundo === 'escuro'));
  }
});

test('mudarDuracaoCena mantém os sons dentro da cena', () => {
  const p = projetoExemplo();
  const q = mudarDuracaoCena(p, 's1', 1.5);
  const s1 = q.cenas.find((c) => c.id === 's1')!;
  assert.equal(s1.dura, 1.5);
  assert.ok(s1.sons.every((s) => s.tempo <= s1.em + s1.dura));
});
