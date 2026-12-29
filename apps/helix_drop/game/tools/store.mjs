// Makes the store pictures and launcher icons from the real game.
// Needs Playwright: npm run build && node tools/store.mjs
import { at, feature, icons, make, open, shot } from './studio.mjs';
let pics;
const art = () =>
  (pics ??= (async () => {
    const p = await open(300, 300),
      all = await p.evaluate(() => window.HelixDrop.debug.art(800));
    await p.close();
    return all;
  })());
/** Plays a tower until something worth showing happens. */
const play = ({ stage, rings, fire, ball }) => {
  const d = window.HelixDrop.debug;
  d.app.save.ball = ball;
  d.go(stage);
  if (fire) d.game.meter = 1;
  d.bot = true;
  for (let i = 0; i < 9000 && (d.game.at < rings || d.game.streak < 4); i++) d.skip(1 / 40);
  d.bot = false;
  d.app.paused = true;
  document.getElementById('tip').style.visibility = 'hidden';
  d.draw();
};
await make({
  async icons() {
    const { short, hot } = await art();
    await icons(
      (k) => at(short, 50, 50 + 21 * k, 128 * k) + at(hot, 50, 50 - 17 * k, 74 * k),
      'radial-gradient(circle at 50% 40%, #c4a6ff, #7b4df0 55%, #3a1f9c)',
    );
  },
  async feature() {
    const { tall, hot, balls } = await art();
    await feature(
      'Helix',
      'Drop',
      'Hold, smash, let go!',
      at(tall, 76, 72, 74) + at(hot, 76, 25, 30) + at(balls[1], 56, 20, 9, 12) + at(balls[4], 94, 18, 10) + at(balls[6], 55, 82, 10, -10) + at(balls[3], 96, 78, 11),
      'linear-gradient(120deg, #9a6bff, #5a35d8 60%, #2a1a6b)',
    );
  },
  shots: () =>
    Promise.all([
      shot(1, 'Smash down!', 'Hold to break every ring', '#ff9ad0, #a02f9c', play, { stage: 4, rings: 22, ball: 0 }),
      shot(2, 'Fireball!', 'Blast through dark wedges', '#ffb04a, #c43a4a', play, { stage: 8, rings: 14, fire: true, ball: 0 }),
      shot(3, 'New towers!', 'Five color worlds, no end', '#8fe9ff, #2466c4', play, { stage: 11, rings: 26, ball: 1 }),
      shot(4, '12 balls!', 'Collect them all with gems', '#a98bff, #4a2ab0', () => {
        const d = window.HelixDrop.debug;
        d.app.save.gems = 1450;
        d.app.save.balls = [0, 1, 2, 3, 4, 6];
        d.app.save.ball = 6;
        d.app.go('shop');
      }),
    ]),
});
