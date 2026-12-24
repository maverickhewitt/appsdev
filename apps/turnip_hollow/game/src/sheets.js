// The cards of the game: shop, bag, neighbours, building and so on, and the
// little pictures on them, which are photographs of the real models.
import * as THREE from 'three';
import * as C from './core.js';
import * as M from './models.js';

/**
 * Pictures of every item, tool and neighbour, on a clear background. Each one is
 * taken when it is first needed, on the canvas of the game; `after` then puts the
 * canvas back to its own size. With `only`, a list of names, they are taken at once.
 */
export function icons(renderer, environment, mat, { pixels = 112, only, after } = {}) {
  const s = new THREE.Scene(),
    c = new THREE.PerspectiveCamera(20, 1, 0.1, 60),
    lamp = new THREE.DirectionalLight('#fff0d8', 1.2),
    out = {},
    p = document.createElement('canvas'),
    x = p.getContext('2d'),
    ball = new THREE.Sphere();
  s.environment = environment;
  lamp.position.set(-3, 6, 7);
  s.add(lamp, new THREE.HemisphereLight('#fff', '#ffe8c8', 0.55));
  p.width = p.height = pixels;
  renderer.setClearColor(0, 0);
  const take = (make, { turn = 0.35, roll = 0, face = false }) => {
    const { width, height } = renderer.domElement;
    if (width !== pixels || height !== pixels) {
      renderer.setPixelRatio(1);
      renderer.setSize(pixels, pixels, false);
    }
    const o = new THREE.Group();
    make().forEach((m) => o.add(m));
    o.rotation.set(0, turn, roll);
    s.add(o);
    const b = new THREE.Box3().setFromObject(o);
    b.getBoundingSphere(ball);
    if (face) {
      ball.center.set(0, 1.18, 0);
      ball.radius = 0.72;
    }
    const d = (ball.radius * (face ? 0.92 : 0.8)) / Math.sin((10 * Math.PI) / 180);
    c.position.set(ball.center.x, ball.center.y + d * 0.26, ball.center.z + d * 0.965);
    c.lookAt(ball.center);
    renderer.render(s, c);
    s.remove(o);
    x.clearRect(0, 0, pixels, pixels);
    x.drawImage(renderer.domElement, 0, 0, pixels, pixels);
    o.traverse((m) => m.geometry?.dispose());
    after?.();
    return p.toDataURL();
  };
  const snap = (key, make, pose = {}) => {
    if (only) {
      if (only.includes(key)) out[key] = take(make, pose);
      return;
    }
    let picture;
    Object.defineProperty(out, key, { get: () => (picture ??= take(make, pose)) });
  };
  for (const id of [...Object.keys(C.ITEMS), 'hen', 'cow', 'seed']) snap(id, () => [new THREE.Mesh(M.thing(id), mat)]);
  for (const id in M.TOOL) snap(id, () => [new THREE.Mesh(M.TOOL[id](), mat)], { roll: -0.7, turn: id === 'can' ? 1.2 : 0.9 });
  for (const id of ['farmer', ...Object.keys(C.PEOPLE)]) {
    const build = () => {
      const g = M.person(id);
      return [new THREE.Mesh(g.body, mat), ...[-1, 1].flatMap((k) => {
        const a = new THREE.Mesh(g.arm, mat),
          l = new THREE.Mesh(g.leg, mat);
        a.position.set(k * 0.235, 0.77, 0);
        a.rotation.z = k * (k > 0 && id === 'farmer' ? 2.5 : 0.25);
        l.position.set(k * 0.12, 0.3, 0);
        return [a, l];
      })];
    };
    snap(id, build, { turn: 0.15, face: true });
    if (only) snap(`${id} whole`, build, { turn: 0.15 });
  }
  return out;
}
const svg = (body) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke="#4a2c3a" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none">${body}</svg>`)}`,
  CLOUD = 'M6.500 15a4 4 0 0 1 .5-8 5.500 5.500 0 0 1 10.500 1.200A3.500 3.500 0 0 1 17.500 15z',
  WEATHER = {
    sun: svg('<circle cx="12" cy="12" r="5" fill="#ffd23c"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M19 5l-1.400 1.400M6.400 17.600L5 19"/>'),
    moon: svg('<path d="M19 14.500A8 8 0 1 1 10 4a6.500 6.500 0 0 0 9 10.500z" fill="#ffe98a"/>'),
    rain: svg(`<path d="${CLOUD}" fill="#dfeefa"/><path d="M8 18l-1 3M12.500 18l-1 3M17 18l-1 3" stroke="#3f8fe0"/>`),
    snow: svg(`<path d="${CLOUD}" fill="#ffffff"/><path d="M8 19v.1M12 21v.1M16 19v.1" stroke="#6fb8f0" stroke-width="3"/>`),
  },
  SIGNS = {
    house: svg('<path d="M3 11l9-8 9 8v10H3z" fill="#ff9a8a"/><path d="M10 21v-6h4v6" fill="#fff5e0"/>'),
    crate: svg('<path d="M3 8h18v12H3z" fill="#e0a868"/><path d="M3 14h18M8 8v12M16 8v12"/>'),
    shop: svg('<path d="M4 10h16v11H4z" fill="#fff5e0"/><path d="M3 4h18l1 6H2z" fill="#6fd0b0"/><path d="M10 21v-6h4v6"/>'),
    bakery: svg('<path d="M4 10h16v11H4z" fill="#fff5e0"/><path d="M3 4h18l1 6H2z" fill="#ff9fbf"/><path d="M10 21v-6h4v6"/>'),
    board: svg('<path d="M3 4h18v12H3z" fill="#e0b070"/><path d="M7 8h10M7 12h6M6 16v5M18 16v5"/>'),
    bag: svg('<path d="M8 7V5a4 4 0 0 1 8 0v2"/><path d="M5 11a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v8a2.500 2.500 0 0 1-2.500 2.500h-9A2.500 2.500 0 0 1 5 19z" fill="#e8965a"/><path d="M8 14h8v5H8z" fill="#ffd23c"/><path d="M5 11h14"/>'),
    build: svg('<path d="M4 20L14 10" stroke-width="4"/><path d="M10 6l5-3 6 6-3 4z" fill="#dfe6f5"/>'),
  };

