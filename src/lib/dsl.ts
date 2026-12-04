/**
 * DSL legível do COMERCIAL.TSX.
 *
 * gerarCodigo(): JSON do projeto → código (com o intervalo de linhas de cada cena,
 * para destacar no Monaco a cena que está tocando).
 * O caminho de volta (código → JSON) está em dsl-leitura.ts.
 */
import { type Cena, type ElementoComJanela, JANELAS_PADRAO, type Projeto } from './schema';

export interface FaixaCena {
  cenaId: string;
  /** linhas 1-based, inclusivas */
  linhaInicio: number;
  linhaFim: number;
}

export interface CodigoGerado {
  codigo: string;
  faixas: FaixaCena[];
}

const str = (s: string) => JSON.stringify(s);
/** número curto: 1, 0.34, -18 */
const n = (v: number) => String(Math.round(v * 1000) / 1000);
/** tempo sempre com 2 casas: 0.00, 3.45 */
const t2 = (v: number) => v.toFixed(2);

/** ", { de: 0.50, ate: 2.80 }" — só o que for diferente do padrão */
function opcoesJanela(c: Cena, el: ElementoComJanela): string {
  const j = c.janelas[el];
  const partes: string[] = [];
  if (Math.abs(j.de - JANELAS_PADRAO[el].de) > 0.004) partes.push(`de: ${t2(j.de)}`);
  if (j.ate !== null) partes.push(`ate: ${t2(j.ate)}`);
  return partes.length ? `, { ${partes.join(', ')} }` : '';
}

function linhasCena(c: Cena): string[] {
  const m = c.movimento;
  const l: string[] = [];
  l.push(`cena(${str(c.id)}, { nome: ${str(c.nome)}, em: ${t2(c.em)}, dura: ${t2(c.dura)} }, el => {`);
  if (c.personagem)
    l.push(`  el.add(personagem(${str(c.personagem.id)}, ${str(c.personagem.estado)})${opcoesJanela(c, 'personagem')});`);
  if (c.texto) {
    l.push(`  el.texto(${str(c.texto)}${opcoesJanela(c, 'texto')});`);
    l.push(
      `  tl.from(el.texto, { y: ${n(c.animTexto.y)}, opacity: ${n(c.animTexto.opacidade)}, estilo: ${str(c.animTexto.estilo)} });`,
    );
  }
  if (c.interface) l.push(`  el.interface(${str(c.interface)}${opcoesJanela(c, 'interface')});`);
  l.push(`  el.fundo(${str(c.fundo)});`);
  if (c.layout !== 'padrao') l.push(`  el.layout(${str(c.layout)});`);
  l.push(
    `  el.movimento(${str(m.preset)}, { x: ${n(m.x)}, y: ${n(m.y)}, escala: ${n(m.escala)}, rotacao: ${n(m.rotacao)}, opacidade: ${n(m.opacidade)}, saida: ${str(m.saida)} });`,
  );
  l.push(`  el.easing(${m.easing.map((v) => n(v)).join(', ')});`);
  l.push(`  el.fisica({ rigidez: ${n(m.mola.rigidez)}, amortecimento: ${n(m.mola.amortecimento)}, squash: ${n(m.squash)} });`);
  l.push(`  el.camera({ zoom: ${n(c.camera.zoom)}, pan: [${n(c.camera.panX)}, ${n(c.camera.panY)}] });`);
  l.push(
    `  el.transicao(${str(c.transicao.tipo)}, ${n(c.transicao.dura)}${c.transicao.cor ? `, ${str(c.transicao.cor)}` : ''});`,
  );
  l.push(`  el.luz({ glow: ${n(c.luz.glow)}, sombra: ${n(c.luz.sombra)}, brilho: ${c.luz.brilho} });`);
  for (const s of [...c.sons].sort((a, b) => a.tempo - b.tempo)) {
    l.push(`  som(${str(s.nome)}, ${t2(s.tempo)}${s.volumeDb ? `, ${n(s.volumeDb)}` : ''});`);
  }
  l.push('});');
  return l;
}

export function gerarCodigo(projeto: Projeto): CodigoGerado {
  const p = projeto;
  const linhas: string[] = [
    `// COMERCIAL.TSX — ${p.nome}`,
    '// Gerado do JSON do projeto (fonte única da verdade).',
    '// Edite aqui ou nos painéis: os dois lados ficam sincronizados.',
    '',
    'projeto({',
    `  nome: ${str(p.nome)},`,
    `  formato: ${str(p.formato)},`,
    `  fps: ${p.fps},`,
    `  paleta: { destaque: ${str(p.paleta.destaque)}, claro: ${str(p.paleta.claro)}, escuro: ${str(p.paleta.escuro)}, texto: ${str(p.paleta.texto)} },`,
    `  extras: [${p.paleta.extras.map(str).join(', ')}],`,
    `  fontes: { titulo: ${str(p.fontes.titulo)}, corpo: ${str(p.fontes.corpo)}, mono: ${str(p.fontes.mono)} },`,
    `  trilha: { nome: ${str(p.trilha.nome)}, volume: ${n(p.trilha.volumeDb)}, ducking: ${p.trilha.ducking} },`,
    '});',
    '',
  ];
  const faixas: FaixaCena[] = [];
  for (const c of p.cenas) {
    const bloco = linhasCena(c);
    const inicio = linhas.length + 1;
    linhas.push(...bloco, '');
    faixas.push({ cenaId: c.id, linhaInicio: inicio, linhaFim: inicio + bloco.length - 1 });
  }
  return { codigo: linhas.join('\n'), faixas };
}
