/**
 * Personagens embutidos, desenhados em SVG no estilo "massinha" (gradientes suaves,
 * brilho e bochechas). Servem de padrão até o usuário subir os PNGs transparentes
 * (renders 3D ou fotos dos aparelhos) na biblioteca.
 */
import React, { useId } from 'react';

export type Expressao = 'feliz' | 'neutro' | 'preocupado' | 'tonto' | 'dormindo' | 'animado';

export interface PropsPersonagemSvg {
  frame: number;
  expressao: Expressao;
}

const OLHO = '#1B1530';

function useIds() {
  const base = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (nome: string) => `${nome}-${base}`;
}

/** Olhos, boca e bochechas. (x, y) = centro entre os olhos. */
function Rosto({ x, y, s = 1, expressao, frame }: { x: number; y: number; s?: number; expressao: Expressao; frame: number }) {
  const dx = 21 * s;
  const piscando = expressao !== 'dormindo' && expressao !== 'tonto' && frame % 170 > 162;
  const olho = (cx: number) => {
    if (expressao === 'dormindo') {
      return <path d={`M${cx - 8 * s} ${y} q ${8 * s} ${7 * s} ${16 * s} 0`} stroke={OLHO} strokeWidth={4 * s} fill="none" strokeLinecap="round" />;
    }
    if (expressao === 'animado') {
      return <path d={`M${cx - 8 * s} ${y + 3 * s} q ${8 * s} ${-12 * s} ${16 * s} 0`} stroke={OLHO} strokeWidth={4.5 * s} fill="none" strokeLinecap="round" />;
    }
    if (expressao === 'tonto') {
      const r = 7 * s;
      return (
        <g stroke={OLHO} strokeWidth={4 * s} strokeLinecap="round">
          <line x1={cx - r} y1={y - r} x2={cx + r} y2={y + r} />
          <line x1={cx + r} y1={y - r} x2={cx - r} y2={y + r} />
        </g>
      );
    }
    return (
      <g>
        <ellipse cx={cx} cy={y} rx={7.5 * s} ry={piscando ? 1.6 * s : 10.5 * s} fill={OLHO} />
        {!piscando && <circle cx={cx + 2.6 * s} cy={y - 4 * s} r={2.8 * s} fill="#fff" />}
      </g>
    );
  };
  const by = y + 22 * s;
  let boca: React.ReactNode;
  switch (expressao) {
    case 'animado':
      boca = (
        <g>
          <path d={`M${x - 14 * s} ${by - 4 * s} q ${14 * s} ${26 * s} ${28 * s} 0 z`} fill="#3B0F2A" />
          <ellipse cx={x} cy={by + 7 * s} rx={7 * s} ry={4 * s} fill="#FF6B8B" />
        </g>
      );
      break;
    case 'preocupado':
      boca = <path d={`M${x - 10 * s} ${by + 4 * s} q ${5 * s} ${-6 * s} ${10 * s} 0 q ${5 * s} ${6 * s} ${10 * s} 0`} stroke={OLHO} strokeWidth={3.5 * s} fill="none" strokeLinecap="round" />;
      break;
    case 'tonto':
      boca = <path d={`M${x - 12 * s} ${by} q ${6 * s} ${-6 * s} ${12 * s} 0 q ${6 * s} ${6 * s} ${12 * s} 0`} stroke={OLHO} strokeWidth={3.5 * s} fill="none" strokeLinecap="round" />;
      break;
    case 'dormindo':
      boca = <ellipse cx={x} cy={by + 2 * s} rx={4 * s} ry={5 * s} fill="#3B0F2A" />;
      break;
    case 'neutro':
      boca = <path d={`M${x - 8 * s} ${by} q ${8 * s} ${6 * s} ${16 * s} 0`} stroke={OLHO} strokeWidth={3.5 * s} fill="none" strokeLinecap="round" />;
      break;
    default:
      boca = <path d={`M${x - 13 * s} ${by - 2 * s} q ${13 * s} ${16 * s} ${26 * s} 0`} stroke={OLHO} strokeWidth={4 * s} fill="none" strokeLinecap="round" />;
  }
  return (
    <g>
      {olho(x - dx)}
      {olho(x + dx)}
      {expressao === 'preocupado' && (
        <g stroke={OLHO} strokeWidth={3.5 * s} strokeLinecap="round">
          <line x1={x - dx - 9 * s} y1={y - 15 * s} x2={x - dx + 7 * s} y2={y - 20 * s} />
          <line x1={x + dx + 9 * s} y1={y - 15 * s} x2={x + dx - 7 * s} y2={y - 20 * s} />
        </g>
      )}
      <ellipse cx={x - dx - 8 * s} cy={y + 15 * s} rx={8 * s} ry={5 * s} fill="#FF7AA8" opacity={0.45} />
      <ellipse cx={x + dx + 8 * s} cy={y + 15 * s} rx={8 * s} ry={5 * s} fill="#FF7AA8" opacity={0.45} />
      {boca}
    </g>
  );
}

