'use client';

import React, { useEffect, useRef, useState } from 'react';
import { TIPO_ARRASTO_SOM } from '@/lib/arrasto';
import { useUrl } from '@/lib/resolver';
import { duracaoTotal } from '@/lib/schema';
import { CATEGORIAS_SOM, SONS, type CategoriaSom, urlDaTrilha, urlDoSom } from '@/lib/sons';
import { PERSONAGENS_EMBUTIDOS } from '@/remotion/personagens';
import { adicionarSomNoPlayhead, aplicarPersonagem } from '@/store/acoes';
import {
  alternarPrevia,
  enviarLogo,
  enviarNarracao,
  enviarPersonagens,
  enviarSons,
  enviarTrilha,
  enviarVarios,
  ouvirPrevia,
  realinharTexto,
  removerAtivo,
  removerNarracao,
  semTrilha,
  trilhaPadrao,
} from '@/store/ativos';
import { useCenaSelecionada, useEditor } from '@/store/editor';
import { arrastarPersonagem, CriarComIA, FaixaEmojis, GradeEmojis } from './BibliotecaEmojis';
import { Miniatura } from './Miniatura';
import { Icone, Painel, Slider, Subtitulo } from './ui';
import { Waveform } from './Waveform';

/* ───────────── utilidades ───────────── */

function usePersonagens() {
  const projeto = useEditor((s) => s.projeto);
  return [
    ...Object.entries(PERSONAGENS_EMBUTIDOS).map(([id, p]) => ({ id, nome: p.nome, enviado: false })),
    ...projeto.ativos.personagens.map((a) => ({ id: a.id, nome: a.nome, enviado: true })),
  ];
}

function useAplicarPersonagem() {
  const cena = useCenaSelecionada();
  return (id: string) => {
    if (cena) aplicarPersonagem(cena.id, id);
  };
}

const categorias = Object.entries(CATEGORIAS_SOM) as [CategoriaSom, { nome: string; cor: string }][];
const somDaCategoria = (c: CategoriaSom) => SONS.find((s) => s.categoria === c);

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

/** Qual prévia está tocando agora. */
function usePrevia() {
  const [chave, setChave] = useState<string | null>(null);
  useEffect(() => ouvirPrevia(setChave), []);
  return chave;
}

/** Botão invisível de arquivo: `abrir()` mostra o seletor. */
function useSeletor(aceita: string, multiplo: boolean, aoEscolher: (f: File[]) => void | Promise<unknown>) {
  const ref = useRef<HTMLInputElement>(null);
  const [ocupado, setOcupado] = useState(false);
  const input = (
    <input
      ref={ref}
      type="file"
      accept={aceita}
      multiple={multiplo}
      className="hidden"
      onChange={async (e) => {
        const fs = Array.from(e.target.files ?? []);
        e.target.value = '';
        if (!fs.length) return;
        setOcupado(true);
        try {
          await aoEscolher(fs);
        } finally {
          setOcupado(false);
        }
      }}
    />
  );
  return { abrir: () => ref.current?.click(), input, ocupado };
}

/** Soltar arquivos do computador em cima do painel. */
function useSoltarArquivos() {
  const [sobre, setSobre] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const props = {
    onDragOver: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return;
      e.preventDefault();
      setSobre(true);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setSobre(false);
    },
    onDrop: async (e: React.DragEvent) => {
      if (!e.dataTransfer.files.length) return;
      e.preventDefault();
      setSobre(false);
      setOcupado(true);
      try {
        await enviarVarios(Array.from(e.dataTransfer.files));
      } finally {
        setOcupado(false);
      }
    },
  };
  return { props, sobre, ocupado };
}

function AvisoSoltar({ sobre, ocupado }: { sobre: boolean; ocupado: boolean }) {
  if (!sobre && !ocupado) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center rounded-lg bg-black/60 text-center text-[12px] font-semibold text-white ring-2 ring-inset ring-[var(--acento2)] backdrop-blur-sm">
      {ocupado ? 'Guardando…' : 'Solte aqui: imagem vira personagem, áudio vira efeito'}
    </div>
  );
}

