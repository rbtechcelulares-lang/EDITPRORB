import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { demoAjuste, demoPersonagem } from '../src/lib/agentes-demo';
import { eventosDoAgente, PERSONAGENS_BASE, personagensDisponiveis, restringir, SAIDAS } from '../src/lib/agentes-partes';
import { briefDoComando, descricaoDoPersonagem, PEDE_PERSONAGEM, PEDE_VIDEO } from '../src/lib/comando';
import { buscarEmojis, CATEGORIAS_EMOJI, EMOJIS, emojiMaisProximo, urlDoEmoji } from '../src/lib/emojis';
import { projetoExemplo } from '../src/lib/exemplo';
import { ProjetoSchema } from '../src/lib/schema';
import { limparSvg, svgParaDataUrl } from '../src/lib/svg-seguro';

const raiz = path.join(__dirname, '..');

test('catálogo de emojis: ids únicos, sem colidir com os personagens do app, arquivo presente', () => {
  assert.ok(EMOJIS.length >= 300, `só ${EMOJIS.length} emojis`);
  const ids = EMOJIS.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length, 'ids repetidos');
  for (const b of PERSONAGENS_BASE) assert.ok(!ids.includes(b.id), `emoji com id de personagem do app: ${b.id}`);
  for (const e of EMOJIS) {
    assert.match(e.id, /^[a-z0-9-]+$/);
    assert.ok(e.categoria in CATEGORIAS_EMOJI, `${e.id}: categoria ${e.categoria}`);
    assert.ok(e.tags.length > 0, `${e.id} sem etiquetas`);
    const arq = path.join(raiz, 'public', urlDoEmoji(e.id));
    assert.ok(existsSync(arq), `falta ${arq}`);
  }
  // amostra: SVG de verdade
  assert.ok(readFileSync(path.join(raiz, 'public/emoji/foguete.svg'), 'utf8').startsWith('<svg'));
});

test('busca de emojis: sem acento, por etiqueta e por categoria', () => {
  assert.equal(buscarEmojis('foguete')[0].id, 'foguete');
  assert.ok(buscarEmojis('coracao').some((e) => e.id === 'coracao'));
  assert.ok(buscarEmojis('whatsapp').length > 0);
  assert.ok(buscarEmojis('', 'comida').every((e) => e.categoria === 'comida'));
  assert.equal(buscarEmojis('xyzxyz').length, 0);
});

test('emoji mais próximo de uma frase', () => {
  assert.equal(emojiMaisProximo('um foguete bem rápido')?.id, 'foguete');
  assert.equal(emojiMaisProximo('conserto com ferramentas')?.id, 'ferramentas');
  assert.equal(emojiMaisProximo('polvo técnico')?.id, 'polvo');
  assert.notEqual(emojiMaisProximo('um foguete', ['foguete'])?.id, 'foguete');
  assert.equal(emojiMaisProximo('de um a'), null);
});

test('svg da IA: tira script, eventos e links externos; recusa o que não é desenho', () => {
  const sujo = `Aqui está:\n\`\`\`svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" onload="alert(1)">
  <script>alert(2)</script>
  <defs><linearGradient id="p-a"><stop offset="0" stop-color="#fff"/></linearGradient></defs>
  <image href="https://mal.example/x.png" width="10" height="10"/>
  <a href="javascript:alert(3)"><circle cx="128" cy="128" r="90" fill="url(#p-a)" onclick="x()"/></a>
  <rect x="1" y="1" width="2" height="2" style="fill:url(https://mal.example/y)"/>
  <foreignObject><div>oi</div></foreignObject>
</svg>
\`\`\``;
  const limpo = limparSvg(sujo)!;
  assert.ok(limpo.startsWith('<svg'));
  assert.ok(limpo.endsWith('</svg>'));
  for (const proibido of ['<script', 'onload', 'onclick', '<image', 'mal.example', 'javascript:', '<foreignObject', '<a ']) {
    assert.ok(!limpo.includes(proibido), `ainda tem ${proibido}`);
  }
  assert.ok(limpo.includes('fill="url(#p-a)"'), 'gradiente interno deve ficar');
  assert.equal(limparSvg('<div>nada</div>'), null);
  assert.equal(limparSvg('<svg xmlns="http://www.w3.org/2000/svg"><circle r="2"/></svg>'), null, 'sem viewBox');
  assert.equal(limparSvg('<svg viewBox="0 0 1 1"></svg>'), null, 'sem desenho');
  assert.match(svgParaDataUrl(limpo), /^data:image\/svg\+xml;base64,/);
});

