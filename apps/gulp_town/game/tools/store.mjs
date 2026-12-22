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

/** Large pictures of the hero and of things to eat, on a clear background. */
async function pictures() {
  const p = await open(300, 300);
  const all = await p.evaluate(() => window.GulpTown.debug.portraits(700));
  await p.close();
  return all;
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
  const { hero, things } = await pictures();
  const sky = 'body { background: radial-gradient(circle at 50% 45%, #fff0b0, #7fd8f5 65%, #4fb9e8); }';
  const group = (k) => {
    const p = (v) => 50 + (v - 50) * k;
    return (
      at(things[1][6], p(20), p(20), 38 * k, -14) +
      at(things[0][2], p(81), p(19), 32 * k, 14) +
      at(hero, p(50), p(60), 104 * k)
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
  const { hero, things: t } = await pictures();
  await picture(
    `${at(t[1][7], 57, 30, 24, -8)}${at(t[0][5], 93, 24, 19, 10)}${at(t[2][7], 77, 20, 19, 5)}${at(t[1][4], 94, 80, 15, 8)}${at(t[0][0], 57, 82, 9, -8)}${at(hero, 76, 70, 42)}
     <div id="t"><h1><span class="outlined">Gulp</span><span class="outlined two">Town</span></h1><p class="outlined">Eat it all. Get big!</p></div>`,
    `body { background: linear-gradient(120deg, #7fd8f5, #a9ecc0 60%, #ffe59a); }
     #t { position: absolute; left: 26px; top: 84px; width: 470px; text-align: center; }
     #t h1 { font-size: 128px; } #t p { font-size: 37px; margin-top: 24px; }`,
    1024,
    500,
    `${store}feature-graphic-1024x500.png`,
  );
}

/** One real game screen in a frame, with a caption. */
async function shot(n, title, line, setup) {
  const p = await open(360, 590, 2.6);
  if (setup) {
    await p.click('#play');
    await p.evaluate(
      ({ world, level, score, near, gap, rush, magnet, time, seed }) => {
        const d = window.GulpTown.debug,
          g = d.game;
        let a = seed;
        g.rand = () => {
          a = (a * 16807) % 2147483647;
          return a / 2147483647;
        };
        g.world = world;
        g.build();
        Object.assign(g, {
          level,
          r: [0.5, 0.68, 0.92, 1.22, 1.62, 2.15, 2.85][level],
          score,
          time,
          meter: 0.6,
          giftAt: score + 900,
          giftFrom: score - 700,
        });
        g.xp = [3, 6, 12, 20, 30, 45, 70][level];
        const o = g.items.find((q) => q.tier === near && !q.state);
        g.x = o.x - (o.x > -2 ? gap : -gap);
        g.z = o.z + gap * 0.45;
        if (rush) {
          g.rush = 7;
          g.meter = 1;
        }
        if (magnet) {
          g.magnet = 6;
          g.items
            .filter((q) => q.tier < 5)
            .slice(0, 60)
            .forEach((q, i) => {
              q.gold = i % 2 === 0;
            });
        }
        g.chain = 14;
        g.chainT = 5;
        d.setWorld();
        d.grown();
        d.auto = () => [0, 0.02];
      },
      { seed: 7, time: 48, ...setup },
    );
    await p.waitForTimeout(900);
  }
  await p.waitForTimeout(700);
  const image = (await p.screenshot()).toString('base64');
  await p.close();
  await picture(
    `<h1><span class="outlined">${title}</span></h1><p class="outlined">${line}</p><img src="data:image/png;base64,${image}">`,
    `body { text-align: center; background: linear-gradient(#5cc8f2, #3fae6a); }
     h1 { font-size: 100px; margin-top: 64px; } h1 .outlined { color: var(--accent); }
     p { font-size: 47px; margin-top: 20px; }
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
      shot(1, 'Eat it all!', 'Start small on Berry Farm', {
        world: 0,
        level: 2,
        near: 2,
        gap: 1.6,
        score: 186,
      }),
      shot(2, 'Get bigger!', 'Swallow cars, shops and houses', {
        world: 1,
        level: 5,
        near: 6,
        gap: 3.4,
        score: 1240,
      }),
      shot(3, 'Frenzy time!', 'Huge mouth, double points', {
        world: 2,
        level: 5,
        near: 5,
        gap: 3.2,
        score: 2615,
        rush: true,
        magnet: true,
      }),
      shot(4, 'Gulp the castle!', 'Then hop to the next island', {
        world: 1,
        level: 6,
        near: 7,
        gap: 4.6,
        score: 3420,
      }),
    ]),
};
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all)) await all[name]();
await browser.close();
