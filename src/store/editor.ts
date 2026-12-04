'use client';

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { AGENTES, type AgenteId } from '@/lib/agentes';
import { projetoExemplo } from '@/lib/exemplo';
import { type Cena, type Movimento, type Projeto, ProjetoSchema } from '@/lib/schema';
import { indiceCenaNoQuadro } from '@/lib/tempo';

export type Modo = 'studio' | 'prisma';
export type CamadaId = 'fundo' | 'personagem' | 'texto' | 'interface' | 'som';
export type Status = 'salvo' | 'montando' | 'exportando';

/** Quem fez a última mudança — o painel de código usa isso para não se reescrever enquanto você digita. */
export type Origem = 'codigo' | 'painel' | 'timeline' | 'palco' | 'menu' | 'agente' | 'historico' | 'arquivo';

export type TrilhaClipe = 'cenas' | 'personagem' | 'texto' | 'interface';
export type Selecao =
  | { tipo: 'som'; cenaId: string; indice: number }
  | { tipo: 'clipe'; trilha: TrilhaClipe; cenaId: string }
  | null;

export interface EntradaLog {
  id: number;
  /** id com instância: "som-03", "cenas-01" */
  agente: string;
  acao: string;
  /** cena afetada */
  cenaId?: string;
  /** mensagem do chat (você / resposta dos agentes) ou aviso de erro */
  tipo?: 'voce' | 'resposta' | 'erro';
}

export interface OpcoesAlteracao {
  origem?: Origem;
  /**
   * Mudanças seguidas com a mesma chave viram UM passo de desfazer
   * (arrastar um slider, digitar no código). Chaves "gesto:…" juntam o arrasto inteiro.
   */
  chave?: string;
}

const LIMITE_HISTORICO = 150;
const JANELA_JUNTAR_MS = 1200;

interface EstadoEditor {
  projeto: Projeto;
  modo: Modo;
  /** quadro atual do player */
  frame: number;
  tocando: boolean;
  /** velocidade de reprodução (J/K/L): -4 … 4 */
  velocidade: number;
  cenaSelecionadaId: string;
  camadaSelecionada: CamadaId;
  selecao: Selecao;
  /** camadas escondidas no preview (não afeta a exportação) */
  ocultas: CamadaId[];
  /** camadas travadas: não dá para arrastar nem editar */
  travadas: CamadaId[];
  /** 1 = timeline inteira cabe na tela */
  zoomTimeline: number;
  /** som do preview desligado */
  mudo: boolean;
  /** mostra a área segura (Reels/Stories) por cima do palco */
  areaSegura: boolean;
  status: Status;
  log: EntradaLog[];
  progresso: Record<AgenteId, number>;
  salvoEm: number;

  origem: Origem;
  /** sobe a cada mudança do projeto */
  versao: number;
  passado: Projeto[];
  futuro: Projeto[];
  ultimaChave: string | null;
  ultimoTempo: number;

  setModo: (m: Modo) => void;
  setFrame: (f: number) => void;
  setTocando: (t: boolean) => void;
  setVelocidade: (v: number) => void;
  selecionarCena: (id: string) => void;
  selecionarCamada: (c: CamadaId) => void;
  selecionar: (s: Selecao) => void;
  setZoomTimeline: (z: number) => void;
  setMudo: (m: boolean) => void;
  setAreaSegura: (a: boolean) => void;
  alternarOculta: (c: CamadaId) => void;
  alternarTravada: (c: CamadaId) => void;

  /** Toda mudança no projeto passa por aqui (histórico + origem). */
  alterar: (fn: (p: Projeto) => Projeto, opcoes?: OpcoesAlteracao) => void;
  desfazer: () => void;
  refazer: () => void;

  atualizarProjeto: (fn: (p: Projeto) => Projeto, chave?: string) => void;
  atualizarCena: (id: string, patch: Partial<Cena>, opcoes?: OpcoesAlteracao) => void;
  atualizarMovimento: (id: string, patch: Partial<Movimento>, opcoes?: OpcoesAlteracao) => void;
  aplicarDoCodigo: (p: Projeto) => void;
  carregarProjeto: (p: Projeto) => void;
  restaurarExemplo: () => void;
}

