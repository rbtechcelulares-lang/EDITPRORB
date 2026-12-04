'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  atualizarSom,
  definirJanela,
  moverCena,
  moverJanela,
  redimensionarCena,
} from '@/lib/operacoes';
import {
  dimensoes,
  duracaoTotal,
  type ElementoComJanela,
  janelaEfetiva,
  palavrasDoTexto,
  type Projeto,
  textoSemMarcas,
  totalQuadros,
} from '@/lib/schema';
import { aceitaArrasto, TIPO_ARRASTO_PERSONAGEM, TIPO_ARRASTO_SOM } from '@/lib/arrasto';
import { corDoSom, SONS } from '@/lib/sons';
import { timecode } from '@/lib/tempo';
import { adicionarSomEm, alternarPlay, aplicarPersonagem, buscar, removerSelecao } from '@/store/acoes';
import { type CamadaId, useEditor } from '@/store/editor';
import { CursoresTimeline } from './Cursores';
import { Miniatura } from './Miniatura';
import { Icone } from './ui';
import { Waveform } from './Waveform';

const ROTULO_W = 132;
const REGUA_H = 22;
const RESPIRO = 28; // espaço depois do fim
const IMA_PX = 7; // distância do encaixe


const TRILHAS: { id: string; nome: string; cor: string; altura: number; camada: CamadaId | null }[] = [
  { id: 'cenas', nome: 'Cenas', cor: '#8B5CF6', altura: 36, camada: null },
  { id: 'personagem', nome: 'Personagens', cor: '#F472B6', altura: 26, camada: 'personagem' },
  { id: 'texto', nome: 'Texto', cor: '#FACC15', altura: 26, camada: 'texto' },
  { id: 'interface', nome: 'Interface', cor: '#22D3EE', altura: 26, camada: 'interface' },
  { id: 'efeitos', nome: 'Efeitos', cor: '#FB923C', altura: 24, camada: 'som' },
  { id: 'voz', nome: 'Voz', cor: '#A3E635', altura: 36, camada: null },
];

/** topo de cada trilha dentro da área rolável (para os cursores dos agentes) */
const TOPOS = Object.fromEntries(
  TRILHAS.map((t, i) => [t.id, { topo: REGUA_H + TRILHAS.slice(0, i).reduce((s, x) => s + x.altura, 0), altura: t.altura }]),
) as Record<'cenas' | 'personagem' | 'texto' | 'interface' | 'efeitos' | 'voz', { topo: number; altura: number }>;

/* ───────────── arrasto e ímã ───────────── */

