import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarCodigo } from '../src/lib/dsl';
import { faixasDoCodigo, lerCodigo } from '../src/lib/dsl-leitura';
import { projetoExemplo } from '../src/lib/exemplo';
import { definirJanela } from '../src/lib/operacoes';

const ex = projetoExemplo();

test('ida e volta: JSON → código → JSON não muda nada', () => {
  const r = lerCodigo(gerarCodigo(ex).codigo, ex);
  assert.ok(r.ok, r.ok ? '' : r.erro.mensagem);
  assert.deepEqual(r.projeto, ex);
});

test('ida e volta com janelas, interface nula e transição com cor', () => {
  let p = definirJanela(ex, 's1', 'texto', 0.8, 2.5);
  p = definirJanela(p, 's2', 'personagem', 0.5, 3.65);
  p = { ...p, cenas: p.cenas.map((c) => (c.id === 's2' ? { ...c, interface: null } : c)) };
  const codigo = gerarCodigo(p).codigo;
  assert.match(codigo, /el\.texto\("Seu celular \*morre\* antes do almoço\?", \{ de: 0\.80, ate: 2\.50 \}\)/);
  assert.match(codigo, /personagem\("pilha-cheia", "quicar"\), \{ de: 0\.50 \}\)/);
  const r = lerCodigo(codigo, p);
  assert.ok(r.ok, r.ok ? '' : r.erro.mensagem);
  assert.deepEqual(r.projeto, p);
});

test('editar o código muda o JSON', () => {
  const codigo = gerarCodigo(ex)
    .codigo.replace('dura: 3.40', 'dura: 2.40')
    .replace('"Chama no *WhatsApp*"', '"Fala com a *RBTech*"')
    .replace('el.fundo("escuro")', 'el.fundo("#FF4D8D")');
  const r = lerCodigo(codigo, ex);
  assert.ok(r.ok, r.ok ? '' : r.erro.mensagem);
  const [, s2, s3] = r.projeto.cenas;
  assert.equal(s3.dura, 2.4);
  assert.equal(s3.texto, 'Fala com a *RBTech*');
  assert.equal(s2.fundo, '#FF4D8D');
  // o que o código não cobre fica igual
  assert.deepEqual(r.projeto.narracao, ex.narracao);
});

test('apagar uma linha volta o campo ao padrão', () => {
  const codigo = gerarCodigo(ex).codigo.replace('  el.interface("bateria 12%");\n', '');
  const r = lerCodigo(codigo, ex);
  assert.ok(r.ok);
  assert.equal(r.projeto.cenas[0].interface, null);
});

test('erro de sintaxe aponta a linha certa', () => {
  const linhas = gerarCodigo(ex).codigo.split('\n');
  const i = linhas.findIndex((l) => l.includes('el.fundo("claro")'));
  linhas[i] = '  el.fundo("claro";';
  const r = lerCodigo(linhas.join('\n'), ex);
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.equal(r.erro.linha, i + 1);
    assert.match(r.erro.mensagem, /esperava/);
  }
});

test('método desconhecido sugere o nome certo', () => {
  const codigo = gerarCodigo(ex).codigo.replace('el.camera(', 'el.camra(');
  const r = lerCodigo(codigo, ex);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.erro.mensagem, /Quis dizer “camera”/);
});

test('chave errada e valor fora da lista são explicados', () => {
  const a = lerCodigo(gerarCodigo(ex).codigo.replace('escala: 1,', 'escla: 1,'), ex);
  assert.equal(a.ok, false);
  if (!a.ok) assert.match(a.erro.mensagem, /escla.*Quis dizer “escala”/);
  const b = lerCodigo(gerarCodigo(ex).codigo.replace('"quica"', '"pula"'), ex);
  assert.equal(b.ok, false);
  if (!b.ok) assert.match(b.erro.mensagem, /preset “pula” não existe/);
});

test('validação do schema aponta a cena', () => {
  const codigo = gerarCodigo(ex).codigo.replace('dura: 3.65', 'dura: 0.00');
  const r = lerCodigo(codigo, ex);
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.match(r.erro.mensagem, /cenas\.1\.dura/);
    const linhaS2 = gerarCodigo(ex).codigo.split('\n').findIndex((l) => l.startsWith('cena("s2"')) + 1;
    assert.equal(r.erro.linha, linhaS2);
  }
});

test('nada é executado: código JavaScript qualquer é recusado', () => {
  const r = lerCodigo('while (true) {}\nalert(1)', ex);
  assert.equal(r.ok, false);
  const r2 = lerCodigo('fetch("https://exemplo.com")', ex);
  assert.equal(r2.ok, false);
});

test('faixas das cenas batem com o gerador', () => {
  const g = gerarCodigo(ex);
  assert.deepEqual(faixasDoCodigo(g.codigo), g.faixas);
});
