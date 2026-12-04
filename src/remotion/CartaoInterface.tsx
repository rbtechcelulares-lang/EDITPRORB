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
  const { fps, width, height } = useVideoConfig();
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
    case 'condicao':
      corpo = (
        <CartaoIcone estilo={cartao} u={u} rotulo="condição" rotuloEstilo={rotulo} valor={info.texto} cor="#22C55E" p={p(0.6, 0.15)}>
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </CartaoIcone>
      );
      break;
    case 'saude': {
      const v = p(1.2) * info.valor;
      const cor = info.valor >= 85 ? '#22C55E' : info.valor >= 75 ? '#F59E0B' : '#EF4444';
      const r = 46;
      const c = 2 * Math.PI * r;
      corpo = (
        <div style={{ ...cartao, display: 'flex', alignItems: 'center', gap: 24 * u }}>
          <svg width={120 * u} height={120 * u} viewBox="0 0 120 120">
            <circle cx="60" cy="60" r={r} fill="none" stroke={comAlfa(cores.cartaoSutil, 0.2)} strokeWidth="12" />
            <circle
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke={cor}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${(v / 100) * c} ${c}`}
              transform="rotate(-90 60 60)"
            />
            <path d="M52 44h16v4h4v32H48V48h4z" fill="none" stroke={cores.cartaoTexto} strokeWidth="4" strokeLinejoin="round" transform="translate(0 0)" />
            <rect x="52" y={80 - 28 * (v / 100)} width="16" height={28 * (v / 100)} fill={cor} />
          </svg>
          <div>
            <div style={rotulo}>saúde da bateria</div>
            <div style={{ ...grande, fontSize: 80 * u, color: cor }}>{Math.round(v)}%</div>
          </div>
        </div>
      );
      break;
    }
    case 'armazenamento':
      corpo = (
        <CartaoIcone estilo={cartao} u={u} rotulo="armazenamento" rotuloEstilo={rotulo} valor={info.valor} cor={cores.destaque} mono p={p(0.6, 0.15)}>
          <rect x="6" y="6" width="12" height="12" rx="2" />
          <path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" />
        </CartaoIcone>
      );
      break;
    case 'garantia':
      corpo = (
        <CartaoIcone estilo={cartao} u={u} rotulo="garantia" rotuloEstilo={rotulo} valor={info.texto} cor={cores.destaque} p={p(0.6, 0.15)}>
          <path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z" />
          <path d="M8.5 12l2.5 2.5 4.5-5" />
        </CartaoIcone>
      );
      break;
    case 'troca':
      corpo = (
        <CartaoIcone estilo={cartao} u={u} rotulo="troca" rotuloEstilo={rotulo} valor={info.texto} cor="#F59E0B" p={p(0.6, 0.15)} largura={520 * u}>
          <path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5" />
        </CartaoIcone>
      );
      break;
    case 'whatsapp': {
      const pulsa = 1 + Math.max(0, Math.sin((frame / fps) * Math.PI * 2 * 0.8)) * 0.03;
      corpo = (
        <div
          style={{
            ...cartao,
            background: '#25D366',
            color: '#FFFFFF',
            borderRadius: 999,
            display: 'flex',
            alignItems: 'center',
            gap: 20 * u,
            padding: `${20 * u}px ${40 * u}px ${20 * u}px ${24 * u}px`,
            transform: `scale(${pulsa})`,
            boxShadow: `0 ${24 * u}px ${60 * u}px ${comAlfa('#25D366', 0.45)}`,
          }}
        >
          <svg width={72 * u} height={72 * u} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4.5 19.5l1.2-3.6A8 8 0 1 1 8.4 18.6z" fill={comAlfa('#FFFFFF', 0.15)} />
            <path d="M9.3 8.8c.2 2.4 2.3 4.6 4.8 5l1-1.1 1.6.8-.4 1.6c-3.6.4-7.4-3.3-7.1-7l1.6-.3.7 1.6z" fill="#FFFFFF" stroke="none" />
          </svg>
          <div>
            <div style={{ fontSize: 26 * u, fontWeight: 700, opacity: 0.9 }}>{info.texto}</div>
            <div style={{ fontFamily: MONO, fontSize: 52 * u, fontWeight: 800, letterSpacing: '-0.01em', lineHeight: 1.05 }}>{info.numero}</div>
          </div>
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
        // botão do WhatsApp e notificação são largos: no vertical ficam centralizados para não cruzar a área segura
        left: (info.tipo === 'whatsapp' || info.tipo === 'notificacao') && height > width ? width / 2 : layout.interface.cx,
        top: layout.interface.cy,
        transform: `translate(-50%, -50%) translateY(${flutua}px) scale(${s}) rotate(${(1 - s) * 8}deg)`,
        opacity: f < 0 ? 0 : 1,
      }}
    >
      {corpo}
    </div>
  );
};

/** Cartão com ícone redondo + rótulo pequeno + valor grande (cartões de loja). */
function CartaoIcone({
  estilo,
  u,
  rotulo,
  rotuloEstilo,
  valor,
  cor,
  mono,
  p,
  largura,
  children,
}: {
  estilo: React.CSSProperties;
  u: number;
  rotulo: string;
  rotuloEstilo: React.CSSProperties;
  valor: string;
  cor: string;
  mono?: boolean;
  /** 0→1: o ícone se desenha */
  p: number;
  largura?: number;
  children: React.ReactNode;
}) {
  return (
    <div style={{ ...estilo, display: 'flex', alignItems: 'center', gap: 22 * u, maxWidth: largura, whiteSpace: largura ? 'normal' : 'nowrap' }}>
      <div style={{ width: 84 * u, height: 84 * u, borderRadius: '50%', background: comAlfa(cor, 0.16), display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <svg
          width={48 * u}
          height={48 * u}
          viewBox="0 0 24 24"
          fill="none"
          stroke={cor}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ strokeDasharray: 80, strokeDashoffset: 80 * (1 - p) }}
        >
          {children}
        </svg>
      </div>
      <div>
        <div style={rotuloEstilo}>{rotulo}</div>
        <div style={{ fontFamily: mono ? MONO : 'Inter, sans-serif', fontWeight: 800, fontSize: 44 * u, letterSpacing: '-0.02em', lineHeight: 1.1 }}>{valor}</div>
      </div>
    </div>
  );
}
