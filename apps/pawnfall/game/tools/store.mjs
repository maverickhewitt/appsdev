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
  await p.evaluate(act);
  await p.evaluate((b) => {
    const { debug } = window.Pawnfall;
    if (b) for (const s in debug.on) debug.on[s].tag.material.visible = false;
    debug.draw();
    for (const e of document.querySelectorAll('.pops')) e.textContent = '';
    for (const e of document.querySelectorAll('.banner')) e.className = 'banner';
  }, bare);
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
    const { debug } = window.Pawnfall;
    debug.go('7k/8/8/8/3k4/8/8/K7 w - - 0 1', 'a1', { place: 2 });
    debug.on[27].pose = { ...debug.on[27].pose, head: [0.3, 0, 0] };
    debug.shot([1.8, 1.62, -2.36], [1.45, 1.68, -1.5]);
    debug.skip(0.6);
  }, true);
  const back = (k) => `body { background: radial-gradient(#0000 45%, #0a0504aa 105%), url(${face}) 50% 50% / ${k}%; }`,
    jobs = [picture('', back(165), 512, 512, `${store}icon-512.png`)];
  Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).forEach(([name, k]) => {
    jobs.push(picture('', back(165), 48 * k, 48 * k, `${res}mipmap-${name}/ic_launcher.png`));
    // The middle two thirds are safe from every launcher's mask.
    jobs.push(picture('', back(102), 108 * k, 108 * k, `${res}mipmap-${name}/ic_launcher_foreground.png`));
  });
  await Promise.all(jobs);
}

async function feature() {
  const row = await take(1024, 500, 1, () => {
    const { debug } = window.Pawnfall;
    debug.go('8/8/8/8/1nrkqbp1/8/8/7K w - - 0 1', 'h1', { place: 2 });
    const { on } = debug;
    [[25, 5.0, 0.2], [26, 3.5, -0.1], [27, 0.15, 0.35], [28, -1.25, 0], [29, -2.6, -0.2], [30, -3.9, 0.1]].forEach(([s, x, z]) => {
      on[s].x = x;
      on[s].z = -1.5 - z * 2;
    });
    on[25].x = 2.9;
    on[26].x = 1.55;
    debug.pose('e4', 'aim');
    debug.pose('b4', 'raise');
    debug.shot([0.9, 1.35, -5.6], [0.9, 1.35, -1.5]);
    debug.skip(0.6);
  }, true);
  await picture(
    `<div id="t"><h1><span class="outlined">Pawn</span><span class="outlined two">fall</span></h1><p class="outlined">Chess through their eyes</p></div>`,
    `body { background: linear-gradient(#0000 50%, #080507cc 100%), url(${row}) center / cover; }
     #t { position: absolute; left: 0; right: 0; bottom: 14px; text-align: center; }
     #t h1 { font-size: 112px; } #t h1 span { display: inline; } #t p { font-size: 34px; margin-top: 4px; }`,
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
      const { debug } = window.Pawnfall;
      debug.go('8/8/8/8/8/8/8/K6k w - - 0 1', 'a1', { place: 2 });
      debug.shot([0, 6, -14], [0, 9, 10]);
      debug.skip(0.1);
    }, true),
  ]);
  await picture(
    `<h1><span class="outlined">${title}</span></h1><p class="outlined">${line}</p><img src="${image}">`,
    `body { text-align: center; background: linear-gradient(#0a0709aa, #0a0709dd), url(${wall}) center / cover; }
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
      shot(1, 'Be the piece', 'Chess through their eyes', () => {
        window.Pawnfall.debug.go('r2qk2r/ppp2ppp/2n1b3/3np3/1b1P4/2N2N2/PPP1BPPP/R1BQK2R w KQkq - 0 1', 'f3', { rival: 2 });
      }),
      shot(2, 'Every fighter', 'takes a piece in their own style', () => {
        const { debug } = window.Pawnfall;
        debug.go('r2qkb1r/ppp2ppp/2n5/3np3/3P4/2N5/PPP2PPP/R1B1K2R w KQkq - 0 1', 'd4', { rival: 1 });
        debug.how = 0;
        debug.move('d4', 'e5');
        while (!debug.dying.length) debug.skip(1 / 60);
        debug.skip(0.5);
      }),
    ]);
    await Promise.all([
      shot(3, 'Aim. Fire. Check!', 'Pistols, lightning, hammer and more', () => {
        const { debug } = window.Pawnfall;
        debug.go('r1b1k2r/ppp2ppp/2n5/3n4/8/2N5/PPP2PPP/R1BQK2R w KQkq - 0 1', 'd1', { rival: 6, place: 2 });
        debug.how = 2;
        debug.move('d1', 'd5');
        debug.skip(1.72);
      }),
      shot(4, 'Two players', 'Split the screen or pass the phone', () => {
        const { debug } = window.Pawnfall;
        debug.go('r2qk2r/ppp2ppp/2n1b3/3np3/1b1P4/2N2N2/PPP1BPPP/R1BQK2R w KQkq - 0 1', 'f3', { two: 'split', place: 1 });
        debug.how = 0;
        debug.move('f3', 'e5');
        debug.skip(1.6);
      }),
    ]);
  },
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all);
for (const name of names) await all[name]();
await browser.close();
