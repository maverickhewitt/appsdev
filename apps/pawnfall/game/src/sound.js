let ctx,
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
// Low strings and slow drums before a duel.
const CH = [
  [38, 50, 57, 65],
  [38, 50, 57, 64],
  [34, 46, 53, 62],
  [33, 45, 52, 61],
];
const TUNE = [
  [62, 0, 0, 0, 65, 0, 64, 0],
  [62, 0, 0, 0, 57, 0, 0, 0],
  [58, 0, 0, 0, 62, 0, 65, 0],
  [64, 0, 0, 0, 61, 0, 0, 0],
];
let step = 0,
  next = 0;
const BEAT = 60 / 66 / 2;
function fill() {
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.25) {
    const bar = Math.floor(step / 8) % 16,
      i = step % 8,
      c = CH[bar % 4],
      n = bar % 8 > 3 ? TUNE[bar % 4][i] : 0,
      o = { to: music, t0: next };
    if (n) tone(hz(n), hz(n), 1.1, { ...o, v: 0.06, type: 'triangle' });
    if (i === 0) c.forEach((m, j) => tone(hz(m), hz(m) * 1.002, BEAT * 7.6, { ...o, at: j * 0.05, v: j ? 0.03 : 0.09, type: j ? 'sawtooth' : 'triangle', low: 500 }));
    if (i === 0 || i === 5 || (bar % 4 === 3 && i > 5)) tone(88, 42, 0.5, { ...o, v: i ? 0.14 : 0.24 });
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
    noises();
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
  whoosh: (v = 0.3) => knock(900, 0.22, v, 0.8),
  punch: (hard) => {
    knock(420, 0.12, hard ? 1.3 : 0.9, 0.9);
    knock(2400, 0.04, 0.4, 1);
    tone(hard ? 150 : 190, 45, hard ? 0.28 : 0.14, { v: hard ? 0.9 : 0.55 });
  },
  slash: () => {
    knock(5200, 0.2, 0.5, 1.4);
    [2350, 3170, 4480].forEach((f, i) => tone(f, f * 0.98, 0.5 - i * 0.1, { v: 0.07, type: 'triangle' }));
    knock(500, 0.1, 0.7, 1, 0.03);
  },
  draw: () => [2900, 4100].forEach((f) => tone(f * 0.8, f, 0.3, { v: 0.035, type: 'triangle' })),
  charge: () => {
    tone(120, 900, 0.55, { type: 'sawtooth', v: 0.05 });
    tone(300, 1800, 0.55, { v: 0.06 });
  },
  thunder: () => {
    knock(3800, 0.14, 1.2, 0.5);
    knock(160, 1.1, 1.6, 0.6, 0.03);
    tone(70, 30, 0.9, { v: 0.7 });
  },
  slam: () => {
    knock(140, 0.7, 1.8, 0.6);
    knock(1200, 0.16, 0.8, 0.7);
    tone(95, 28, 0.7, { v: 1 });
  },
  shot: () => {
    knock(1500, 0.16, 1.8, 0.4);
    knock(300, 0.5, 0.9, 0.5, 0.02);
    tone(240, 40, 0.2, { type: 'square', v: 0.35 });
  },
  kick: () => {
    knock(260, 0.2, 1.4, 0.8);
    tone(130, 38, 0.35, { v: 0.9 });
  },
  slap: () => {
    knock(2600, 0.07, 1.3, 0.8);
    knock(900, 0.1, 0.6, 1);
  },
  bonk: () => {
    tone(620, 330, 0.22, { v: 0.4, type: 'triangle' });
    knock(700, 0.08, 0.9, 1.4);
  },
  squash: () => {
    knock(180, 0.3, 1.5, 0.7);
    tone(300, 60, 0.35, { v: 0.35, type: 'triangle' });
  },
  spin: () => [0, 0.09, 0.18].forEach((at) => knock(1300, 0.12, 0.3, 1.4, at)),
  clink: (v = 0.1) => [2100, 3350, 5200].forEach((f) => tone(f, f * 0.99, 0.3, { v, type: 'triangle' })),
  star: () => {
    tone(700, 2600, 0.9, { v: 0.1 });
    [2600, 3300, 3900].forEach((f, i) => tone(f, f, 0.5, { v: 0.09, type: 'triangle', at: 1.15 + i * 0.07 }));
  },
  lift: () => tone(160, 620, 0.9, { v: 0.16, type: 'triangle' }),
  heart: () => [0, 0.2].forEach((at) => tone(70, 38, 0.18, { v: 0.9, at })),
  rocket: () => tone(500, 1900, 0.7, { v: 0.035 }),
  boom: () => {
    knock(420, 0.6, 0.8, 0.5);
    tone(110, 40, 0.4, { v: 0.4 });
    [0.1, 0.18, 0.27].forEach((at) => knock(5200, 0.05, 0.2, 2, at));
  },
  bell: () => [0, 1.5].forEach((at) => [98, 196, 233, 294].forEach((f, i) => tone(f, f * 0.996, 2.6, { v: 0.2 / (i + 1), at }))),
  tick: () => tone(1500, 1700, 0.05, { v: 0.09, type: 'triangle' }),
  fall: () => {
    knock(220, 0.3, 0.8, 0.7);
    knock(1800, 0.12, 0.25, 1, 0.05);
  },
  burn: () => knock(1100, 1.1, 0.22, 0.5),
  step: (heavy) => knock(heavy ? 130 : 240, 0.09, heavy ? 0.7 : 0.35, 0.9),
  cheer: (v = 0.5) => [0, 0.08, 0.2, 0.33].forEach((at, i) => knock(700 + i * 260, 1.3, v * 0.5, 0.6, at)),
  soul: () => {
    tone(260, 780, 0.28, { v: 0.09 });
    knock(1500, 0.3, 0.16, 1.2);
  },
  check: () => [50, 57, 62].forEach((m, i) => tone(hz(m), hz(m), 0.9, { type: 'sawtooth', v: 0.1, at: i * 0.05, low: 1400 })),
  mate: () => [[38, 50, 57], [34, 46, 58], [38, 50, 62, 66]].forEach((c, i) => c.forEach((m) => tone(hz(m + 12), hz(m + 12), i > 1 ? 2.2 : 0.55, { type: 'sawtooth', v: 0.09, at: i * 0.5, low: 1600 }))),
  lose: () => [57, 53, 50, 45].forEach((m, i) => tone(hz(m), hz(m), 0.7, { type: 'sawtooth', v: 0.09, at: i * 0.3, low: 900 })),
  coins: () => [0, 1, 2, 3].forEach((i) => tone(1900 + i * 260, 1900 + i * 260, 0.16, { type: 'triangle', v: 0.09, at: i * 0.06 })),
  buy: () => run([2, 5, 7, 10], 0.06),
  no: () => run([3, 1], 0.12, 0.18),
  tap: () => {
    knock(900, 0.04, 0.3, 2);
    tone(300, 380, 0.06, { type: 'triangle', v: 0.16 });
  },
};
