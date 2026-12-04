/**
 * Os cartões de interface são guardados como texto livre ("bateria 12%",
 * "contador 100→12", "relógio 07:40", "cartão R$37", "botão Saiba mais"…),
 * fácil de ler no código e de gerar pelos agentes. Aqui viram dados.
 */
export type InterfaceInfo =
  | { tipo: 'bateria'; valor: number }
  | { tipo: 'contador'; de: number; ate: number; sufixo: string }
  | { tipo: 'progresso'; valor: number }
  | { tipo: 'notificacao'; titulo: string; texto: string }
  | { tipo: 'relogio'; hora: string }
  | { tipo: 'valor'; valor: string; rotulo: string }
  | { tipo: 'preco'; avista: string; parcelado: string }
  | { tipo: 'chat'; texto: string }
  | { tipo: 'carimbo'; texto: string }
  | { tipo: 'botao'; texto: string }
  | { tipo: 'rotulo'; texto: string };

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function lerInterface(bruto: string | null): InterfaceInfo | null {
  if (!bruto || !bruto.trim()) return null;
  const s = bruto.trim();
  const n = sem(s);
  let m: RegExpMatchArray | null;

  if ((m = n.match(/^bateria\s+(\d{1,3})\s*%/))) return { tipo: 'bateria', valor: Math.min(100, +m[1]) };
  if ((m = s.match(/^contador\s+(-?[\d.,]+)\s*(?:→|->|a|ate|até)\s*(-?[\d.,]+)\s*(.*)$/i)))
    return { tipo: 'contador', de: num(m[1]), ate: num(m[2]), sufixo: m[3].trim() };
  if ((m = n.match(/^progresso\s+(\d{1,3})\s*%/))) return { tipo: 'progresso', valor: Math.min(100, +m[1]) };
  if (n.startsWith('notificacao')) {
    const resto = s.replace(/^\S+\s*/, '');
    const [titulo, texto] = resto.includes(':') ? resto.split(/:(.*)/s) : ['Agora', resto];
    return { tipo: 'notificacao', titulo: titulo.trim() || 'Agora', texto: (texto ?? '').trim() || 'Você tem uma nova mensagem' };
  }
  if ((m = n.match(/^relogio\s+(\d{1,2}:\d{2})/))) return { tipo: 'relogio', hora: m[1] };
  if ((m = s.match(/^(cart[aã]o|conta|valor)\s+(.+)$/i))) return { tipo: 'valor', valor: m[2].trim(), rotulo: m[1] };
  if ((m = s.match(/^pre[cç]o\s+(.+?)(?:\s+ou\s+(.+))?$/i))) return { tipo: 'preco', avista: m[1].trim(), parcelado: (m[2] ?? '').trim() };
  if ((m = s.match(/^chat\s+(.+)$/i))) return { tipo: 'chat', texto: m[1] };
  if ((m = s.match(/^carimbo\s+(.+)$/i))) return { tipo: 'carimbo', texto: m[1] };
  if ((m = s.match(/^bot[aã]o\s+(.+)$/i))) return { tipo: 'botao', texto: m[1] };
  return { tipo: 'rotulo', texto: s };
}

function num(s: string) {
  return Number(s.replace(/\./g, '').replace(',', '.')) || 0;
}

export const EXEMPLOS_INTERFACE = [
  'bateria 12%',
  'contador 100→12',
  'progresso 80%',
  'notificação RBTech: seu iPhone chegou',
  'relógio 07:40',
  'cartão R$37',
  'preço R$ 3.499 ou 12x R$ 320',
  'chat Tem iPhone 13?',
  'carimbo GARANTIA',
  'botão Saiba mais',
];
