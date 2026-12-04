import React from 'react';
import { AbsoluteFill, Easing, interpolate, random, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';
import { type Cena, janelaEfetiva, type Projeto } from '@/lib/schema';
import { CartaoInterface } from './CartaoInterface';
import { coresDaCena } from './cores';
import { Fundo } from './Fundo';
import { layoutDoFormato } from './layout';
import { Personagem } from './Personagem';
import { TextoCinetico } from './TextoCinetico';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Uma cena completa: fundo, câmera (zoom/pan), personagem, cartão, texto, luz e transição de entrada. */
/** Elemento que só aparece dentro da sua janela de tempo; some suave se sair antes do fim da cena. */
function Janela({ de, ate, fimDaCena, nome, children }: { de: number; ate: number; fimDaCena: number; nome: string; children: React.ReactNode }) {
  const { fps } = useVideoConfig();
  const dur = Math.max(1, Math.round((ate - de) * fps));
  return (
    <Sequence from={Math.round(de * fps)} durationInFrames={dur} layout="none" name={nome}>
      {ate < fimDaCena - 0.01 ? <SaidaSuave dur={dur}>{children}</SaidaSuave> : children}
    </Sequence>
  );
}

function SaidaSuave({ dur, children }: { dur: number; children: React.ReactNode }) {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ opacity: interpolate(f, [dur - 6, dur], [1, 0], clamp) }}>{children}</AbsoluteFill>;
}

/** Fundo "transparente" (xadrez) quando a camada de fundo está oculta no editor. */
const XADREZ: React.CSSProperties = {
  backgroundColor: '#E9E7F0',
  backgroundImage:
    'linear-gradient(45deg, #D6D3E0 25%, transparent 25%), linear-gradient(-45deg, #D6D3E0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #D6D3E0 75%), linear-gradient(-45deg, transparent 75%, #D6D3E0 75%)',
  backgroundSize: '64px 64px',
  backgroundPosition: '0 0, 0 32px, 32px -32px, -32px 0',
};

export const CenaView: React.FC<{ cena: Cena; projeto: Projeto; ocultas?: string[] }> = ({ cena, projeto, ocultas = [] }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const estilo = projeto.estilo;
  const layout = layoutDoFormato(projeto.formato, width, height, cena.layout, estilo.legenda);
  const cores = coresDaCena(cena, projeto.paleta);
  const total = Math.max(1, Math.round(cena.dura * fps));
  const jp = janelaEfetiva(cena, 'personagem');
  const jt = janelaEfetiva(cena, 'texto');
  const ji = janelaEfetiva(cena, 'interface');

  // câmera: zoom e pan ao longo da cena
  const pc = interpolate(frame, [0, total], [0, 1], { ...clamp, easing: Easing.bezier(0.45, 0, 0.55, 1) });
  const zoom = 1 + (cena.camera.zoom - 1) * pc;
  const panX = cena.camera.panX * pc;
  const panY = cena.camera.panY * pc;

  // tremida + soco de zoom nos sons de impacto (estilo com "tremor")
  let tremX = 0;
  let tremY = 0;
  let soco = 1;
  if (estilo.tremor) {
    const tl = frame / fps;
    for (const s of cena.sons) {
      if (!/impacto|caixa|ding|notificacao|sucesso/.test(s.nome)) continue;
      const dt = tl - (s.tempo - cena.em);
      if (dt < 0 || dt > 0.32) continue;
      const k = (1 - dt / 0.32) ** 2;
      tremX += (random(`tx${frame}`) - 0.5) * 2 * k * width * 0.012;
      tremY += (random(`ty${frame}`) - 0.5) * 2 * k * width * 0.012;
      soco = Math.max(soco, 1 + 0.07 * k);
    }
  }

  // transição de entrada
  const dT = Math.max(1, Math.round(cena.transicao.dura * fps));
  const pt = interpolate(frame, [0, dT], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  let filtro: string | undefined;
  let escalaT = 1;
  let opT = 1;
  let wipe: React.ReactNode = null;
  let deslocX = 0;
  let borraX = 0;
  const idBlur = `tr${React.useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  if (cena.transicao.tipo === 'blur' && pt < 1) {
    filtro = `blur(${(1 - pt) * 28}px)`;
    opT = 0.3 + 0.7 * pt;
    escalaT = 1 + (1 - pt) * 0.06;
  } else if (cena.transicao.tipo === 'zoom' && pt < 1) {
    escalaT = 1 + (1 - pt) * 0.35;
    filtro = `blur(${(1 - pt) * 10}px)`;
  } else if (cena.transicao.tipo === 'desliza' && pt < 1) {
    // a cena nova empurra a anterior vindo da direita, com motion blur horizontal
    const ptAnt = interpolate(frame - 1, [0, dT], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
    deslocX = (1 - pt) * width;
    borraX = Math.min(60, Math.abs(pt - ptAnt) * width * 0.35);
  } else if (cena.transicao.tipo === 'flash' && pt < 1) {
    escalaT = 1 + (1 - pt) * 0.08;
    wipe = <AbsoluteFill style={{ background: '#FFFFFF', opacity: (1 - pt) ** 1.5 }} />;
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
      {borraX > 0.5 && (
        <svg width="0" height="0" style={{ position: 'absolute' }}>
          <filter id={idBlur} x="-10%" y="0" width="120%" height="100%">
            <feGaussianBlur stdDeviation={`${borraX.toFixed(1)} 0`} />
          </filter>
        </svg>
      )}
      <AbsoluteFill
        style={{
          transform: `translate(${deslocX + tremX}px, ${tremY}px) scale(${zoom * escalaT * soco}) translate(${-panX}px, ${-panY}px)`,
          filter: [filtro, borraX > 0.5 ? `url(#${idBlur})` : ''].filter(Boolean).join(' ') || undefined,
          opacity: opT,
        }}
      >
        {ocultas.includes('fundo') ? <AbsoluteFill style={XADREZ} /> : <Fundo cena={cena} paleta={projeto.paleta} cores={cores} estilo={estilo.fundo} />}
        {cena.luz.brilho && !ocultas.includes('personagem') && (
          <Brilhos frame={frame} layout={layout} cor={cores.escuro ? '#FFFFFF' : cores.destaque} />
        )}
        {!ocultas.includes('personagem') && (
          <Janela de={jp.de} ate={jp.ate} fimDaCena={cena.dura} nome="personagem">
            <Personagem cena={cena} projeto={projeto} layout={layout} cores={cores} duracao={jp.ate - jp.de} />
          </Janela>
        )}
        {!ocultas.includes('interface') && (
          <Janela de={ji.de} ate={ji.ate} fimDaCena={cena.dura} nome="interface">
            <CartaoInterface cena={cena} layout={layout} cores={cores} />
          </Janela>
        )}
        {!ocultas.includes('texto') && (
          <Janela de={jt.de} ate={jt.ate} fimDaCena={cena.dura} nome="texto">
            <TextoCinetico
              cena={cena}
              layout={layout}
              cores={cores}
              fonte={projeto.fontes.titulo}
              voz={projeto.narracao.palavras}
              inicioAbs={cena.em + jt.de}
              estilo={estilo}
            />
          </Janela>
        )}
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
