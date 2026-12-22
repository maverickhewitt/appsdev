let ctx,
  out,
  music,
  tone1,
  noise,
  muted = false,
  step = 0,
  next = 0,
  mood = 'menu';
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function tone(a, b, time, { type = 'sine', v = 0.3, at = 0, to = out, t0, soft = 0.008 } = {}) {
  if (!ctx) return;
  const t = (t0 ?? ctx.currentTime) + at,
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(a, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, b), t + time);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + soft);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  o.connect(g).connect(to);
  o.start(t);
  o.stop(t + time + 0.02);
}
function hiss(f0, f1, time, { v = 0.3, at = 0, to = out, t0, type = 'lowpass', q = 0.8, soft = 0.005 } = {}) {
  if (!ctx) return;
  const t = (t0 ?? ctx.currentTime) + at,
    s = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain();
  s.buffer = noise;
  s.loop = true;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + time);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + soft);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  s.connect(f).connect(g).connect(to);
  s.start(t, Math.random());
  s.stop(t + time + 0.02);
}
// Driving film-trailer synths in A minor.
const CH = [
  [45, 57, 60, 64],
  [41, 57, 60, 65],
  [48, 55, 60, 64],
  [43, 55, 59, 62],
  [45, 57, 60, 64],
  [41, 57, 60, 65],
  [50, 57, 62, 65],
  [40, 56, 59, 64],
];
const LEAD = [
  [76, 0, 0, 74, 0, 72, 0, 0, 74, 0, 0, 72, 0, 69, 0, 0],
  [72, 0, 0, 74, 0, 76, 0, 0, 77, 0, 76, 0, 74, 0, 72, 0],
  [79, 0, 0, 76, 0, 72, 0, 0, 76, 0, 0, 74, 0, 72, 0, 0],
  [74, 0, 71, 0, 67, 0, 71, 0, 74, 0, 0, 0, 0, 0, 0, 0],
  [76, 0, 0, 79, 0, 81, 0, 0, 79, 0, 0, 76, 0, 72, 0, 0],
  [77, 0, 0, 76, 0, 72, 0, 0, 77, 0, 79, 0, 81, 0, 0, 0],
  [81, 0, 0, 77, 0, 74, 0, 0, 77, 0, 0, 76, 0, 74, 0, 0],
  [76, 0, 0, 0, 71, 0, 0, 0, 68, 0, 71, 0, 76, 0, 0, 0],
];
const BPM = 134,
  S16 = 60 / BPM / 4;
export const setMood = (m) => {
  mood = m;
};
/** 1 is clear, 0 is under water: used for slow motion and choosing powers. */
export const clear = (k) => {
  if (tone1) tone1.frequency.setTargetAtTime(300 + k * k * 16000, ctx.currentTime, 0.06);
};
function fill() {
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.04;
  while (next < ctx.currentTime + 0.22) {
    const bar = Math.floor(step / 16) % 16,
      i = step % 16,
      c = CH[bar % 8],
      o = { to: music, t0: next },
      fight = mood === 'boss',
      rush = mood === 'rush',
      calm = mood === 'menu',
      low = c[0] - 12;
    if (i === 0)
      for (const n of c.slice(1)) {
        tone(hz(n), hz(n) * 1.002, S16 * 16, { ...o, v: calm ? 0.07 : 0.045, type: 'sawtooth', soft: 0.25 });
      }
    if (!calm) {
      if (i % 4 === 0) {
        tone(155, 42, 0.17, { ...o, v: 0.55 });
        hiss(3000, 500, 0.03, { ...o, v: 0.12 });
      }
      if (i % 8 === 4) {
        hiss(5200, 1500, 0.15, { ...o, v: 0.2, type: 'bandpass' });
        tone(230, 130, 0.09, { ...o, v: 0.15, type: 'triangle' });
      }
      if (i % 2 === 0 || rush)
        hiss(9000, 7500, i % 4 === 2 ? 0.07 : 0.025, {
          ...o,
          v: i % 4 === 2 ? 0.07 : 0.035,
          type: 'highpass',
        });
      const b = low + [0, 0, 12, 0, 0, 12, 0, 7][i % 8];
      if (i % 4 || fight) tone(hz(b), hz(b), S16 * 0.95, { ...o, v: fight ? 0.2 : 0.16, type: 'sawtooth' });
      if (fight && i % 4 === 0)
        tone(hz(low + (i === 12 ? 1 : 0)), hz(low), 0.3, { ...o, v: 0.16, type: 'square' });
    }
    const a = c[1 + ((i * (rush ? 1 : 1)) % 3)] + (i % 6 > 2 ? 12 : 0) + (rush ? 12 : 0);
    if (calm ? i % 2 === 0 : true)
      tone(hz(a), hz(a), 0.11, { ...o, v: calm ? 0.07 : 0.05, type: 'triangle' });
    const n = LEAD[bar % 8][i];
    if (n && (bar > 7 || rush || calm) && !fight) {
      tone(hz(n), hz(n), 0.32, { ...o, v: calm ? 0.07 : 0.085, type: rush ? 'sawtooth' : 'square' });
      tone(hz(n + 0.09), hz(n), 0.32, { ...o, v: 0.05, type: 'sawtooth' });
    }
    if (fight && i % 8 === 6) tone(hz(c[1] + 13), hz(c[1] + 12), 0.24, { ...o, v: 0.09, type: 'sawtooth' });
    step = (step + 1) % 256;
    next += S16 * (calm ? 1.25 : fight ? 0.94 : 1);
  }
}
export function unlock() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ctx = new C();
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -16;
    squash.ratio.value = 5;
    squash.connect(ctx.destination);
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.85;
    out.connect(squash);
    tone1 = ctx.createBiquadFilter();
    tone1.type = 'lowpass';
    tone1.frequency.value = 16000;
    tone1.connect(out);
    music = ctx.createGain();
    music.gain.value = 0.62;
    music.connect(tone1);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setInterval(fill, 50);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export const mute = (m) => {
  muted = m;
  if (out) out.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, 0.02);
};
export const sleep = (s) => {
  if (ctx) s ? ctx.suspend() : ctx.resume();
};
const PENTA = [0, 3, 5, 7, 10],
  note = (k) => hz(69 + PENTA[k % 5] + 12 * Math.floor(k / 5));
