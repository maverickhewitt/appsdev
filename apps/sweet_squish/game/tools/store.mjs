// Makes the store pictures and launcher icons from the real game.
// Needs Playwright: npm run build && node tools/store.mjs
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { styles } from '../build.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const url = new URL('../../assets/game/index.html', import.meta.url).href;
const store = here('../../store/');
const res = here('../../android/app/src/main/res/');
await mkdir(store, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const css = await styles();

async function open(width, height, scale = 1) {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  p.on('pageerror', (e) => {
    throw e;
  });
  await p.goto(`${url}?debug`);
  await p.waitForTimeout(400);
  return p;
}

/** Large pictures of single sweets on a clear background. */
async function sweets() {
  const p = await open(300, 300);
  const list = await p.evaluate(() => window.SweetSquish.debug.portraits(700));
  await p.close();
  return list;
}

async function picture(html, extra, width, height, path) {
  const p = await browser.newPage({ viewport: { width, height } });
  await p.setContent(`<style>${css}
    body { width: ${width}px; height: ${height}px; position: relative; } ${extra}</style>${html}`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path });
  await p.close();
}

const at = (src, x, y, size, turn = 0) =>
  `<img src="${src}" style="position:absolute;left:${x}%;top:${y}%;width:${size}%;transform:translate(-50%,-50%) rotate(${turn}deg)">`;

async function icons() {
  const s = await sweets();
  const sky = 'body { background: radial-gradient(circle at 50% 40%, #ffe9b8, #ff9cc4 62%, #f277ad); }';
  const group = (k) => {
    const p = (v) => 50 + (v - 50) * k;
    return (
      at(s[5], p(20), p(27), 40 * k, -14) +
      at(s[7], p(81), p(28), 42 * k, 12) +
      at(s[9], p(50), p(59), 88 * k)
    );
  };
  const jobs = [picture(group(1), sky, 512, 512, `${store}icon-512.png`)];
  Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).forEach(([name, k]) => {
    jobs.push(picture(group(1), sky, 48 * k, 48 * k, `${res}mipmap-${name}/ic_launcher.png`));
    // The middle two thirds are safe from every launcher's mask.
    jobs.push(picture(group(0.62), sky, 108 * k, 108 * k, `${res}mipmap-${name}/ic_launcher_foreground.png`));
  });
  await Promise.all(jobs);
}

async function feature() {
  const s = await sweets();
  await picture(
    `${at(s[8], 57, 80, 21, -8)}${at(s[5], 93, 27, 16, 14)}${at(s[4], 62, 30, 15, -10)}${at(s[7], 91, 78, 20, 8)}${at(s[10], 78, 17, 11, 6)}${at(s[9], 75, 62, 30)}
     <div id="t"><h1><span class="outlined">Sweet</span><span class="outlined two">Squish</span></h1><p class="outlined">Drop. Squish. Merge!</p></div>`,
    `body { background: linear-gradient(120deg, #ff9fc4, #ffd9a8 55%, #d5b8ff); }
     #t { position: absolute; left: 30px; top: 84px; width: 500px; text-align: center; }
     #t h1 { font-size: 122px; } #t p { font-size: 37px; margin-top: 24px; }`,
    1024,
    500,
    `${store}feature-graphic-1024x500.png`,
  );
}

/** One real game screen in a frame, with a caption. */
async function shot(n, title, line, setup) {
  const p = await open(360, 590, 2.6);
  if (setup) {
    await p.addStyleTag({
      content: '.pop { animation: none !important; transform: translate(-50%, -70%) rotate(-3deg); }',
    });
    await p.click('#play');
    await p.evaluate(({ score, now, next, start, last, meter, rand, over }) => {
      const { game: g, holdNow, show } = window.SweetSquish.debug;
      const put = ([tier, x, y, kind]) => {
        const o = g.add(tier, x, y);
        o.gold = kind === 'gold';
        o.joker = kind === 'joker';
      };
      start.forEach(put);
      Object.assign(g, { score, biggest: 8, giftAt: score + 90, giftFrom: score - 60, meter: meter ?? 0.55 });
      for (let i = 0; i < 160; i++) g.update(1 / 60);
      g.events.length = 0;
      if (rand !== undefined) {
        g.rand = () => rand;
        g.giftAt = score + 1;
      }
      g.score = score;
      if (now) g.now = now;
      if (next) g.next = next;
      (last || []).forEach(put);
      if (over) {
        g.biggest = 9;
        g.over = true;
        g.events.push({ type: 'over' });
      }
      holdNow();
      show();
    }, setup);
    if (setup.wait) await p.waitForSelector(setup.wait, { state: 'attached', timeout: 20000 });
  }
  await p.waitForTimeout(setup ? 550 : 1200);
  const image = (await p.screenshot()).toString('base64');
  await p.close();
  await picture(
    `<h1><span class="outlined">${title}</span></h1><p class="outlined">${line}</p><img src="data:image/png;base64,${image}">`,
    `body { text-align: center; background: linear-gradient(#ff9cc4, #b45ca8); }
     h1 { font-size: 100px; margin-top: 64px; } h1 .outlined { color: var(--accent); }
     p { font-size: 47px; margin-top: 20px; }
     img { width: 920px; margin-top: 46px; border: 12px solid var(--ink); border-radius: 64px; box-shadow: 0 18px 0 var(--ink); }`,
    1080,
    1920,
    `${store}screenshot-${n}.png`,
  );
}

const plain = (tier) => ({ tier, gold: false, joker: false });
const pile = [
  [8, -1, 1.4],
  [7, 1.3, 1.2],
  [5, 0.2, 3.6],
  [6, 1.5, 3.4],
  [3, -1.9, 3.4],
  [2, -0.6, 3.3],
  [1, 0.5, 5],
];
const all = {
  icons,
  feature,
  shots: () =>
    Promise.all([
      shot(1, 'Sweet Squish', 'Drop desserts. Merge two the same!'),
      shot(2, 'Sugar Rush!', 'Fill the bar for double points', {
        score: 1284,
        start: pile,
        now: plain(3),
        next: plain(1),
        meter: 0.99,
        last: [
          [4, -1.5, 5.2],
          [4, -1.4, 6.8],
        ],
        wait: '#banner.go',
      }),
      shot(3, 'Surprise gifts', 'Rainbow and golden sweets', {
        score: 866,
        start: [
          [9, -0.8, 1.6],
          [6, 1.5, 1.1],
          [4, 1.6, 3],
          [5, 0.3, 4, 'gold'],
          [2, -1.9, 3.6],
          [3, 1.6, 4.5, 'gold'],
        ],
        now: { tier: 2, gold: false, joker: true },
        next: { tier: 4, gold: true, joker: false },
        meter: 0.4,
        rand: 0.01,
        last: [
          [1, -1.2, 5.4],
          [1, -1.1, 6.6],
        ],
        wait: '#banner.go',
      }),
      shot(4, 'Bake a Party cake', 'How big can you go?', {
        score: 3120,
        start: [
          [9, 0, 1.6],
          [6, -1.5, 4],
          [7, 1.2, 4.2],
        ],
        over: true,
      }),
    ]),
};
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all)) await all[name]();
await browser.close();
