import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Cena, Estilo, Paleta } from '@/lib/schema';
import { comAlfa, type CoresCena } from './cores';

/**
 * Fundo da cena: a cor vem da cena (claro, escuro ou sólida) e o desenho vem do estilo do vídeo
 * (suave, malha de gradiente, grade, listras, raios, bolinhas, ondas ou liso). Tudo se mexe devagar.
 */
export const Fundo: React.FC<{ cena: Cena; paleta: Paleta; cores: CoresCena; estilo?: Estilo['fundo'] }> = ({ cena, paleta, cores, estilo = 'suave' }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;
  const base = corBase(cena, paleta, cores);
  const tinta = cores.escuro ? '#FFFFFF' : paleta.texto;
  const acentos = [paleta.destaque, ...paleta.extras].filter((c) => c.toLowerCase() !== cores.fundo.toLowerCase());

  switch (estilo) {
    case 'liso':
      return (
        <AbsoluteFill style={{ background: cores.fundo }}>
          <AbsoluteFill style={{ background: `radial-gradient(120% 80% at 50% 45%, transparent 55%, ${comAlfa('#000000', cores.escuro ? 0.35 : 0.06)} 100%)` }} />
        </AbsoluteFill>
      );

    case 'malha': {
      // malha de gradiente: manchas grandes de cor girando devagar
      const cores4 = [acentos[0] ?? paleta.destaque, acentos[1] ?? misturar(paleta.destaque, '#FFFFFF', 0.4), acentos[2] ?? misturar(paleta.destaque, '#000000', 0.3), acentos[3] ?? paleta.destaque];
      const forca = cores.escuro ? 0.55 : 0.42;
      return (
        <AbsoluteFill style={{ background: cores.fundo, overflow: 'hidden' }}>
          {cores4.map((c, i) => {
            const a = t * (0.25 + i * 0.07) + i * 1.7;
            const r = Math.max(width, height) * (0.55 + (i % 2) * 0.15);
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  width: r,
                  height: r,
                  left: width * (0.5 + 0.38 * Math.cos(a)) - r / 2,
                  top: height * (0.5 + 0.34 * Math.sin(a * 1.2)) - r / 2,
                  borderRadius: '50%',
                  background: `radial-gradient(circle, ${comAlfa(c, forca)} 0%, ${comAlfa(c, 0)} 68%)`,
                }}
              />
            );
          })}
        </AbsoluteFill>
      );
    }

    case 'grade': {
      const passo = Math.round(width / 11);
      const desl = (t * passo * 0.35) % passo;
      const linha = comAlfa(tinta, cores.escuro ? 0.1 : 0.07);
      return (
        <AbsoluteFill style={{ background: base, overflow: 'hidden' }}>
          <AbsoluteFill
            style={{
              backgroundImage: `linear-gradient(${linha} 2px, transparent 2px), linear-gradient(90deg, ${linha} 2px, transparent 2px)`,
              backgroundSize: `${passo}px ${passo}px`,
              backgroundPosition: `${desl}px ${desl}px`,
              WebkitMaskImage: 'radial-gradient(90% 70% at 50% 45%, #000 30%, transparent 100%)',
              maskImage: 'radial-gradient(90% 70% at 50% 45%, #000 30%, transparent 100%)',
            }}
          />
          <Luz x={0.5} y={0.4} cor={paleta.destaque} forca={cores.escuro ? 0.22 : 0.12} />
        </AbsoluteFill>
      );
    }

    case 'listras': {
      const larg = Math.round(width / 14);
      const desl = (t * larg * 1.2) % (larg * 2);
      const outra = misturar(cores.fundo, cores.escuro ? '#FFFFFF' : '#000000', cores.escuro ? 0.06 : 0.045);
      return (
        <AbsoluteFill
          style={{
            background: `repeating-linear-gradient(135deg, ${cores.fundo} ${desl}px, ${cores.fundo} ${desl + larg}px, ${outra} ${desl + larg}px, ${outra} ${desl + larg * 2}px)`,
          }}
        >
          <AbsoluteFill style={{ background: `radial-gradient(80% 60% at 50% 42%, ${comAlfa(cores.fundo, 0.85)} 0%, transparent 100%)` }} />
        </AbsoluteFill>
      );
    }

    case 'raios': {
      const giro = t * 14;
      const outra = misturar(cores.fundo, cores.escuro ? '#FFFFFF' : '#FFFFFF', cores.escuro ? 0.08 : 0.28);
      return (
        <AbsoluteFill style={{ background: cores.fundo, overflow: 'hidden' }}>
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '40%',
              width: Math.max(width, height) * 2,
              height: Math.max(width, height) * 2,
              transform: `translate(-50%, -50%) rotate(${giro}deg)`,
              background: `repeating-conic-gradient(${cores.fundo} 0deg 9deg, ${outra} 9deg 18deg)`,
            }}
          />
          <AbsoluteFill style={{ background: `radial-gradient(60% 45% at 50% 40%, ${comAlfa(misturar(cores.fundo, '#FFFFFF', 0.25), 0.7)} 0%, transparent 100%)` }} />
        </AbsoluteFill>
      );
    }

    case 'bolinhas': {
      const passo = Math.round(width / 16);
      const desl = (t * passo * 0.5) % passo;
      const ponto = comAlfa(acentos[0] ?? tinta, cores.escuro ? 0.22 : 0.18);
      return (
        <AbsoluteFill style={{ background: base }}>
          <AbsoluteFill
            style={{
              backgroundImage: `radial-gradient(circle, ${ponto} ${passo * 0.16}px, transparent ${passo * 0.17}px)`,
              backgroundSize: `${passo}px ${passo}px`,
              backgroundPosition: `${desl}px ${-desl}px`,
              WebkitMaskImage: 'linear-gradient(160deg, #000 0%, transparent 45%, transparent 60%, #000 100%)',
              maskImage: 'linear-gradient(160deg, #000 0%, transparent 45%, transparent 60%, #000 100%)',
            }}
          />
        </AbsoluteFill>
      );
    }

    case 'ondas': {
      const camadas = [acentos[0] ?? paleta.destaque, acentos[1] ?? misturar(paleta.destaque, '#FFFFFF', 0.35), acentos[2] ?? misturar(paleta.destaque, '#000000', 0.2)];
      return (
        <AbsoluteFill style={{ background: base, overflow: 'hidden' }}>
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: 'absolute', inset: 0 }}>
            {camadas.map((c, i) => {
              const yBase = height * (0.8 + i * 0.06);
              const amp = height * (0.025 + i * 0.008);
              const fase = t * (1.1 + i * 0.35) + i;
              const pts: string[] = [];
              for (let k = 0; k <= 24; k++) {
                const x = (k / 24) * width;
                const y = yBase + Math.sin(k / 3.2 + fase) * amp;
                pts.push(`${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`);
              }
              return <path key={i} d={`${pts.join(' ')} L${width} ${height} L0 ${height} Z`} fill={comAlfa(c, 0.35 + i * 0.15)} />;
            })}
          </svg>
        </AbsoluteFill>
      );
    }

    default:
      return <FundoSuave cena={cena} paleta={paleta} cores={cores} base={base} frame={frame} />;
  }
};

