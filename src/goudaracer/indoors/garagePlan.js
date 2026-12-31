/**
 * The inside of a garage, the same for all garages on the map (none of them could be linked to one building, so this one is made
 * up): a desk with a waiting room at the door, a showroom where every vehicle has a bay of its own, and a workshop with a lift, a pit
 * stop and a car wash. The bays follow from the list in garage.js, so a new car gets one by itself.
 *
 * Coordinates are metres of the game from the north west corner.
 */

import { text } from '../interior.js';
import { SPECS } from '../vehicle.js';
import { EARNED, CARS } from '../garage.js';
import { Floor } from './floor.js';
import { ADULT, CHILD, Stander, Sitter, someone } from './folk.js';
import { slab, pic, words, rug, tableSet, sofa, plant, cupboard, counter, poster, board, wallClock, tree, bikeRack, glow, shade } from './furniture.js';
import { block } from './walls.js';
import { hanging } from './lesson.js';
import { tyres, tyreRack, toolWall, carLift, pitStop, carWash, horns, sprayBooth, creeper, goldenNut } from './garageThings.js';

const BAY = 10.4; // metres deep
const AISLE = 9;
const DESK = 10; // metres wide: the part at the door
const SHOP = 22; // the workshop
const WASH = 5;
const H = BAY * 2 + AISLE;
const DOWN = Math.PI / 2;

/** Shares the vehicles between a row at the top and one at the bottom that are about as long */
function layBays() {
  const all = [...EARNED, ...CARS].map((item) => {
    const { length, width } = SPECS[item.type].model || SPECS[item.type];
    return { item, length, width, w: Math.max(4, width + 2.6, item.name.length * 0.4 + 0.6) }; // room for its name too
  });
  const half = all.reduce((n, b) => n + b.w, 0) / 2;
  const rows = [[], []];
  let sum = 0;
  for (const b of all) {
    rows[sum + b.w / 2 < half ? 0 : 1].push(b);
    sum += b.w;
  }
  return { rows, wide: Math.max(...rows.map((r) => r.reduce((n, b) => n + b.w, 0))) };
}

const coffee = (x, y) => ({
  x, y, box: [1, 0.9], reach: 1.6,
  paint(ctx) {
    shade(ctx, 1, 0.9);
    block(ctx, -0.5, -0.6, 1, 1.05, '#5b4a40', 0.45);
    slab(ctx, -0.34, -0.5, 0.68, 0.32, 0.05, '#7fd4ff', 0.03);
    text(ctx, '☕', 0, 0.18, 0.4);
  },
  update(dt, b) {
    if (b.act || Math.hypot(b.me.x - x, b.me.y - y) > 1.8) return;
    b.offer([['☕', 'CHOCO', 'warme chocolademelk'], ['🍩', 'DONUT', 'een donut'], ['🥪', 'TOSTI', 'een tosti']].map(([icon, label, name]) => ({ icon, label, run: () => b.eat(icon, name) })));
  }
});

