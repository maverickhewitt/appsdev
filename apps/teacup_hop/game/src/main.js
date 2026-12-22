import * as audio from './audio.js';
import { Bot, Game, seeded } from './core.js';
import { World } from './world.js';

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);

// ------------------------------------------------------------ host app
// Inside the Android app, Flutter adds a "Mav" channel and handles ads, saving
// and settings. In a plain browser the game does without it.
const send = (type, data = {}) => window.Mav && window.Mav.postMessage(JSON.stringify({ type, ...data }));

const saved = {
  read(key) { try { return localStorage.getItem(`teacup_hop_${key}`); } catch { return null; } },
  write(key, value) { try { localStorage.setItem(`teacup_hop_${key}`, value); } catch { /* private mode */ } },
};

// ------------------------------------------------------------ state

const seed = query.get('seed');
const game = new Game(seed ? seeded(Number(seed)) : Math.random);
const world = createWorld();
const bot = query.has('bot') ? new Bot(game) : null;
let mode = 'start'; // start, play, over
let paused = false;
let best = Number(saved.read('best')) || 0;
let sound = saved.read('sound') !== 'off';
let rewarded = false; // a rewarded video is loaded
let warned = 0;
let pressedAt = 0;

function createWorld() {
  try {
    const canvas = $('scene');
    // Android can take the graphics memory back while the app is hidden.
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
  game.reset();
  world.reset();
  mode = 'play';
  paused = false;
  warned = 0;
  $('score').textContent = '0';
  $('pops').textContent = '';
  if (bot) bot.wait = 0.8;
  show();
  send('start');
}

/** Play again. The app may show an ad first, then calls TeacupHop.start(). */
function again() {
  if (window.Mav) send('again');
  else start();
}

function over(reason) {
  mode = 'over';
  const record = game.score > best;
  if (record) {
    best = game.score;
    saved.write('best', best);
    audio.play.best();
  }
  $('over-title').textContent = record ? 'New best!' : 'Splash!';
  $('over-why').textContent = reason === 'sank' ? 'The cup sank under Mochi.' : 'Mochi missed the cup.';
  $('over-score').textContent = game.score;
  $('over-best').textContent = best;
  $('over-stars').textContent = game.stars;
  show();
  send('over', { score: game.score, best, stars: game.stars });
}

// ------------------------------------------------------------ pop-up words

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

const perfectWord = (combo) =>
  combo < 2 ? 'Perfect!' : `${combo >= 10 ? 'Magical' : combo >= 6 ? 'Amazing' : combo >= 4 ? 'So sweet' : 'Perfect'} x${combo}!`;

function onEvent(e) {
  world.onEvent(e, game);
  const spot = () => world.project(game.pos.x, 1.9, game.pos.z);
  if (e.type === 'hop') audio.play.hop((e.distance - 2.2) / 3.8);
  if (e.type === 'land') {
    warned = 0;
    $('score').textContent = game.score;
    $('score').classList.remove('bump');
    void $('score').offsetWidth; // restart the animation
    $('score').classList.add('bump');
    if (e.perfect) audio.play.perfect(e.combo);
    else audio.play.land();
    if (e.star) audio.play.star();
    const at = spot();
    if (e.skipped) pop('Big hop!', at, 'big');
    else if (e.perfect) pop(perfectWord(e.combo), at, 'big');
    if (e.star) pop('+2', { x: at.x + 70, y: at.y + 46 }, 'star');
    send('haptic', { strong: e.perfect });
  }
  if (e.type === 'fall') audio.play.fall();
  if (e.type === 'over') over(e.reason);
}
world.onPuff = () => audio.play.puff();

// ------------------------------------------------------------ input

function press() {
  if (mode !== 'play' || paused || bot) return;
  pressedAt = performance.now();
  if (game.phase === 'ready') game.press();
  else game.pressed = game.phase === 'flying';
}

function release() {
  if (bot) return;
  // The clock gives a finer hold time than counting frames.
  const held = (performance.now() - pressedAt) / 1000;
  game.release(Math.abs(held - game.hold) < 0.05 ? held : game.hold);
}

addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (e.isPrimary && !e.target.closest('button')) press();
});
addEventListener('pointerup', (e) => e.isPrimary && release());
addEventListener('pointercancel', () => game.cancel());
addEventListener('contextmenu', (e) => e.preventDefault());

