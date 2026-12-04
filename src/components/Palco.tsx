'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Player } from '@remotion/player';
import { Easing, interpolate } from 'remotion';
import { aceitaArrasto, TIPO_ARRASTO_PERSONAGEM, TIPO_ARRASTO_SOM } from '@/lib/arrasto';
import { playerRef } from '@/lib/player';
import { useProjetoResolvido } from '@/lib/resolver';
import { dimensoes, FORMATOS, janelaEfetiva, totalQuadros } from '@/lib/schema';
import { indiceCenaNoQuadro, timecode } from '@/lib/tempo';
import { Comercial } from '@/remotion/Comercial';
import { areaSegura, layoutDoFormato } from '@/remotion/layout';
import { adicionarSomNoPlayhead, aplicarPersonagem } from '@/store/acoes';
import { useEditor } from '@/store/editor';
import { Painel } from './ui';
import { CursoresPalco } from './Cursores';

/** Palco: Remotion Player com o timecode da cena ("cena 01 · 00:00:03:13"). */
export function Palco({ variante, className = '' }: { variante: 'studio' | 'prisma'; className?: string }) {
  const projeto = useEditor((s) => s.projeto);
  const status = useEditor((s) => s.status);
  const ocultas = useEditor((s) => s.ocultas);
  const velocidade = useEditor((s) => s.velocidade);
  const [soltando, setSoltando] = useState(false);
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

  const resolvido = useProjetoResolvido(projeto);
  const inputProps = useMemo(() => ({ projeto: resolvido, ocultas }), [resolvido, ocultas]);
  const mudo = useEditor((s) => s.mudo);
  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    if (mudo) p.mute();
    else p.unmute();
  }, [mudo, pronto]);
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
        onDragOver={(e) => {
          if (!aceitaArrasto(e)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          setSoltando(true);
        }}
        onDragLeave={() => setSoltando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setSoltando(false);
          const pers = e.dataTransfer.getData(TIPO_ARRASTO_PERSONAGEM);
          const som = e.dataTransfer.getData(TIPO_ARRASTO_SOM);
          if (pers) aplicarPersonagem(useEditor.getState().cenaSelecionadaId, pers);
          else if (som) adicionarSomNoPlayhead(som);
        }}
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
              playbackRate={velocidade}
              clickToPlay
              doubleClickToFullscreen
              loop
              acknowledgeRemotionLicense
            />
            <GuiaAreaSegura escala={escala} />
            <AlcaPersonagem escala={escala} />
            <CursoresPalco />
            {soltando && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center bg-[#22D3EE]/15 text-[12px] font-semibold text-white ring-2 ring-inset ring-[#22D3EE]">
                <span className="rounded-full bg-black/70 px-3 py-1">solte para usar nesta cena</span>
              </div>
            )}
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

/**
 * Caixa do personagem por cima do player (só com o vídeo pausado):
 * arrastar move (x/y), puxar o canto muda a escala. Vira um passo só no desfazer.
 */