export function sheets(G) {
  const { $, pictures, sound } = G,
    body = $('s-body'),
    el = (tag, cls, html) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (html != null) e.innerHTML = html;
      return e;
    },
    tapped = (f) => () => {
      sound.unlock();
      sound.play.tap();
      f();
    },
    add = (e) => (body.append(e), e),
    button = (label, f, cls = '', off = false) => {
      const b = add(el('button', `chunky ${cls}`, label));
      b.disabled = off;
      b.addEventListener('click', tapped(f));
      return b;
    },
    note = (html) => add(el('p', 'note', html)),
    item = (pic, name, about, ...buttons) => {
      const r = add(el('div', 'item', `<img src="${pic}" alt=""><div><b>${name}</b>${about}</div>`));
      for (const [label, f, off, key] of buttons) {
        const b = el('button', '', label);
        b.disabled = !!off;
        if (key) b.dataset.key = key;
        b.addEventListener('click', tapped(f));
        r.append(b);
      }
      return r;
    },
    coin = (n) => `<i class="coin"></i> ${n.toLocaleString('en')}`,
    grid = (ids, click, chosen, count) => {
      const box = add(el('div', 'grid'));
      ids.forEach((id) => {
        const b = el('button', `${id.endsWith('*') ? 'gold' : ''} ${chosen === id ? 'on' : ''}`, `<img src="${pictures[C.base(id)]}" alt="${C.nameOf(id)}"><span class="outlined">${count(id)}</span>`);
        b.dataset.key = id;
        b.addEventListener('click', tapped(() => click(id)));
        box.append(b);
      });
    },
    hearts = (n) => `<div class="hearts">${Array.from({ length: C.HEARTS }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}"><path d="M12 21C4 15 2 11 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 3-2 7-10 13z"/></svg>`).join('')}</div>`,
    who = (id, text) => add(el('div', 'who', `<img src="${pictures[id]}" alt=""><div>${text}${hearts(G.g.heart(id))}</div>`)),
    cost = (list) => add(el('div', 'cost', list.map(([k, n]) => `<span class="${(k === 'coins' ? G.g.s.coins : G.g.bag(k)) < n ? 'no' : ''}">${k === 'coins' ? coin(n) : `<img src="${pictures[k]}" alt="">${G.g.bag(k)}/${n}`}</span>`).join('')));
  let now = null,
    tab = 'Seeds',
    picked = null,
    line = 0;
  const draw = (keep = true) => {
    const at = body.scrollTop;
    body.textContent = '';
    $('s-title').textContent = SHEETS[now.id](now.more) || '';
    body.scrollTop = keep ? at : 0;
  };
  const stock = () => Object.keys(G.g.s.bag).filter((k) => !k.endsWith('_seed'));
  const SHEETS = {
    house() {
      const { g } = G;
      note(g.hour < 18 ? 'The day is still young. Sleep anyway?' : 'The stars are out. Time for bed?');
      note(`Sleep ends the day and gives you full energy.<br>Watered crops grow overnight.`);
      button('Sleep', G.sleep);
      button('Not yet', G.close, 'mint');
      return 'Home';
    },
    crate() {
      const { g } = G,
        goods = g.goods(),
        total = goods.reduce((n, k) => n + g.price(k) * g.bag(k), 0);
      if (g.festival) note('Market day: everything is worth 50% more!');
      button(goods.length ? `Sell all for ${coin(total)}` : 'Nothing to sell yet', () => (g.sellAll(), draw()), '', !goods.length).id = 'sell-all';
      if (!goods.length) note('Bring crops, fish and finds here to sell them.');
      stock().filter((k) => C.item(k).kind !== 'tool').forEach((k) =>
        item(pictures[C.base(k)], C.nameOf(k), `${g.bag(k)} in the bag`, [coin(g.price(k)), () => (g.sell(k), draw())], ['All', () => (g.sell(k, g.bag(k)), draw())]),
      );
      return 'Market crate';
    },
    shop() {
      const { g } = G,
        tabs = add(el('div', 'tabs'));
      for (const t of ['Seeds', 'Tools', 'More']) {
        const b = el('button', t === tab ? 'on' : '', t);
        b.addEventListener('click', tapped(() => ((tab = t), draw(false))));
        tabs.append(b);
      }
      note(`You have ${coin(g.s.coins)}`);
      if (tab === 'Seeds')
        for (const k of g.seeds()) {
          const c = C.CROPS[k],
            p = g.seedCost(k);
          if (!g.open(k)) {
            item(pictures[k], c.name, `Opens at level ${c.level}`, ['Locked', () => {}, true]);
            continue;
          }
          item(pictures[k], c.name, `Ripe in ${c.days} days${c.again ? `, then every ${c.again}` : ''}<br>Sells for ${g.price(k)} · you have ${g.bag(`${k}_seed`)}`, [coin(p), () => (g.buySeed(k), draw()), g.s.coins < p, `buy-${k}`], ['x5', () => (g.buySeed(k, 5), draw()), g.s.coins < p * 5]);
        }
      if (tab === 'Tools')
        for (const [k, t] of Object.entries(C.TOOLS)) {
          const c = g.toolCost(k),
            l = g.s.tools[k];
          item(pictures[k], `${t.name}`, c ? `Now: ${t.text[l]}<br>Next: ${t.text[l + 1]}${`<br>Needs ${c.ore} copper ore (you have ${g.bag('ore')})`}` : `The best there is: ${t.text[l]}`, [c ? coin(c.coins) : 'Best!', () => (g.buyTool(k), draw()), !c || g.s.coins < c.coins || g.bag('ore') < c.ore, `tool-${k}`]);
        }
      if (tab === 'More') {
        const more = (k, name, about) => {
          const c = g.goodsCost[k];
          item(pictures[k], name, about, [coin(c.coins), () => (g.buy(k), draw()), !g.canBuy(k) || g.s.coins < c.coins || (c.ore && g.bag('ore') < c.ore), `buy-${k}`]);
        };
        more('sprinkler', 'Sprinkler', `Waters the 8 patches around it every morning. Needs 2 copper ore (you have ${g.bag('ore')}).`);
        more('hen', 'Hen', g.has('coop') ? `An egg every day. You have ${g.s.hens} of 6.` : 'Rebuild the hen house first.');
        more('cow', 'Cow', g.has('barn') ? `Milk every day. You have ${g.s.cows} of 4.` : 'Rebuild the barn first.');
      }
      return "Odette's shop";
    },
    bakery() {
      const { g } = G;
      note(`You have ${coin(g.s.coins)}`);
      for (const k of ['bread', 'pie']) item(pictures[k], C.item(k).name, `+${C.item(k).eat} energy · you have ${g.bag(k)}`, [coin(g.goodsCost[k].coins), () => (g.buy(k), draw()), g.s.coins < g.goodsCost[k].coins, `buy-${k}`]);
      note('Eat them from your bag when you are tired.');
      return "Mira's bakery";
    },
    seeds() {
      const { g } = G,
        have = Object.keys(C.CROPS).filter((k) => g.bag(`${k}_seed`));
      if (have.length)
        have.forEach((k) => item(pictures[k], C.CROPS[k].name, `${g.bag(`${k}_seed`)} seeds · ripe in ${C.CROPS[k].days} days`, [g.s.seed === k ? 'Chosen' : 'Choose', () => ((g.s.seed = k), G.close()), false, `pick-${k}`]));
      else note('No seeds left. Odette sells them at the shop with the green roof, across the path.');
      return 'Your seeds';
    },
    bag() {
      const { g } = G,
        all = stock();
      if (!all.includes(picked)) picked = all[0] || null;
      if (picked) {
        const it = C.item(picked),
          e = (it.eat || 0) * (picked.endsWith('*') ? 2 : 1);
        item(
          pictures[C.base(picked)],
          C.nameOf(picked),
          it.kind === 'tool' ? 'Stand by a tilled patch, then place it.' : `Sells for ${g.price(picked)}${e ? ` · +${e} energy` : ''}`,
          ...(picked === 'sprinkler' ? [['Place', () => (g.placeSprinkler() ? G.close() : (G.close(), G.tip('Stand next to an empty tilled patch first.')))]] : []),
          ...(e ? [['Eat', () => (g.eat(picked), draw()), g.s.energy >= g.maxEnergy, 'eat']] : []),
        );
        grid(all, (id) => ((picked = id), draw()), picked, g.bag);
      } else note('Your bag is empty.');
      note(`Energy ${Math.floor(g.s.energy)} of ${g.maxEnergy}`);
      const total = Object.keys(C.ITEMS).length;
      note(`Found so far: ${g.s.found.length} of ${total} things`);
      return 'Your bag';
    },
    talk(id) {
      const { g } = G,
        p = C.PEOPLE[id],
        q = g.s.quest;
      who(id, C.TALK[id][line % 5]);
      if (q?.who === id) {
        note(`Could you bring me ${q.n} × ${C.item(q.id).name.toLowerCase()}? I will pay ${coin(q.coins)}`);
        button(g.questHas() >= q.n ? 'Hand it over' : `You have ${g.questHas()} of ${q.n}`, () => (g.help(), line++, draw()), 'mint', g.questHas() < q.n);
      }
      if (g.canGift(id)) {
        if (stock().length) {
          note('Give a gift? One each day.');
          grid(stock().filter((k) => C.item(k).kind !== 'tool'), (k) => {
            const loved = p.loves.includes(C.base(k));
            g.gift(id, k);
            now.more = id;
            thanks = loved ? 'Oh, I love this! Thank you so much!' : 'How kind of you, thank you.';
            draw(false);
          }, null, g.bag);
        }
      } else if (thanks) note(`"${thanks}"`);
      note(g.friend(id) ? `Good friends: ${p.perk}` : `At 3 hearts: ${p.perk}`);
      button('Bye!', G.close);
      return `${p.name}, ${p.job}`;
    },
    board() {
      const { g } = G,
        q = g.s.quest;
      if (q) {
        who(q.who, `"I am looking for ${q.n} × ${C.item(q.id).name.toLowerCase()}."<br><b>${C.PEOPLE[q.who].name}</b>`);
        cost([[q.id, q.n]]);
        note(`Reward: ${coin(q.coins)} and a happy neighbour.<br>${q.until - g.s.day + 1} days left.`);
        button(g.questHas() >= q.n ? 'Hand it over' : 'Not enough yet', () => (g.help(), draw()), '', g.questHas() < q.n).id = 'help';
      } else note('All done, thank you! A new request comes tomorrow.');
      note(`Rebuilt so far: ${g.s.built.length} of 6 old places.`);
      return 'Village board';
    },
    project(id) {
      const { g } = G,
        p = C.PROJECTS[id],
        ok = g.s.coins >= p.coins && ['wood', 'stone', 'ore'].every((k) => g.bag(k) >= p[k]);
      note(p.gift);
      cost(['coins', 'wood', 'stone', 'ore'].filter((k) => p[k]).map((k) => [k, p[k]]));
      if (!ok) note('Chop trees for wood. Rocks in the quarry give stone and copper ore.');
      button(ok ? 'Rebuild!' : 'Not enough yet', () => (G.close(), g.build(id)), '', !ok).id = 'build';
      return `Old ${p.name.toLowerCase().replace('old ', '')}`;
    },
    tired() {
      const { g } = G,
        food = stock().filter((k) => C.item(k).eat).sort((a, b) => (C.item(b).kind === 'food') - (C.item(a).kind === 'food') || g.price(a) - g.price(b)).slice(0, 3);
      note(`Too tired for that. You have ${Math.floor(g.s.energy)} energy left.`);
      food.forEach((k) => item(pictures[C.base(k)], C.nameOf(k), `+${C.item(k).eat} energy · you have ${g.bag(k)}`, ['Eat', () => (g.eat(k), G.close()), false, 'eat']));
      if (G.rewarded) button('Watch ad: full energy', G.ad, 'mint').id = 'refill';
      note(food.length ? 'Or go home and sleep.' : 'Go home and sleep, or buy bread at the bakery. Walking and talking are free.');
      button('OK', G.close);
      return 'Time for a break';
    },
  };
  let thanks = '';
  return {
    open(id, more) {
      now = { id, more };
      if (id === 'talk') {
        line = Math.floor(Math.random() * 5);
        thanks = G.g.canGift(more) ? '' : 'See you tomorrow!';
      }
      draw(false);
    },
    weather: (k) => WEATHER[k],
    sign: (id) => (C.PROJECTS[id] && !G.g.has(id) ? SIGNS.build : SIGNS[id] || SIGNS.house),
  };
}
