import React from 'react';
import { AbsoluteFill, Sequence, useVideoConfig } from 'remotion';
import type { Projeto } from '@/lib/schema';
import { Audios, BaseApp } from './Audios';
import { CenaView } from './CenaView';
import { LogoMarca } from './Logo';
import { BarraProgresso, Legenda, Textura } from './Sobreposicoes';

/** Composição raiz: cada cena é uma <Sequence> no seu tempo (em/dura). */
/**
 * `ocultas` só existe no editor (olhinho das camadas); a exportação não passa.
 * `base` = endereço do app, para o render fora do navegador achar /sons e /trilhas.
 */
export type PropsComercial = { projeto: Projeto; ocultas?: string[]; base?: string };

export const Comercial: React.FC<PropsComercial> = ({ projeto, ocultas, base }) => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <BaseApp.Provider value={base}>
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
      </BaseApp.Provider>
      <Textura tipo={projeto.estilo.textura} />
      {projeto.estilo.legenda && !ocultas?.includes('texto') && <Legenda projeto={projeto} />}
      {projeto.estilo.barra && <BarraProgresso projeto={projeto} />}
      <LogoMarca projeto={projeto} />
      <Audios projeto={projeto} base={base} semEfeitos={ocultas?.includes('som')} />
    </AbsoluteFill>
  );
};
