import React from 'react';
import { Img, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Projeto } from '@/lib/schema';
import { areaSegura } from './layout';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Logo da marca: discreta no canto o vídeo todo, ou grande no fim do último quadro. */
export const LogoMarca: React.FC<{ projeto: Projeto }> = ({ projeto }) => {
  const { width, height, fps } = useVideoConfig();
  if (!projeto.logo || projeto.logoModo === 'oculto') return null;
  const seg = areaSegura(projeto.formato, width, height);
  const vertical = height > width;

  if (projeto.logoModo === 'canto') {
    const h = vertical ? width * 0.1 : height * 0.075;
    return <LogoCanto src={projeto.logo} h={h} top={seg.topo} right={seg.direita} />;
  }

  const ultima = [...projeto.cenas].sort((a, b) => a.em - b.em).at(-1);
  if (!ultima) return null;
  const de = Math.round((ultima.em + ultima.dura * 0.3) * fps);
  const ate = Math.round((ultima.em + ultima.dura) * fps);
  const h = Math.min(width, height) * (vertical ? 0.16 : 0.14);
  return (
    <Sequence from={de} durationInFrames={Math.max(1, ate - de)} layout="none" name="logo">
      <LogoFim src={projeto.logo} h={h} bottom={seg.base * (vertical ? 0.75 : 0.6)} />
    </Sequence>
  );
};

function LogoCanto({ src, h, top, right }: { src: string; h: number; top: number; right: number }) {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [6, 24], [0, 0.92], clamp);
  return (
    <Img
      src={src}
      style={{ position: 'absolute', top, right, height: h, maxWidth: h * 3.2, objectFit: 'contain', opacity: op, filter: 'drop-shadow(0 4px 14px rgba(0,0,0,0.25))' }}
    />
  );
}

function LogoFim({ src, h, bottom }: { src: string; h: number; bottom: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 12, stiffness: 140 } });
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom, display: 'flex', justifyContent: 'center' }}>
      <Img
        src={src}
        style={{ height: h, maxWidth: h * 3.5, objectFit: 'contain', transform: `scale(${s}) translateY(${(1 - s) * 40}px)`, filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.3))' }}
      />
    </div>
  );
}
