'use client';

import React from 'react';
import { agente, AGENTES } from '@/lib/agentes';
import { useEditor } from '@/store/editor';
import { type Cursor, type TrilhaCursor, useMontagem } from '@/store/montagem';

/** Seta de cursor com o ID da instância, no estilo Figma. */
function Seta({ cursor, compacto = false }: { cursor: Cursor; compacto?: boolean }) {
  const cor = agente(cursor.agente).cor;
  return (
    <div className="cursor-agente flex items-start" data-cursor-agente={cursor.instancia}>
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]" aria-hidden>
        <path d="M2 1.5 13.5 7 8.2 8.4 6 13.8z" fill={cor} stroke="#0B0B0F" strokeWidth="1" strokeLinejoin="round" />
      </svg>
      <span
        className="num -ml-0.5 mt-2.5 whitespace-nowrap rounded-[4px] px-1.5 py-[1px] text-[9.5px] font-semibold text-black shadow-md"
        style={{ background: cor }}
      >
        {cursor.instancia}
        {!compacto && <span className="font-normal opacity-75"> · {cursor.acao.length > 28 ? cursor.acao.slice(0, 27) + '…' : cursor.acao}</span>}
      </span>
    </div>
  );
}

/** Cursores dos agentes por cima das trilhas da timeline. */
export function CursoresTimeline({
  pps,
  topos,
}: {
  pps: number;
  /** topo (px) e altura de cada trilha */
  topos: Record<TrilhaCursor, { topo: number; altura: number }>;
}) {
  const cursores = useMontagem((s) => s.cursores);
  const cenas = useEditor((s) => s.projeto.cenas);
  const lista = Object.values(cursores);
  if (!lista.length) return null;
  return (
    <>
      {lista.map((c) => {
        const cena = c.cenaId ? cenas.find((x) => x.id === c.cenaId) : undefined;
        const ordem = AGENTES.findIndex((a) => a.id === c.agente);
        const t = cena ? cena.em + Math.min(cena.dura * 0.25, 0.6) : 0.3;
        const linha = topos[c.trilha];
        return (
          <div
            key={c.instancia}
            className="pointer-events-none absolute z-30 transition-[left,top] duration-300 ease-out"
            style={{ left: t * pps + (ordem % 4) * 10, top: linha.topo + linha.altura * 0.35 }}
          >
            <Seta cursor={c} compacto={pps < 50} />
          </div>
        );
      })}
    </>
  );
}

/** Onde cada agente "mexe" no palco (proporção da tela). */
const NO_PALCO: Record<string, [number, number]> = {
  cenas: [0.16, 0.08],
  texto: [0.5, 0.2],
  voz: [0.12, 0.9],
  personagem: [0.52, 0.5],
  interface: [0.7, 0.72],
  anim: [0.38, 0.58],
  fisica: [0.62, 0.62],
  som: [0.2, 0.8],
  luz: [0.82, 0.24],
  camera: [0.86, 0.86],
  cor: [0.1, 0.32],
  revisao: [0.5, 0.94],
};

/** Cursores dos agentes por cima do preview. */
export function CursoresPalco() {
  const cursores = useMontagem((s) => s.cursores);
  const lista = Object.values(cursores);
  if (!lista.length) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {lista.map((c, i) => {
        const [x, y] = NO_PALCO[c.agente] ?? [0.5, 0.5];
        // um pequeno balanço para parecer mão de verdade
        const dx = ((c.ts / 37) % 3) - 1.5;
        const dy = ((c.ts / 53) % 3) - 1.5;
        return (
          <div
            key={c.instancia}
            className="absolute transition-[left,top] duration-500 ease-out"
            style={{ left: `calc(${x * 100}% + ${dx * 6}px)`, top: `calc(${y * 100}% + ${dy * 6 + (i % 2) * 4}px)` }}
          >
            <Seta cursor={c} compacto />
          </div>
        );
      })}
    </div>
  );
}
