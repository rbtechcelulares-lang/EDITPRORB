'use client';

import React from 'react';
import { corDoSom } from '@/lib/sons';
import { palavrasDoTexto } from '@/lib/schema';
import { coresDaCena } from '@/remotion/cores';
import { type CamadaId, useCenaSelecionada, useEditor } from '@/store/editor';
import { Miniatura } from './Miniatura';
import { Icone, Painel } from './ui';

const COR_TRILHA: Record<CamadaId, string> = {
  fundo: '#8B5CF6',
  personagem: '#F472B6',
  texto: '#FACC15',
  interface: '#22D3EE',
  som: '#FB923C',
};

/** Camadas da cena atual: fundo, personagem, texto, interface e som. */
export function Camadas({ className = '' }: { className?: string }) {
  const cena = useCenaSelecionada();
  const projeto = useEditor((s) => s.projeto);
  const camada = useEditor((s) => s.camadaSelecionada);
  const selecionar = useEditor((s) => s.selecionarCamada);
  if (!cena) return null;
  const idx = projeto.cenas.findIndex((c) => c.id === cena.id);
  const cores = coresDaCena(cena, projeto.paleta);

  const linhas: { id: CamadaId; nome: string; valor: React.ReactNode; vazio?: boolean }[] = [
    {
      id: 'texto',
      nome: 'Texto',
      vazio: !cena.texto,
      valor: (
        <span className="truncate">
          {palavrasDoTexto(cena.texto).map((p, i) => (
            <span key={i} style={p.destaque ? { color: '#FACC15', textDecoration: 'underline', textUnderlineOffset: 2 } : undefined}>
              {p.palavra}{' '}
            </span>
          ))}
        </span>
      ),
    },
    {
      id: 'interface',
      nome: 'Interface',
      vazio: !cena.interface,
      valor: <span className="num truncate">{cena.interface ?? '—'}</span>,
    },
    {
      id: 'personagem',
      nome: 'Personagem',
      vazio: !cena.personagem,
      valor: cena.personagem ? (
        <span className="flex min-w-0 items-center gap-1.5">
          <Miniatura id={cena.personagem.id} estado={cena.personagem.estado} projeto={projeto} className="h-4 w-4" />
          <span className="truncate">
            {cena.personagem.id} <span className="text-st-apagado">· {cena.personagem.estado}</span>
          </span>
        </span>
      ) : (
        '—'
      ),
    },
    {
      id: 'som',
      nome: 'Som',
      vazio: cena.sons.length === 0,
      valor: (
        <span className="flex min-w-0 items-center gap-1">
          {cena.sons.map((s, i) => (
            <span key={i} className="h-2 w-2 shrink-0 rotate-45 rounded-[1px]" style={{ background: corDoSom(s.nome) }} title={`${s.nome} @ ${s.tempo.toFixed(2)}`} />
          ))}
          <span className="ml-1 truncate text-st-sutil">
            {cena.sons.length} {cena.sons.length === 1 ? 'efeito' : 'efeitos'}
          </span>
        </span>
      ),
    },
    {
      id: 'fundo',
      nome: 'Fundo',
      valor: (
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm ring-1 ring-white/20" style={{ background: cores.fundo }} />
          <span className="num">{cena.fundo}</span>
        </span>
      ),
    },
  ];

  return (
    <Painel
      titulo="Camadas"
      className={className}
      direita={
        <span className="num text-[10.5px]">
          cena {String(idx + 1).padStart(2, '0')} · <span className="text-st-texto">{cena.nome}</span>
        </span>
      }
      corpoClassName="overflow-y-auto py-1"
    >
      {linhas.map((l) => {
        const ativa = camada === l.id;
        return (
          <button
            key={l.id}
            onClick={() => selecionar(l.id)}
            className={`group grid w-full grid-cols-[18px_78px_minmax(0,1fr)_34px] items-center gap-1.5 px-3 py-[5px] text-left text-[11.5px] transition ${
              ativa ? 'bg-ui-painel2' : 'hover:bg-ui-painel2/60'
            } ${l.vazio ? 'opacity-45' : ''}`}
            style={ativa ? { boxShadow: `inset 2px 0 0 ${COR_TRILHA[l.id]}` } : undefined}
          >
            <span style={{ color: COR_TRILHA[l.id] }}>
              <Icone nome={l.id} />
            </span>
            <span className="text-st-sutil">{l.nome}</span>
            <span className="min-w-0 text-st-texto">{l.valor}</span>
            <span className="flex justify-end gap-1 text-st-apagado opacity-60 group-hover:opacity-100">
              <Icone nome="olho" className="h-3 w-3" />
              <Icone nome="cadeado" className="h-3 w-3" />
            </span>
          </button>
        );
      })}
    </Painel>
  );
}
