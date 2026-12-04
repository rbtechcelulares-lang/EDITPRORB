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

export interface EntradaLog {
  id: number;
  /** id com instância: "som-03", "cenas-01" */
  agente: string;
  acao: string;
  /** cena afetada */
  cenaId?: string;
}

interface EstadoEditor {
  projeto: Projeto;
  modo: Modo;
  /** quadro atual do player */
  frame: number;
  tocando: boolean;
  cenaSelecionadaId: string;
  camadaSelecionada: CamadaId;
  status: Status;
  log: EntradaLog[];
  progresso: Record<AgenteId, number>;
  salvoEm: number;

  setModo: (m: Modo) => void;
  setFrame: (f: number) => void;
  setTocando: (t: boolean) => void;
  selecionarCena: (id: string) => void;
  selecionarCamada: (c: CamadaId) => void;
  atualizarProjeto: (fn: (p: Projeto) => Projeto) => void;
  atualizarCena: (id: string, patch: Partial<Cena>) => void;
  atualizarMovimento: (id: string, patch: Partial<Movimento>) => void;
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

const progressoCheio = () =>
  Object.fromEntries(AGENTES.map((a) => [a.id, 100])) as Record<AgenteId, number>;

export const useEditor = create<EstadoEditor>()(
  persist(
    (set) => ({
      projeto: projetoExemplo(),
      modo: 'studio',
      frame: 0,
      tocando: false,
      cenaSelecionadaId: 's1',
      camadaSelecionada: 'personagem',
      status: 'salvo',
      log: logDoExemplo(),
      progresso: progressoCheio(),
      salvoEm: Date.now(),

      setModo: (modo) => set({ modo }),
      // a cena selecionada acompanha o playhead
      setFrame: (frame) =>
        set((s) => {
          const id = s.projeto.cenas[indiceCenaNoQuadro(s.projeto, frame)]?.id;
          return id && id !== s.cenaSelecionadaId ? { frame, cenaSelecionadaId: id } : { frame };
        }),
      setTocando: (tocando) => set({ tocando }),
      selecionarCena: (cenaSelecionadaId) => set({ cenaSelecionadaId }),
      selecionarCamada: (camadaSelecionada) => set({ camadaSelecionada }),
      atualizarProjeto: (fn) => set((s) => ({ projeto: fn(s.projeto), salvoEm: Date.now() })),
      atualizarCena: (id, patch) =>
        set((s) => ({
          projeto: { ...s.projeto, cenas: s.projeto.cenas.map((c) => (c.id === id ? { ...c, ...patch } : c)) },
          salvoEm: Date.now(),
        })),
      atualizarMovimento: (id, patch) =>
        set((s) => ({
          projeto: {
            ...s.projeto,
            cenas: s.projeto.cenas.map((c) => (c.id === id ? { ...c, movimento: { ...c.movimento, ...patch } } : c)),
          },
          salvoEm: Date.now(),
        })),
      carregarProjeto: (projeto) =>
        set({ projeto, cenaSelecionadaId: projeto.cenas[0]?.id ?? '', frame: 0, salvoEm: Date.now() }),
      restaurarExemplo: () =>
        set({ projeto: projetoExemplo(), cenaSelecionadaId: 's1', frame: 0, log: logDoExemplo(), salvoEm: Date.now() }),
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
