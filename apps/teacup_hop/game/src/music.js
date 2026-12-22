// Background music: a gentle 16-bar music-box loop in C major, the same key as
// the combo sounds. Notes are made on the fly, so there is no audio file.

const BPM = 108;
export const STEP = 60 / BPM / 2; // one eighth note
const SWING = 0.14; // how late every second eighth is, in steps
const BAR = 8;

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// One chord per bar: bass note, then the notes plucked over it.
const C = [48, 64, 67, 71];
const Am = [45, 64, 67, 72];
const F = [41, 65, 69, 72];
const G = [43, 65, 67, 71];
const Em = [40, 64, 67, 71];
const Dm = [50, 65, 69, 72];
const CHORDS = [C, Am, F, G, C, Am, Dm, G, F, G, Em, Am, F, G, C, C];

// One string per bar, one slot per eighth note. "." is a rest.
const NOTE = { c: 72, d: 74, e: 76, g: 79, a: 81, C: 84, D: 86, E: 88 };
const TUNE = [
  'e.g.a.g.', 'e...c.d.', 'c.d.e.a.', 'g.......',
  'e.g.a.C.', 'a...g.e.', 'd.e.g.e.', 'd.......',
  'C.a.g.a.', 'D.C.a.g.', 'g.a.g.e.', 'c...e...',
  'a.g.e.d.', 'e.g.d.e.', 'c.......', '....g.e.',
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

/** Adds the notes of one step at time t. [full] adds bass and beat. */
export function playStep(ctx, out, step, t, full) {
  const bar = Math.floor(step / BAR) % TUNE.length;
  const at = step % BAR;
  if (at % 2) t += SWING * STEP;
  const [bass, ...chord] = CHORDS[bar];
  const tune = NOTE[TUNE[bar][at]];
  if (tune) {
    pluck(ctx, out, t, tune, 0.2, 0.75);
    pluck(ctx, out, t, tune + 12, 0.045, 0.4); // music-box shimmer
  }
  if (at % 2) pluck(ctx, out, t, chord[(at >> 1) % 3], 0.075, 0.38, 'triangle');
  if (at === 0) for (const n of chord) pluck(ctx, out, t, n - 12, 0.035, 2, 'triangle');
  if (!full) return;
  if (at === 0 || at === 4) pluck(ctx, out, t, at ? bass + 7 : bass, 0.24, 0.55, 'triangle');
  if (at === 2 || at === 6) pluck(ctx, out, t, 98, 0.022, 0.05, 'triangle'); // tick
}

/** Keeps a short stretch of notes queued up ahead of the clock. */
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
    // After a stall, carry on from now instead of rushing to catch up.
    if (this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + 0.05;
    while (this.next < this.ctx.currentTime + 0.25) {
      playStep(this.ctx, this.gain, this.step, this.next, this.full);
      this.step = (this.step + 1) % STEPS;
      this.next += STEP;
    }
  }

  /** Full band during a run, softer music box on the other screens. */
  setPlaying(playing) {
    this.full = playing;
    this.gain.gain.setTargetAtTime(playing ? 0.95 : 0.68, this.ctx.currentTime, 0.25);
  }
}
