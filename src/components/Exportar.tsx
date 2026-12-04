'use client';

import React, { useEffect, useState } from 'react';
import { duracaoTotal, FORMATOS } from '@/lib/schema';
import { timecode } from '@/lib/tempo';
import { useEditor } from '@/store/editor';
import {
  arquivosLocais,
  baixarPacote,
  fecharExportar,
  type Qualidade,
  renderizarNaNuvem,
  ROTULO_QUALIDADE,
  useExportar,
} from '@/store/exportar';
import { carregarServicos, useMontagem } from '@/store/montagem';
import { Icone } from './ui';

function Segmentos<T extends string | number>({ valor, opcoes, rotulo, aoMudar, desabilitado }: { valor: T; opcoes: readonly T[]; rotulo: (v: T) => string; aoMudar: (v: T) => void; desabilitado?: boolean }) {
  return (
    <div className="flex gap-1">
      {opcoes.map((o) => (
        <button
          key={String(o)}
          type="button"
          disabled={desabilitado}
          onClick={() => aoMudar(o)}
          aria-pressed={o === valor}
          className={`h-7 rounded-md border px-2.5 text-[11.5px] disabled:opacity-50 ${o === valor ? 'border-ui-acento bg-ui-acento text-white' : 'border-ui-borda text-st-sutil hover:bg-ui-painel2 hover:text-st-texto'}`}
        >
          {rotulo(o)}
        </button>
      ))}
    </div>
  );
}

