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
// Quiet evening chords, like a radio in the corner.
const CH = [
  [38, 57, 60, 65],
  [43, 59, 62, 65],
  [36, 55, 59, 64],
  [45, 55, 60, 64],
  [41, 57, 60, 64],
  [43, 57, 60, 65],
  [36, 55, 59, 62],
  [36, 55, 60, 64],
];
const TUNE = [
  [0, 0, 69, 0, 0, 72, 0, 0],
  [71, 0, 0, 0, 67, 0, 0, 0],
  [0, 0, 67, 0, 71, 0, 0, 0],
  [69, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 69, 0, 0, 72, 0, 76],
  [74, 0, 0, 0, 71, 0, 0, 0],
  [0, 0, 67, 0, 64, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
];
let step = 0,
  next = 0;
const BEAT = 60 / 76 / 2;
function fill() {
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.25) {
    const bar = Math.floor(step / 8) % 16,
      i = step % 8,
      c = CH[bar % 8],
      n = bar > 7 ? 0 : TUNE[bar][i],
      o = { to: music, t0: next };
    if (n) tone(hz(n), hz(n), 0.7, { ...o, v: 0.07 });
    if (i === 0 || i === 5) tone(hz(c[0]), hz(c[0]), 0.7, { ...o, v: 0.16, type: 'triangle' });
    if (i === 0 || i === 3) c.slice(1).forEach((k, j) => tone(hz(k), hz(k), 1.1, { ...o, at: j * 0.025, v: 0.04, type: 'triangle' }));
    step = (step + 1) % 128;
    next += BEAT * (i % 2 ? 0.86 : 1.14);
  }
}
// ---------------------------------------------------------------- real materials are noise: one endless hiss, shaped by what the tool does
let hiss, band, low, amount, motor, motorAmount, buffer;
const RUB = {
  // middle of the sound, how narrow, how loud, how much it follows the speed
  saw: [2300, 0.9, 0.55, 1500],
  plane: [3400, 0.6, 0.42, 1200],
  sand: [5200, 0.5, 0.34, 1600],
  lathe: [1500, 0.7, 0.3, 700],
  burn: [6800, 1.4, 0.16, 300],
  paint: [1900, 0.5, 0.2, 500],
  drill: [2600, 0.8, 0.25, 900],
};
function materials() {
  buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = buffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  hiss = ctx.createBufferSource();
  hiss.buffer = buffer;
  hiss.loop = true;
  band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  low = ctx.createBiquadFilter();
  low.type = 'highshelf';
  low.frequency.value = 5000;
  low.gain.value = -8;
  amount = ctx.createGain();
  amount.gain.value = 0;
  hiss.connect(band).connect(low).connect(amount).connect(out);
  hiss.start();
  motor = ctx.createOscillator();
  motor.type = 'sawtooth';
  const soft = ctx.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = 900;
  motorAmount = ctx.createGain();
  motorAmount.gain.value = 0;
  motor.connect(soft).connect(motorAmount).connect(out);
  motor.start();
}
/** The sound of a tool at work, 0 to 1. `spin` is the speed of a motor. */
export function rub(kind, work, spin = 0) {
  if (!ctx || !band) return;
  const t = ctx.currentTime,
    [f, q, v, more] = RUB[kind] || RUB.sand;
  band.frequency.setTargetAtTime(f + more * work, t, 0.03);
  band.Q.value = q;
  amount.gain.setTargetAtTime(RUB[kind] ? v * work ** 1.3 : 0, t, 0.025);
  motor.frequency.setTargetAtTime(kind === 'lathe' ? 62 + spin * 20 : 60 + spin * 120, t, 0.05);
  motorAmount.gain.setTargetAtTime(spin * (kind === 'lathe' ? 0.05 : 0.11), t, 0.06);
}
/** A short knock of noise. */
function knock(f, time, v, q = 1, at = 0) {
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
  s.connect(b).connect(g).connect(out);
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
    materials();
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
  /** Steel on steel, wood below; deeper nails sound higher. */
  hit: (good, depth) => {
    knock(2600 + depth * 900, 0.09, good ? 0.9 : 0.6, 3);
    tone(210 + depth * 90, 90, 0.12, { type: 'triangle', v: 0.55 });
    tone(1450 + depth * 500, 1400 + depth * 500, good ? 0.22 : 0.08, { v: good ? 0.1 : 0.05 });
  },
  bent: () => tone(700, 420, 0.25, { type: 'sawtooth', v: 0.07 }),
  drop: () => {
    knock(500, 0.12, 0.8, 1.2);
    tone(170, 90, 0.14, { type: 'triangle', v: 0.45 });
    knock(700, 0.07, 0.35, 1.2, 0.16);
  },
  place: () => {
    knock(350, 0.09, 0.6);
    tone(140, 80, 0.1, { type: 'triangle', v: 0.4 });
  },
  swish: () => knock(4200, 0.16, 0.25, 0.8),
  step: () => knock(220, 0.08, 0.35),
  bell: () => chime([88, 84], 0.16, 0.08),
  good: (k) => run([k, k + 2, k + 4], 0.07, 0.2, 0.35),
  perfect: () => {
    run([4, 7, 9, 12], 0.07, 0.22, 0.4);
    chime([86, 93], 0.1, 0.05);
  },
  tada: () => run([0, 2, 4, 5, 7, 9, 12], 0.08, 0.24, 0.5),
  star: (k) => run([5 + k * 2, 7 + k * 2], 0.06, 0.26, 0.4),
  coins: () => [0, 1, 2, 3, 4].forEach((i) => chime([84 + i, 91 + i], 0.05, 0.05)),
  level: () => run([0, 4, 2, 5, 4, 7, 10, 12], 0.07, 0.24, 0.4),
  buy: () => run([2, 5, 7, 10], 0.06),
  no: () => run([3, 1], 0.12, 0.18),
  talk: (k) => [0, 1, 2, 3].forEach((i) => tone(hz(48 + (k % 9) + ((i * 7 + k) % 4) * 2), hz(47 + (k % 9) + ((i * 3) % 4) * 2), 0.09, { type: 'triangle', v: 0.13, at: i * 0.1 })),
  tap: () => {
    knock(900, 0.04, 0.3, 2);
    tone(300, 380, 0.06, { type: 'triangle', v: 0.16 });
  },
};
