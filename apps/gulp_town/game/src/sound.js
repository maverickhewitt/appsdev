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
// a bouncy ukulele march in C
const CH = [
  [36, 60, 64, 67],
  [43, 59, 62, 67],
  [45, 60, 64, 69],
  [41, 60, 65, 69],
  [36, 60, 64, 67],
  [41, 60, 65, 69],
  [43, 59, 62, 65],
  [36, 60, 64, 67],
];
const TUNE = [
  [76, 0, 79, 0, 76, 74, 72, 0],
  [74, 0, 79, 0, 74, 0, 0, 71],
  [72, 0, 76, 0, 81, 0, 79, 76],
  [77, 0, 0, 76, 77, 0, 0, 0],
  [79, 79, 0, 76, 84, 0, 79, 0],
  [81, 0, 77, 0, 81, 0, 84, 0],
  [83, 0, 79, 0, 77, 0, 74, 0],
  [72, 0, 76, 0, 72, 0, 0, 0],
];
let step = 0,
  next = 0,
  rushing = false,
  hurry = false;
const EIGHTH = 60 / 124 / 2;
/** Frenzy: faster, with a beat. Hurry: the last ten seconds. */
export const setRush = (on, last) => {
  rushing = on;
  hurry = last;
};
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
      tone(hz(n), hz(n), 0.22, { ...o, v: 0.17, type: 'triangle' });
      tone(hz(n + 12), hz(n + 12), 0.12, { ...o, v: 0.05 });
      if (bar > 7) tone(hz(n - 5), hz(n - 5), 0.2, { ...o, v: 0.05, type: 'triangle' });
    }
    if (i === 0 || i === 4)
      tone(hz(c[0] + (i ? 7 : 0) + 12), hz(c[0] + (i ? 7 : 0) + 12), 0.24, {
        ...o,
        v: 0.26,
        type: 'triangle',
      });
    if (i === 2 || i === 6 || i === 7)
      c.slice(1).forEach((k, q) =>
        tone(hz(k), hz(k), 0.13, { ...o, v: 0.06, type: 'triangle', at: q * 0.012 }),
      );
    if (rushing || hurry)
      tone(i % 2 ? 1700 : 160, i % 2 ? 1300 : 55, i % 2 ? 0.035 : 0.11, { ...o, v: i % 2 ? 0.04 : 0.3 });
    step = (step + 1) % 128;
    next += EIGHTH * (rushing ? 0.76 : hurry ? 0.86 : 1);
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
    music.gain.value = 0.8;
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
const note = (k) => hz(60 + [0, 2, 4, 7, 9][k % 5] + 12 * Math.floor(k / 5));
export const play = {
  /** A gulp: a deep one for big things, a step higher for each one in a row. */
  eat: (tier, chain) => {
    const f = note(Math.min(17, chain - 1));
    tone(f * 0.55, f, 0.07, { type: 'triangle', v: 0.3 });
    tone(f, f, 0.16, { v: 0.2, at: 0.05 });
    if (tier > 2) tone(330 - tier * 22, 90 - tier * 4, 0.2, { v: 0.3 });
    if (tier > 4) tone(120, 45, 0.34, { v: 0.34, at: 0.04 });
  },
  grow: () =>
    [0, 2, 3, 5].forEach((k, i) =>
      tone(note(k + 2), note(k + 2) * 1.02, 0.22, { type: 'triangle', v: 0.26, at: i * 0.07 }),
    ),
  gold: () => [84, 88, 91].forEach((n, i) => tone(hz(n), hz(n), 0.35, { v: 0.14, at: 0.06 + i * 0.05 })),
  clock: () => [79, 84].forEach((n, i) => tone(hz(n), hz(n), 0.26, { v: 0.28, at: i * 0.1 })),
  gift: () => [3, 5, 4, 7].forEach((k, i) => tone(note(k + 5), note(k + 5), 0.24, { v: 0.22, at: i * 0.09 })),
  rush: () =>
    [0, 1, 2, 3, 4, 5, 6, 7].forEach((k, i) =>
      tone(note(k + 3), note(k + 3) * 1.02, 0.24, { type: 'triangle', v: 0.24, at: i * 0.05 }),
    ),
  boss: () => {
    tone(200, 32, 0.9, { v: 0.45 });
    [72, 76, 79, 84, 88, 91].forEach((n, i) =>
      tone(hz(n), hz(n), 0.4, { type: 'triangle', v: 0.24, at: 0.35 + i * 0.09 }),
    );
  },
  no: () => tone(150, 110, 0.12, { type: 'triangle', v: 0.22 }),
  tick: (left) => tone(left < 4 ? 1040 : 780, left < 4 ? 1000 : 740, 0.07, { v: 0.2 }),
  over: () =>
    [72, 69, 65, 60].forEach((n, i) =>
      tone(hz(n), hz(n) * 0.98, 0.4, { type: 'triangle', v: 0.28, at: i * 0.17 }),
    ),
  tap: () => tone(420, 640, 0.09, { type: 'triangle', v: 0.25 }),
};
