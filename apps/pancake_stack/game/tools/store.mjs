// Makes the store pictures and launcher icons from the real 3D game scene.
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

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

async function open(width, height, scale = 1) {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  p.on('pageerror', (e) => { throw e; });
  await p.goto(`${page}?debug&seed=4`);
  await p.waitForTimeout(600);
  return p;
}

/** Scene only, with a fixed camera, for icons and the feature graphic. */
async function art(width, height, camera, scale = 1) {
  const p = await open(width, height, scale);
  await p.addStyleTag({ content: 'body > :not(canvas):not(#art) { display: none !important }' });
  await p.evaluate((c) => {
    const { world } = window.PancakeStack.debug;
    const move = world.frameCamera.bind(world);
    world.frameCamera = (dt, g, mode) => {
      move(dt, g, mode);
      world.camera.fov = c.fov;
      world.camera.updateProjectionMatrix();
      world.camera.position.set(...c.from);
      world.camera.lookAt(...c.to);
      world.yaw = c.yaw || 0;
      world.blinkAt = 3;
    };
  }, camera);
  await p.waitForTimeout(1200);
  return p;
}

async function icons() {
  // Pat + colorful pancake stack stay inside the middle two thirds for adaptive launchers.
  const near = { fov: 33, from: [2.3, 2.75, 5.65], to: [0, 0.95, 0], yaw: -0.05 };
  const far = { ...near, fov: 46 };
  const jobs = [[near, 512, `${store}icon-512.png`]];
  Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).forEach(([name, k]) => {
    jobs.push([near, 48 * k, `${res}mipmap-${name}/ic_launcher.png`]);
    jobs.push([far, 108 * k, `${res}mipmap-${name}/ic_launcher_foreground.png`]);
  });
  for (const view of [near, far]) {
    const p = await art(512, 512, view, 2);
    const big = (await p.screenshot()).toString('base64');
    await p.close();
    for (const [v, size, path] of jobs) {
      if (v !== view) continue;
      const out = await browser.newPage({ viewport: { width: size, height: size } });
      await out.setContent(
        `<body style="margin:0"><img style="display:block;width:100vw" src="data:image/png;base64,${big}">`,
      );
      await out.screenshot({ path });
      await out.close();
    }
  }
}

async function feature() {
  const p = await art(1024, 500, { fov: 33, from: [1.35, 2.65, 6.55], to: [-1.75, 0.92, 0], yaw: -0.22 });
  await p.addStyleTag({
    content: `
      #art { position: fixed; left: 26px; top: 82px; width: 495px; text-align: center; }
      #art h1 { font-size: 108px; }
      #art p { font-size: 29px; margin-top: 22px; }
    `,
  });
  await p.evaluate(() => {
    const el = document.createElement('div');
    el.id = 'art';
    el.innerHTML = '<h1><span class="outlined">Pancake</span><span class="outlined two">Stack</span></h1><p class="outlined">One tap. One bouncy butter buddy.</p>';
    document.body.append(el);
  });
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${store}feature-graphic-1024x500.png` });
  await p.close();
}

async function shot(n, title, line, opts = {}) {
  const p = await open(360, 590, 2.6);
  await p.evaluate(() => window.PancakeStack.configure({ best: 48, sound: true }));
  if (opts.levels) {
    await p.addStyleTag({
      content: '.pop { animation: none !important; transform: translate(-50%, -70%) rotate(-3deg); }',
    });
    await p.click('#play');
    await p.evaluate(({ levels, combo, skyDay, dropPerfect, triggerOver }) => {
      const { game: g, world: w, handleEvents } = window.PancakeStack.debug;
      for (let i = 0; i < levels; i++) {
        const offset = i % 4 === 3 ? 0.14 : 0;
        if (g.active.axis === 'x') g.active.x = g.top.x + offset;
        else g.active.z = g.top.z + offset;
        g.drop();
      }
      g.drainEvents();
      if (typeof combo === 'number') g.combo = combo;
      if (typeof skyDay === 'number') w.day = skyDay;

      // Snap camera BEFORE triggering events so world.project() places pop-ups accurately
      w.swoop = 1;
      const aimY = g.top.y + (dropPerfect ? 0.44 : 0);
      w.camPos.set(g.top.x + 6.9, aimY + 5.8, g.top.z + 7.4);
      w.camLook.set(g.top.x, aimY + 0.65, g.top.z);
      w.camera.position.copy(w.camPos);
      w.camera.lookAt(w.camLook);
      w.camera.updateMatrixWorld();

      if (dropPerfect) {
        g.bonusStar = { x: g.top.x, y: g.top.y + 0.44 + 0.55, z: g.top.z, taken: false };
        if (g.active.axis === 'x') g.active.x = g.top.x;
        else g.active.z = g.top.z;
        g.drop();
        handleEvents();
        w.patSpin = 0; // Keep Pat smiling toward the camera
        if (g.active.axis === 'x') g.active.x = g.top.x + 1.55;
        else g.active.z = g.top.z + 1.55;
      } else if (triggerOver) {
        if (g.active.axis === 'x') g.active.x = g.top.x + 3.6;
        else g.active.z = g.top.z + 3.6;
        g.drop();
        handleEvents();
      } else {
        if (g.active.axis === 'x') g.active.x = g.top.x - 1.45;
        else g.active.z = g.top.z - 1.45;
      }
      if (g.active) g.active.speed = 0;
      w.patPos.set(g.top.x, g.top.y + 0.22, g.top.z);
      w.blinkAt = 3;
      document.getElementById('score').textContent = String(g.score);
    }, opts);
    await p.waitForTimeout(350);
  }
  const image = (await p.screenshot()).toString('base64');
  await p.close();

  const out = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await out.setContent(`<style>${await styles()}
    body { width: 1080px; height: 1920px; text-align: center; background: linear-gradient(#ff9d74, #d95b59); }
    h1 { font-size: 98px; margin-top: 64px; color: var(--accent); } h1 .outlined { color: var(--accent); }
    p { font-size: 46px; margin-top: 20px; }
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
    shot(1, 'Meet Pat', 'One tap. Fluffy pancakes.', {}),
    shot(2, 'Drop it sweet!', 'Combos widen your pancake tower', { levels: 8, combo: 2, skyDay: 1.05, dropPerfect: true }),
    shot(3, 'Stack into the night', 'The sky changes as you climb', { levels: 30, skyDay: 3.0 }),
    shot(4, 'Beat your best', 'One more stack?', { levels: 26, skyDay: 2.2, triggerOver: true }),
  ]),
};
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all)) await all[name]();
await browser.close();
