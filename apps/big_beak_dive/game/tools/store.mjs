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
/** Large pictures of the pelican and the fish, on a clear background. */
const pictures = () =>
  (art ??= (async () => {
    const p = await open(300, 300);
    const all = await p.evaluate(() => window.BigBeakDive.debug.portraits(800));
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
  const { hero, fish } = await pictures();
  const sky = 'body { background: linear-gradient(#5cc4ff, #c9f3ff 58%, #35c9e8 58.5%, #1f9fd0); }';
  const group = (k) => {
    const p = (v) => 50 + (v - 50) * k;
    return at(hero, p(50), p(76), 158 * k) + at(fish[5], p(17), p(20), 34 * k, -24) + at(fish[1], p(85), p(17), 32 * k, 18);
  };
  const jobs = [picture(group(1), sky, 512, 512, `${store}icon-512.png`)];
  Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).forEach(([name, k]) => {
    jobs.push(picture(group(1), sky, 48 * k, 48 * k, `${res}mipmap-${name}/ic_launcher.png`));
    // The middle two thirds are safe from every launcher's mask.
    jobs.push(picture(group(0.64), sky, 108 * k, 108 * k, `${res}mipmap-${name}/ic_launcher_foreground.png`));
  });
  await Promise.all(jobs);
}

async function feature() {
  const { hero, fish, jelly } = await pictures();
  await picture(
    `${at(fish[0], 55, 82, 12, -8)}${at(fish[2], 95, 82, 12, 8)}${at(fish[5], 56, 26, 12, -18)}${at(fish[3], 95, 26, 11, 12)}${at(jelly, 7, 84, 11, -8)}${at(fish[1], 22, 88, 10, 6)}${at(fish[11], 41, 86, 14, -4)}${at(hero, 76, 51, 49)}
     <div id="t"><h1><span class="outlined">Big Beak</span><span class="outlined two">Dive</span></h1><p class="outlined">Dive deep. Scoop big!</p></div>`,
    `body { background: linear-gradient(#5cc4ff, #d5f6ff 60%, #35c9e8 60.5%, #1f86c8); }
     #t { position: absolute; left: 26px; top: 38px; width: 500px; text-align: center; }
     #t h1 { font-size: 116px; } #t p { font-size: 38px; margin-top: 18px; color: #fff; }`,
    1024,
    500,
    `${store}feature-graphic-1024x500.png`,
  );
}

/** One real game screen in a frame, with a caption. `act` runs in the page. */
async function shot(n, title, line, { up, act }, colors) {
  const p = await open(360, 590, 2.6);
  await p.evaluate((u) => {
    const d = window.BigBeakDive.debug;
    d.go(u);
    d.bot = true;
    d.see = 6;
    d.dive.shield = 0;
    // Dives to the bottom without a sting, for a full picture.
    d.dive.items = d.dive.items.filter((o) => o.type !== 'jelly' || Math.abs(o.bx) > 1.5 || o.y > d.dive.length - 25);
  }, up);
  await p.evaluate(act);
  // Stops the clock but keeps the picture.
  await p.evaluate(() => {
    // The game ran ahead of the clock, so old numbers are still on the screen.
    [...document.querySelectorAll('.pop')].slice(0, -1).forEach((el) => el.remove());
    document.getAnimations().forEach((a) => {
      a.pause();
      a.currentTime = 380;
    });
    if (window.BigBeakDive.state.mode === 'play') {
      window.BigBeakDive.pause();
      document.body.dataset.screen = 'play';
    }
    window.BigBeakDive.debug.draw();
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
      shot(1, 'Dive deep!', 'Dodge the grumpy jellyfish', { up: { lungs: 9, beak: 3 }, act: () => {
        const d = window.BigBeakDive.debug;
        d.skip(4.4);
        const g = d.dive;
        g.items = g.items.filter((o) => o.type !== 'jelly' || Math.abs(o.y - g.y) > 11);
        g.add('jelly', -1.9, g.y + 2.6);
        g.add('jelly', 1.7, g.y + 6);
        d.skip(0.1);
      } }, '#1f86c8, #35c9a8'),
      shot(2, 'Scoop big!', 'Fill that giant beak', { up: { lungs: 8, beak: 4 }, act: () => {
        const d = window.BigBeakDive.debug;
        while (d.dive.phase !== 'up' || d.dive.beak < d.dive.room * 0.75) d.skip(0.1);
      } }, '#ff8a3d, #ff5c8a'),
      shot(3, 'Full beak dash!', 'Race up and grab it all', { up: { lungs: 7, beak: 1 }, act: () => {
        const d = window.BigBeakDive.debug;
        while (!d.dive.full) d.skip(0.05);
        d.skip(0.45);
      } }, '#7a3fc0, #ff7fb0'),
      shot(4, 'Six strange seas', 'Find all twelve fish', { up: { lungs: 24, beak: 9 }, act: () => {
        const d = window.BigBeakDive.debug;
        while (d.dive.depth() < 560) d.skip(0.05);
        document.getElementById('banner').className = 'outlined';
      } }, '#1d2f7a, #5f3fb0'),
    ]),
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all);
await Promise.all(names.map((name) => all[name]()));
await browser.close();
