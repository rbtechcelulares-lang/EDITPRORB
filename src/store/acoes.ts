'use client';

/**
 * Ações de alto nível: menus, atalhos de teclado, timeline e palco chamam as mesmas funções.
 */
import {
  adicionarCenaNoFim,
  adicionarSom,
  cenaNoTempo,
  dividirCena,
  duplicarCena,
  excluirCena,
  removerSom,
} from '@/lib/operacoes';
import { irParaQuadro, playerRef } from '@/lib/player';
import { totalQuadros } from '@/lib/schema';
import { useEditor } from './editor';

const st = () => useEditor.getState();

/* ───────────── reprodução ───────────── */

export function buscar(frame: number) {
  const total = totalQuadros(st().projeto);
  const f = Math.max(0, Math.min(total - 1, Math.round(frame)));
  st().setFrame(f);
  irParaQuadro(f);
}

export function pausar() {
  playerRef.current?.pause();
}

function tocar(velocidade: number) {
  st().setVelocidade(velocidade);
  playerRef.current?.play();
}

export function alternarPlay() {
  if (st().tocando) pausar();
  else tocar(1);
}

/** L: toca para a frente; de novo dobra a velocidade (1x → 2x → 4x). */
export function teclaL() {
  const s = st();
  if (!s.tocando || s.velocidade < 0) tocar(1);
  else s.setVelocidade(Math.min(4, s.velocidade * 2));
}

/** J: toca de trás para a frente; de novo dobra (−1x → −2x → −4x). */
export function teclaJ() {
  const s = st();
  if (!s.tocando || s.velocidade > 0) tocar(-1);
  else s.setVelocidade(Math.max(-4, s.velocidade * 2));
}

/** K: pausa. */
export function teclaK() {
  pausar();
  st().setVelocidade(1);
}

export function passo(quadros: number) {
  pausar();
  buscar(st().frame + quadros);
}

function iniciosDasCenas() {
  return st()
    .projeto.cenas.map((c) => c.em)
    .sort((a, b) => a - b);
}

export function cenaAnterior() {
  const s = st();
  const t = s.frame / s.projeto.fps;
  const alvo = [...iniciosDasCenas()].reverse().find((e) => e < t - 0.05) ?? 0;
  pausar();
  buscar(alvo * s.projeto.fps);
}

export function proximaCena() {
  const s = st();
  const t = s.frame / s.projeto.fps;
  const alvo = iniciosDasCenas().find((e) => e > t + 1 / s.projeto.fps);
  if (alvo === undefined) return;
  pausar();
  buscar(alvo * s.projeto.fps);
}

/* ───────────── cenas ───────────── */

export function novaCena() {
  const r = adicionarCenaNoFim(st().projeto, st().cenaSelecionadaId);
  st().alterar(() => r.projeto, { origem: 'menu' });
  st().selecionar({ tipo: 'clipe', trilha: 'cenas', cenaId: r.id });
  const c = r.projeto.cenas.find((x) => x.id === r.id);
  if (c) buscar(c.em * r.projeto.fps);
}

export function duplicarCenaAtual() {
  const id = st().cenaSelecionadaId;
  const r = duplicarCena(st().projeto, id);
  if (r.projeto === st().projeto) return;
  st().alterar(() => r.projeto, { origem: 'menu' });
  st().selecionar({ tipo: 'clipe', trilha: 'cenas', cenaId: r.id });
  const c = r.projeto.cenas.find((x) => x.id === r.id);
  if (c) buscar(c.em * r.projeto.fps);
}

export function excluirCenaAtual() {
  const id = st().cenaSelecionadaId;
  st().alterar((p) => excluirCena(p, id), { origem: 'menu' });
  st().selecionar(null);
}

export function dividirNoPlayhead() {
  const s = st();
  const t = s.frame / s.projeto.fps;
  const c = cenaNoTempo(s.projeto, t);
  if (!c) return;
  const r = dividirCena(s.projeto, c.id, t);
  if (!r.id) return;
  s.alterar(() => r.projeto, { origem: 'menu' });
  st().selecionar({ tipo: 'clipe', trilha: 'cenas', cenaId: r.id });
}

export function aplicarPersonagem(cenaId: string, id: string) {
  if (st().travadas.includes('personagem')) return;
  const c = st().projeto.cenas.find((x) => x.id === cenaId);
  if (!c) return;
  st().atualizarCena(cenaId, { personagem: { id, estado: c.personagem?.estado ?? 'quicar' } }, { origem: 'menu' });
}

