'use client';

import React, { useEffect, useRef } from 'react';
import { agente } from '@/lib/agentes';
import { useEditor } from '@/store/editor';
import { ChipAgente, Icone, Painel } from './ui';

/** Log ao vivo dos agentes + chat de ajustes. */
export function AgentesLog({ className = '' }: { className?: string }) {
  const log = useEditor((s) => s.log);
  const status = useEditor((s) => s.status);
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: 'end' });
  }, [log.length]);

  return (
    <Painel
      titulo="Agentes"
      className={className}
      direita={
        <>
          <span className={`h-1.5 w-1.5 rounded-full ${status === 'montando' ? 'pulsar bg-[#A3E635]' : 'bg-st-apagado'}`} />
          <span className="num">{log.length} ações</span>
        </>
      }
      corpoClassName="flex flex-col"
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-1.5">
        {log.map((e) => {
          const a = agente(e.agente);
          const ok = e.acao === 'revisão ok';
          return (
            <div key={e.id} className="flex items-center gap-2 py-[3px] text-[11.5px]">
              <ChipAgente id={e.agente} cor={a.cor} />
              <span className={`truncate ${ok ? 'font-semibold text-[#A3E635]' : 'text-st-texto'}`}>
                {ok && '✓ '}
                {e.acao}
              </span>
              {e.cenaId && <span className="num ml-auto shrink-0 text-[10px] text-st-apagado">{e.cenaId}</span>}
            </div>
          );
        })}
        <div ref={fim} />
      </div>
      <div className="flex shrink-0 items-center gap-2 border-t border-ui-borda p-2">
        <input
          disabled
          placeholder="Peça um ajuste: “deixa a cena 3 mais rápida”"
          title="O chat de ajustes chega na etapa 5"
          className="h-7 min-w-0 flex-1 rounded-md border border-ui-borda bg-ui-fundo px-2.5 text-[11.5px] text-st-texto placeholder:text-st-apagado disabled:cursor-not-allowed"
        />
        <button
          disabled
          title="Chega na etapa 5"
          className="grid h-7 w-7 place-items-center rounded-md bg-ui-acento text-white disabled:opacity-40"
        >
          <Icone nome="enviar" />
        </button>
      </div>
    </Painel>
  );
}
