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
// an easy sea waltz in G, six steps a bar
const CH = [
  [43, 59, 62],
  [43, 59, 62],
  [48, 60, 64],
  [43, 59, 62],
  [40, 59, 64],
  [45, 60, 64],
  [50, 60, 66],
  [43, 59, 62],
];
const TUNE = [
  [74, 0, 71, 67, 0, 71],
  [74, 0, 76, 74, 0, 0],
  [76, 0, 79, 76, 0, 72],
  [74, 0, 71, 67, 0, 0],
  [71, 0, 76, 79, 0, 76],
  [72, 0, 76, 74, 0, 72],
  [69, 0, 72, 74, 0, 78],
  [79, 0, 0, 67, 0, 0],
];
let step = 0,
  next = 0;
const BEAT = 0.205;
function fill() {
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.25) {
    const bar = Math.floor(step / 6) % 16,
      i = step % 6,
      c = CH[bar % 8],
      n = TUNE[bar % 8][i],
      o = { to: music, t0: next };
    if (n) {
      tone(hz(n), hz(n), 0.34, { ...o, v: 0.13, type: 'triangle' });
      tone(hz(n) * 2.004, hz(n) * 2.004, 0.2, { ...o, v: 0.035 });
      if (bar > 7) tone(hz(n - 12), hz(n - 12), 0.3, { ...o, v: 0.06, type: 'triangle' });
    }
    if (i === 0) tone(hz(c[0]), hz(c[0]), 0.5, { ...o, v: 0.26, type: 'triangle' });
    if (i === 2 || i === 4 || i === 5)
      c.slice(1).forEach((k) => tone(hz(k), hz(k), 0.16, { ...o, v: 0.05, type: 'triangle' }));
    step = (step + 1) % 96;
    next += BEAT;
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
  /** A boat sets off: a splash and a toot. */
  sail: () => {
    tone(260, 520, 0.16, { type: 'triangle', v: 0.26 });
    tone(900, 300, 0.22, { v: 0.07, at: 0.03 });
  },
  dock: () => tone(190, 120, 0.14, { type: 'triangle', v: 0.32 }),
  /** One step higher for each animal in a row. */
  board: (n) => {
    const f = note(Math.min(12, n));
    tone(f * 0.7, f, 0.08, { type: 'triangle', v: 0.2 });
    tone(f, f, 0.12, { v: 0.12, at: 0.04 });
  },
  leave: () => {
    run([2, 4, 5, 7], 0.07);
    tone(300, 900, 0.5, { v: 0.1, at: 0.1 });
  },
  bump: () => {
    tone(150, 80, 0.12, { type: 'triangle', v: 0.35 });
    tone(320, 260, 0.07, { v: 0.12 });
  },
  ice: () => [2100, 2600].forEach((f, i) => tone(f, f * 0.9, 0.09, { v: 0.09, at: i * 0.05 })),
  thaw: () => [2600, 3100, 2300, 3500].forEach((f, i) => tone(f, f * 0.8, 0.12, { v: 0.09, at: i * 0.04 })),
  reveal: () => run([5, 9], 0.08, 0.2),
  extra: () => run([0, 2, 4, 7, 9], 0.06),
  won: () => run([0, 2, 4, 5, 4, 5, 7, 10], 0.1, 0.28, 0.4),
  stuck: () =>
    [67, 65, 62, 55].forEach((n, i) => tone(hz(n), hz(n) * 0.98, 0.4, { type: 'triangle', v: 0.28, at: i * 0.17 })),
  coin: () => [88, 93].forEach((n, i) => tone(hz(n), hz(n), 0.2, { v: 0.14, at: i * 0.07 })),
  tap: () => tone(420, 640, 0.09, { type: 'triangle', v: 0.25 }),
};
