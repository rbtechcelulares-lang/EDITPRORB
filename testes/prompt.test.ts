import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { demoCenas, demoPersonagem, demoRoteiro, demoTexto } from '../src/lib/agentes-demo';
import { comDicas, eventosDoAgente } from '../src/lib/agentes-partes';
import { projetoExemplo } from '../src/lib/exemplo';
import { lerJsonDoEditor } from '../src/lib/prompt-json';
import { palavrasDoTexto, type Projeto, ProjetoSchema } from '../src/lib/schema';
import { estimarPalavras } from '../src/lib/voz';

const raiz = path.join(__dirname, '..');
const EXEMPLO = readFileSync(path.join(raiz, 'public/exemplos/anuncio-reparo-simples.json'), 'utf8');

test('prompt de exemplo (reparo simples) vira briefing completo', () => {
  const r = lerJsonDoEditor(EXEMPLO);
  assert.equal(r.tipo, 'prompt', JSON.stringify(r));
  if (r.tipo !== 'prompt') return;
  const b = r.brief;
  assert.equal(b.nome, 'anuncio-reparo-simples');
  assert.equal(b.tom, 'urgente');
  assert.equal(b.formato, '9:16');
  assert.equal(b.duracao, 15);
  assert.ok(b.narracao.includes('48 99675-3360'));
  assert.equal(b.instrucoes.length, 6);
  assert.equal(b.cenas.length, 5);
  assert.deepEqual(b.cenas.map((c) => c.personagem), ['gritando', 'ferramentas', 'estrela-brilhante', 'escudo', 'me-liga']);
  assert.equal(b.cenas[3].cartao, 'garantia 3 meses');
  // campos que não são do briefing ficam de fora
  assert.ok(!('_como_usar' in b) && !('tipo' in b));
});

test('prompt escrito à mão: acento nas chaves, "vertical", "20s", listas em string', () => {
  const r = lerJsonDoEditor(
    JSON.stringify({ assunto: 'Troca de bateria de iPhone', 'narração': 'Bateria nova hoje.', tom: 'Didático', 'duração': '20s', formato: 'horizontal', instruções: 'cena 1: relógio\ncena 2: botão', personagens: 'relogio, me-liga', cenas: [{ 'cartão': 'nenhum' }] }),
  );
  assert.equal(r.tipo, 'prompt', JSON.stringify(r));
  if (r.tipo !== 'prompt') return;
  assert.equal(r.brief.narracao, 'Bateria nova hoje.');
  assert.equal(r.brief.tom, 'didatico');
  assert.equal(r.brief.duracao, 20);
  assert.equal(r.brief.formato, '16:9');
  assert.deepEqual(r.brief.instrucoes, ['cena 1: relógio', 'cena 2: botão']);
  // atalho "personagens" entra nas dicas por cena; cartão "nenhum" = sem cartão
  assert.deepEqual(r.brief.cenas, [{ cartao: null, personagem: 'relogio' }, { personagem: 'me-liga' }]);
  // embrulhado em { "prompt": { … } }
  assert.equal(lerJsonDoEditor(JSON.stringify({ prompt: { assunto: 'Película 3D' } })).tipo, 'prompt');
});

test('Abrir JSON: projeto continua abrindo; erros dizem o motivo', () => {
  const p = ProjetoSchema.parse(projetoExemplo());
  const r = lerJsonDoEditor(JSON.stringify(p));
  assert.equal(r.tipo, 'projeto');
  assert.equal(lerJsonDoEditor('{ nada').tipo, 'erro');
  assert.equal(lerJsonDoEditor('[1,2]').tipo, 'erro');
  const curto = lerJsonDoEditor(JSON.stringify({ tipo: 'prompt', assunto: 'oi' }));
  assert.equal(curto.tipo, 'erro');
  if (curto.tipo === 'erro') assert.match(curto.mensagem, /assunto/);
  const tom = lerJsonDoEditor(JSON.stringify({ assunto: 'Troca de tela', tom: 'bravo' }));
  assert.equal(tom.tipo, 'erro');
});

test('modo demonstração com o prompt de reparo: 5 cenas e os personagens pedidos, na ordem', () => {
  const r = lerJsonDoEditor(EXEMPLO);
  if (r.tipo !== 'prompt') throw new Error('não leu o prompt');
  const b = r.brief;
  const roteiro = demoRoteiro(b);
  assert.equal(roteiro.narracao, b.narracao);
  const palavras = estimarPalavras(roteiro.narracao, 13);
  const base = ProjetoSchema.parse(projetoExemplo());
  const cortes = demoCenas(palavras, b);
  assert.deepEqual(cortes.cenas.map((c) => c.nome), ['Gancho', 'Problema', 'Virada', 'Prova', 'Chamada']);
  // monta as cenas como o app faz e escolhe os personagens
  const comVoz = { ...base, narracao: { texto: roteiro.narracao, arquivo: null, voz: null, palavras } };
  let p: Projeto = comVoz;
  for (const ev of eventosDoAgente('cenas', cortes, comVoz, { palavras, duracao: 13.7 })) p = ev.aplicar(p);
  assert.equal(p.cenas.length, 5);
  const s = demoPersonagem(p, b);
  assert.deepEqual(s.cenas.map((c) => c.personagem), b.cenas.map((c) => c.personagem));
  assert.equal(s.cenas[0].estado, 'tremer', 'gancho do problema treme');
  assert.equal(s.cenas[4].estado, 'comemorar');
  // id que não existe é ignorado (volta para a escolha automática)
  const s2 = demoPersonagem(p, { ...b, cenas: [{ personagem: 'nao-existe' }] });
  assert.notEqual(s2.cenas[0].personagem, 'nao-existe');

  // as dicas vencem o que o agente escolheu (texto, cartão e personagem)
  const t = comDicas('texto', demoTexto(p), b, p);
  assert.deepEqual(t.cenas.map((c) => c.texto), b.cenas.map((c) => c.texto));
  const ui = comDicas('interface', { cenas: [{ id: p.cenas[0].id, interface: 'botão X' }] }, b, p);
  assert.deepEqual(ui.cenas.map((c) => c.interface), b.cenas.map((c) => c.cartao));
  const pe = comDicas('personagem', { novos: [], cenas: p.cenas.map((c) => ({ id: c.id, personagem: 'foguete', estado: 'tonto' as const })) }, b, p);
  assert.deepEqual(pe.cenas.map((c) => c.personagem), b.cenas.map((c) => c.personagem));
  // sem dicas, nada muda
  const semDicas = { ...b, cenas: [] };
  const orig = demoTexto(p);
  assert.equal(comDicas('texto', orig, semDicas, p), orig);
});

test('pontuação depois do destaque não vira palavra solta', () => {
  assert.deepEqual(palavrasDoTexto('Tela *quebrada*?'), [
    { palavra: 'Tela', destaque: false },
    { palavra: 'quebrada?', destaque: true },
  ]);
  assert.deepEqual(palavrasDoTexto('Pronto em *1 hora*!').map((w) => w.palavra), ['Pronto', 'em', '1', 'hora!']);
  assert.deepEqual(palavrasDoTexto('*Oi* tudo bem').map((w) => w.palavra), ['Oi', 'tudo', 'bem']);
});
