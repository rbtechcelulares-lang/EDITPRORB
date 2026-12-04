import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { type Cena, type Estilo, estiloPadrao, type Palavra, palavrasDoTexto } from '@/lib/schema';
import { comAlfa, contraste, type CoresCena } from './cores';
import { larguraLetra, tipoDoEstilo } from './estilo';
import type { LayoutCena } from './layout';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/**
 * Texto cinético: entra palavra a palavra (ou linha inteira / máquina de escrever),
 * palavra-destaque colorida e sublinhada; uma palavra só vira texto gigante ("Achou.").
 */
const normal = (w: string) =>
  w
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/**
 * Cenas presas à voz: cada palavra do texto entra quando a narração fala essa palavra.
 * Devolve o atraso (em quadros, a partir do começo da janela do texto) ou null se o texto não bate com a fala.
 */
export function atrasosPelaVoz(palavras: string[], voz: Palavra[], inicioAbs: number, fimAbs: number, fps: number): number[] | null {
  const cand = voz.filter((w) => w.inicio >= inicioAbs - 0.8 && w.inicio < fimAbs);
  const out: (number | null)[] = [];
  let j = 0;
  let achou = 0;
  for (const p of palavras) {
    const alvo = normal(p);
    let k = -1;
    for (let x = j; x < Math.min(cand.length, j + 4); x++) {
      if (normal(cand[x].palavra) === alvo) {
        k = x;
        break;
      }
    }
    if (k >= 0) {
      out.push(Math.max(0, Math.round((cand[k].inicio - inicioAbs) * fps)));
      j = k + 1;
      achou++;
    } else out.push(null);
  }
  if (!palavras.length || achou < Math.ceil(palavras.length * 0.5)) return null;
  const passo = Math.round(0.085 * fps);
  const r: number[] = [];
  out.forEach((v, i) => r.push(Math.max(v ?? (i ? r[i - 1] + passo : 0), i ? r[i - 1] : 0)));
  return r;
}

