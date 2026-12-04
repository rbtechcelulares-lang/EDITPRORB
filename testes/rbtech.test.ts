import assert from 'node:assert/strict';
import { test } from 'node:test';
import { projetoExemplo } from '../src/lib/exemplo';
import { lerInterface } from '../src/lib/interface';
import { BriefSchema, revisarProjeto } from '../src/lib/agentes-partes';
import { briefRBTech, CTA_RBTECH, narracaoRBTech, OfertaSchema, parcelado, projetoRBTech, reais } from '../src/lib/rbtech';
import { ProjetoSchema } from '../src/lib/schema';

const oferta = OfertaSchema.parse({ modelo: 'iPhone 13', armazenamento: '128 GB', bateria: 89, precoVista: '3499', precoParcelado: '12x 320' });

test('preços no formato da loja', () => {
  assert.equal(reais('3499'), 'R$ 3.499');
  assert.equal(reais('R$3.499,90'), 'R$ 3.499,90');
  assert.equal(parcelado('12x 320'), '12x de R$ 320');
  assert.equal(parcelado('10x de R$ 99,90'), '10x de R$ 99,90');
});

test('narração RBTech termina no CTA do WhatsApp', () => {
  const n = narracaoRBTech(oferta);
  assert.match(n, /^iPhone 13 de 128 GB seminovo na RBTech!/);
  assert.match(n, /89% de saúde/);
  assert.match(n, /À vista por R\$ 3\.499, ou 12x de R\$ 320\./);
  assert.match(n, /Garantia de 3 meses e aceitamos seu usado na troca\./);
  assert.ok(n.endsWith(`${CTA_RBTECH}.`));
});

test('projeto RBTech: 9:16, cenas encadeadas, cartões da loja, fotos como personagem', () => {
  const p = projetoRBTech(oferta, ProjetoSchema.parse(projetoExemplo()), ['foto-frente', 'foto-verso']);
  assert.ok(ProjetoSchema.safeParse(p).success);
  assert.equal(p.formato, '9:16');
  assert.equal(p.cenas.length, 5);
  for (let i = 1; i < p.cenas.length; i++) {
    const a = p.cenas[i - 1];
    assert.ok(Math.abs(a.em + a.dura - p.cenas[i].em) < 0.02, `cena ${i} encosta na anterior`);
  }
  const tipos = p.cenas.map((c) => (c.interface ? lerInterface(c.interface)?.tipo : null));
  assert.deepEqual(tipos, ['armazenamento', 'saude', 'preco', 'troca', 'whatsapp']);
  const preco = lerInterface(p.cenas[2].interface!) as { avista: string; parcelado: string };
  assert.equal(preco.avista, 'R$ 3.499');
  assert.equal(preco.parcelado, '12x R$ 320');
  assert.deepEqual(p.cenas.map((c) => c.personagem?.id), ['foto-frente', 'foto-verso', 'foto-frente', 'foto-verso', 'foto-frente']);
  assert.equal(p.cenas[4].personagem?.estado, 'comemorar');
  assert.ok(p.cenas[2].sons.some((s) => s.nome === 'caixa-1'), 'caixa registradora no preço');
  const graves = revisarProjeto(p).filter((x) => /JSON inválido|invade|nenhuma cena/.test(x));
  assert.deepEqual(graves, []);
});

test('sem fotos usa emojis; aparelho novo sem bateria', () => {
  const novo = OfertaSchema.parse({ modelo: 'Galaxy S24', condicao: 'novo', precoVista: '4999', aceitaTroca: false });
  const p = projetoRBTech(novo, ProjetoSchema.parse(projetoExemplo()));
  assert.equal(p.cenas[0].personagem?.id, 'smartphone');
  assert.equal(p.cenas[1].interface, 'condição Novo');
  assert.ok(!narracaoRBTech(novo).includes('troca'));
});

test('briefing RBTech para os agentes', () => {
  const b = BriefSchema.parse(briefRBTech(oferta));
  assert.equal(b.formato, '9:16');
  assert.equal(b.narracao, narracaoRBTech(oferta));
  assert.match(b.assunto, /Chama no WhatsApp: 48 99675-3360/);
  assert.equal(briefRBTech(oferta, false).narracao, '');
});
