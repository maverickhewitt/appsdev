let ctx,
  out,
  music,
  muted = false;
const hz = (m) => 440 * 2 ** ((m - 69) / 12),
  SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
function tone(a, b, time, { type = 'sine', v = 0.3, at = 0, to = out, t0 } = {}) {
  if (!ctx) return;
  const t = (t0 ?? ctx.currentTime) + at,
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(a, t);
  o.frequency.exponentialRampToValueAtTime(b, t + time);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  o.connect(g).connect(to);
  o.start(t);
  o.stop(t + time + 0.02);
}
// a slow cafe waltz in F
const CH = [
  [41, 60, 64, 69],
  [38, 60, 65, 69],
  [43, 58, 62, 65],
  [36, 58, 62, 64],
  [41, 60, 64, 69],
  [46, 58, 62, 65],
  [36, 58, 64, 67],
  [41, 57, 60, 65],
];
const TUNE = [
  [72, 0, 0, 76, 77, 0],
  [77, 0, 0, 74, 72, 0],
  [70, 0, 74, 0, 77, 0],
  [76, 0, 72, 0, 0, 0],
  [81, 0, 0, 79, 77, 0],
  [74, 0, 77, 0, 79, 0],
  [76, 0, 74, 0, 72, 0],
  [77, 0, 0, 0, 0, 0],
];
let step = 0,
  next = 0,
  rushing = false;
const EIGHTH = (60 / 112 / 2) * 1.15;
/** Sugar Rush: the same tune, faster, with a beat. */
export const setRush = (on) => {
  rushing = on;
};
function fill() {
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.25) {
    const bar = Math.floor(step / 6) % 16,
      i = step % 6,
      c = CH[bar % 8],
      n = TUNE[bar % 8][i] + (bar > 7 && i > 3 ? 0 : 0),
      o = { to: music, t0: next };
    if (n) {
      tone(hz(n), hz(n), 0.7, { ...o, v: 0.16 });
      tone(hz(n + 12), hz(n + 12), 0.35, { ...o, v: 0.04 });
      if (bar > 7) tone(hz(n - 5), hz(n - 5), 0.5, { ...o, v: 0.05, type: 'triangle' });
    }
    if (!i) tone(hz(c[0] + 12), hz(c[0] + 12), 0.6, { ...o, v: 0.2, type: 'triangle' });
    if (i === 2 || i === 4)
      for (const k of c.slice(1)) tone(hz(k), hz(k), 0.3, { ...o, v: 0.05, type: 'triangle' });
    if (rushing) {
      tone(i % 2 ? 1500 : 150, i % 2 ? 1200 : 60, i % 2 ? 0.04 : 0.12, { ...o, v: i % 2 ? 0.04 : 0.3 });
      if (n) tone(hz(n + 7), hz(n + 7), 0.2, { ...o, v: 0.06, type: 'triangle' });
    }
    step = (step + 1) % 96;
    next += EIGHTH * (rushing ? 0.66 : 1);
  }
}
export function unlock() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ctx = new C();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.9;
    out.connect(ctx.destination);
    music = ctx.createGain();
    music.gain.value = 0.55;
    music.connect(out);
    setInterval(fill, 60);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export const mute = (m) => {
  muted = m;
  if (out) out.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.02);
};
export const sleep = (s) => {
  if (ctx) s ? ctx.suspend() : ctx.resume();
};
export const play = {
  drop: () => tone(620, 380, 0.12, { type: 'triangle', v: 0.25 }),
  thud: (tier, sp) => tone(300 - tier * 20, 130 - tier * 7, 0.13, { v: Math.min(0.32, 0.08 + sp * 0.03) }),
  merge: (tier, chain) => {
    const f = hz(65 + SCALE[Math.min(10, chain - 1 + Math.floor(tier / 3))]);
    tone(f * 0.5, f, 0.1, { type: 'triangle', v: 0.3 });
    tone(f, f, 0.32, { type: 'triangle', v: 0.3, at: 0.05 });
    tone(f * 1.5, f * 1.5, 0.35, { v: 0.16, at: 0.12 });
    if (tier > 5) tone(f * 2, f * 2, 0.6, { v: 0.14, at: 0.2 });
  },
  fresh: () =>
    [0, 2, 3, 5, 7].forEach((s, i) =>
      tone(hz(77 + SCALE[s] - 12), hz(77 + SCALE[s] - 12), 0.26, {
        type: 'triangle',
        v: 0.2,
        at: 0.2 + i * 0.08,
      }),
    ),
  shake: () =>
    [0, 1, 2, 3, 4].forEach((i) =>
      tone(i % 2 ? 260 : 200, i % 2 ? 200 : 260, 0.15, { type: 'triangle', v: 0.25, at: i * 0.15 }),
    ),
  over: () =>
    [72, 69, 65, 60].forEach((n, i) =>
      tone(hz(n), hz(n) * 0.98, 0.4, { type: 'triangle', v: 0.28, at: i * 0.17 }),
    ),
  rush: () =>
    [0, 2, 4, 5, 7, 9].forEach((s, i) =>
      tone(hz(65 + SCALE[s]), hz(65 + SCALE[s]) * 1.02, 0.3, { type: 'triangle', v: 0.26, at: i * 0.06 }),
    ),
  gift: () =>
    [3, 5, 4, 7].forEach((s, i) =>
      tone(hz(72 + SCALE[s]), hz(72 + SCALE[s]), 0.24, { v: 0.24, at: i * 0.09 }),
    ),
  gold: () => [84, 89, 93].forEach((n, i) => tone(hz(n), hz(n), 0.4, { v: 0.16, at: 0.08 + i * 0.05 })),
  warn: () => tone(880, 800, 0.08, { v: 0.12 }),
  tap: () => tone(420, 640, 0.09, { type: 'triangle', v: 0.25 }),
};