export const TextoCinetico: React.FC<{
  cena: Cena;
  layout: LayoutCena;
  cores: CoresCena;
  fonte: string;
  /** narração (para as palavras entrarem junto com a voz) e onde a janela do texto começa no vídeo */
  voz?: Palavra[];
  inicioAbs?: number;
  /** estilo do vídeo: tipografia, maiúsculas e o jeito do destaque */
  estilo?: Estilo;
}> = ({ cena, layout, cores, fonte, voz = [], inicioAbs = 0, estilo = estiloPadrao() }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const palavras = palavrasDoTexto(cena.texto);
  if (!palavras.length) return null;

  const a = cena.animTexto;
  const gigante = a.estilo === 'gigante' || palavras.length === 1;
  const L = layout.texto;
  const tipo = tipoDoEstilo(estilo, fonte);
  // a palavra mais longa tem que caber na largura (largura média da letra na fonte do estilo)
  const maisLonga = Math.max(...palavras.map((p) => p.palavra.length));
  const caixaExtra = estilo.destaque === 'caixa' ? 0.4 : 0;
  const letra = larguraLetra(tipo, estilo.maiusculas);
  let tamanho = Math.min(
    gigante ? L.fonte * 2.1 : palavras.length > 6 ? L.fonte * 0.82 : L.fonte,
    L.largura / ((maisLonga + caixaExtra) * letra),
  );
  // e o bloco inteiro tem que caber na altura da faixa (não invade personagem, cartão nem legenda)
  // (folga de 10%: a caixa/marca-texto e o "pop" de escala do destaque ocupam um pouco mais)
  for (let k = 0; k < 14 && alturaDoBloco(palavras.map((p) => p.palavra.length + caixaExtra), tamanho, letra, L.largura, tipo.altura) * 1.1 > L.alto; k++) tamanho *= 0.92;
  // cor do texto dentro da caixa/marca-texto do destaque
  const sobreDestaque = contraste('#FFFFFF', cores.destaque) >= 3 ? '#FFFFFF' : '#141218';
  const inicio = 0; // o atraso vem da janela do texto (cena.janelas.texto.de)
  const passo = a.estilo === 'linha' ? 0 : Math.round(0.085 * fps);
  const pelaVoz =
    a.estilo === 'palavra' || a.estilo === 'gigante'
      ? atrasosPelaVoz(
          palavras.map((p) => p.palavra),
          voz,
          inicioAbs,
          cena.em + cena.dura,
          fps,
        )
      : null;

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
        fontFamily: `${tipo.familia}, Inter, sans-serif`,
        fontWeight: tipo.peso,
        fontSize: tamanho,
        lineHeight: tipo.altura,
        letterSpacing: tipo.espaco,
        textTransform: estilo.maiusculas ? 'uppercase' : undefined,
        color: cores.texto,
      }}
    >
      {palavras.map((p, i) => {
        const d = pelaVoz ? pelaVoz[i] : inicio + i * passo;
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

        const d0 = p.destaque ? estilo.destaque : null;
        // estilo do destaque: cor da letra e o que vai atrás/embaixo dela
        let corLetra: string | undefined;
        let extraEstilo: React.CSSProperties = {};
        let enfeite: React.ReactNode = null;
        if (d0 === 'sublinhado' || d0 === 'cor') corLetra = cores.destaque;
        if (d0 === 'sublinhado') {
          enfeite = (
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
          );
        } else if (d0 === 'marca-texto') {
          corLetra = sub > 0.45 ? sobreDestaque : undefined;
          enfeite = (
            <span
              style={{
                position: 'absolute',
                left: -tamanho * 0.08,
                right: -tamanho * 0.08,
                top: '14%',
                bottom: '6%',
                zIndex: -1,
                background: comAlfa(cores.destaque, 0.92),
                transformOrigin: 'left center',
                transform: `scaleX(${sub}) skewX(-6deg)`,
                borderRadius: tamanho * 0.06,
              }}
            />
          );
        } else if (d0 === 'caixa') {
          corLetra = sobreDestaque;
          extraEstilo = {
            background: cores.destaque,
            padding: `0 ${tamanho * 0.16}px`,
            borderRadius: tamanho * 0.14,
            boxShadow: `0 ${tamanho * 0.06}px ${tamanho * 0.16}px ${comAlfa('#000000', 0.25)}`,
          };
        } else if (d0 === 'contorno') {
          corLetra = 'transparent';
          extraEstilo = { WebkitTextStroke: `${Math.max(2, tamanho * 0.035)}px ${cores.destaque}` };
        } else if (d0 === 'neon') {
          corLetra = cores.escuro ? '#FFFFFF' : cores.destaque;
          extraEstilo = {
            textShadow: `0 0 ${tamanho * 0.06}px ${cores.destaque}, 0 0 ${tamanho * 0.2}px ${cores.destaque}, 0 0 ${tamanho * 0.45}px ${comAlfa(cores.destaque, 0.8)}`,
          };
        }
        const giroCaixa = d0 === 'caixa' ? interpolate(sub, [0, 1], [-8, -2.5], clamp) : 0;
        const escalaCaixa = d0 === 'caixa' ? interpolate(sub, [0, 1], [0.6, 1], clamp) : 1;

        return (
          <span
            key={i}
            style={{
              position: 'relative',
              zIndex: 0,
              display: 'inline-block',
              transform:
                a.estilo === 'maquina'
                  ? undefined
                  : `translateY(${y}px) scale(${escalaGigante * escalaCaixa}) rotate(${giroCaixa}deg)`,
              opacity: a.estilo === 'maquina' ? 1 : op,
              color: corLetra,
              ...extraEstilo,
            }}
          >
            {conteudo}
            {enfeite}
          </span>
        );
      })}
    </div>
  );
};

/** Altura estimada do texto quebrado em linhas (largura média por letra; mesmo gap do flex). */
function alturaDoBloco(letras: number[], tamanho: number, letra: number, largura: number, alturaLinha: number) {
  const gap = tamanho * 0.26;
  let linhas = 1;
  let atual = 0;
  for (const n of letras) {
    const lw = n * letra * tamanho;
    if (atual > 0 && atual + gap + lw > largura) {
      linhas++;
      atual = lw;
    } else atual += (atual > 0 ? gap : 0) + lw;
  }
  return linhas * tamanho * alturaLinha + (linhas - 1) * tamanho * 0.08;
}
