import React from 'react';
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { lerInterface } from '@/lib/interface';
import type { Cena } from '@/lib/schema';
import { comAlfa, type CoresCena } from './cores';
import type { LayoutCena } from './layout';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const MONO = '"JetBrains Mono", ui-monospace, monospace';

/** Cartões de interface flutuantes: bateria, contador, progresso, notificação, relógio, valor, preço, chat, carimbo, botão. */
export const CartaoInterface: React.FC<{ cena: Cena; layout: LayoutCena; cores: CoresCena }> = ({ cena, layout, cores }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const info = lerInterface(cena.interface);
  if (!info) return null;

  const u = layout.interface.escala; // 1 = escala base 1080p
  const f = frame; // o atraso vem da janela da interface (cena.janelas.interface.de)
  const s = spring({ frame: f, fps, config: { damping: 12, stiffness: 150 } });
  const flutua = Math.sin((frame / fps) * 2.2) * 8 * u;
  const p = (dur: number, depois = 0) =>
    interpolate(f - depois * fps, [0, dur * fps], [0, 1], { ...clamp, easing: Easing.bezier(0.22, 1, 0.36, 1) });

  const cartao: React.CSSProperties = {
    background: cores.cartao,
    color: cores.cartaoTexto,
    borderRadius: 30 * u,
    padding: `${24 * u}px ${32 * u}px`,
    boxShadow: `0 ${30 * u}px ${70 * u}px ${comAlfa('#1B1040', 0.28)}, 0 ${4 * u}px ${12 * u}px ${comAlfa('#1B1040', 0.12)}`,
    fontFamily: 'Inter, sans-serif',
    whiteSpace: 'nowrap',
  };
  const rotulo: React.CSSProperties = { fontSize: 22 * u, fontWeight: 600, color: cores.cartaoSutil, letterSpacing: '0.04em' };
  const grande: React.CSSProperties = { fontFamily: MONO, fontWeight: 700, fontSize: 64 * u, letterSpacing: '-0.02em', lineHeight: 1 };

  let corpo: React.ReactNode;
  switch (info.tipo) {
    case 'bateria': {
      const v = interpolate(p(1.1), [0, 1], [Math.min(100, info.valor + 45), info.valor]);
      const cor = v < 20 ? '#FF3B5C' : v < 50 ? '#FFB020' : '#22C55E';
      corpo = (
        <div style={{ ...cartao, display: 'flex', alignItems: 'center', gap: 22 * u }}>
          <div style={{ position: 'relative', width: 120 * u, height: 56 * u, borderRadius: 14 * u, border: `${5 * u}px solid ${cores.cartaoTexto}`, padding: 5 * u }}>
            <div style={{ width: `${v}%`, height: '100%', borderRadius: 7 * u, background: cor }} />
            <div style={{ position: 'absolute', right: -14 * u, top: 14 * u, width: 8 * u, height: 18 * u, borderRadius: 4 * u, background: cores.cartaoTexto }} />
          </div>
          <div style={{ ...grande, color: cor }}>{Math.round(v)}%</div>
        </div>
      );
      break;
    }
    case 'contador': {
      const v = interpolate(p(1.3, 0.1), [0, 1], [info.de, info.ate]);
      corpo = (
        <div style={cartao}>
          <div style={{ ...grande, fontSize: 84 * u }}>
            {Math.round(v)}
            <span style={{ fontSize: 40 * u, color: cores.cartaoSutil }}>{info.sufixo ? ` ${info.sufixo}` : ''}</span>
          </div>
        </div>
      );
      break;
    }
    case 'progresso': {
      const v = p(1.2) * info.valor;
      corpo = (
        <div style={{ ...cartao, width: 380 * u }}>
          <div style={{ ...rotulo, display: 'flex', justifyContent: 'space-between' }}>
            <span>progresso</span>
            <span style={{ fontFamily: MONO, color: cores.cartaoTexto }}>{Math.round(v)}%</span>
          </div>
          <div style={{ marginTop: 14 * u, height: 18 * u, borderRadius: 9 * u, background: comAlfa(cores.cartaoSutil, 0.25) }}>
            <div style={{ width: `${v}%`, height: '100%', borderRadius: 9 * u, background: cores.destaque }} />
          </div>
        </div>
      );
      break;
    }
    case 'notificacao':
      corpo = (
        <div style={{ ...cartao, display: 'flex', gap: 18 * u, alignItems: 'center', width: 520 * u, whiteSpace: 'normal' }}>
          <div style={{ width: 64 * u, height: 64 * u, borderRadius: 16 * u, background: cores.destaque, flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 700, fontSize: 26 * u }}>{info.titulo}</div>
            <div style={{ fontSize: 24 * u, color: cores.cartaoSutil, marginTop: 4 * u }}>{info.texto}</div>
          </div>
        </div>
      );
      break;
    case 'relogio': {
      const pisca = Math.floor(frame / (fps / 2)) % 2 === 0;
      const [h, m] = info.hora.split(':');
      corpo = (
        <div style={cartao}>
          <div style={rotulo}>agora</div>
          <div style={{ ...grande, fontSize: 88 * u }}>
            {h.padStart(2, '0')}
            <span style={{ opacity: pisca ? 1 : 0.2 }}>:</span>
            {m}
          </div>
        </div>
      );
      break;
    }
    case 'valor':
      corpo = (
        <div style={cartao}>
          <div style={rotulo}>{info.rotulo.toLowerCase()}</div>
          <div style={{ ...grande, fontSize: 80 * u }}>{info.valor}</div>
        </div>
      );
      break;
    case 'preco':
      corpo = (
        <div style={cartao}>
          <div style={rotulo}>à vista</div>
          <div style={{ ...grande, fontSize: 80 * u, color: cores.destaque === cores.cartao ? cores.cartaoTexto : undefined }}>{info.avista}</div>
          {info.parcelado && <div style={{ fontSize: 28 * u, fontWeight: 600, marginTop: 8 * u, color: cores.cartaoSutil }}>ou {info.parcelado}</div>}
        </div>
      );
      break;
    case 'chat':
      corpo = (
        <div style={{ ...cartao, borderBottomLeftRadius: 6 * u, fontSize: 32 * u, fontWeight: 600, maxWidth: 520 * u, whiteSpace: 'normal' }}>{info.texto}</div>
      );
      break;
    case 'carimbo': {
      const bate = interpolate(s, [0, 1], [2.2, 1]);
      corpo = (
        <div
          style={{
            fontFamily: 'Inter, sans-serif',
            fontWeight: 900,
            fontSize: 56 * u,
            letterSpacing: '0.08em',
            color: '#E11D48',
            border: `${7 * u}px solid #E11D48`,
            borderRadius: 16 * u,
            padding: `${8 * u}px ${24 * u}px`,
            transform: `rotate(-12deg) scale(${bate})`,
            background: comAlfa('#FFFFFF', 0.85),
          }}
        >
          {info.texto}
        </div>
      );
      break;
    }
    case 'botao': {
      const toque = Math.max(0, f - 0.7 * fps);
      const anel = interpolate(toque, [0, 0.5 * fps], [0, 1], clamp);
      const aperta = toque > 0 && toque < 0.25 * fps ? 0.94 : 1;
      corpo = (
        <div style={{ position: 'relative', transform: `scale(${aperta})` }}>
          <div
            style={{
              ...cartao,
              background: cores.escuro ? '#FFFFFF' : cores.destaque,
              color: cores.escuro ? '#16141F' : '#FFFFFF',
              borderRadius: 999,
              fontSize: 36 * u,
              fontWeight: 800,
              padding: `${24 * u}px ${48 * u}px`,
            }}
          >
            {info.texto} →
          </div>
          {toque > 0 && (
            <div
              style={{
                position: 'absolute',
                right: 40 * u,
                top: '50%',
                width: 40 * u,
                height: 40 * u,
                marginTop: -20 * u,
                borderRadius: '50%',
                border: `${4 * u}px solid ${cores.escuro ? '#FFFFFF' : cores.destaque}`,
                transform: `scale(${1 + anel * 2.5})`,
                opacity: 1 - anel,
              }}
            />
          )}
        </div>
      );
      break;
    }
    default:
      corpo = <div style={{ ...cartao, borderRadius: 999, fontSize: 30 * u, fontWeight: 700 }}>{info.texto}</div>;
  }

  return (
    <div
      style={{
        position: 'absolute',
        left: layout.interface.cx,
        top: layout.interface.cy,
        transform: `translate(-50%, -50%) translateY(${flutua}px) scale(${s}) rotate(${(1 - s) * 8}deg)`,
        opacity: f < 0 ? 0 : 1,
      }}
    >
      {corpo}
    </div>
  );
};
