/**
 * Modo demonstração: quando não há ANTHROPIC_API_KEY, cada agente responde com regras
 * simples em vez do Claude. Mesmo formato de saída (SAIDAS), mesma montagem ao vivo —
 * o app avisa claramente que está neste modo.
 */
import {
  type Alteracao,
  type Brief,
  PERSONAGENS_BASE,
  personagensDisponiveis,
  type Saida,
} from './agentes-partes';
import { ANGULOS } from './direcao';
import { emojiMaisProximo } from './emojis';
import { slug } from './slug';
import { type Palavra, type Projeto, palavrasDoTexto } from './schema';

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const frases = (t: string) => t.split(/(?<=[.!?…])\s+/).map((x) => x.trim()).filter(Boolean);
const limpa = (w: string) => w.replace(/[^\p{L}\p{N}%$,\-]/gu, '').replace(/^-+|[-,]+$/g, '');

const GANCHO: Record<Brief['tom'], string> = {
  divertido: 'Olha só que novidade!',
  urgente: 'Corre, que é por tempo limitado!',
  premium: 'Qualidade que você sente na mão.',
  didatico: 'Você sabia disso?',
};

export function demoRoteiro(b: Brief): Saida<'roteiro'> {
  const nome = slug(b.assunto.split(/\s+/).slice(0, 4).join(' ')) || 'comercial';
  if (b.narracao) return { nome, narracao: b.narracao };
  const base = frases(b.assunto).slice(0, 3).join(' ');
  const corpo = /[.!?…]$/.test(base) ? base : `${base}.`;
  const cta = /whats/i.test(b.assunto) ? '' : ' Chama no WhatsApp e garante o seu.';
  // o ângulo sorteado muda o gancho (POV, pergunta, contagem…)
  const angulo = ANGULOS.find((a) => a.id === b.direcao?.angulo.split(':')[0]);
  const tema = b.assunto.split(/[,.:;!?]/)[0].split(/\s+/).slice(0, 5).join(' ');
  const gancho = angulo ? angulo.gancho(tema) : GANCHO[b.tom];
  return { nome, narracao: `${gancho} ${corpo}${cta}`.replace(/\s+/g, ' ').trim() };
}

const NOMES_CENA = ['Gancho', 'Problema', 'Virada', 'Prova', 'Oferta', 'Chamada'];

export function demoCenas(palavras: Palavra[], b: Brief): Saida<'cenas'> {
  if (!palavras.length) return { cenas: [{ nome: 'Gancho', ultimaPalavra: 0 }, { nome: 'Virada', ultimaPalavra: 1 }, { nome: 'Chamada', ultimaPalavra: 2 }] };
  // cortes nos fins de frase; frases longas se dividem na vírgula
  const cortes: number[] = [];
  palavras.forEach((w, i) => {
    const desde = cortes.length ? cortes[cortes.length - 1] + 1 : 0;
    const tam = i - desde + 1;
    if (/[.!?…]$/.test(w.palavra) || (/[,;:]$/.test(w.palavra) && tam >= 5) || tam >= 9) cortes.push(i);
  });
  if (cortes[cortes.length - 1] !== palavras.length - 1) cortes.push(palavras.length - 1);
  // com dicas por cena no briefing, o número de cenas é o das dicas
  const max = b.cenas.length || Math.max(3, Math.min(6, Math.round(b.duracao / 3)));
  while (cortes.length > max) {
    // junta o par de cenas mais curto
    let menor = 0;
    let tam = Infinity;
    for (let i = 0; i < cortes.length - 1; i++) {
      const t = cortes[i + 1] - (i ? cortes[i - 1] : -1);
      if (t < tam) [tam, menor] = [t, i];
    }
    cortes.splice(menor, 1);
  }
  return {
    cenas: cortes.map((u, i) => ({ nome: i === cortes.length - 1 ? 'Chamada' : NOMES_CENA[i] ?? `Cena ${i + 1}`, ultimaPalavra: u })),
  };
}