export function garagePlan() {
  const { rows, wide } = layBays();
  const X1 = DESK + wide; // where the workshop starts
  const X2 = X1 + SHOP;
  const W = X2 + WASH;
  const f = new Floor({
    name: 'begane grond', short: '0', origin: [9.5, 2.5], width: W + 12, height: H + 6, ground: 'plain', groundColors: ['#8f959c'], wallpaper: '#fdeee0', brick: '#c96a1e', brickTop: '#e08a40', trim: '#3c3a48', roof: '#a9a39a'
  });
  const p = (x, y) => f.at(x, y);
  const spot = ([x, y]) => ({ x: p(x, y)[0], y: p(x, y)[1] });
  const HALL = { wall: '#fdeee0', panel: '#e8643a' };

  const street = f.room('Straat', -8.5, 4, 0, H - 4, { outdoor: true, closed: true, surface: 'paving', colors: ['#c4b5a4'], sign: false, plan: '#d5c9b9' });
  const desk = f.room('Balie', 0, 0, DESK, H, { ...HALL, surface: 'checker', colors: ['#f0ece6', '#e2dbd1', 1.25], edges: { e: false }, sign: false });
  f.room('Showroom', DESK, 0, X1, H, { ...HALL, surface: 'lino', colors: ['#cfd3d8'], edges: { w: false }, sign: false });
  const work = f.room('Werkplaats', X1, 0, X2, H, { ...HALL, surface: 'concrete', colors: ['#c0c3c7'], hello: '🔧 De werkplaats!<small>Zet de auto op de hefbrug, doe een pitstop of ga door de wasstraat.</small>' });
  const wash = f.room('Wasstraat', X2, 2.4, W, H - 2.4, { surface: 'tiles', colors: ['#dff0f8', 'rgba(60,110,140,0.15)'], wall: '#a9dcf2', windows: false, hello: '🚿 De wasstraat!<small>Loop er maar doorheen!</small>', pace: 0.75 });
  const middle = BAY + AISLE / 2;
  f.door(0, middle, 'v', 4, { kind: 'double', color: '#e8643a' });
  f.passage(X1, middle, 'v', 5);
  f.passage(X2, H - 5, 'v', 3);
  f.passage(X2, 5.4, 'v', 3);

  // ---------- The bays ----------
  const bays = [];
  rows.forEach((row, r) => {
    let x = DESK;
    const more = (wide - row.reduce((n, b) => n + b.w, 0)) / row.length;
    for (const b of row) {
      const w = b.w + more;
      const [bx, by] = p(x, r ? H - BAY : 0);
      const cx = bx + w / 2;
      const cy = by + (r ? BAY / 2 - 0.2 : BAY / 2 + 0.7);
      bays.push({ item: b.item, x: bx, y: by, w, h: BAY, cx, cy, a: r ? -DOWN : DOWN, name: r ? by + BAY - 0.9 : by + 1.75, body: { x: cx - b.width / 2, y: cy - b.length / 2, w: b.width, h: b.length } });
      x += w;
    }
  });
  f.add(bays.map((b) => ({
    x: b.cx, y: b.y + b.h / 2, reach: b.h, layer: 'floor',
    paint(ctx) {
      const top = b.a > 0 ? 1.2 : 0.1;
      slab(ctx, -b.w / 2 + 0.15, -b.h / 2 + top, b.w - 0.3, b.h - 1.3, 0.3, '#b3b8c0', 0);
      ctx.lineWidth = 0.14;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      const v = b.a > 0 ? b.h / 2 - 0.35 : -b.h / 2 + 0.1;
      for (let u = -b.w / 2 + 0.3; u < b.w / 2 - 0.5; u += 0.9) ctx.fillRect(u, v, 0.45, 0.22);
    }
  })));
  f.add(...[0.2, 0.5, 0.8].map((k) => hanging(...p(DESK + wide * k, middle), '🏁', 1.1)), words(...p(X1 - 3.4, middle), '🔧 ➡️', 0.9, 'rgba(42,34,48,0.75)'));

  // ---------- The desk, and the waiting room ----------
  const till = p(4.4, 6.4);
  const pad = { x: till[0], y: till[1] + 2.1 };
  f.hang(desk, 5, 5, board('GARAGE 🔧', 5, 'digi'));
  f.hang(desk, 8.8, 1, wallClock());
  f.add(
    counter(...till, 6.4, 1.2, { top: '#ffffff', front: '#8a5a2e', on: [['🖥️', -2.2, -0.2, 0.7], ['🔑', -0.8, -0.2], ['🐉', 0.8, -0.2], ['📞', 2.2, -0.2]] }),
    { x: till[0], y: till[1], reach: 5, draw(ctx, b) { glow(ctx, 0, 2.1, 1, b.time); text(ctx, '🔧 WINKEL 🐉', 0, 0.42, 0.36, '#ffffff'); if (!b.atCounter) text(ctx, '👇', 0, 1.5 - Math.abs(Math.sin(b.time * 3)) * 0.4, 1.1); } },
    cupboard(...p(1.6, 2), 2.4, { color: '#5b6470', on: [['🏆', -0.6], ['🏎️', 0.5]] }), plant(...p(8.9, 2.6), 1.2, 'palm'), rug(...p(1.6, middle), 2, 3.6, { color: '#3c3a48', edge: '#5b5470' }),
    sofa(...p(3.4, H - 1.2), 3.6, 's', { color: '#e8643a' }), ...tableSet(...p(7.2, H - 4.4), 1.7, 1.5, { round: true, west: 1, chairs: '#3586e8', on: [['📰', 0, 0]] }), coffee(...p(8.8, H - 1.4)), rug(...p(3.6, H - 3.6), 3.6, 2.4, { color: '#ffd9ae' }), plant(...p(1, H - 7), 1.1), pic(...p(1, H - 3), '🗞️', 0.8), horns(...p(4.4, H - 7.6))
  );
  f.greet(
    new Stander({ x: till[0], y: till[1] - 1.5, a: DOWN, look: { shirt: '#2f6fd0', hair: '#3b2414' }, says: ['Kom je iets kopen? Ga op de gele stip staan!', 'Wat van jou is, staat in de showroom.', 'In de werkplaats mag je alles proberen.'] }),
    new Sitter({ ...spot([3, H - 1.5]), a: -DOWN, size: ADULT, look: someone(710), icon: '💤' }), new Sitter({ ...spot([4.3, H - 1.5]), a: -DOWN, size: CHILD, look: someone(713), icon: '🎮' })
  );
  const drone = p(8, 11.2);

  // ---------- The workshop ----------
  const { lift, things } = carLift(...p(X1 + 5, 5.6), 'car');
  f.hang(work, 5, 5, toolWall(5));
  f.hang(work, 12.4, 3, poster(3, '#ffd23f', '🔧', 'SLEUTELEN'));
  f.hang(work, 18.6, 4, toolWall(4));
  f.add(
    things, pitStop(...p(X1 + 14.4, 7.4)), sprayBooth(...p(X1 + 4, H - 4)), tyreRack(...p(X1 + 12, H - 0.9), 6), tyres(...p(X1 + 17, H - 1.4)), tyres(...p(X1 + 18.5, H - 1.3), 0.6), tyres(...p(X1 + 17.6, H - 2.8), 0.6), tyres(...p(X1 + 1.2, 1.9), 0.65),
    cupboard(...p(X1 + 10, H - 6.4), 3, { color: '#e8443a', on: [['🔩', -0.9], ['🛢️', 0], ['🔋', 0.9]] }), counter(...p(X1 + 14, H - 6.4), 3.6, 1.1, { top: '#c98f52', front: '#8a5a34', on: [['⚙️', -1.2, -0.15], ['🔦', 0, -0.15], ['🧤', 1.2, -0.15]] }), pic(...p(X1 + 1.2, H - 8), '🛢️', 1.4, { r: 0.5 }), pic(...p(X1 + 2.6, H - 8), '🛢️', 1.2, { r: 0.45 }),
    creeper(...p(X1 + 8.6, 11.4)), creeper(...p(X1 + 9.4, 18.6), 0.5), carWash(wash), words(...p(X2 - 3.2, H - 5), '🚿 ➡️', 0.8, 'rgba(42,34,48,0.75)'), words(...p(X2 - 3.2, 5.4), '✨', 0.9)
  );
  f.greet(
    new Stander({ ...spot([X1 + 8.6, 6.6]), a: Math.PI, look: { shirt: '#2f6fd0', hair: '#1d1d1d' }, icon: '🔧', says: ['Zet hem maar omhoog met de hefbrug!', 'Er lekt iets… of is dat limonade?', 'Onder de auto heb ik een gouden moer verloren.'] }),
    new Stander({ ...spot([X1 + 19, 9.4]), a: Math.PI, look: { shirt: '#e8443a', hair: '#e8b04a', longHair: true }, icon: '🏁', says: ['Een pitstop moet supersnel!', 'Loop een rondje om de auto: vier wielen!'] }),
    new Stander({ ...spot([X1 + 7.4, H - 4.6]), a: Math.PI, look: { shirt: '#b05ce8', hair: '#a3522a' }, says: ['Welke kleur wil jij zijn?', 'Knalpaars staat je goed!'] })
  );

  // Outside
  f.add(bikeRack(street.x + 4.4, street.y + 2.4, 6), tree(street.x + 1.8, street.y + street.h - 2.4, 1.9, '#5aa352'), words(street.x + 5.6, street.y + street.h / 2, '🔧 ➡️', 0.9), tyres(street.x + 6.6, street.y + street.h - 1.6, 0.7));

  f.treasures = [[0.9, 8.8], [9, H - 2.8], [DESK + 1, 1.8], [X1 - 1, BAY + 1], [X1 + 5, 5.6], [X1 + 20.8, 1.9], [X1 + 1, H - 1], [X1 + 20.8, H - 9], [W - 0.9, 3.8], [X1 + 14.4, H - 2.6]].map(([x, y]) => p(x, y));
  return {
    id: 'garage', emoji: '🔧', name: 'Garage', floors: [f], map: [230, 150], bays, pad, drone: { x: drone[0], y: drone[1] }, lift,
    start: { level: 0, ...spot([2.4, middle]), a: 0 }, exit: { level: 0, ...spot([-6.4, middle - 5]), w: 5, h: 10 },
    words: { shouts: [], welcome: '', safe: '', giveUp: '', sign: '' },
    treasure: { icon: '🔩', one: 'Gouden moer', many: 'gouden moeren', draw: goldenNut }
  };
}
