'use client';

import React, { useMemo, useState } from 'react';
import { TIPO_ARRASTO_PERSONAGEM } from '@/lib/arrasto';
import { buscarEmojis, CATEGORIAS_EMOJI, type CategoriaEmoji, EMOJIS, urlDoEmoji } from '@/lib/emojis';
import { aplicarPersonagem } from '@/store/acoes';
import { useCenaSelecionada } from '@/store/editor';
import { criarPersonagem, useMontagem } from '@/store/montagem';
import { Icone } from './ui';

export function arrastarPersonagem(id: string) {
  return {
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.setData(TIPO_ARRASTO_PERSONAGEM, id);
      e.dataTransfer.effectAllowed = 'copy';
    },
  };
}

const CATEGORIAS = Object.entries(CATEGORIAS_EMOJI) as [CategoriaEmoji, { nome: string; glyph: string }][];

/** "Criar com IA": descreve e o Claude desenha um personagem novo (sem chave: o emoji mais parecido). */
export function CriarComIA({ compacto = false }: { compacto?: boolean }) {
  const [texto, setTexto] = useState('');
  const ocupado = useMontagem((s) => s.gerando || s.ajustando);
  const claude = useMontagem((s) => s.servicos?.claude);
  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (texto.trim().length < 2 || ocupado) return;
    criarPersonagem(texto);
    setTexto('');
  }
  return (
    <form onSubmit={enviar} className={`flex items-center gap-1 rounded-md border border-ui-borda bg-ui-fundo focus-within:border-[var(--acento2)] ${compacto ? 'h-7' : 'h-8'}`}>
      <span className="pl-2 text-[var(--acento2)]">
        <Icone nome="brilho" className="h-3.5 w-3.5" />
      </span>
      <input
        aria-label="Descreva um personagem novo"
        value={texto}
        disabled={ocupado}
        onChange={(e) => setTexto(e.target.value)}
        placeholder={claude === false ? 'Criar personagem (demo: emoji parecido)…' : 'Criar personagem com IA: “polvo técnico”'}
        className="h-full min-w-0 flex-1 bg-transparent text-[11px] text-st-texto outline-none placeholder:text-st-apagado disabled:cursor-wait"
      />
      <button type="submit" disabled={ocupado || texto.trim().length < 2} title="Desenhar com IA" className="mr-1 rounded px-1.5 text-[10.5px] font-semibold text-[var(--acento2)] hover:bg-ui-painel2 disabled:opacity-40">
        {ocupado ? '…' : 'Criar'}
      </button>
    </form>
  );
}

function Busca({ valor, aoMudar }: { valor: string; aoMudar: (v: string) => void }) {
  return (
    <div className="flex h-7 items-center gap-1 rounded-md border border-ui-borda bg-ui-fundo px-2 focus-within:border-ui-acento">
      <Icone nome="lupa" className="h-3 w-3 text-st-apagado" />
      <input
        aria-label="Buscar emoji"
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        placeholder={`Buscar em ${EMOJIS.length} personagens…`}
        className="h-full min-w-0 flex-1 bg-transparent text-[11px] text-st-texto outline-none placeholder:text-st-apagado"
      />
      {valor && (
        <button onClick={() => aoMudar('')} className="text-[12px] leading-none text-st-apagado hover:text-st-texto" aria-label="Limpar busca">
          ×
        </button>
      )}
    </div>
  );
}

function Categorias({ valor, aoMudar }: { valor: CategoriaEmoji | null; aoMudar: (c: CategoriaEmoji | null) => void }) {
  return (
    <div className="flex flex-wrap gap-0.5" role="group" aria-label="Categorias de emoji">
      <button
        onClick={() => aoMudar(null)}
        aria-pressed={valor === null}
        className={`h-6 rounded px-1.5 text-[10px] ${valor === null ? 'bg-ui-acento text-white' : 'text-st-sutil hover:bg-ui-painel2'}`}
      >
        Todos
      </button>
      {CATEGORIAS.map(([id, c]) => (
        <button
          key={id}
          onClick={() => aoMudar(valor === id ? null : id)}
          aria-pressed={valor === id}
          title={c.nome}
          className={`grid h-6 w-6 place-items-center rounded text-[13px] ${valor === id ? 'bg-ui-acento' : 'hover:bg-ui-painel2'}`}
        >
          {c.glyph}
        </button>
      ))}
    </div>
  );
}

