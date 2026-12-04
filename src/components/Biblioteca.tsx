'use client';

import React from 'react';
import { TIPO_ARRASTO_PERSONAGEM, TIPO_ARRASTO_SOM } from '@/lib/arrasto';
import { duracaoTotal } from '@/lib/schema';
import { CATEGORIAS_SOM, SONS, type CategoriaSom } from '@/lib/sons';
import { PERSONAGENS_EMBUTIDOS } from '@/remotion/personagens';
import { adicionarSomNoPlayhead, aplicarPersonagem } from '@/store/acoes';
import { useCenaSelecionada, useEditor } from '@/store/editor';
import { Miniatura } from './Miniatura';
import { Icone, Painel, Slider, Subtitulo } from './ui';
import { Waveform } from './Waveform';

const AVISO_UPLOAD = 'Upload de personagens, sons, trilha, narração e logo chega na etapa 3';

function usePersonagens() {
  const projeto = useEditor((s) => s.projeto);
  return [
    ...Object.entries(PERSONAGENS_EMBUTIDOS).map(([id, p]) => ({ id, nome: p.nome })),
    ...projeto.ativos.personagens.map((a) => ({ id: a.id, nome: a.nome })),
  ];
}

function useAplicarPersonagem() {
  const cena = useCenaSelecionada();
  return (id: string) => {
    if (cena) aplicarPersonagem(cena.id, id);
  };
}

const categorias = Object.entries(CATEGORIAS_SOM) as [CategoriaSom, { nome: string; cor: string }][];

/** Primeiro som de cada categoria: é o que vai quando você arrasta a categoria. */
const somDaCategoria = (c: CategoriaSom) => SONS.find((s) => s.categoria === c)?.id;

function arrastarPersonagem(id: string) {
  return {
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.setData(TIPO_ARRASTO_PERSONAGEM, id);
      e.dataTransfer.effectAllowed = 'copy';
    },
  };
}

function arrastarSom(id: string | undefined) {
  if (!id) return {};
  return {
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.setData(TIPO_ARRASTO_SOM, id);
      e.dataTransfer.effectAllowed = 'copy';
    },
  };
}

/* ───────────── coluna (modo Studio) ───────────── */

