// Cheerful 16-bar procedural breakfast music-box loop in F major (zero audio files).

const BPM = 112;
export const STEP = 60 / BPM / 2;
const SWING = 0.12;
const BAR = 8;

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

const F = [41, 65, 69, 72];
const Dm = [50, 65, 69, 74];
const Bb = [46, 65, 70, 74];
const C = [48, 64, 67, 72];
const Am = [45, 64, 69, 72];
const Gm = [43, 62, 67, 70];
const CHORDS = [F, Dm, Bb, C, F, Am, Bb, C, Bb, C, Am, Dm, Gm, C, F, F];

const NOTE = { f: 65, g: 67, a: 69, b: 70, c: 72, d: 74, e: 76, F: 77, G: 79, A: 81 };
const TUNE = [
  'a.c.d.c.', 'a...f.g.', 'f.g.a.d.', 'c.......',
  'a.c.d.F.', 'd...c.a.', 'g.a.c.a.', 'g.......',
  'F.d.c.d.', 'G.F.d.c.', 'c.d.c.a.', 'f...a...',
  'd.c.a.g.', 'a.c.g.a.', 'f.......', '....c.a.',
];
export const STEPS = TUNE.length * BAR;

function pluck(ctx, out, t, midi, volume, length, type = 'sine') {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = hz(midi);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + length + 0.02);
}

export function playStep(ctx, out, step, t, full) {
  const bar = Math.floor(step / BAR) % TUNE.length;
  const at = step % BAR;
  if (at % 2) t += SWING * STEP;
  const [bass, ...chord] = CHORDS[bar];
  const tune = NOTE[TUNE[bar][at]];
  if (tune) {
    pluck(ctx, out, t, tune, 0.19, 0.72);
    pluck(ctx, out, t, tune + 12, 0.04, 0.36);
  }
  if (at % 2) pluck(ctx, out, t, chord[(at >> 1) % 3], 0.07, 0.36, 'triangle');
  if (at === 0) for (const n of chord) pluck(ctx, out, t, n - 12, 0.032, 1.8, 'triangle');
  if (!full) return;
  if (at === 0 || at === 4) pluck(ctx, out, t, at ? bass + 7 : bass, 0.22, 0.52, 'triangle');
  if (at === 2 || at === 6) pluck(ctx, out, t, 96, 0.02, 0.045, 'triangle');
}

export class Music {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0.0001;
    this.gain.connect(out);
    this.step = 0;
    this.next = ctx.currentTime + 0.1;
    this.full = false;
    setInterval(() => this.fill(), 60);
  }

  fill() {
    if (this.ctx.state !== 'running') return;
    if (this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + 0.05;
    while (this.next < this.ctx.currentTime + 0.25) {
      playStep(this.ctx, this.gain, this.step, this.next, this.full);
      this.step = (this.step + 1) % STEPS;
      this.next += STEP;
    }
  }

  setPlaying(on) {
    this.full = on;
    const t = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(t);
    this.gain.gain.setTargetAtTime(on ? 0.55 : 0.28, t, 0.18);
  }
}
