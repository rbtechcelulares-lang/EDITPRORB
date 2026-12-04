// Gera os efeitos sonoros e a trilha de exemplo por síntese (sem arquivos de terceiros).
// Uso: node scripts/gerar-sons.mjs  →  public/sons/*.wav e public/trilhas/lofi-tech.wav
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const TAU = Math.PI * 2;

/* ───────── utilidades ───────── */

function prng(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wav(amostras, taxa) {
  const n = amostras.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(taxa, 24);
  buf.writeUInt32LE(taxa * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, amostras[i])) * 32767), 44 + i * 2);
  return buf;
}

/** normaliza para o pico pedido e põe fade de 3 ms nas pontas */
function finalizar(a, taxa, pico = 0.89) {
  let m = 0;
  for (const v of a) m = Math.max(m, Math.abs(v));
  const g = m > 0 ? pico / m : 1;
  const f = Math.floor(taxa * 0.003);
  for (let i = 0; i < a.length; i++) {
    let e = 1;
    if (i < f) e = i / f;
    if (i > a.length - f) e = (a.length - i) / f;
    a[i] *= g * e;
  }
  return a;
}

function passaBaixa(a, taxa, corte) {
  const fc = typeof corte === 'function' ? corte : () => corte;
  let y = 0;
  for (let i = 0; i < a.length; i++) {
    const k = 1 - Math.exp((-TAU * fc(i / taxa)) / taxa);
    y += k * (a[i] - y);
    a[i] = y;
  }
  return a;
}

function passaAlta(a, taxa, corte) {
  const b = Float32Array.from(a);
  passaBaixa(b, taxa, corte);
  for (let i = 0; i < a.length; i++) a[i] -= b[i];
  return a;
}

function som(dura, taxa, fn) {
  const n = Math.round(dura * taxa);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = fn(i / taxa, i);
  return a;
}

const env = (t, ataque, decai) => (t < ataque ? t / ataque : Math.exp(-(t - ataque) / decai));

/* ───────── efeitos ───────── */