function BotaoPrevia({ chave, url, cor, tocando, tamanho = 'h-4 w-4' }: { chave: string; url: string | null; cor: string; tocando: boolean; tamanho?: string }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        alternarPrevia(chave, url);
      }}
      title={tocando ? 'Parar' : 'Ouvir'}
      aria-label={tocando ? 'Parar prévia' : 'Ouvir prévia'}
      className={`grid ${tamanho} shrink-0 place-items-center rounded-full transition hover:scale-110`}
      style={{ background: `${cor}26`, color: cor }}
    >
      <Icone nome={tocando ? 'pause' : 'play'} className="h-[60%] w-[60%]" />
    </button>
  );
}

/* ───────────── coluna (modo Studio) ───────────── */

export function Biblioteca({ className = '' }: { className?: string }) {
  const projeto = useEditor((s) => s.projeto);
  const cena = useCenaSelecionada();
  const personagens = usePersonagens();
  const aplicar = useAplicarPersonagem();
  const previa = usePrevia();
  const soltar = useSoltarArquivos();
  const geral = useSeletor('image/*,audio/*', true, enviarVarios);
  const selPersonagem = useSeletor('image/png,image/webp,image/svg+xml,image/jpeg', true, enviarPersonagens);
  const selSom = useSeletor('audio/*', true, enviarSons);

  return (
    <div className={`relative flex min-h-0 ${className}`} {...soltar.props}>
      <Painel
        titulo="Biblioteca"
        className="w-full"
        direita={
          <button onClick={geral.abrir} title="Enviar imagens e áudios (ou solte os arquivos aqui)" className="grid h-5 w-5 place-items-center rounded text-st-sutil hover:bg-ui-painel2 hover:text-st-texto">
            <Icone nome="upload" />
          </button>
        }
        corpoClassName="overflow-y-auto px-3 py-2.5"
      >
        {geral.input}
        {selPersonagem.input}
        {selSom.input}

        <Subtitulo direita={<span className="num text-[9.5px] text-st-apagado">{personagens.length}</span>}>Personagens do projeto</Subtitulo>
        <div className="mb-1.5">
          <CriarComIA />
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {personagens.map((p) => {
            const ativo = cena?.personagem?.id === p.id;
            return (
              <div key={p.id} className="group relative">
                <button
                  {...arrastarPersonagem(p.id)}
                  onClick={() => aplicar(p.id)}
                  title={`${p.nome} — clique para usar na cena ${cena?.id ?? ''}, ou arraste para o palco / a timeline`}
                  className={`flex aspect-square w-full flex-col items-center justify-center rounded-md border bg-ui-painel2 p-1 transition ${
                    ativo ? 'border-[#F472B6]' : 'border-transparent hover:border-ui-borda'
                  }`}
                >
                  <Miniatura id={p.id} projeto={projeto} className="h-[60%] w-[60%] transition group-hover:scale-110" />
                  <span className="mt-0.5 w-full truncate text-center text-[9.5px] text-st-sutil">{p.nome}</span>
                </button>
                {p.enviado && (
                  <button
                    onClick={() => confirm(`Tirar “${p.nome}” da biblioteca?`) && removerAtivo('personagens', p.id)}
                    title="Tirar da biblioteca"
                    className="absolute right-0.5 top-0.5 hidden h-4 w-4 place-items-center rounded bg-black/70 text-[10px] text-white group-hover:grid"
                  >
                    ×
                  </button>
                )}
              </div>
            );
          })}
          <button
            onClick={selPersonagem.abrir}
            title="Enviar PNG / WebP / SVG (fundo transparente fica melhor)"
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-md border border-dashed border-ui-borda text-st-apagado transition hover:border-[var(--acento2)] hover:text-st-texto"
          >
            <Icone nome="mais" className="h-4 w-4" />
            <span className="text-[9.5px]">{selPersonagem.ocupado ? '…' : 'PNG'}</span>
          </button>
        </div>

        <Subtitulo direita={<span className="text-[9.5px] text-st-apagado">Fluent Emoji</span>}>Emojis</Subtitulo>
        <GradeEmojis />

        <Subtitulo
          direita={
            <button onClick={selSom.abrir} title="Enviar efeitos sonoros" className="flex items-center gap-0.5 text-[9.5px] text-st-apagado hover:text-st-texto">
              <Icone nome="mais" className="h-3 w-3" /> {selSom.ocupado ? '…' : 'enviar'}
            </button>
          }
        >
          Sons
        </Subtitulo>
        <div className="-mx-1">
          {categorias.map(([id, c]) => {
            const v = somDaCategoria(id);
            if (!v) return null;
            return (
              <div
                key={id}
                {...arrastarSom(v.id)}
                title={`${v.id} — arraste para a timeline ou clique + para pôr no playhead`}
                className="group flex cursor-grab items-center gap-2 rounded px-1 py-[3px] text-[11.5px] hover:bg-ui-painel2 active:cursor-grabbing"
              >
                <BotaoPrevia chave={v.id} url={urlDoSom(v.id, [])} cor={c.cor} tocando={previa === v.id} />
                <span className="text-st-texto">{c.nome}</span>
                <span className="num ml-auto text-[10px] text-st-apagado group-hover:hidden">{v.dura.toFixed(1)}s</span>
                <button
                  onClick={() => adicionarSomNoPlayhead(v.id)}
                  title="Adicionar no playhead"
                  className="ml-auto hidden h-4 w-4 place-items-center rounded text-st-sutil hover:bg-ui-fundo hover:text-st-texto group-hover:grid"
                >
                  <Icone nome="mais" className="h-3 w-3" />
                </button>
              </div>
            );
          })}
          {projeto.ativos.sons.length > 0 && <div className="mx-1 my-1 h-px bg-ui-borda" />}
          {projeto.ativos.sons.map((s) => (
            <div
              key={s.id}
              {...arrastarSom(s.id)}
              title={`${s.nome} — arraste para a timeline`}
              className="group flex cursor-grab items-center gap-2 rounded px-1 py-[3px] text-[11.5px] hover:bg-ui-painel2 active:cursor-grabbing"
            >
              <BotaoPrevia chave={s.id} url={s.url} cor="#E2E8F0" tocando={previa === s.id} />
              <span className="truncate text-st-texto">{s.nome}</span>
              <span className="num ml-auto text-[10px] text-st-apagado group-hover:hidden">{s.dura ? `${s.dura.toFixed(1)}s` : ''}</span>
              <span className="ml-auto hidden items-center gap-0.5 group-hover:flex">
                <button onClick={() => adicionarSomNoPlayhead(s.id)} title="Adicionar no playhead" className="grid h-4 w-4 place-items-center rounded text-st-sutil hover:bg-ui-fundo hover:text-st-texto">
                  <Icone nome="mais" className="h-3 w-3" />
                </button>
                <button onClick={() => removerAtivo('sons', s.id)} title="Tirar da biblioteca" className="grid h-4 w-4 place-items-center rounded text-st-sutil hover:bg-red-500/20 hover:text-red-300">
                  ×
                </button>
              </span>
            </div>
          ))}
        </div>

        <Subtitulo>Narração</Subtitulo>
        <Narracao largura={196} />

        <Subtitulo>Trilha</Subtitulo>
        <Trilha previa={previa} />

        <Subtitulo>Logo</Subtitulo>
        <Logo />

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
      </Painel>
      <AvisoSoltar sobre={soltar.sobre} ocupado={soltar.ocupado} />
    </div>
  );
}