/** Começa um arrasto com o mouse. `aoMover` recebe o deslocamento em px desde o início. */
function arrastar(
  e: React.PointerEvent,
  aoMover: (dx: number, ev: PointerEvent) => void,
  aoSoltar?: (moveu: boolean) => void,
) {
  if (e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  const x0 = e.clientX;
  let moveu = false;
  const mover = (ev: PointerEvent) => {
    const dx = ev.clientX - x0;
    if (!moveu && Math.abs(dx) < 3) return;
    moveu = true;
    aoMover(dx, ev);
  };
  const soltar = () => {
    window.removeEventListener('pointermove', mover);
    window.removeEventListener('pointerup', soltar);
    document.body.style.cursor = '';
    aoSoltar?.(moveu);
  };
  window.addEventListener('pointermove', mover);
  window.addEventListener('pointerup', soltar);
}

/** Pontos onde o tempo "gruda": palavras da voz, playhead, bordas das cenas. */
function pontosDeIma(p: Projeto, frame: number, ignorarCena?: string): number[] {
  const pts = [0, frame / p.fps];
  for (const w of p.narracao.palavras) pts.push(w.inicio, w.fim);
  for (const c of p.cenas) if (c.id !== ignorarCena) pts.push(c.em, c.em + c.dura);
  return pts;
}

function encaixar(t: number, pontos: number[], pps: number, livre: boolean): { t: number; guia: number | null } {
  if (livre) return { t, guia: null };
  let melhor: number | null = null;
  let dist = IMA_PX;
  for (const a of pontos) {
    const d = Math.abs(a - t) * pps;
    if (d < dist) {
      dist = d;
      melhor = a;
    }
  }
  return melhor === null ? { t, guia: null } : { t: melhor, guia: melhor };
}

/* ───────────── timeline ───────────── */

/** Timeline: régua, playhead e 6 trilhas. Clipes arrastáveis e redimensionáveis, zoom com Ctrl+rolagem. */
export function Timeline({ className = '' }: { className?: string }) {
  const projeto = useEditor((s) => s.projeto);
  const cenaSel = useEditor((s) => s.cenaSelecionadaId);
  const selecao = useEditor((s) => s.selecao);
  const zoom = useEditor((s) => s.zoomTimeline);
  const travadas = useEditor((s) => s.travadas);
  const ocultas = useEditor((s) => s.ocultas);
  const area = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(800);
  const [guia, setGuia] = useState<number | null>(null);
  const [soltarEm, setSoltarEm] = useState<number | null>(null);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setLargura(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const dur = Math.max(1, duracaoTotal(projeto));
  const fps = projeto.fps;
  const ppsAjuste = Math.max(8, (largura - RESPIRO) / dur);
  const pps = ppsAjuste * zoom; // pixels por segundo
  const ppsRef = useRef(pps);
  ppsRef.current = pps;
  const larguraConteudo = dur * pps + RESPIRO;
  const { largura: W, altura: H } = dimensoes(projeto);

  // zoom mantendo fixo o ponto sob o mouse (ou o playhead)
  const ancora = useRef<{ t: number; x: number } | null>(null);
  useLayoutEffect(() => {
    const el = area.current;
    if (el && ancora.current) {
      el.scrollLeft = Math.max(0, ancora.current.t * pps - ancora.current.x);
      ancora.current = null;
    }
  }, [pps]);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const aoRolar = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left;
      ancora.current = { t: (x + el.scrollLeft) / ppsRef.current, x };
      const s = useEditor.getState();
      s.setZoomTimeline(s.zoomTimeline * Math.exp(-e.deltaY * 0.0025));
    };
    el.addEventListener('wheel', aoRolar, { passive: false });
    return () => el.removeEventListener('wheel', aoRolar);
  }, []);

  function zoomNoPlayhead(fator: number) {
    const el = area.current;
    const s = useEditor.getState();
    if (el) {
      const t = s.frame / fps;
      ancora.current = { t, x: Math.min(el.clientWidth - 40, Math.max(40, t * pps - el.scrollLeft)) };
    }
    s.setZoomTimeline(fator === 0 ? 1 : s.zoomTimeline * fator);
  }

  function tempoNoMouse(clientX: number) {
    const el = area.current!;
    const r = el.getBoundingClientRect();
    return Math.min(dur, Math.max(0, (clientX - r.left + el.scrollLeft) / pps));
  }

  /** clicar/arrastar na régua ou no fundo das trilhas move o playhead */
  function aoApertarFundo(e: React.PointerEvent) {
    if (e.button !== 0) return;
    useEditor.getState().selecionar(null);
    buscar(tempoNoMouse(e.clientX) * fps);
    const mover = (ev: PointerEvent) => buscar(tempoNoMouse(ev.clientX) * fps);
    const soltar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
  }

  /* ── gestos nos clipes ── */

  const gesto = () => `gesto:${Date.now()}:${Math.random()}`;

  function gestoCena(e: React.PointerEvent, id: string, parte: 'corpo' | 'inicio' | 'fim') {
    const s = useEditor.getState();
    const base = s.projeto;
    const c = base.cenas.find((x) => x.id === id)!;
    s.selecionar({ tipo: 'clipe', trilha: 'cenas', cenaId: id });
    const chave = gesto();
    const pontos = pontosDeIma(base, s.frame, id);
    arrastar(
      e,
      (dx, ev) => {
        const dt = dx / pps;
        let novo = base;
        let g: number | null = null;
        if (parte === 'corpo') {
          const a = encaixar(c.em + dt, pontos, pps, ev.altKey);
          const b = encaixar(c.em + c.dura + dt, pontos, pps, ev.altKey);
          const usarFim = b.guia !== null && (a.guia === null || Math.abs(b.t - (c.em + c.dura + dt)) < Math.abs(a.t - (c.em + dt)));
          const em = usarFim ? b.t - c.dura : a.t;
          g = usarFim ? b.guia : a.guia;
          novo = moverCena(base, id, em);
        } else {
          const borda = parte === 'inicio' ? c.em : c.em + c.dura;
          const r = encaixar(borda + dt, pontos, pps, ev.altKey);
          g = r.guia;
          novo = redimensionarCena(base, id, parte, r.t);
        }
        setGuia(g);
        useEditor.getState().alterar(() => novo, { origem: 'timeline', chave });
      },
      (moveu) => {
        setGuia(null);
        if (!moveu && parte === 'corpo') buscar(c.em * fps);
      },
    );
  }

  function gestoJanela(e: React.PointerEvent, id: string, el: ElementoComJanela, parte: 'corpo' | 'inicio' | 'fim') {
    const s = useEditor.getState();
    const base = s.projeto;
    const c = base.cenas.find((x) => x.id === id)!;
    const j = janelaEfetiva(c, el);
    s.selecionar({ tipo: 'clipe', trilha: el, cenaId: id });
    if (s.travadas.includes(el)) {
      e.stopPropagation();
      return buscar((c.em + j.de) * fps);
    }
    const chave = gesto();
    const pontos = pontosDeIma(base, s.frame);
    arrastar(
      e,
      (dx, ev) => {
        const dt = dx / pps;
        let novo = base;
        let g: number | null = null;
        if (parte === 'corpo') {
          const r = encaixar(c.em + j.de + dt, pontos, pps, ev.altKey);
          g = r.guia;
          novo = moverJanela(base, id, el, r.t - c.em);
        } else if (parte === 'inicio') {
          const r = encaixar(c.em + j.de + dt, pontos, pps, ev.altKey);
          g = r.guia;
          novo = definirJanela(base, id, el, r.t - c.em, j.ate);
        } else {
          const r = encaixar(c.em + j.ate + dt, pontos, pps, ev.altKey);
          g = r.guia;
          novo = definirJanela(base, id, el, j.de, r.t - c.em);
        }
        setGuia(g);
        useEditor.getState().alterar(() => novo, { origem: 'timeline', chave });
      },
      (moveu) => {
        setGuia(null);
        if (!moveu) buscar((c.em + j.de) * fps);
      },
    );
  }

  function gestoSom(e: React.PointerEvent, cenaId: string, indice: number) {
    const s = useEditor.getState();
    const base = s.projeto;
    const som = base.cenas.find((c) => c.id === cenaId)!.sons[indice];
    s.selecionar({ tipo: 'som', cenaId, indice });
    if (s.travadas.includes('som')) return e.stopPropagation();
    const chave = gesto();
    const pontos = pontosDeIma(base, s.frame);
    arrastar(
      e,
      (dx, ev) => {
        const r = encaixar(som.tempo + dx / pps, pontos, pps, ev.altKey);
        setGuia(r.guia);
        const res = atualizarSom(base, { cenaId, indice }, { tempo: r.t });
        const st = useEditor.getState();
        st.alterar(() => res.projeto, { origem: 'timeline', chave });
        if (res.local) st.selecionar({ tipo: 'som', ...res.local });
      },
      () => setGuia(null),
    );
  }

  /* ── soltar da biblioteca ── */

  function aoSoltar(e: React.DragEvent) {
    e.preventDefault();
    setSoltarEm(null);
    const s = useEditor.getState();
    const t = encaixar(tempoNoMouse(e.clientX), pontosDeIma(s.projeto, s.frame), pps, e.altKey).t;
    const som = e.dataTransfer.getData(TIPO_ARRASTO_SOM);
    const pers = e.dataTransfer.getData(TIPO_ARRASTO_PERSONAGEM);
    if (som) adicionarSomEm(som, t);
    else if (pers) {
      const c = s.projeto.cenas.find((x) => t >= x.em && t < x.em + x.dura) ?? s.projeto.cenas[s.projeto.cenas.length - 1];
      if (c) aplicarPersonagem(c.id, pers);
    }
  }

  const passoMenor = pps > 600 ? 0.05 : pps > 140 ? 0.1 : pps > 70 ? 0.25 : 0.5;
  const passoRotulo = pps > 40 ? 1 : pps > 18 ? 2 : 5;
  const ticks: number[] = [];
  for (let t = 0; t <= dur + 1e-6; t += passoMenor) ticks.push(Math.round(t * 1000) / 1000);

  const sel = selecao;
  const selClipe = (trilha: string, cenaId: string) => sel?.tipo === 'clipe' && sel.trilha === trilha && sel.cenaId === cenaId;

  return (
    <section className={`flex min-h-0 flex-col overflow-hidden rounded-lg border border-ui-borda bg-ui-painel ${className}`}>
      {/* barra de controle */}
      <header className="flex h-9 shrink-0 items-center gap-3 border-b border-ui-borda px-3">
        <BotaoPlay />
        <BotaoMudo />
        <Timecodes total={totalQuadros(projeto)} fps={fps} />
        <StatusTimeline />
        <Inspetor />
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden truncate text-[10.5px] text-st-apagado 2xl:block">
            cenas presas à voz · <span className="num">{W}×{H}</span> · <span className="num">{fps} fps</span>
          </span>
          <div className="flex items-center rounded-md border border-ui-borda">
            <button onClick={() => zoomNoPlayhead(1 / 1.5)} title="Afastar (−)" className="grid h-6 w-6 place-items-center text-st-sutil hover:text-st-texto">
              −
            </button>
            <button onClick={() => zoomNoPlayhead(0)} title="Timeline inteira (0)" className="num h-6 min-w-[44px] border-x border-ui-borda px-1 text-[10px] text-st-sutil hover:text-st-texto">
              {Math.round(zoom * 100)}%
            </button>
            <button onClick={() => zoomNoPlayhead(1.5)} title="Aproximar (+) · ou Ctrl + rolagem" className="grid h-6 w-6 place-items-center text-st-sutil hover:text-st-texto">
              +
            </button>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* rótulos das trilhas */}
        <div className="shrink-0 border-r border-ui-borda" style={{ width: ROTULO_W }}>
          <div style={{ height: REGUA_H }} className="border-b border-ui-borda" />
          {TRILHAS.map((t) => (
            <RotuloTrilha key={t.id} trilha={t} oculta={!!t.camada && ocultas.includes(t.camada)} travada={!!t.camada && travadas.includes(t.camada)} />
          ))}
        </div>

        {/* área rolável */}
        <div
          ref={area}
          data-area-timeline
          className="relative min-w-0 flex-1 overflow-x-auto overflow-y-hidden"
          onDragOver={(e) => {
            if (!aceitaArrasto(e)) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            setSoltarEm(tempoNoMouse(e.clientX));
          }}
          onDragLeave={() => setSoltarEm(null)}
          onDrop={aoSoltar}
        >
          <div className="relative select-none" style={{ width: larguraConteudo }}>
            {/* régua */}
            <div className="relative cursor-ew-resize border-b border-ui-borda bg-ui-painel2" style={{ height: REGUA_H }} onPointerDown={aoApertarFundo} data-regua>
              {ticks.map((t) => {
                const inteiro = Math.abs(t - Math.round(t)) < 1e-6;
                const rotulo = inteiro && Math.round(t) % passoRotulo === 0;
                return (
                  <div key={t} className="absolute bottom-0" style={{ left: t * pps }}>
                    <div className="w-px bg-st-apagado" style={{ height: inteiro ? 8 : 4, opacity: inteiro ? 0.9 : 0.45 }} />
                    {rotulo && <span className="num absolute -top-[13px] left-1 text-[9.5px] text-st-apagado">{Math.round(t)}s</span>}
                  </div>
                );
              })}
            </div>

            {/* trilhas */}
            <div onPointerDown={aoApertarFundo}>
              {/* CENAS */}
              <Linha altura={TRILHAS[0].altura}>
                {projeto.cenas.map((c) => (
                  <Clipe
                    key={c.id}
                    em={c.em}
                    dura={c.dura}
                    pps={pps}
                    cor="#8B5CF6"
                    ativo={c.id === cenaSel}
                    selecionado={selClipe('cenas', c.id)}
                    onCorpo={(e) => gestoCena(e, c.id, 'corpo')}
                    onInicio={(e) => gestoCena(e, c.id, 'inicio')}
                    onFim={(e) => gestoCena(e, c.id, 'fim')}
                    dataId={`cenas:${c.id}`}
                    rotulo={`${c.id} · ${c.nome}`}
                  >
                    {c.personagem && <Miniatura id={c.personagem.id} estado={c.personagem.estado} projeto={projeto} className="h-6 w-6" />}
                    <span className="truncate font-semibold text-white">
                      <span className="num text-[#C4B5FD]">{c.id}</span> · {c.nome}
                    </span>
                    <span className="num ml-auto shrink-0 pl-1 text-[9.5px] text-[#C4B5FD]/70">{c.dura.toFixed(2)}s</span>
                  </Clipe>
                ))}
              </Linha>
              {/* PERSONAGENS · TEXTO · INTERFACE */}
              {(['personagem', 'texto', 'interface'] as const).map((el, k) => {
                const t = TRILHAS[k + 1];
                const oculto = ocultas.includes(el);
                const travado = travadas.includes(el);
                return (
                  <Linha key={el} altura={t.altura} travada={travado}>
                    {projeto.cenas.map((c) => {
                      const tem = el === 'personagem' ? !!c.personagem : el === 'texto' ? !!c.texto : !!c.interface;
                      if (!tem) return null;
                      const j = janelaEfetiva(c, el);
                      return (
                        <Clipe
                          key={c.id}
                          em={c.em + j.de}
                          dura={j.ate - j.de}
                          pps={pps}
                          cor={t.cor}
                          ativo={c.id === cenaSel}
                          selecionado={selClipe(el, c.id)}
                          oculto={oculto}
                          travado={travado}
                          onCorpo={(e) => gestoJanela(e, c.id, el, 'corpo')}
                          onInicio={(e) => gestoJanela(e, c.id, el, 'inicio')}
                          onFim={(e) => gestoJanela(e, c.id, el, 'fim')}
                          dataId={`${el}:${c.id}`}
                          rotulo={el === 'texto' ? textoSemMarcas(c.texto) : el === 'interface' ? c.interface ?? '' : `${c.personagem?.id} · ${c.personagem?.estado}`}
                        >
                          {el === 'personagem' && (
                            <span className="truncate text-[#FBCFE8]">
                              {c.personagem!.id} <span className="opacity-60">· {c.personagem!.estado}</span>
                            </span>
                          )}
                          {el === 'texto' && (
                            <span className="truncate text-[#FEF08A]">
                              {palavrasDoTexto(c.texto).map((p, i) => (
                                <span key={i} className={p.destaque ? 'font-bold text-white underline' : ''}>
                                  {p.palavra}{' '}
                                </span>
                              ))}
                            </span>
                          )}
                          {el === 'interface' && <span className="num truncate text-[#A5F3FC]">{c.interface}</span>}
                        </Clipe>
                      );
                    })}
                  </Linha>
                );
              })}
              {/* EFEITOS */}
              <Linha altura={TRILHAS[4].altura} travada={travadas.includes('som')}>
                {projeto.cenas.flatMap((c) =>
                  c.sons.map((s, i) => {
                    const cor = corDoSom(s.nome);
                    const info = SONS.find((x) => x.id === s.nome);
                    const escolhido = sel?.tipo === 'som' && sel.cenaId === c.id && sel.indice === i;
                    return (
                      <div
                        key={`${c.id}-${i}`}
                        onPointerDown={(e) => gestoSom(e, c.id, i)}
                        data-som={`${c.id}:${i}`}
                        className={`absolute top-1/2 flex -translate-y-1/2 cursor-grab items-center gap-1 rounded px-0.5 active:cursor-grabbing ${
                          escolhido ? 'bg-white/10 ring-1 ring-white/70' : ''
                        } ${ocultas.includes('som') ? 'opacity-30' : ''}`}
                        style={{ left: s.tempo * pps - 7 }}
                        title={`${s.nome} @ ${s.tempo.toFixed(2)}s${s.volumeDb ? ` · ${s.volumeDb} dB` : ''} — arraste para mover`}
                      >
                        <span className="h-2.5 w-2.5 rotate-45 rounded-[2px]" style={{ background: cor, boxShadow: `0 0 8px ${cor}88` }} />
                        {pps > 60 && <span className="num whitespace-nowrap text-[9px] text-st-sutil">{info?.categoria ?? s.nome}</span>}
                      </div>
                    );
                  }),
                )}
              </Linha>
              {/* VOZ */}
              <Linha altura={TRILHAS[5].altura}>
                <div className="absolute inset-y-0 left-0 flex items-center">
                  <Waveform audio={projeto.narracao.arquivo} palavras={projeto.narracao.palavras} duracao={dur} largura={Math.round(dur * pps)} altura={TRILHAS[5].altura - 8} barra={3} />
                </div>
                {pps > 90 &&
                  projeto.narracao.palavras.map((w, i) => (
                    <span key={i} className="pointer-events-none absolute top-0 text-[8.5px] text-[#A3E635]/60" style={{ left: w.inicio * pps + 2 }}>
                      {w.palavra}
                    </span>
                  ))}
              </Linha>
            </div>

            {/* divisões de cena atravessando as trilhas */}
            {projeto.cenas.slice(1).map((c) => (
              <div key={c.id} className="pointer-events-none absolute bottom-0 w-px bg-white/[0.06]" style={{ left: c.em * pps, top: REGUA_H }} />
            ))}

            {guia !== null && (
              <div className="pointer-events-none absolute bottom-0 top-0 z-20 w-px bg-[#FACC15] shadow-[0_0_6px_#FACC15]" style={{ left: guia * pps }} />
            )}
            {soltarEm !== null && (
              <div className="pointer-events-none absolute bottom-0 top-0 z-20 w-0.5 bg-[#22D3EE]" style={{ left: soltarEm * pps }} />
            )}

            <CursoresTimeline pps={pps} topos={TOPOS} />
            <Playhead pps={pps} fps={fps} area={area} />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────── peças ───────────── */

