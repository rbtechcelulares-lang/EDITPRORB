'use client';

import React, { useEffect, useRef, useState } from 'react';
import { agente } from '@/lib/agentes';
import { useEditor } from '@/store/editor';
import { abrirGerar, pedirAjuste, useMontagem } from '@/store/montagem';
import { ChipAgente, Icone, Painel } from './ui';

/** Relógio da montagem: "0:21". */
function Cronometro() {
  const inicio = useMontagem((s) => s.inicio);
  const fim = useMontagem((s) => s.fim);
  const ativo = useMontagem((s) => s.gerando || s.ajustando);
  const [, setTique] = useState(0);
  useEffect(() => {
    if (!ativo) return;
    const t = setInterval(() => setTique((x) => x + 1), 500);
    return () => clearInterval(t);
  }, [ativo]);
  if (!inicio) return null;
  const seg = Math.max(0, Math.round(((ativo ? Date.now() : fim || Date.now()) - inicio) / 1000));
  return <span className="num">{`${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`}</span>;
}

/** Log ao vivo dos agentes + chat de ajustes. */
export function AgentesLog({ className = '' }: { className?: string }) {
  const log = useEditor((s) => s.log);
  const status = useEditor((s) => s.status);
  const gerando = useMontagem((s) => s.gerando);
  const ajustando = useMontagem((s) => s.ajustando);
  const naFila = useMontagem((s) => s.naFila);
  const demo = useMontagem((s) => s.demo);
  const [pedido, setPedido] = useState('');
  const fim = useRef<HTMLDivElement>(null);
  const ocupado = gerando || ajustando;
  const acoes = log.filter((e) => !e.tipo).length;

  useEffect(() => {
    fim.current?.scrollIntoView({ block: 'end' });
  }, [log.length]);

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!pedido.trim() || ocupado) return;
    pedirAjuste(pedido);
    setPedido('');
  }

  return (
    <Painel
      titulo="Agentes"
      className={className}
      direita={
        <>
          <span className={`h-1.5 w-1.5 rounded-full ${status === 'montando' ? 'pulsar bg-[#A3E635]' : 'bg-st-apagado'}`} />
          <span className="num" data-contador-acoes>
            {acoes} ações
          </span>
          {naFila > 0 && <span className="num text-st-apagado">· {naFila} na fila</span>}
          {ocupado && (
            <span className="text-st-apagado">
              · <Cronometro />
            </span>
          )}
          {demo && <span className="rounded bg-[#FACC15]/15 px-1 text-[9.5px] font-semibold text-[#FACC15]">DEMO</span>}
        </>
      }
      corpoClassName="flex flex-col"
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-1.5" data-log-agentes>
        {log.map((e) => {
          if (e.tipo === 'voce') {
            return (
              <div key={e.id} className="my-1 flex justify-end">
                <span className="max-w-[85%] rounded-lg rounded-br-sm bg-ui-acento px-2 py-1 text-[11.5px] text-white">{e.acao}</span>
              </div>
            );
          }
          if (e.tipo === 'resposta') {
            return (
              <div key={e.id} className="my-1 flex" data-resposta-agentes>
                <span className="max-w-[90%] rounded-lg rounded-bl-sm bg-ui-painel2 px-2 py-1 text-[11.5px] leading-snug text-st-texto">
                  <span className="mr-1 text-[10px] font-semibold text-st-sutil">{e.agente}</span>
                  {e.acao}
                </span>
              </div>
            );
          }
          const a = agente(e.agente);
          const ok = e.acao === 'revisão ok';
          return (
            <div key={e.id} className="flex items-center gap-2 py-[3px] text-[11.5px]" data-entrada-log>
              {e.agente === 'você' ? <ChipAgente id="você" cor="#C4B5FD" /> : <ChipAgente id={e.agente} cor={a.cor} />}
              <span className={`truncate ${ok ? 'font-semibold text-[#A3E635]' : e.tipo === 'erro' ? 'text-[#FCA5A5]' : 'text-st-texto'}`} title={e.acao}>
                {ok && '✓ '}
                {e.acao}
              </span>
              {e.cenaId && <span className="num ml-auto shrink-0 text-[10px] text-st-apagado">{e.cenaId}</span>}
            </div>
          );
        })}
        {!log.length && (
          <button onClick={abrirGerar} className="mt-2 flex items-center gap-1.5 text-[11.5px] text-st-sutil hover:text-st-texto">
            <Icone nome="brilho" /> Gerar um vídeo com os 12 agentes…
          </button>
        )}
        <div ref={fim} />
      </div>
      <form onSubmit={enviar} className="flex shrink-0 items-center gap-2 border-t border-ui-borda p-2">
        <input
          aria-label="Pedido de ajuste"
          value={pedido}
          onChange={(e) => setPedido(e.target.value)}
          disabled={ocupado}
          placeholder={ocupado ? 'Os agentes estão trabalhando…' : 'Ajuste (“cena 3 mais rápida”), “cria um vídeo de…” ou “cria um personagem…”'}
          className="h-7 min-w-0 flex-1 rounded-md border border-ui-borda bg-ui-fundo px-2.5 text-[11.5px] text-st-texto placeholder:text-st-apagado focus:border-ui-acento focus:outline-none disabled:cursor-wait"
        />
        <button
          type="submit"
          disabled={ocupado || !pedido.trim()}
          title="Enviar pedido aos agentes"
          aria-label="Enviar pedido"
          className="grid h-7 w-7 place-items-center rounded-md bg-ui-acento text-white disabled:opacity-40"
        >
          <Icone nome="enviar" />
        </button>
      </form>
    </Painel>
  );
}