function falaDaCena(p: Projeto, id: string): string[] {
  const c = p.cenas.find((x) => x.id === id)!;
  return p.narracao.palavras.filter((w) => w.inicio >= c.em - 0.01 && w.inicio < c.em + c.dura).map((w) => w.palavra);
}

const PARADAS = new Set(['a', 'o', 'as', 'os', 'de', 'do', 'da', 'dos', 'das', 'e', 'em', 'no', 'na', 'um', 'uma', 'que', 'pra', 'para', 'com', 'se', 'seu', 'sua', 'por', 'é', 'eu', 'você', 'te', 'lá', 'só']);

function textoDaCena(fala: string[]): string {
  const ws = fala.map(limpa).filter(Boolean);
  if (!ws.length) return '';
  const curtas = ws.length <= 6 ? ws : ws.filter((w) => !PARADAS.has(sem(w))).slice(0, 5);
  const alvo = [...curtas].sort((a, b) => b.length - a.length)[0];
  const marcado = curtas.map((w) => (w === alvo ? `*${w}*` : w)).join(' ');
  return marcado.charAt(0).toUpperCase() + marcado.slice(1);
}

export function demoTexto(p: Projeto): Saida<'texto'> {
  return { cenas: p.cenas.map((c) => ({ id: c.id, texto: textoDaCena(falaDaCena(p, c.id)) || c.nome })) };
}

function personagemPorPalavras(fala: string, enviados: string[], i: number, n: number, usados: string[]): string {
  const f = sem(fala);
  if (enviados.length && (i === 0 || i === n - 1)) return enviados[0];
  if (/bateria|carga|morre|descarreg/.test(f)) return i === 0 ? 'pilha-vazia' : 'pilha-cheia';
  if (/r\$|preco|parcel|pix|desconto|barato|econom/.test(f)) return 'moeda';
  if (/minuto|hora|rapid|tempo|hoje/.test(f)) return 'relogio';
  // a biblioteca de emojis cobre o resto (sem repetir o que já entrou)
  const e = emojiMaisProximo(fala, usados);
  if (e) return e.id;
  if (/compr|loja|oferta|promo/.test(f)) return 'sacola';
  if (/garantia|qualidade|melhor|premium/.test(f)) return 'estrela';
  return enviados[i % Math.max(1, enviados.length)] ?? 'celular';
}

export function demoPersonagem(p: Projeto, b?: Brief): Saida<'personagem'> {
  const enviados = p.ativos.personagens.map((a) => a.id);
  const n = p.cenas.length;
  const usados: string[] = [];
  // os preferidos do briefing (na ordem das cenas) valem se existirem
  const existe = new Set(personagensDisponiveis(p));
  const preferidos = (b?.cenas ?? []).map((d) => (d.personagem && existe.has(d.personagem) ? d.personagem : undefined));
  return {
    novos: [],
    cenas: p.cenas.map((c, i) => {
      const fala = falaDaCena(p, c.id).join(' ');
      const id = preferidos[i] ?? personagemPorPalavras(fala, enviados, i, n, usados);
      usados.push(id);
      const problema = i === 0 && /quebr|nao (dura|carrega|liga)|fraca|morre|travad|problema/.test(sem(fala));
      const estado = i === n - 1 ? 'comemorar' : id === 'pilha-vazia' || problema ? 'tremer' : i % 2 ? 'balancar' : 'quicar';
      return { id: c.id, personagem: id, estado };
    }),
  };
}