function Ladrilho({ id, nome, ativo, aoClicar, tamanho }: { id: string; nome: string; ativo: boolean; aoClicar: () => void; tamanho: string }) {
  return (
    <button
      {...arrastarPersonagem(id)}
      onClick={aoClicar}
      title={`${nome} (${id}) — clique para usar na cena, ou arraste para o palco / a timeline`}
      data-emoji={id}
      className={`group flex flex-col items-center justify-center rounded-md border bg-ui-painel2 p-1 transition ${ativo ? 'border-[#F472B6]' : 'border-transparent hover:border-ui-borda'} ${tamanho}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={urlDoEmoji(id)} alt="" loading="lazy" draggable={false} className="h-[62%] w-[62%] object-contain transition group-hover:scale-110" />
      <span className="mt-0.5 w-full truncate text-center text-[8.5px] leading-tight text-st-apagado">{nome}</span>
    </button>
  );
}

/** Grade de emojis da biblioteca (painel lateral): busca, categorias e "mostrar mais". */
export function GradeEmojis() {
  const cena = useCenaSelecionada();
  const [termo, setTermo] = useState('');
  const [categoria, setCategoria] = useState<CategoriaEmoji | null>('tecnologia');
  const [limite, setLimite] = useState(24);
  const lista = useMemo(() => buscarEmojis(termo, termo ? null : categoria), [termo, categoria]);
  const visiveis = lista.slice(0, limite);

  return (
    <div className="flex flex-col gap-1.5" data-grade-emojis>
      <Busca
        valor={termo}
        aoMudar={(v) => {
          setTermo(v);
          setLimite(24);
        }}
      />
      {!termo && (
        <Categorias
          valor={categoria}
          aoMudar={(c) => {
            setCategoria(c);
            setLimite(24);
          }}
        />
      )}
      <div className="grid grid-cols-4 gap-1">
        {visiveis.map((e) => (
          <Ladrilho key={e.id} id={e.id} nome={e.nome} ativo={cena?.personagem?.id === e.id} aoClicar={() => cena && aplicarPersonagem(cena.id, e.id)} tamanho="aspect-square" />
        ))}
      </div>
      {!lista.length && <p className="py-2 text-center text-[11px] text-st-apagado">Nada com “{termo}”. Crie com IA acima.</p>}
      {lista.length > limite && (
        <button onClick={() => setLimite((l) => l + 48)} className="h-6 rounded text-[10.5px] text-st-sutil hover:bg-ui-painel2 hover:text-st-texto">
          mostrar mais ({lista.length - limite})
        </button>
      )}
    </div>
  );
}

/** Faixa de emojis (layout com a biblioteca embaixo): busca + resultados em linha. */
export function FaixaEmojis() {
  const cena = useCenaSelecionada();
  const [termo, setTermo] = useState('');
  const lista = useMemo(() => buscarEmojis(termo, termo ? null : 'tecnologia').slice(0, 40), [termo]);
  return (
    <>
      <div className="flex w-[190px] shrink-0 flex-col justify-center gap-1.5">
        <Busca valor={termo} aoMudar={setTermo} />
        <CriarComIA compacto />
      </div>
      {lista.map((e) => (
        <Ladrilho key={e.id} id={e.id} nome={e.nome} ativo={cena?.personagem?.id === e.id} aoClicar={() => cena && aplicarPersonagem(cena.id, e.id)} tamanho="w-[62px] shrink-0" />
      ))}
    </>
  );
}