/* ───────────── sons ───────────── */

export function adicionarSomEm(nome: string, tempo: number) {
  if (st().travadas.includes('som')) return;
  const r = adicionarSom(st().projeto, nome, tempo);
  st().alterar(() => r.projeto, { origem: 'menu' });
  if (r.local) st().selecionar({ tipo: 'som', ...r.local });
}

export function adicionarSomNoPlayhead(nome = 'pop-bolha-1') {
  adicionarSomEm(nome, st().frame / st().projeto.fps);
}

/* ───────────── seleção ───────────── */

/** Delete/Backspace: remove o que está selecionado na timeline. */
export function removerSelecao() {
  const s = st();
  const sel = s.selecao;
  if (!sel) return;
  if (sel.tipo === 'som') {
    if (s.travadas.includes('som')) return;
    s.alterar((p) => removerSom(p, sel), { origem: 'timeline' });
  } else if (sel.trilha === 'cenas') {
    if (s.projeto.cenas.length <= 1) return;
    s.alterar((p) => excluirCena(p, sel.cenaId), { origem: 'timeline' });
  } else {
    if (s.travadas.includes(sel.trilha)) return;
    const patch = sel.trilha === 'personagem' ? { personagem: null } : sel.trilha === 'texto' ? { texto: '' } : { interface: null };
    s.atualizarCena(sel.cenaId, patch, { origem: 'timeline' });
  }
  s.selecionar(null);
}

/* ───────────── atalhos ───────────── */

export const ATALHOS: [string, string][] = [
  ['Espaço', 'tocar / pausar'],
  ['J · K · L', 'trás · pausa · frente (de novo = 2x, 4x)'],
  ['← →', '1 quadro'],
  ['⇧ ← →', '1 segundo'],
  ['↑ ↓', 'cena anterior / próxima'],
  ['Home · End', 'início / fim'],
  ['S', 'dividir a cena no playhead'],
  ['Delete', 'apagar o selecionado'],
  ['⌘/Ctrl Z', 'desfazer'],
  ['⇧ ⌘/Ctrl Z', 'refazer'],
  ['⌘/Ctrl D', 'duplicar cena'],
  ['+ −', 'zoom da timeline (ou Ctrl + rolagem)'],
  ['0', 'timeline inteira na tela'],
];

function digitando(alvo: EventTarget | null) {
  const el = alvo as HTMLElement | null;
  return !!el?.closest?.('input, textarea, select, [contenteditable="true"], .monaco-editor');
}

export function instalarAtalhos() {
  const aoTeclar = (e: KeyboardEvent) => {
    if (digitando(e.target)) return;
    const s = st();
    const mod = e.metaKey || e.ctrlKey;
    const fps = s.projeto.fps;
    let tratado = true;

    if (mod && e.code === 'KeyZ') {
      if (e.shiftKey) s.refazer();
      else s.desfazer();
    } else if (mod && e.code === 'KeyY') s.refazer();
    else if (mod && e.code === 'KeyD') duplicarCenaAtual();
    else if (mod) tratado = false;
    else
      switch (e.code) {
        case 'Space':
          alternarPlay();
          break;
        case 'KeyJ':
          teclaJ();
          break;
        case 'KeyK':
          teclaK();
          break;
        case 'KeyL':
          teclaL();
          break;
        case 'ArrowLeft':
          passo(e.shiftKey ? -fps : -1);
          break;
        case 'ArrowRight':
          passo(e.shiftKey ? fps : 1);
          break;
        case 'ArrowUp':
          cenaAnterior();
          break;
        case 'ArrowDown':
          proximaCena();
          break;
        case 'Home':
          pausar();
          buscar(0);
          break;
        case 'End':
          pausar();
          buscar(Number.MAX_SAFE_INTEGER);
          break;
        case 'KeyS':
          dividirNoPlayhead();
          break;
        case 'Delete':
        case 'Backspace':
          removerSelecao();
          break;
        case 'Escape':
          s.selecionar(null);
          break;
        case 'Equal':
        case 'NumpadAdd':
          s.setZoomTimeline(s.zoomTimeline * 1.5);
          break;
        case 'Minus':
        case 'NumpadSubtract':
          s.setZoomTimeline(s.zoomTimeline / 1.5);
          break;
        case 'Digit0':
          s.setZoomTimeline(1);
          break;
        default:
          tratado = false;
      }
    if (tratado) e.preventDefault();
  };
  window.addEventListener('keydown', aoTeclar);
  return () => window.removeEventListener('keydown', aoTeclar);
}