export function demoInterface(p: Projeto): Saida<'interface'> {
  const n = p.cenas.length;
  return {
    cenas: p.cenas.map((c, i) => {
      const f = falaDaCena(p, c.id).join(' ');
      const s = sem(f);
      let ui: string | null = null;
      const preco = f.match(/R\$\s?[\d.,]+/);
      const pct = f.match(/(\d{1,3})\s?%/);
      if (preco) ui = `preço ${preco[0]}`;
      else if (pct) ui = `${/bateria|saude/.test(s) ? 'saúde' : 'progresso'} ${pct[1]}%`;
      else if (/garantia/.test(s)) ui = 'garantia 3 meses';
      else if (/usado|aceit\w* (seu )?\w* ?na troca|troca (o|no|do) seu/.test(s)) ui = 'troca aceitamos seu usado';
      else if (/bateria|carga|morre/.test(s)) ui = i === 0 ? 'bateria 12%' : 'contador 12→100 %';
      else if (/minuto|hora/.test(s)) ui = 'relógio 07:40';
      else if (i === n - 1) ui = /whats/.test(s) ? 'botão Chama no WhatsApp' : 'botão Saiba mais';
      else if (i === 0) ui = 'notificação Agora: você precisa ver isso';
      return { id: c.id, interface: ui };
    }),
  };
}

const PRESETS = ['quica', 'pop', 'desliza', 'balanca', 'rola'] as const;

export function demoAnim(p: Projeto, b: Brief): Saida<'anim'> {
  const n = p.cenas.length;
  const d = b.direcao;
  return {
    cenas: p.cenas.map((c, i) => ({
      id: c.id,
      preset: d ? d.movimentosDoLook[i % d.movimentosDoLook.length] : b.tom === 'premium' ? (i % 2 ? 'desliza' : 'pop') : PRESETS[i % PRESETS.length],
      saida: i === n - 1 ? 'nenhuma' : b.tom === 'urgente' ? 'encolhe' : 'some',
      estiloTexto: d
        ? i === 0 && d.estilosDeTextoDoLook.includes('gigante')
          ? 'gigante'
          : d.estilosDeTextoDoLook[i % d.estilosDeTextoDoLook.length]
        : i === 0 ? 'gigante' : i === n - 1 ? 'linha' : b.tom === 'didatico' ? 'maquina' : 'palavra',
    })),
  };
}

const MOLAS: Record<Brief['tom'], [number, number, number]> = {
  divertido: [120, 9, 0.25],
  urgente: [260, 14, 0.18],
  premium: [200, 22, 0.05],
  didatico: [150, 16, 0.1],
};

export function demoFisica(p: Projeto, b: Brief): Saida<'fisica'> {
  const [rigidez, amortecimento, squash] = MOLAS[b.tom];
  return { cenas: p.cenas.map((c, i) => ({ id: c.id, rigidez: rigidez + (i % 2) * 20, amortecimento, squash })) };
}

export function demoSom(p: Projeto, b: Brief): Saida<'som'> {
  const n = p.cenas.length;
  const pal = p.narracao.palavras;
  return {
    cenas: p.cenas.map((c, i) => {
      const sons: { nome: string; tempo: number; volumeDb: number }[] = [];
      sons.push({ nome: i === 0 ? 'pop-bolha-2' : i % 2 ? 'whoosh-1' : 'swish-1', tempo: c.em, volumeDb: 0 });
      const palavrasDestaque = palavrasDoTexto(c.texto).filter((w) => w.destaque).map((w) => sem(limpa(w.palavra)));
      const alvo = pal.find((w) => w.inicio >= c.em && w.inicio < c.em + c.dura && palavrasDestaque.includes(sem(limpa(w.palavra))));
      if (alvo) {
        const f = sem(alvo.palavra);
        const nome = /r\$|\d/.test(f) ? 'caixa-1' : i === 0 ? 'impacto-2' : 'ding-1';
        sons.push({ nome, tempo: alvo.inicio, volumeDb: 0 });
      }
      if (i === n - 1) sons.push({ nome: 'sucesso-1', tempo: Math.max(c.em, c.em + c.dura - 1.1), volumeDb: 0 });
      else if (c.luz.brilho) sons.push({ nome: 'brilho-1', tempo: c.em + c.dura * 0.6, volumeDb: -3 });
      return { id: c.id, sons };
    }),
    trilhaVolumeDb: b.tom === 'premium' ? -16 : -13,
    ducking: true,
  };
}