/* ───────────── narração ───────────── */

function Narracao({ largura }: { largura: number }) {
  const narracao = useEditor((s) => s.projeto.narracao);
  const dur = useEditor((s) => duracaoTotal(s.projeto));
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(narracao.texto);
  const sel = useSeletor('audio/*', false, (fs) => enviarNarracao(fs[0], texto));
  const previa = usePrevia();
  useEffect(() => {
    if (!editando) setTexto(narracao.texto);
  }, [narracao.texto, editando]);

  return (
    <div className="rounded-md bg-ui-painel2 p-2">
      {sel.input}
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px]">
        {narracao.arquivo ? (
          <BotaoPrevia chave="narracao" url={narracao.arquivo} cor="#A3E635" tocando={previa === 'narracao'} />
        ) : (
          <span className="text-[#A3E635]">
            <Icone nome="mic" />
          </span>
        )}
        <span className="truncate text-st-texto">{narracao.arquivo ? narracao.voz ?? 'áudio enviado' : 'sem áudio (tempos de exemplo)'}</span>
        <span className="num ml-auto shrink-0 text-[10px] text-st-apagado">{narracao.palavras.length} pal.</span>
      </div>
      <Waveform audio={narracao.arquivo} palavras={narracao.palavras} duracao={dur} largura={largura} altura={30} barra={2} />
      {editando ? (
        <div className="mt-1.5">
          <textarea
            aria-label="Texto da narração"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={4}
            className="w-full resize-none rounded border border-ui-borda bg-ui-fundo p-1.5 text-[11px] leading-snug text-st-texto outline-none focus:border-[var(--acento2)]"
          />
          <div className="mt-1 flex gap-1">
            <button
              onClick={async () => {
                await realinharTexto(texto);
                setEditando(false);
              }}
              className="flex-1 rounded bg-ui-acento px-2 py-1 text-[10.5px] font-semibold text-white"
            >
              Aplicar
            </button>
            <button onClick={() => setEditando(false)} className="rounded px-2 py-1 text-[10.5px] text-st-sutil hover:text-st-texto">
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button onClick={() => setEditando(true)} title="Editar o texto da narração" className="mt-1 line-clamp-2 w-full text-left text-[10.5px] leading-snug text-st-sutil hover:text-st-texto">
          {narracao.texto || 'Escreva o texto da narração…'}
        </button>
      )}
      <div className="mt-1.5 flex gap-1">
        <button onClick={sel.abrir} className="flex flex-1 items-center justify-center gap-1 rounded border border-ui-borda px-1.5 py-1 text-[10.5px] text-st-texto hover:bg-ui-fundo">
          <Icone nome="upload" className="h-3 w-3" /> {sel.ocupado ? 'Guardando…' : narracao.arquivo ? 'Trocar áudio' : 'Enviar áudio'}
        </button>
        {narracao.arquivo && (
          <button onClick={removerNarracao} title="Tirar o áudio da narração" className="rounded border border-ui-borda px-1.5 text-[10.5px] text-st-sutil hover:text-red-300">
            ×
          </button>
        )}
      </div>
    </div>
  );
}

