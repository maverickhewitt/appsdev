import * as audio from './audio.js';
import { Bot, Game, LAYER_H, seeded } from './core.js';
import { World } from './world.js';

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);

// Inside the Android app, Flutter injects a "Mav" channel for ads, saving, haptics, and settings.
const send = (type, data = {}) => window.Mav && window.Mav.postMessage(JSON.stringify({ type, ...data }));

const saved = {
  read(key) { try { return localStorage.getItem(`pancake_stack_${key}`); } catch { return null; } },
  write(key, value) { try { localStorage.setItem(`pancake_stack_${key}`, value); } catch { /* private */ } },
};

const seed = query.get('seed');
const game = new Game(seed ? seeded(Number(seed)) : Math.random);
const world = createWorld();
const bot = query.has('bot') ? new Bot(game) : null;

let mode = 'start'; // start, play, over
let paused = false;
let best = Number(saved.read('best')) || 0;
let sound = saved.read('sound') !== 'off';
let rewarded = false;

// Give the start screen a colorful 3-layer stack right away so Pat looks cozy!
function buildStartPreview() {
  game.reset();
  game.stack.push(
    { x: 0, z: 0, w: 2.8, d: 2.8, y: LAYER_H, flavor: 2 },
    { x: 0, z: 0, w: 2.8, d: 2.8, y: LAYER_H * 2, flavor: 1 },
  );
  world.reset();
}
buildStartPreview();

function createWorld() {
  try {
    const canvas = $('scene');
    canvas.addEventListener('webglcontextrestored', () => location.reload());
    return new World(canvas);
  } catch (error) {
    send('failed');
    throw error;
  }
}

function show() {
  document.body.dataset.screen = paused ? 'paused' : mode;
  audio.setPlaying(mode === 'play');
  $('revive').hidden = !(rewarded && game.canRevive);
  $('best-start').textContent = `Best ${best}`;
  $('best-start').hidden = best === 0;
  $('sound').setAttribute('aria-pressed', String(sound));
  $('sound').setAttribute('aria-label', sound ? 'Sound on' : 'Sound off');
}

function setSound(on, tell = true) {
  sound = on;
  audio.setMuted(!on);
  saved.write('sound', on ? 'on' : 'off');
  if (tell) send('sound', { on });
  show();
}

function start() {
  game.start();
  world.reset();
  mode = 'play';
  paused = false;
  $('score').textContent = '0';
  $('pops').textContent = '';
  show();
  send('start');
}

function again() {
  if (window.Mav) send('again');
  else start();
}

function over() {
  mode = 'over';
  const record = game.score > best;
  if (record) {
    best = game.score;
    saved.write('best', best);
    audio.play.best();
  }
  $('over-title').textContent = record ? 'New best!' : 'Toppled!';
  $('over-why').textContent = `You stacked ${game.level} fluffy pancakes!`;
  $('over-score').textContent = game.score;
  $('over-best').textContent = best;
  $('over-stars').textContent = game.stars;
  show();
  send('over', { score: game.score, best, stars: game.stars });
}

const pops = $('pops');
function pop(text, at, kind = '') {
  const el = document.createElement('div');
  el.className = `pop ${kind}`;
  el.textContent = text;
  el.style.left = `${Math.min(innerWidth - 110, Math.max(110, at.x))}px`;
  el.style.top = `${at.y}px`;
  el.addEventListener('animationend', () => el.remove());
  pops.append(el);
}

const WORDS = ['Sweet!', 'Fluffy!', 'Yummy!', 'Golden!', 'Maple magic!'];

function handleEvents() {
  for (const e of game.drainEvents()) {
    if (e.type === 'land') {
      const scoreEl = $('score');
      scoreEl.textContent = game.score;
      scoreEl.classList.remove('bump');
      void scoreEl.offsetWidth;
      scoreEl.classList.add('bump');

      const p = e.placed;
      const pt = world.project(p.x, p.y + 1.15, p.z);
      world.triggerPatBounce(e.perfect);

      if (e.perfect) {
        audio.play.perfect(e.combo);
        world.burst(p.x, p.y + 0.3, p.z, e.grew ? 26 : 16);
        world.pulseHalo(p.x, p.y + 0.24, p.z, Math.max(p.w, p.d));
        send('haptic', { strong: true });
        if (e.grew) {
          audio.play.grow();
          pop('Wider pancake!', pt, 'big');
        } else {
          const word = WORDS[Math.min(e.combo - 1, WORDS.length - 1)];
          pop(e.combo > 1 ? `${word} x${e.combo}` : word, pt, 'big');
        }
      } else {
        audio.play.land();
        world.burst(p.x, p.y + 0.2, p.z, 8);
        send('haptic', { strong: false });
      }

      if (e.gotStar) {
        audio.play.star();
        pop('+2 Star!', { x: pt.x, y: pt.y - 46 }, 'star');
      }
    } else if (e.type === 'miss') {
      audio.play.miss();
      send('haptic', { strong: true });
      over();
    } else if (e.type === 'revive') {
      mode = 'play';
      paused = false;
      world.triggerPatBounce(true);
      world.burst(e.top.x, e.top.y + 0.3, e.top.z, 20);
      show();
    }
  }
}

// ------------------------------------------------------------ input

function tapDrop(ev) {
  if (mode !== 'play' || paused) return;
  if (ev.target && ev.target.closest('button')) return;
  audio.unlock();
  game.drop();
  handleEvents();
}

window.addEventListener('pointerdown', tapDrop);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    if (mode === 'play' && !paused) {
      audio.unlock();
      game.drop();
      handleEvents();
    }
  }
});

$('play').addEventListener('click', () => { audio.unlock(); audio.play.button(); start(); });
$('again').addEventListener('click', () => { audio.unlock(); audio.play.button(); again(); });
$('revive').addEventListener('click', () => { audio.unlock(); audio.play.button(); send('revive'); });
$('resume').addEventListener('click', () => { audio.unlock(); audio.play.button(); paused = false; show(); send('start'); });
$('sound').addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); setSound(!sound); audio.play.button(); });
$('settings').addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); audio.play.button(); send('settings'); });

// ------------------------------------------------------------ Flutter bridge

window.PancakeStack = {
  configure(cfg = {}) {
    if (typeof cfg.best === 'number') best = Math.max(best, cfg.best);
    if (typeof cfg.sound === 'boolean') setSound(cfg.sound, false);
    show();
  },
  start,
  pause() {
    if (mode === 'play' && !paused) {
      paused = true;
      show();
      send('paused');
    }
    audio.suspend();
  },
  revive() {
    game.revive();
    handleEvents();
  },
  mute(on) {
    if (on) audio.suspend();
    else audio.wake();
  },
  setRewarded(on) {
    rewarded = Boolean(on);
    show();
  },
  setInset(px) {
    document.documentElement.style.setProperty('--inset', `${px}px`);
  },
  get state() {
    return { mode, paused, score: game.score, best, stars: game.stars, level: game.level };
  },
  debug: query.has('debug') ? { game, world, handleEvents, pop } : null,
};

if (window.Mav) document.body.classList.add('in-app');

// ------------------------------------------------------------ loop

function onResize() {
  world.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);
onResize();
show();
send('ready');

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
  last = now;
  if (!paused) {
    game.update(dt);
    if (bot && mode === 'play') bot.update();
    handleEvents();
  }
  world.sync(game, dt, mode);
}
requestAnimationFrame(loop);