export function demoLuz(p: Projeto, b: Brief): Saida<'luz'> {
  const n = p.cenas.length;
  return {
    cenas: p.cenas.map((c, i) => ({
      id: c.id,
      glow: b.tom === 'premium' ? 0.6 : i === n - 1 ? 0.7 : 0.35,
      sombra: 0.5,
      brilho: b.tom === 'premium' || i === n - 1 || i === Math.floor(n / 2),
    })),
  };
}

const TRANS = ['blur', 'wipe', 'zoom', 'desliza', 'flash'] as const;

export function demoCamera(p: Projeto, b: Brief): Saida<'camera'> {
  const d = b.direcao;
  return {
    cenas: p.cenas.map((c, i) => {
      const layout = d?.layoutsSugeridos[i % d.layoutsSugeridos.length] ?? 'padrao';
      return {
        id: c.id,
        layout,
        zoom: layout === 'personagem-gigante' ? 1.03 : [1.06, 1.1, 1.04, 1.08][i % 4],
        panX: 0,
        panY: layout === 'padrao' && i % 2 ? -20 : 0,
        transicao: i === 0 ? 'corte' : d ? d.transicoesDoLook[(i - 1) % d.transicoesDoLook.length] : b.tom === 'premium' ? 'blur' : TRANS[(i - 1) % TRANS.length],
        transicaoDura: b.tom === 'urgente' ? 0.25 : 0.4,
      };
    }),
  };
}

export function demoCor(p: Projeto, b?: Brief): Saida<'cor'> {
  const n = p.cenas.length;
  const f = b?.direcao?.fundosSugeridos;
  return {
    paleta: { destaque: p.paleta.destaque, claro: p.paleta.claro, escuro: p.paleta.escuro, texto: p.paleta.texto },
    cenas: p.cenas.map((c, i) => ({
      id: c.id,
      // com direção: ritmo de fundos do look (o último da lista fecha o vídeo)
      fundo: f?.length ? (i === n - 1 ? f[f.length - 1] : f[i % Math.max(1, f.length - 1)]) : i === n - 1 ? 'destaque' : i % 2 ? 'escuro' : 'claro',
    })),
  };
}

/* ───────────────────────── chat em modo demonstração ───────────────────────── */

const CORES: Record<string, string> = {
  azul: '#2F6BFF',
  vermelho: '#EF4444',
  verde: '#22C55E',
  roxo: '#7C3AED',
  rosa: '#EC4899',
  laranja: '#F97316',
  amarelo: '#FACC15',
  preto: '#0B0B0F',
  branco: '#FFFFFF',
};