function RotuloTrilha({ trilha, oculta, travada }: { trilha: (typeof TRILHAS)[number]; oculta: boolean; travada: boolean }) {
  const s = useEditor.getState;
  const fixo = oculta || travada;
  return (
    <div className="group relative flex items-center gap-2 border-b border-ui-borda px-3" style={{ height: trilha.altura }}>
      <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: trilha.cor, opacity: oculta ? 0.35 : 1 }} />
      <span className={`titulo-painel truncate text-[9.5px] ${oculta ? 'text-st-apagado line-through' : 'text-st-sutil'}`}>{trilha.nome}</span>
      {trilha.camada && (
        <span
          className={`absolute inset-y-0 right-0 items-center gap-1.5 bg-gradient-to-l from-[var(--painel)] from-70% pl-4 pr-2 ${fixo ? 'flex' : 'hidden group-hover:flex'}`}
        >
          <button
            title={oculta ? 'Mostrar no preview' : 'Esconder no preview'}
            onClick={() => s().alternarOculta(trilha.camada!)}
            className={oculta ? 'text-[#FACC15]' : 'hidden text-st-apagado hover:text-st-texto group-hover:block'}
          >
            <Icone nome="olho" className="h-3 w-3" />
          </button>
          <button
            title={travada ? 'Destravar' : 'Travar (não deixa arrastar)'}
            onClick={() => s().alternarTravada(trilha.camada!)}
            className={travada ? 'text-[#FACC15]' : 'hidden text-st-apagado hover:text-st-texto group-hover:block'}
          >
            <Icone nome="cadeado" className="h-3 w-3" />
          </button>
        </span>
      )}
    </div>
  );
}

