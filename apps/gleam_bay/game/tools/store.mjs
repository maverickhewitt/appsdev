// Makes the store pictures and launcher icons from the real game.
// Needs Playwright: npm run build && node tools/store.mjs [icons] [feature] [shots] [shots2]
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

/** A picture of the page after `act` has run in it. `bare`: only the scene. */
async function take(width, height, scale, act, bare) {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  p.on('pageerror', (e) => {
    throw e;
  });
  await p.goto(`${url}?debug&still`);
  if (bare) await p.addStyleTag({ content: 'body > *:not(#scene) { display: none !important; }' });
  const film = await p.evaluate(act);
  await p.evaluate((v) => {
    const { debug } = window.GleamBay;
    if (v) debug.film(...v);
    else debug.draw();
    document.querySelector('#pops').textContent = '';
    document.querySelector('#banner').className = 'outlined';
  }, film);
  const image = (await p.screenshot({ animations: 'allow' })).toString('base64');
  await p.close();
  return `data:image/png;base64,${image}`;
}

async function picture(html, extra, width, height, path) {
  const p = await browser.newPage({ viewport: { width, height } });
  await p.setContent(`<style>${css}
    body { width: ${width}px; height: ${height}px; position: relative; } ${extra}</style>${html}`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path });
  await p.close();
}

async function icons() {
  const face = await take(700, 700, 1, () => {
    const { debug } = window.GleamBay;
    debug.go('red', 4);
    debug.half((x, y, z) => x + Math.sin(y * 9) * 0.05 + Math.sin(z * 7) * 0.04 < -0.06);
    return [[0.45, 1.25, 4.9], [0.02, 0.72, 0.6], 27];
  }, true);
  const back = (k) => `body { background: radial-gradient(#0000 55%, #0a0504aa 110%), url(${face}) 50% 50% / ${k}%; }`,
    jobs = [picture('', back(112), 512, 512, `${store}icon-512.png`)];
  Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).forEach(([name, k]) => {
    jobs.push(picture('', back(112), 48 * k, 48 * k, `${res}mipmap-${name}/ic_launcher.png`));
    // The middle two thirds are safe from every launcher's mask.
    jobs.push(picture('', back(100), 108 * k, 108 * k, `${res}mipmap-${name}/ic_launcher_foreground.png`));
  });
  await Promise.all(jobs);
}

async function feature() {
  const car = await take(1024, 500, 1, () => {
    const { debug } = window.GleamBay;
    debug.go('racer', 4);
    debug.half((x, y, z) => z + Math.sin(y * 8) * 0.07 + Math.sin(x * 6) * 0.06 > 0.35);
    return [[4.3, 1.35, 1.7], [0, 0.98, 0.05], 38];
  }, true);
  await picture(
    `<div id="t"><h1><span class="outlined">Gleam</span> <span class="outlined two">Bay</span></h1><p class="outlined">What is under all that mud?</p></div>`,
    `body { background: linear-gradient(#080507aa 0%, #0000 45%), url(${car}) center / cover; }
     #t { position: absolute; left: 0; right: 0; top: 22px; text-align: center; }
     #t h1 { font-size: 104px; } #t h1 span { display: inline; font-size: 1em; } #t p { font-size: 34px; margin-top: 8px; }`,
    1024,
    500,
    `${store}feature-graphic-1024x500.png`,
  );
}

/** One real game screen in a frame, with a caption. */
async function shot(n, title, line, act) {
  const image = await take(360, 590, 2.6, act);
  await picture(
    `<h1><span class="outlined">${title}</span></h1><p class="outlined">${line}</p><img src="${image}">`,
    `body { text-align: center; background: linear-gradient(#0a0709aa, #0a0709dd), url(${image}) center / 320%; }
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
  async shots() {
    await Promise.all([
      shot(1, 'Blast the mud', 'and find out what is under it', () => {
        const { debug } = window.GleamBay;
        debug.go('taxi');
        debug.look(1.35, 1.5);
        debug.skip(2.2);
        for (let i = 0; i < 40; i++) debug.hold(-0.75 + i * 0.03, Math.sin(i * 0.9) * 0.28 - 0.05, 0.1);
      }),
      shot(2, 'Thick foam', 'Cover the whole car', () => {
        const { debug } = window.GleamBay;
        debug.go('red', 1);
        debug.look(1.0, 1.6);
        debug.skip(2.2);
        for (let i = 0; i < 44; i++) debug.hold(-0.8 + i * 0.027, Math.sin(i * 0.8) * 0.3 - 0.1, 0.1);
      }),
    ]);
  },
  async shots2() {
    await Promise.all([
      shot(3, 'Polish it', 'until the paint shines', () => {
        const { debug } = window.GleamBay;
        debug.go('surf', 3);
        debug.look(1.2, 1.55);
        debug.skip(2.2);
        for (let i = 0; i < 40; i++) debug.hold(-0.8 + i * 0.025, Math.sin(i * 0.9) * 0.3, 0.1);
      }),
      shot(4, 'Find 20 cars', 'From rusty runabout to solid gold', () => {
        const { debug } = window.GleamBay;
        debug.go('flames', 5);
        debug.skip(6);
      }),
    ]);
  },
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all);
for (const name of names) await all[name]();
await browser.close();
