// Makes the store pictures and launcher icons from the real game scene.
// Needs Playwright: npm run build && node tools/store.mjs
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { styles } from '../build.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const page = new URL('../../assets/game/index.html', import.meta.url).href;
const store = here('../../store/');
const res = here('../../android/app/src/main/res/');
await mkdir(store, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function open(width, height, scale = 1) {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  p.on('pageerror', (e) => { throw e; });
  await p.goto(`${page}?debug&seed=4`);
  await p.waitForTimeout(500);
  return p;
}

/** Scene only, with a fixed camera, for icons and the feature graphic. */
async function art(width, height, camera, scale = 1) {
  const p = await open(width, height, scale);
  await p.addStyleTag({ content: 'body > :not(canvas):not(#art) { display: none !important }' });
  await p.evaluate((c) => {
    const { game, world } = window.TeacupHop.debug;
    const move = world.frameCamera.bind(world);
    world.frameCamera = (dt, g, mode) => {
      move(dt, g, mode);
      world.camera.fov = c.fov;
      world.camera.updateProjectionMatrix();
      world.camera.position.set(...c.from);
      world.camera.lookAt(...c.to);
      world.yaw = c.yaw || 0;
      game.time = 0;
    };
    if (c.alone) for (let i = 1; i < 9; i++) game.cups[i].z = -500;
    for (let i = 0; i < 9; i++) if (c.alone) game.cups[i].star = false;
  }, camera);
  await p.waitForTimeout(2500);
  return p;
}

async function icons() {
  // Mochi stays inside the middle two thirds, which every launcher shows.
  const near = { fov: 30, from: [0.5, 2.0, 5.6], to: [0.02, 0.26, 0], alone: true };
  const far = { ...near, fov: 44 };
  const jobs = [[near, 512, `${store}icon-512.png`]];
  Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).forEach(([name, k]) => {
    jobs.push([near, 48 * k, `${res}mipmap-${name}/ic_launcher.png`]);
    jobs.push([far, 108 * k, `${res}mipmap-${name}/ic_launcher_foreground.png`]);
  });
  // Render big once, then let the browser scale it down smoothly.
  for (const view of [near, far]) {
    const p = await art(512, 512, view, 2);
    const big = (await p.screenshot()).toString('base64');
    await p.close();
    for (const [v, size, path] of jobs) {
      if (v !== view) continue;
      const out = await browser.newPage({ viewport: { width: size, height: size } });
      await out.setContent(`<body style="margin:0"><img style="display:block;width:100vw" src="data:image/png;base64,${big}">`);
      await out.screenshot({ path });
      await out.close();
    }
  }
}

async function feature() {
  const p = await art(1024, 500, { fov: 34, from: [-1.3, 2.3, 6.2], to: [-1.45, 0.62, 0], yaw: -0.25 });
  await p.addStyleTag({ content: `
    #art { position: fixed; left: 36px; top: 84px; width: 520px; text-align: center; }
    #art h1 { font-size: 118px; } #art p { font-size: 34px; margin-top: 26px; }` });
  await p.evaluate(() => {
    const el = document.createElement('div');
    el.id = 'art';
    el.innerHTML = '<h1><span class="outlined">Teacup</span><span class="outlined two">Hop</span></h1><p class="outlined">One tap. One squishy mochi.</p>';
    document.body.append(el);
  });
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${store}feature-graphic-1024x500.png` });
  await p.close();
}

/** Plays with the automatic player until [test] is true, then takes the shot. */
async function shot(n, title, line, { at = null, score = 0, combo = 0, until, over = false }) {
  const p = await open(360, 590, 2.6);
  await p.evaluate(() => window.TeacupHop.configure({ best: 64, sound: true }));
  if (at !== null) {
    // Keep the pop-up word still, so the shot always shows it.
    await p.addStyleTag({ content: '.pop { animation: none !important; transform: translate(-50%, -70%) rotate(-3deg); }' });
    await p.click('#play');
    await p.evaluate(({ at, score, combo }) => {
      const { game: g, world: w } = window.TeacupHop.debug;
      g.ensure(at + 9);
      Object.assign(g, { index: at, score, combo, stars: 9 });
      g.pos = { x: g.cups[at].x, y: 0, z: g.cups[at].z };
      g.cups[at + 1].star = true;
      g.cups[at + 1].amp = 0;
      g.cups[at + 3].star = true;
      w.day = at / 14;
      w.focus.set(g.pos.x, 0, g.pos.z);
      w.shiftScenery(g.pos.z, true);
      document.getElementById('score').textContent = score;
    }, { at, score, combo });
    await p.waitForTimeout(3500);
    // Hop with the exact hold, then freeze the game at the wanted moment.
    await p.evaluate(({ until, over }) => {
      const { game: g } = window.TeacupHop.debug;
      const step = g.update.bind(g);
      let stop = false;
      g.update = (dt) => {
        if (stop) return;
        step(dt);
        if (until === 'air' && g.phase === 'flying' && g.hop.t > g.hop.time * 0.45) stop = true;
      };
      g.press();
      const gap = g.toNext().distance;
      g.release(over ? ((gap + 1.6 - 2.2) / 3.8) * 0.85 : ((gap - 2.2) / 3.8) * 0.85);
    }, { until, over });
    if (over) await p.waitForFunction(() => window.TeacupHop.state.mode === 'over');
    else if (until === 'land') await p.waitForSelector('.pop', { state: 'attached' });
    await p.waitForTimeout(until === 'land' ? 120 : 900);
  }
  const image = (await p.screenshot()).toString('base64');
  await p.close();
  const out = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await out.setContent(`<style>${await styles()}
    body { width: 1080px; height: 1920px; text-align: center; background: linear-gradient(#55c3e6, #2b7fa8); }
    h1 { font-size: 100px; margin-top: 64px; color: var(--accent); } h1 .outlined { color: var(--accent); }
    p { font-size: 47px; margin-top: 20px; }
    img { width: 920px; margin-top: 46px; border: 12px solid var(--ink); border-radius: 64px; box-shadow: 0 18px 0 var(--ink); }
    </style><h1><span class="outlined">${title}</span></h1><p class="outlined">${line}</p><img src="data:image/png;base64,${image}">`);
  await out.evaluate(() => document.fonts.ready);
  await out.screenshot({ path: `${store}screenshot-${n}.png` });
  await out.close();
}

const all = {
  icons,
  feature,
  shots: () => Promise.all([
    shot(1, 'Meet Mochi', 'One tap. Lots of teacups.', {}),
    shot(2, 'Land it perfectly', 'Combos make every hop worth more', { at: 9, score: 31, combo: 3, until: 'land' }),
    shot(3, 'Hop into the night', 'The sky changes as you go', { at: 41, score: 128, combo: 0, until: 'air' }),
    shot(4, 'Beat your best', 'One more run?', { at: 28, score: 71, over: true }),
  ]),
};
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all)) await all[name]();
await browser.close();
