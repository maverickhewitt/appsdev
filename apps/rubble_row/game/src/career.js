// Money, stars and tools.
export const TOOLS = {
  tnt: { name: 'Dynamite', does: 'A wider blast', cost: 120 },
  ball: { name: 'Wrecking ball', does: 'Bigger and heavier', cost: 140 },
  rocket: { name: 'Rocket', does: 'Digs deeper, hits harder', cost: 160 },
  pay: { name: 'Contract', does: '10% more pay', cost: 200 },
};
export const TOP = 8;
export const STYLES = {
  fire: { name: 'Classic', cost: 0, c: ['#fff0c0', '#ffb347', '#ff6a1e', '#7a2a12'] },
  blue: { name: 'Blue Flame', cost: 400, c: ['#eafcff', '#6fd2ff', '#2f7dff', '#1c2f7a'] },
  mint: { name: 'Toxic Mint', cost: 700, c: ['#f0ffe0', '#9dff6a', '#2fd07a', '#14553a'] },
  rose: { name: 'Pink Party', cost: 1000, c: ['#fff0fa', '#ff9ad8', '#ff3f9a', '#6a1c55'] },
  gold: { name: 'Gold Rush', cost: 1600, c: ['#ffffff', '#ffe88a', '#ffc21e', '#8a5a10'] },
};
export const power = (l) => ({
  tnt: { size: 3.1 + l.tnt * 0.13, power: 4.2 + l.tnt * 0.35 },
  ball: { size: 1.7 + l.ball * 0.07, weight: 110 + l.ball * 16 },
  rocket: { size: 3 + l.rocket * 0.11, power: 5 + l.rocket * 0.35, dig: 2 + Math.floor(l.rocket / 3) },
});
export class Career {
  constructor(s) {
    this.s = { coins: 0, step: 0, jobs: 0, blocks: 0, stars: {}, level: { tnt: 0, ball: 0, rocket: 0, pay: 0 }, style: 'fire', styles: ['fire'], ...s };
    this.s.level = { tnt: 0, ball: 0, rocket: 0, pay: 0, ...this.s.level };
  }
  get power() {
    return power(this.s.level);
  }
  price(k) {
    const l = this.s.level[k];
    return l >= TOP ? 0 : Math.round((TOOLS[k].cost * (1 + l * 0.75 + l * l * 0.18)) / 10) * 10;
  }
  upgrade(k) {
    const c = this.price(k);
    if (!c || this.s.coins < c) return false;
    this.s.coins -= c;
    this.s.level[k]++;
    return true;
  }
  dress(k) {
    if (!this.s.styles.includes(k)) {
      if (this.s.coins < STYLES[k].cost) return false;
      this.s.coins -= STYLES[k].cost;
      this.s.styles.push(k);
    }
    this.s.style = k;
    return true;
  }
  /** Three stars: the goal, everything else unharmed (or 95% down), a tool to spare. */
  static judge({ done, goal, hurt, others, left }) {
    const won = done * 100 >= goal;
    return [won, won && (others ? hurt <= others * 0.02 : done >= 0.95), won && left > 0];
  }
  finish(n, r) {
    const { s } = this,
      stars = Career.judge(r),
      got = stars.filter(Boolean).length,
      had = s.stars[n] || 0,
      fresh = stars[0] && n === s.step,
      base = stars[0] ? 30 + r.done * 50 + got * 15 + Math.min(n, 40) * 3 : 8,
      damage = r.others ? Math.round((r.hurt / r.others) * 40) : 0,
      coins = Math.max(5, Math.round((base * (fresh || got > had ? 1 : 0.5) + r.gold * 25 - damage) * (1 + s.level.pay * 0.1)));
    s.coins += coins;
    s.jobs++;
    s.blocks += r.blocks;
    s.stars[n] = Math.max(had, got);
    if (fresh) s.step++;
    return { stars, got, fresh, coins, damage };
  }
}
