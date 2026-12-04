import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/anton/400.css';
import '@fontsource/dm-serif-display/400.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/space-grotesk/700.css';
import React from 'react';
import { Composition } from 'remotion';
import { projetoExemplo } from '../lib/exemplo';
import { dimensoes, totalQuadros } from '../lib/schema';
import { Comercial, type PropsComercial } from './Comercial';

/** Raiz para renderizar fora do navegador (CLI, script local ou Remotion Lambda). */
export const Raiz: React.FC = () => (
  <Composition
    id="Comercial"
    component={Comercial as React.FC<PropsComercial>}
    defaultProps={{ projeto: projetoExemplo() } satisfies PropsComercial}
    durationInFrames={630}
    fps={60}
    width={1920}
    height={1080}
    calculateMetadata={({ props }) => {
      const p = (props as PropsComercial).projeto;
      const { largura, altura } = dimensoes(p);
      return { durationInFrames: totalQuadros(p), fps: p.fps, width: largura, height: altura };
    }}
  />
);
