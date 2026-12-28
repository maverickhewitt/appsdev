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

let art;
/** Large pictures of the chef, the customers and the food, on a clear background. */
const pictures = () =>
  (art ??= (async () => {
    const p = await open(300, 300);
    const all = await p.evaluate(() => window.SatayDash.debug.portraits(800));
    await p.close();
    return all;
  })());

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
  const { chef } = await pictures();
  const sky = 'body { background: radial-gradient(circle at 50% 42%, #ffe59a, #ff9a5c 58%, #d9487a); }';
  const group = (k) => {
    const p = (v) => 50 + (v - 50) * k;
    return at(chef, p(43), p(76), 152 * k);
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
  const { hero, foods } = await pictures();
  await picture(
    `${at(foods[1], 55, 22, 15, -8)}${at(foods[5], 94, 20, 15, 8)}${at(foods[4], 55, 84, 17, -6)}${at(foods[2], 95, 84, 15, 10)}${at(hero, 75.5, 54, 50)}
     <div id="t"><h1><span class="outlined">Satay</span><span class="outlined two">Dash</span></h1><p class="outlined">Grill. Serve. Upgrade!</p></div>`,
    `body { background: linear-gradient(120deg, #5a3f9e, #c4487e 55%, #ff9a5c); }
     #t { position: absolute; left: 26px; top: 78px; width: 460px; text-align: center; }
     #t h1 { font-size: 134px; } #t p { font-size: 38px; margin-top: 22px; }`,
    1024,
    500,
    `${store}feature-graphic-1024x500.png`,
  );
}

/** One real game screen in a frame, with a caption. */
async function shot(n, title, line, { night, seconds, pace, up, shop, food = [], tray = [] }, colors) {
  const p = await open(360, 590, 2.6);
  await p.evaluate(
    ([night, seconds, pace, up, shop, food, tray]) => {
      const d = window.SatayDash.debug;
      d.go(night, up);
      d.bot = pace;
      d.skip(seconds);
      d.bot = 0;
      // A busy grill: [food, seconds on the fire].
      food.forEach(([food, t], i) => (d.game.grill[i] = { food, t }));
      tray.forEach((food, i) => (d.game.tray[i] = food));
      d.skip(0.2);
      for (const id of ['banner', 'pops']) document.getElementById(id).textContent = '';
      window.SatayDash.pause();
      document.body.dataset.screen = 'play';
      if (shop) {
        window.SatayDash.state.save.coins = 640;
        window.SatayDash.resume();
        document.getElementById('w-shop').click();
      }
    },
    [night, seconds, pace, up, shop, food, tray],
  );
  await p.waitForTimeout(400);
  await p.evaluate(() => window.SatayDash.debug.draw());
  const image = (await p.screenshot()).toString('base64');
  await p.close();
  await picture(
    `<h1><span class="outlined">${title}</span></h1><p class="outlined">${line}</p><img src="data:image/png;base64,${image}">`,
    `body { text-align: center; background: linear-gradient(${colors}); }
     h1 { font-size: 96px; margin-top: 64px; } h1 .outlined { color: var(--accent); }
     p { font-size: 46px; margin-top: 20px; }
     img { width: 920px; margin-top: 46px; border: 12px solid var(--ink); border-radius: 64px; box-shadow: 0 18px 0 var(--ink); }`,
    1080,
    1920,
    `${store}screenshot-${n}.png`,
  );
}

const all = {
  icons,
  feature,
  shots: () =>
    Promise.all([
      shot(1, 'Fire up the grill!', 'Cook it golden, not black', { night: 6, seconds: 14.5, pace: 0.9, up: { grill: 2 }, food: [[0, 5], [0, 2.5], [2, 7.5], [0, 6], [2, 3]] }, '#5a3f9e, #ff8f7a'),
      shot(2, 'Hungry crowd!', 'Serve fast for bigger tips', { night: 13, seconds: 17, pace: 1.05, up: { grill: 3, tray: 1 }, food: [[2, 7], [0, 5.5], [4, 9.5], [0, 6], [4, 4], [0, 14]], tray: [2] }, '#1f4f8f, #5fd0c4'),
      shot(3, 'Local favourites', 'Teh tarik, ikan bakar, ais kacang', { night: 26, seconds: 13, pace: 1, up: { grill: 3, tray: 2 }, food: [[4, 10], [4, 5], [0, 5.5], [2, 8], [0, 3], [4, 11]], tray: [0, 2] }, '#c4487e, #ffc46a'),
      shot(4, 'Build your stall!', 'Upgrade between nights', { night: 17, seconds: 150, pace: 0.5, up: { grill: 2, coals: 1, tray: 1, stools: 2, recipe: 1 }, shop: true }, '#2b2a6e, #c46ad0'),
    ]),
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all);
await Promise.all(names.map((name) => all[name]()));
await browser.close();
