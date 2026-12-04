'use client';

import React, { useEffect, useRef, useState } from 'react';
import { irParaQuadro, tocarOuPausar } from '@/lib/player';
import { dimensoes, duracaoTotal, palavrasDoTexto, textoSemMarcas, totalQuadros } from '@/lib/schema';
import { corDoSom, SONS } from '@/lib/sons';
import { timecode } from '@/lib/tempo';
import { useEditor } from '@/store/editor';
import { Miniatura } from './Miniatura';
import { Icone } from './ui';
import { Waveform } from './Waveform';

const ROTULO_W = 132;
const REGUA_H = 22;
const RESPIRO = 28; // espaço depois do fim

const TRILHAS = [
  { id: 'cenas', nome: 'Cenas', cor: '#8B5CF6', altura: 36 },
  { id: 'personagens', nome: 'Personagens', cor: '#F472B6', altura: 26 },
  { id: 'texto', nome: 'Texto', cor: '#FACC15', altura: 26 },
  { id: 'interface', nome: 'Interface', cor: '#22D3EE', altura: 26 },
  { id: 'efeitos', nome: 'Efeitos', cor: '#FB923C', altura: 24 },
  { id: 'voz', nome: 'Voz', cor: '#A3E635', altura: 36 },
] as const;

/** Timeline: régua, playhead e 6 trilhas (cenas, personagens, texto, interface, efeitos, voz). */
export function Timeline({ className = '' }: { className?: string }) {
  const projeto = useEditor((s) => s.projeto);
  const cenaSel = useEditor((s) => s.cenaSelecionadaId);
  const selecionarCena = useEditor((s) => s.selecionarCena);
  const area = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(800);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setLargura(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const dur = Math.max(1, duracaoTotal(projeto));
  const fps = projeto.fps;
  const pps = Math.max(24, (largura - RESPIRO) / dur); // pixels por segundo (cabe na largura)
  const larguraConteudo = dur * pps + RESPIRO;
  const { largura: W, altura: H } = dimensoes(projeto);

  function buscarPeloMouse(e: React.PointerEvent) {
    const el = area.current;
    if (!el) return;
    const alvo = e.currentTarget as HTMLElement;
    alvo.setPointerCapture(e.pointerId);
    const ir = (clientX: number) => {
      const r = el.getBoundingClientRect();
      const t = Math.min(dur, Math.max(0, (clientX - r.left + el.scrollLeft) / pps));
      const f = Math.min(totalQuadros(projeto) - 1, Math.round(t * fps));
      useEditor.getState().setFrame(f);
      irParaQuadro(f);
    };
    ir(e.clientX);
    const mover = (ev: PointerEvent) => ir(ev.clientX);
    const soltar = () => {
      alvo.removeEventListener('pointermove', mover);
      alvo.removeEventListener('pointerup', soltar);
    };
    alvo.addEventListener('pointermove', mover);
    alvo.addEventListener('pointerup', soltar);
  }

  function irParaCena(id: string, em: number) {
    selecionarCena(id);
    const f = Math.round(em * fps);
    useEditor.getState().setFrame(f);
    irParaQuadro(f);
  }

  const passoMenor = pps > 140 ? 0.1 : pps > 70 ? 0.25 : 0.5;
  const ticks: number[] = [];
  for (let t = 0; t <= dur + 1e-6; t += passoMenor) ticks.push(Math.round(t * 1000) / 1000);

  return (
    <section className={`flex min-h-0 flex-col overflow-hidden rounded-lg border border-ui-borda bg-ui-painel ${className}`}>
      {/* barra de controle */}
      <header className="flex h-9 shrink-0 items-center gap-3 border-b border-ui-borda px-3">
        <BotaoPlay />
        <Timecodes total={totalQuadros(projeto)} fps={fps} />
        <StatusTimeline />
        <span className="ml-auto hidden truncate text-[10.5px] text-st-apagado md:block">
          cenas presas à voz · <span className="num">{W}×{H}</span> · <span className="num">{fps} fps</span>
        </span>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* rótulos das trilhas */}
        <div className="shrink-0 border-r border-ui-borda" style={{ width: ROTULO_W }}>
          <div style={{ height: REGUA_H }} className="border-b border-ui-borda" />
          {TRILHAS.map((t) => (
            <div key={t.id} className="flex items-center gap-2 border-b border-ui-borda/60 px-3" style={{ height: t.altura }}>
              <span className="h-2 w-2 rounded-sm" style={{ background: t.cor }} />
              <span className="titulo-painel text-[9.5px] text-st-sutil">{t.nome}</span>
            </div>
          ))}
        </div>

        {/* área rolável */}
        <div ref={area} className="relative min-w-0 flex-1 overflow-x-auto overflow-y-hidden">
          <div className="relative" style={{ width: larguraConteudo }}>
            {/* régua */}
            <div
              className="relative cursor-ew-resize border-b border-ui-borda bg-ui-painel2"
              style={{ height: REGUA_H }}
              onPointerDown={buscarPeloMouse}
            >
              {ticks.map((t) => {
                const inteiro = Math.abs(t - Math.round(t)) < 1e-6;
                return (
                  <div key={t} className="absolute bottom-0" style={{ left: t * pps }}>
                    <div className="w-px bg-st-apagado" style={{ height: inteiro ? 8 : 4, opacity: inteiro ? 0.9 : 0.45 }} />
                    {inteiro && <span className="num absolute -top-[13px] left-1 text-[9.5px] text-st-apagado">{Math.round(t)}s</span>}
                  </div>
                );
              })}
            </div>

            {/* trilhas */}
            <div onPointerDown={buscarPeloMouse}>
              {/* CENAS */}
              <Linha altura={TRILHAS[0].altura}>
                {projeto.cenas.map((c) => (
                  <Clipe key={c.id} em={c.em} dura={c.dura} pps={pps} cor="#8B5CF6" ativo={c.id === cenaSel} onClick={() => irParaCena(c.id, c.em)}>
                    {c.personagem && <Miniatura id={c.personagem.id} estado={c.personagem.estado} projeto={projeto} className="h-6 w-6" />}
                    <span className="truncate font-semibold text-white">
                      <span className="num text-[#C4B5FD]">{c.id}</span> · {c.nome}
                    </span>
                    <span className="num ml-auto shrink-0 pl-1 text-[9.5px] text-[#C4B5FD]/70">{c.dura.toFixed(2)}s</span>
                  </Clipe>
                ))}
              </Linha>
              {/* PERSONAGENS */}
              <Linha altura={TRILHAS[1].altura}>
                {projeto.cenas.map((c) =>
                  c.personagem ? (
                    <Clipe key={c.id} em={c.em} dura={c.dura} pps={pps} cor="#F472B6" ativo={c.id === cenaSel} onClick={() => irParaCena(c.id, c.em)}>
                      <span className="truncate text-[#FBCFE8]">
                        {c.personagem.id} <span className="opacity-60">· {c.personagem.estado}</span>
                      </span>
                    </Clipe>
                  ) : null,
                )}
              </Linha>
              {/* TEXTO */}
              <Linha altura={TRILHAS[2].altura}>
                {projeto.cenas.map((c) =>
                  c.texto ? (
                    <Clipe key={c.id} em={c.em + 0.3} dura={c.dura - 0.3} pps={pps} cor="#FACC15" ativo={c.id === cenaSel} onClick={() => irParaCena(c.id, c.em)}>
                      <span className="truncate text-[#FEF08A]" title={textoSemMarcas(c.texto)}>
                        {palavrasDoTexto(c.texto).map((p, i) => (
                          <span key={i} className={p.destaque ? 'font-bold text-white underline' : ''}>
                            {p.palavra}{' '}
                          </span>
                        ))}
                      </span>
                    </Clipe>
                  ) : null,
                )}
              </Linha>
              {/* INTERFACE */}
              <Linha altura={TRILHAS[3].altura}>
                {projeto.cenas.map((c) =>
                  c.interface ? (
                    <Clipe key={c.id} em={c.em + 0.4} dura={c.dura - 0.4} pps={pps} cor="#22D3EE" ativo={c.id === cenaSel} onClick={() => irParaCena(c.id, c.em)}>
                      <span className="num truncate text-[#A5F3FC]">{c.interface}</span>
                    </Clipe>
                  ) : null,
                )}
              </Linha>
              {/* EFEITOS */}
              <Linha altura={TRILHAS[4].altura}>
                {projeto.cenas.flatMap((c) =>
                  c.sons.map((s, i) => {
                    const cor = corDoSom(s.nome);
                    const info = SONS.find((x) => x.id === s.nome);
                    return (
                      <div
                        key={`${c.id}-${i}`}
                        className="absolute top-1/2 flex -translate-y-1/2 items-center gap-1"
                        style={{ left: s.tempo * pps - 5 }}
                        title={`${s.nome} @ ${s.tempo.toFixed(2)}s`}
                      >
                        <span className="h-2.5 w-2.5 rotate-45 rounded-[2px] shadow" style={{ background: cor, boxShadow: `0 0 8px ${cor}88` }} />
                        {pps > 60 && <span className="num whitespace-nowrap text-[9px] text-st-sutil">{info?.categoria ?? s.nome}</span>}
                      </div>
                    );
                  }),
                )}
              </Linha>
              {/* VOZ */}
              <Linha altura={TRILHAS[5].altura}>
                <div className="absolute inset-y-0 left-0 flex items-center">
                  <Waveform palavras={projeto.narracao.palavras} duracao={dur} largura={Math.round(dur * pps)} altura={TRILHAS[5].altura - 8} barra={3} />
                </div>
              </Linha>
            </div>

            {/* divisões de cena atravessando as trilhas */}
            {projeto.cenas.slice(1).map((c) => (
              <div key={c.id} className="pointer-events-none absolute bottom-0 w-px bg-white/[0.06]" style={{ left: c.em * pps, top: REGUA_H }} />
            ))}

            <Playhead pps={pps} fps={fps} />
          </div>
        </div>
      </div>
    </section>
  );
}

