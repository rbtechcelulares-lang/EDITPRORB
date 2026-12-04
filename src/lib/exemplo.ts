import { type Cena, estiloPadrao, JANELAS_PADRAO, type Movimento, type Palavra, type Projeto } from './schema';

export const MOVIMENTO_PADRAO: Movimento = {
  preset: 'pop',
  saida: 'nenhuma',
  x: 0,
  y: 0,
  escala: 1,
  rotacao: 0,
  opacidade: 1,
  easing: [0.34, 1.56, 0.64, 1],
  mola: { rigidez: 140, amortecimento: 11 },
  squash: 0.15,
};

/** Valores padrão de uma cena; os agentes e o editor partem daqui. */
export function novaCena(parcial: Partial<Cena> & Pick<Cena, 'id' | 'em' | 'dura'>): Cena {
  return {
    nome: parcial.id,
    personagem: null,
    texto: '',
    animTexto: { estilo: 'palavra', y: 40, opacidade: 0 },
    interface: null,
    fundo: 'claro',
    layout: 'padrao',
    movimento: { ...MOVIMENTO_PADRAO, mola: { ...MOVIMENTO_PADRAO.mola } },
    camera: { zoom: 1.05, panX: 0, panY: 0 },
    transicao: { tipo: 'corte', dura: 0, cor: null },
    luz: { glow: 0.3, sombra: 0.5, brilho: false },
    sons: [],
    janelas: {
      personagem: { ...JANELAS_PADRAO.personagem },
      texto: { ...JANELAS_PADRAO.texto },
      interface: { ...JANELAS_PADRAO.interface },
    },
    ...parcial,
  };
}

/** Palavras com início/fim, no formato que o ElevenLabs "with-timestamps" devolve. */
function falas(lista: [string, number, number][]): Palavra[] {
  return lista.map(([palavra, inicio, fim]) => ({ palavra, inicio, fim }));
}

const PALAVRAS = falas([
  // cena 1
  ['Seu', 0.3, 0.48], ['celular', 0.5, 0.98], ['morre', 1.02, 1.4], ['antes', 1.48, 1.78], ['do', 1.8, 1.9], ['almoço?', 1.92, 2.6],
  // cena 2
  ['Na', 3.62, 3.72], ['RBTech,', 3.75, 4.25], ['a', 4.32, 4.38], ['troca', 4.4, 4.7], ['de', 4.72, 4.8], ['bateria', 4.83, 5.3],
  ['sai', 5.38, 5.58], ['em', 5.6, 5.7], ['trinta', 5.74, 6.1], ['minutos.', 6.12, 6.7],
  // cena 3
  ['Chama', 7.3, 7.62], ['no', 7.64, 7.74], ['WhatsApp', 7.78, 8.4], ['e', 8.46, 8.52], ['passa', 8.55, 8.88], ['lá', 8.92, 9.1],
  ['na', 9.14, 9.22], ['loja.', 9.26, 9.8],
]);

/** Projeto de exemplo: 3 cenas presas à voz, 16:9, 60 fps, 10,5 s. */
export function projetoExemplo(): Projeto {
  return {
    versao: 1,
    nome: 'bateria_nova',
    formato: '16:9',
    fps: 60,
    paleta: {
      destaque: '#2F6BFF',
      claro: '#F3F1FF',
      escuro: '#11101A',
      texto: '#16141F',
      extras: ['#FF4D8D', '#FFC83D', '#22D3EE', '#7CFF6B'],
    },
    fontes: { titulo: 'Inter', corpo: 'Inter', mono: 'JetBrains Mono' },
    logo: null,
    logoModo: 'canto',
    estilo: estiloPadrao(),
    trilha: { nome: 'lofi-tech.wav', arquivo: '/trilhas/lofi-tech.wav', volumeDb: -12, ducking: true },
    narracao: {
      texto: PALAVRAS.map((p) => p.palavra).join(' '),
      arquivo: null,
      voz: null,
      palavras: PALAVRAS,
    },
    ativos: { personagens: [], sons: [] },
    cenas: [
      novaCena({
        id: 's1',
        nome: 'Gancho',
        em: 0,
        dura: 3.45,
        personagem: { id: 'pilha-vazia', estado: 'tremer' },
        texto: 'Seu celular *morre* antes do almoço?',
        interface: 'bateria 12%',
        fundo: 'claro',
        movimento: { ...MOVIMENTO_PADRAO, preset: 'quica' },
        camera: { zoom: 1.06, panX: 0, panY: 0 },
        sons: [
          { nome: 'pop-bolha-2', tempo: 0, volumeDb: 0 },
          { nome: 'impacto-2', tempo: 1.02, volumeDb: 0 },
          { nome: 'glitch-1', tempo: 2.2, volumeDb: -4 },
        ],
      }),
      novaCena({
        id: 's2',
        nome: 'Virada',
        em: 3.45,
        dura: 3.65,
        personagem: { id: 'pilha-cheia', estado: 'quicar' },
        texto: 'Bateria nova em *30 minutos*',
        interface: 'contador 12→100 %',
        fundo: 'escuro',
        movimento: { ...MOVIMENTO_PADRAO, preset: 'pop' },
        camera: { zoom: 1.1, panX: 0, panY: -20 },
        transicao: { tipo: 'blur', dura: 0.35, cor: null },
        luz: { glow: 0.7, sombra: 0.4, brilho: true },
        sons: [
          { nome: 'whoosh-1', tempo: 3.45, volumeDb: 0 },
          { nome: 'ding-1', tempo: 5.74, volumeDb: 0 },
          { nome: 'brilho-1', tempo: 6.2, volumeDb: -3 },
        ],
      }),
      novaCena({
        id: 's3',
        nome: 'Chamada',
        em: 7.1,
        dura: 3.4,
        personagem: { id: 'celular', estado: 'comemorar' },
        texto: 'Chama no *WhatsApp*',
        interface: 'botão Saiba mais',
        fundo: '#2F6BFF',
        movimento: { ...MOVIMENTO_PADRAO, preset: 'desliza', easing: [0.16, 1, 0.3, 1] },
        camera: { zoom: 1.08, panX: 0, panY: 0 },
        transicao: { tipo: 'wipe', dura: 0.4, cor: '#2F6BFF' },
        sons: [
          { nome: 'swish-1', tempo: 7.1, volumeDb: 0 },
          { nome: 'notificacao-1', tempo: 7.78, volumeDb: 0 },
          { nome: 'sucesso-1', tempo: 9.3, volumeDb: 0 },
        ],
      }),
    ],
  };
}