/** Gradiente radial de massinha: claro em cima à esquerda, escuro embaixo à direita. */
function Massinha({ id, claro, base, escuro }: { id: string; claro: string; base: string; escuro: string }) {
  return (
    <radialGradient id={id} cx="35%" cy="28%" r="80%">
      <stop offset="0%" stopColor={claro} />
      <stop offset="45%" stopColor={base} />
      <stop offset="100%" stopColor={escuro} />
    </radialGradient>
  );
}

function Brilho({ x, y, rx, ry }: { x: number; y: number; rx: number; ry: number }) {
  return <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#fff" opacity={0.42} transform={`rotate(-25 ${x} ${y})`} />;
}

function Pilha({ frame, expressao, cheia }: PropsPersonagemSvg & { cheia: boolean }) {
  const id = useIds();
  const cores = cheia
    ? { claro: '#B9F8CF', base: '#3FD37A', escuro: '#12904A' }
    : { claro: '#FFC2CF', base: '#FB5C7C', escuro: '#B3123A' };
  const pisca = !cheia && Math.floor(frame / 18) % 2 === 0;
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%">
      <defs>
        <Massinha id={id('corpo')} {...cores} />
        <Massinha id={id('tampa')} claro="#F4F2FA" base="#C9C4DA" escuro="#8C86A3" />
      </defs>
      <rect x="80" y="14" width="40" height="24" rx="9" fill={`url(#${id('tampa')})`} />
      <rect x="50" y="30" width="100" height="158" rx="32" fill={`url(#${id('corpo')})`} />
      <Brilho x={74} y={58} rx={14} ry={22} />
      <Rosto x={100} y={88} expressao={expressao} frame={frame} />
      {cheia ? (
        <path d="M106 128 L88 156 L101 156 L95 178 L115 148 L102 148 Z" fill="#FFF7B0" stroke="#E7B800" strokeWidth="2" strokeLinejoin="round" />
      ) : (
        <rect x="70" y="158" width="26" height="14" rx="6" fill={pisca ? '#FFE4EA' : '#FF97AE'} />
      )}
    </svg>
  );
}

function Celular({ frame, expressao }: PropsPersonagemSvg) {
  const id = useIds();
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%">
      <defs>
        <Massinha id={id('corpo')} claro="#6F678C" base="#2C2740" escuro="#120F1C" />
        <linearGradient id={id('tela')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E0EBFF" />
          <stop offset="55%" stopColor="#9DBBFF" />
          <stop offset="100%" stopColor="#7A8CFF" />
        </linearGradient>
      </defs>
      <rect x="48" y="12" width="104" height="180" rx="30" fill={`url(#${id('corpo')})`} />
      <rect x="57" y="22" width="86" height="160" rx="22" fill={`url(#${id('tela')})`} />
      <rect x="85" y="28" width="30" height="9" rx="4.5" fill="#15121F" />
      <Brilho x={72} y={52} rx={9} ry={20} />
      <Rosto x={100} y={95} expressao={expressao} frame={frame} />
      <rect x="84" y="170" width="32" height="4" rx="2" fill="#15121F" opacity="0.5" />
    </svg>
  );
}