const T = 44100;
const efeitos = {
  'pop-bolha-1': () => {
    let fase = 0;
    return som(0.18, T, (t) => {
      fase += (TAU * (380 + 900 * (1 - Math.exp(-t / 0.02)))) / T;
      return Math.sin(fase) * env(t, 0.002, 0.035);
    });
  },
  'pop-bolha-2': () => {
    let fase = 0;
    return som(0.2, T, (t) => {
      fase += (TAU * (300 + 700 * (1 - Math.exp(-t / 0.025)))) / T;
      return (Math.sin(fase) + 0.25 * Math.sin(2 * fase)) * env(t, 0.002, 0.045);
    });
  },
  'whoosh-1': () => {
    const r = prng(7);
    const a = som(0.6, T, (t) => (r() * 2 - 1) * Math.sin(Math.PI * Math.min(1, t / 0.6)) ** 2);
    return passaBaixa(a, T, (t) => 300 + 3200 * Math.sin(Math.PI * Math.min(1, t / 0.6)));
  },
  'ding-1': () =>
    som(0.9, T, (t) => {
      const e = env(t, 0.003, 0.28);
      return (Math.sin(TAU * 1318.5 * t) + 0.45 * Math.sin(TAU * 2637 * t) * Math.exp(-t / 0.1) + 0.2 * Math.sin(TAU * 3955 * t) * Math.exp(-t / 0.05)) * e;
    }),
  'brilho-1': () => {
    const r = prng(11);
    const notas = Array.from({ length: 9 }, (_, i) => ({ t0: i * 0.07 + r() * 0.03, f: 2200 + r() * 2600 }));
    return som(0.8, T, (t) => notas.reduce((s, n) => (t >= n.t0 ? s + Math.sin(TAU * n.f * (t - n.t0)) * Math.exp(-(t - n.t0) / 0.06) : s), 0));
  },
  'glitch-1': () => {
    const r = prng(23);
    const blocos = Array.from({ length: 12 }, () => ({ f: 80 + r() * 1400, ruido: r() > 0.6, liga: r() > 0.2 }));
    return som(0.35, T, (t, i) => {
      const b = blocos[Math.min(blocos.length - 1, Math.floor((t / 0.35) * blocos.length))];
      if (!b.liga) return 0;
      const v = b.ruido ? r() * 2 - 1 : Math.sign(Math.sin(TAU * b.f * t));
      return Math.round(v * 4) / 4 * 0.7 * (i % 3 === 0 ? 1 : 0.8);
    });
  },
  'caixa-1': () => {
    const r = prng(5);
    return som(0.7, T, (t) => {
      const clique = t < 0.06 ? (r() * 2 - 1) * Math.exp(-t / 0.012) : 0;
      const t2 = t - 0.08;
      const sino = t2 > 0 ? (Math.sin(TAU * 2093 * t2) + 0.8 * Math.sin(TAU * 2637 * t2) + 0.3 * Math.sin(TAU * 4186 * t2)) * env(t2, 0.002, 0.18) : 0;
      return clique * 0.8 + sino * 0.6;
    });
  },
  'swish-1': () => {
    const r = prng(13);
    const a = som(0.4, T, (t) => (r() * 2 - 1) * env(t, 0.12, 0.07));
    return passaAlta(passaBaixa(a, T, (t) => 1500 + 6000 * Math.min(1, t / 0.15)), T, 700);
  },
  'riser-1': () => {
    const r = prng(17);
    let fase = 0;
    const a = som(1.6, T, (t) => {
      const p = t / 1.6;
      fase += (TAU * (180 + 1100 * p * p)) / T;
      return (0.55 * Math.sin(fase) + 0.45 * (r() * 2 - 1)) * p ** 1.6;
    });
    return passaBaixa(a, T, (t) => 500 + 7000 * (t / 1.6) ** 2);
  },
  'notificacao-1': () =>
    som(0.5, T, (t) => {
      const a = Math.sin(TAU * 880 * t) * env(t, 0.003, 0.08) * (t < 0.16 ? 1 : 0);
      const t2 = t - 0.12;
      const b = t2 > 0 ? (Math.sin(TAU * 1318.5 * t2) + 0.3 * Math.sin(TAU * 2637 * t2)) * env(t2, 0.003, 0.12) : 0;
      return a + b;
    }),
  'impacto-1': () => {
    const r = prng(29);
    let fase = 0;
    return som(0.7, T, (t) => {
      fase += (TAU * (40 + 90 * Math.exp(-t / 0.05))) / T;
      return Math.sin(fase) * env(t, 0.002, 0.22) + (r() * 2 - 1) * Math.exp(-t / 0.015) * 0.6;
    });
  },
  'impacto-2': () => {
    const r = prng(31);
    let fase = 0;
    const a = som(0.5, T, (t) => {
      fase += (TAU * (70 + 140 * Math.exp(-t / 0.03))) / T;
      return Math.sin(fase) * env(t, 0.001, 0.09) + (r() * 2 - 1) * Math.exp(-t / 0.01) * 0.8;
    });
    return passaBaixa(a, T, 2500);
  },
  'sucesso-1': () => {
    const notas = [523.25, 659.25, 783.99, 1046.5];
    return som(1.0, T, (t) =>
      notas.reduce((s, f, i) => {
        const t0 = i * 0.09;
        if (t < t0) return s;
        const tt = t - t0;
        return s + (Math.sin(TAU * f * tt) + 0.3 * Math.sin(TAU * 2 * f * tt)) * env(tt, 0.004, i === 3 ? 0.35 : 0.18);
      }, 0),
    );
  },
  'relogio-1': () => {
    const r = prng(37);
    return som(1.2, T, (t) => {
      const k = Math.floor(t / 0.3);
      const tt = t - k * 0.3;
      const f = k % 2 === 0 ? 2400 : 1700;
      return (Math.sin(TAU * f * tt) * 0.7 + (r() * 2 - 1) * 0.5) * Math.exp(-tt / 0.006);
    });
  },
};

