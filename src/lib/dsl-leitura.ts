/**
 * Código (DSL do COMERCIAL.TSX) → JSON do projeto.
 *
 * O código NÃO é executado: ele passa por um tokenizador e um parser próprios que só
 * entendem a DSL (chamadas, textos, números, objetos, listas e `el => { … }`).
 * Assim nada arbitrário roda no navegador, e todo erro aponta linha e coluna.
 */
import { novaCena } from './exemplo';
import type { FaixaCena } from './dsl';
import { reorganizarSons } from './operacoes';
import {
  type Cena,
  type ElementoComJanela,
  ESTADOS_PERSONAGEM,
  ESTILOS_TEXTO,
  FORMATOS,
  type Formato,
  JANELAS_PADRAO,
  PRESETS_MOVIMENTO,
  type Projeto,
  ProjetoSchema,
  SAIDAS,
  LAYOUTS,
  TRANSICOES,
} from './schema';

/* ───────────────────────── erros ───────────────────────── */

export interface Pos {
  linha: number;
  coluna: number;
  linhaFim: number;
  colunaFim: number;
}

export interface ErroDsl extends Pos {
  mensagem: string;
}

class FalhaDsl extends Error {
  constructor(public erro: ErroDsl) {
    super(erro.mensagem);
  }
}

function falhar(pos: Pos, mensagem: string): never {
  throw new FalhaDsl({ ...pos, mensagem });
}

/* ───────────────────────── tokens ───────────────────────── */

type TipoToken = 'ident' | 'texto' | 'numero' | 'pont' | 'seta' | 'fim';

interface Token extends Pos {
  tipo: TipoToken;
  valor: string;
}

const RE_NUM = /(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/y;
const RE_IDENT = /[A-Za-z_$À-ɏ][\w$À-ɏ]*/y;
const ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', '\\': '\\', '"': '"', "'": "'", '`': '`', '0': '\0' };

function tokenizar(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let linha = 1;
  let coluna = 1;
  const avancar = (n: number) => {
    for (let k = 0; k < n; k++) {
      if (src[i] === '\n') {
        linha++;
        coluna = 1;
      } else coluna++;
      i++;
    }
  };
  const aqui = () => ({ linha, coluna });
  const empurrar = (tipo: TipoToken, valor: string, ini: { linha: number; coluna: number }) =>
    tokens.push({ tipo, valor, linha: ini.linha, coluna: ini.coluna, linhaFim: linha, colunaFim: coluna });

  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      avancar(1);
      continue;
    }
    if (ch === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') avancar(1);
      continue;
    }
    if (ch === '/' && src[i + 1] === '*') {
      const ini = aqui();
      avancar(2);
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) avancar(1);
      if (i >= src.length) falhar({ ...ini, linhaFim: ini.linha, colunaFim: ini.coluna + 2 }, 'comentário /* aberto e não fechado');
      avancar(2);
      continue;
    }
    const ini = aqui();
    if (ch === '"' || ch === "'" || ch === '`') {
      let j = i + 1;
      let valor = '';
      while (j < src.length && src[j] !== ch) {
        if (src[j] === '\n' && ch !== '`')
          falhar({ ...ini, linhaFim: ini.linha, colunaFim: ini.coluna + (j - i) }, 'texto sem fechar as aspas');
        if (ch === '`' && src[j] === '$' && src[j + 1] === '{')
          falhar({ ...ini, linhaFim: ini.linha, colunaFim: ini.coluna + 1 }, 'interpolação ${…} não é suportada na DSL');
        if (src[j] === '\\') {
          const e = src[j + 1];
          if (e === 'u' && /^[0-9a-fA-F]{4}$/.test(src.slice(j + 2, j + 6))) {
            valor += String.fromCharCode(parseInt(src.slice(j + 2, j + 6), 16));
            j += 6;
          } else {
            valor += ESCAPES[e] ?? e;
            j += 2;
          }
          continue;
        }
        valor += src[j];
        j++;
      }
      if (j >= src.length) falhar({ ...ini, linhaFim: ini.linha, colunaFim: ini.coluna + 1 }, 'texto sem fechar as aspas');
      avancar(j + 1 - i);
      empurrar('texto', valor, ini);
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(src[i + 1] ?? ''))) {
      RE_NUM.lastIndex = i;
      const m = RE_NUM.exec(src)!;
      avancar(m[0].length);
      empurrar('numero', m[0], ini);
      continue;
    }
    RE_IDENT.lastIndex = i;
    const id = RE_IDENT.exec(src);
    if (id) {
      avancar(id[0].length);
      empurrar('ident', id[0], ini);
      continue;
    }
    if (ch === '=' && src[i + 1] === '>') {
      avancar(2);
      empurrar('seta', '=>', ini);
      continue;
    }
    if ('(){}[],:;.-+'.includes(ch)) {
      avancar(1);
      empurrar('pont', ch, ini);
      continue;
    }
    falhar({ ...ini, linhaFim: ini.linha, colunaFim: ini.coluna + 1 }, `caractere inesperado “${ch}”`);
  }
  tokens.push({ tipo: 'fim', valor: '', linha, coluna, linhaFim: linha, colunaFim: coluna });
  return tokens;
}

