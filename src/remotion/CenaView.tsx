import React from 'react';
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Cena, Projeto } from '@/lib/schema';
import { CartaoInterface } from './CartaoInterface';
import { coresDaCena } from './cores';
import { Fundo } from './Fundo';
import { layoutDoFormato } from './layout';
import { Personagem } from './Personagem';
import { TextoCinetico } from './TextoCinetico';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Uma cena completa: fundo, câmera (zoom/pan), personagem, cartão, texto, luz e transição de entrada. */
export const CenaView: React.FC<{ cena: Cena; projeto: Projeto }> = ({ cena, projeto }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const layout = layoutDoFormato(projeto.formato, width, height);
  const cores = coresDaCena(cena, projeto.paleta);
  const total = Math.max(1, Math.round(cena.dura * fps));

  // câmera: zoom e pan ao longo da cena
  const pc = interpolate(frame, [0, total], [0, 1], { ...clamp, easing: Easing.bezier(0.45, 0, 0.55, 1) });
  const zoom = 1 + (cena.camera.zoom - 1) * pc;
  const panX = cena.camera.panX * pc;
  const panY = cena.camera.panY * pc;

  // transição de entrada
  const dT = Math.max(1, Math.round(cena.transicao.dura * fps));
  const pt = interpolate(frame, [0, dT], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  let filtro: string | undefined;
  let escalaT = 1;
  let opT = 1;
  let wipe: React.ReactNode = null;
  if (cena.transicao.tipo === 'blur' && pt < 1) {
    filtro = `blur(${(1 - pt) * 28}px)`;
    opT = 0.3 + 0.7 * pt;
    escalaT = 1 + (1 - pt) * 0.06;
  } else if (cena.transicao.tipo === 'zoom' && pt < 1) {
    escalaT = 1 + (1 - pt) * 0.35;
    filtro = `blur(${(1 - pt) * 10}px)`;
  } else if (cena.transicao.tipo === 'wipe' && pt < 1) {
    wipe = (
      <AbsoluteFill
        style={{
          background: cena.transicao.cor ?? projeto.paleta.destaque,
          transform: `translateX(${pt * 105}%) skewX(-8deg)`,
          boxShadow: `-40px 0 80px rgba(0,0,0,0.25)`,
        }}
      />
    );
  }

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          transform: `scale(${zoom * escalaT}) translate(${-panX}px, ${-panY}px)`,
          filter: filtro,
          opacity: opT,
        }}
      >
        <Fundo cena={cena} paleta={projeto.paleta} cores={cores} />
        {cena.luz.brilho && <Brilhos frame={frame} layout={layout} cor={cores.escuro ? '#FFFFFF' : cores.destaque} />}
        <Personagem cena={cena} projeto={projeto} layout={layout} cores={cores} />
        <CartaoInterface cena={cena} layout={layout} cores={cores} />
        <TextoCinetico cena={cena} layout={layout} cores={cores} fonte={projeto.fontes.titulo} />
      </AbsoluteFill>
      {wipe}
    </AbsoluteFill>
  );
};

/** Brilhinhos de 4 pontas piscando em volta do personagem. */
function Brilhos({ frame, layout, cor }: { frame: number; layout: ReturnType<typeof layoutDoFormato>; cor: string }) {
  const { cx, cy, tam } = layout.personagem;
  return (
    <>
      {Array.from({ length: 7 }).map((_, i) => {
        const fase = (frame / 40 + random(`b${i}`)) % 1;
        const tamB = tam * (0.05 + random(`s${i}`) * 0.05) * Math.sin(fase * Math.PI);
        const x = cx + (random(`x${i}`) - 0.5) * tam * 1.5;
        const y = cy + (random(`y${i}`) - 0.5) * tam * 1.2;
        return (
          <svg key={i} viewBox="-10 -10 20 20" width={tamB} height={tamB} style={{ position: 'absolute', left: x - tamB / 2, top: y - tamB / 2 }}>
            <path d="M0 -10 Q1.5 -1.5 10 0 Q1.5 1.5 0 10 Q-1.5 1.5 -10 0 Q-1.5 -1.5 0 -10Z" fill={cor} />
          </svg>
        );
      })}
    </>
  );
}