function Linha({ altura, children }: { altura: number; children: React.ReactNode }) {
  return (
    <div className="relative border-b border-ui-borda/60" style={{ height: altura }}>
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
  onClick,
  children,
}: {
  em: number;
  dura: number;
  pps: number;
  cor: string;
  ativo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClick}
      className="absolute inset-y-[3px] flex items-center gap-1.5 overflow-hidden rounded-[5px] px-1.5 text-left text-[10.5px] transition hover:brightness-125"
      style={{
        left: em * pps + 1,
        width: Math.max(6, dura * pps - 2),
        background: `linear-gradient(180deg, ${cor}40, ${cor}26)`,
        boxShadow: ativo ? `inset 0 0 0 1.5px ${cor}, 0 0 12px ${cor}55` : `inset 0 0 0 1px ${cor}66`,
      }}
    >
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: cor }} />
      {children}
    </button>
  );
}

function Playhead({ pps, fps }: { pps: number; fps: number }) {
  const frame = useEditor((s) => s.frame);
  return (
    <div className="pointer-events-none absolute bottom-0 top-0 z-10" style={{ left: (frame / fps) * pps }}>
      <div className="absolute -left-[5px] top-[6px] h-0 w-0 border-x-[5px] border-t-[7px] border-x-transparent border-t-white" />
      <div className="absolute bottom-0 top-[6px] w-px -translate-x-1/2 bg-white shadow-[0_0_6px_rgba(255,255,255,0.6)]" />
    </div>
  );
}

