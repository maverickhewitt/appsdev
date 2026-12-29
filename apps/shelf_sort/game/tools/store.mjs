// Makes the store pictures and launcher icons from the real game.
// Needs Playwright: npm run build && node tools/store.mjs
import { at, feature, icons, make, open, shot } from './studio.mjs';
let pics;
const art = () =>
  (pics ??= (async () => {
    const p = await open(300, 300),
      all = await p.evaluate(() => window.ShelfSort.debug.art(800));
    await p.close();
    return all;
  })());
/** Plays a level until the shelves look the way we want. */
const play = ({ level, combo, wait }) => {
  const d = window.ShelfSort.debug;
  d.app.save.coins = 340;
  d.go(level);
  d.skip(1);
  if (combo) {
    d.bot = true;
    for (let i = 0; i < 9000 && d.game.combo < combo; i++) d.skip(1 / 40);
    d.bot = false;
    document.getElementById('pops').textContent = '';
    d.skip(wait);
  }
  d.app.shake = 0;
  d.app.paused = true;
  document.getElementById('tip').style.visibility = 'hidden';
  document.getElementById('hand').style.visibility = 'hidden';
  d.draw();
};
await make({
  async icons() {
    const { items } = await art();
    const [, cupcake, , plush, , , , , honey] = items;
    await icons(
      (k) => at(honey, 50 - 27 * k, 50 + 14 * k, 72 * k, -8) + at(plush, 50 + 27 * k, 50 + 14 * k, 74 * k, 8) + at(cupcake, 50, 50 + 1 * k, 104 * k),
      'radial-gradient(circle at 50% 40%, #e4fff4, #7fe0bf 55%, #2fa585)',
    );
  },
  async feature() {
    const { shelf, items } = await art();
    const [donut, , , , duck, boba, , orange] = items;
    await feature(
      'Shelf',
      'Sort',
      'Match three, tidy up!',
      at(shelf, 77, 54, 52) + at(donut, 53, 20, 15, -12) + at(duck, 96, 82, 14, 10) + at(boba, 54, 80, 15, -8) + at(orange, 97, 20, 11),
      'linear-gradient(120deg, #c4f7e4, #6fd6b4 60%, #38a98a)',
    );
  },
  shots: () =>
    Promise.all([
      shot(1, 'Tidy up!', 'Drag three of a kind together', '#c4f7e4, #38a98a', play, { level: 9 }),
      shot(2, 'Pop, pop!', 'Clear a row, find what is behind', '#ffd3e2, #e0608f', play, { level: 14, combo: 1, wait: 0.42 }),
      shot(3, 'Fever combo!', 'Match fast for up to x5', '#ffe08a, #ff8a4a', play, { level: 26, combo: 5, wait: 0.5 }),
      shot(4, 'New aisles!', '300+ levels, all offline', '#8f7be0, #2f2470', play, { level: 33 }),
    ]),
});
