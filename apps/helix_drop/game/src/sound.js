import { knock, note, run, setTune, tone } from './synth.js';
// A driving little loop in A minor.
setTune({
  beat: 0.155,
  drums: 0.8,
  wave: 'square',
  chords: [
    [45, 60, 64],
    [41, 57, 60],
    [48, 60, 67],
    [43, 59, 62],
  ],
  melody: [69, 0, 72, 0, 76, 0, 72, 69, 0, 69, 0, 72, 77, 0, 76, 0, 67, 0, 72, 0, 76, 0, 79, 76, 0, 74, 0, 71, 74, 0, 71, 0],
});
export const play = {
  bounce: () => tone(260, 420, 0.1, { type: 'triangle', v: 0.14 }),
  /** One step higher for each ring in a row. */
  smash: (n) => {
    const f = note(Math.min(17, Math.floor(n / 2)));
    tone(f, f * 1.02, 0.13, { type: 'triangle', v: 0.2 });
    knock(1300 + n * 40, 0.09, 0.3, { q: 0.7 });
  },
  fire: () => {
    knock(300, 0.7, 0.6, { slide: 2600, q: 0.6 });
    run([0, 4, 7, 9, 12], 0.05);
  },
  cool: () => tone(700, 240, 0.25, { v: 0.12 }),
  crash: () => {
    knock(500, 0.4, 0.9, { slide: 90, q: 0.5 });
    [4, 2, 0, -3].forEach((n, i) => tone(note(n), note(n) * 0.97, 0.3, { type: 'triangle', v: 0.26, at: 0.12 + i * 0.13 }));
  },
  won: () => run([0, 2, 4, 5, 7, 9, 10], 0.09, 0.28, 0.4),
  gem: () => run([9, 12], 0.07, 0.16),
};