test('agente Personagem: pode acrescentar personagem desenhado, nunca tirar; emojis são válidos', () => {
  const p = ProjetoSchema.parse(projetoExemplo());
  assert.ok(personagensDisponiveis(p).includes('foguete'));
  const novo = { id: 'ia-polvo', nome: 'Polvo', url: 'data:image/svg+xml;base64,AAA' };
  const depois = {
    ...p,
    nome: 'mudou',
    ativos: { ...p.ativos, personagens: [...p.ativos.personagens, novo] },
    cenas: p.cenas.map((c, i) => (i === 0 ? { ...c, personagem: { id: 'ia-polvo', estado: 'quicar' as const }, texto: 'xxx' } : c)),
  };
  const r = restringir('personagem', p, depois);
  assert.equal(r.nome, p.nome, 'nome não é do personagem');
  assert.equal(r.cenas[0].texto, p.cenas[0].texto, 'texto não é do personagem');
  assert.equal(r.cenas[0].personagem?.id, 'ia-polvo');
  assert.ok(r.ativos.personagens.some((a) => a.id === 'ia-polvo'));
  // tirar da biblioteca não passa
  const semNada = { ...p, ativos: { ...p.ativos, personagens: [] } };
  const p2 = { ...p, ativos: { ...p.ativos, personagens: [novo] } };
  assert.equal(restringir('personagem', p2, semNada).ativos.personagens.length, 1);
  // outro agente não acrescenta personagem
  assert.equal(restringir('texto', p, depois).ativos.personagens.length, p.ativos.personagens.length);

  const saida = SAIDAS.personagem.parse({ novos: [], cenas: [{ id: p.cenas[0].id, personagem: 'foguete', estado: 'quicar' }] });
  const evs = eventosDoAgente('personagem', saida, p, { palavras: p.narracao.palavras, duracao: 10 });
  assert.equal(evs[0].acao, 'foguete · quicar');
});

test('modo demonstração usa a biblioteca de emojis', () => {
  const p = ProjetoSchema.parse(projetoExemplo());
  const s = demoPersonagem(p);
  assert.deepEqual(s.novos, []);
  assert.ok(SAIDAS.personagem.safeParse(s).success);
  const a = demoAjuste('coloca um foguete na cena 2', p);
  assert.ok(a.alteracoes.some((x) => x.campo === 'personagem' && x.valor === 'foguete'), JSON.stringify(a));
});

test('comandos: vídeo e personagem em linguagem natural', () => {
  assert.ok(PEDE_VIDEO.test('cria um vídeo de troca de bateria'));
  assert.ok(PEDE_VIDEO.test('Faça um comercial da RBTech'));
  assert.ok(PEDE_VIDEO.test('gere um reels de iPhone 13'));
  assert.ok(!PEDE_VIDEO.test('deixa a cena 2 mais rápida'));
  assert.ok(!PEDE_VIDEO.test('faz um zoom no vídeo'));
  assert.ok(!PEDE_VIDEO.test('faz o vídeo mais rápido'));
  assert.ok(PEDE_VIDEO.test('cria outro vídeo sobre película'));
  assert.ok(PEDE_PERSONAGEM.test('cria um personagem polvo técnico'));
  assert.ok(PEDE_PERSONAGEM.test('desenha um mascote de celular sorrindo'));
  assert.ok(!PEDE_PERSONAGEM.test('muda o fundo da cena 1'));
  assert.ok(!PEDE_PERSONAGEM.test('faz o personagem pular'));
  assert.equal(descricaoDoPersonagem('cria um personagem de um polvo técnico'), 'polvo técnico');
  assert.equal(descricaoDoPersonagem('desenha um mascote: celular sorrindo'), 'celular sorrindo');

  const b = briefDoComando('cria um vídeo de 20 s, horizontal, da promoção de iPhone 12');
  assert.equal(b.duracao, 20);
  assert.equal(b.formato, '16:9');
  assert.equal(b.tom, 'urgente');
  assert.equal(b.assunto, 'Promoção de iPhone 12');
  assert.equal(
    briefDoComando('cria um vídeo de 15 s da troca de tela de iPhone em 1 hora, WhatsApp 48 99675-3360').assunto,
    'Troca de tela de iPhone em 1 hora, WhatsApp 48 99675-3360',
  );
  const b2 = briefDoComando('vídeo premium do iPhone 15 Pro');
  assert.equal(b2.formato, '9:16');
  assert.equal(b2.tom, 'premium');
  assert.equal(b2.duracao, 15);
});
