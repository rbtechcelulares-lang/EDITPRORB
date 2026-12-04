import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { type Cena, palavrasDoTexto } from '@/lib/schema';
import type { CoresCena } from './cores';
import type { LayoutCena } from './layout';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/**
 * Texto cinético: entra palavra a palavra (ou linha inteira / máquina de escrever),
 * palavra-destaque colorida e sublinhada; uma palavra só vira texto gigante ("Achou.").
 */
export const TextoCinetico: React.FC<{ cena: Cena; layout: LayoutCena; cores: CoresCena; fonte: string }> = ({
  cena,
  layout,
  cores,
  fonte,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const palavras = palavrasDoTexto(cena.texto);
  if (!palavras.length) return null;

  const a = cena.animTexto;
  const gigante = a.estilo === 'gigante' || palavras.length === 1;
  const L = layout.texto;
  const tamanho = gigante ? L.fonte * 2.1 : palavras.length > 6 ? L.fonte * 0.82 : L.fonte;
  const inicio = 0; // o atraso vem da janela do texto (cena.janelas.texto.de)
  const passo = a.estilo === 'linha' ? 0 : Math.round(0.085 * fps);

  // máquina de escrever: quantas letras já apareceram
  const letrasVisiveis = a.estilo === 'maquina' ? Math.max(0, Math.floor((frame - inicio) / 2)) : Infinity;
  let letrasAntes = 0;

  return (
    <div
      style={{
        position: 'absolute',
        left: L.x,
        top: L.y,
        width: L.largura,
        transform: 'translateY(-50%)',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: L.alinhar === 'center' ? 'center' : 'flex-start',
        columnGap: tamanho * 0.26,
        rowGap: tamanho * 0.08,
        fontFamily: `${fonte}, Inter, sans-serif`,
        fontWeight: 800,
        fontSize: tamanho,
        lineHeight: 1.04,
        letterSpacing: '-0.03em',
        color: cores.texto,
      }}
    >
      {palavras.map((p, i) => {
        const d = inicio + i * passo;
        const s = spring({ frame: frame - d, fps, config: { damping: 13, stiffness: 170 } });
        const y = (1 - s) * a.y;
        const op = frame < d ? a.opacidade : interpolate(s, [0, 1], [a.opacidade, 1], clamp);
        const sub = spring({ frame: frame - d - 8, fps, config: { damping: 18, stiffness: 140 } });
        const escalaGigante = gigante ? interpolate(s, [0, 1], [1.4, 1]) : 1;

        let conteudo: React.ReactNode = p.palavra;
        if (a.estilo === 'maquina') {
          const visiveis = Math.max(0, Math.min(p.palavra.length, letrasVisiveis - letrasAntes));
          letrasAntes += p.palavra.length + 1;
          conteudo = p.palavra.slice(0, visiveis);
          if (visiveis === 0) return null;
        }

        return (
          <span
            key={i}
            style={{
              position: 'relative',
              display: 'inline-block',
              transform: a.estilo === 'maquina' ? undefined : `translateY(${y}px) scale(${escalaGigante})`,
              opacity: a.estilo === 'maquina' ? 1 : op,
              color: p.destaque ? cores.destaque : undefined,
            }}
          >
            {conteudo}
            {p.destaque && (
              <span
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: -tamanho * 0.04,
                  height: tamanho * 0.085,
                  borderRadius: tamanho,
                  background: cores.destaque,
                  transformOrigin: 'left center',
                  transform: `scaleX(${sub})`,
                }}
              />
            )}
          </span>
        );
      })}
    </div>
  );
};
