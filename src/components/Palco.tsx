'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Player } from '@remotion/player';
import { playerRef } from '@/lib/player';
import { dimensoes, FORMATOS, totalQuadros } from '@/lib/schema';
import { indiceCenaNoQuadro, timecode } from '@/lib/tempo';
import { Comercial } from '@/remotion/Comercial';
import { useEditor } from '@/store/editor';
import { Painel } from './ui';

/** Palco: Remotion Player com o timecode da cena ("cena 01 · 00:00:03:13"). */
export function Palco({ variante, className = '' }: { variante: 'studio' | 'prisma'; className?: string }) {
  const projeto = useEditor((s) => s.projeto);
  const status = useEditor((s) => s.status);
  const { largura, altura } = dimensoes(projeto);
  const total = totalQuadros(projeto);
  const caixa = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setTam({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pronto = tam.w > 0 && tam.h > 0;
  const margem = variante === 'prisma' ? 40 : 24;
  const escala = pronto ? Math.min((tam.w - margem) / largura, (tam.h - margem) / altura) : 0;

  // eventos do player → estado (playhead, tocando)
  useEffect(() => {
    const p = playerRef.current;
    if (!pronto || !p) return;
    const { setFrame, setTocando } = useEditor.getState();
    const aoQuadro = (e: { detail: { frame: number } }) => setFrame(e.detail.frame);
    const aoTocar = () => setTocando(true);
    const aoPausar = () => setTocando(false);
    p.addEventListener('frameupdate', aoQuadro);
    p.addEventListener('seeked', aoQuadro);
    p.addEventListener('play', aoTocar);
    p.addEventListener('pause', aoPausar);
    p.addEventListener('ended', aoPausar);
    return () => {
      p.removeEventListener('frameupdate', aoQuadro);
      p.removeEventListener('seeked', aoQuadro);
      p.removeEventListener('play', aoTocar);
      p.removeEventListener('pause', aoPausar);
      p.removeEventListener('ended', aoPausar);
    };
  }, [pronto]);

  const inputProps = useMemo(() => ({ projeto }), [projeto]);
  const prisma = variante === 'prisma';

  return (
    <Painel
      titulo="Palco"
      className={className}
      direita={
        <>
          <TimecodeCena />
          <span className="num rounded border border-ui-borda px-1.5 py-px text-[10px] text-st-sutil">{FORMATOS[projeto.formato].rotulo}</span>
        </>
      }
    >
      <div
        ref={caixa}
        className="relative grid h-full w-full place-items-center overflow-hidden"
        style={
          prisma
            ? { background: 'linear-gradient(160deg, #FFFFFF 0%, #F1EEFF 45%, #E3DEFF 100%)' }
            : {
                background:
                  'radial-gradient(circle at 50% 40%, #1A1628 0%, #0D0B14 70%), #0D0B14',
              }
        }
      >
        {!prisma && (
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage: 'radial-gradient(#2A2540 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          />
        )}
        {pronto && (
          <div
            className="relative overflow-hidden"
            style={{
              width: largura * escala,
              height: altura * escala,
              borderRadius: prisma ? 14 : 6,
              boxShadow: prisma
                ? '0 24px 60px rgba(47,107,255,0.22), 0 0 0 1px rgba(47,107,255,0.25)'
                : '0 20px 50px rgba(0,0,0,0.55), 0 0 0 1px #2A2540',
            }}
          >
            <Player
              ref={playerRef}
              component={Comercial}
              inputProps={inputProps}
              durationInFrames={total}
              compositionWidth={largura}
              compositionHeight={altura}
              fps={projeto.fps}
              style={{ width: '100%', height: '100%' }}
              controls={false}
              clickToPlay
              doubleClickToFullscreen
              loop
              acknowledgeRemotionLicense
            />
          </div>
        )}

        {status === 'montando' && (
          <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
            <span className="pulsar text-[#A3E635]">▶</span> 12 agentes entrando
          </div>
        )}
        <ContadorQuadros total={total} prisma={prisma} />
      </div>
    </Painel>
  );
}

function TimecodeCena() {
  const frame = useEditor((s) => s.frame);
  const projeto = useEditor((s) => s.projeto);
  const idx = indiceCenaNoQuadro(projeto, frame);
  return (
    <span className="num text-[11px] text-st-texto">
      <span className="text-st-sutil">cena {String(idx + 1).padStart(2, '0')} · </span>
      {timecode(frame, projeto.fps)}
    </span>
  );
}

function ContadorQuadros({ total, prisma }: { total: number; prisma: boolean }) {
  const frame = useEditor((s) => s.frame);
  const status = useEditor((s) => s.status);
  return (
    <div
      className={`num absolute bottom-3 right-4 rounded-md px-2 py-0.5 text-[10.5px] ${
        prisma ? 'bg-white/85 text-[#2F6BFF] shadow-sm' : 'bg-black/75 text-white/85'
      }`}
    >
      {status === 'montando' ? '12 agentes · ' : ''}
      {frame + 1}/{total} quadros
    </div>
  );
}
