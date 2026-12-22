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

/** The dragon alone in its sunset, seen by a camera of our own. */
async function portrait(size, eye, at, fov, w = size, h = size, setup = {}) {
  const p = await open(w, h);
  await p.addStyleTag({ content: 'body > :not(canvas) { opacity: 0 !important; }' });
  await p.evaluate(
    ({ eye, at, fov, setup }) => {
      const d = window.SkyfireDrake.debug;
      if (setup.land) d.setLand(setup.land, true);
      d.view = (c) => {
        c.position.set(...eye);
        c.up.set(0, 1, 0);
        c.lookAt(d.game.px + at[0], d.game.py + at[1], at[2]);
        // Wings up, like a proud dragon.
        d.drake.children.slice(-2).forEach((w, i) => {
          const k = i ? 1 : -1;
          w.rotation.z = k * 0.62;
          w.children[2].rotation.z = 0.35;
        });
        c.fov = fov;
        c.updateProjectionMatrix();
      };
    },
    { eye, at, fov, setup },
  );
  await p.waitForTimeout(1500);
  const image = (await p.screenshot()).toString('base64');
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

const cover = (src) =>
  `<img src="${src}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`;

async function icons() {
  const [near, far] = await Promise.all([
    portrait(512, [1.9, 2.75, -4.1], [-0.05, 0.3, 0], 34),
    portrait(512, [1.9, 2.75, -4.1], [-0.05, 0.3, 0], 50),
  ]);
  const jobs = [picture(cover(near), '', 512, 512, `${store}icon-512.png`)];
  Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).forEach(([name, k]) => {
    jobs.push(picture(cover(near), '', 48 * k, 48 * k, `${res}mipmap-${name}/ic_launcher.png`));
    // The middle two thirds are safe from every launcher's mask.
    jobs.push(picture(cover(far), '', 108 * k, 108 * k, `${res}mipmap-${name}/ic_launcher_foreground.png`));
  });
  await Promise.all(jobs);
}

async function feature() {
  const back = await portrait(0, [4.2, 3.8, 7], [-1.5, 0.35, 0], 40, 1024, 500);
  await picture(
    `${cover(back)}<div id="t"><h1><span class="outlined">Skyfire</span><span class="outlined two">Drake</span></h1><p class="outlined">Ride the sky road!</p></div>`,
    `#t { position: absolute; left: 24px; top: 70px; width: 470px; text-align: center; }
     #t h1 { font-size: 122px; } #t p { font-size: 37px; margin-top: 22px; }`,
    1024,
    500,
    `${store}feature-graphic-1024x500.png`,
  );
}

/** One real game screen in a frame, with a caption. */
async function shot(n, title, line, setup) {
  const p = await open(360, 590, 2.6);
  await p.evaluate((s) => {
    const app = window.SkyfireDrake;
    if (s.save) app.configure(JSON.stringify(s.save));
    document.body.classList.remove('in-app');
  }, setup);
  if (setup.shop) {
    await p.click('#dragons');
    await p.waitForTimeout(2600);
  } else {
    await p.click('#play');
    await p.evaluate((s) => {
      const d = window.SkyfireDrake.debug,
        g = d.game;
      let a = 7;
      g.rand = () => (a = (a * 16807) % 2147483647) / 2147483647;
      g.hurt = () => {};
      g.inv = 0;
      g.score = s.score;
      g.level = s.level;
      g.stage = s.stage;
      g.powers.flame = 2;
      d.setLand(s.land, true);
      g.ents = [];
      if (s.boss) {
        g.bossIn();
        g.boss.z = -50;
        g.boss.hp = g.boss.max * 1e4;
        g.boss.max *= 1.5e4;
      } else s.scene.forEach(([kind, z]) => g[kind](z));
      if (s.rush) {
        g.meter = 1;
        g.fill(0.01);
      }
      g.combo = 26;
      g.comboT = 9;
      d.auto = () => {
        const e = g.ents.find((q) => q.kind === 'gem' && q.z < -2 && q.z > -30);
        if (g.offer) g.offer = null;
        g.pending = 0;
        g.aim(e ? e.x : 0);
      };
    }, setup);
    await p.waitForTimeout(setup.wait);
  }
  const image = (await p.screenshot()).toString('base64');
  await p.close();
  await picture(
    `<h1><span class="outlined">${title}</span></h1><p class="outlined">${line}</p><img src="data:image/png;base64,${image}">`,
    `body { text-align: center; background: linear-gradient(#4a2a8a, #c4487e 55%, #ff8a5c); }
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
      shot(1, 'Fly fast!', 'Dodge the ruins, breathe fire', {
        land: 0,
        stage: 0,
        level: 4,
        score: 1860,
        wait: 2300,
        scene: [
          ['slalom', -44],
          ['vee', -95],
          ['gate', -120],
        ],
      }),
      shot(2, 'Beat titans!', 'Dodge their shots and burn them down', {
        land: 2,
        stage: 2,
        level: 11,
        score: 14250,
        wait: 6500,
        boss: true,
      }),
      shot(3, 'Dragon Rush!', 'Smash through everything', {
        land: 1,
        stage: 1,
        level: 7,
        score: 6420,
        wait: 1500,
        rush: true,
        scene: [
          ['slalom', -60],
          ['vee', -75],
          ['slalom', -110],
          ['gate', -140],
        ],
      }),
      shot(4, 'Unlock dragons!', '7 dragons and 6 worlds to fly', {
        shop: true,
        save: { gems: 3180, own: ['sky', 'sunset', 'royal', 'storm'], skin: 'royal', place: 'storm' },
      }),
    ]),
};
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all)) await all[name]();
await browser.close();
