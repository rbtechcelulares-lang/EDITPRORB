'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { urlParaTocar } from '@/lib/armazenamento';
import type { Palavra } from '@/lib/schema';

/** Envelope do áudio de verdade: 2000 picos por arquivo (decodificado uma vez e guardado). */
const picosCache = new Map<string, Promise<{ picos: Float32Array; dura: number } | null>>();

function lerPicos(url: string) {
  let p = picosCache.get(url);
  if (!p) {
    p = (async () => {
      try {
        const src = await urlParaTocar(url);
        const buf = await (await fetch(src)).arrayBuffer();
        const ctx = new OfflineAudioContext(1, 1, 22050);
        const audio = await ctx.decodeAudioData(buf);
        const dados = audio.getChannelData(0);
        const n = 2000;
        const passo = Math.max(1, Math.floor(dados.length / n));
        const picos = new Float32Array(n);
        let max = 0;
        for (let i = 0; i < n; i++) {
          let m = 0;
          for (let j = i * passo; j < Math.min(dados.length, (i + 1) * passo); j++) m = Math.max(m, Math.abs(dados[j]));
          picos[i] = m;
          max = Math.max(max, m);
        }
        if (max > 0) for (let i = 0; i < n; i++) picos[i] /= max;
        return { picos, dura: audio.duration };
      } catch {
        return null;
      }
    })();
    picosCache.set(url, p);
  }
  return p;
}

function usePicos(url: string | null | undefined) {
  const [r, setR] = useState<{ picos: Float32Array; dura: number } | null>(null);
  useEffect(() => {
    let vivo = true;
    setR(null);
    if (url) lerPicos(url).then((x) => vivo && setR(x));
    return () => {
      vivo = false;
    };
  }, [url]);
  return r;
}

/**
 * Forma de onda. Com `audio` (narração enviada/gerada) desenha o envelope real do arquivo;
 * sem ele, desenha a partir dos timestamps das palavras.
 */
export function Waveform({
  palavras,
  duracao,
  largura,
  altura,
  cor = '#A3E635',
  cor2 = '#4ADE80',
  barra = 3,
  audio,
}: {
  audio?: string | null;
  palavras: Palavra[];
  duracao: number;
  largura: number;
  altura: number;
  cor?: string;
  cor2?: string;
  barra?: number;
}) {
  const real = usePicos(audio);
  const barras = useMemo(() => {
    const n = Math.max(1, Math.floor(largura / barra));
    const saida: number[] = [];
    if (real) {
      for (let i = 0; i < n; i++) {
        const t0 = (i / n) * duracao;
        const t1 = ((i + 1) / n) * duracao;
        const a = Math.floor((t0 / real.dura) * real.picos.length);
        const b = Math.max(a + 1, Math.floor((t1 / real.dura) * real.picos.length));
        let m = 0;
        for (let j = a; j < Math.min(b, real.picos.length); j++) m = Math.max(m, real.picos[j]);
        saida.push(Math.max(0.04, m));
      }
      return saida;
    }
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
  }, [palavras, duracao, largura, barra, real]);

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
