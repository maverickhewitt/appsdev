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
/** Large pictures of the hand and the products, on a clear background. */
const pictures = () =>
  (art ??= (async () => {
    const p = await open(300, 300);
    const all = await p.evaluate(() => {
      const { debug } = window.SplinterStreet;
      return {
        hero: debug.picture('hero', 900, { turn: 0 }),
        birdhouse: debug.picture('birdhouse', 500),
        car: debug.picture('car', 500),
        ukulele: debug.picture('ukulele', 500),
        horse: debug.picture('horse', 500),
        wood: debug.plank('#7a5232'),
        dark: debug.plank('#4a3020'),
      };
    });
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
  const a = await pictures();
  const back = `body { background: radial-gradient(#ffc46a55, #0000 60%), radial-gradient(#0000 45%, #120a06cc 105%), url(${a.wood}) center / 118% 118%; }`;
  const group = (k) => at(a.hero, 50 + 24 * k, 50 + 23 * k, 196 * k, -6);
  const jobs = [picture(group(1), back, 512, 512, `${store}icon-512.png`)];
  Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).forEach(([name, k]) => {
    jobs.push(picture(group(1), back, 48 * k, 48 * k, `${res}mipmap-${name}/ic_launcher.png`));
    // The middle two thirds are safe from every launcher's mask.
    jobs.push(picture(group(0.68), back, 108 * k, 108 * k, `${res}mipmap-${name}/ic_launcher_foreground.png`));
  });
  await Promise.all(jobs);
}

async function feature() {
  const a = await pictures();
  await picture(
    `${at(a.hero, 93, 66, 84, -6)}${at(a.birdhouse, 10, 80, 17)}${at(a.car, 27, 84, 18)}${at(a.ukulele, 42, 79, 18, 8)}${at(a.horse, 57, 81, 17)}
     <div id="t"><h1><span class="outlined">Splinter</span><span class="outlined two">Street</span></h1><p class="outlined">Build it with your own hands</p></div>`,
    `body { background: radial-gradient(ellipse at 60% 30%, #ffc46a44, #0000 60%), radial-gradient(#0000 40%, #120a06dd 110%), url(${a.dark}) center / 60% 130%; }
     #t { position: absolute; left: 40px; top: 18px; width: 560px; text-align: center; }
     #t h1 { font-size: 108px; } #t p { font-size: 34px; margin-top: 12px; }`,
    1024,
    500,
    `${store}feature-graphic-1024x500.png`,
  );
}

/** One real game screen in a frame, with a caption. `act` runs in the page. */
async function shot(n, title, line, act) {
  const a = await pictures(),
    p = await open(360, 590, 2.6);
  await p.evaluate(act);
  await p.evaluate(() => {
    window.SplinterStreet.debug.still = true;
    window.SplinterStreet.debug.draw();
    document.getElementById('pops').textContent = '';
    document.getElementById('banner').className = '';
  });
  const image = (await p.screenshot({ animations: 'allow' })).toString('base64');
  await p.close();
  await picture(
    `<h1><span class="outlined">${title}</span></h1><p class="outlined">${line}</p><img src="data:image/png;base64,${image}">`,
    `body { text-align: center; background: radial-gradient(ellipse at 50% 8%, #ffc46a55, #0000 55%), url(${a.dark}) center / cover; }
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
      shot(1, 'Cut your own path', 'Every stroke is yours', () => {
        const { debug } = window.SplinterStreet;
        debug.go('car', 0, { coins: 640, level: 4, made: 9, xp: 30 });
        debug.auto(20, 0.55);
      }),
      shot(2, 'Carve the shape', 'Chips fly on the lathe', () => {
        const { debug } = window.SplinterStreet;
        debug.go('lamp', 0, { coins: 2310, level: 7, made: 26, xp: 50, wood: 'cherry' });
        debug.auto(20, 0.62);
      }),
      shot(3, 'Paint it right', 'Do you remember the colour?', () => {
        const { debug } = window.SplinterStreet;
        debug.go('birdhouse', 2, { coins: 1180, level: 5, made: 15, xp: 20 }, 'teal');
        debug.auto(20, 0.72);
      }),
      shot(4, 'Make them smile', '14 things to build', () => {
        const { debug } = window.SplinterStreet;
        debug.go('horse', -1, { coins: 9420, level: 14, made: 61, xp: 10, shelf: [] }, 'cream');
        const o = debug.shop.order;
        o.step = 4;
        o.scores = [1, 1, 1, 1];
        o.can = 'cream';
        document.getElementById('go').click();
        debug.auto(60);
        debug.skip(1.7);
        debug.skip(1);
      }),
    ]),
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all);
await Promise.all(names.map((name) => all[name]()));
await browser.close();
