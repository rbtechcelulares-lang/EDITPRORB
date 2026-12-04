'use client';

import React from 'react';
import type { Projeto } from '@/lib/schema';
import { useUrl } from '@/lib/resolver';
import { expressaoDoEstado, PERSONAGENS_EMBUTIDOS } from '@/remotion/personagens';

/** Miniatura estática de um personagem (embutido em SVG ou PNG enviado). */
export function Miniatura({
  id,
  estado = 'parado',
  projeto,
  className = 'h-10 w-10',
}: {
  id: string;
  estado?: string;
  projeto?: Projeto;
  className?: string;
}) {
  const embutido = PERSONAGENS_EMBUTIDOS[id];
  const enviado = projeto?.ativos.personagens.find((a) => a.id === id);
  const src = useUrl(enviado?.url);
  return (
    <div className={`shrink-0 ${className}`}>
      {embutido ? (
        <embutido.Componente frame={0} expressao={expressaoDoEstado(estado === 'parado' ? 'quicar' : estado)} />
      ) : enviado && src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={enviado.nome} className="h-full w-full object-contain" />
      ) : (
        <div className="h-full w-full rounded border border-dashed border-st-apagado" />
      )}
    </div>
  );
}
