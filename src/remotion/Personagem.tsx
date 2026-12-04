import React, { useContext } from 'react';
import { Easing, Img, interpolate, random, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Cena, Projeto } from '@/lib/schema';
import { ehEmoji, urlDoEmoji } from '@/lib/emojis';
import { absoluta, BaseApp } from './Audios';
import { comAlfa, type CoresCena } from './cores';
import type { LayoutCena } from './layout';
import { expressaoDoEstado, PERSONAGENS_EMBUTIDOS } from './personagens';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/**
 * Personagem da cena: entrada pelo preset de movimento (com mola e squash & stretch),
 * estado contínuo (quicar, balançar, tremer, tonto, dormir, comemorar) e saída.
 */
/** Parâmetros fixos da pose (o que não muda de quadro para quadro). */
interface CtxPose {
  m: Cena['movimento'];
  estado: string;
  tam: number;
  fps: number;
  width: number;
  height: number;
  total: number;
}

/** Posição/escala/rotação do personagem num quadro (usada também no quadro anterior, para o motion blur). */
function calcularPose(frame: number, c: CtxPose) {
  const { m, tam, fps, width, height, total } = c;
  const dEntrada = Math.round(0.75 * fps);
  const ease = Easing.bezier(...m.easing);
  const molaCfg = { stiffness: m.mola.rigidez, damping: m.mola.amortecimento, mass: 1 };
  let tx = 0;
  let ty = 0;
  let sx = 1;
  let sy = 1;
  let rot = 0;
  let op = 1;

  /* ── entrada ── */
  switch (m.preset) {
    case 'quica': {
      const cfg = { ...molaCfg, damping: Math.max(3, m.mola.amortecimento * 0.5) };
      const s = spring({ frame, fps, config: cfg });
      const sAnt = spring({ frame: frame - 1, fps, config: cfg });
      ty = Math.min(0, (1 - s) * -height * 0.75);
      const vel = Math.abs(s - sAnt);
      const amassa = Math.max(0, s - 1) * m.squash * 5;
      sy = 1 + Math.min(1, vel * 6) * m.squash - amassa;
      sx = 1 / Math.max(0.4, sy);
      break;
    }
    case 'pop': {
      const s = spring({ frame, fps, config: molaCfg });
      sx = sy = s;
      rot = (1 - s) * -10;
      break;
    }
    case 'balanca': {
      const s = spring({ frame, fps, config: { ...molaCfg, damping: m.mola.amortecimento * 1.4 } });
      sx = sy = 0.6 + 0.4 * s;
      op = interpolate(frame, [0, 8], [0, 1], clamp);
      break;
    }
    case 'desliza': {
      const p = interpolate(frame, [0, dEntrada], [0, 1], { ...clamp, easing: ease });
      const pAnt = interpolate(frame - 1, [0, dEntrada], [0, 1], { ...clamp, easing: ease });
      tx = (1 - p) * width * 0.65;
      sx = 1 + Math.min(1, Math.abs(p - pAnt) * 20) * m.squash;
      sy = 1 / sx;
      break;
    }
    case 'rola': {
      const p = interpolate(frame, [0, dEntrada], [0, 1], { ...clamp, easing: ease });
      tx = (1 - p) * -width * 0.6;
      rot = (1 - p) * -360;
      break;
    }
    default:
      op = interpolate(frame, [0, 8], [0, 1], clamp);
  }

  /* ── estado contínuo ── */
  const tl = Math.max(0, frame - dEntrada * 0.6) / fps;
  if (c.estado === 'quicar') {
    const fase = Math.abs(Math.sin(tl * Math.PI * 1.6));
    ty += -fase * tam * 0.1;
    const contato = 1 - Math.min(1, fase * 4);
    sy *= 1 - contato * m.squash * 0.8;
    sx *= 1 + contato * m.squash * 0.8;
  } else if (c.estado === 'balancar') {
    rot += Math.sin(tl * Math.PI * 2 * 0.8) * 7;
  } else if (c.estado === 'tremer') {
    tx += (random(`tx${frame}`) - 0.5) * tam * 0.05;
    rot += (random(`tr${frame}`) - 0.5) * 5;
  } else if (c.estado === 'tonto') {
    rot += Math.sin(tl * Math.PI * 2 * 0.6) * 10;
  } else if (c.estado === 'dormir') {
    sy *= 1 + Math.sin(tl * Math.PI * 2 * 0.35) * 0.04;
  } else if (c.estado === 'comemorar') {
    const fase = Math.abs(Math.sin(tl * Math.PI * 1.4));
    ty += -fase * tam * 0.16;
    rot += Math.sin(tl * Math.PI * 1.4) * 8;
  }

  /* ── saída ── */
  const dSaida = Math.round(0.35 * fps);
  const ps = interpolate(frame, [total - dSaida, total], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  if (m.saida === 'some') op *= 1 - ps;
  if (m.saida === 'encolhe') {
    sx *= 1 - ps;
    sy *= 1 - ps;
  }
  if (m.saida === 'desliza') tx -= ps * width * 0.7;

  return { tx, ty, sx, sy, rot, op, tl };
}

export const Personagem: React.FC<{
  cena: Cena;
  projeto: Projeto;
  layout: LayoutCena;
  cores: CoresCena;
  /** quanto tempo o personagem fica em cena (s) — a janela dele */
  duracao: number;
}> = ({ cena, projeto, layout, cores, duracao }) => {
  const frame = useCurrentFrame();
  const base = useContext(BaseApp);
  const { fps, width, height } = useVideoConfig();
  const idFiltro = `mb${React.useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  if (!cena.personagem) return null;

  const m = cena.movimento;
  const { cx, cy, tam } = layout.personagem;
  const estado = cena.personagem.estado;
  const ctx: CtxPose = { m, estado, tam, fps, width, height, total: Math.max(1, Math.round(duracao * fps)) };
  const { tx, ty, sx, sy, rot, op, tl } = calcularPose(frame, ctx);

  // motion blur: borra na direção do movimento (tremer não conta: é ruído)
  const ant = frame > 0 ? calcularPose(frame - 1, ctx) : null;
  const vx = ant && estado !== 'tremer' ? Math.abs(tx - ant.tx) : 0;
  const vy = ant && estado !== 'tremer' ? Math.abs(ty - ant.ty) : 0;
  const bx = Math.min(40, vx * 0.45);
  const by = Math.min(40, vy * 0.45);
  const borrar = bx > 0.6 || by > 0.6;

  let extras: React.ReactNode = null;
  if (estado === 'tonto') extras = <Estrelas tl={tl} tam={tam} />;
  else if (estado === 'dormir') extras = <Zzz tl={tl} tam={tam} cor={cores.texto} />;
  else if (estado === 'comemorar') extras = <Confete frame={frame} tam={tam} cores={[projeto.paleta.destaque, ...projeto.paleta.extras]} />;

  const altura = Math.max(0, -ty) / (tam * 0.8);
  const sombraEscala = Math.max(0.35, 1 - altura);
  const acab = projeto.estilo?.personagem ?? 'sombra';
  const forcaGlow = acab === 'brilho' ? Math.max(0.6, cena.luz.glow) : cena.luz.glow;
  const glow =
    forcaGlow > 0
      ? `drop-shadow(0 0 ${forcaGlow * tam * (acab === 'brilho' ? 0.16 : 0.12)}px ${comAlfa(cores.destaque, (acab === 'brilho' ? 0.8 : 0.55) * forcaGlow)})`
      : '';
  // adesivo: contorno branco grosso (4 sombras duras) e uma sombra curta, como figurinha
  const borda = tam * 0.018;
  const adesivo =
    acab === 'adesivo'
      ? [`${borda}px 0 0`, `-${borda}px 0 0`, `0 ${borda}px 0`, `0 -${borda}px 0`].map((o) => `drop-shadow(${o} #FFFFFF)`).join(' ') +
        ` drop-shadow(0 ${tam * 0.02}px ${tam * 0.025}px ${comAlfa('#000000', 0.28)})`
      : '';
  const filtro = [borrar ? `url(#${idFiltro})` : '', glow].filter(Boolean).join(' ');

  const id = cena.personagem.id;
  const embutido = PERSONAGENS_EMBUTIDOS[id];
  const enviado = projeto.ativos.personagens.find((a) => a.id === id);
  const imagem = enviado?.url || (ehEmoji(id) ? absoluta(urlDoEmoji(id), base) : '');

  return (
    <div style={{ position: 'absolute', left: cx - tam / 2 + m.x, top: cy - tam / 2 + m.y, width: tam, height: tam }}>
      {borrar && (
        <svg width="0" height="0" style={{ position: 'absolute' }}>
          <filter id={idFiltro} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation={`${bx.toFixed(1)} ${by.toFixed(1)}`} />
          </filter>
        </svg>
      )}
      {/* sombra no chão (o adesivo e o brilho não têm) */}
      {acab === 'sombra' && <div
        style={{
          position: 'absolute',
          left: tam * 0.2,
          width: tam * 0.6,
          top: tam * 0.94,
          height: tam * 0.08,
          borderRadius: '50%',
          background: comAlfa('#1B1530', 0.45 * cena.luz.sombra),
          filter: `blur(${tam * 0.025}px)`,
          transform: `translateX(${tx}px) scale(${sombraEscala * m.escala})`,
          opacity: op * m.opacidade,
        }}
      />}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transformOrigin: '50% 95%',
          transform: `translate(${tx}px, ${ty}px) rotate(${rot + m.rotacao + (acab === 'adesivo' ? -4 : 0)}deg) scale(${sx * m.escala}, ${sy * m.escala})`,
          opacity: op * m.opacidade,
          filter: filtro || undefined,
        }}
      >
        <div style={{ position: 'absolute', inset: 0, filter: adesivo || undefined }}>
        {embutido ? (
          <embutido.Componente frame={frame} expressao={expressaoDoEstado(estado)} />
        ) : imagem ? (
          // emojis ocupam o quadro inteiro: um respiro deixa do tamanho dos personagens desenhados
          <Img src={imagem} style={{ width: '100%', height: '100%', objectFit: 'contain', boxSizing: 'border-box', padding: enviado ? 0 : '9%' }} />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: tam * 0.2,
              border: `${tam * 0.02}px dashed ${cores.texto}`,
              opacity: 0.4,
              display: 'grid',
              placeItems: 'center',
              color: cores.texto,
              fontSize: tam * 0.08,
              fontFamily: 'Inter',
            }}
          >
            {id}
          </div>
        )}
        </div>
        {extras}
      </div>
    </div>
  );
};

