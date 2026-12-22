// Procedural Web Audio synth sound effects (zero audio files needed).
import { Music } from './music.js';

const VOLUME = 0.5;
let ctx = null;
let out = null;
let music = null;
let playing = false;
let muted = false;

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const note = (step, base = 349.23) =>
  base * 2 ** (SCALE[Math.min(step, SCALE.length - 1)] / 12);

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
  land: () => {
    tone(290, 165, 0.14, { volume: 0.44 });
    tone(520, 420, 0.08, { type: 'triangle', volume: 0.16, delay: 0.02 });
  },
  perfect: (combo) => {
    const f = note(combo - 1, 523.25);
    tone(f, f, 0.25, { type: 'triangle', volume: 0.34 });
    tone(f * 1.5, f * 1.5, 0.28, { volume: 0.2, delay: 0.06 });
  },
  grow: () => [0, 2, 4, 5].forEach((i, k) => tone(note(i, 523.25), note(i, 523.25), 0.22, { type: 'triangle', volume: 0.26, delay: 0.06 * k })),
  star: () => [4, 5, 6].forEach((i, k) => tone(note(i, 523.25), note(i, 523.25), 0.18, { volume: 0.2, delay: 0.05 * k })),
  miss: () => tone(520, 120, 0.6, { type: 'triangle', volume: 0.34 }),
  best: () => [0, 2, 3, 5].forEach((i, n) => tone(note(i, 523.25), note(i, 523.25), 0.24, { type: 'triangle', volume: 0.28, delay: 0.09 * n })),
  button: () => tone(420, 620, 0.09, { type: 'triangle', volume: 0.28 }),
};
