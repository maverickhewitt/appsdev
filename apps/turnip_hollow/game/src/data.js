// Everything the valley is made of: plain lists, so prices and words are easy to change.
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const DAYS = 7; // days in a season
/** Crops: days to grow, price of a seed, price of the crop. `again` days until it bears once more. */
export const CROPS = {
  turnip: { name: 'Turnip', season: 0, days: 2, seed: 8, sell: 20 },
  potato: { name: 'Potato', season: 0, days: 3, seed: 18, sell: 44, level: 2 },
  strawberry: { name: 'Strawberry', season: 0, days: 4, again: 2, seed: 60, sell: 38, level: 3 },
  tomato: { name: 'Tomato', season: 1, days: 3, again: 2, seed: 45, sell: 30 },
  corn: { name: 'Corn', season: 1, days: 3, seed: 26, sell: 64 },
  melon: { name: 'Melon', season: 1, days: 5, seed: 70, sell: 190, level: 5 },
  carrot: { name: 'Carrot', season: 2, days: 2, seed: 20, sell: 44 },
  eggplant: { name: 'Eggplant', season: 2, days: 4, again: 2, seed: 70, sell: 52 },
  pumpkin: { name: 'Pumpkin', season: 2, days: 5, seed: 90, sell: 250, level: 7 },
  leek: { name: 'Leek', season: 3, days: 2, seed: 24, sell: 52 },
  snowcabbage: { name: 'Snow cabbage', season: 3, days: 3, seed: 44, sell: 100 },
  frostberry: { name: 'Frost berry', season: 3, days: 4, again: 2, seed: 95, sell: 72, level: 9 },
};
/** Other things to carry. `eat` is the energy it gives, `kind` groups them. */
export const ITEMS = {
  wood: { name: 'Wood', sell: 2, kind: 'material' },
  stone: { name: 'Stone', sell: 2, kind: 'material' },
  ore: { name: 'Copper ore', sell: 12, kind: 'material' },
  gem: { name: 'Star gem', sell: 90, kind: 'find' },
  daffodil: { name: 'Daffodil', sell: 14, kind: 'wild', season: 0 },
  garlic: { name: 'Wild garlic', sell: 18, eat: 14, kind: 'wild', season: 0 },
  raspberry: { name: 'Raspberry', sell: 18, eat: 16, kind: 'wild', season: 1 },
  poppy: { name: 'Poppy', sell: 24, kind: 'wild', season: 1 },
  mushroom: { name: 'Mushroom', sell: 28, eat: 14, kind: 'wild', season: 2 },
  acorn: { name: 'Acorn', sell: 14, kind: 'wild', season: 2 },
  pinecone: { name: 'Pine cone', sell: 16, kind: 'wild', season: 3 },
  snowbell: { name: 'Snowbell', sell: 34, kind: 'wild', season: 3 },
  apple: { name: 'Orchard apple', sell: 36, eat: 26, kind: 'wild', season: -1 },
  minnow: { name: 'Silver minnow', sell: 16, eat: 12, kind: 'fish', season: -1, rare: 1 },
  perch: { name: 'Sunny perch', sell: 30, eat: 18, kind: 'fish', season: 0, rare: 2 },
  bluefin: { name: 'Blue darter', sell: 36, eat: 18, kind: 'fish', season: 1, rare: 2 },
  carp: { name: 'Maple carp', sell: 42, eat: 20, kind: 'fish', season: 2, rare: 2 },
  icefish: { name: 'Ice fish', sell: 50, eat: 20, kind: 'fish', season: 3, rare: 2 },
  catfish: { name: 'Night catfish', sell: 80, eat: 26, kind: 'fish', season: -1, rare: 3, night: true },
  koi: { name: 'Golden koi', sell: 220, eat: 40, kind: 'fish', season: -1, rare: 4 },
  egg: { name: 'Egg', sell: 28, eat: 20, kind: 'animal' },
  milk: { name: 'Milk', sell: 70, eat: 34, kind: 'animal' },
  bread: { name: 'Warm bread', sell: 12, eat: 45, kind: 'food' },
  pie: { name: 'Berry pie', sell: 40, eat: 100, kind: 'food' },
  sprinkler: { name: 'Sprinkler', sell: 30, kind: 'tool' },
};
for (const [id, c] of Object.entries(CROPS)) ITEMS[id] = { name: c.name, sell: c.sell, eat: Math.round(10 + c.sell / 6), kind: 'crop' };
/** A "*" at the end means golden: worth twice as much. */
export const base = (id) => id.replace('*', '');
export const item = (id) => ITEMS[base(id)];
export const nameOf = (id) => (id.endsWith('*') ? `Golden ${item(id).name.toLowerCase()}` : item(id).name);
export const worth = (id) => item(id).sell * (id.endsWith('*') ? 2 : 1);

