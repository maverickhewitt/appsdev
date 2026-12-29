import { knock, note, run, setTune, tone } from './synth.js';
// A sunny waltz-like stroll, a little like an accordion.
setTune({
  beat: 0.2,
  swing: 0.25,
  drums: 0.45,
  wave: 'sawtooth',
  chords: [
    [48, 64, 67],
    [45, 60, 64],
    [50, 62, 65],
    [43, 59, 65],
  ],
  melody: [76, 0, 79, 76, 0, 72, 74, 0, 72, 0, 69, 72, 0, 76, 0, 0, 77, 0, 81, 77, 0, 74, 76, 0, 74, 0, 71, 74, 79, 0, 0, 0],
});
const last = {};
const calm = (name, gap, f) => {
  const now = performance.now();
  if (now - (last[name] || 0) < gap) return;
  last[name] = now;
  f();
};
let coins = 0;
export const play = {
  /** Each box on the stack sounds a little higher. */
  take: (n) => tone(note(2 + Math.min(12, n)), note(2 + Math.min(12, n)) * 1.03, 0.09, { type: 'triangle', v: 0.15 }),
  give: (n) => tone(note(8 - Math.min(8, n)), note(8 - Math.min(8, n)) * 0.96, 0.09, { type: 'triangle', v: 0.13 }),
  toss: () => calm('toss', 60, () => knock(500, 0.1, 0.4, { slide: 200, q: 0.8 })),
  cash: () =>
    calm('cash', 55, () => {
      coins = performance.now() - (last.run || 0) < 300 ? Math.min(12, coins + 1) : 0;
      last.run = performance.now();
      tone(note(6 + coins), note(6 + coins) * 1.02, 0.1, { v: 0.16 });
      knock(5200, 0.03, 0.08);
    }),
  paid: () => calm('paid', 120, () => run([9, 12], 0.06, 0.1)),
  pay: () => calm('pay', 70, () => tone(520, 700, 0.05, { type: 'triangle', v: 0.1 })),
  bought: () => {
    knock(300, 0.25, 0.5, { slide: 1200, q: 0.6 });
    run([0, 4, 7, 9, 12], 0.07);
  },
  clean: () => run([7, 11], 0.08, 0.15),
  won: () => run([0, 2, 4, 5, 7, 9, 10, 12], 0.1, 0.28, 0.45),
};
