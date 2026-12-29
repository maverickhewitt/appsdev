import { knock, note, run, setTune, tone } from './synth.js';
// An easy kitchen groove in F.
setTune({
  beat: 0.19,
  swing: 0.28,
  drums: 0.5,
  chords: [
    [41, 57, 60, 64],
    [50, 57, 60, 65],
    [43, 58, 62, 65],
    [48, 58, 60, 64],
  ],
  melody: [72, 0, 69, 72, 0, 0, 76, 0, 77, 0, 76, 0, 72, 0, 69, 0, 70, 0, 74, 0, 77, 0, 74, 0, 72, 0, 70, 67, 0, 64, 0, 0],
});
export const play = {
  flip: () => knock(700, 0.28, 0.22, { slide: 2600, q: 1.4 }),
  /** The cut itself, then what the thing is made of. Each cut of a combo is a step higher. */
  slice: (feel, combo) => {
    knock(5200, 0.07, 0.4, { q: 1.2, slide: 2400 });
    if (feel === 'wet') {
      knock(900, 0.16, 0.7, { slide: 260, q: 1.6, at: 0.02 });
      knock(420, 0.12, 0.5, { slide: 180, q: 2, at: 0.06 });
    } else if (feel === 'dry') {
      knock(1900, 0.05, 0.9, { q: 2.4 });
      knock(1200, 0.07, 0.6, { q: 3, at: 0.035 });
    } else if (feel === 'ice') {
      [2600, 3400, 4100, 3000].forEach((f, i) => tone(f, f * 0.93, 0.1, { v: 0.09, at: i * 0.03 }));
      knock(3800, 0.12, 0.5, { q: 2 });
    } else knock(520, 0.14, 0.6, { slide: 900, q: 0.9 });
    const f = note(Math.min(16, 2 + combo));
    tone(f, f, 0.16, { type: 'triangle', v: 0.14, at: 0.02 });
  },
  stick: () => {
    knock(320, 0.1, 0.9, { q: 1.4 });
    tone(190, 120, 0.16, { type: 'triangle', v: 0.35 });
    tone(880, 820, 0.35, { v: 0.05, at: 0.02 });
  },
  clank: () => [1244, 1866, 2793].forEach((f, i) => tone(f, f * 0.98, 0.3 - i * 0.06, { v: 0.12 })),
  over: () => [5, 3, 1, -3].forEach((n, i) => tone(note(n), note(n) * 0.97, 0.3, { type: 'triangle', v: 0.26, at: i * 0.14 })),
  won: () => {
    knock(260, 0.3, 1, { q: 0.8 });
    run([0, 2, 4, 5, 7, 9, 10, 12], 0.08, 0.28, 0.4);
  },
  coin: () => run([9, 12], 0.07, 0.16),
};
