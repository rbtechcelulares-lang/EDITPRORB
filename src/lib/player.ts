import { createRef } from 'react';
import type { PlayerRef } from '@remotion/player';

/** Referência única ao Remotion Player do palco (play, pause, seek). */
export const playerRef = createRef<PlayerRef>();

export function tocarOuPausar() {
  playerRef.current?.toggle();
}

export function irParaQuadro(frame: number) {
  playerRef.current?.seekTo(Math.max(0, Math.round(frame)));
}
