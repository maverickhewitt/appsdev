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
// a breezy seaside tune in D
const CH = [
  [38, 57, 62, 66],
  [43, 59, 62, 67],
  [38, 57, 62, 66],
  [45, 57, 61, 64],
  [47, 59, 62, 66],
  [43, 59, 62, 67],
  [40, 55, 59, 64],
  [45, 57, 61, 67],
];
const TUNE = [
  [74, 0, 0, 78, 0, 81, 0, 78],
  [79, 0, 78, 0, 76, 0, 74, 0],
  [78, 0, 0, 81, 0, 86, 0, 0],
  [85, 0, 81, 0, 76, 0, 0, 0],
  [83, 0, 0, 78, 0, 74, 0, 78],
  [79, 0, 83, 0, 81, 0, 79, 0],
  [76, 0, 0, 79, 0, 78, 76, 0],
  [73, 76, 0, 79, 78, 0, 76, 0],
];
let step = 0,
  next = 0;
const BEAT = 60 / 118 / 2;
let rushing = false;
/** Faster, with a beat, during the full-beak dash. */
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
      // Plucked like a ukulele.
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
const chime = (keys, gap = 0.05, v = 0.09) => keys.forEach((n, i) => tone(hz(n), hz(n), 0.3, { v, at: i * gap }));
export const play = {
  /** One fish: a step higher for each one in a streak. */
  fish: (k, gold) => {
    const f = note(Math.min(16, k));
    tone(f * 0.55, f, 0.07, { type: 'triangle', v: 0.2 });
    tone(f, f * 1.01, 0.13, { v: 0.1, at: 0.04 });
    if (gold) chime([88, 93, 96]);
  },
  coin: (k) => chime([84 + (k % 5) * 2, 91 + (k % 5) * 2], 0.05, 0.08),
  close: () => tone(500, 1500, 0.16, { type: 'triangle', v: 0.16 }),
  splash: () => [0, 1, 2, 3, 4, 5].forEach((i) => tone(700 - i * 60, 160, 0.2, { type: i % 2 ? 'sawtooth' : 'triangle', v: 0.09, at: i * 0.025 })),
  shield: () => run([4, 7, 9], 0.06, 0.2),
  saved: () => {
    tone(1200, 300, 0.12, { v: 0.2 });
    run([7, 4], 0.08, 0.15);
  },
  sting: () => {
    tone(320, 70, 0.35, { type: 'sawtooth', v: 0.16 });
    tone(90, 40, 0.3, { v: 0.4 });
  },
  turn: () => run([0, 2, 4, 7], 0.06, 0.24),
  zone: () => run([2, 4, 7, 9], 0.09, 0.2),
  chest: () => {
    run([5, 7, 9, 10, 12], 0.06, 0.26);
    chime([86, 90, 93, 98], 0.08);
  },
  full: () => run([0, 2, 4, 5, 7, 9, 10, 12, 14], 0.05, 0.28),
  pop: () => tone(900, 200, 0.1, { type: 'triangle', v: 0.22 }),
  won: () => run([0, 2, 4, 5, 4, 5, 7, 10, 12], 0.085, 0.27, 0.4),
  buy: () => run([2, 5, 7, 10], 0.06),
  tap: () => tone(420, 640, 0.09, { type: 'triangle', v: 0.25 }),
};
