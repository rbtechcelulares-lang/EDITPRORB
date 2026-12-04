import React from 'react';
import { AbsoluteFill, interpolate, random, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { duracaoTotal, type Palavra, type Projeto } from '@/lib/schema';
import { comAlfa, contraste } from './cores';
import { areaSegura, posicaoLegenda } from './layout';
import { larguraLetra, tipoDoEstilo } from './estilo';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/* ───────────────────────── textura (grão, linhas, pontos) ───────────────────────── */

const RUIDO = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 1.4 -0.2'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>",
)}")`;

export const Textura: React.FC<{ tipo: Projeto['estilo']['textura'] }> = ({ tipo }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  if (tipo === 'nenhuma') return null;
  if (tipo === 'grao') {
    // o grão "ferve": o ladrilho muda de lugar a cada 2 quadros
    const k = Math.floor(frame / 2);
    return (
      <AbsoluteFill
        style={{
          backgroundImage: RUIDO,
          backgroundPosition: `${Math.round(random(`gx${k}`) * 220)}px ${Math.round(random(`gy${k}`) * 220)}px`,
          opacity: 0.16,
          mixBlendMode: 'overlay',
          pointerEvents: 'none',
        }}
      />
    );
  }
  if (tipo === 'linhas') {
    const pisca = 0.9 + 0.1 * Math.sin(frame * 1.7);
    return (
      <AbsoluteFill
        style={{
          backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.13) 0px, rgba(0,0,0,0.13) 2px, transparent 2px, transparent 5px)',
          opacity: pisca,
          mixBlendMode: 'multiply',
          pointerEvents: 'none',
        }}
      />
    );
  }
  const passo = Math.round(width / 120);
  return (
    <AbsoluteFill
      style={{
        backgroundImage: `radial-gradient(circle, rgba(0,0,0,0.16) ${passo * 0.22}px, transparent ${passo * 0.24}px)`,
        backgroundSize: `${passo}px ${passo}px`,
        mixBlendMode: 'multiply',
        pointerEvents: 'none',
      }}
    />
  );
};

/* ───────────────────────── barra de progresso ───────────────────────── */

export const BarraProgresso: React.FC<{ projeto: Projeto }> = ({ projeto }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const seg = areaSegura(projeto.formato, width, height);
  const total = Math.max(0.1, duracaoTotal(projeto));
  const p = Math.min(1, frame / fps / total);
  const alto = Math.max(6, Math.round(height * 0.0045));
  return (
    <div
      style={{
        position: 'absolute',
        left: seg.esquerda,
        right: seg.direita,
        top: seg.topo * 0.72,
        height: alto,
        borderRadius: alto,
        background: 'rgba(255,255,255,0.28)',
        boxShadow: '0 2px 10px rgba(0,0,0,0.18)',
        overflow: 'hidden',
      }}
    >
      <div style={{ width: `${p * 100}%`, height: '100%', borderRadius: alto, background: projeto.paleta.destaque }} />
    </div>
  );
};

/* ───────────────────────── legenda da fala (estilo Reels) ───────────────────────── */

/** Agrupa a fala em blocos curtos (até 3 palavras, corta na pontuação). */
export function blocosDaLegenda(palavras: Palavra[], max = 3): Palavra[][] {
  const blocos: Palavra[][] = [];
  let atual: Palavra[] = [];
  for (const w of palavras) {
    atual.push(w);
    const fimFrase = /[.!?…,;:]$/.test(w.palavra);
    if (atual.length >= max || fimFrase) {
      blocos.push(atual);
      atual = [];
    }
  }
  if (atual.length) blocos.push(atual);
  return blocos;
}

export const Legenda: React.FC<{ projeto: Projeto }> = ({ projeto }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const palavras = projeto.narracao.palavras;
  const blocos = React.useMemo(() => blocosDaLegenda(palavras), [palavras]);
  if (!palavras.length) return null;

  // o bloco que está sendo falado (fica na tela até o próximo começar, no máximo 0,6 s depois do fim)
  let i = -1;
  for (let k = 0; k < blocos.length; k++) if (blocos[k][0].inicio <= t + 0.02) i = k;
  if (i < 0) return null;
  const bloco = blocos[i];
  const fim = bloco[bloco.length - 1].fim;
  const prox = blocos[i + 1]?.[0].inicio ?? Infinity;
  if (t > Math.min(prox, fim + 0.6)) return null;

  const est = projeto.estilo;
  const tipo = tipoDoEstilo(est, projeto.fontes.titulo);
  const pos = posicaoLegenda(projeto.formato, width, height);
  const texto = bloco.map((w) => w.palavra.replace(/[,;:]$/, '')).join(' ');
  const fonte = Math.min(pos.fonte, pos.largura / (Math.max(8, texto.length) * larguraLetra(tipo, true) * 0.92));
  const entrou = spring({ frame: frame - Math.round(bloco[0].inicio * fps), fps, config: { damping: 14, stiffness: 220 } });
  const destaque = projeto.paleta.destaque;
  const corAtiva = contraste(destaque, '#000000') > 7 ? '#111111' : '#FFFFFF';

  return (
    <div
      style={{
        position: 'absolute',
        left: pos.x,
        width: pos.largura,
        top: pos.y,
        transform: `translateY(-50%) scale(${interpolate(entrou, [0, 1], [0.85, 1], clamp)})`,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        columnGap: fonte * 0.28,
        rowGap: fonte * 0.1,
        fontFamily: `${tipo.familia}, Inter, sans-serif`,
        fontWeight: tipo.peso,
        fontSize: fonte,
        lineHeight: 1.1,
        letterSpacing: tipo.espaco,
        textTransform: 'uppercase',
        color: '#FFFFFF',
        opacity: interpolate(entrou, [0, 0.4], [0, 1], clamp),
      }}
    >
      {bloco.map((w, k) => {
        const ativa = t >= w.inicio - 0.03 && t < (bloco[k + 1]?.inicio ?? fim + 0.6);
        const pop = spring({ frame: frame - Math.round(w.inicio * fps), fps, config: { damping: 12, stiffness: 260 } });
        return (
          <span
            key={`${i}-${k}`}
            style={{
              display: 'inline-block',
              padding: `0 ${fonte * 0.14}px`,
              borderRadius: fonte * 0.16,
              background: ativa ? comAlfa(destaque, 0.95) : 'transparent',
              color: ativa ? corAtiva : '#FFFFFF',
              transform: `scale(${ativa ? interpolate(pop, [0, 1], [0.9, 1.06], clamp) : 1})`,
              WebkitTextStroke: ativa ? undefined : `${fonte * 0.06}px #000`,
              paintOrder: 'stroke fill',
              textShadow: `0 ${fonte * 0.06}px ${fonte * 0.18}px rgba(0,0,0,0.45)`,
            }}
          >
            {w.palavra.replace(/[,;:]$/, '')}
          </span>
        );
      })}
    </div>
  );
};