const HOP_KEYS = ['Space', 'Enter', 'ArrowUp'];
addEventListener('keydown', (e) => {
  audio.unlock();
  if (e.code === 'KeyM' && !e.repeat) setSound(!sound);
  if (e.code === 'Escape' && !e.repeat) paused ? resume() : pause();
  if (!HOP_KEYS.includes(e.code)) return;
  if (document.activeElement?.matches('button') && e.code !== 'ArrowUp') {
    if (document.activeElement.offsetParent) return; // let the button have it
  }
  e.preventDefault();
  if (e.repeat) return;
  if (paused) resume();
  else if (mode === 'start') $('play').click();
  else if (mode === 'over') $('again').click();
  else press();
});
addEventListener('keyup', (e) => HOP_KEYS.includes(e.code) && release());

const button = (id, action) => $(id).addEventListener('click', () => {
  audio.unlock();
  audio.play.button();
  $(id).blur();
  action();
});
button('play', start);
button('again', again);
button('revive', () => send('revive'));
button('resume', () => resume());
button('sound', () => setSound(!sound));
button('settings', () => send('settings'));

// ------------------------------------------------------------ pause

function pause() {
  audio.suspend();
  if (mode !== 'play' || paused) return;
  game.cancel();
  paused = true;
  show();
  send('paused');
}

function resume() {
  audio.wake();
  if (!paused) return;
  paused = false;
  show();
  send('start');
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  else audio.wake();
});

// ------------------------------------------------------------ loop

function resize() {
  world.resize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick);
  const real = Math.max(0, (now - last) / 1000);
  last = now;
  const dt = Math.min(real, 0.05);
  if (paused) return;
  if (real < 0.2) world.watchSpeed(real);
  if (mode === 'play') {
    // Small fixed steps keep hops the same on every phone.
    const steps = Math.max(1, Math.round(dt * 120));
    for (let i = 0; i < steps; i++) {
      if (bot) bot.step(dt / steps);
      game.update(dt / steps);
    }
    if (game.sink > 0.6 && now - warned > 260 && (game.phase === 'ready' || game.phase === 'charging')) {
      warned = now;
      audio.play.warn();
    }
  } else if (mode === 'start') {
    game.time += dt;
  }
  while (game.events.length) onEvent(game.events.shift());
  world.frame(dt, game, mode);
}

// ------------------------------------------------------------ called by the app

window.TeacupHop = {
  /** Saved values from the phone, sent once after "ready". */
  configure(options) {
    best = Math.max(best, options.best || 0);
    document.body.classList.add('in-app');
    setSound(options.sound !== false, false);
  },
  start,
  again,
  pause,
  resume,
  revive() {
    if (!game.revive()) return;
    mode = 'play';
    paused = false;
    show();
  },
  setRewarded(ready) {
    rewarded = ready;
    show();
  },
  /** Height of the banner ad, so cards and buttons stay clear of it. */
  setInset(pixels) {
    document.documentElement.style.setProperty('--inset', `${pixels}px`);
  },
  mute: (quiet) => (quiet ? audio.suspend() : audio.wake()),
  /** For tests and screenshots. */
  get state() {
    return {
      mode, paused, score: game.score, index: game.index, phase: game.phase, best,
      calls: world.renderer.info.render.calls, triangles: world.renderer.info.render.triangles, ratio: world.ratio,
    };
  },
};

if (query.has('debug')) window.TeacupHop.debug = { game, world };

audio.setMuted(!sound);
show();
requestAnimationFrame(tick);
send('ready');
