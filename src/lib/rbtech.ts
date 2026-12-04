/**
 * Modelo pronto "RBTech": anúncio 9:16 de um aparelho (iPhone ou Android) da loja.
 * Os personagens são as fotos do aparelho enviadas; os cartões são os da loja (condição,
 * saúde da bateria, armazenamento, preço à vista/parcelado, garantia, troca) e o fim é
 * sempre a chamada "Chama no WhatsApp: 48 99675-3360" com o botão e o logo.
 *
 * Dois caminhos: `projetoRBTech` monta o vídeo na hora (sem IA), e `briefRBTech` vira o
 * briefing para os 12 agentes montarem ao vivo.
 */
import { z } from 'zod';
import type { Brief } from './agentes-partes';
import { MOVIMENTO_PADRAO, novaCena } from './exemplo';
import { r2 } from './operacoes';
import type { Cena, Fundo, Palavra, Projeto } from './schema';
import { estimarPalavras } from './voz';

export const WHATSAPP_RBTECH = '48 99675-3360';
export const CTA_RBTECH = `Chama no WhatsApp: ${WHATSAPP_RBTECH}`;

export const OfertaSchema = z.object({
  modelo: z.string().trim().min(2).max(60),
  armazenamento: z.string().trim().max(20).default(''),
  condicao: z.enum(['novo', 'seminovo']).default('seminovo'),
  /** saúde da bateria em % (seminovos) */
  bateria: z.number().int().min(1).max(100).nullable().default(null),
  precoVista: z.string().trim().max(30).default(''),
  precoParcelado: z.string().trim().max(40).default(''),
  garantia: z.string().trim().max(40).default('3 meses'),
  aceitaTroca: z.boolean().default(true),
  whatsapp: z.string().trim().max(30).default(WHATSAPP_RBTECH),
});
export type Oferta = z.infer<typeof OfertaSchema>;

