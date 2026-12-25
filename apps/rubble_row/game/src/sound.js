let ctx,
  roar,
  out,
  music,
  muted = false;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function tone(a, b, time, { type = 'sine', v = 0.3, at = 0, to = out, t0, low } = {}) {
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
  if (low) {
    const f = ctx.createBiquadFilter();
    f.frequency.value = low;
    o.connect(f).connect(g).connect(to);
  } else o.connect(g).connect(to);
  o.start(t);
  o.stop(t + time + 0.02);
}
// A lazy, heavy groove for people who break things: bass, drums and a few dirty chords.
const BASS = [
  [40, 0, 0, 40, 0, 43, 0, 45],
  [40, 0, 0, 40, 0, 38, 0, 35],
  [33, 0, 0, 33, 0, 36, 0, 38],
  [35, 0, 0, 35, 0, 38, 39, 0],
];
const CH = [[52, 59, 64], [52, 59, 62], [57, 60, 64], [59, 63, 66]];
let step = 0,
  next = 0;
const BEAT = 60 / 92 / 2;
function fill() {
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.25) {
    const bar = Math.floor(step / 8) % 16,
      i = step % 8,
      n = BASS[bar % 4][i],
      o = { to: music, t0: next },
      at = next - ctx.currentTime;
    if (n) tone(hz(n), hz(n), 0.3, { ...o, v: 0.2, type: 'sawtooth', low: 320 });
    if (i === 0 || i === 5) tone(120, 42, 0.22, { ...o, v: 0.34 });
    if (i === 2 || i === 6) knock(1700, 0.13, 0.13, 0.7, at, music);
    if (bar > 3) knock(7800, i % 2 ? 0.03 : 0.05, i % 2 ? 0.03 : 0.045, 1.5, at, music);
    if (bar > 7 && (i === 3 || i === 6)) CH[bar % 4].forEach((m) => tone(hz(m), hz(m), 0.16, { ...o, v: 0.035, type: 'square', low: 1500 }));
    step = (step + 1) % 128;
    next += BEAT;
  }
}
let buffer;
function noises() {
  buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = buffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
/** A short knock of noise. */
function knock(f, time, v, q = 1, at = 0, to = out) {
  if (!ctx || !buffer) return;
  const s = ctx.createBufferSource(),
    b = ctx.createBiquadFilter(),
    g = ctx.createGain(),
    t = ctx.currentTime + at;
  s.buffer = buffer;
  b.type = 'bandpass';
  b.frequency.value = f;
  b.Q.value = q;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  s.connect(b).connect(g).connect(to);
  s.start(t, Math.random());
  s.stop(t + time);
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
    noises();
    // Falling stone: one endless noise, as loud as there is something to fall.
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter();
    s.buffer = buffer;
    s.loop = true;
    f.type = 'lowpass';
    f.frequency.value = 230;
    roar = ctx.createGain();
    roar.gain.value = 0;
    s.connect(f).connect(roar).connect(out);
    s.start();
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
export const rumble = (v) => roar && roar.gain.setTargetAtTime(v, ctx.currentTime, 0.09);
export const play = {
  boom: (near = 1) => {
    knock(90, 1.3, 2.4 * near, 0.5);
    knock(900, 0.22, 1.5 * near, 0.4);
    knock(3600, 0.07, 0.9 * near, 0.6);
    tone(130, 24, 0.95, { v: 0.95 * near });
  },
  stone: (v = 0.3) => knock(180 + Math.random() * 500, 0.14, v, 1.1),
  slab: (v = 0.8) => {
    knock(110, 0.5, v * 1.6, 0.7);
    tone(85, 30, 0.4, { v: v * 0.7 });
  },
  glass: (v = 0.2) => [0, 0.03, 0.08].forEach((at) => (knock(5600, 0.12, v, 2.2, at), tone(2600 + Math.random() * 2600, 3000, 0.13, { v: v * 0.16, type: 'triangle', at }))),
  groan: () => {
    tone(74, 52, 1.5, { type: 'sawtooth', v: 0.2, low: 330 });
    tone(111, 70, 1.3, { type: 'sawtooth', v: 0.12, low: 500, at: 0.1 });
  },
  clang: () => {
    [188, 312, 545, 870].forEach((f, i) => tone(f, f * 0.985, 1.1 - i * 0.2, { v: 0.2 / (i + 1), type: 'triangle' }));
    knock(300, 0.25, 1.9, 0.6);
  },
  winch: () => tone(66, 96, 1.2, { type: 'sawtooth', v: 0.09, low: 600 }),
  rocket: () => {
    knock(1300, 0.9, 1.3, 0.5);
    tone(320, 90, 0.5, { type: 'sawtooth', v: 0.2, low: 1200 });
  },
  toss: () => knock(850, 0.2, 0.3, 0.8),
  stick: () => {
    knock(420, 0.07, 0.8, 1.2);
    tone(980, 980, 0.06, { type: 'square', v: 0.05, at: 0.12 });
  },
  take: () => tone(700, 420, 0.12, { type: 'triangle', v: 0.16 }),
  push: () => {
    knock(500, 0.1, 0.9, 1.2);
    tone(1700, 1700, 0.07, { type: 'square', v: 0.045, at: 0.07 });
  },
  gold: () => [0, 2, 4, 7].forEach((k, i) => tone(hz(79 + k), hz(79 + k), 0.3, { type: 'triangle', v: 0.16, at: i * 0.07 })),
  wipe: () => knock(1500, 0.4, 0.3, 0.7),
  star: (i = 0) => chime([[72, 76], [76, 79], [79, 84, 88]][i], 0.06, 0.16),
  word: () => chime([64, 71, 76], 0.04, 0.12),
  win: () => [[52, 59, 64], [55, 62, 67], [59, 66, 71, 76]].forEach((c, i) => c.forEach((m) => tone(hz(m), hz(m), i > 1 ? 1.3 : 0.3, { type: 'sawtooth', v: 0.08, at: i * 0.2, low: 2200 }))),
  lose: () => [55, 52, 48, 47].forEach((m, i) => tone(hz(m), hz(m) * 0.99, 0.5, { type: 'sawtooth', v: 0.1, at: i * 0.22, low: 900 })),
  tick: () => tone(1500, 1700, 0.05, { v: 0.09, type: 'triangle' }),
  buy: () => run([2, 5, 7, 10], 0.06),
  no: () => run([3, 1], 0.12, 0.18),
  coins: () => [0, 1, 2, 3].forEach((i) => tone(1900 + i * 260, 1900 + i * 260, 0.16, { type: 'triangle', v: 0.09, at: i * 0.06 })),
  tap: () => {
    knock(900, 0.04, 0.3, 2);
    tone(300, 380, 0.06, { type: 'triangle', v: 0.16 });
  },
};
