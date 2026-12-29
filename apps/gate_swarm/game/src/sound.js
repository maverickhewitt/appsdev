import { knock, note, run, setTune, tone } from './synth.js';
// A bouncy march in F.
setTune({
  beat: 0.17,
  drums: 0.75,
  wave: 'triangle',
  chords: [
    [41, 57, 60],
    [46, 58, 62],
    [38, 57, 62],
    [43, 58, 64],
  ],
  melody: [72, 0, 72, 74, 77, 0, 74, 0, 70, 0, 70, 72, 74, 0, 72, 0, 69, 0, 69, 72, 77, 0, 81, 0, 79, 0, 76, 0, 72, 0, 74, 76],
});
// Hundreds of things happen at once, so each sound waits a little before it plays again.
const last = {};
const calm = (name, gap, f) => {
  const now = performance.now();
  if (now - (last[name] || 0) < gap) return;
  last[name] = now;
  f();
};
let climb = 0;
export const play = {
  shot: () => calm('shot', 90, () => tone(330, 560, 0.07, { type: 'triangle', v: 0.1 })),
  gate: () =>
    calm('gate', 85, () => {
      climb = performance.now() - (last.climb || 0) < 500 ? (climb + 1) % 8 : 0;
      last.climb = performance.now();
      tone(note(climb + 3), note(climb + 3) * 1.01, 0.14, { type: 'triangle', v: 0.13 });
    }),
  bad: () => calm('bad', 140, () => tone(240, 150, 0.14, { type: 'square', v: 0.06 })),
  clash: () => calm('clash', 60, () => knock(900 + Math.random() * 700, 0.06, 0.22, { q: 1.4 })),
  hit: () => calm('hit', 75, () => knock(260, 0.1, 0.45, { q: 0.8 })),
  bump: () => calm('bump', 110, () => tone(180, 420, 0.11, { type: 'triangle', v: 0.16 })),
  charged: () => run([4, 7, 9], 0.06, 0.16),
  champion: () => {
    knock(200, 0.35, 0.7, { slide: 900, q: 0.6 });
    run([0, 4, 7, 10], 0.07);
  },
  hurt: () => calm('hurt', 160, () => tone(190, 80, 0.25, { type: 'square', v: 0.12 })),
  won: () => {
    knock(160, 0.8, 0.8, { slide: 60, q: 0.5 });
    run([0, 2, 4, 5, 7, 9, 10], 0.09, 0.28, 0.4);
  },
  lost: () => [4, 2, 0, -3].forEach((n, i) => tone(note(n), note(n) * 0.97, 0.3, { type: 'triangle', v: 0.26, at: i * 0.14 })),
  buy: () => run([7, 9, 12], 0.06, 0.18),
};