/* ───────────────────────── árvore ───────────────────────── */

type No =
  | ({ tipo: 'texto'; valor: string } & { pos: Pos })
  | ({ tipo: 'numero'; valor: number } & { pos: Pos })
  | ({ tipo: 'logico'; valor: boolean } & { pos: Pos })
  | { tipo: 'nulo'; pos: Pos }
  | { tipo: 'objeto'; props: { chave: string; valor: No; pos: Pos }[]; pos: Pos }
  | { tipo: 'lista'; itens: No[]; pos: Pos }
  | { tipo: 'chamada'; nome: string; args: No[]; pos: Pos; posNome: Pos }
  | { tipo: 'ref'; nome: string; pos: Pos }
  | { tipo: 'funcao'; param: string; corpo: ChamadaNo[]; pos: Pos };

type ChamadaNo = Extract<No, { tipo: 'chamada' }>;

const unir = (a: Pos, b: Pos): Pos => ({ linha: a.linha, coluna: a.coluna, linhaFim: b.linhaFim, colunaFim: b.colunaFim });
const descr = (t: Token) => (t.tipo === 'fim' ? 'o fim do código' : t.tipo === 'texto' ? `"${t.valor}"` : `“${t.valor}”`);

class Parser {
  private i = 0;
  constructor(private tokens: Token[]) {}

  private get atual() {
    return this.tokens[this.i];
  }
  private olhar(n = 1) {
    return this.tokens[Math.min(this.i + n, this.tokens.length - 1)];
  }
  private consumir() {
    return this.tokens[this.i++];
  }
  private eh(valor: string) {
    const t = this.atual;
    return (t.tipo === 'pont' || t.tipo === 'seta') && t.valor === valor;
  }
  private esperar(valor: string, contexto?: string): Token {
    if (!this.eh(valor)) falhar(this.atual, `esperava “${valor}”${contexto ? ` ${contexto}` : ''}, encontrei ${descr(this.atual)}`);
    return this.consumir();
  }

  programa(): ChamadaNo[] {
    const saida: ChamadaNo[] = [];
    while (this.atual.tipo !== 'fim') {
      if (this.eh(';')) {
        this.consumir();
        continue;
      }
      const no = this.expressao();
      if (no.tipo !== 'chamada') falhar(no.pos, 'cada linha deve ser uma chamada, como cena(…) ou projeto(…)');
      saida.push(no);
      if (this.eh(';')) this.consumir();
    }
    return saida;
  }

