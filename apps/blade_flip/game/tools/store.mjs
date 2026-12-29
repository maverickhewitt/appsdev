// Makes the store pictures and launcher icons from the real game.
// Needs Playwright: npm run build && node tools/store.mjs
import { at, feature, icons, make, open, shot } from './studio.mjs';
let pics;
const art = () =>
  (pics ??= (async () => {
    const p = await open(300, 300),
      all = await p.evaluate(() => window.BladeFlip.debug.art(800));
    await p.close();
    return all;
  })());
/** Plays a stage until enough things are cut, a moment ago. */
const play = ({ stage, slices, blade, pillar }) => {
  const d = window.BladeFlip.debug;
  d.app.save.blade = blade;
  d.app.save.coins = 240;
  d.go(stage);
  d.bot = true;
  d.aim = 1;
  const enough = () => (pillar ? d.run.over === 'won' : d.run.slices >= slices);
  for (let i = 0; i < 9000 && !enough(); i++) d.skip(1 / 40);
  d.skip(pillar ? 0.3 : 0.27);
  d.bot = false;
  d.app.shake = 0;
  d.snap();
  d.app.step(0.0001, 0.0001);
  d.app.paused = true;
  d.app.mode = 'play';
  d.app.refresh();
  d.draw();
  document.body.dataset.screen = 'play';
  document.querySelectorAll('[data-on]').forEach((e) => e.classList.toggle('on', e.dataset.on.includes('play')));
  document.getElementById('tip').style.visibility = 'hidden';
};
await make({
  async icons() {
    const { cleaver, melon } = await art();
    await icons(
      (k) => at(melon, 50, 50 + 20 * k, 112 * k) + at(cleaver, 50 - 4 * k, 50 - 14 * k, 92 * k),
      'radial-gradient(circle at 50% 42%, #fff3c4, #ffd23c 55%, #ff9a3c)',
    );
  },
  async feature() {
    const { cleaver, melon, orange, cake, ice } = await art();
    await feature(
      'Blade',
      'Flip',
      'Flip it, slice it!',
      at(melon, 77, 70, 48) + at(cleaver, 74, 36, 40) + at(orange, 93, 26, 20, 12) + at(cake, 55, 22, 20, -10) + at(ice, 94, 80, 10, 14),
      'linear-gradient(120deg, #aeeaff, #ffc4d8 60%, #ff9ab8)',
    );
  },
  shots: () =>
    Promise.all([
      shot(1, 'Tap to slice!', 'One tap flips the blade', '#aeeaff, #4fa8e8', play, { stage: 1, slices: 4, blade: 0 }),
      shot(2, 'Clean cuts!', 'Everything splits in two', '#ffc4e0, #e8609a', play, { stage: 9, slices: 6, blade: 4 }),
      shot(3, 'Aim high!', 'Hit the x10 at the top', '#ffe08a, #ff8a3c', play, { stage: 2, pillar: true, blade: 2 }),
      shot(4, '12 blades!', 'Collect them all with coins', '#c9b8ff, #6f55d0', () => {
        const d = window.BladeFlip.debug;
        d.app.save.coins = 1450;
        d.app.save.blades = [0, 1, 2, 3, 4, 6];
        d.app.save.blade = 4;
        d.app.go('shop');
      }),
    ]),
});