/** Entende só pedidos simples; o Claude entende qualquer coisa. */
export function demoAjuste(pedido: string, p: Projeto): Saida<'ajuste'> {
  const s = sem(pedido);
  const ord = [...p.cenas].sort((a, b) => a.em - b.em);
  const m = s.match(/cena\s*(\d+)/);
  const cena = m ? ord[Number(m[1]) - 1] : undefined;
  const cenaId = cena?.id ?? null;
  const alts: Alteracao[] = [];
  const todas = cena ? [cena] : ord;

  if (/mais rapid|acelera|encurta|mais curt/.test(s)) {
    for (const c of todas) alts.push({ agente: 'cenas', cenaId: c.id, campo: 'dura', valor: String(Math.round(c.dura * 0.8 * 100) / 100) });
    alts.push({ agente: 'fisica', cenaId, campo: 'rigidez', valor: '240' });
  }
  if (/mais lent|devagar|alonga|mais long/.test(s)) {
    for (const c of todas) alts.push({ agente: 'cenas', cenaId: c.id, campo: 'dura', valor: String(Math.round(c.dura * 1.25 * 100) / 100) });
    alts.push({ agente: 'fisica', cenaId, campo: 'rigidez', valor: '110' });
  }
  if (/zoom/.test(s)) alts.push({ agente: 'camera', cenaId, campo: 'zoom', valor: /menos|tira|sem/.test(s) ? '1' : String((cena?.camera.zoom ?? 1.06) + 0.12) });
  const cor = Object.keys(CORES).find((k) => s.includes(k));
  const hex = pedido.match(/#[0-9a-fA-F]{6}/)?.[0];
  if (/fundo/.test(s)) {
    const valor = /escur/.test(s) ? 'escuro' : /clar/.test(s) ? 'claro' : hex ?? (cor ? CORES[cor] : 'destaque');
    alts.push({ agente: 'cor', cenaId, campo: 'fundo', valor });
  } else if ((cor || hex) && /cor|destaque|paleta/.test(s)) {
    alts.push({ agente: 'cor', cenaId: null, campo: 'destaque', valor: hex ?? CORES[cor!] });
  }
  if (/trilha|musica/.test(s)) {
    if (/mais alt|aumenta/.test(s)) alts.push({ agente: 'som', cenaId: null, campo: 'trilhaVolumeDb', valor: String(Math.min(0, p.trilha.volumeDb + 4)) });
    if (/mais baix|abaixa|diminui/.test(s)) alts.push({ agente: 'som', cenaId: null, campo: 'trilhaVolumeDb', valor: String(p.trilha.volumeDb - 4) });
  }
  if (/brilho|brilhar|glow/.test(s)) alts.push({ agente: 'luz', cenaId, campo: /tira|sem/.test(s) ? 'brilho' : 'glow', valor: /tira|sem/.test(s) ? 'false' : '0.8' });
  const texto = pedido.match(/texto\s*[:=]?\s*["“](.+?)["”]/i)?.[1];
  if (texto && cenaId) alts.push({ agente: 'texto', cenaId, campo: 'texto', valor: texto });
  if (/personagem|emoji|troca|coloca|usa|bota/.test(s)) {
    const pers = PERSONAGENS_BASE.find((x) => s.includes(x.id.replace('-', ' ')) || s.includes(x.id));
    const alvo = s.replace(/.*?(personagem|emoji|troca|coloca|usa|bota)\w*\s*/, '');
    const id = pers?.id ?? emojiMaisProximo(alvo)?.id;
    if (id) alts.push({ agente: 'personagem', cenaId, campo: 'personagem', valor: id });
  }
  for (const t of ['blur', 'wipe', 'flash', 'desliza'] as const) if (s.includes(t) && /transic/.test(s)) alts.push({ agente: 'camera', cenaId, campo: 'transicao', valor: t });
  const lay = /texto gigante/.test(s) ? 'texto-gigante' : /personagem gigante|personagem grande/.test(s) ? 'personagem-gigante' : /invert/.test(s) ? 'invertido' : /lado a lado|de lado/.test(s) ? 'lado' : null;
  if (lay) alts.push({ agente: 'camera', cenaId, campo: 'layout', valor: lay });

  return {
    resposta: alts.length
      ? `Modo demonstração: apliquei ${alts.length} ajuste${alts.length > 1 ? 's' : ''}${cena ? ` na cena ${m![1]}` : ''}. Com a chave do Claude eu entendo qualquer pedido.`
      : 'Modo demonstração (sem ANTHROPIC_API_KEY): entendo pedidos simples como “cena 2 mais rápida”, “fundo escuro na cena 1”, “mais zoom”, “trilha mais baixa”, “transição blur na cena 3” ou texto: "Nova frase" na cena 2.',
    alteracoes: alts,
  };
}

export function demoRevisao(problemas: string[]): Saida<'revisao'> {
  return { ok: problemas.length === 0, observacoes: problemas };
}
