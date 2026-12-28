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
// a slow, sunny farm waltz-that-is-not-a-waltz, in G
const CH = [
  [43, 59, 62, 67],
  [40, 59, 64, 67],
  [36, 60, 64, 67],
  [38, 57, 62, 66],
  [43, 59, 62, 67],
  [47, 59, 62, 66],
  [36, 60, 64, 67],
  [38, 57, 60, 66],
];
const TUNE = [
  [71, 0, 74, 0, 79, 0, 78, 74],
  [76, 0, 0, 0, 71, 0, 0, 0],
  [72, 0, 76, 0, 79, 0, 76, 72],
  [74, 0, 0, 0, 0, 0, 69, 0],
  [71, 0, 74, 0, 79, 0, 83, 81],
  [78, 0, 0, 74, 0, 0, 71, 0],
  [72, 74, 76, 0, 79, 0, 76, 0],
  [74, 0, 72, 0, 69, 0, 66, 0],
];
let step = 0,
  next = 0;
const BEAT = 60 / 92 / 2;
let quiet = false;
/** Only soft chords in the evening. */
export const setNight = (on) => (quiet = on);
function fill() {
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.25) {
    const bar = Math.floor(step / 8) % 24,
      i = step % 8,
      c = CH[bar % 8],
      // Every third time round, the tune takes a rest.
      n = bar > 15 || quiet ? 0 : TUNE[bar % 8][i],
      o = { to: music, t0: next };
    if (n) {
      tone(hz(n), hz(n), 0.42, { ...o, v: 0.13, type: 'triangle' });
      tone(hz(n) * 2, hz(n) * 2, 0.2, { ...o, v: 0.03 });
    }
    if (i === 0 || i === 4) tone(hz(c[0]), hz(c[0]), 0.5, { ...o, v: 0.2, type: 'triangle' });
    if (i % 2) tone(hz(c[1 + ((i >> 1) % 3)]), hz(c[1 + ((i >> 1) % 3)]), 0.4, { ...o, v: 0.06, type: 'triangle' });
    if (quiet && i % 4 === 2 && bar % 2) tone(4200, 4100, 0.05, { ...o, v: 0.012 });
    step = (step + 1) % 192;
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
const chime = (keys, gap = 0.05, v = 0.09) => keys.forEach((n, i) => tone(hz(n), hz(n), 0.3, { v, at: i * gap }));
const noise = (from, to, n, gap, v, time = 0.09) => {
  for (let i = 0; i < n; i++) tone(from - i * 40, to, time, { type: i % 2 ? 'sawtooth' : 'triangle', v, at: i * gap });
};
export const play = {
  till: () => noise(260, 70, 3, 0.02, 0.14),
  plant: () => tone(300, 520, 0.08, { type: 'triangle', v: 0.2 }),
  water: () => [0, 1, 2, 3].forEach((i) => tone(900 + i * 160, 500, 0.09, { v: 0.09, at: i * 0.045 })),
  harvest: (k) => {
    tone(note(Math.min(14, k)) * 0.6, note(Math.min(14, k)), 0.09, { type: 'triangle', v: 0.26 });
    tone(note(Math.min(14, k) + 2), note(Math.min(14, k) + 2), 0.16, { v: 0.1, at: 0.06 });
  },
  golden: () => chime([86, 90, 93, 98], 0.07),
  chop: () => {
    tone(210, 80, 0.1, { type: 'triangle', v: 0.4 });
    tone(900, 300, 0.03, { type: 'square', v: 0.05 });
  },
  timber: () => noise(240, 50, 6, 0.045, 0.16, 0.16),
  mine: () => {
    tone(1700, 1500, 0.07, { type: 'triangle', v: 0.14 });
    tone(160, 70, 0.08, { v: 0.3 });
  },
  crack: () => noise(420, 60, 5, 0.03, 0.15, 0.1),
  sold: () => [0, 1, 2, 3].forEach((i) => chime([84 + i * 2, 91 + i * 2], 0.04, 0.05 + i * 0.01)),
  buy: () => run([2, 5, 7, 10], 0.06),
  heart: () => run([4, 7, 9, 12], 0.08, 0.2, 0.4),
  goal: () => run([0, 2, 4, 7, 9, 12], 0.07, 0.24, 0.35),
  level: () => run([0, 4, 2, 5, 4, 7, 10, 12], 0.07, 0.25, 0.35),
  built: () => run([0, 2, 4, 5, 7, 9, 10, 12, 14], 0.075, 0.26, 0.45),
  cast: () => tone(500, 1300, 0.18, { type: 'triangle', v: 0.13 }),
  bite: () => {
    tone(700, 180, 0.14, { v: 0.3 });
    chime([88, 88], 0.12);
  },
  reel: (k) => run([k * 2, k * 2 + 2], 0.05, 0.24),
  slip: () => tone(300, 140, 0.18, { type: 'sawtooth', v: 0.08 }),
  caught: () => run([2, 4, 7, 9, 12], 0.07, 0.26),
  /** A few friendly syllables. */
  talk: (k) => [0, 1, 2, 3, 4].forEach((i) => tone(hz(60 + k * 3 + ((i * 7 + k) % 5) * 2), hz(61 + k * 3 + ((i * 3) % 4) * 2), 0.07, { type: 'triangle', v: 0.13, at: i * 0.085 })),
  tired: () => run([4, 2, 0], 0.14, 0.18, 0.3),
  morning: () => run([0, 4, 7, 9, 7, 12], 0.12, 0.2, 0.5),
  night: () => run([9, 7, 4, 2, 0], 0.16, 0.16, 0.5),
  eat: () => noise(420, 200, 3, 0.09, 0.09),
  pop: () => tone(900, 300, 0.09, { type: 'triangle', v: 0.2 }),
  tap: () => tone(420, 640, 0.09, { type: 'triangle', v: 0.25 }),
};