export function Biblioteca({ className = '' }: { className?: string }) {
  const projeto = useEditor((s) => s.projeto);
  const cena = useCenaSelecionada();
  const personagens = usePersonagens();
  const aplicar = useAplicarPersonagem();

  return (
    <Painel
      titulo="Biblioteca"
      className={className}
      direita={
        <button disabled title={AVISO_UPLOAD} className="grid h-5 w-5 place-items-center rounded text-st-sutil disabled:opacity-50">
          <Icone nome="upload" />
        </button>
      }
      corpoClassName="overflow-y-auto px-3 py-2.5"
    >
      <Subtitulo direita={<span className="num text-[9.5px] text-st-apagado">{personagens.length}</span>}>Personagens</Subtitulo>
      <div className="grid grid-cols-3 gap-1.5">
        {personagens.map((p) => {
          const ativo = cena?.personagem?.id === p.id;
          return (
            <button
              key={p.id}
              {...arrastarPersonagem(p.id)}
              onClick={() => aplicar(p.id)}
              title={`${p.nome} — clique para usar na cena ${cena?.id ?? ''}, ou arraste para o palco / a timeline`}
              className={`group flex aspect-square flex-col items-center justify-center rounded-md border bg-ui-painel2 p-1 transition ${
                ativo ? 'border-[#F472B6]' : 'border-transparent hover:border-ui-borda'
              }`}
            >
              <Miniatura id={p.id} projeto={projeto} className="h-[60%] w-[60%] transition group-hover:scale-110" />
              <span className="mt-0.5 w-full truncate text-center text-[9.5px] text-st-sutil">{p.nome}</span>
            </button>
          );
        })}
        <button
          disabled
          title={AVISO_UPLOAD}
          className="flex aspect-square flex-col items-center justify-center gap-1 rounded-md border border-dashed border-ui-borda text-st-apagado disabled:cursor-not-allowed"
        >
          <Icone nome="mais" className="h-4 w-4" />
          <span className="text-[9.5px]">PNG</span>
        </button>
      </div>

      <Subtitulo direita={<span className="num text-[9.5px] text-st-apagado">{categorias.length}</span>}>Sons</Subtitulo>
      <div className="-mx-1">
        {categorias.map(([id, c]) => {
          const variante = SONS.find((s) => s.categoria === id);
          return (
            <div
              key={id}
              {...arrastarSom(variante?.id)}
              title={`${variante?.id ?? c.nome} — arraste para a timeline ou clique + para pôr no playhead`}
              className="group flex cursor-grab items-center gap-2 rounded px-1 py-[3px] text-[11.5px] hover:bg-ui-painel2 active:cursor-grabbing"
            >
              <span className="grid h-4 w-4 place-items-center rounded-full" style={{ background: `${c.cor}26`, color: c.cor }}>
                <Icone nome="play" className="h-2.5 w-2.5" />
              </span>
              <span className="text-st-texto">{c.nome}</span>
              <span className="num ml-auto text-[10px] text-st-apagado group-hover:hidden">{variante ? `${variante.dura.toFixed(1)}s` : ''}</span>
              {variante && (
                <button
                  onClick={() => adicionarSomNoPlayhead(variante.id)}
                  title="Adicionar no playhead"
                  className="ml-auto hidden h-4 w-4 place-items-center rounded text-st-sutil hover:bg-ui-fundo hover:text-st-texto group-hover:grid"
                >
                  <Icone nome="mais" className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <Subtitulo>Narração</Subtitulo>
      <div className="rounded-md bg-ui-painel2 p-2">
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px]">
          <span className="text-[#A3E635]">
            <Icone nome="mic" />
          </span>
          <span className="text-st-texto">{projeto.narracao.voz ?? 'voz de exemplo'}</span>
          <span className="num ml-auto text-[10px] text-st-apagado">
            {projeto.narracao.palavras.length} palavras
          </span>
        </div>
        <Waveform palavras={projeto.narracao.palavras} duracao={duracaoTotal(projeto)} largura={196} altura={30} barra={2} />
        <div className="mt-1 line-clamp-2 text-[10.5px] leading-snug text-st-sutil">{projeto.narracao.texto}</div>
      </div>

      <Subtitulo>Fontes</Subtitulo>
      <div className="grid grid-cols-2 gap-1.5">
        <div className="rounded-md bg-ui-painel2 px-2 py-1.5">
          <div className="text-[18px] font-extrabold leading-none tracking-tight">Aa</div>
          <div className="mt-1 text-[10px] text-st-sutil">{projeto.fontes.titulo}</div>
        </div>
        <div className="rounded-md bg-ui-painel2 px-2 py-1.5">
          <div className="num text-[15px] font-semibold leading-none">0:12</div>
          <div className="mt-1 text-[10px] text-st-sutil">{projeto.fontes.mono}</div>
        </div>
      </div>

      <Subtitulo>Trilha</Subtitulo>
      <Trilha />
    </Painel>
  );
}

function Trilha() {
  const trilha = useEditor((s) => s.projeto.trilha);
  const atualizar = useEditor((s) => s.atualizarProjeto);
  return (
    <div className="rounded-md bg-ui-painel2 p-2">
      <div className="flex items-center gap-1.5 text-[11px]">
        <span className="text-ui-acento2">
          <Icone nome="musica" />
        </span>
        <span className="truncate text-st-texto">{trilha.nome}</span>
        {trilha.ducking && <span className="num ml-auto rounded bg-ui-fundo px-1 text-[9px] text-st-apagado">ducking</span>}
      </div>
      <MiniEspectro />
      <Slider
        rotulo="Volume"
        valor={trilha.volumeDb}
        min={-40}
        max={0}
        onChange={(v) => atualizar((p) => ({ ...p, trilha: { ...p.trilha, volumeDb: v } }))}
        formatar={(v) => `${v} dB`}
      />
    </div>
  );
}

function MiniEspectro() {
  const tocando = useEditor((s) => s.tocando);
  return (
    <div className="my-1.5 flex h-6 items-end gap-[2px]">
      {Array.from({ length: 28 }).map((_, i) => {
        const base = 0.25 + 0.6 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6));
        return (
          <span
            key={i}
            className="flex-1 rounded-sm bg-ui-acento2"
            style={{
              height: `${base * 100}%`,
              opacity: tocando ? 0.9 : 0.35,
              transformOrigin: 'bottom',
              animation: tocando ? `espectro ${0.5 + (i % 5) * 0.13}s ease-in-out ${(i % 7) * 0.07}s infinite alternate` : undefined,
            }}
          />
        );
      })}
      <style>{`@keyframes espectro { from { transform: scaleY(0.35) } to { transform: scaleY(1) } }`}</style>
    </div>
  );
}

/* ───────────── faixa de miniaturas (modo Prisma) ───────────── */

export function BibliotecaFaixa({ className = '' }: { className?: string }) {
  const projeto = useEditor((s) => s.projeto);
  const cena = useCenaSelecionada();
  const personagens = usePersonagens();
  const aplicar = useAplicarPersonagem();
  const trilha = projeto.trilha;

  return (
    <Painel titulo="Biblioteca" className={className} corpoClassName="overflow-x-auto">
      <div className="flex h-full items-stretch gap-2 p-2.5">
        {personagens.map((p) => (
          <button
            key={p.id}
            {...arrastarPersonagem(p.id)}
            onClick={() => aplicar(p.id)}
            title={`${p.nome} — clique para usar na cena ${cena?.id ?? ''}, ou arraste para o palco / a timeline`}
            className={`flex w-[78px] shrink-0 flex-col items-center justify-center rounded-lg border bg-ui-painel2 p-1.5 transition hover:-translate-y-0.5 ${
              cena?.personagem?.id === p.id ? 'border-[#2F6BFF]' : 'border-transparent'
            }`}
          >
            <Miniatura id={p.id} projeto={projeto} className="h-11 w-11" />
            <span className="mt-1 w-full truncate text-center text-[10px] text-st-sutil">{p.nome}</span>
          </button>
        ))}
        <div className="w-px shrink-0 bg-ui-borda" />
        {categorias.map(([id, c]) => (
          <div
            key={id}
            {...arrastarSom(somDaCategoria(id))}
            onDoubleClick={() => {
              const som = somDaCategoria(id);
              if (som) adicionarSomNoPlayhead(som);
            }}
            title={`${somDaCategoria(id) ?? c.nome} — arraste para a timeline ou dê dois cliques para pôr no playhead`}
            className="flex w-[78px] shrink-0 cursor-grab flex-col items-center justify-center gap-1.5 rounded-lg bg-ui-painel2 p-1.5 transition hover:-translate-y-0.5 active:cursor-grabbing"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full" style={{ background: `${c.cor}26`, color: c.cor }}>
              <Icone nome="play" className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] text-st-sutil">{c.nome}</span>
          </div>
        ))}
        <div className="w-px shrink-0 bg-ui-borda" />
        <div className="flex w-[170px] shrink-0 flex-col justify-center rounded-lg bg-ui-painel2 p-2">
          <div className="mb-1 flex items-center gap-1 text-[10.5px] text-st-sutil">
            <span className="text-[#A3E635]">
              <Icone nome="mic" className="h-3 w-3" />
            </span>
            narração
          </div>
          <Waveform palavras={projeto.narracao.palavras} duracao={duracaoTotal(projeto)} largura={152} altura={26} barra={2} />
        </div>
        <div className="flex w-[150px] shrink-0 flex-col justify-center rounded-lg bg-ui-painel2 p-2">
          <div className="flex items-center gap-1 text-[10.5px] text-st-sutil">
            <span className="text-ui-acento2">
              <Icone nome="musica" className="h-3 w-3" />
            </span>
            <span className="truncate">{trilha.nome}</span>
          </div>
          <div className="num mt-1 text-[11px] text-st-texto">{trilha.volumeDb} dB</div>
        </div>
        <button
          disabled
          title={AVISO_UPLOAD}
          className="flex w-[78px] shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-ui-borda text-st-apagado disabled:cursor-not-allowed"
        >
          <Icone nome="upload" className="h-4 w-4" />
          <span className="text-[10px]">Enviar</span>
        </button>
      </div>
    </Painel>
  );
}
