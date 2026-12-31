/**
 * The inside of the Jumbo on the Sportlaan, the supermarket of the first mission. The real plan is not public. The outline is the
 * real one from the land register (BAG): 45 by 32 metres with the door in the middle of the west wall, and a piece built on in the
 * south east. How the shop is arranged is made up, the way most supermarkets are: fruit and vegetables first, bread and cheese
 * along the wall, and the tills next to the door.
 *
 * Coordinates are real metres from the north west corner, with the building turned straight.
 */

import { text } from '../interior.js';
import { Floor } from './floor.js';
import { ADULT, CHILD, Stander, Sitter, someone } from './folk.js';
import { slab, pic, words, rug, tableSet, plant, counter, bench, poster, board, wallClock, tree, bikeRack, parkedCar, shade } from './furniture.js';
import { block } from './walls.js';
import { hanging, lamps } from './lesson.js';
import { shelf, department, trolley, forklift, till, Clerk, customers } from './shopThings.js';
import { ice, penguins, snow, clawMachine, bottleMachine, rollers, fridge, stall, trolleyCoin } from './jumboThings.js';

const W = 45.5;
const H = 32;
const YELLOW = '#f2c200';
const FLOOR = { surface: 'tiles', colors: ['#f1efe8', 'rgba(90,80,60,0.13)', 1], wall: '#fff3c4', panel: YELLOW };

/** For everything that can be on your list: the shelf it is on, and what somebody says when you ask */
export const JUMBO_PLACES = {
  milk: ['Zuivel', 'In de koeling, helemaal achterin'], eggs: ['Eieren', 'Achterin, naast de koeling'], bread: ['Brood', 'Bij de bakker, tegen de muur'], cheese: ['Kaas', 'Bij de kaasboer, naast de bakker'],
  apples: ['Fruit', 'Bij het fruit, vlak bij de deur'], bananas: ['Fruit', 'Bij het fruit, vlak bij de deur'], carrots: ['Groente', 'Bij de groente, vlak bij de deur'], cookies: ['Koek en snoep', 'Bij koek en snoep, in het eerste pad']
};

const oven = (x, y) => ({
  x, y, box: [2.2, 1.2], reach: 2,
  draw(ctx, b) {
    shade(ctx, 2.2, 1.2);
    block(ctx, -1.1, -0.6, 2.2, 1.2, '#8d97a1', 0.7, '#5b6470');
    slab(ctx, -0.85, -0.02, 1.7, 0.52, 0.06, `rgb(255,${140 + Math.round(Math.sin(b.time * 5) * 20)},50)`, 0.05);
    for (const u of [-0.5, 0, 0.5]) text(ctx, '🍞', u, 0.25, 0.42);
  }
});

const crates = (x, y, icon) => ({
  x, y, box: [1.6, 1.6], reach: 1.8,
  paint(ctx) {
    shade(ctx, 1.6, 1.6);
    slab(ctx, -0.8, -0.8, 1.6, 1.6, 0.05, '#b98650', 0.06);
    for (const [u, v] of [[-0.72, -0.72], [0.02, -0.72], [-0.72, 0.02], [0.02, 0.02]]) slab(ctx, u, v, 0.7, 0.7, 0.04, '#d9a566', 0.05), text(ctx, icon, u + 0.35, v + 0.36, 0.42);
  }
});

/** Somebody behind a counter who lets you taste things: [icon, label, name] */
const taste = (x, y, list) => ({
  x, y, reach: 1,
  update(dt, b) {
    if (b.act || Math.hypot(b.me.x - x, b.me.y - y) > 1.8) return;
    b.offer(list.map(([icon, label, name]) => ({ icon, label, run: () => b.eat(icon, name) })));
  }
});