function Relogio({ frame, expressao }: PropsPersonagemSvg) {
  const id = useIds();
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%">
      <defs>
        <Massinha id={id('corpo')} claro="#FFD0A8" base="#FF8A3D" escuro="#C2410C" />
        <Massinha id={id('sino')} claro="#FFF3C4" base="#FACC15" escuro="#A16207" />
      </defs>
      <circle cx="55" cy="48" r="24" fill={`url(#${id('sino')})`} />
      <circle cx="145" cy="48" r="24" fill={`url(#${id('sino')})`} />
      <rect x="58" y="168" width="14" height="22" rx="7" fill="#9A3412" transform="rotate(20 65 179)" />
      <rect x="128" y="168" width="14" height="22" rx="7" fill="#9A3412" transform="rotate(-20 135 179)" />
      <circle cx="100" cy="112" r="72" fill={`url(#${id('corpo')})`} />
      <circle cx="100" cy="112" r="54" fill="#FFF8EE" />
      <Brilho x={68} y={68} rx={12} ry={20} />
      <Rosto x={100} y={106} expressao={expressao} frame={frame} s={0.9} />
    </svg>
  );
}

function Estrela({ frame, expressao }: PropsPersonagemSvg) {
  const id = useIds();
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%">
      <defs>
        <Massinha id={id('corpo')} claro="#FFF6BF" base="#FFCB2E" escuro="#D18A00" />
      </defs>
      <path
        d="M100 12 L124 70 L188 74 L139 114 L155 178 L100 143 L45 178 L61 114 L12 74 L76 70 Z"
        fill={`url(#${id('corpo')})`}
        stroke="#E3A008"
        strokeWidth="8"
        strokeLinejoin="round"
      />
      <Brilho x={84} y={62} rx={8} ry={14} />
      <Rosto x={100} y={100} expressao={expressao} frame={frame} s={0.85} />
    </svg>
  );
}

function Moeda({ frame, expressao }: PropsPersonagemSvg) {
  const id = useIds();
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%">
      <defs>
        <Massinha id={id('corpo')} claro="#FFF1B8" base="#F5B71F" escuro="#A36A00" />
      </defs>
      <ellipse cx="106" cy="104" rx="80" ry="84" fill="#B87900" />
      <circle cx="100" cy="100" r="82" fill={`url(#${id('corpo')})`} />
      <circle cx="100" cy="100" r="64" fill="none" stroke="#FFE38A" strokeWidth="5" opacity="0.8" />
      <Brilho x={62} y={58} rx={12} ry={22} />
      <Rosto x={100} y={92} expressao={expressao} frame={frame} />
    </svg>
  );
}

function Sacola({ frame, expressao }: PropsPersonagemSvg) {
  const id = useIds();
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%">
      <defs>
        <Massinha id={id('corpo')} claro="#FFC9E5" base="#F472B6" escuro="#BE185D" />
      </defs>
      <path d="M72 62 C72 22 128 22 128 62" stroke="#9D174D" strokeWidth="10" fill="none" strokeLinecap="round" />
      <path d="M38 62 H162 L174 186 H26 Z" fill={`url(#${id('corpo')})`} strokeLinejoin="round" />
      <Brilho x={60} y={92} rx={10} ry={24} />
      <Rosto x={100} y={116} expressao={expressao} frame={frame} />
    </svg>
  );
}

export const PERSONAGENS_EMBUTIDOS: Record<string, { nome: string; Componente: React.FC<PropsPersonagemSvg> }> = {
  'pilha-cheia': { nome: 'Pilha cheia', Componente: (p) => <Pilha {...p} cheia /> },
  'pilha-vazia': { nome: 'Pilha vazia', Componente: (p) => <Pilha {...p} cheia={false} /> },
  celular: { nome: 'Celular', Componente: Celular },
  relogio: { nome: 'Relógio', Componente: Relogio },
  estrela: { nome: 'Estrela', Componente: Estrela },
  moeda: { nome: 'Moeda', Componente: Moeda },
  sacola: { nome: 'Sacola', Componente: Sacola },
};

export function expressaoDoEstado(estado: string): Expressao {
  switch (estado) {
    case 'tremer':
      return 'preocupado';
    case 'tonto':
      return 'tonto';
    case 'dormir':
      return 'dormindo';
    case 'comemorar':
      return 'animado';
    case 'parado':
      return 'neutro';
    default:
      return 'feliz';
  }
}
