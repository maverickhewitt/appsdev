let ctx,
  loops = {},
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
// Late night radio: soft chords, a round bass and a lazy beat.
const CH = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 59, 64], [55, 59, 62, 65]],
  BASS = [45, 41, 36, 43],
  TUNE = [76, 0, 0, 72, 0, 74, 0, 0, 72, 0, 69, 0, 0, 0, 67, 0, 71, 0, 0, 72, 0, 74, 0, 76, 0, 0, 74, 0, 71, 0, 0, 0];
let step = 0,
  next = 0,
  hot = false;
export const heat = (h) => (hot = h);
function fill() {
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.25) {
    const bar = Math.floor(step / 8) % 16,
      i = step % 8,
      o = { to: music, t0: next },
      at = next - ctx.currentTime,
      swing = i % 2 ? 0.045 : 0;
    if (i === 0 || i === 5) CH[bar % 4].forEach((m, k) => tone(hz(m), hz(m), i ? 0.5 : 1.5, { ...o, at: k * 0.012, v: 0.038, type: 'triangle', low: 1400 }));
    if (i === 0 || i === 3 || i === 6) tone(hz(BASS[bar % 4] + (i === 6 ? 7 : 0)), hz(BASS[bar % 4] + (i === 6 ? 7 : 0)), 0.42, { ...o, v: 0.2, type: 'triangle', low: 500 });
    if (i === 0 || (i === 5 && bar % 2)) tone(105, 44, 0.2, { ...o, v: 0.3 });
    if (i === 2 || i === 6) knock(1500, 0.11, 0.1, 0.7, at, music);
    if (bar > 1 || hot) knock(8200, 0.03, i % 2 ? 0.022 : 0.04, 1.5, at + swing, music);
    const n = TUNE[step % 32];
    if (n && (bar > 7 || hot)) tone(hz(n), hz(n), 0.5, { ...o, at: swing, v: hot ? 0.07 : 0.045, type: 'sine' });
    if (hot && i % 2 === 0) tone(hz(CH[bar % 4][(step / 2) % 4 | 0] + 24), hz(CH[bar % 4][(step / 2) % 4 | 0] + 24), 0.14, { ...o, v: 0.05, type: 'triangle' });
    step = (step + 1) % 128;
    next += hot ? 0.3 : 0.352;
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
    // Endless sounds, as loud as the tool that makes them works.
    const loop = (name, type, f, q, src) => {
      const g = ctx.createGain(),
        b = ctx.createBiquadFilter();
      g.gain.value = 0;
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      let s = src;
      if (!s) {
        s = ctx.createBufferSource();
        s.buffer = buffer;
        s.loop = true;
      }
      s.connect(b).connect(g).connect(out);
      s.start();
      loops[name] = { g, b, s };
    };
    const saw = (f) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      return o;
    };
    loop('jet', 'bandpass', 3400, 0.5);
    loop('low', 'lowpass', 420, 0.5);
    loop('foam', 'bandpass', 900, 0.7);
    loop('buff', 'lowpass', 520, 2, saw(92));
    loop('motor', 'lowpass', 190, 1, saw(46));
    loop('rain', 'bandpass', 1900, 0.3);
    loops.rain.g.gain.value = 0.016;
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
const set = (n, v, t = 0.05) => loops[n] && loops[n].g.gain.setTargetAtTime(v, ctx.currentTime, t);
/** Which tool runs, and if it touches the car. */
export function tool(name, touch, speed = 0) {
  if (!ctx) return;
  set('jet', name === 'jet' || name === 'rinse' ? (touch ? 0.2 : 0.12) : 0);
  set('low', (name === 'jet' || name === 'rinse') && touch ? 0.55 : 0);
  set('foam', name === 'foam' ? 0.3 : 0);
  set('buff', name === 'buff' ? (touch ? 0.13 : 0.06) : 0);
  if (loops.buff) loops.buff.s.frequency.setTargetAtTime(touch ? 104 + speed * 30 : 88, ctx.currentTime, 0.08);
}
export function motor(v) {
  set('motor', v * 0.3, 0.1);
  if (loops.motor) loops.motor.s.frequency.setTargetAtTime(38 + v * 42, ctx.currentTime, 0.1);
}
const scale = (k) => hz(72 + [0, 2, 4, 7, 9][k % 5] + 12 * Math.floor(k / 5));
const arp = (keys, gap, v = 0.2, time = 0.3, type = 'triangle') => keys.forEach((m, i) => tone(hz(m), hz(m), time, { type, v, at: i * gap }));
export const play = {
  panel: (k) => {
    tone(scale(k), scale(k), 0.5, { type: 'triangle', v: 0.26 });
    tone(scale(k) * 2, scale(k) * 2, 0.8, { v: 0.1, at: 0.05 });
    knock(6500, 0.25, 0.1, 1.2);
  },
  stage: () => arp([60, 64, 67, 72, 76], 0.06, 0.2, 0.45),
  swap: () => {
    knock(1400, 0.07, 0.4, 1.5);
    knock(700, 0.09, 0.4, 1.5, 0.09);
  },
  thing: () => arp([79, 84, 88], 0.05, 0.16, 0.2),
  thud: () => knock(240, 0.12, 0.7, 1),
  rush: () => {
    arp([60, 67, 72, 76, 79, 84], 0.05, 0.22, 0.5, 'sawtooth');
    knock(5000, 0.8, 0.35, 0.5);
  },
  suck: () => {
    knock(500, 0.09, 0.6, 1.4);
    tone(240, 120, 0.12, { v: 0.3 });
  },
  creak: (k) => tone(120 + k * 240, 130 + k * 250, 0.07, { type: 'sawtooth', v: 0.05, low: 900 }),
  pop: () => {
    tone(180, 900, 0.09, { v: 0.7 });
    knock(1100, 0.12, 1.2, 0.8);
    tone(320, 300, 0.6, { type: 'triangle', v: 0.25, at: 0.05 });
    arp([84, 91], 0.07, 0.15, 0.4);
  },
  slip: () => tone(420, 130, 0.2, { v: 0.3 }),
  win: () => [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79, 84]].forEach((c, i) => c.forEach((m) => tone(hz(m), hz(m), i > 2 ? 1.6 : 0.28, { type: 'triangle', v: 0.14, at: i * 0.17 }))),
  rare: () => arp([72, 76, 79, 83, 86, 91, 95], 0.075, 0.13, 0.9),
  shutter: () => {
    knock(3000, 0.04, 0.6, 1);
    knock(1800, 0.05, 0.5, 1, 0.09);
  },
  horn: () => [349, 440].forEach((f) => [0, 0.2].forEach((at) => tone(f, f, 0.13, { type: 'sawtooth', v: 0.07, low: 1600, at }))),
  buy: () => arp([72, 79, 84, 88], 0.06, 0.2),
  no: () => arp([60, 56], 0.12, 0.18, 0.2),
  coins: () => [0, 1, 2, 3].forEach((i) => tone(1900 + i * 260, 1900 + i * 260, 0.16, { type: 'triangle', v: 0.08, at: i * 0.06 })),
  tap: () => {
    knock(900, 0.04, 0.3, 2);
    tone(300, 380, 0.06, { type: 'triangle', v: 0.16 });
  },
};
