import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Cena, Paleta } from '@/lib/schema';
import { comAlfa, type CoresCena } from './cores';

/** Fundo claro (gradiente suave), escuro, ou cor sólida — com manchas de luz que respiram. */
export const Fundo: React.FC<{ cena: Cena; paleta: Paleta; cores: CoresCena }> = ({ cena, paleta, cores }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;
  const deriva = interpolate(Math.sin(t * 0.8), [-1, 1], [-30, 30]);

  let base: string;
  if (cena.fundo === 'claro') {
    base = `radial-gradient(120% 90% at 30% 20%, #FFFFFF 0%, ${paleta.claro} 55%, ${misturar(paleta.claro, '#D9D2FF')} 100%)`;
  } else if (cena.fundo === 'escuro') {
    base = `radial-gradient(120% 100% at 50% 0%, ${misturar(paleta.escuro, '#3A2F6B')} 0%, ${paleta.escuro} 70%)`;
  } else {
    base = `radial-gradient(130% 100% at 50% 10%, ${misturar(cores.fundo, '#FFFFFF', 0.12)} 0%, ${cores.fundo} 60%, ${misturar(cores.fundo, '#000000', 0.18)} 100%)`;
  }
  const mancha = cena.fundo === 'claro' ? paleta.destaque : cores.escuro ? '#FFFFFF' : paleta.destaque;
  const forca = cena.fundo === 'claro' ? 0.12 : cena.fundo === 'escuro' ? 0.16 : 0.1;

  return (
    <AbsoluteFill style={{ background: base, overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          width: width * 0.7,
          height: width * 0.7,
          left: width * 0.05 + deriva,
          top: height * 0.1 - deriva,
          borderRadius: '50%',
          background: comAlfa(mancha, forca),
          filter: `blur(${width * 0.08}px)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: width * 0.5,
          height: width * 0.5,
          right: -width * 0.1 - deriva,
          bottom: -width * 0.1 + deriva,
          borderRadius: '50%',
          background: comAlfa(paleta.extras[0] ?? mancha, forca * 0.8),
          filter: `blur(${width * 0.08}px)`,
        }}
      />
    </AbsoluteFill>
  );
};

/** mistura duas cores hex (p = quanto de b) */
export function misturar(a: string, b: string, p = 0.5) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * p).toString(16).padStart(2, '0')).join('');
}
