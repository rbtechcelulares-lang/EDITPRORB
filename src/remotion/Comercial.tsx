import React from 'react';
import { AbsoluteFill, Sequence, useVideoConfig } from 'remotion';
import type { Projeto } from '@/lib/schema';
import { CenaView } from './CenaView';

/** Composição raiz: cada cena é uma <Sequence> no seu tempo (em/dura). */
/** `ocultas` só existe no editor (olhinho das camadas); a exportação não passa. */
export const Comercial: React.FC<{ projeto: Projeto; ocultas?: string[] }> = ({ projeto, ocultas }) => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {projeto.cenas.map((c) => (
        <Sequence
          key={c.id}
          from={Math.round(c.em * fps)}
          durationInFrames={Math.max(1, Math.round(c.dura * fps))}
          name={`${c.id} · ${c.nome}`}
        >
          <CenaView cena={c} projeto={projeto} ocultas={ocultas} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