/** Log da montagem que gerou o projeto de exemplo (a montagem ao vivo de verdade chega na etapa 5). */
function logDoExemplo(): EntradaLog[] {
  const e: Omit<EntradaLog, 'id'>[] = [
    { agente: 'voz-01', acao: 'alinhou 24 palavras · 9,80 s' },
    { agente: 'cenas-01', acao: 'dividiu a voz em 3 cenas' },
    { agente: 'texto-04', acao: 'destaque “morre”', cenaId: 's1' },
    { agente: 'personagem-02', acao: 'pilha-vazia · tremer', cenaId: 's1' },
    { agente: 'interface-01', acao: 'bateria 12%', cenaId: 's1' },
    { agente: 'anim-02', acao: 'entrada quica', cenaId: 's1' },
    { agente: 'som-03', acao: 'pop-bolha-2 @ 0.00', cenaId: 's1' },
    { agente: 'som-03', acao: 'impacto-2 @ 1.02', cenaId: 's1' },
    { agente: 'fisica-01', acao: 'mola 140/11 · squash 0.15', cenaId: 's2' },
    { agente: 'luz-01', acao: 'glow 0.7 + brilho', cenaId: 's2' },
    { agente: 'texto-04', acao: 'destaque “30 minutos”', cenaId: 's2' },
    { agente: 'camera-02', acao: 'wipe #2F6BFF · 0,4 s', cenaId: 's3' },
    { agente: 'cor-01', acao: 'fundo sólido #2F6BFF', cenaId: 's3' },
    { agente: 'som-03', acao: 'sucesso-1 @ 9.30', cenaId: 's3' },
    { agente: 'revisao-01', acao: 'revisão ok' },
  ];
  return e.map((x, i) => ({ ...x, id: i + 1 }));
}

const progressoCheio = () => Object.fromEntries(AGENTES.map((a) => [a.id, 100])) as Record<AgenteId, number>;

/** Depois de desfazer/carregar, a seleção pode apontar para algo que não existe mais. */
function saneada(projeto: Projeto, cenaId: string, selecao: Selecao) {
  const existe = projeto.cenas.some((c) => c.id === cenaId);
  let sel = selecao;
  if (sel) {
    const c = projeto.cenas.find((x) => x.id === sel!.cenaId);
    if (!c || (sel.tipo === 'som' && !c.sons[sel.indice])) sel = null;
  }
  return { cenaSelecionadaId: existe ? cenaId : projeto.cenas[0]?.id ?? '', selecao: sel };
}

