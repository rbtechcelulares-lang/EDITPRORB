'use client';

import React from 'react';
import { AGENTES } from '@/lib/agentes';
import { useEditor } from '@/store/editor';
import { Painel } from './ui';

/** Barra de progresso colorida por agente. */
export function AgentesProgresso({ className = '' }: { className?: string }) {
  const progresso = useEditor((s) => s.progresso);
  const feitos = AGENTES.filter((a) => (progresso[a.id] ?? 0) >= 100).length;
  return (
    <Painel titulo="Agentes" className={className} direita={<span className="num">{feitos}/12</span>} corpoClassName="overflow-y-auto px-3 py-2">
      {AGENTES.map((a) => {
        const v = progresso[a.id] ?? 0;
        return (
          <div key={a.id} className="grid grid-cols-[78px_1fr_30px] items-center gap-2 py-[3px]" title={a.faz}>
            <span className="flex items-center gap-1.5 text-[11px] text-st-sutil">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: a.cor }} />
              {a.nome}
            </span>
            <div className="h-1.5 overflow-hidden rounded-full bg-ui-painel2">
              <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${v}%`, background: a.cor }} />
            </div>
            <span className="num text-right text-[10px] text-st-apagado">{Math.round(v)}%</span>
          </div>
        );
      })}
    </Painel>
  );
}