function BotaoPlay() {
  const tocando = useEditor((s) => s.tocando);
  return (
    <button
      onClick={tocarOuPausar}
      title="Play/pause (espaço)"
      className="grid h-6 w-6 place-items-center rounded-full bg-white text-black transition hover:scale-105"
    >
      <Icone nome={tocando ? 'pause' : 'play'} className="h-3 w-3" />
    </button>
  );
}

function Timecodes({ total, fps }: { total: number; fps: number }) {
  const frame = useEditor((s) => s.frame);
  return (
    <span className="num text-[12px] text-st-texto">
      {timecode(frame, fps)}
      <span className="text-st-apagado"> / {timecode(total, fps)}</span>
    </span>
  );
}

function StatusTimeline() {
  const tocando = useEditor((s) => s.tocando);
  const status = useEditor((s) => s.status);
  let texto = 'PAUSADO';
  let cor = '#5B5674';
  if (status === 'montando') {
    texto = '12 AGENTES · ANIMANDO';
    cor = '#A3E635';
  } else if (status === 'exportando') {
    texto = 'EXPORTANDO';
    cor = '#FB923C';
  } else if (tocando) {
    texto = 'TOCANDO · 1';
    cor = 'var(--acento2)';
  }
  return (
    <span className="titulo-painel flex items-center gap-1.5 rounded-full border border-ui-borda px-2 py-0.5 text-[9.5px]" style={{ color: cor }}>
      <span className={`h-1.5 w-1.5 rounded-full ${status !== 'salvo' || tocando ? 'pulsar' : ''}`} style={{ background: cor }} />
      {texto}
      {texto === 'TOCANDO · 1' && <span className="-ml-1.5 normal-case">x</span>}
    </span>
  );
}