export const TOOLS = {
  hoe: { name: 'Hoe and seed bag', text: ['one patch at a time', 'three patches in a row', 'nine patches at once'] },
  can: { name: 'Watering can', text: ['one patch at a time', 'three patches in a row', 'nine patches at once'] },
  pick: { name: 'Axe and pick', text: ['a few swings each', 'one swing fewer', 'one swing does it'] },
};
export const TOOL_COST = [
  { coins: 500, ore: 5 },
  { coins: 2500, ore: 15 },
];
/** Old places to rebuild, in any order. Each one gives the valley something new. */
export const PROJECTS = {
  coop: { name: 'Hen house', coins: 400, wood: 30, stone: 15, ore: 0, gift: 'Two hens move in. They lay eggs every morning.' },
  bridge: { name: 'Old bridge', coins: 250, wood: 40, stone: 25, ore: 0, gift: 'The apple orchard across the river is open.' },
  greenhouse: { name: 'Greenhouse', coins: 3000, wood: 80, stone: 70, ore: 8, gift: 'The shop now sells every seed, all year round.' },
  barn: { name: 'Cow barn', coins: 6000, wood: 140, stone: 80, ore: 12, gift: 'A cow moves in, with fresh milk every morning.' },
  mill: { name: 'Windmill', coins: 14000, wood: 200, stone: 180, ore: 25, gift: 'Everything you sell is worth 20% more.' },
  tower: { name: 'Lantern tower', coins: 35000, wood: 300, stone: 300, ore: 50, gift: 'Its light brings golden crops twice as often.' },
};
export const PEOPLE = {
  odette: { name: 'Odette', job: 'shopkeeper', loves: ['daffodil', 'strawberry', 'apple', 'pumpkin'], perk: 'Seeds cost 10% less.' },
  tobin: { name: 'Tobin', job: 'carpenter', loves: ['mushroom', 'potato', 'corn', 'bread'], perk: 'Trees give 2 more wood.' },
  mira: { name: 'Mira', job: 'baker', loves: ['raspberry', 'egg', 'milk', 'carrot'], perk: 'A warm bread waits for you every morning.' },
  fenn: { name: 'Fenn', job: 'old fisherman', loves: ['perch', 'bluefin', 'carp', 'icefish', 'garlic'], perk: 'Fish are easier to catch.' },
  juno: { name: 'Juno', job: 'miner', loves: ['gem', 'melon', 'tomato', 'pinecone'], perk: 'Copper ore turns up twice as often.' },
};
export const HEART = 20, // points in one heart
  HEARTS = 5;
const T = {
  odette: ['Fresh seeds, just in! Well, mostly fresh.', 'I count every coin twice. The third time is for fun.', 'That farm has not looked so alive in years.', 'Between us, I talk to the pumpkins.', 'You make this valley feel like home again.'],
  tobin: ['Measure twice, chop once. Or was it the other way?', 'Good wood is everywhere, if you ask the trees nicely.', 'My hat? It keeps the good ideas in.', 'I built my first chair at six. It had five legs.', 'If you ever need a hand, mine are the ones with splinters.'],
  mira: ['Something is in the oven. Something is always in the oven.', 'Flour on my nose again? It lives there now.', 'I name every loaf. That one is Gerald.', 'Eggs from your hens make the lightest cakes.', 'I saved you the corner piece. Do not tell Fenn.'],
  fenn: ['Shhh. The fish are listening.', 'Thirty years I have chased the golden koi.', 'Night catfish only bite after dark. Like my knees.', 'The lake was here before us. It will be here after.', 'You have patient hands. That is rare.'],
  juno: ['Rocks are just slow surprises.', 'Found a gem as big as a pea! It was a pea.', 'Tap, listen, tap. The good ones sing.', 'I am going to dig all the way to the other side.', 'You are the best thing I have dug up in this valley.'],
};
export const TALK = T;
/** A guided first season. After these, the goals go on by themselves (see goalAt). */
export const GOALS = [
  { text: 'Till 4 patches of soil', key: 'till', n: 4, coins: 20 },
  { text: 'Plant 4 seeds', key: 'plant', n: 4, coins: 20 },
  { text: 'Water 4 patches', key: 'water', n: 4, coins: 20 },
  { text: 'Say hello to a neighbour', key: 'talk', n: 1, coins: 30 },
  { text: 'Go home and sleep', key: 'sleep', n: 1, coins: 30 },
  { text: 'Chop 10 wood', key: 'wood', n: 10, coins: 40 },
  { text: 'Pick 3 wild things in the forest', key: 'wild', n: 3, coins: 40 },
  { text: 'Harvest 4 crops', key: 'harvest', n: 4, coins: 60 },
  { text: 'Sell for 100 coins at the crate', key: 'sold', n: 100, coins: 60 },
  { text: 'Mine 10 stone in the quarry', key: 'stone', n: 10, coins: 60 },
  { text: 'Catch a fish at the lake', key: 'fish', n: 1, coins: 80 },
  { text: 'Give a neighbour a gift', key: 'gift', n: 1, coins: 80 },
  { text: 'Help with a request', key: 'quest', n: 1, coins: 100 },
  { text: 'Rebuild one old place', key: 'built', n: 1, coins: 150 },
  { text: 'Upgrade a tool', key: 'tool', n: 1, coins: 150 },
  { text: 'Harvest 40 crops', key: 'harvest', n: 40, coins: 200 },
  { text: 'Rebuild three old places', key: 'built', n: 3, coins: 400 },
  { text: 'Fill 5 hearts', key: 'hearts', n: 5, coins: 300 },
  { text: 'Rebuild all six old places', key: 'built', n: 6, coins: 2000 },
];
const MORE = [
  ['Harvest', 'crops', 'harvest', 150, 80],
  ['Catch', 'fish', 'fish', 15, 12],
  ['Sell for', 'coins', 'sold', 20000, 15000],
  ['Help with', 'requests', 'quest', 10, 6],
];
export const goalAt = (i) => {
  if (i < GOALS.length) return GOALS[i];
  const k = i - GOALS.length,
    [verb, what, key, from, step] = MORE[k % 4],
    n = from + step * Math.floor(k / 4);
  return { text: `${verb} ${n} ${what}`, key, n, coins: 500 + k * 100 };
};
