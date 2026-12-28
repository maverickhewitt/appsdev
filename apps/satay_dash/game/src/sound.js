let ctx,
  out,
  music,
  muted = false;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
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
// a night-market groove on five notes, in D
const CH = [
  [38, 57, 62, 66],
  [38, 57, 62, 66],
  [35, 59, 62, 66],
  [35, 59, 62, 66],
  [43, 59, 62, 67],
  [43, 59, 62, 67],
  [45, 61, 64, 69],
  [45, 61, 64, 69],
];
const TUNE = [
  [78, 0, 74, 76, 0, 78, 81, 0],
  [78, 76, 74, 0, 71, 0, 74, 0],
  [78, 0, 81, 83, 0, 81, 78, 0],
  [76, 78, 76, 74, 71, 0, 0, 0],
  [74, 0, 71, 74, 0, 76, 78, 0],
  [81, 0, 78, 76, 0, 74, 71, 0],
  [76, 0, 76, 78, 0, 76, 73, 0],
  [76, 0, 81, 0, 76, 0, 0, 0],
];
let step = 0,
  next = 0;
const BEAT = 60 / 116 / 2;
let hurry = false;
/** Faster while a customer is about to walk away. */
export const setHurry = (on) => (hurry = on);
function fill() {
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.25) {
    const bar = Math.floor(step / 8) % 16,
      i = step % 8,
      c = CH[bar % 8],
      n = TUNE[bar % 8][i],
      o = { to: music, t0: next };
    if (n) {
      // Struck like a xylophone.
      tone(hz(n), hz(n), 0.24, { ...o, v: 0.15, type: 'triangle' });
      tone(hz(n) * 3.01, hz(n) * 3.01, 0.06, { ...o, v: 0.05 });
      if (bar > 7) tone(hz(n - 12), hz(n - 12), 0.2, { ...o, v: 0.06, type: 'triangle' });
    }
    if (i === 0 || i === 3 || i === 6) tone(hz(c[0]), hz(c[0]), 0.24, { ...o, v: 0.24, type: 'triangle' });
    if (i === 2 || i === 5) c.slice(1).forEach((k) => tone(hz(k), hz(k), 0.12, { ...o, v: 0.045, type: 'triangle' }));
    if (i % 2) tone(2400, 1800, 0.03, { ...o, v: 0.025 });
    if (i === 4) tone(170, 70, 0.09, { ...o, v: 0.2 });
    step = (step + 1) % 128;
    next += BEAT * (hurry ? 0.84 : 1);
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
    music.gain.value = 0.7;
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
const note = (k) => hz(67 + [0, 2, 4, 7, 9][k % 5] + 12 * Math.floor(k / 5));
const run = (keys, gap, v = 0.24, time = 0.26) =>
  keys.forEach((k, i) => tone(note(k), note(k) * 1.01, time, { type: 'triangle', v, at: i * gap }));
export const play = {
  /** Something lands on the hot grill. */
  put: () => {
    tone(230, 120, 0.09, { type: 'triangle', v: 0.3 });
    for (let i = 0; i < 5; i++) tone(3200 + i * 500, 2600 + i * 300, 0.05, { v: 0.03, at: 0.03 + i * 0.03 });
  },
  done: () => [81, 86].forEach((n, i) => tone(hz(n), hz(n), 0.18, { v: 0.16, at: i * 0.07 })),
  burnt: () => tone(210, 70, 0.4, { type: 'sawtooth', v: 0.08 }),
  bin: () => tone(320, 110, 0.14, { type: 'triangle', v: 0.25 }),
  /** One step higher for each dish in a row. */
  serve: (chain) => {
    const f = note(Math.min(12, chain));
    tone(f * 0.7, f, 0.08, { type: 'triangle', v: 0.26 });
    tone(f, f, 0.18, { v: 0.16, at: 0.05 });
  },
  paid: () => [86, 90, 93].forEach((n, i) => tone(hz(n), hz(n), 0.22, { v: 0.15, at: 0.1 + i * 0.06 })),
  left: () => [62, 58, 53].forEach((n, i) => tone(hz(n), hz(n) * 0.97, 0.22, { type: 'triangle', v: 0.26, at: i * 0.1 })),
  come: () => tone(500, 660, 0.08, { v: 0.1 }),
  keep: () => tone(420, 340, 0.1, { type: 'triangle', v: 0.24 }),
  no: () => tone(150, 110, 0.12, { type: 'triangle', v: 0.24 }),
  goal: () => run([0, 2, 4, 5, 7], 0.07),
  buy: () => run([2, 5, 7, 10], 0.06),
  won: () => run([0, 2, 4, 5, 4, 5, 7, 10], 0.1, 0.28, 0.4),
  short: () => [67, 65, 62, 55].forEach((n, i) => tone(hz(n), hz(n) * 0.98, 0.4, { type: 'triangle', v: 0.28, at: i * 0.17 })),
  star: (i) => tone(note(5 + i * 2), note(5 + i * 2) * 1.01, 0.4, { type: 'triangle', v: 0.3 }),
  tap: () => tone(420, 640, 0.09, { type: 'triangle', v: 0.25 }),
};