let lastBoom = 0;
export const play = {
  shot: () => {
    tone(900, 320, 0.05, { type: 'triangle', v: 0.035 });
  },
  spark: () => tone(240, 170, 0.04, { type: 'square', v: 0.025 }),
  gem: (n) => {
    const f = note(Math.min(14, n % 15));
    tone(f, f, 0.12, { type: 'triangle', v: 0.13 });
    tone(f * 2, f * 2, 0.16, { v: 0.07, at: 0.03 });
  },
  boom: (big) => {
    if (!ctx || (!big && ctx.currentTime - lastBoom < 0.05)) return;
    lastBoom = ctx.currentTime;
    hiss(big ? 1800 : 2600, big ? 60 : 180, big ? 0.7 : 0.26, { v: big ? 0.55 : 0.26 });
    tone(big ? 130 : 210, big ? 28 : 55, big ? 0.6 : 0.2, { v: big ? 0.55 : 0.26 });
  },
  close: () => {
    hiss(500, 4200, 0.22, { v: 0.22, type: 'bandpass', q: 1.6 });
    tone(1300, 1900, 0.12, { v: 0.09, at: 0.05 });
  },
  gate: () =>
    [0, 2, 4].forEach((k, i) =>
      tone(note(k + 5), note(k + 5), 0.3, { type: 'triangle', v: 0.16, at: i * 0.05 }),
    ),
  hurt: () => {
    hiss(900, 80, 0.45, { v: 0.5 });
    tone(320, 60, 0.4, { type: 'sawtooth', v: 0.25 });
  },
  block: () => {
    tone(1500, 500, 0.3, { type: 'triangle', v: 0.3 });
    hiss(6000, 1500, 0.2, { v: 0.15, type: 'highpass' });
  },
  rush: () => {
    hiss(250, 7000, 0.7, { v: 0.35, type: 'bandpass', q: 1.2, soft: 0.4 });
    [0, 1, 2, 3, 4, 5].forEach((k, i) =>
      tone(note(k + 3), note(k + 3) * 1.01, 0.35, { type: 'sawtooth', v: 0.12, at: i * 0.055 }),
    );
    tone(70, 35, 0.8, { v: 0.5, at: 0.3 });
  },
  roar: () => {
    tone(110, 48, 1.5, { type: 'sawtooth', v: 0.34, soft: 0.15 });
    tone(116, 45, 1.5, { type: 'square', v: 0.16, soft: 0.15 });
    hiss(700, 130, 1.5, { v: 0.45, soft: 0.2 });
  },
  warn: () =>
    [0, 1, 2].forEach((i) => tone(220, 208, 0.42, { type: 'sawtooth', v: 0.17, at: i * 0.62, soft: 0.05 })),
  gun: () => tone(520, 130, 0.14, { type: 'square', v: 0.06 }),
  level: () =>
    [0, 2, 3, 5, 7].forEach((k, i) =>
      tone(note(k + 5), note(k + 5), 0.4, { type: 'triangle', v: 0.2, at: i * 0.07 }),
    ),
  take: () => {
    tone(300, 1200, 0.25, { type: 'triangle', v: 0.25 });
    [5, 7, 9].forEach((k) => tone(note(k), note(k), 0.5, { v: 0.12, at: 0.1 }));
  },
  heart: () => [4, 7].forEach((k, i) => tone(note(k), note(k), 0.3, { v: 0.22, at: i * 0.1 })),
  bossDown: () => {
    hiss(3500, 40, 2, { v: 0.6 });
    tone(95, 22, 1.8, { v: 0.6 });
    [0, 2, 4, 5, 7, 9, 10].forEach((k, i) =>
      tone(note(k + 5), note(k + 5), 0.6, { type: 'triangle', v: 0.17, at: 0.7 + i * 0.08 }),
    );
  },
  over: () => {
    [76, 72, 69, 64, 57].forEach((n, i) =>
      tone(hz(n), hz(n) * 0.985, 0.6, { type: 'triangle', v: 0.24, at: i * 0.17 }),
    );
  },
  tap: () => tone(520, 800, 0.08, { type: 'triangle', v: 0.2 }),
};
