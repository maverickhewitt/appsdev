// What can be ordered, built and bought. Prices and words are easy to change here.
/** `steps` are the jobs of one order, in turn. `cut` is the line to saw, `turn` the shape to turn, `art` what is burned in. */
export const PRODUCTS = {
  birdhouse: { name: 'birdhouse', level: 1, price: 60, steps: ['saw', 'hammer', 'paint'], cut: 'straight', nails: 3, ask: 'A robin moved into my garden. Can you build it a birdhouse?' },
  board: { name: 'chopping board', level: 1, price: 70, steps: ['saw', 'sand', 'burn'], cut: 'arc', art: 'heart', ask: 'I need a chopping board for my mum. With a heart on it, please.' },
  bat: { name: 'baseball bat', level: 2, price: 85, steps: ['lathe', 'sand', 'paint'], turn: 'bat', ask: 'My old bat cracked in half. Can you turn me a new one?' },
  car: { name: 'toy car', level: 2, price: 95, steps: ['saw', 'drill', 'paint'], cut: 'wave', holes: 2, ask: 'It is my son\'s birthday. He dreams of a wooden car.' },
  stool: { name: 'stool', level: 3, price: 120, steps: ['lathe', 'drill', 'hammer', 'paint'], turn: 'leg', holes: 3, nails: 3, ask: 'My kitchen needs a stool. A strong one!' },
  sign: { name: 'shop sign', level: 4, price: 135, steps: ['plane', 'saw', 'burn'], cut: 'arc', art: 'star', ask: 'My shop opens on Monday and it still has no sign.' },
  crate: { name: 'wooden crate', level: 5, price: 150, steps: ['plane', 'saw', 'hammer', 'burn'], cut: 'straight', nails: 4, art: 'apple', ask: 'I sell apples at the market. I need a proper crate.' },
  lamp: { name: 'table lamp', level: 6, price: 175, steps: ['lathe', 'drill', 'paint'], turn: 'lamp', holes: 1, ask: 'I read every night. Could you make me a lamp?' },
  skateboard: { name: 'skateboard', level: 7, price: 195, steps: ['saw', 'sand', 'drill', 'paint'], cut: 'wave', holes: 4, ask: 'Can you build a skateboard? I promise to wear a helmet.' },
  bowl: { name: 'fruit bowl', level: 8, price: 210, steps: ['lathe', 'sand', 'paint'], turn: 'bowl', ask: 'A big bowl for the middle of the table, please.' },
  ukulele: { name: 'ukulele', level: 9, price: 250, steps: ['plane', 'saw', 'drill', 'paint'], cut: 'wave', holes: 1, ask: 'I want to learn the ukulele. Can you make one?' },
  clock: { name: 'wall clock', level: 10, price: 270, steps: ['saw', 'sand', 'burn', 'drill'], cut: 'arc', holes: 1, art: 'sun', ask: 'I am always late. Build me a clock, quick!' },
  chest: { name: 'treasure chest', level: 11, price: 310, steps: ['plane', 'saw', 'hammer', 'burn', 'paint'], cut: 'straight', nails: 4, art: 'anchor', ask: 'I have treasure and nowhere to hide it. A chest, please!' },
  horse: { name: 'rocking horse', level: 12, price: 360, steps: ['saw', 'sand', 'lathe', 'hammer', 'paint'], cut: 'wave', turn: 'leg', nails: 3, ask: 'My twins turn two. Could you make a rocking horse?' },
};
export const COLORS = {
  red: { name: 'barn red', hex: '#8f2a20' },
  green: { name: 'forest green', hex: '#2f5a3c' },
  blue: { name: 'navy blue', hex: '#24426b' },
  yellow: { name: 'mustard yellow', hex: '#c08a1e' },
  cream: { name: 'cream white', hex: '#d9ceb4' },
  teal: { name: 'sea teal', hex: '#27696b' },
  black: { name: 'coal black', hex: '#2a2828' },
};
/** Better wood looks different and pays more. */
export const WOODS = {
  pine: { name: 'Pine', color: '#bb8c57', dark: '#96683a', pay: 1, cost: 0 },
  oak: { name: 'Oak', color: '#a87a48', dark: '#7d5630', pay: 1.25, cost: 450 },
  cherry: { name: 'Cherry', color: '#a05a38', dark: '#743a22', pay: 1.55, cost: 1500 },
  walnut: { name: 'Walnut', color: '#6f4a31', dark: '#472c1c', pay: 1.95, cost: 4500 },
  ebony: { name: 'Ebony', color: '#46362e', dark: '#271d19', pay: 2.6, cost: 12000 },
};
export const TOOLS = {
  saw: { name: 'Sharper saw', text: 'Cuts faster and stays on the line', cost: 120 },
  sander: { name: 'Bigger sander', text: 'Sands and planes wider strips', cost: 140 },
  hammer: { name: 'Heavier hammer', text: 'Bigger green zone, deeper hits', cost: 160 },
  chisel: { name: 'Wider chisel', text: 'Turns wood on the lathe faster', cost: 180 },
  brush: { name: 'Wider brush', text: 'Paints more with every stroke', cost: 150 },
  counter: { name: 'Nicer counter', text: 'Happy customers tip 10% more', cost: 200 },
};
export const MAX = 8;
export const toolCost = (key, level) => Math.round((TOOLS[key].cost * 1.75 ** level) / 10) * 10;
export const STEPS = {
  saw: { name: 'Saw', tip: 'Drag up and down to saw. Lean left or right to stay on the line.' },
  plane: { name: 'Plane', tip: 'Push up, away from you, to shave the board smooth.' },
  sand: { name: 'Sand', tip: 'Rub all over until the wood is smooth.' },
  drill: { name: 'Drill', tip: 'Hold to drill. Let go in the green.' },
  hammer: { name: 'Nail', tip: 'Hold to swing back. Let go in the green.' },
  lathe: { name: 'Turn', tip: 'Drag along the wood to carve it down to the bright line.' },
  burn: { name: 'Burn', tip: 'Follow the dotted line with the hot iron.' },
  paint: { name: 'Paint', tip: 'Brush it all over. Every spot counts.' },
};
