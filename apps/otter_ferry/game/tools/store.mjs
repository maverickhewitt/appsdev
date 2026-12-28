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
/** Large pictures of the otter, the animals and the boats, on a clear background. */
const pictures = () =>
  (art ??= (async () => {
    const p = await open(300, 300);
    const all = await p.evaluate(() => window.OtterFerry.debug.portraits(800));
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
  const { otter, animals } = await pictures();
  const sky = 'body { background: radial-gradient(circle at 50% 42%, #d9fbff, #7fdcf5 55%, #2f9fe0); }';
  const group = (k) => {
    const p = (v) => 50 + (v - 50) * k;
    return at(animals[1], p(17), p(70), 62 * k, -8) + at(animals[2], p(83), p(70), 62 * k, 8) + at(otter, p(50), p(55), 108 * k);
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
  const { hero, boats } = await pictures();
  await picture(
    `${at(boats[3], 92, 24, 24)}${at(boats[4], 58, 22, 25)}${at(boats[2], 56, 80, 26)}${at(hero, 77, 58, 54)}
     <div id="t"><h1><span class="outlined">Otter</span><span class="outlined two">Ferry</span></h1><p class="outlined">Clear the harbour!</p></div>`,
    `body { background: linear-gradient(120deg, #7fe3f2, #37bfe6 60%, #2f8fe0); }
     #t { position: absolute; left: 26px; top: 84px; width: 450px; text-align: center; }
     #t h1 { font-size: 126px; } #t p { font-size: 38px; margin-top: 26px; }`,
    1024,
    500,
    `${store}feature-graphic-1024x500.png`,
  );
}

/** One real game screen in a frame, with a caption. */
async function shot(n, title, line, { level, seconds, extra }, colors) {
  const p = await open(360, 590, 2.6);
  await p.evaluate(
    ([l, s, dock]) => {
      const d = window.OtterFerry.debug;
      d.go(l);
      d.bot = 14;
      d.skip(0.1);
      if (dock) d.game.addDock();
      d.skip(s);
      d.bot = 0;
      document.getElementById('tip').style.visibility = 'hidden';
      document.getElementById('pops').textContent = '';
      document.getElementById('banner').textContent = '';
      window.OtterFerry.pause();
      document.body.dataset.screen = 'play';
    },
    [level, seconds, extra],
  );
  await p.evaluate(() => window.OtterFerry.debug.draw());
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
      shot(1, 'All aboard!', 'Tap boats and fill them up', { level: 8, seconds: 4.4 }, '#7fe3f2, #2a8fd0'),
      shot(2, 'Clear the way!', 'Find the boat that can leave', { level: 18, seconds: 5.2 }, '#8df2dc, #17a79d'),
      shot(3, 'Melt the ice!', 'Frozen and mystery boats', { level: 29, seconds: 1.5 }, '#ffd0a0, #ff8a6a'),
      shot(4, 'New harbours!', 'Endless puzzles, all offline', { level: 34, seconds: 6, extra: true }, '#7c93ee, #32449c'),
    ]),
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all);
await Promise.all(names.map((name) => all[name]()));
await browser.close();