function Linha({ altura, travada, children }: { altura: number; travada?: boolean; children: React.ReactNode }) {
  return (
    <div
      className="relative border-b border-ui-borda"
      style={{
        height: altura,
        backgroundImage: travada ? 'repeating-linear-gradient(135deg, rgba(255,255,255,0.025) 0 6px, transparent 6px 12px)' : undefined,
      }}
    >
      {children}
    </div>
  );
}

function Clipe({
  em,
  dura,
  pps,
  cor,
  ativo,
  selecionado,
  oculto,
  travado,
  onCorpo,
  onInicio,
  onFim,
  rotulo,
  dataId,
  children,
}: {
  em: number;
  dura: number;
  pps: number;
  cor: string;
  ativo: boolean;
  selecionado: boolean;
  oculto?: boolean;
  travado?: boolean;
  onCorpo: (e: React.PointerEvent) => void;
  onInicio: (e: React.PointerEvent) => void;
  onFim: (e: React.PointerEvent) => void;
  rotulo: string;
  dataId: string;
  children: React.ReactNode;
}) {
  const w = Math.max(6, dura * pps - 2);
  return (
    <div
      onPointerDown={onCorpo}
      data-clipe={dataId}
      title={`${rotulo}${travado ? ' (travado)' : ' — arraste para mover, puxe as bordas para ajustar'}`}
      className={`group absolute inset-y-[3px] flex items-center gap-1.5 overflow-hidden rounded-[5px] px-1.5 text-left text-[10.5px] transition-[filter] hover:brightness-125 ${
        travado ? 'cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'
      } ${oculto ? 'opacity-35' : ''}`}
      style={{
        left: em * pps + 1,
        width: w,
        background: `linear-gradient(180deg, ${cor}40, ${cor}26)`,
        boxShadow: selecionado
          ? `inset 0 0 0 1.5px #fff, 0 0 14px ${cor}88`
          : ativo
            ? `inset 0 0 0 1.5px ${cor}, 0 0 12px ${cor}55`
            : `inset 0 0 0 1px ${cor}66`,
      }}
    >
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: cor }} />
      {children}
      {!travado && w > 18 && (
        <>
          <span
            onPointerDown={onInicio}
            data-borda="inicio"
            className="absolute inset-y-0 left-0 z-10 w-[7px] cursor-ew-resize opacity-0 transition group-hover:opacity-100"
            style={{ background: `linear-gradient(90deg, ${cor}, transparent)` }}
          />
          <span
            onPointerDown={onFim}
            data-borda="fim"
            className="absolute inset-y-0 right-0 z-10 w-[7px] cursor-ew-resize opacity-0 transition group-hover:opacity-100"
            style={{ background: `linear-gradient(270deg, ${cor}, transparent)` }}
          />
        </>
      )}
    </div>
  );
}

