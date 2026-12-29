import { knock, note, run, setTune, tone } from './synth.js';
// Soft shop music: slow, bright and never in a hurry.
setTune({
  beat: 0.225,
  swing: 0.2,
  drums: 0.28,
  wave: 'sine',
  chords: [
    [48, 60, 64, 67],
    [45, 60, 64, 69],
    [41, 60, 65, 69],
    [43, 59, 62, 67],
  ],
  melody: [79, 0, 76, 0, 72, 0, 74, 76, 0, 0, 72, 0, 69, 0, 0, 0, 77, 0, 76, 0, 74, 0, 72, 0, 74, 0, 0, 71, 0, 67, 0, 0],
});
export const play = {
  lift: () => tone(420, 760, 0.07, { v: 0.16 }),
  put: () => {
    knock(520, 0.05, 0.5, { q: 1.6 });
    tone(310, 210, 0.08, { type: 'triangle', v: 0.22 });
  },
  no: () => tone(210, 160, 0.12, { type: 'triangle', v: 0.22 }),
  /** Three soft pops and a chord, higher with every match in a row. */
  match: (combo) => {
    [0, 1, 2].forEach((i) => {
      tone(500 + i * 150, 1000 + i * 260, 0.07, { v: 0.22, at: i * 0.055 });
      knock(1800 + i * 500, 0.03, 0.25, { at: i * 0.055 });
    });
    [0, 2, 4].forEach((k, i) => tone(note(k + combo), note(k + combo), 0.42, { type: 'triangle', v: 0.13, at: 0.15 + i * 0.035 }));
  },
  slide: () => knock(620, 0.16, 0.25, { slide: 300, q: 1.2 }),
  shuffle: () => [0, 1, 2, 3, 4, 5].forEach((i) => knock(700 + (i % 3) * 300, 0.06, 0.4, { at: i * 0.06, q: 1.5 })),
  magnet: () => tone(180, 720, 0.45, { type: 'triangle', v: 0.2 }),
  freeze: () => [2100, 2800, 2400, 3300].forEach((f, i) => tone(f, f * 0.9, 0.25, { v: 0.07, at: i * 0.07 })),
  tick: () => tone(1050, 1000, 0.05, { v: 0.14 }),
  late: () => [5, 3, 1, 0].forEach((n, i) => tone(note(n), note(n) * 0.98, 0.32, { type: 'triangle', v: 0.24, at: i * 0.16 })),
  won: () => run([0, 2, 4, 5, 4, 5, 7, 10], 0.1, 0.26, 0.4),
  coin: () => run([9, 12], 0.07, 0.16),
};
