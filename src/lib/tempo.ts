import type { Projeto } from './schema';

/** 203 quadros a 60 fps → "00:00:03:23" (HH:MM:SS:QQ) */
export function timecode(frame: number, fps: number): string {
  const f = Math.max(0, Math.round(frame));
  const totalSeg = Math.floor(f / fps);
  const q = f % fps;
  const h = Math.floor(totalSeg / 3600);
  const m = Math.floor((totalSeg % 3600) / 60);
  const s = totalSeg % 60;
  return [h, m, s, q].map((v) => String(v).padStart(2, '0')).join(':');
}

export function segParaQuadro(seg: number, fps: number) {
  return Math.round(seg * fps);
}

/** índice da cena que está no ar nesse quadro (ou a última antes dele) */
export function indiceCenaNoQuadro(projeto: Projeto, frame: number): number {
  const t = frame / projeto.fps;
  let idx = 0;
  projeto.cenas.forEach((c, i) => {
    if (t >= c.em - 1e-6) idx = i;
  });
  return idx;
}

export function fmtSeg(seg: number, casas = 2) {
  return seg.toFixed(casas);
}