export const useEditor = create<EstadoEditor>()(
  persist(
    (set, get) => ({
      projeto: projetoExemplo(),
      modo: 'studio',
      frame: 0,
      tocando: false,
      velocidade: 1,
      cenaSelecionadaId: 's1',
      camadaSelecionada: 'personagem',
      selecao: null,
      ocultas: [],
      travadas: [],
      zoomTimeline: 1,
      mudo: false,
      areaSegura: false,
      status: 'salvo',
      log: logDoExemplo(),
      progresso: progressoCheio(),
      salvoEm: Date.now(),
      origem: 'arquivo',
      versao: 0,
      passado: [],
      futuro: [],
      ultimaChave: null,
      ultimoTempo: 0,

      setModo: (modo) => set({ modo }),
      // a cena selecionada acompanha o playhead
      setFrame: (frame) =>
        set((s) => {
          const id = s.projeto.cenas[indiceCenaNoQuadro(s.projeto, frame)]?.id;
          return id && id !== s.cenaSelecionadaId ? { frame, cenaSelecionadaId: id } : { frame };
        }),
      setTocando: (tocando) => set({ tocando }),
      setVelocidade: (velocidade) => set({ velocidade }),
      selecionarCena: (cenaSelecionadaId) => set({ cenaSelecionadaId }),
      selecionarCamada: (camadaSelecionada) => set({ camadaSelecionada }),
      selecionar: (selecao) => set(selecao ? { selecao, cenaSelecionadaId: selecao.cenaId } : { selecao }),
      setZoomTimeline: (z) => set({ zoomTimeline: Math.min(40, Math.max(1, z)) }),
      setMudo: (mudo) => set({ mudo }),
      setAreaSegura: (areaSegura) => set({ areaSegura }),
      alternarOculta: (c) => set((s) => ({ ocultas: s.ocultas.includes(c) ? s.ocultas.filter((x) => x !== c) : [...s.ocultas, c] })),
      alternarTravada: (c) => set((s) => ({ travadas: s.travadas.includes(c) ? s.travadas.filter((x) => x !== c) : [...s.travadas, c] })),

      alterar: (fn, { origem = 'painel', chave } = {}) =>
        set((s) => {
          const novo = fn(s.projeto);
          if (novo === s.projeto) return {};
          const agora = Date.now();
          const juntar =
            !!chave && chave === s.ultimaChave && (chave.startsWith('gesto:') || agora - s.ultimoTempo < JANELA_JUNTAR_MS);
          return {
            projeto: novo,
            passado: juntar ? s.passado : [...s.passado, s.projeto].slice(-LIMITE_HISTORICO),
            futuro: [],
            origem,
            versao: s.versao + 1,
            salvoEm: agora,
            ultimaChave: chave ?? null,
            ultimoTempo: agora,
            ...saneada(novo, s.cenaSelecionadaId, s.selecao),
          };
        }),

      desfazer: () =>
        set((s) => {
          const anterior = s.passado[s.passado.length - 1];
          if (!anterior) return {};
          return {
            projeto: anterior,
            passado: s.passado.slice(0, -1),
            futuro: [s.projeto, ...s.futuro].slice(0, LIMITE_HISTORICO),
            origem: 'historico',
            versao: s.versao + 1,
            salvoEm: Date.now(),
            ultimaChave: null,
            ...saneada(anterior, s.cenaSelecionadaId, s.selecao),
          };
        }),

      refazer: () =>
        set((s) => {
          const [proximo, ...resto] = s.futuro;
          if (!proximo) return {};
          return {
            projeto: proximo,
            passado: [...s.passado, s.projeto].slice(-LIMITE_HISTORICO),
            futuro: resto,
            origem: 'historico',
            versao: s.versao + 1,
            salvoEm: Date.now(),
            ultimaChave: null,
            ...saneada(proximo, s.cenaSelecionadaId, s.selecao),
          };
        }),

      atualizarProjeto: (fn, chave) => get().alterar(fn, { origem: 'painel', chave }),
      atualizarCena: (id, patch, opcoes) =>
        get().alterar((p) => ({ ...p, cenas: p.cenas.map((c) => (c.id === id ? { ...c, ...patch } : c)) }), {
          origem: 'painel',
          chave: `cena:${id}:${Object.keys(patch).join(',')}`,
          ...opcoes,
        }),
      atualizarMovimento: (id, patch, opcoes) =>
        get().alterar(
          (p) => ({
            ...p,
            cenas: p.cenas.map((c) => (c.id === id ? { ...c, movimento: { ...c.movimento, ...patch } } : c)),
          }),
          { origem: 'painel', chave: `mov:${id}:${Object.keys(patch).join(',')}`, ...opcoes },
        ),
      aplicarDoCodigo: (p) => get().alterar(() => p, { origem: 'codigo', chave: 'codigo' }),
      carregarProjeto: (projeto) => {
        get().alterar(() => projeto, { origem: 'arquivo' });
        set({ cenaSelecionadaId: projeto.cenas[0]?.id ?? '', selecao: null, frame: 0 });
      },
      restaurarExemplo: () => {
        get().alterar(() => projetoExemplo(), { origem: 'arquivo' });
        set({ cenaSelecionadaId: 's1', selecao: null, frame: 0, log: logDoExemplo() });
      },
    }),
    {
      name: 'motion-studio:v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ projeto: s.projeto, modo: s.modo }),
      merge: (salvo, atual) => {
        const s = salvo as Partial<EstadoEditor> | undefined;
        const ok = s?.projeto ? ProjetoSchema.safeParse(s.projeto) : null;
        return {
          ...atual,
          modo: s?.modo === 'prisma' ? 'prisma' : atual.modo,
          projeto: ok?.success ? ok.data : atual.projeto,
          cenaSelecionadaId: ok?.success ? ok.data.cenas[0]?.id ?? '' : atual.cenaSelecionadaId,
        };
      },
    },
  ),
);

/** Cena selecionada (ou a primeira). */
export function useCenaSelecionada(): Cena | undefined {
  return useEditor((s) => s.projeto.cenas.find((c) => c.id === s.cenaSelecionadaId) ?? s.projeto.cenas[0]);
}

export const CAMADA_DA_TRILHA: Record<TrilhaClipe, CamadaId | null> = {
  cenas: null,
  personagem: 'personagem',
  texto: 'texto',
  interface: 'interface',
};