export function jumboPlan() {
  const f = new Floor({
    name: 'begane grond', short: '0', origin: [10, 2.5], width: 66, height: 38, ground: 'grass', groundColors: ['#8fc06a'], wallpaper: '#fff3c4', brick: '#b9a27e', brickTop: '#d0bb98', trim: '#3a3a3a', roof: '#a5a39c'
  });
  const p = (x, y) => f.at(x, y);
  const spot = ([x, y]) => ({ x: p(x, y)[0], y: p(x, y)[1] });
  const clerk = (x, y, a, hair, says, more = {}) => f.greet(new Clerk({ ...spot([x, y]), a, look: { shirt: YELLOW, hair, longHair: more.long }, says, icon: more.icon, size: ADULT }));

  const square = f.room('Plein', -9, 3, 0, 29, { outdoor: true, closed: true, surface: 'paving', colors: ['#c9bca8'], sign: false, plan: '#d5c9b9' });
  const shop = f.room('Winkel', 0, 0, W, H, { ...FLOOR, sign: false });
  f.room('Groente en fruit', 0, 0, 14, 12.6, { ...FLOOR, colors: ['#dcebc8', 'rgba(60,90,40,0.13)', 1], edges: { all: false } });
  f.room('Bakker en kaas', 14, 0, 34, 7.6, { ...FLOOR, surface: 'checker', colors: ['#f3e2c2', '#ead2a6', 1.2], edges: { all: false } });
  f.room('Koffiehoek', 14, 25.6, 27, H, { ...FLOOR, surface: 'planks', colors: ['#d3a873'], edges: { all: false } });
  const freezer = f.room('Vriescel', 34, 0, W, 10, { surface: 'plain', colors: ['#d9f1fb'], wall: '#eaf8ff', panel: '#8fd0ee', windows: false, pace: 0.55, plan: '#bfe6f7', hello: '🥶 Brrr! De vriescel!<small>Glad! De pinguïns zijn ontsnapt: jaag ze terug in hun iglo.</small>' });
  const depot = f.room('Magazijn', W, 22.8, 53.2, 31.9, { surface: 'concrete', colors: ['#b9bcc0'], wall: '#d3d8dc', panel: YELLOW, windows: false, hello: '📦 Het magazijn!<small>Alleen voor personeel… maar jij mag even kijken.</small>' });

  f.door(0, 16.1, 'v', 3.2, { kind: 'glass' });
  f.door(37.4, 10, 'h', 2.2, { kind: 'double', color: '#8fd0ee' });
  f.door(W, 28.4, 'v', 2.6, { kind: 'double', color: '#8d97a1' });
  f.door(50.4, 31.9, 'h', 3, { kind: 'double', color: YELLOW, locked: true, sign: false });

  // Fruit and vegetables, with a machine for empty bottles near the door
  const lost = [[12.6, 10.6], [1, 21], [25, 9], [33, 24], [44.4, 21], [24.4, 24.4], [15, 30.8], [35.4, 12], [43.6, 30.6], [14.8, 16.4]].map(([x, y]) => p(x, y));
  f.add(
    department(...p(6.6, 2.4), '🥕 GROENTE EN FRUIT', '#3f9a45', 0.8), stall(...p(4.2, 5.4), 6, 'Groente', ['🥕', '🥬', '🥦', '🌽', '🍅', '🥒']), stall(...p(4.2, 9.8), 6, 'Fruit', ['🍎', '🍌', '🍇', '🍓', '🍊', '🍐']), stall(...p(11, 5.4), 4, 'Uit Gouda', ['🥔', '🧅', '🎃']),
    bottleMachine(...p(1.6, 13.4), lost), trolley(...p(4.4, 14.6), 0), trolley(...p(6.6, 14.6), 0), trolley(...p(8.8, 14.6), 0), rug(...p(1.4, 16.1), 1.6, 3, { color: '#3c3a48', edge: '#5b5470' })
  );

  // The baker and the cheese counter
  f.hang(shop, 19, 3.6, poster(3.4, '#ffe1a8', '🥐', 'BAKKER'));
  f.hang(shop, 28.4, 3.6, poster(3.4, '#ffd23f', '🧀', 'KAAS'));
  f.add(
    shelf(...p(19, 6), 7.4, 'Brood', ['🍞', '🥖', '🥐', '🥨', '🥯'], { color: '#a5713d', boards: '#ffeccb' }), oven(...p(16.6, 2.4)), pic(...p(22, 2.4), '🎂', 1),
    shelf(...p(28.4, 6), 7.4, 'Kaas', ['🧀', '🧀', '🥩', '🌭'], { color: '#e0a92e', boards: '#fff6d2' }), taste(...p(28.4, 7.8), [['🧀', 'PROEVEN', 'jonge Goudse kaas'], ['🥜', 'NOTEN', 'kaas met noten']]), taste(...p(19, 7.8), [['🥐', 'CROISSANT', 'een warme croissant'], ['🍪', 'KOEKJE', 'een koekje van de bakker']])
  );
  clerk(19, 3.8, Math.PI / 2, '#6b4226', ['Vers uit de oven!', 'Proef maar een koekje!'], { icon: '👨‍🍳' });
  clerk(28.4, 3.8, Math.PI / 2, '#e8b04a', ['Echte Goudse kaas!', 'Jong, belegen of oud?'], { icon: '🧀', long: true });

  // The aisles
  const rows = [
    ['Koek en snoep', ['🍪', '🍬', '🍫', '🍭', '🧁'], 'Ontbijt', ['🥣', '🍯', '🥞', '🥜']], ['Pasta en rijst', ['🍝', '🍚', '🥫', '🍜'], 'Wereldkeuken', ['🌮', '🍣', '🥟', '🍛']],
    ['Drinken', ['🧃', '🥤', '🍶', '🧋'], 'Chips en noten', ['🍿', '🥨', '🥔', '🥜']], ['Huishouden', ['🧻', '🧽', '🧴', '🧼'], 'Dierenvoer', ['🐶', '🐱', '🐹', '🐦']]
  ];
  rows.forEach(([a, goodsA, c, goodsC], i) => f.add(shelf(...p(19, 11.4 + i * 4), 8, a, goodsA, { color: '#8a6a4a', boards: '#f0e2c8' }), shelf(...p(29, 11.4 + i * 4), 8, c, goodsC, { color: '#8a6a4a', boards: '#f0e2c8' })));
  f.add(
    fridge(...p(39.6, 13.6), 8.4, 'Zuivel', ['🥛', '🧈', '🍦', '🥛', '🍮']), fridge(...p(39.6, 18), 8.4, 'Eieren', ['🥚', '🥚', '🍳']), fridge(...p(39.6, 22.4), 8.4, 'Diepvries', ['🍕', '🍟', '🍨', '🐟'], { slots: 0 }),
    hanging(...p(24, 13.4), '🐘', 1.6), hanging(...p(34.4, 17.4), '🎈', 1.2)
  );
  clerk(24, 19.4, 0.6, '#1d1d1d', ['Zoek je iets? Vraag het maar!', 'Ik vul de hele dag schappen.', 'Lege flessen? In de automaat bij de deur.']);
  clerk(34.4, 13.4, Math.PI, '#a3522a', ['Melk staat altijd achterin!', 'In de vriescel is het glad. Pas op!'], { long: true });

  // The freezer
  f.add(ice(freezer), penguins(freezer, p(43, 4), [[36.4, 3.4], [38.4, 7.6], [40, 3.6], [43.6, 8.4]].map(([x, y]) => p(x, y))), snow(freezer), pic(...p(35.2, 8.8), '🧊', 1.2, { r: 0.4 }), pic(...p(36, 2), '⛄', 1.4, { r: 0.4 }), pic(...p(39.4, 1.8), '🧊', 1.1, { r: 0.4 }));

  // The tills. You pay at the first one that is open
  const pay = p(4.6, 23.6);
  f.add(
    till(...pay, 1, YELLOW), till(...p(8.2, 23.6), 2, YELLOW), till(...p(11.8, 23.6), 3, YELLOW, true), counter(...p(6.4, 30), 6, 1.2, { top: '#ffffff', front: YELLOW, on: [['💐', -2, -0.2], ['📞', 0, -0.2], ['🎟️', 1.8, -0.2]] }), department(...p(6.6, 19.6), '🛒 KASSA', '#3a3a3a', 0.85), plant(...p(1.2, 30.6), 1.1)
  );
  f.greet(
    new Stander({ x: pay[0] + 1.7, y: pay[1] - 0.4, a: Math.PI, look: { shirt: YELLOW, hair: '#6b4226', longHair: true }, says: (b) => (b.busy ? b.complete ? ['Zullen we afrekenen?'] : ['Heb je alles? Leg het maar op de band!'] : ['Tot de volgende keer!']) }),
    new Stander({ x: p(9.9, 0)[0], y: p(0, 23.2)[1], a: Math.PI, look: { shirt: YELLOW, hair: '#1d1d1d' }, says: ['Piep! Piep! Piep!', 'Spaart u zegeltjes?'] })
  );
  const service = f.greet(new Stander({ ...spot([6.4, 31.2]), a: -Math.PI / 2, look: { shirt: YELLOW, hair: '#c9c2b8' }, icon: 'ℹ️', says: ['Hallo! Wil je nog een boodschappenlijstje?', 'De grijpmachine staat in de koffiehoek.'] }));
  service.spot = { r: 2.8, icon: '📝', label: 'NIEUW LIJSTJE', when: (b) => !b.busy, run: (b) => b.another() };

  // Coffee, and the claw machine
  f.add(
    department(...p(20.4, 26.8), '☕ KOFFIEHOEK', '#8a5a34', 0.75), clawMachine(...p(24.6, 29)), ...tableSet(...p(16.4, 29), 1.5, 1.4, { round: true, west: 1, e: 1, chairs: YELLOW, on: [['☕', 0, -0.1]] }), ...tableSet(...p(20.4, 30), 1.5, 1.4, { round: true, west: 1, e: 1, chairs: YELLOW, on: [['🍰', 0, -0.1]] }), lamps({ ...shop, x: p(14, 0)[0], w: 13, y: p(0, 25.6)[1], h: 6 }, 1, 'rgba(255,214,140,0.25)')
  );
  f.greet(new Sitter({ ...spot([15.1, 29]), a: 0, size: ADULT, look: someone(610), icon: '📰' }), new Sitter({ ...spot([21.7, 30]), a: Math.PI, size: ADULT, look: someone(613) }));

  // Flowers and toys on the way to the warehouse
  f.add(
    stall(...p(31.4, 29.4), 5, 'Bloemen', ['💐', '🌷', '🌻', '🌹']), shelf(...p(39.4, 29.6), 6, 'Speelgoed', ['🧸', '🚗', '🪀', '🎲', '🦖'], { color: '#e0508f', boards: '#ffe6f1', slots: false }),
    pic(...p(44.4, 26.4), '🎁', 1)
  );
  f.greet(new Stander({ ...spot([36.4, 27]), a: 0.6, size: CHILD, look: someone(620), icon: '🥺', says: ['Mama, mag ik een dinosaurus?', 'Ik heb een pinguïn gezien. Echt waar!'] }));

  // The warehouse
  f.hang(depot, 5.6, 1.8, board('OP = OP', 1.8, 'white'));
  f.add(rollers(...p(46.2, 25.6), 6.2), crates(...p(47, 30.4), '🥫'), crates(...p(52, 30.4), '🍪'), forklift(...p(49.2, 30.2), -Math.PI / 2), hanging(...p(49.4, 27.6), '📦', 0.9));

  // Outside
  f.add(parkedCar(square.x + 2, square.y + 4.4, '#3586e8'), parkedCar(square.x + 5, square.y + 4.4, '#e8443a'), bikeRack(square.x + 5.6, square.y + 20.4, 7), tree(square.x + 1.8, square.y + 23.6, 2, '#5aa352'), words(square.x + 6.4, square.y + 13.1, '🛒 ➡️', 0.8), bench(square.x + 6, square.y + 23.6, 3));
  f.hang(shop, 6.6, 1, wallClock());
  const walks = [[7.8, 7.6], [8, 11.8], [18, 8.6], [29, 9], [19, 13.6], [29, 13.6], [19, 17.6], [29, 21.6], [38, 15.8], [38, 20], [34.6, 24.6], [12.6, 18.6], [31.4, 27.4], [22, 24.8]];
  f.greet(customers(walks.map(spot), 7, 640, ['🥬', '🍞', '🥛', '🧻', null, '🍕']));

  f.treasures = [[1, 1.8], [13, 1.8], [24, 2.2], [33.2, 2], [44.6, 9.2], [35, 1.8], [44.6, 11.4], [44.6, 24.4], [13, 31.2], [28.2, 31.2], [44.6, 31.2], [52.4, 27.8], [24.2, 22.8], [1, 27.6]].map(([x, y]) => p(x, y));
  return {
    id: 'shop', emoji: '🛒', name: 'Jumbo', floors: [f],
    start: { level: 0, ...spot([2.2, 16.1]), a: 0 }, exit: { level: 0, ...spot([-6.6, 11]), w: 5.2, h: 10 },
    words: { shouts: [], welcome: '', safe: '', giveUp: '', sign: '' },
    desk: { level: 0, x: pay[0], y: pay[1], w: 1.4, h: 3.4 },
    places: Object.fromEntries(Object.entries(JUMBO_PLACES).map(([id, [place]]) => [id, place])),
    treasure: { icon: '🪙', one: 'Karmuntje', many: 'karmuntjes', draw: trolleyCoin }
  };
}