function Playhead({ pps, fps, area }: { pps: number; fps: number; area: React.RefObject<HTMLDivElement> }) {
  const frame = useEditor((s) => s.frame);
  const tocando = useEditor((s) => s.tocando);
  const x = (frame / fps) * pps;

  // tocando com zoom: a timeline acompanha o playhead
  useEffect(() => {
    const el = area.current;
    if (!el || !tocando) return;
    if (x < el.scrollLeft + 20 || x > el.scrollLeft + el.clientWidth - 40) el.scrollLeft = Math.max(0, x - 60);
  }, [x, tocando, area]);

  return (
    <div className="pointer-events-none absolute bottom-0 top-0 z-10" style={{ left: x }}>
      <div className="absolute -left-[5px] top-[6px] h-0 w-0 border-x-[5px] border-t-[7px] border-x-transparent border-t-white" />
      <div className="absolute bottom-0 top-[6px] w-px -translate-x-1/2 bg-white shadow-[0_0_6px_rgba(255,255,255,0.6)]" />
    </div>
  );
}

/** Mostra o que está selecionado e permite trocar o som, o volume ou apagar. */
function Inspetor() {
  const sel = useEditor((s) => s.selecao);
  const projeto = useEditor((s) => s.projeto);
  if (!sel) return null;

  if (sel.tipo === 'som') {
    const som = projeto.cenas.find((c) => c.id === sel.cenaId)?.sons[sel.indice];
    if (!som) return null;
    const mudar = (patch: { nome?: string; volumeDb?: number }) => {
      const s = useEditor.getState();
      const r = atualizarSom(s.projeto, sel, patch);
      s.alterar(() => r.projeto, { origem: 'timeline', chave: `som:${sel.cenaId}:${sel.indice}:${Object.keys(patch)[0]}` });
      if (r.local) s.selecionar({ tipo: 'som', ...r.local });
    };
    return (
      <div className="flex items-center gap-1.5 rounded-md border border-ui-borda bg-ui-painel2 py-0.5 pl-2 pr-1 text-[11px]">
        <span className="h-2 w-2 rotate-45 rounded-[1px]" style={{ background: corDoSom(som.nome) }} />
        <select
          value={som.nome}
          onChange={(e) => mudar({ nome: e.target.value })}
          className="num cursor-pointer bg-transparent text-[11px] text-st-texto outline-none"
          title="Trocar o som"
        >
          {!SONS.some((s) => s.id === som.nome) && !projeto.ativos.sons.some((s) => s.id === som.nome) && <option value={som.nome}>{som.nome}</option>}
          {SONS.map((s) => (
            <option key={s.id} value={s.id} className="bg-[#181524]">
              {s.id}
            </option>
          ))}
          {projeto.ativos.sons.map((s) => (
            <option key={s.id} value={s.id} className="bg-[#181524]">
              {s.nome} (enviado)
            </option>
          ))}
        </select>
        <span className="num text-st-apagado">@ {som.tempo.toFixed(2)}s</span>
        <label className="flex items-center gap-1 text-st-sutil" title="Volume do efeito">
          <input
            type="number"
            min={-30}
            max={6}
            step={1}
            value={som.volumeDb}
            onChange={(e) => mudar({ volumeDb: Number(e.target.value) })}
            className="num w-10 rounded bg-ui-fundo px-1 text-right text-[11px] text-st-texto outline-none"
          />
          dB
        </label>
        <button onClick={removerSelecao} title="Apagar (Delete)" className="grid h-5 w-5 place-items-center rounded text-st-sutil hover:bg-red-500/20 hover:text-red-300">
          ×
        </button>
      </div>
    );
  }

  const nomes: Record<string, string> = { cenas: 'cena', personagem: 'personagem', texto: 'texto', interface: 'interface' };
  return (
    <div className="flex items-center gap-1.5 rounded-md border border-ui-borda bg-ui-painel2 py-0.5 pl-2 pr-1 text-[11px] text-st-sutil">
      <span className="num text-st-texto">{sel.cenaId}</span> · {nomes[sel.trilha]}
      <button
        onClick={removerSelecao}
        title={sel.trilha === 'cenas' ? 'Excluir a cena (a anterior cobre o tempo dela) — Delete' : `Tirar o ${nomes[sel.trilha]} da cena — Delete`}
        className="grid h-5 w-5 place-items-center rounded hover:bg-red-500/20 hover:text-red-300"
      >
        ×
      </button>
    </div>
  );
}

