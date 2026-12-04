'use client';

import React, { useMemo } from 'react';
import type { Palavra } from '@/lib/schema';

/**
 * Forma de onda desenhada a partir dos timestamps das palavras.
 * (Quando houver arquivo de narração, a etapa 3 troca por wavesurfer.js com o áudio real.)
 */
export function Waveform({
  palavras,
  duracao,
  largura,
  altura,
  cor = '#A3E635',
  cor2 = '#4ADE80',
  barra = 3,
}: {
  palavras: Palavra[];
  duracao: number;
  largura: number;
  altura: number;
  cor?: string;
  cor2?: string;
  barra?: number;
}) {
  const barras = useMemo(() => {
    const n = Math.max(1, Math.floor(largura / barra));
    const saida: number[] = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * duracao;
      const p = palavras.find((w) => t >= w.inicio && t <= w.fim);
      if (!p) {
        saida.push(0.05);
        continue;
      }
      const dentro = (t - p.inicio) / Math.max(0.01, p.fim - p.inicio);
      const envelope = Math.sin(Math.PI * Math.min(1, Math.max(0, dentro)));
      const ruido = 0.55 + 0.45 * Math.abs(Math.sin(i * 12.9898 + p.palavra.length * 78.233));
      saida.push(Math.max(0.08, envelope * ruido));
    }
    return saida;
  }, [palavras, duracao, largura, barra]);

  const id = useMemo(() => `wf${Math.random().toString(36).slice(2, 8)}`, []);
  return (
    <svg width={largura} height={altura} className="block">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={cor} />
          <stop offset="100%" stopColor={cor2} />
        </linearGradient>
      </defs>
      {barras.map((v, i) => {
        const h = Math.max(1, v * altura * 0.9);
        return <rect key={i} x={i * barra} y={(altura - h) / 2} width={Math.max(1, barra - 1)} height={h} rx={0.8} fill={`url(#${id})`} />;
      })}
    </svg>
  );
}
