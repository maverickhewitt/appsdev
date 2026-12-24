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
/** Large pictures of the gardener and the flowers, on a clear background. */
const pictures = () =>
  (art ??= (async () => {
    const p = await open(300, 300);
    const all = await p.evaluate(() => window.PosyBurst.debug.portraits(800));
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
  const { hog, flowers } = await pictures();
  const sky = 'body { background: radial-gradient(circle at 50% 40%, #e8fbff, #7fd8ff 55%, #3fa9e8); }';
  const group = (k) => {
    const p = (v) => 50 + (v - 50) * k;
    return at(hog, p(50), p(62), 118 * k) + at(flowers[0], p(17), p(80), 50 * k, -8) + at(flowers[1], p(83), p(79), 52 * k, 8);
  };
  const jobs = [picture(group(1), sky, 512, 512, `${store}icon-512.png`)];
  Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).forEach(([name, k]) => {
    jobs.push(picture(group(1), sky, 48 * k, 48 * k, `${res}mipmap-${name}/ic_launcher.png`));
    // The middle two thirds are safe from every launcher's mask.
    jobs.push(picture(group(0.66), sky, 108 * k, 108 * k, `${res}mipmap-${name}/ic_launcher_foreground.png`));
  });
  await Promise.all(jobs);
}

async function feature() {
  const { hero, flowers, helpers } = await pictures();
  await picture(
    `${at(helpers[2], 56, 20, 14, -8)}${at(helpers[0], 92, 22, 13, 8)}${at(flowers[4], 7, 84, 13, -10)}${at(flowers[2], 18, 90, 12, 6)}${at(flowers[5], 47, 90, 12, 6)}${at(hero, 75.5, 54, 64)}
     <div id="t"><h1><span class="outlined">Posy</span><span class="outlined two">Burst</span></h1><p class="outlined">Tap. Burst. Bloom!</p></div>`,
    `body { background: linear-gradient(#6fd0ff, #d9f6ff 62%, #6cc04c 62.5%, #58ab3b); }
     #t { position: absolute; left: 26px; top: 48px; width: 460px; text-align: center; }
     #t h1 { font-size: 134px; } #t p { font-size: 40px; margin-top: 20px; color: #fff; }`,
    1024,
    500,
    `${store}feature-graphic-1024x500.png`,
  );
}

/** One real game screen in a frame, with a caption. `act` runs in the page. */
async function shot(n, title, line, { level, seconds, up = {}, act }, colors) {
  const p = await open(360, 590, 2.6);
  await p.evaluate(
    ([level, seconds, up]) => {
      const d = window.PosyBurst.debug;
      d.go(level, up);
      d.skip(seconds);
      d.game.coins = 2480;
      d.game.xp = Math.round(300 + level * 9);
      d.game.meter = 0.6;
    },
    [level, seconds, up],
  );
  await p.evaluate(act);
  // Stops the clock but keeps the garden in view.
  await p.evaluate(() => {
    document.getAnimations().forEach((a) => {
      a.pause();
      a.currentTime = 420;
    });
    const shown = document.body.dataset.screen;
    if (shown === 'play') {
      window.PosyBurst.pause();
      document.body.dataset.screen = 'play';
    }
    window.PosyBurst.debug.draw();
  });
  const image = (await p.screenshot({ animations: 'allow' })).toString('base64');
  await p.close();
  await picture(
    `<h1><span class="outlined">${title}</span></h1><p class="outlined">${line}</p><img src="data:image/png;base64,${image}">`,
    `body { text-align: center; background: linear-gradient(${colors}); }
     h1 { font-size: 96px; margin-top: 64px; } h1 .outlined { color: var(--accent); }
     p { font-size: 46px; margin-top: 20px; color: #fff; }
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
      shot(1, 'Tap and burst!', 'Pop big groups of flowers', { level: 5, seconds: 3.6, act: () => {
        const d = window.PosyBurst.debug;
        [13, 14, 15, 16, 20, 21, 22, 26, 27].forEach((i) => Object.assign(d.game.cells[i], { kind: 0, g: 1, gold: false, helper: null }));
        d.game.pick(21);
        d.skip(0.17);
      } }, '#2f9be0, #8fe07a'),
      shot(2, 'Bloom Rush!', 'Swipe over everything', { level: 8, seconds: 3, act: () => {
        const d = window.PosyBurst.debug;
        d.game.startRush();
        d.skip(1.2);
        for (const i of [6, 13, 20, 27, 28]) d.game.pick(i);
        d.skip(0.2);
      } }, '#d9407f, #ffb35c'),
      shot(3, 'Garden helpers', 'Chain cans, bees and suns', { level: 12, seconds: 4.2, up: { soil: 3 }, act: () => {
        const d = window.PosyBurst.debug;
        [['can', 8], ['bees', 16], ['sun', 25], ['can', 34]].forEach(([helper, i]) => Object.assign(d.game.cells[i], { helper, g: 1, gold: false }));
        d.game.fly = { t: 2.4, side: 1 };
        d.skip(0.3);
      } }, '#7a3fc0, #ff9f5c'),
      shot(4, 'It never ends', 'New gardens and upgrades', { level: 17, seconds: 4.5, up: { soil: 4, market: 5, gold: 2, hive: 3 }, act: () => {
        window.PosyBurst.debug.skip(0.1);
        document.getElementById('open').click();
      } }, '#26307a, #5fb0c8'),
    ]),
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all);
await Promise.all(names.map((name) => all[name]()));
await browser.close();
