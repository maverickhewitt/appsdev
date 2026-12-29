// Makes the store pictures and launcher icons from the real game.
// Needs Playwright: npm run build && node tools/store.mjs
import { at, feature, icons, make, open, shot } from './studio.mjs';
let pics;
const art = () =>
  (pics ??= (async () => {
    const p = await open(300, 300),
      all = await p.evaluate(() => window.GateSwarm.debug.art(800));
    await p.close();
    return all;
  })());
/** Plays a stage for a while, then stops at a full lane. */
const play = ({ stage, seconds, up = 3, crowd = 0, champ, squad = 0, cannon = 0, tower }) => {
  const d = window.GateSwarm.debug;
  Object.assign(d.app.save, { squad, cannon, rate: up, power: up, champion: up });
  d.go(stage);
  d.bot = true;
  for (let i = 0; i < 4000 && !d.game.over; i++) {
    d.skip(1 / 40);
    const c = d.game,
      hero = c.squad.find((u) => u.big);
    if (c.time < seconds || c.squad.length < crowd) continue;
    if (champ && !(hero && hero.z > champ[0] && hero.z < champ[1])) continue;
    if (tower && c.tower > c.spec.tower * tower) continue;
    break;
  }
  d.bot = false;
  d.app.paused = true;
  document.getElementById('tip').style.visibility = 'hidden';
  document.getElementById('pops').replaceChildren();
  d.draw();
};
await make({
  async icons() {
    const { many, champ } = await art();
    await icons(
      (k) => at(many, 50, 50 + 17 * k, 112 * k) + at(champ, 50, 50 - 13 * k, 74 * k),
      'radial-gradient(circle at 50% 35%, #c9f2ff, #58bdff 55%, #2768d8)',
    );
  },
  async feature() {
    const { many, champ, gun, door, all } = await art();
    await feature(
      'Gate',
      'Swarm',
      'Grow the crowd, take the tower!',
      at(door, 84, 36, 40, 3) + at(many, 78, 74, 40) + at(champ, 58, 58, 25, -6) + at(gun, 95, 84, 18) + at(all[4], 66, 17, 11, 8) + at(all[2], 53, 16, 11, -8) + at(all[6], 96, 14, 11, 10),
      'linear-gradient(120deg, #7fd4ff, #3f95f5 60%, #2352b8)',
    );
  },
  shots: () =>
    Promise.all([
      shot(1, '×2, ×3, ×4!', 'Slide through the best gates', '#8fdcff, #2a6fe0', play, { stage: 9, seconds: 6, crowd: 70 }),
      shot(2, 'Huge crowd!', 'Up to 300 runners at once', '#ffa6d8, #b0388f', play, { stage: 14, seconds: 6, crowd: 190, up: 6, squad: 2, cannon: 1 }),
      shot(3, 'Champion!', 'Charge up and let go', '#ffc45a, #d8553a', play, { stage: 11, seconds: 4, champ: [3, 5.5], up: 5 }),
      shot(4, 'Take the tower!', 'Knock it down to zero', '#8df0cf, #1f8f86', play, { stage: 16, seconds: 9, tower: 0.3, up: 6, squad: 5, cannon: 3 }),
    ]),
});