function Estrelas({ tl, tam }: { tl: number; tam: number }) {
  return (
    <>
      {[0, 1, 2].map((i) => {
        const a = tl * 4 + (i * Math.PI * 2) / 3;
        const x = tam / 2 + Math.cos(a) * tam * 0.3;
        const y = tam * 0.02 + Math.sin(a) * tam * 0.07;
        return (
          <div key={i} style={{ position: 'absolute', left: x - tam * 0.05, top: y - tam * 0.05, fontSize: tam * 0.1, transform: `rotate(${a * 60}deg)` }}>
            ★
          </div>
        );
      })}
    </>
  );
}

function Zzz({ tl, tam, cor }: { tl: number; tam: number; cor: string }) {
  return (
    <>
      {[0, 1, 2].map((i) => {
        const p = (tl * 0.6 + i / 3) % 1;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: tam * (0.72 + p * 0.18),
              top: tam * (0.1 - p * 0.25),
              fontSize: tam * (0.07 + p * 0.06),
              fontWeight: 800,
              fontFamily: 'Inter',
              color: cor,
              opacity: Math.sin(p * Math.PI),
            }}
          >
            z
          </div>
        );
      })}
    </>
  );
}

function Confete({ frame, tam, cores }: { frame: number; tam: number; cores: string[] }) {
  return (
    <>
      {Array.from({ length: 14 }).map((_, i) => {
        const vida = 70;
        const p = ((frame + i * 9) % vida) / vida;
        const ang = random(`c${i}`) * Math.PI * 2;
        const dist = tam * (0.35 + p * 0.45);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: tam / 2 + Math.cos(ang) * dist,
              top: tam * 0.35 + Math.sin(ang) * dist * 0.6 + p * p * tam * 0.3,
              width: tam * 0.03,
              height: tam * 0.05,
              borderRadius: 3,
              background: cores[i % cores.length],
              transform: `rotate(${p * 720 + i * 30}deg)`,
              opacity: 1 - p,
            }}
          />
        );
      })}
    </>
  );
}