  private expressao(): No {
    const t = this.atual;
    if (t.tipo === 'pont' && (t.valor === '-' || t.valor === '+')) {
      this.consumir();
      const n = this.atual;
      if (n.tipo !== 'numero') falhar(n, `esperava um número depois de “${t.valor}”`);
      this.consumir();
      return { tipo: 'numero', valor: (t.valor === '-' ? -1 : 1) * Number(n.valor), pos: unir(t, n) };
    }
    if (t.tipo === 'texto') return this.consumir(), { tipo: 'texto', valor: t.valor, pos: t };
    if (t.tipo === 'numero') return this.consumir(), { tipo: 'numero', valor: Number(t.valor), pos: t };
    if (this.eh('{')) return this.objeto();
    if (this.eh('[')) return this.lista();
    if (this.eh('(')) {
      // (el) => { … }
      const ini = this.consumir();
      const p = this.atual;
      if (p.tipo !== 'ident') falhar(p, 'esperava o nome do parâmetro, como (el) => { … }');
      this.consumir();
      this.esperar(')');
      this.esperar('=>');
      return this.corpoFuncao(p.valor, ini);
    }
    if (t.tipo === 'ident') {
      if (t.valor === 'true' || t.valor === 'false') return this.consumir(), { tipo: 'logico', valor: t.valor === 'true', pos: t };
      if (t.valor === 'null' || t.valor === 'undefined') return this.consumir(), { tipo: 'nulo', pos: t };
      if (this.olhar().tipo === 'seta') {
        this.consumir();
        this.consumir();
        return this.corpoFuncao(t.valor, t);
      }
      let nome = this.consumir().valor;
      let fimNome: Pos = t;
      while (this.eh('.')) {
        this.consumir();
        const parte = this.atual;
        if (parte.tipo !== 'ident') falhar(parte, `esperava um nome depois de “${nome}.”`);
        nome += '.' + this.consumir().valor;
        fimNome = parte;
      }
      const posNome = unir(t, fimNome);
      if (this.eh('(')) {
        this.consumir();
        const args: No[] = [];
        while (!this.eh(')')) {
          if (this.atual.tipo === 'fim') falhar(posNome, `faltou fechar o “)” de ${nome}(`);
          args.push(this.expressao());
          if (!this.eh(')')) this.esperar(',', `entre os argumentos de ${nome}()`);
        }
        const fecha = this.consumir();
        return { tipo: 'chamada', nome, args, pos: unir(t, fecha), posNome };
      }
      return { tipo: 'ref', nome, pos: posNome };
    }
    falhar(t, `esperava um valor, encontrei ${descr(t)}`);
  }

  private corpoFuncao(param: string, ini: Pos): No {
    this.esperar('{', 'para abrir o corpo da cena');
    const corpo: ChamadaNo[] = [];
    while (!this.eh('}')) {
      if (this.atual.tipo === 'fim') falhar(ini, 'faltou fechar o “}” da cena');
      if (this.eh(';')) {
        this.consumir();
        continue;
      }
      const no = this.expressao();
      if (no.tipo !== 'chamada') falhar(no.pos, `dentro da cena, cada linha deve ser uma chamada, como ${param}.fundo("claro")`);
      corpo.push(no);
      if (this.eh(';')) this.consumir();
    }
    const fecha = this.consumir();
    return { tipo: 'funcao', param, corpo, pos: unir(ini, fecha) };
  }

  private objeto(): No {
    const ini = this.consumir();
    const props: { chave: string; valor: No; pos: Pos }[] = [];
    while (!this.eh('}')) {
      const k = this.atual;
      if (k.tipo !== 'ident' && k.tipo !== 'texto') falhar(k, `esperava o nome de uma chave, encontrei ${descr(k)}`);
      this.consumir();
      this.esperar(':', `depois de “${k.valor}”`);
      props.push({ chave: k.valor, valor: this.expressao(), pos: k });
      if (!this.eh('}')) this.esperar(',', 'entre as chaves do objeto');
    }
    const fecha = this.consumir();
    return { tipo: 'objeto', props, pos: unir(ini, fecha) };
  }

  private lista(): No {
    const ini = this.consumir();
    const itens: No[] = [];
    while (!this.eh(']')) {
      if (this.atual.tipo === 'fim') falhar(ini, 'faltou fechar o “]”');
      itens.push(this.expressao());
      if (!this.eh(']')) this.esperar(',', 'entre os itens da lista');
    }
    const fecha = this.consumir();
    return { tipo: 'lista', itens, pos: unir(ini, fecha) };
  }
}

/* ───────────────────────── leitura dos valores ───────────────────────── */