function BotaoPlay() {
  const tocando = useEditor((s) => s.tocando);
  return (
    <button onClick={alternarPlay} title="Play/pause (espaço) · J/K/L" className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white text-black transition hover:scale-105">
      <Icone nome={tocando ? 'pause' : 'play'} className="h-3 w-3" />
    </button>
  );
}

function BotaoMudo() {
  const mudo = useEditor((s) => s.mudo);
  return (
    <button
      onClick={() => useEditor.getState().setMudo(!mudo)}
      title={mudo ? 'Ligar o som do preview' : 'Tirar o som do preview'}
      aria-pressed={mudo}
      className={`relative grid h-6 w-6 shrink-0 place-items-center rounded-full ${mudo ? 'text-st-apagado' : 'text-st-sutil hover:text-st-texto'}`}
    >
      <Icone nome="som" className="h-3.5 w-3.5" />
      {mudo && <span className="absolute h-px w-4 rotate-45 bg-current" />}
    </button>
  );
}

function Timecodes({ total, fps }: { total: number; fps: number }) {
  const frame = useEditor((s) => s.frame);
  return (
    <span className="num shrink-0 text-[12px] text-st-texto">
      {timecode(frame, fps)}
      <span className="text-st-apagado"> / {timecode(total, fps)}</span>
    </span>
  );
}

function StatusTimeline() {
  const tocando = useEditor((s) => s.tocando);
  const status = useEditor((s) => s.status);
  const velocidade = useEditor((s) => s.velocidade);
  let texto = 'PAUSADO';
  let cor = '#5B5674';
  let vel: string | null = null;
  if (status === 'montando') {
    texto = '12 AGENTES · ANIMANDO';
    cor = '#A3E635';
  } else if (status === 'exportando') {
    texto = 'EXPORTANDO';
    cor = '#FB923C';
  } else if (tocando) {
    texto = 'TOCANDO ·';
    vel = `${velocidade < 0 ? '−' : ''}${Math.abs(velocidade)}x`;
    cor = 'var(--acento2)';
  }
  return (
    <span className="titulo-painel flex shrink-0 items-center gap-1.5 rounded-full border border-ui-borda px-2 py-0.5 text-[9.5px]" style={{ color: cor }}>
      <span className={`h-1.5 w-1.5 rounded-full ${status !== 'salvo' || tocando ? 'pulsar' : ''}`} style={{ background: cor }} />
      {texto}
      {vel && <span className="num -ml-0.5 normal-case tracking-normal">{vel}</span>}
    </span>
  );
}