/* ───────────── trilha ───────────── */

function Trilha({ previa }: { previa: string | null }) {
  const trilha = useEditor((s) => s.projeto.trilha);
  const atualizar = useEditor((s) => s.atualizarProjeto);
  const sel = useSeletor('audio/*', false, (fs) => enviarTrilha(fs[0]));
  const url = urlDaTrilha(trilha);
  return (
    <div className="rounded-md bg-ui-painel2 p-2">
      {sel.input}
      <div className="flex items-center gap-1.5 text-[11px]">
        {url ? (
          <BotaoPrevia chave="trilha" url={url} cor="var(--acento2)" tocando={previa === 'trilha'} />
        ) : (
          <span className="text-st-apagado">
            <Icone nome="musica" />
          </span>
        )}
        <span className="truncate text-st-texto">{trilha.nome}</span>
        <button
          onClick={() => atualizar((p) => ({ ...p, trilha: { ...p.trilha, ducking: !p.trilha.ducking } }))}
          title="Abaixar a trilha quando a voz fala"
          className={`num ml-auto shrink-0 rounded px-1 text-[9px] ${trilha.ducking ? 'bg-ui-acento text-white' : 'bg-ui-fundo text-st-apagado'}`}
        >
          ducking
        </button>
      </div>
      <MiniEspectro ativo={!!url} />
      <Slider
        rotulo="Volume"
        valor={trilha.volumeDb}
        min={-40}
        max={0}
        onChange={(v) => atualizar((p) => ({ ...p, trilha: { ...p.trilha, volumeDb: v } }), 'trilha:volume')}
        formatar={(v) => `${v} dB`}
      />
      <div className="mt-1.5 flex gap-1 text-[10.5px]">
        <button onClick={sel.abrir} className="flex flex-1 items-center justify-center gap-1 rounded border border-ui-borda px-1.5 py-1 text-st-texto hover:bg-ui-fundo">
          <Icone nome="upload" className="h-3 w-3" /> {sel.ocupado ? 'Guardando…' : 'Trocar'}
        </button>
        <button onClick={trilhaPadrao} title="Voltar para a trilha lo-fi que vem com o app" className="rounded border border-ui-borda px-1.5 text-st-sutil hover:text-st-texto">
          padrão
        </button>
        <button onClick={semTrilha} title="Sem trilha" className="rounded border border-ui-borda px-1.5 text-st-sutil hover:text-st-texto">
          ×
        </button>
      </div>
    </div>
  );
}

