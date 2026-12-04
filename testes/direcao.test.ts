import assert from 'node:assert/strict';
import { test } from 'node:test';
import { anguloDoTexto, briefDoComando, lookDoTexto, PEDE_VERSAO, PEDE_VISUAL } from '../src/lib/comando';
import { ANGULOS, LOOKS, sortearDirecao, vestirProjeto } from '../src/lib/direcao';
import { projetoExemplo } from '../src/lib/exemplo';
import { lerJsonDoEditor } from '../src/lib/prompt-json';
import { ProjetoSchema } from '../src/lib/schema';

test('mesma semente, mesma direção; sementes diferentes variam', () => {
  const a = sortearDirecao({ semente: 42, tom: 'urgente' });
  const b = sortearDirecao({ semente: 42, tom: 'urgente' });
  assert.deepEqual(a, b);
  const looks = new Set<string>();
  const combinacoes = new Set<string>();
  for (let s = 1; s <= 60; s++) {
    const d = sortearDirecao({ semente: s * 7919, tom: 'divertido' });
    looks.add(d.look);
    combinacoes.add(`${d.look}|${d.paleta.destaque}|${d.angulo}|${d.layouts.join(',')}`);
  }
  assert.ok(looks.size >= 8, `poucos looks sorteados: ${[...looks]}`);
  assert.equal(combinacoes.size, 60, 'duas sementes deram o mesmo vídeo');
  assert.ok(!looks.has('classico'), 'o clássico só sai quando pedido');
});

test('não repete os looks recentes e respeita o look pedido', () => {
  const recentes = ['neon', 'pop', 'editorial', 'tech'];
  for (let s = 1; s <= 30; s++) assert.ok(!recentes.includes(sortearDirecao({ semente: s, tom: 'divertido', recentes }).look));
  assert.equal(sortearDirecao({ semente: 9, tom: 'divertido', look: 'Retrô' }).look, 'retro');
  assert.equal(sortearDirecao({ semente: 9, tom: 'divertido', angulo: 'pov' }).angulo, 'pov');
});

test('cores da marca: o destaque do projeto vence o do look', () => {
  const d = sortearDirecao({ semente: 5, tom: 'premium', destaqueDaMarca: '#7c3aed' });
  assert.equal(d.paleta.destaque, '#7C3AED');
});

test('layouts: o gancho abre e cenas vizinhas não repetem', () => {
  for (let s = 1; s <= 40; s++) {
    const d = sortearDirecao({ semente: s, tom: 'didatico' });
    const look = LOOKS.find((l) => l.id === d.look)!;
    assert.ok(look.gancho.includes(d.layouts[0]));
    for (let i = 1; i < d.layouts.length; i++) {
      if (new Set(look.layouts).size > 1) assert.notEqual(d.layouts[i], d.layouts[i - 1], `semente ${s}`);
    }
  }
});

test('novo visual veste o vídeo sem mexer no roteiro', () => {
  const p = projetoExemplo();
  const d = sortearDirecao({ semente: 123, tom: 'urgente', look: 'neon' });
  const v = vestirProjeto(p, d);
  assert.equal(v.estilo.look, 'Neon');
  assert.equal(v.narracao.texto, p.narracao.texto);
  assert.deepEqual(
    v.cenas.map((c) => [c.texto, c.personagem?.id, c.em, c.dura]),
    p.cenas.map((c) => [c.texto, c.personagem?.id, c.em, c.dura]),
  );
  assert.equal(v.cenas[0].transicao.tipo, 'corte');
  assert.deepEqual(
    v.cenas.map((c) => c.layout),
    d.layouts.slice(0, v.cenas.length),
  );
  assert.ok(ProjetoSchema.safeParse(v).success, 'projeto vestido continua válido');
});

test('comando entende look e ângulo', () => {
  assert.equal(lookDoTexto('cria um vídeo da troca de tela estilo neon'), 'neon');
  assert.equal(lookDoTexto('vídeo com visual de luxo'), 'luxo');
  assert.equal(lookDoTexto('look retrô, 20 s'), 'retro');
  assert.equal(lookDoTexto('cria um vídeo da troca de tela'), '');
  assert.equal(anguloDoTexto('vídeo POV do cliente com a tela quebrada'), 'pov');
  assert.equal(anguloDoTexto('3 motivos pra trocar a bateria'), 'contagem');
  assert.equal(anguloDoTexto('antes e depois da tela'), 'antes-depois');

  const b = briefDoComando('cria um vídeo de 20 s da troca de tela estilo neon, POV');
  assert.equal(b.look, 'neon');
  assert.equal(b.angulo, 'pov');
  assert.equal(b.duracao, 20);
  assert.ok(!/neon/i.test(b.assunto), b.assunto);
  assert.match(b.assunto, /troca de tela/i);
});

test('chat: pedidos de visual e de outra versão', () => {
  assert.ok(PEDE_VISUAL.test('muda o visual'));
  assert.ok(PEDE_VISUAL.test('quero outro estilo'));
  assert.ok(PEDE_VISUAL.test('troca o look'));
  assert.ok(!PEDE_VISUAL.test('aumenta o texto da cena 2'));
  assert.ok(PEDE_VERSAO.test('faz outra versão'));
  assert.ok(PEDE_VERSAO.test('gera de novo'));
  assert.ok(!PEDE_VERSAO.test('troca a música'));
});

test('prompt JSON aceita look, ângulo e personagens novos', () => {
  const r = lerJsonDoEditor(
    JSON.stringify({ tipo: 'prompt', assunto: 'Troca de bateria', estilo: 'Retrô', angulo: 'antes e depois', 'criar personagens': true, manter_cores: true }),
  );
  assert.equal(r.tipo, 'prompt', JSON.stringify(r));
  if (r.tipo !== 'prompt') return;
  assert.equal(r.brief.look, 'retro');
  assert.equal(r.brief.angulo, 'antes-depois');
  assert.equal(r.brief.criarPersonagens, true);
  assert.equal(r.brief.manterCores, true);
  assert.equal(ANGULOS.length, 8);
});