/* ───────── trilha lo-fi (laço de 8 compassos) ───────── */

function trilhaLofi() {
  const taxa = 22050;
  const bpm = 88;
  const batida = 60 / bpm;
  const compassos = 8;
  const dura = compassos * 4 * batida;
  const n = Math.round(dura * taxa);
  const a = new Float32Array(n);
  const r = prng(99);
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  // Am7 · Fmaj7 · C · G  (2x)
  const acordes = [
    [57, 60, 64, 67],
    [53, 57, 60, 64],
    [48, 55, 60, 64],
    [55, 59, 62, 67],
  ];
  const somar = (t0, dur, fn) => {
    const i0 = Math.floor(t0 * taxa);
    const i1 = Math.min(n, Math.floor((t0 + dur) * taxa));
    for (let i = i0; i < i1; i++) a[(i + n) % n] += fn((i - i0) / taxa);
  };
  for (let c = 0; c < compassos; c++) {
    const t0 = c * 4 * batida;
    const ac = acordes[c % 4];
    // piano elétrico suave
    for (const nota of ac) {
      const f = hz(nota);
      somar(t0, 4 * batida, (t) => {
        const trem = 1 + 0.15 * Math.sin(TAU * 4.5 * t);
        return (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * 2.001 * t) * Math.exp(-t / 0.4)) * env(t, 0.02, 1.6) * 0.08 * trem;
      });
    }
    // baixo
    const raizN = hz(ac[0] - 12);
    for (const b of [0, 2.5]) somar(t0 + b * batida, 1.4 * batida, (t) => Math.sin(TAU * raizN * t) * env(t, 0.01, 0.5) * 0.22);
    for (let k = 0; k < 4; k++) {
      const tb = t0 + k * batida;
      // bumbo nos tempos 1 e 3 (+ fantasma)
      if (k === 0 || k === 2) {
        let fase = 0;
        somar(tb, 0.35, (t) => {
          fase += (TAU * (45 + 80 * Math.exp(-t / 0.03))) / taxa;
          return Math.sin(fase) * Math.exp(-t / 0.12) * 0.5;
        });
      }
      // caixa nos tempos 2 e 4
      if (k === 1 || k === 3) somar(tb, 0.25, (t) => (r() * 2 - 1) * Math.exp(-t / 0.05) * 0.16 + Math.sin(TAU * 190 * t) * Math.exp(-t / 0.04) * 0.1);
      // chimbal em colcheias, com swing
      for (const s of [0, 0.58]) somar(tb + s * batida, 0.05, (t) => (r() * 2 - 1) * Math.exp(-t / 0.012) * (s ? 0.05 : 0.07));
    }
  }
  passaBaixa(a, taxa, 4200); // calor de fita
  // chiado de vinil
  for (let i = 0; i < n; i++) a[i] += (r() * 2 - 1) * 0.004 + (r() > 0.9995 ? (r() - 0.5) * 0.08 : 0);
  return { amostras: finalizar(a, taxa, 0.8), taxa };
}

/* ───────── gravar ───────── */

mkdirSync(join(raiz, 'public/sons'), { recursive: true });
mkdirSync(join(raiz, 'public/trilhas'), { recursive: true });
for (const [nome, fn] of Object.entries(efeitos)) {
  writeFileSync(join(raiz, 'public/sons', `${nome}.wav`), wav(finalizar(fn(), T, nome === 'glitch-1' ? 0.5 : 0.89), T));
}
const t = trilhaLofi();
writeFileSync(join(raiz, 'public/trilhas/lofi-tech.wav'), wav(t.amostras, t.taxa));
console.log(`${Object.keys(efeitos).length} efeitos + 1 trilha gerados em public/`);