/** "3499" → "R$ 3.499"; mantém o que já vier formatado. */
export function reais(v: string) {
  const s = v.trim();
  if (!s) return '';
  if (/r\$/i.test(s)) return s.replace(/r\$\s*/i, 'R$ ');
  const n = Number(s.replace(/\./g, '').replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0) return s;
  return `R$ ${n.toLocaleString('pt-BR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/** "12x 320" / "12x de R$ 320" → "12x de R$ 320" */
export function parcelado(v: string) {
  const m = v.trim().match(/^(\d{1,2})\s*x\s*(?:de\s*)?(.+)$/i);
  return m ? `${m[1]}x de ${reais(m[2])}` : v.trim();
}

const condicaoTexto = (o: Oferta) => (o.condicao === 'novo' ? 'novo' : 'seminovo');

interface Bloco {
  fala: string;
  nome: string;
  texto: string;
  interface: string | null;
  fundo: 'claro' | 'escuro' | 'destaque';
  /** palavra da fala onde cai o efeito de impacto */
  impacto?: RegExp;
  somImpacto?: string;
  personagem?: string;
}

/** Roteiro em blocos: cada bloco é uma frase da narração e uma cena. */
export function blocosRBTech(o: Oferta): Bloco[] {
  const cond = condicaoTexto(o);
  const arm = o.armazenamento.trim();
  const vista = reais(o.precoVista);
  const parc = parcelado(o.precoParcelado);
  const zap = o.whatsapp.trim() || WHATSAPP_RBTECH;
  const b: Bloco[] = [
    {
      nome: 'Gancho',
      fala: `${o.modelo}${arm ? ` de ${arm}` : ''} ${cond} na RBTech!`,
      texto: `${o.modelo} *${cond}*`,
      interface: arm ? `armazenamento ${arm}` : `condição ${cond[0].toUpperCase() + cond.slice(1)}`,
      fundo: 'escuro',
      impacto: /RBTech/i,
      somImpacto: 'impacto-2',
    },
  ];
  if (o.bateria) {
    b.push({
      nome: 'Bateria',
      fala: `Bateria com ${o.bateria}% de saúde, pronto pra usar.`,
      texto: `Bateria *${o.bateria}%*`,
      interface: `saúde ${o.bateria}%`,
      fundo: 'claro',
      impacto: /%/,
      somImpacto: 'ding-1',
    });
  } else if (o.condicao === 'novo') {
    b.push({ nome: 'Lacrado', fala: 'Novinho, lacrado na caixa.', texto: '*Lacrado* na caixa', interface: 'condição Novo', fundo: 'claro', impacto: /lacrado/i, somImpacto: 'brilho-1' });
  }
  if (vista || parc) {
    b.push({
      nome: 'Preço',
      fala: vista && parc ? `À vista por ${vista}, ou ${parc}.` : vista ? `Só ${vista} à vista.` : `Em ${parc}.`,
      texto: vista ? `*${vista}* à vista` : `*${parc}*`,
      interface: `preço ${vista || parc}${vista && parc ? ` ou ${parc.replace(' de ', ' ')}` : ''}`,
      fundo: 'destaque',
      impacto: /R\$/,
      somImpacto: 'caixa-1',
    });
  }
  if (o.garantia.trim() || o.aceitaTroca) {
    const g = o.garantia.trim();
    b.push({
      nome: o.aceitaTroca ? 'Troca' : 'Garantia',
      fala: [g ? `Garantia de ${g}` : '', o.aceitaTroca ? 'e aceitamos seu usado na troca.' : ''].filter(Boolean).join(' ').replace(/^e /, 'Aceitamos ') + (o.aceitaTroca ? '' : '.'),
      texto: g ? `Garantia de *${g}*` : 'Aceitamos seu *usado*',
      interface: o.aceitaTroca ? 'troca aceitamos seu usado na troca' : `garantia ${g}`,
      fundo: 'claro',
      impacto: /troca|garantia/i,
      somImpacto: 'ding-1',
    });
  }
  b.push({
    nome: 'Chamada',
    fala: `Chama no WhatsApp: ${zap}.`,
    texto: 'Chama no *WhatsApp*',
    interface: `whats ${zap} Chama no WhatsApp`,
    fundo: 'escuro',
    impacto: /WhatsApp/i,
    somImpacto: 'notificacao-1',
  });
  return b;
}

export const narracaoRBTech = (o: Oferta) => blocosRBTech(o).map((b) => b.fala).join(' ');

/** Briefing para os agentes (a narração já vai pronta, no tom da loja). */
export function briefRBTech(o: Oferta, narracaoPronta = true): Brief {
  const fatos = [
    `${o.modelo}${o.armazenamento ? ` ${o.armazenamento}` : ''}, ${condicaoTexto(o)}`,
    o.bateria ? `saúde da bateria ${o.bateria}%` : '',
    o.precoVista ? `à vista ${reais(o.precoVista)}` : '',
    o.precoParcelado ? `parcelado ${parcelado(o.precoParcelado)}` : '',
    o.garantia ? `garantia de ${o.garantia}` : '',
    o.aceitaTroca ? 'aceitamos seu usado na troca' : '',
  ].filter(Boolean);
  return {
    assunto: `Anúncio da RBTech, loja de celulares (iPhones e Androids) em Florianópolis: ${fatos.join('; ')}. Os personagens são as fotos do aparelho enviadas (animadas como produto: girando, flutuando, entrando quicando, zoom no detalhe da câmera). Cartões da loja: condição, saúde da bateria, armazenamento, preço à vista e parcelado, garantia, troca. Termine com "${CTA_RBTECH}" com o botão e o logo.`,
    narracao: narracaoPronta ? narracaoRBTech(o) : '',
    publico: 'quem quer comprar celular em Florianópolis',
    tom: 'urgente',
    duracao: 15,
    formato: '9:16',
    voz: true,
    nome: '',
    instrucoes: [],
    cenas: [],
    look: '',
    angulo: '',
    criarPersonagens: false,
    manterCores: true,
  };
}

const PRESETS_PRODUTO: Cena['movimento']['preset'][] = ['rola', 'quica', 'pop', 'balanca', 'desliza'];
const EMOJIS_SEM_FOTO: Record<string, string> = {
  Gancho: 'smartphone',
  Bateria: 'bateria',
  Lacrado: 'presente',
  'Preço': 'saco-de-dinheiro',
  Troca: 'aperto-de-maos',
  Garantia: 'medalha-ouro',
  Chamada: 'me-liga',
};

/**
 * Vídeo pronto, sem IA: uma cena por frase, tempo estimado pela fala (o ElevenLabs troca pelo real depois),
 * fotos do aparelho como personagem, cartões e efeitos da loja.
 */
export function projetoRBTech(o: Oferta, base: Projeto, fotos: string[] = [], palavrasProntas?: Palavra[]): Projeto {
  const blocos = blocosRBTech(o);
  const texto = blocos.map((b) => b.fala).join(' ');
  const total = texto.split(/\s+/).length;
  const palavras = palavrasProntas?.length ? palavrasProntas : estimarPalavras(texto, Math.max(6, total / 2.5 + 0.6));
  const fimVoz = palavras[palavras.length - 1]?.fim ?? 10;

  // índice da 1ª palavra de cada bloco
  const inicios: number[] = [];
  let i = 0;
  for (const b of blocos) {
    inicios.push(i);
    i += b.fala.split(/\s+/).filter(Boolean).length;
  }
  const emDe = (k: number) => (k === 0 ? 0 : r2(Math.max(0, (palavras[inicios[k]]?.inicio ?? 0) - 0.12)));

  const destaque = base.paleta.destaque;
  const cenas: Cena[] = blocos.map((b, k) => {
    const em = emDe(k);
    const ate = k === blocos.length - 1 ? r2(fimVoz + 1.1) : emDe(k + 1);
    const fundo: Fundo = b.fundo === 'destaque' ? destaque : b.fundo;
    const pal = palavras.slice(inicios[k], k === blocos.length - 1 ? undefined : inicios[k + 1]);
    const alvo = b.impacto ? pal.find((w) => b.impacto!.test(w.palavra)) : undefined;
    const ultima = k === blocos.length - 1;
    const personagem = fotos.length ? fotos[k % fotos.length] : EMOJIS_SEM_FOTO[b.nome] ?? 'smartphone';
    return novaCena({
      id: `s${k + 1}`,
      nome: b.nome,
      em,
      dura: r2(ate - em),
      personagem: { id: personagem, estado: ultima ? 'comemorar' : k % 2 ? 'balancar' : 'quicar' },
      texto: b.texto,
      animTexto: { estilo: b.nome === 'Preço' ? 'gigante' : 'palavra', y: 40, opacidade: 0 },
      interface: b.interface,
      fundo,
      movimento: { ...MOVIMENTO_PADRAO, mola: { ...MOVIMENTO_PADRAO.mola }, preset: PRESETS_PRODUTO[k % PRESETS_PRODUTO.length] },
      // zoom no detalhe na cena da bateria/condição; leve no resto
      camera: { zoom: k === 1 ? 1.16 : 1.06, panX: 0, panY: k === 1 ? -30 : 0 },
      transicao: k === 0 ? { tipo: 'corte', dura: 0, cor: null } : { tipo: (['blur', 'wipe', 'zoom'] as const)[k % 3], dura: 0.35, cor: k % 3 === 1 ? destaque : null },
      luz: { glow: b.fundo === 'escuro' ? 0.55 : 0.3, sombra: 0.5, brilho: k === 0 || ultima },
      sons: [
        { nome: k === 0 ? 'pop-bolha-2' : 'whoosh-1', tempo: em, volumeDb: 0 },
        ...(alvo && b.somImpacto ? [{ nome: b.somImpacto, tempo: r2(alvo.inicio), volumeDb: 0 }] : []),
        ...(ultima ? [{ nome: 'sucesso-1', tempo: r2(Math.max(em + 0.3, fimVoz - 0.2)), volumeDb: -2 }] : []),
      ],
    });
  });

  return {
    ...base,
    nome: `rbtech-${o.modelo}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40),
    formato: '9:16',
    logoModo: base.logo ? 'fim' : base.logoModo,
    narracao: { texto, arquivo: null, voz: null, palavras },
    cenas,
  };
}