/** Modal Exportar: MP4 na nuvem (Remotion Lambda) ou pacote para renderizar no computador. */
export function Exportar() {
  const { aberto, fase, progresso, mensagem, url, custo } = useExportar();
  const projeto = useEditor((s) => s.projeto);
  const servicos = useMontagem((s) => s.servicos);
  const [nome, setNome] = useState(projeto.nome);
  const [qualidade, setQualidade] = useState<Qualidade>('boa');
  const [fps, setFps] = useState(projeto.fps);
  const [baixando, setBaixando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    carregarServicos(true);
    setNome(useEditor.getState().projeto.nome);
    setFps(useEditor.getState().projeto.fps);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fecharExportar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [aberto]);

  if (!aberto) return null;
  const dur = duracaoTotal(projeto);
  const { largura, altura } = FORMATOS[projeto.formato];
  const locais = arquivosLocais(projeto);
  const ocupado = fase === 'enviando' || fase === 'renderizando';
  const nomeLimpo = nome.replace(/[^\w\-]+/g, '_') || 'comercial';
  const nuvemPossivel = !!servicos?.lambda && (!locais.length || !!servicos?.nuvem);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-sm" onClick={() => !ocupado && fecharExportar()}>
      <div
        role="dialog"
        aria-label="Exportar MP4"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-[520px] max-w-full flex-col overflow-hidden rounded-xl border border-ui-borda bg-ui-painel text-[12px] text-st-texto shadow-2xl"
      >
        <header className="flex items-center gap-2 border-b border-ui-borda px-4 py-3">
          <Icone nome="exportar" />
          <span className="truncate text-[13px] font-semibold">{ocupado ? `Exportando ${nomeLimpo}.mp4` : 'Exportar MP4'}</span>
          <button onClick={fecharExportar} disabled={ocupado} className="ml-auto text-[16px] leading-none text-st-sutil hover:text-st-texto disabled:opacity-30" aria-label="Fechar">
            ×
          </button>
        </header>

        <div className="flex flex-col gap-3.5 overflow-y-auto px-4 py-3.5">
          <label className="block">
            <span className="titulo-painel mb-1 block text-[10px] text-st-sutil">Nome do arquivo</span>
            <div className="flex items-center rounded-md border border-ui-borda bg-ui-fundo focus-within:border-ui-acento">
              <input
                aria-label="Nome do arquivo"
                value={nome}
                disabled={ocupado}
                onChange={(e) => setNome(e.target.value)}
                className="num h-8 min-w-0 flex-1 bg-transparent px-2.5 text-[12px] outline-none"
              />
              <span className="num pr-2.5 text-st-apagado">.mp4</span>
            </div>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="titulo-painel mb-1 block text-[10px] text-st-sutil">Qualidade</span>
              <Segmentos valor={qualidade} opcoes={['rapida', 'boa', 'maxima'] as const} rotulo={(q) => ROTULO_QUALIDADE[q]} aoMudar={setQualidade} desabilitado={ocupado} />
            </div>
            <div>
              <span className="titulo-painel mb-1 block text-[10px] text-st-sutil">Quadros por segundo</span>
              <Segmentos valor={fps} opcoes={[30, 60] as const} rotulo={(f) => `${f} fps`} aoMudar={setFps} desabilitado={ocupado} />
            </div>
          </div>
          <div className="num flex flex-wrap gap-1.5 text-[10.5px]" data-resumo-exportar>
            {[
              'H.264 + AAC',
              `${fps} fps`,
              `${largura}×${altura} · ${FORMATOS[projeto.formato].rotulo}`,
              timecode(Math.round(dur * fps), fps),
              `${projeto.cenas.length} cenas`,
              `${new Set(projeto.cenas.map((c) => c.personagem?.id).filter(Boolean)).size} personagens`,
              `${projeto.cenas.reduce((n, c) => n + c.sons.length, 0)} sons`,
              projeto.narracao.arquivo ? `voz ${projeto.narracao.voz ?? 'enviada'}` : 'sem voz gravada',
            ].map((x) => (
              <span key={x} className="rounded border border-ui-borda bg-ui-fundo px-1.5 py-0.5 text-st-sutil">
                {x}
              </span>
            ))}
          </div>
          <p className="-mt-1.5 text-[10.5px] text-st-apagado">Formato em Arquivo → Formato · trilha, voz e efeitos mixados no MP4.</p>

          {/* nuvem */}
          <section className="rounded-lg border border-ui-borda bg-ui-fundo p-3" data-exportar-nuvem>
            <div className="mb-1.5 flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${servicos?.lambda ? 'bg-[#A3E635]' : 'bg-st-apagado'}`} />
              <span className="font-semibold">Renderizar na nuvem</span>
              <span className="text-st-apagado">· Remotion Lambda</span>
            </div>
            {!servicos ? (
              <p className="text-st-apagado">verificando…</p>
            ) : !servicos.lambda ? (
              <p className="text-[11.5px] leading-relaxed text-st-sutil">
                Não configurado. Na Vercel, cadastre <code className="num text-st-texto">REMOTION_AWS_ACCESS_KEY_ID</code>,{' '}
                <code className="num text-st-texto">REMOTION_AWS_SECRET_ACCESS_KEY</code>, <code className="num text-st-texto">REMOTION_LAMBDA_FUNCTION</code> e{' '}
                <code className="num text-st-texto">REMOTION_SERVE_URL</code> (passo a passo no README). Enquanto isso, use o pacote abaixo.
              </p>
            ) : (
              <>
                {locais.length > 0 && (
                  <p className={`mb-2 text-[11.5px] ${servicos.nuvem ? 'text-st-sutil' : 'text-[#FCA5A5]'}`}>
                    {locais.length} arquivo(s) estão só neste navegador.{' '}
                    {servicos.nuvem ? 'Eles sobem para o Vercel Blob antes de renderizar.' : 'Configure o Vercel Blob (BLOB_READ_WRITE_TOKEN) para renderizar na nuvem.'}
                  </p>
                )}
                {fase === 'parado' || fase === 'erro' ? (
                  <button
                    onClick={() => renderizarNaNuvem(nomeLimpo, qualidade, fps, !!servicos.nuvem)}
                    disabled={!nuvemPossivel}
                    className="flex h-8 items-center gap-1.5 rounded-md bg-ui-acento px-3.5 font-semibold text-white hover:brightness-110 disabled:opacity-40"
                  >
                    <Icone nome="raio" /> Renderizar MP4
                  </button>
                ) : (
                  <div data-progresso-render>
                    <div className="mb-1 flex text-[11.5px]">
                      <span>{mensagem}</span>
                      <span className="num ml-auto text-st-sutil">{Math.round(progresso * 100)}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-ui-painel2">
                      <div className="h-full rounded-full bg-ui-acento transition-[width] duration-500" style={{ width: `${progresso * 100}%` }} />
                    </div>
                    {fase === 'pronto' && url && (
                      <a href={url} download={`${nomeLimpo}.mp4`} className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-md bg-[#A3E635] px-3.5 font-semibold text-black hover:brightness-110">
                        <Icone nome="exportar" /> Baixar {nomeLimpo}.mp4
                      </a>
                    )}
                    {custo && <span className="num ml-2 text-[10.5px] text-st-apagado">custo aprox. {custo}</span>}
                  </div>
                )}
                {fase === 'erro' && <p className="mt-2 text-[11.5px] text-[#FCA5A5]">Falhou: {mensagem}</p>}
              </>
            )}
          </section>

          {/* computador */}
          <section className="rounded-lg border border-ui-borda bg-ui-fundo p-3">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22D3EE]" />
              <span className="font-semibold">Renderizar no seu computador</span>
            </div>
            <p className="mb-2 text-[11.5px] leading-relaxed text-st-sutil">
              Baixe o pacote (o projeto com os arquivos embutidos) e rode na pasta do projeto:
              <code className="num mt-1 block rounded bg-ui-painel2 px-2 py-1 text-[11px] text-st-texto">npm run render -- {nomeLimpo}.pacote.json</code>
            </p>
            <button
              onClick={async () => {
                setBaixando(true);
                try {
                  await baixarPacote(nomeLimpo, qualidade, fps);
                } finally {
                  setBaixando(false);
                }
              }}
              disabled={baixando}
              className="flex h-8 items-center gap-1.5 rounded-md border border-ui-borda px-3 hover:bg-ui-painel2 disabled:opacity-50"
            >
              <Icone nome="exportar" /> {baixando ? 'Preparando…' : 'Baixar pacote'}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
