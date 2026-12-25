// Makes the store pictures and launcher icons from the real game.
// Needs Playwright: npm run build && node tools/store.mjs [icons] [feature] [shots]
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
  const shot = await p.evaluate(act);
  // Hands and basket belong to the game view, not to a picture from outside.
  if (shot) await p.evaluate((v) => window.RubbleRow.debug.film(...v), shot);
  else await p.evaluate(() => window.RubbleRow.debug.draw());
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
    const { debug } = window.RubbleRow;
    debug.go(0, { a: 0.9 });
    debug.portrait();
    return [[2.1, 2.2, 8.2], [-0.3, 0.35, 0], 39];
  }, true);
  const back = (k) => `body { background: radial-gradient(#0000 52%, #0a0504aa 108%), url(${face}) 50% 50% / ${k}%; }`,
    jobs = [picture('', back(122), 512, 512, `${store}icon-512.png`)];
  Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).forEach(([name, k]) => {
    jobs.push(picture('', back(122), 48 * k, 48 * k, `${res}mipmap-${name}/ic_launcher.png`));
    // The middle two thirds are safe from every launcher's mask.
    jobs.push(picture('', back(100), 108 * k, 108 * k, `${res}mipmap-${name}/ic_launcher_foreground.png`));
  });
  await Promise.all(jobs);
}

async function feature() {
  const row = await take(1024, 500, 1, () => {
    const { debug } = window.RubbleRow;
    debug.go(3, { a: 1.9, extra: { tnt: 9 } });
    for (const x of [0.4, 0.44, 0.48, 0.52, 0.56, 0.6]) debug.tap(x, 0.6);
    debug.skip(1);
    debug.fire();
    debug.skip(3.6);
    return [[6, 5, 27], [-7, 9.5, 0], 50];
  }, true);
  await picture(
    `<div id="t"><h1><span class="outlined">Rubble</span><span class="outlined two">Row</span></h1><p class="outlined">Bring the house down</p></div>`,
    `body { background: linear-gradient(90deg, #080507cc 0%, #0000 60%), url(${row}) center / cover; }
     #t { position: absolute; left: 44px; top: 96px; text-align: center; }
     #t h1 { font-size: 128px; } #t p { font-size: 34px; margin-top: 14px; }`,
    1024,
    500,
    `${store}feature-graphic-1024x500.png`,
  );
}

/** One real game screen in a frame, with a caption. */
async function shot(n, title, line, act) {
  const [image, wall] = await Promise.all([
    take(360, 590, 2.6, act),
    take(540, 960, 1, () => {
      window.RubbleRow.debug.go(0);
      return [[0, 6, 30], [0, 16, -10], 60];
    }, true),
  ]);
  await picture(
    `<h1><span class="outlined">${title}</span></h1><p class="outlined">${line}</p><img src="${image}">`,
    `body { text-align: center; background: linear-gradient(#0a070966, #0a0709cc), url(${wall}) center / cover; }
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
      shot(1, 'Stick it. Blow it.', 'Real buildings, real rubble', () => {
        const { debug } = window.RubbleRow;
        debug.go(3);
        for (const x of [0.25, 0.42, 0.6, 0.75]) debug.tap(x, 0.62);
        debug.skip(1);
        debug.fire();
        debug.skip(0.98);
      }),
      shot(2, 'Timber!', 'Every tower falls its own way', () => {
        const { debug } = window.RubbleRow;
        debug.go(3, { extra: { tnt: 8 } });
        for (const x of [0.3, 0.38, 0.46, 0.54, 0.62, 0.7]) debug.tap(x, 0.6);
        debug.skip(1);
        debug.fire();
        debug.skip(4.1);
      }),
    ]);
    await Promise.all([
      shot(3, 'Swing the ball', 'Dynamite, wrecking ball, rockets', () => {
        const { debug } = window.RubbleRow;
        debug.go(2);
        debug.tap(0.5, 0.5);
        debug.skip(0.3);
        debug.fire();
        debug.skip(4.6);
      }),
      shot(4, 'Three stars', 'Spare the neighbours and your tools', () => {
        const { debug } = window.RubbleRow;
        debug.go(19);
        for (const x of [0.4, 0.55]) debug.tap(x, 0.66);
        debug.skip(1.2);
      }),
    ]);
  },
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all);
for (const name of names) await all[name]();
await browser.close();
