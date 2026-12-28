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
/** Large pictures of the farmer and the harvest, on a clear background. */
const pictures = () =>
  (art ??= (async () => {
    const p = await open(300, 300);
    const all = await p.evaluate(() => window.TurnipHollow.debug.big(['farmer', 'farmer whole', 'mira whole', 'turnip', 'pumpkin', 'strawberry', 'corn', 'koi', 'egg', 'melon', 'hen'], 800));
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
  const sky = 'body { background: linear-gradient(#8fdcff, #d5f6ff 60%, #7cc653 60.5%, #5fb548); }';
  // `down` keeps the lower edge of the portrait outside the picture.
  const group = (k, down = 0) => {
    const p = (v) => 50 + (v - 50) * k;
    return at(a.farmer, p(50), p(50) + down, 112 * k) + at(a.turnip, p(21), p(70) + down, 46 * k, -14) + at(a.pumpkin, p(80), p(72) + down, 42 * k, 8);
  };
  const jobs = [picture(group(1), sky, 512, 512, `${store}icon-512.png`)];
  Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).forEach(([name, k]) => {
    jobs.push(picture(group(1), sky, 48 * k, 48 * k, `${res}mipmap-${name}/ic_launcher.png`));
    // The middle two thirds are safe from every launcher's mask.
    jobs.push(picture(group(0.7, 11), sky, 108 * k, 108 * k, `${res}mipmap-${name}/ic_launcher_foreground.png`));
  });
  await Promise.all(jobs);
}

async function feature() {
  const a = await pictures();
  await picture(
    `${at(a['farmer whole'], 73, 50, 47)}${at(a['mira whole'], 91, 60, 33)}${at(a.hen, 58, 84, 15)}${at(a.pumpkin, 7, 84, 14, -8)}${at(a.corn, 17, 86, 12, 6)}${at(a.strawberry, 27, 88, 10, -6)}${at(a.turnip, 37, 85, 13, 8)}${at(a.melon, 47, 87, 12)}
     <div id="t"><h1><span class="outlined">Turnip</span><span class="outlined two">Hollow</span></h1><p class="outlined">Your cozy 3D farm life</p></div>`,
    `body { background: linear-gradient(#8fdcff, #d5f6ff 66%, #7cc653 66.5%, #5fb548); }
     #t { position: absolute; left: 30px; top: 32px; width: 500px; text-align: center; }
     #t h1 { font-size: 122px; } #t p { font-size: 36px; margin-top: 16px; color: #fff; }`,
    1024,
    500,
    `${store}feature-graphic-1024x500.png`,
  );
}

/** One real game screen in a frame, with a caption. `act` runs in the page. */
async function shot(n, title, line, act, colors) {
  const p = await open(360, 590, 2.6);
  await p.evaluate(act);
  await p.evaluate(() => {
    const { debug } = window.TurnipHollow;
    debug.resize();
    for (let i = 0; i < 3; i++) debug.draw();
    window.TurnipHollow.pause();
    document.body.dataset.screen = 'play';
    document.getAnimations().forEach((a) => {
      a.pause();
      a.currentTime = 380;
    });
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
      shot(1, 'Grow your farm', 'Twelve crops, four seasons', () => {
        const plots = {};
        ['turnip', 'strawberry', 'corn', 'melon', 'eggplant', 'pumpkin'].forEach((c, y) => {
          for (let x = 4; x < 13; x++) plots[(9 + y) * 32 + x] = { c, g: 9, w: true };
        });
        window.TurnipHollow.debug.go({ day: 4, plots, things: {}, coins: 1840, level: 6, goal: 7, count: { harvest: 2 }, built: ['coop', 'barn', 'greenhouse'], hens: 5, cows: 2 }, { x: 8.5, y: 11.6, time: 640 });
        window.TurnipHollow.debug.skip(1.5);
      }, '#5fb548, #ffd23c'),
      shot(2, 'Meet the village', 'Make friends, help out', () => {
        window.TurnipHollow.debug.go({ day: 7, coins: 620, level: 4, goal: 11 }, { x: 22.4, y: 16.4, time: 700 });
        const { g, skip } = window.TurnipHollow.debug;
        const place = { odette: [21.4, 15.1, 1, 1], mira: [23.6, 15.6, -1, 1], tobin: [22.6, 18.4, 0, -1], juno: [24.9, 16.9, -1, 0] };
        for (const p of g.people) if (place[p.id]) [p.x, p.y, p.dx, p.dy] = place[p.id];
        g.dy = 1;
        g.dx = 0.1;
        g.people.forEach((p) => (p.path = []));
        g.update = () => {};
        skip(0.1);
      }, '#ff8fc0, #ffd23c'),
      shot(3, 'Go fishing', 'Tap in the green to reel it in', () => {
        window.TurnipHollow.debug.go({ day: 17, coins: 2310, level: 7, goal: 15, count: { harvest: 26 } }, { x: 22.5, y: 24.6, time: 1130 });
        const { g, skip } = window.TurnipHollow.debug;
        g.people.forEach((p) => p.id === 'fenn' && Object.assign(p, { x: 20.5, y: 21.5, path: [] }));
        g.cast({ x: 20, y: 24 });
        g.fishing.t = 0;
        skip(0.05);
        Object.assign(g.fishing, { at: 0.55, zone: 0.52, hits: 2 });
        g.update = () => {};
        skip(0.5);
      }, '#3f8fe0, #8fdcff'),
      shot(4, 'Rebuild the valley', 'Bring six old places back to life', () => {
        window.TurnipHollow.debug.go({ day: 24, coins: 14250, level: 11, goal: 19, count: { harvest: 96 }, built: ['coop', 'bridge', 'greenhouse', 'barn', 'mill', 'tower'] }, { x: 23.7, y: 20.3, time: 1200, dx: 0, dy: 1 });
        const { g, skip } = window.TurnipHollow.debug;
        g.dx = 0;
        g.dy = 1;
        g.update = () => {};
        skip(0.2);
      }, '#4f5fc8, #ff9fbf'),
    ]),
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all);
await Promise.all(names.map((name) => all[name]()));
await browser.close();