function AlcaPersonagem({ escala }: { escala: number }) {
  const projeto = useEditor((s) => s.projeto);
  const frame = useEditor((s) => s.frame);
  const tocando = useEditor((s) => s.tocando);
  const cenaId = useEditor((s) => s.cenaSelecionadaId);
  const ocultas = useEditor((s) => s.ocultas);
  const travadas = useEditor((s) => s.travadas);
  const [ativo, setAtivo] = useState(false);

  const cena = projeto.cenas.find((c) => c.id === cenaId);
  if (tocando || !cena?.personagem || ocultas.includes('personagem')) return null;
  const fps = projeto.fps;
  const local = frame - Math.round(cena.em * fps);
  const total = Math.max(1, Math.round(cena.dura * fps));
  if (local < 0 || local >= total) return null;
  const j = janelaEfetiva(cena, 'personagem');
  if (local < j.de * fps || local >= j.ate * fps) return null;

  const { largura: W, altura: H } = dimensoes(projeto);
  const L = layoutDoFormato(projeto.formato, W, H, cena.layout, projeto.estilo.legenda).personagem;
  const m = cena.movimento;

  // câmera no quadro atual (igual ao CenaView)
  const pc = interpolate(local, [0, total], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(0.45, 0, 0.55, 1),
  });
  const zoom = 1 + (cena.camera.zoom - 1) * pc;
  const panX = cena.camera.panX * pc;
  const panY = cena.camera.panY * pc;
  const tela = (px: number, py: number) => ({
    x: escala * (W / 2 + zoom * (px - panX - W / 2)),
    y: escala * (H / 2 + zoom * (py - panY - H / 2)),
  });

  // caixa do personagem já com a escala do movimento (origem 50% 95%)
  const lado = L.tam * m.escala;
  const ox = L.cx + m.x;
  const oy = L.cy - L.tam / 2 + m.y + L.tam * 0.95;
  const a = tela(ox - lado / 2, oy - lado * 0.95);
  const b = tela(ox + lado / 2, oy + lado * 0.05);
  const travado = travadas.includes('personagem');
  const porPx = 1 / (escala * zoom);

  function arrastar(e: React.PointerEvent, tipo: 'mover' | 'escala') {
    if (e.button !== 0 || travado) return;
    e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX;
    const y0 = e.clientY;
    const base = { x: m.x, y: m.y, escala: m.escala };
    const meiaLargura = Math.max(8, (b.x - a.x) / 2);
    const chave = `gesto:palco:${Date.now()}`;
    const id = cena!.id;
    setAtivo(true);
    const mover = (ev: PointerEvent) => {
      const dx = ev.clientX - x0;
      const dy = ev.clientY - y0;
      const st = useEditor.getState();
      if (tipo === 'mover') {
        st.atualizarMovimento(id, { x: Math.round(base.x + dx * porPx), y: Math.round(base.y + dy * porPx) }, { origem: 'palco', chave });
      } else {
        const e2 = Math.min(5, Math.max(0.1, base.escala * ((meiaLargura + dx) / meiaLargura)));
        st.atualizarMovimento(id, { escala: Math.round(e2 * 100) / 100 }, { origem: 'palco', chave });
      }
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      setAtivo(false);
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
  }

  return (
    <div
      onPointerDown={(e) => arrastar(e, 'mover')}
      onClick={(e) => e.stopPropagation()}
      title={travado ? 'Personagem travado (destrave na camada)' : 'Arraste para mover · puxe o canto para mudar o tamanho'}
      className={`group absolute ${travado ? 'cursor-not-allowed' : 'cursor-move'}`}
      style={{ left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y }}
    >
      <div
        className={`absolute inset-0 rounded-md border border-dashed transition-opacity ${ativo ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
        style={{ borderColor: '#F472B6', background: ativo ? 'rgba(244,114,182,0.06)' : undefined }}
      />
      {!travado && (
        <div
          onPointerDown={(e) => arrastar(e, 'escala')}
          className={`absolute -bottom-1.5 -right-1.5 h-3 w-3 cursor-nwse-resize rounded-sm border-2 border-white bg-[#F472B6] shadow transition-opacity ${
            ativo ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        />
      )}
      <span
        className={`num pointer-events-none absolute -top-5 left-0 whitespace-nowrap rounded bg-[#F472B6] px-1.5 py-px text-[9.5px] font-semibold text-black transition-opacity ${
          ativo ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        {cena.personagem.id} · x {m.x} y {m.y} · {Math.round(m.escala * 100)}%
      </span>
    </div>
  );
}

/** Área segura (Reels/Stories têm interface em cima e embaixo): só no editor, não vai para o vídeo. */
function GuiaAreaSegura({ escala }: { escala: number }) {
  const ligada = useEditor((s) => s.areaSegura);
  const projeto = useEditor((s) => s.projeto);
  if (!ligada) return null;
  const { largura: W, altura: H } = dimensoes(projeto);
  const a = areaSegura(projeto.formato, W, H);
  const caixa = { left: a.esquerda * escala, top: a.topo * escala, right: a.direita * escala, bottom: a.base * escala };
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <div className="absolute border border-dashed border-[#FACC15]" style={{ ...caixa, boxShadow: '0 0 0 9999px rgba(0,0,0,0.28)' }} />
      <span className="absolute rounded bg-[#FACC15] px-1 text-[9px] font-semibold text-black" style={{ left: caixa.left + 4, top: caixa.top + 4 }}>
        área segura
      </span>
    </div>
  );
}
