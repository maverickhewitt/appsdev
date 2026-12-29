// Makes the store pictures and launcher icons from the real game.
// Needs Playwright: npm run build && node tools/store.mjs
import { at, feature, icons, make, open, shot } from './studio.mjs';
let pics;
const art = () =>
  (pics ??= (async () => {
    const p = await open(300, 300),
      all = await p.evaluate(() => window.DoughRush.debug.art(800));
    await p.close();
    return all;
  })());
/** Lets a shop run for a while, then stops at a full moment. */
const play = ({ shop, things, cash = 0, seconds, carry = 0, near, cars }) => {
  const d = window.DoughRush.debug;
  d.go(shop, things, cash);
  d.bot = true;
  d.skip(seconds);
  for (let i = 0; i < 2400; i++) {
    d.skip(1 / 30);
    const { player: p, cars: list } = d.game;
    if (p.n < carry || (carry && p.holds !== 'box')) continue;
    if (near && Math.hypot(p.x - near[0], p.z - near[1]) > near[2]) continue;
    if (cars && !(list.filter((c) => !c.served).length >= cars && list.some((c) => c.first))) continue;
    break;
  }
  d.bot = false;
  d.app.paused = true;
  document.getElementById('pops').replaceChildren();
  document.getElementById('offer').hidden = true;
  d.draw();
};
await make({
  async icons() {
    const { chef } = await art();
    await icons((k) => at(chef, 50, 50 + 2 * k, 118 * k), 'radial-gradient(circle at 50% 40%, #ffb45e, #f0672f 60%, #b5342a)');
  },
  async feature() {
    const { chef, oven, cash, pizza, car, people } = await art();
    await feature(
      'Dough',
      'Rush',
      'Bake, stack, serve, grow!',
      at(oven, 85, 34, 36) + at(car, 92, 82, 24) + at(people[0], 58, 74, 19) + at(people[2], 52, 28, 14, -4) + at(chef, 72, 60, 40) + at(cash, 60, 88, 13) + at(pizza, 65, 15, 11, 12) + at(pizza, 97, 12, 9, -12),
      'linear-gradient(120deg, #ffcf6b, #ff9a4a 60%, #d9502f)',
    );
  },
  shots: () =>
    Promise.all([
      shot(1, 'Stack it high!', 'Carry hot pizza with one thumb', '#ffd27a, #e2582f', play, { shop: 0, things: 8, seconds: 40, carry: 7, near: [-2, -3.6, 1.6] }),
      shot(2, 'Fill every seat', 'Serve guests and clear tables', '#8fe3ff, #1f86b8', play, { shop: 1, things: 13, seconds: 75, near: [2.9, 1.4, 1.9] }),
      shot(3, 'Drive-thru!', 'Cars line up at the window', '#ffb3a0, #c43f5a', play, { shop: 0, things: 7, seconds: 75, carry: 1, near: [4.35, -3.4, 0.7], cars: 2 }),
      shot(4, '3 pizza shops', 'Hire staff and build them all', '#c9a8ff, #5236a8', play, { shop: 2, things: 14, seconds: 80, carry: 4, near: [-0.4, -3.4, 2.4] }),
    ]),
});
