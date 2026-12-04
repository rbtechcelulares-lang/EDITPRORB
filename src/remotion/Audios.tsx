import React, { useMemo } from 'react';
import { Html5Audio, Sequence, staticFile, useVideoConfig } from 'remotion';
import type { Projeto } from '@/lib/schema';
import { dbParaGanho, duracaoDoSom, urlDaTrilha, urlDoSom } from '@/lib/sons';

/**
 * Caminhos do app ("/sons/x.wav"): no editor ficam como estão; no render local vêm da pasta public
 * do bundle (staticFile); no Lambda, de `base` (o endereço do app na Vercel).
 */
/** Endereço do app para quem está fundo na árvore (personagens emoji). */
export const BaseApp = React.createContext<string | undefined>(undefined);

export function absoluta(url: string, base?: string) {
  if (!url.startsWith('/')) return url;
  if (base) return base.replace(/\/$/, '') + url;
  return staticFile(url.slice(1));
}

/**
 * Todo o som do comercial: efeitos presos ao tempo, trilha em laço (abaixa sob a voz) e narração.
 * `semEfeitos` = olho da camada Som fechado no editor.
 */
export const Audios: React.FC<{ projeto: Projeto; base?: string; semEfeitos?: boolean }> = ({ projeto, base, semEfeitos }) => {
  const { fps } = useVideoConfig();
  const trilha = urlDaTrilha(projeto.trilha);
  const narracao = projeto.narracao.arquivo;
  const ganhoTrilha = dbParaGanho(projeto.trilha.volumeDb);

  // intervalos de fala para o ducking
  const fala = useMemo(() => projeto.narracao.palavras.map((w) => [w.inicio - 0.12, w.fim + 0.18] as const), [projeto.narracao.palavras]);
  const abaixar = projeto.trilha.ducking && !!narracao && fala.length > 0;

  const volumeTrilha = (f: number) => {
    if (!abaixar) return ganhoTrilha;
    const t = f / fps;
    let d = Infinity;
    for (const [a, b] of fala) {
      if (t >= a && t <= b) {
        d = 0;
        break;
      }
      d = Math.min(d, t < a ? a - t : t - b);
    }
    const k = Math.min(1, d / 0.35);
    return ganhoTrilha * (0.3 + 0.7 * k);
  };

  return (
    <>
      {trilha && <Html5Audio src={absoluta(trilha, base)} loop loopVolumeCurveBehavior="extend" volume={volumeTrilha} name="trilha" />}
      {narracao && <Html5Audio src={absoluta(narracao, base)} name="narração" />}
      {!semEfeitos &&
        projeto.cenas.flatMap((c) =>
          c.sons.map((s, i) => {
            const url = urlDoSom(s.nome, projeto.ativos.sons);
            if (!url) return null;
            const dur = Math.max(1, Math.ceil(duracaoDoSom(s.nome, projeto.ativos.sons) * fps) + 2);
            return (
              <Sequence key={`${c.id}-${i}`} from={Math.round(s.tempo * fps)} durationInFrames={dur} layout="none" name={`som · ${s.nome}`}>
                <Html5Audio src={absoluta(url, base)} volume={dbParaGanho(s.volumeDb)} />
              </Sequence>
            );
          }),
        )}
    </>
  );
};
