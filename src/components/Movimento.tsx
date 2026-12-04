'use client';

import React, { useRef } from 'react';
import { type Easing, ESTILOS_TEXTO, type Movimento as TMovimento, SAIDAS, TRANSICOES } from '@/lib/schema';
import { useCenaSelecionada, useEditor } from '@/store/editor';
import { Painel, Slider, Subtitulo } from './ui';

const PRESETS: { id: TMovimento['preset']; nome: string; easing: Easing }[] = [
  { id: 'quica', nome: 'Quica', easing: [0.34, 1.56, 0.64, 1] },
  { id: 'pop', nome: 'Pop', easing: [0.34, 1.56, 0.64, 1] },
  { id: 'balanca', nome: 'Balança', easing: [0.37, 0, 0.63, 1] },
  { id: 'desliza', nome: 'Desliza', easing: [0.16, 1, 0.3, 1] },
  { id: 'rola', nome: 'Rola', easing: [0.65, 0, 0.35, 1] },
];

/** Movimento do personagem da cena: curva de easing, presets e transformações. */
export function Movimento({ className = '' }: { className?: string }) {
  const cena = useCenaSelecionada();
  const atualizar = useEditor((s) => s.atualizarMovimento);
  const atualizarCena = useEditor((s) => s.atualizarCena);
  if (!cena) return null;
  const m = cena.movimento;
  const set = (patch: Partial<TMovimento>) => atualizar(cena.id, patch);

  return (
    <Painel
      titulo="Movimento"
      className={className}
      direita={<span className="num text-[10.5px]">{cena.id} · personagem</span>}
      corpoClassName="overflow-y-auto px-3 py-2.5"
    >
      <Subtitulo direita={<span className="num text-[9.5px] text-st-apagado">cubic-bezier</span>}>Curva</Subtitulo>
      <EditorBezier valor={m.easing} onChange={(easing) => set({ easing })} />
      <div className="num mt-1 text-center text-[10px] text-st-sutil">({m.easing.map((v) => v.toFixed(2)).join(', ')})</div>

      <Subtitulo>Presets</Subtitulo>
      <div className="flex flex-wrap gap-1">
        {PRESETS.map((p) => {
          const ativo = m.preset === p.id;
          return (
            <button
              key={p.id}
              onClick={() => set({ preset: p.id, easing: p.easing })}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                ativo ? 'bg-ui-acento text-white' : 'bg-ui-painel2 text-st-sutil hover:text-st-texto'
              }`}
            >
              {p.nome}
            </button>
          );
        })}
      </div>

      <Subtitulo>Transformação</Subtitulo>
      <Slider rotulo="Posição X" valor={m.x} min={-800} max={800} onChange={(x) => set({ x })} formatar={(v) => `${v}px`} />
      <Slider rotulo="Posição Y" valor={m.y} min={-500} max={500} onChange={(y) => set({ y })} formatar={(v) => `${v}px`} />
      <Slider
        rotulo="Escala"
        valor={Math.round(m.escala * 100)}
        min={0}
        max={300}
        onChange={(v) => set({ escala: v / 100 })}
        formatar={(v) => `${v}%`}
      />
      <Slider rotulo="Rotação" valor={m.rotacao} min={-180} max={180} onChange={(rotacao) => set({ rotacao })} formatar={(v) => `${v}°`} />
      <Slider
        rotulo="Opacidade"
        valor={Math.round(m.opacidade * 100)}
        min={0}
        max={100}
        onChange={(v) => set({ opacidade: v / 100 })}
        formatar={(v) => `${v}%`}
      />

      <Subtitulo direita={<span className="num text-[9.5px] text-st-apagado">{cena.transicao.dura.toFixed(2)}s</span>}>Transição de entrada</Subtitulo>
      <div className="flex flex-wrap gap-1">
        {TRANSICOES.map((t) => (
          <button
            key={t}
            onClick={() => atualizarCena(cena.id, { transicao: { ...cena.transicao, tipo: t, dura: t === 'corte' ? 0 : cena.transicao.dura || 0.35 } })}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
              cena.transicao.tipo === t ? 'bg-ui-acento text-white' : 'bg-ui-painel2 text-st-sutil hover:text-st-texto'
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      {cena.transicao.tipo !== 'corte' && (
        <Slider
          rotulo="Duração"
          valor={Math.round(cena.transicao.dura * 100)}
          min={5}
          max={150}
          onChange={(v) => atualizarCena(cena.id, { transicao: { ...cena.transicao, dura: v / 100 } })}
          formatar={(v) => `${(v / 100).toFixed(2)}s`}
        />
      )}

      <Subtitulo>Saída do personagem</Subtitulo>
      <div className="flex flex-wrap gap-1">
        {SAIDAS.map((x) => (
          <button
            key={x}
            onClick={() => set({ saida: x })}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${m.saida === x ? 'bg-ui-acento text-white' : 'bg-ui-painel2 text-st-sutil hover:text-st-texto'}`}
          >
            {x}
          </button>
        ))}
      </div>

      <Subtitulo>Texto</Subtitulo>
      <div className="flex flex-wrap gap-1">
        {ESTILOS_TEXTO.map((x) => (
          <button
            key={x}
            onClick={() => atualizarCena(cena.id, { animTexto: { ...cena.animTexto, estilo: x } })}
            title={x === 'palavra' ? 'Palavra por palavra — entra junto com a voz quando o texto bate com a narração' : undefined}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
              cena.animTexto.estilo === x ? 'bg-ui-acento text-white' : 'bg-ui-painel2 text-st-sutil hover:text-st-texto'
            }`}
          >
            {x === 'maquina' ? 'máquina' : x}
          </button>
        ))}
      </div>
    </Painel>
  );
}

/* ───────────── editor de curva bezier ───────────── */

const W = 240;
const H = 132;
const PAD = 14;
const YMIN = -0.5;
const YMAX = 1.7;

const px = (x: number) => PAD + x * (W - 2 * PAD);
const py = (y: number) => PAD + ((YMAX - y) / (YMAX - YMIN)) * (H - 2 * PAD);

function EditorBezier({ valor, onChange }: { valor: Easing; onChange: (e: Easing) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const [x1, y1, x2, y2] = valor;

  function arrastar(indice: 0 | 1) {
    return (e: React.PointerEvent) => {
      e.preventDefault();
      const alvo = e.currentTarget as Element;
      alvo.setPointerCapture(e.pointerId);
      const mover = (ev: PointerEvent) => {
        const r = svg.current!.getBoundingClientRect();
        const sx = ((ev.clientX - r.left) / r.width) * W;
        const sy = ((ev.clientY - r.top) / r.height) * H;
        const x = Math.min(1, Math.max(0, (sx - PAD) / (W - 2 * PAD)));
        const y = Math.min(YMAX, Math.max(YMIN, YMAX - ((sy - PAD) / (H - 2 * PAD)) * (YMAX - YMIN)));
        const r2 = (v: number) => Math.round(v * 100) / 100;
        onChange(indice === 0 ? [r2(x), r2(y), x2, y2] : [x1, y1, r2(x), r2(y)]);
      };
      const soltar = () => {
        alvo.removeEventListener('pointermove', mover as EventListener);
        alvo.removeEventListener('pointerup', soltar);
      };
      alvo.addEventListener('pointermove', mover as EventListener);
      alvo.addEventListener('pointerup', soltar);
    };
  }

  const p0 = [px(0), py(0)];
  const p3 = [px(1), py(1)];
  const c1 = [px(x1), py(y1)];
  const c2 = [px(x2), py(y2)];

  return (
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none select-none rounded-md bg-ui-fundo">
      {/* grade */}
      {[0, 0.25, 0.5, 0.75, 1].map((g) => (
        <g key={g} stroke="#221E33" strokeWidth={1}>
          <line x1={px(g)} y1={PAD / 2} x2={px(g)} y2={H - PAD / 2} />
          <line x1={PAD / 2} y1={py(g)} x2={W - PAD / 2} y2={py(g)} />
        </g>
      ))}
      <line x1={p0[0]} y1={p0[1]} x2={p3[0]} y2={p3[1]} stroke="#2F2A45" strokeDasharray="3 3" />
      {/* alças */}
      <line x1={p0[0]} y1={p0[1]} x2={c1[0]} y2={c1[1]} stroke="#5B5674" strokeWidth={1.2} />
      <line x1={p3[0]} y1={p3[1]} x2={c2[0]} y2={c2[1]} stroke="#5B5674" strokeWidth={1.2} />
      {/* curva */}
      <path
        d={`M${p0[0]} ${p0[1]} C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p3[0]} ${p3[1]}`}
        fill="none"
        stroke="var(--acento2)"
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <circle cx={p0[0]} cy={p0[1]} r={3} fill="#8A84A6" />
      <circle cx={p3[0]} cy={p3[1]} r={3} fill="#8A84A6" />
      {[c1, c2].map((c, i) => (
        <circle
          key={i}
          cx={c[0]}
          cy={c[1]}
          r={6}
          fill="#fff"
          stroke="var(--acento)"
          strokeWidth={2.5}
          className="cursor-grab active:cursor-grabbing"
          onPointerDown={arrastar(i as 0 | 1)}
        />
      ))}
    </svg>
  );
}