function corBase(cena: Cena, paleta: Paleta, cores: CoresCena) {
  if (cena.fundo === 'claro') return `radial-gradient(120% 90% at 30% 20%, #FFFFFF 0%, ${paleta.claro} 55%, ${misturar(paleta.claro, '#D9D2FF')} 100%)`;
  if (cena.fundo === 'escuro') return `radial-gradient(120% 100% at 50% 0%, ${misturar(paleta.escuro, '#3A2F6B')} 0%, ${paleta.escuro} 70%)`;
  return `radial-gradient(130% 100% at 50% 10%, ${misturar(cores.fundo, '#FFFFFF', 0.12)} 0%, ${cores.fundo} 60%, ${misturar(cores.fundo, '#000000', 0.18)} 100%)`;
}

function Luz({ x, y, cor, forca }: { x: number; y: number; cor: string; forca: number }) {
  const { width } = useVideoConfig();
  return (
    <div
      style={{
        position: 'absolute',
        width: width * 0.9,
        height: width * 0.9,
        left: `calc(${x * 100}% - ${width * 0.45}px)`,
        top: `calc(${y * 100}% - ${width * 0.45}px)`,
        borderRadius: '50%',
        background: `radial-gradient(circle, ${comAlfa(cor, forca)} 0%, transparent 70%)`,
      }}
    />
  );
}

/** O fundo original: gradiente suave com manchas de luz que respiram. */
function FundoSuave({ cena, paleta, cores, base, frame }: { cena: Cena; paleta: Paleta; cores: CoresCena; base: string; frame: number }) {
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;
  const deriva = interpolate(Math.sin(t * 0.8), [-1, 1], [-30, 30]);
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
}

/** mistura duas cores hex (p = quanto de b) */
export function misturar(a: string, b: string, p = 0.5) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * p).toString(16).padStart(2, '0')).join('');
}
