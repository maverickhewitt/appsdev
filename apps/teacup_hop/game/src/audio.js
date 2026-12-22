// Short synth sounds, made on the fly so there are no audio files to load.
import { Music } from './music.js';

const VOLUME = 0.5;
let ctx = null;
let out = null;
let music = null;
let playing = false;
let muted = false;

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; // major pentatonic
const note = (step, base = 523.25) =>
  base * 2 ** (SCALE[Math.min(step, SCALE.length - 1)] / 12);

/** Browsers only allow sound after a touch or key press; call this from one. */
export function unlock() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ctx = new Ctx();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : VOLUME;
    out.connect(ctx.destination);
    music = new Music(ctx, out);
    music.setPlaying(playing);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

/** The sound button: silences effects and music together. */
export const setMuted = (value) => {
  muted = value;
  if (out) out.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.02);
};
export const setPlaying = (value) => {
  playing = value;
  if (music) music.setPlaying(value);
};
export const suspend = () => { if (ctx) ctx.suspend(); };
export const wake = () => { if (ctx) ctx.resume(); };

function tone(from, to, time, { type = 'sine', volume = 0.3, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + time + 0.02);
}

export const play = {
  hop: (size) => tone(260, 520 + size * 260, 0.18, { type: 'triangle', volume: 0.32 }),
  land: () => {
    tone(330, 150, 0.14, { volume: 0.45 });
    tone(720, 980, 0.07, { volume: 0.12, delay: 0.03 });
  },
  perfect: (combo) => {
    const f = note(combo - 1);
    tone(f, f, 0.26, { type: 'triangle', volume: 0.34 });
    tone(f * 1.5, f * 1.5, 0.3, { volume: 0.2, delay: 0.07 });
  },
  star: () => [0, 1, 2].forEach((i) => tone(note(i + 4), note(i + 4), 0.18, { volume: 0.2, delay: 0.06 * i })),
  fall: () => tone(760, 130, 0.75, { type: 'triangle', volume: 0.32 }),
  puff: () => tone(190, 70, 0.22, { volume: 0.5 }),
  best: () => [0, 2, 3, 5].forEach((i, n) => tone(note(i), note(i), 0.24, { type: 'triangle', volume: 0.28, delay: 0.1 * n })),
  button: () => tone(420, 620, 0.09, { type: 'triangle', volume: 0.28 }),
  warn: () => tone(880, 780, 0.07, { volume: 0.13 }),
};
