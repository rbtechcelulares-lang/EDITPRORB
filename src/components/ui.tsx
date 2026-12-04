'use client';

import React from 'react';

/** Painel com borda sutil e título em caixa alta com espaçamento largo. */
export function Painel({
  titulo,
  direita,
  children,
  className = '',
  corpoClassName = '',
}: {
  titulo: React.ReactNode;
  direita?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  corpoClassName?: string;
}) {
  return (
    <section className={`flex min-h-0 flex-col overflow-hidden rounded-lg border border-ui-borda bg-ui-painel ${className}`}>
      <header className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-ui-borda px-3">
        <h2 className="titulo-painel truncate text-st-sutil">{titulo}</h2>
        {direita && <div className="flex shrink-0 items-center gap-2 text-[11px] text-st-sutil">{direita}</div>}
      </header>
      <div className={`min-h-0 flex-1 ${corpoClassName}`}>{children}</div>
    </section>
  );
}

export function Subtitulo({ children, direita }: { children: React.ReactNode; direita?: React.ReactNode }) {
  return (
    <div className="mb-1.5 mt-3 flex items-center justify-between first:mt-0">
      <span className="titulo-painel text-[9px] text-st-apagado">{children}</span>
      {direita}
    </div>
  );
}

/** Slider com rótulo e valor em mono. */
export function Slider({
  rotulo,
  valor,
  min,
  max,
  passo = 1,
  formatar = (v) => String(v),
  onChange,
  cor,
}: {
  rotulo: string;
  valor: number;
  min: number;
  max: number;
  passo?: number;
  formatar?: (v: number) => string;
  onChange: (v: number) => void;
  cor?: string;
}) {
  const p = ((valor - min) / (max - min)) * 100;
  return (
    <label className="grid grid-cols-[72px_1fr_52px] items-center gap-2 py-[5px] text-[11px]">
      <span className="text-st-sutil">{rotulo}</span>
      <input
        type="range"
        className="slider w-full"
        min={min}
        max={max}
        step={passo}
        value={valor}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ ['--p' as string]: `${Math.max(0, Math.min(100, p))}%`, ['--cor' as string]: cor ?? 'var(--acento)' }}
      />
      <span className="num text-right text-[10.5px] text-st-texto">{formatar(valor)}</span>
    </label>
  );
}

/** Ícones de traço, 16×16. */
const caminhos: Record<string, React.ReactNode> = {
  play: <path d="M5 3.5v9l7.5-4.5z" fill="currentColor" stroke="none" />,
  pause: (
    <g fill="currentColor" stroke="none">
      <rect x="4" y="3.5" width="3" height="9" rx="0.8" />
      <rect x="9" y="3.5" width="3" height="9" rx="0.8" />
    </g>
  ),
  fundo: <rect x="2.5" y="3" width="11" height="10" rx="2" />,
  personagem: (
    <g>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M6 9.5c1 1 3 1 4 0" />
      <circle cx="6.3" cy="6.8" r="0.5" fill="currentColor" />
      <circle cx="9.7" cy="6.8" r="0.5" fill="currentColor" />
    </g>
  ),
  texto: <path d="M3.5 4h9M8 4v9" />,
  interface: (
    <g>
      <rect x="2.5" y="4" width="11" height="8" rx="2" />
      <path d="M5 8h4" />
    </g>
  ),
  som: <path d="M3 6.5h2.5L9 3.5v9L5.5 9.5H3zM11.5 6a3 3 0 0 1 0 4" />,
  olho: (
    <g>
      <path d="M1.8 8s2.3-4 6.2-4 6.2 4 6.2 4-2.3 4-6.2 4-6.2-4-6.2-4z" />
      <circle cx="8" cy="8" r="1.8" />
    </g>
  ),
  cadeado: (
    <g>
      <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" />
      <path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" />
    </g>
  ),
  compartilhar: <path d="M8 2.5v8M5 5.5l3-3 3 3M3.5 9.5v3.5h9V9.5" />,
  exportar: <path d="M8 2.5v8M5 7.5l3 3 3-3M3.5 13h9" />,
  mais: <path d="M8 3.5v9M3.5 8h9" />,
  upload: <path d="M8 11V3.5M5 6.5l3-3 3 3M3.5 12.5h9" />,
  musica: (
    <g>
      <path d="M6 11.5V4l6.5-1.5v7.5" />
      <circle cx="4.5" cy="11.5" r="1.6" />
      <circle cx="11" cy="10" r="1.6" />
    </g>
  ),
  mic: (
    <g>
      <rect x="6" y="2.5" width="4" height="7" rx="2" />
      <path d="M4 8a4 4 0 0 0 8 0M8 12v2" />
    </g>
  ),
  raio: <path d="M9 2 4 9h4l-1 5 5-7H8z" />,
  brilho: <path d="M7 2.5 8.3 6 11.8 7.3 8.3 8.6 7 12.1 5.7 8.6 2.2 7.3 5.7 6zM12.2 10.2l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" />,
  check: <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />,
  enviar: <path d="M2.5 8 13.5 3 10 13.5 7.5 9z" />,
  lupa: (
    <g>
      <circle cx="7" cy="7" r="4" />
      <path d="M10 10l3.5 3.5" />
    </g>
  ),
  voltar: <path d="M9.5 4 5.5 8l4 4" />,
  avancar: <path d="M6.5 4l4 4-4 4" />,
  sair: <path d="M10 4.5V3H3.5v10H10v-1.5M7 8h6.5M11 5.5 13.5 8 11 10.5" />,
};

export function Icone({ nome, className = 'h-3.5 w-3.5' }: { nome: keyof typeof caminhos | string; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {caminhos[nome]}
    </svg>
  );
}

/** Chip de agente com ID de instância ("som-03"). */
export function ChipAgente({ id, cor }: { id: string; cor: string }) {
  return (
    <span
      className="num inline-flex h-[18px] shrink-0 items-center rounded px-1.5 text-[10px] font-semibold"
      style={{ background: `${cor}22`, color: cor, boxShadow: `inset 0 0 0 1px ${cor}44` }}
    >
      {id}
    </span>
  );
}