function MiniEspectro({ ativo }: { ativo: boolean }) {
  const tocando = useEditor((s) => s.tocando) && ativo;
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
              opacity: tocando ? 0.9 : ativo ? 0.35 : 0.12,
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

/* ───────────── logo ───────────── */

function Logo() {
  const logo = useEditor((s) => s.projeto.logo);
  const modo = useEditor((s) => s.projeto.logoModo);
  const atualizar = useEditor((s) => s.atualizarProjeto);
  const src = useUrl(logo);
  const sel = useSeletor('image/*', false, (fs) => enviarLogo(fs[0]));
  return (
    <div className="flex items-center gap-2 rounded-md bg-ui-painel2 p-2">
      {sel.input}
      <button
        onClick={sel.abrir}
        title={logo ? 'Trocar a logo' : 'Enviar a logo (PNG com fundo transparente)'}
        className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded border border-dashed border-ui-borda bg-[repeating-conic-gradient(#ffffff10_0_25%,transparent_0_50%)] bg-[length:10px_10px] text-st-apagado hover:text-st-texto"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src ? <img src={src} alt="logo" className="h-full w-full object-contain p-0.5" /> : <Icone nome={sel.ocupado ? 'raio' : 'upload'} />}
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex gap-0.5">
          {(['canto', 'fim', 'oculto'] as const).map((m) => (
            <button
              key={m}
              disabled={!logo}
              onClick={() => atualizar((p) => ({ ...p, logoModo: m }))}
              className={`flex-1 rounded px-1 py-0.5 text-[10px] disabled:opacity-40 ${modo === m && logo ? 'bg-white/15 text-st-texto' : 'text-st-sutil hover:text-st-texto'}`}
            >
              {m}
            </button>
          ))}
        </div>
        <span className="truncate text-[10px] text-st-apagado">{logo ? (modo === 'canto' ? 'no canto o vídeo todo' : modo === 'fim' ? 'grande no fim' : 'escondida') : 'nenhuma logo'}</span>
      </div>
      {logo && (
        <button onClick={() => atualizar((p) => ({ ...p, logo: null }))} title="Tirar a logo" className="text-[11px] text-st-sutil hover:text-red-300">
          ×
        </button>
      )}
    </div>
  );
}

/* ───────────── faixa de miniaturas (modo Prisma) ───────────── */

export function BibliotecaFaixa({ className = '' }: { className?: string }) {
  const projeto = useEditor((s) => s.projeto);
  const cena = useCenaSelecionada();
  const personagens = usePersonagens();
  const aplicar = useAplicarPersonagem();
  const previa = usePrevia();
  const soltar = useSoltarArquivos();
  const geral = useSeletor('image/*,audio/*', true, enviarVarios);
  const trilha = projeto.trilha;

  return (
    <div className={`relative flex min-h-0 ${className}`} {...soltar.props}>
      {geral.input}
      <Painel titulo="Biblioteca" className="w-full" corpoClassName="overflow-x-auto">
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
          <FaixaEmojis />
          <div className="w-px shrink-0 bg-ui-borda" />
          {[
            ...categorias.map(([id, c]) => ({ id: somDaCategoria(id)?.id, nome: c.nome, cor: c.cor, url: somDaCategoria(id) ? urlDoSom(somDaCategoria(id)!.id, []) : null })),
            ...projeto.ativos.sons.map((s) => ({ id: s.id, nome: s.nome, cor: '#E2E8F0', url: s.url })),
          ].map((s) =>
            s.id ? (
              <div
                key={s.id}
                {...arrastarSom(s.id)}
                onDoubleClick={() => adicionarSomNoPlayhead(s.id!)}
                title={`${s.id} — clique no play para ouvir, arraste para a timeline ou dê dois cliques para pôr no playhead`}
                className="flex w-[78px] shrink-0 cursor-grab flex-col items-center justify-center gap-1.5 rounded-lg bg-ui-painel2 p-1.5 transition hover:-translate-y-0.5 active:cursor-grabbing"
              >
                <BotaoPrevia chave={s.id} url={s.url} cor={s.cor} tocando={previa === s.id} tamanho="h-8 w-8" />
                <span className="w-full truncate text-center text-[10px] text-st-sutil">{s.nome}</span>
              </div>
            ) : null,
          )}
          <div className="w-px shrink-0 bg-ui-borda" />
          <div className="flex w-[170px] shrink-0 flex-col justify-center rounded-lg bg-ui-painel2 p-2">
            <div className="mb-1 flex items-center gap-1 text-[10.5px] text-st-sutil">
              <span className="text-[#A3E635]">
                <Icone nome="mic" className="h-3 w-3" />
              </span>
              narração {projeto.narracao.arquivo ? '· áudio' : ''}
            </div>
            <Waveform audio={projeto.narracao.arquivo} palavras={projeto.narracao.palavras} duracao={duracaoTotal(projeto)} largura={152} altura={26} barra={2} />
          </div>
          <div className="flex w-[150px] shrink-0 flex-col justify-center gap-1 rounded-lg bg-ui-painel2 p-2">
            <div className="flex items-center gap-1 text-[10.5px] text-st-sutil">
              <BotaoPrevia chave="trilha" url={urlDaTrilha(trilha)} cor="var(--acento2)" tocando={previa === 'trilha'} />
              <span className="truncate">{trilha.nome}</span>
            </div>
            <div className="num text-[11px] text-st-texto">{trilha.volumeDb} dB</div>
          </div>
          <button
            onClick={geral.abrir}
            title="Enviar imagens (personagens) e áudios (efeitos) — ou solte os arquivos aqui"
            className="flex w-[78px] shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-ui-borda text-st-apagado hover:text-st-texto"
          >
            <Icone nome="upload" className="h-4 w-4" />
            <span className="text-[10px]">{geral.ocupado ? 'Guardando…' : 'Enviar'}</span>
          </button>
        </div>
      </Painel>
      <AvisoSoltar sobre={soltar.sobre} ocupado={soltar.ocupado} />
    </div>
  );
}
