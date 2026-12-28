// An automatic farmer: it walks, works, shops and sleeps like a player would.
import { CROPS, DUSK, PEOPLE, PROJECTS, TREES, Valley, at, spot } from '../src/core.js';
export const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const DT = 1 / 20;
/** `lazy` is the pause in seconds between two jobs. */
export function season(days, { lazy = 0.4, plots = 40, seed = 1, save } = {}) {
  const g = new Valley(save, seeded(seed)),
    log = [],
    seen = {};
  let real = 0;
  const run = (seconds) => {
      const day = g.s.day;
      for (let t = 0; t < seconds && g.s.day === day; t += DT) {
        g.update(DT);
        real += DT;
        for (const e of g.events.splice(0)) seen[e.type] = (seen[e.type] || 0) + 1;
      }
      return g.s.day === day;
    },
    go = (x, y) => {
      if (!g.go(x, y)) return false;
      const day = g.s.day;
      while ((g.path.length || g.todo || g.busy) && g.s.day === day) if (!run(DT)) return false;
      return run(lazy * 0.5);
    },
    near = (list) => list.sort((a, b) => Math.hypot(spot(a)[0] - g.x, spot(a)[1] - g.y) - Math.hypot(spot(b)[0] - g.x, spot(b)[1] - g.y)),
    wants = () => Object.entries(PROJECTS).filter(([id]) => !g.has(id)).sort((a, b) => a[1].coins - b[1].coins)[0];
  while (g.s.day <= days) {
    const day = g.s.day,
      start = real;
    let shopped = false,
      fished = 0,
      sold = false;
    while (g.s.day === day) {
      const s = g.s,
        plot = (f) => Object.keys(s.plots).map(Number).filter((i) => f(s.plots[i])),
        job = (list) => list.length && go(...spot(near(list)[0]));
      if (g.hour > 22) {
        go(7, 7);
        g.sleep();
        break;
      }
      if (s.energy < 12) {
        const food = Object.keys(s.bag).filter((k) => !k.endsWith('_seed') && ['bread', 'garlic', 'raspberry', 'mushroom', 'apple', 'pie'].includes(k))[0];
        if (food) g.eat(food);
      }
      if (job(plot((p) => g.ripe(p)))) continue;
      if (s.energy > 1 && job(plot((p) => p.c && !p.w && !g.ripe(p)))) continue;
      if (s.eggs && go(12, 5)) continue;
      if (s.milk && go(15, 5)) continue;
      if (g.anySeed() && job(plot((p) => !p.c && !p.spr))) continue;
      const seeds = Object.entries(s.bag).filter(([k]) => k.endsWith('_seed')).reduce((n, [, v]) => n + v, 0);
      if (seeds && s.energy > 3) {
        const soil = [];
        for (let y = 9; y < 17 && soil.length < plots; y++) for (let x = 4; x < 13 && soil.length < plots; x++) soil.push(at(x, y));
        if (job(soil.filter((i) => !s.plots[i] && !s.things[i]))) continue;
        if (job(soil.filter((i) => s.things[i]))) continue;
      }
      if (!sold && g.goods().length) {
        go(10, 7);
        g.sellAll();
        sold = true;
        continue;
      }
      if (!shopped) {
        shopped = true;
        const want = wants(),
          c = want?.[1];
        if (want && s.coins > c.coins + 60 && g.bag('wood') >= c.wood && g.bag('stone') >= c.stone && g.bag('ore') >= c.ore) {
          g.build(want[0]);
          seen[`built ${want[0]}`] = g.s.day;
        }
        for (const k of ['can', 'hoe', 'pick']) if (g.toolCost(k) && s.coins > g.toolCost(k).coins + 100) g.buyTool(k);
        const best = g.seeds().filter(g.open).sort((a, b) => CROPS[b].sell / CROPS[b].days - CROPS[a].sell / CROPS[a].days)[0];
        const room = plots - plot((p) => p.c).length;
        go(21, 12);
        for (const k of [best, g.seeds()[0]]) while (seeds + g.bag(`${k}_seed`) < room && s.coins > 20 && g.buySeed(k));
        for (const id of ['hen', 'cow']) if (s.coins > 2000) g.buy(id);
        for (const who of Object.keys(PEOPLE)) {
          const p = g.people.find((q) => q.id === who);
          if (g.hour < 18 && go(Math.floor(p.x), Math.floor(p.y))) {
            const gift = g.goods().find((k) => PEOPLE[who].loves.includes(k.replace('*', '')));
            if (g.s.met[who]) g.gift(who, gift || 'wood');
          }
        }
        g.help();
        continue;
      }
      if (s.energy > 8 && fished < 2) {
        fished++;
        go(22, 26);
        while (g.fishing && g.s.day === day) {
          const f = g.fishing;
          if (f.phase === 'fight' && Math.abs(f.at - f.zone) < f.wide * 0.4) g.reel();
          run(0.12);
        }
        continue;
      }
      const c = wants()?.[1] || { wood: 0, stone: 0, ore: 0 };
      const wild = Object.keys(s.things).map(Number).filter((i) => !['weed', 'stone', 'log', 'rock'].includes(s.things[i].k));
      if (job(wild)) continue;
      const rocks = Object.keys(s.things).map(Number).filter((i) => s.things[i].k === 'rock');
      if (s.energy > 8 && g.bag('wood') <= c.wood && job(TREES.filter((i) => !s.stumps[i]))) continue;
      if (s.energy > 8 && job(rocks)) continue;
      go(7, 7);
      g.sleep();
    }
    log.push({ day, coins: g.s.coins, earned: g.s.best, real: real - start, level: g.s.level });
    if (g.time >= DUSK) g.sleep();
  }
  return { g, log, seen };
}
