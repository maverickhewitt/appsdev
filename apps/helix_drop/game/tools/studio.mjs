// Opens the built page in a browser, to test it or to take the store pictures.
// Needs Playwright. Used by check.mjs and store.mjs.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { styles } from '../build.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const url = new URL('../../assets/game/index.html', import.meta.url).href;
const store = here('../../store/');
const res = here('../../android/app/src/main/res/');
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
export const done = () => browser.close();

/** The game's window[name], played as the Android app does it. */
export async function check(name, label, save, run) {
  const p = await browser.newPage({ viewport: { width: 360, height: 700 } }),
    errors = [],
    shots = process.argv[2];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => /^https?:/.test(r.url()) && errors.push(`asked for ${r.url()}`));
  await p.addInitScript(() => {
    window.sent = [];
    window.Mav = { postMessage: (m) => window.sent.push(JSON.parse(m)) };
  });
  await p.goto(`${url}?debug`);
  await p.waitForFunction(() => window.sent.some((m) => m.type === 'ready'));
  await p.evaluate(([n, s]) => window[n].configure(JSON.stringify(s)), [name, save]);
  const js = (f, a) => p.evaluate(f, a),
    state = () => js((n) => window[n].state, name),
    sent = (type) => js((t) => window.sent.filter((m) => m.type === t).length, type),
    call = (method, ...args) => js(([n, m, a]) => window[n][m](...a), [name, method, args]),
    /** Runs the game ahead, played by the automatic player or by nobody. */
    ahead = (seconds, bot = false) =>
      js(([n, s, b]) => {
        const d = window[n].debug;
        d.bot = b;
        d.skip(s);
        d.bot = false;
      }, [name, seconds, bot]);
  await run({ p, js, state, sent, call, ahead });
  if (shots) await p.screenshot({ path: `${shots}/check-${label}.png` });
  await p.close();
  assert.deepEqual(errors, [], label);
  console.log('ok', label);
}

export async function open(width, height, scale = 1) {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  p.on('pageerror', (e) => {
    throw e;
  });
  await p.goto(`${url}?debug`);
  await p.waitForTimeout(400);
  return p;
}
const css = await styles();
export async function picture(html, extra, width, height, path) {
  const p = await browser.newPage({ viewport: { width, height } });
  await p.setContent(`<style>${css}
    body { width: ${width}px; height: ${height}px; position: relative; } ${extra}</style>${html}`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path });
  await p.close();
}
/** One picture, its middle at x% y%, `size`% wide. */
export const at = (src, x, y, size, turn = 0) =>
  `<img src="${src}" style="position:absolute;left:${x}%;top:${y}%;width:${size}%;transform:translate(-50%,-50%) rotate(${turn}deg)">`;

/** The Play icon and every launcher icon. group(k) is the art, k times as large, around the middle. */
export async function icons(group, background) {
  await mkdir(store, { recursive: true });
  const sky = `body { background: ${background}; overflow: hidden; }`,
    jobs = [picture(group(1), sky, 512, 512, `${store}icon-512.png`)];
  for (const [name, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
    await mkdir(`${res}mipmap-${name}`, { recursive: true });
    jobs.push(picture(group(1), sky, 48 * k, 48 * k, `${res}mipmap-${name}/ic_launcher.png`));
    // The middle two thirds are safe from every launcher's mask.
    jobs.push(picture(group(0.62), sky, 108 * k, 108 * k, `${res}mipmap-${name}/ic_launcher_foreground.png`));
  }
  await Promise.all(jobs);
}
export const feature = (one, two, line, art, background) =>
  picture(
    `${art}<div id="t"><h1><span class="outlined">${one}</span><span class="outlined two">${two}</span></h1><p class="outlined">${line}</p></div>`,
    `body { background: ${background}; overflow: hidden; }
     #t { position: absolute; left: 26px; top: 84px; width: 450px; text-align: center; }
     #t h1 { font-size: 124px; } #t p { font-size: 34px; margin-top: 26px; white-space: nowrap; }`,
    1024,
    500,
    `${store}feature-graphic-1024x500.png`,
  );
/** One real game screen in a frame, with a caption. `stage` runs in the page. */
export async function shot(n, title, line, colors, stage, arg) {
  const p = await open(360, 590, 2.6);
  await p.evaluate(stage, arg);
  await p.evaluate(() => {
    document.getElementById('pops').querySelectorAll('.pop').forEach((e) => (e.style.animation = 'none', (e.style.transform = 'translate(-50%,-70%) rotate(-3deg)')));
    document.getElementById('banner').textContent = '';
  });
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
/** Runs the named jobs, or all of them. */
export async function make(all) {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all);
  await Promise.all(names.map((name) => all[name]()));
  await done();
}
