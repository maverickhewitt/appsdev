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
// a skipping garden tune in F
const CH = [
  [41, 57, 60, 65],
  [45, 57, 60, 64],
  [46, 58, 62, 65],
  [48, 58, 60, 64],
  [41, 57, 60, 65],
  [50, 57, 62, 65],
  [46, 58, 62, 65],
  [48, 58, 60, 64],
];
const TUNE = [
  [72, 0, 77, 0, 81, 0, 79, 77],
  [76, 0, 72, 0, 76, 79, 0, 0],
  [77, 0, 74, 77, 0, 82, 81, 0],
  [79, 0, 76, 0, 72, 0, 0, 74],
  [72, 0, 77, 81, 0, 84, 0, 81],
  [81, 0, 77, 0, 74, 77, 0, 0],
  [82, 0, 81, 79, 0, 77, 74, 0],
  [76, 79, 0, 82, 77, 0, 0, 0],
];
let step = 0,
  next = 0;
const BEAT = 60 / 112 / 2;
let rushing = false;
/** Faster, with a beat, during a rush. */
export const setRush = (on) => (rushing = on);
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
    if (rushing) tone(i % 2 ? 1700 : 160, i % 2 ? 1300 : 55, i % 2 ? 0.035 : 0.11, { ...o, v: i % 2 ? 0.05 : 0.32 });
    step = (step + 1) % 128;
    next += BEAT * (rushing ? 0.74 : 1);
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
  /** One flower bursts: a step higher for each one in the wave. */
  pop: (k, gold) => {
    const f = note(Math.min(14, k));
    tone(f * 0.6, f, 0.06, { type: 'triangle', v: 0.17 });
    tone(f, f * 1.01, 0.14, { v: 0.1, at: 0.03 });
    if (gold) [88, 93, 96].forEach((n, i) => tone(hz(n), hz(n), 0.3, { v: 0.09, at: 0.04 + i * 0.05 }));
  },
  boom: (n) => {
    tone(170 + n * 4, 45, 0.3, { v: Math.min(0.45, 0.2 + n * 0.02) });
    tone(900, 2200, 0.2, { v: 0.05 });
  },
  helper: () => run([4, 7, 9, 12], 0.05, 0.2),
  can: () => [0, 1, 2, 3, 4, 5].forEach((i) => tone(900 + (i % 3) * 330, 500 + (i % 3) * 200, 0.12, { v: 0.1, at: i * 0.045 })),
  bees: () => tone(210, 330, 0.55, { type: 'sawtooth', v: 0.06 }),
  sun: () => {
    tone(130, 38, 0.6, { v: 0.45 });
    run([5, 7, 9, 12, 14], 0.04, 0.2);
  },
  rush: () => run([0, 2, 4, 5, 7, 9, 10, 12, 14], 0.055, 0.28),
  calm: () => run([7, 5, 4], 0.1, 0.18),
  fly: () => [84, 88, 91, 96].forEach((n, i) => tone(hz(n), hz(n), 0.22, { v: 0.1, at: i * 0.07 })),
  gift: () => run([2, 5, 4, 7, 9, 12], 0.07, 0.24),
  young: () => tone(260, 210, 0.07, { type: 'triangle', v: 0.14 }),
  buy: () => run([2, 5, 7, 10], 0.06),
  level: () => run([0, 2, 4, 5, 4, 5, 7, 10, 12], 0.09, 0.28, 0.4),
  tap: () => tone(420, 640, 0.09, { type: 'triangle', v: 0.25 }),
};