function distancia(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

function sugestao(valor: string, opcoes: readonly string[]) {
  const melhor = [...opcoes].sort((x, y) => distancia(valor, x) - distancia(valor, y))[0];
  return melhor && distancia(valor, melhor) <= 2 ? ` Quis dizer “${melhor}”?` : '';
}

const lerTexto = (no: No, oque: string): string => (no.tipo === 'texto' ? no.valor : falhar(no.pos, `${oque} deve ser um texto entre aspas`));
const lerNumero = (no: No, oque: string): number => (no.tipo === 'numero' ? no.valor : falhar(no.pos, `${oque} deve ser um número`));
const lerLogico = (no: No, oque: string): boolean =>
  no.tipo === 'logico' ? no.valor : falhar(no.pos, `${oque} deve ser true ou false`);

function lerOpcao<T extends string>(no: No, opcoes: readonly T[], oque: string): T {
  const v = lerTexto(no, oque);
  if (!opcoes.includes(v as T)) falhar(no.pos, `${oque} “${v}” não existe. Use: ${opcoes.join(', ')}.${sugestao(v, opcoes)}`);
  return v as T;
}

function lerHex(no: No, oque: string): string {
  const v = lerTexto(no, oque);
  if (!/^#[0-9a-fA-F]{6}$/.test(v)) falhar(no.pos, `${oque} deve ser uma cor como "#2F6BFF"`);
  return v.toUpperCase();
}

function lerObjeto(no: No, permitidas: readonly string[], oque: string): Map<string, No> {
  if (no.tipo !== 'objeto') falhar(no.pos, `${oque} deve ser um objeto { … }`);
  const m = new Map<string, No>();
  for (const p of no.props) {
    if (!permitidas.includes(p.chave))
      falhar(p.pos, `${oque} não tem a chave “${p.chave}”. Chaves válidas: ${permitidas.join(', ')}.${sugestao(p.chave, permitidas)}`);
    m.set(p.chave, p.valor);
  }
  return m;
}

function argumentos(ch: ChamadaNo, min: number, max: number, uso: string) {
  if (ch.args.length < min || ch.args.length > max) falhar(ch.pos, `uso: ${uso}`);
  return ch.args;
}

/* ───────────────────────── interpretação ───────────────────────── */

function lerProjeto(ch: ChamadaNo, p: Projeto): Projeto {
  const [arg] = argumentos(ch, 1, 1, 'projeto({ nome, formato, fps, paleta, extras, fontes, trilha })');
  const o = lerObjeto(arg, ['nome', 'formato', 'fps', 'paleta', 'extras', 'fontes', 'trilha'], 'projeto');
  const novo: Projeto = { ...p, paleta: { ...p.paleta }, fontes: { ...p.fontes }, trilha: { ...p.trilha } };
  if (o.has('nome')) novo.nome = lerTexto(o.get('nome')!, 'nome');
  if (o.has('formato')) novo.formato = lerOpcao(o.get('formato')!, Object.keys(FORMATOS) as Formato[], 'formato');
  if (o.has('fps')) novo.fps = lerNumero(o.get('fps')!, 'fps');
  if (o.has('paleta')) {
    const pal = lerObjeto(o.get('paleta')!, ['destaque', 'claro', 'escuro', 'texto'], 'paleta');
    for (const k of ['destaque', 'claro', 'escuro', 'texto'] as const) if (pal.has(k)) novo.paleta[k] = lerHex(pal.get(k)!, `paleta.${k}`);
  }
  if (o.has('extras')) {
    const l = o.get('extras')!;
    if (l.tipo !== 'lista') falhar(l.pos, 'extras deve ser uma lista de cores ["#…", …]');
    novo.paleta.extras = l.itens.map((x, i) => lerHex(x, `extras[${i}]`));
  }
  if (o.has('fontes')) {
    const f = lerObjeto(o.get('fontes')!, ['titulo', 'corpo', 'mono'], 'fontes');
    for (const k of ['titulo', 'corpo', 'mono'] as const) if (f.has(k)) novo.fontes[k] = lerTexto(f.get(k)!, `fontes.${k}`);
  }
  if (o.has('trilha')) {
    const t = lerObjeto(o.get('trilha')!, ['nome', 'volume', 'ducking'], 'trilha');
    if (t.has('nome')) novo.trilha.nome = lerTexto(t.get('nome')!, 'trilha.nome');
    if (t.has('volume')) novo.trilha.volumeDb = lerNumero(t.get('volume')!, 'trilha.volume');
    if (t.has('ducking')) novo.trilha.ducking = lerLogico(t.get('ducking')!, 'trilha.ducking');
  }
  return novo;
}

const METODOS_CENA = ['add', 'texto', 'interface', 'fundo', 'layout', 'movimento', 'easing', 'fisica', 'camera', 'transicao', 'luz'];

function lerJanela(c: Cena, el: ElementoComJanela, no: No | undefined) {
  if (!no) return;
  const o = lerObjeto(no, ['de', 'ate'], 'a janela');
  c.janelas[el] = {
    de: o.has('de') ? lerNumero(o.get('de')!, 'de') : JANELAS_PADRAO[el].de,
    ate: o.has('ate') ? lerNumero(o.get('ate')!, 'ate') : null,
  };
}

function lerCena(ch: ChamadaNo): Cena {
  const uso = 'cena("s1", { nome: "Gancho", em: 0.00, dura: 3.45 }, el => { … })';
  const [aId, aOpc, aFn] = argumentos(ch, 3, 3, uso);
  const id = lerTexto(aId, 'o id da cena');
  if (!/^[\w-]+$/.test(id)) falhar(aId.pos, 'o id da cena só pode ter letras, números, - e _');
  const o = lerObjeto(aOpc, ['nome', 'em', 'dura'], 'a cena');
  if (!o.has('em') || !o.has('dura')) falhar(aOpc.pos, `a cena precisa de em e dura. ${uso}`);
  if (aFn.tipo !== 'funcao') falhar(aFn.pos, `o 3º argumento deve ser el => { … }`);
  const c = novaCena({
    id,
    nome: o.has('nome') ? lerTexto(o.get('nome')!, 'nome') : id,
    em: lerNumero(o.get('em')!, 'em'),
    dura: lerNumero(o.get('dura')!, 'dura'),
  });
  const el = aFn.param;

  for (const st of aFn.corpo) {
    const nome = st.nome;
    if (nome === 'som') {
      const [n, t, v] = argumentos(st, 2, 3, 'som("pop-bolha-2", 1.94) ou som("pop", 1.94, -6)');
      c.sons.push({ nome: lerTexto(n, 'o nome do som'), tempo: lerNumero(t, 'o tempo do som'), volumeDb: v ? lerNumero(v, 'o volume') : 0 });
      continue;
    }
    if (nome === 'tl.from') {
      const [alvo, opc] = argumentos(st, 2, 2, `tl.from(${el}.texto, { y: 40, opacity: 0, estilo: "palavra" })`);
      if (alvo.tipo !== 'ref' || alvo.nome !== `${el}.texto`) falhar(alvo.pos, `por enquanto tl.from só anima ${el}.texto`);
      const a = lerObjeto(opc, ['y', 'opacity', 'opacidade', 'estilo'], 'tl.from');
      if (a.has('y')) c.animTexto.y = lerNumero(a.get('y')!, 'y');
      const op = a.get('opacity') ?? a.get('opacidade');
      if (op) c.animTexto.opacidade = lerNumero(op, 'opacity');
      if (a.has('estilo')) c.animTexto.estilo = lerOpcao(a.get('estilo')!, ESTILOS_TEXTO, 'estilo');
      continue;
    }
    if (!nome.startsWith(el + '.')) {
      falhar(st.posNome, `não conheço “${nome}()” dentro de uma cena. Use ${el}.add, ${el}.texto, ${el}.interface, ${el}.fundo, ${el}.movimento, som(…) ou tl.from(…)`);
    }
    const metodo = nome.slice(el.length + 1);
    switch (metodo) {
      case 'add': {
        const [p, j] = argumentos(st, 1, 2, `${el}.add(personagem("pilha-cheia", "quicar"))`);
        if (p.tipo !== 'chamada' || p.nome !== 'personagem') falhar(p.pos, `${el}.add espera personagem("id", "estado")`);
        const [pid, pest] = argumentos(p, 1, 2, 'personagem("pilha-cheia", "quicar")');
        c.personagem = {
          id: lerTexto(pid, 'o id do personagem'),
          estado: pest ? lerOpcao(pest, ESTADOS_PERSONAGEM, 'o estado') : 'parado',
        };
        lerJanela(c, 'personagem', j);
        break;
      }
      case 'texto': {
        const [t, j] = argumentos(st, 1, 2, `${el}.texto("Seu celular *morre* cedo?")`);
        c.texto = lerTexto(t, 'o texto');
        lerJanela(c, 'texto', j);
        break;
      }
      case 'interface': {
        const [t, j] = argumentos(st, 1, 2, `${el}.interface("bateria 12%")`);
        c.interface = t.tipo === 'nulo' ? null : lerTexto(t, 'a interface') || null;
        lerJanela(c, 'interface', j);
        break;
      }
      case 'fundo': {
        const [f] = argumentos(st, 1, 1, `${el}.fundo("claro") · ${el}.fundo("escuro") · ${el}.fundo("#2F6BFF")`);
        const v = lerTexto(f, 'o fundo');
        if (v === 'claro' || v === 'escuro') c.fundo = v;
        else if (/^#[0-9a-fA-F]{6}$/.test(v)) c.fundo = v.toUpperCase();
        else falhar(f.pos, `fundo “${v}” não existe. Use "claro", "escuro" ou uma cor "#RRGGBB".`);
        break;
      }
      case 'movimento': {
        const [pr, opc] = argumentos(st, 1, 2, `${el}.movimento("quica", { x: 0, y: 0, escala: 1, rotacao: 0, opacidade: 1, saida: "nenhuma" })`);
        c.movimento.preset = lerOpcao(pr, PRESETS_MOVIMENTO, 'o preset');
        if (opc) {
          const o2 = lerObjeto(opc, ['x', 'y', 'escala', 'rotacao', 'opacidade', 'saida'], 'o movimento');
          for (const k of ['x', 'y', 'escala', 'rotacao', 'opacidade'] as const) if (o2.has(k)) c.movimento[k] = lerNumero(o2.get(k)!, k);
          if (o2.has('saida')) c.movimento.saida = lerOpcao(o2.get('saida')!, SAIDAS, 'a saída');
        }
        break;
      }
      case 'easing': {
        const args = argumentos(st, 4, 4, `${el}.easing(0.34, 1.56, 0.64, 1)`);
        const v = args.map((a, i) => lerNumero(a, `o ${i + 1}º valor do easing`)) as [number, number, number, number];
        if (v[0] < 0 || v[0] > 1) falhar(args[0].pos, 'no easing, x1 precisa ficar entre 0 e 1');
        if (v[2] < 0 || v[2] > 1) falhar(args[2].pos, 'no easing, x2 precisa ficar entre 0 e 1');
        c.movimento.easing = v;
        break;
      }
      case 'fisica': {
        const [opc] = argumentos(st, 1, 1, `${el}.fisica({ rigidez: 140, amortecimento: 11, squash: 0.15 })`);
        const o2 = lerObjeto(opc, ['rigidez', 'amortecimento', 'squash'], 'a física');
        if (o2.has('rigidez')) c.movimento.mola.rigidez = lerNumero(o2.get('rigidez')!, 'rigidez');
        if (o2.has('amortecimento')) c.movimento.mola.amortecimento = lerNumero(o2.get('amortecimento')!, 'amortecimento');
        if (o2.has('squash')) c.movimento.squash = lerNumero(o2.get('squash')!, 'squash');
        break;
      }
      case 'camera': {
        const [opc] = argumentos(st, 1, 1, `${el}.camera({ zoom: 1.1, pan: [0, -20] })`);
        const o2 = lerObjeto(opc, ['zoom', 'pan'], 'a câmera');
        if (o2.has('zoom')) c.camera.zoom = lerNumero(o2.get('zoom')!, 'zoom');
        if (o2.has('pan')) {
          const pan = o2.get('pan')!;
          if (pan.tipo !== 'lista' || pan.itens.length !== 2) falhar(pan.pos, 'pan deve ser [x, y]');
          c.camera.panX = lerNumero(pan.itens[0], 'pan x');
          c.camera.panY = lerNumero(pan.itens[1], 'pan y');
        }
        break;
      }
      case 'transicao': {
        const [tp, d, cor] = argumentos(st, 1, 3, `${el}.transicao("wipe", 0.4, "#2F6BFF")`);
        c.transicao = {
          tipo: lerOpcao(tp, TRANSICOES, 'a transição'),
          dura: d ? lerNumero(d, 'a duração da transição') : 0.3,
          cor: cor && cor.tipo !== 'nulo' ? lerHex(cor, 'a cor da transição') : null,
        };
        break;
      }
      case 'layout': {
        const [lay] = argumentos(st, 1, 1, `${el}.layout("texto-gigante")`);
        c.layout = lerOpcao(lay, LAYOUTS, 'o layout');
        break;
      }
      case 'luz': {
        const [opc] = argumentos(st, 1, 1, `${el}.luz({ glow: 0.3, sombra: 0.5, brilho: false })`);
        const o2 = lerObjeto(opc, ['glow', 'sombra', 'brilho'], 'a luz');
        if (o2.has('glow')) c.luz.glow = lerNumero(o2.get('glow')!, 'glow');
        if (o2.has('sombra')) c.luz.sombra = lerNumero(o2.get('sombra')!, 'sombra');
        if (o2.has('brilho')) c.luz.brilho = lerLogico(o2.get('brilho')!, 'brilho');
        break;
      }
      default:
        falhar(st.posNome, `${el}.${metodo}() não existe. Use: ${METODOS_CENA.map((m) => `${el}.${m}`).join(', ')}.${sugestao(metodo, METODOS_CENA)}`);
    }
  }
  return c;
}

/* ───────────────────────── API ───────────────────────── */

export type ResultadoLeitura =
  | { ok: true; projeto: Projeto; faixas: FaixaCena[] }
  | { ok: false; erro: ErroDsl; faixas: FaixaCena[] };

function faixasDe(chamadas: ChamadaNo[]): FaixaCena[] {
  return chamadas
    .filter((c) => c.nome === 'cena' && c.args[0]?.tipo === 'texto')
    .map((c) => ({ cenaId: (c.args[0] as { valor: string }).valor, linhaInicio: c.pos.linha, linhaFim: c.pos.linhaFim }));
}

/** Só as faixas de linhas de cada cena (para destacar no editor), sem validar o resto. */
export function faixasDoCodigo(codigo: string): FaixaCena[] | null {
  try {
    return faixasDe(new Parser(tokenizar(codigo)).programa());
  } catch {
    return null;
  }
}

const POS_INICIO: Pos = { linha: 1, coluna: 1, linhaFim: 1, colunaFim: 2 };

/**
 * Lê o código e devolve o projeto novo. Campos que o código não cobre (narração,
 * ativos enviados, logo, arquivo da trilha) são mantidos do projeto `base`.
 */
export function lerCodigo(codigo: string, base: Projeto): ResultadoLeitura {
  let chamadas: ChamadaNo[] = [];
  try {
    chamadas = new Parser(tokenizar(codigo)).programa();
    let projeto: Projeto = { ...base, cenas: [] };
    const posCena = new Map<string, Pos>();
    let posProjeto: Pos = POS_INICIO;

    for (const ch of chamadas) {
      if (ch.nome === 'projeto') {
        projeto = lerProjeto(ch, projeto);
        posProjeto = ch.posNome;
      } else if (ch.nome === 'cena') {
        const c = lerCena(ch);
        if (posCena.has(c.id)) falhar(ch.args[0].pos, `já existe uma cena com id "${c.id}"`);
        posCena.set(c.id, ch.posNome);
        projeto.cenas.push(c);
      } else {
        falhar(ch.posNome, `não conheço “${ch.nome}()”. No nível de cima use projeto(…) ou cena(…).${sugestao(ch.nome, ['projeto', 'cena'])}`);
      }
    }

    projeto.cenas.sort((a, b) => a.em - b.em);
    const r = ProjetoSchema.safeParse(projeto);
    if (!r.success) {
      const issue = r.error.issues[0];
      const caminho = issue.path;
      let pos = posProjeto;
      if (caminho[0] === 'cenas' && typeof caminho[1] === 'number') {
        const id = projeto.cenas[caminho[1]]?.id;
        pos = (id && posCena.get(id)) || pos;
      }
      falhar(pos, `${caminho.join('.')}: ${traduzir(issue)}`);
    }
    return { ok: true, projeto: reorganizarSons(r.data), faixas: faixasDe(chamadas) };
  } catch (e) {
    if (e instanceof FalhaDsl) return { ok: false, erro: e.erro, faixas: faixasDe(chamadas) };
    throw e;
  }
}

function traduzir(issue: { code: string; message: string; minimum?: unknown; maximum?: unknown }) {
  if (issue.code === 'too_small') return `precisa ser no mínimo ${String(issue.minimum)}`;
  if (issue.code === 'too_big') return `precisa ser no máximo ${String(issue.maximum)}`;
  if (issue.code === 'invalid_type') return 'tipo de valor inválido';
  return issue.message;
}
