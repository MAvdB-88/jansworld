/**
 * The inside of the Gamma on the Elburgplein. The real plan is not public. The outline is the real one from the land register
 * (BAG): a hall of 49 by 119 metres, with the entrance in the middle of the long wall along the car park. It is drawn at three
 * quarters of that size, because otherwise you would walk forever. The departments are what you find in such a shop, but where
 * they are is made up.
 *
 * Coordinates are metres of the game from the north west corner, with the building turned straight.
 */

import { text } from '../interior.js';
import { Floor } from './floor.js';
import { ADULT, CHILD, Stander, Sitter, someone } from './folk.js';
import {
  disc, slab, pic, words, rug, tableSet, sofa, plant, cupboard, counter, bench, poster, board, wallClock, sinks, tree, bush, parkedCar, computerDesk, shade, INK
} from './furniture.js';
import { block } from './walls.js';
import { trampoline, seat, dressUp } from './gadgets.js';
import { swings } from './play.js';
import { hanging, lamps } from './lesson.js';
import { shower, fountain, bubbles, parasol } from './poolThings.js';
import { shelf, department, flatCart, forklift, cartRace, till, Clerk, customers } from './shopThings.js';
import {
  paintMixer, footprints, paintFloor, strengthTester, saw, showToilets, doorBells, lampPuzzle, stack, flowerTable, pond, gnome
} from './gammaThings.js';

const W = 36.5;
const H = 89.4;
const BLUE = '#2b5fa8';
const HALL = { surface: 'concrete', colors: ['#d3d6da'], wall: '#eef2f6', panel: BLUE };
const OPEN = { n: false, s: false, e: false };
const open = (more) => ({ ...HALL, edges: OPEN, ...more });

/** For every part of the rocket (rocketParts.js): the shelf it is on, and what somebody says when you ask */
export const GAMMA_PLACES = {
  body: ['Buizen', 'Bij de bouwmaterialen, helemaal achterin'], nose: ['Afzetten en veiligheid', 'Bij de bouwmaterialen, helemaal achterin'],
  fins: ['Hout op maat', 'Bij het hout, naast de zaag'], window: ['Ramen', 'Bij de deuren en ramen, aan de overkant'],
  nozzle: ['Sanitair', 'Bij de badkamers'], tank: ['Verf', 'Bij de verf']
};

/** The workbench where you build your rocket */
const workbench = (x, y) => ({
  x, y, box: [6, 1.5], reach: 4,
  paint(ctx) {
    shade(ctx, 6, 1.5, 0.2);
    block(ctx, -3, -0.75, 6, 1.5, '#c98f52', 0.45, '#8a5a34');
    slab(ctx, -1, -0.6, 2, 0.8, 0.04, '#2f6fd0', 0.04); // the blueprint
    text(ctx, '🚀', 0, -0.2, 0.7);
    for (const [icon, u] of [['🔨', -2.3], ['🔧', -1.5], ['🪛', 1.5], ['📏', 2.3]]) text(ctx, icon, u, -0.2, 0.65);
  }
});

const barbecue = (x, y) => ({
  x, y, box: [1.6, 1], reach: 2.4,
  draw(ctx, b) {
    shade(ctx, 1.6, 1);
    slab(ctx, -0.85, -0.5, 1.7, 1.1, 0.3, '#3c3a48', 0.07);
    slab(ctx, -0.7, -0.42, 1.4, 0.62, 0.2, '#e8643a', 0.05);
    ['🌭', '🍔', '🌽'].forEach((icon, i) => text(ctx, icon, -0.45 + i * 0.45, -0.14, 0.45));
    for (let i = 0; i < 3; i++) {
      const t = (b.time * 0.5 + i / 3) % 1;
      disc(ctx, Math.sin(b.time * 2 + i) * 0.2, -0.6 - t * 1.2, 0.12 + t * 0.2, `rgba(120,120,130,${0.4 * (1 - t)})`, 0);
    }
  },
  update(dt, b) {
    if (b.act || Math.hypot(b.me.x - x, b.me.y - y) > 2) return;
    b.offer([['🌭', 'HOTDOG', 'een hotdog van de barbecue'], ['🍔', 'BURGER', 'een hamburger'], ['🌽', 'MAIS', 'gegrilde mais']].map(([icon, label, name]) => ({
      icon, label,
      run: () => {
        b.eat(icon, name);
        b.events.sound.sizzle();
      }
    })));
  }
});

const can = (ctx, i) => {
  slab(ctx, -0.42, -0.42, 0.84, 0.9, 0.08, '#d7dde2', 0.07);
  ctx.fillStyle = ['#e8443a', '#ff8a3d', '#ffd23f', '#46b84f', '#3586e8', '#b05ce8', '#ff9fc6'][i % 7];
  ctx.fillRect(-0.38, -0.14, 0.76, 0.36);
};
const tube = (ctx, i) => {
  slab(ctx, -0.45, -0.3, 0.9, 0.55, 0.26, ['#c3ccd4', '#e08a4a', '#7aa7d0'][i % 3], 0.07);
  disc(ctx, 0.22, 0, 0.17, INK, 0);
};

export function gammaPlan() {
  const f = new Floor({
    name: 'begane grond', short: '0', origin: [2.5, 3], width: W + 17, height: H + 6, ground: 'grass', groundColors: ['#8fc06a'], wallpaper: '#eef2f6',
    brick: '#5d6f8a', brickTop: '#7a8ca6', trim: '#ffffff', roof: '#9aa3ad'
  });
  const p = (x, y) => f.at(x, y);
  const spot = ([x, y]) => ({ x: p(x, y)[0], y: p(x, y)[1] });
  const clerk = (x, y, a, hair, says, more = {}) => f.greet(new Clerk({ ...spot([x, y]), a, look: { shirt: BLUE, hair, longHair: more.long }, says, icon: more.icon }));

  const park = f.room('Parkeerplaats', W, 20, W + 13.5, 68, { outdoor: true, closed: true, surface: 'plain', colors: ['#8f959c'], sign: false, plan: '#b4b8be' });
  // The departments; the broad aisle runs through the whole shop
  const garden = f.room('Tuincentrum', 0, 0, W, 19, {
    ...HALL, surface: 'paving', colors: ['#d9cdb8'], wall: '#cfe9c2', panel: '#46a04a', edges: { n: 'glass', e: 'glass', w: 'glass' }, plan: '#a9d58c',
    hello: '🌻 Het tuincentrum!<small>Kijk goed: overal staan tuinkabouters. Sommige zijn ontsnapt!</small>'
  });
  f.room('Gangpad', 15.6, 19, 20.6, H, { ...HALL, surface: 'checker', colors: ['#e4e6ea', '#d8dbe1', 1.25], edges: { n: 'glass', e: false, w: false }, sign: false });
  const bath = f.room('Badkamers', 0, 19, 15.6, 36, { surface: 'tiles', colors: ['#e2eff4', 'rgba(60,110,140,0.2)'], wall: '#bfe3f0', panel: '#ffffff', windows: false, hello: '🛁 Badkamers!<small>Kun jij alle wc\'s doorspoelen?</small>' });
  f.room('Verf', 20.6, 19, W, 36, open({ colors: ['#e9dfe9'], wall: '#ffe2ef', panel: '#ff6fae', edges: { n: 'glass', w: false, s: false }, hello: '🎨 De verfafdeling!<small>Meng twee kleuren en maak gekleurde voetstappen.</small>' }));
  f.room('Deuren en ramen', 0, 36, 15.6, 45, open({ surface: 'planks', colors: ['#dcbd92'] }));
  f.room('Werkplaats', 0, 45, 15.6, 54, open({ colors: ['#ffe9a8'], plan: '#ffd23f' }));
  f.room('Kassa\'s', 20.6, 36, W, 54, open({ colors: ['#dfe5ee'], edges: { n: false, w: false, s: false }, sign: false }));
  f.room('Gereedschap', 0, 54, 15.6, 71, open({ colors: ['#d9dde2'], hello: '🔨 Gereedschap!<small>Hoe sterk ben jij? Probeer de Kop van Jut!</small>' }));
  const light = f.room('Verlichting', 20.6, 54, W, 71, {
    surface: 'carpet', colors: ['#4a4468', 'rgba(255,255,255,0.05)'], wall: '#5c5480', panel: '#ffd23f', windows: false, dark: 0.62,
    hello: '💡 De lampenafdeling!<small>Elke knop verandert ook de lampen ernaast. Krijg jij ze allemaal aan?</small>'
  });
  f.room('Hout', 0, 71, 15.6, H, open({ colors: ['#d8cdbb'], edges: { n: false, e: false } }));
  f.room('Bouwmaterialen', 20.6, 71, W, H, open({ colors: ['#c3c4c4'], edges: { w: false }, hello: '🧱 De bouwmaterialen!<small>Er staat hier een heftruck…</small>' }));

  // Openings: wide ones, for the carts
  f.door(W, 45, 'v', 3.4, { kind: 'glass' });
  f.passage(18.1, 19, 'h', 3.8);
  f.passage(15.6, 27.5, 'v', 3.6);
  f.passage(20.6, 62.5, 'v', 3.6);
  f.passage(28, 71, 'h', 2.8);
  f.door(W, 81, 'v', 4, { kind: 'double', color: '#ff8a3d', locked: true });

  // ---------- The garden centre ----------
  f.add(
    department(...p(8, 3.2), '🌻 TUIN', '#3f9a45', 1.1),
    flowerTable(...p(5, 5.6), 6.4, ['🌷', '🌼', '🌻', '🌺', '🌹']), flowerTable(...p(5, 9.2), 6.4, ['🪻', '🌸', '🌼', '🌵']),
    shelf(...p(5, 13.4), 7, 'Potten en zaden', ['🪴', '🌱', '🥕', '🍅', '🌾', '🪣'], { color: '#7a9a5a', plateColor: '#dff2c8', slots: false }),
    shelf(...p(11.6, 9.4), 3.2, 'Kabouters', [], { color: '#7a9a5a', plateColor: '#dff2c8', slots: false, picture: (ctx, i) => gnome(ctx, { x: i }, 0) }),
    pond(...p(17.6, 7), 3.2, 2.1), fountain(...p(17.6, 6.8), null, '⛲'), trampoline(...p(25, 5.4), 1.9, '#46b84f'), swings(...p(31.6, 4.4), 2),
    ...[[11.5, 3], [11.8, 14.6], [34.6, 8.6]].map(([x, y], i) => plant(...p(x, y), 1.6, i % 2 ? 'palm' : 'leaves')),
    tree(...p(1.8, 17), 1.3), tree(...p(4.2, 17.2), 1.1, '#6fb85a'), tree(...p(6.6, 17), 1.3, '#3f8a45'), bush(...p(24, 1.4), 5, 1),
    ...tableSet(...p(29, 10.4), 1.9, 1.7, { round: true, west: 1, e: 1, chairs: '#46b84f', on: [['🍉', 0, 0]] }), parasol(...p(29, 10), '#ff8a3d'), sofa(...p(32.6, 9.8), 3, 'n', { color: '#7a9a5a' }),
    barbecue(...p(31.4, 13.6)), lamps(garden, 3, 'rgba(255,250,200,0.2)')
  );
  // A little garden house you can walk into
  f.room('Tuinhuisje', 22, 11.4, 26.6, 16.4, { surface: 'oldplanks', wall: '#c98f52', windows: false, sign: false });
  f.door(24.3, 16.4, 'h', 1.7, { color: '#46b84f' });
  f.add(pic(...p(22.9, 13.7), '🧹', 1), pic(...p(24.4, 13.4), '🪣', 0.8), rug(...p(24.3, 14.9), 2, 1.4, { color: '#e8443a' }));
  clerk(14.4, 5, 0.4, '#a3522a', ['De zonnebloemen doen het goed!', 'Die kabouters lopen steeds weg…', 'De vissen heten Moer en Bout.'], { long: true });
  f.greet(new Sitter({ ...spot([32.6, 10]), a: Math.PI / 2, size: ADULT, look: someone(66), icon: '😴' }));

  // ---------- Bathrooms ----------
  const tub = p(3, 24.6);
  f.hang(bath, 3, 3, poster(3, '#bfe8ff', '🛁', 'SPA'));
  f.hang(bath, 9.6, 3.4, board('DOUCHES -20%', 3.4, 'digi'));
  f.add(
    { x: tub[0], y: tub[1], reach: 2.4, layer: 'floor', paint(ctx) { shade(ctx, 3.4, 2.6); slab(ctx, -1.7, -1.3, 3.4, 2.6, 0.7, '#ffffff', 0.08); slab(ctx, -1.35, -0.95, 2.7, 1.9, 0.5, '#7fd3f2', 0.05); } },
    bubbles(...tub, 0.9), seat(...tub, 0, { icon: '🛁', label: 'IN BAD', say: '🛁 Hé! Met je kleren aan?!', icon2: '🫧', out: [tub[0] + 2.6, tub[1]] }),
    ...[7.4, 9.6, 11.8].map((x) => shower(...p(x, 21.8))),
    ...[8.5, 10.7].map((x) => ({ ...spot([x, 21.4]), box: [0.1, 1.6], reach: 1.4, paint: (ctx) => slab(ctx, -0.05, -0.8, 0.1, 1.6, 0.02, '#bfe6f5', 0.03) })),
    showToilets(...p(2, 28.8), 4), sinks(...p(12.4, 25), 3), rug(...p(5.8, 24.6), 1.6, 1.2, { color: '#ff9fc6' }), plant(...p(14.6, 34.8), 1.1), lamps(bath, 2),
    shelf(...p(7, 33), 9.6, 'Sanitair', ['🚿', '🚰', '🪠', '🧽', '🧴', '🪥'], { color: '#5fb8d8', boards: '#e6f6fc' })
  );
  f.greet(new Stander({ ...spot([10.4, 29.4]), a: Math.PI, look: someone(31), icon: '🤔', says: ['Zal ik de roze nemen, of de groene?', 'Hoor je dat? Iemand trekt steeds door!'] }));

  // ---------- Paint ----------
  f.add(
    department(...p(28.4, 21), '🎨 VERF', '#e0508f'), shelf(...p(29, 24), 9.6, 'Verf', [], { color: '#ff8fbe', boards: '#fff0f6', picture: can }),
    paintMixer(...p(24, 28)), paintFloor(...p(31.4, 31.6), 8, 6), hanging(...p(22.4, 24), '🌈', 1.5), pic(...p(23, 33.8), '🪜', 1.7), pic(...p(24.6, 34.4), '🪣', 0.9)
  );
  clerk(24, 26.6, Math.PI / 2, '#1d1d1d', ['Rood met geel wordt… probeer het maar!', 'Kijk uit, natte verf!', 'De proefvloer mag je helemaal kleuren.']);

  // ---------- Doors and windows, and the workbench ----------
  f.wall(1, 40, 13.8, 40); // with doors in it that lead nowhere, but they really open
  [['#e8443a', 'door'], ['#46b84f', 'door'], ['#3586e8', 'glass'], ['#ffd23f', 'double']].forEach(([color, kind], i) => f.door(2.6 + i * 3.2, 40, 'h', 1.8, { color, kind, sign: false }));
  const desk = p(7.6, 50.4);
  f.add(
    department(...p(7.6, 37.2), '🚪 DEUREN EN RAMEN'), shelf(...p(9.6, 43.6), 9, 'Ramen', ['🪟', '🪟', '🪞'], { color: '#c98f52', boards: '#fbeedd' }), doorBells(...p(2.4, 43.8)),
    department(...p(7.6, 47), '🚀 WERKBANK', '#e0862a'), workbench(...desk), cupboard(...p(1.6, 48), 2.2, { color: '#5b6470', on: [['🧰', -0.4], ['🔩', 0.5]] }), pic(...p(13.4, 52.8), '🗜️', 1),
    pic(...p(2.2, 52.8), '🛢️', 1.3, { r: 0.45 }), flatCart(...p(13.4, 49.6), 0.3)
  );
  clerk(7.6, 52.2, -Math.PI / 2, '#6b4226', (b) => (!b.busy ? ['Je raket staat buiten klaar. Lanceer hem eerst!'] : b.complete ? ['Je hebt alles! Kom, we bouwen een raket!'] : ['Met zes spullen bouwen we hier een raket!', 'Vraag het personeel waar alles ligt.']), { icon: '🚀' });

  // ---------- The way in, and the tills ----------
  f.add(
    department(...p(26.4, 36.6), 'ℹ️ SERVICE'), counter(...p(26.4, 39.4), 6, 1.3, { top: '#ffffff', front: BLUE, on: [['🖥️', -1.8, -0.2, 0.7], ['🔑', 0, -0.2], ['📞', 1.6, -0.2]] }), computerDesk(...p(30.8, 38), 1.6),
    ...[0, 1, 2].map((i) => till(...p(25 + i * 3.6, 50.4), i + 1, BLUE, i === 2)), rug(...p(35.2, 45), 1.6, 3, { color: '#3c3a48', edge: '#5b5470' }), dressUp(...p(33.8, 39), ['👷', '⛑️', '🥽', '🎧', '👒']),
    plant(...p(35.4, 48.4), 1.2, 'palm'), pic(...p(22.2, 38), '🎁', 1), flatCart(...p(22.6, 42), 0), flatCart(...p(22.6, 47), 0), words(...p(31.4, 45), '⬅️ 🚀', 0.9, INK)
  );
  clerk(26.4, 37.8, Math.PI / 2, '#e8b04a', ['Welkom bij de Gamma!', 'Pak gerust een platte kar. Voorzichtig rijden, hè?', 'De karrenrace start in het gangpad.'], { long: true });
  f.greet([0, 1].map((i) => new Stander({ ...spot([26.4 + i * 3.6, 50]), a: Math.PI, look: { shirt: BLUE, hair: ['#3b2414', '#c9c2b8'][i], longHair: !i }, says: ['Piep! Dat is dan een emmer spijkers.', 'Heb je een klantenkaart?'] })));

  // ---------- Tools ----------
  f.add(
    department(...p(7.6, 55.4), '🔨 GEREEDSCHAP'), shelf(...p(5.6, 58.8), 9, 'Gereedschap', ['🔨', '🪛', '🔧', '🪚', '📏', '🗜️'], { slots: false }), shelf(...p(5.6, 63), 9, 'Schroeven en sloten', ['🔩', '🔑', '🔒', '⛓️', '🧲', '🪝'], { slots: false }),
    shelf(...p(5.6, 67.2), 9, 'Stroom', ['🔌', '🔋', '🔦', '📻', '🎚️'], { slots: false }), strengthTester(...p(13.2, 66.8))
  );
  clerk(12.8, 58, 2, '#8d8d8d', ['Een hamer? We hebben er wel honderd.', 'De Kop van Jut: sla als de bal boven is!']);

  // ---------- Lamps ----------
  const puzzle = lampPuzzle(...p(30.4, 65.6));
  f.hang(light, 4, 1, wallClock());
  f.add(
    puzzle.things, shelf(...p(28.6, 57.8), 10, 'Lampen', ['💡', '🏮', '🔦', '🕯️', '🪔'], { color: '#7a70a8', boards: '#d9d2f2', slots: false }),
    hanging(...p(24, 61.4), '🏮', 1.2), hanging(...p(34.6, 60.8), '🪩', 1.4), hanging(...p(24, 67.6), '🏮', 1.2), pic(...p(22.2, 69.4), '🛋️', 1.6)
  );
  const warm = 'rgba(255,150,80,0.28)';
  light.lights = (b) => [
    [b.me.x, b.me.y, 3.6, null], [...p(24, 61.4), 3, warm], [...p(24, 67.6), 3, warm], [...p(28.6, 57.8), 4.6, null], [...p(34.6, 60.8), 2.6, `hsla(${(b.time * 60) % 360},90%,60%,0.35)`], ...puzzle.lit()
  ];

  // ---------- Wood ----------
  f.add(
    department(...p(7.6, 72.4), '🪵 HOUT', '#8a5a34'), saw(...p(5.4, 77)), shelf(...p(9.4, 81.6), 9.6, 'Hout op maat', ['🪵', '🪵', '📐', '🪚'], { color: '#c98f52', boards: '#f6e4c8' }), stack(...p(2.4, 83.4), 3.2, 5, 'planks'),
    stack(...p(8, 87), 5.6, 2, 'planks'), stack(...p(13, 86.8), 2.6, 2.4, 'sheets'), stack(...p(13.4, 75.6), 2.4, 2, 'sheets'), flatCart(...p(11, 78.6), 0, '🪵')
  );
  clerk(5.4, 75.2, Math.PI / 2, '#5a3218', ['Zeg maar hoe lang de plank moet zijn!', 'Vingers weg bij de zaag!', 'Houten vinnen? Die liggen hierachter.']);

  // ---------- Building materials ----------
  f.add(
    department(...p(27, 73.4), '🧱 BOUW', '#c8573f'), shelf(...p(27, 77.4), 8, 'Buizen', [], { color: '#8d97a1', picture: tube }), shelf(...p(27, 81.8), 8, 'Afzetten en veiligheid', ['🚧', '🦺', '⛑️', '🚧', '🧤']),
    stack(...p(33.6, 87), 3, 2.4, 'bricks'), stack(...p(29.6, 87), 3, 2.4, 'bags'), stack(...p(25.6, 87), 3, 2.4, 'bricks'), stack(...p(21.8, 86), 1.4, 5, 'tubes'), pic(...p(34.8, 74.6), '🏗️', 1.6), forklift(...p(33.6, 80.6), Math.PI)
  );
  f.greet(new Clerk({ ...spot([33, 84]), a: Math.PI, look: { shirt: '#ff8a3d', hair: '#1d1d1d' }, says: ['Toet toet! Heb je een heftruckdiploma?', 'Stenen, cement, zand: alles op voorraad.'] }));

  // The race goes past every corner of the shop
  const spare = flatCart(...p(16.8, 48.6), -Math.PI / 2);
  const flags = [[18.1, 24], [20, 14.6], [9, 16], [13.6, 27.5], [18.1, 56], [23, 75], [32, 77.6], [18.1, 86.6], [12, 79], [12.6, 61]];
  f.add(spare, cartRace(...p(18.1, 45.6), flags.map(([x, y]) => p(x, y)), 'gammarace', spare), footprints(), bench(...p(21.6, 52), 0.6, 2.4));
  f.greet(new Stander({ ...spot([16.4, 44]), a: 0.5, size: CHILD, look: someone(77), icon: '🏁', says: ['Stap op een kar en race langs de vlaggen!', 'Snel door de bochten, joh!'] }));
  const walks = [[14, 7], [9, 11.4], [9.6, 35], [28, 22], [21.8, 30], [12, 45.4], [22, 49], [5, 61], [5, 65.2], [5.6, 69.6], [18, 40], [18, 70], [6, 79.4], [27, 79.6], [26, 84], [23.4, 64]];
  f.greet(customers(walks.map(spot), 8, 510, ['🪴', '🔨', '🪣', '🧱', '💡', null]));

  // Bargains in the middle of the broad aisle: steer around them
  f.add([[17.4, 33.4, '🎨', 'AANBIEDING'], [18.8, 60, '🔋', '1 + 1 GRATIS'], [17.4, 74, '🧤', 'ACTIE']].map(([x, y, icon, say]) => shelf(...p(x, y), 1.7, say, [icon], { d: 1.4, color: '#e8443a', plateColor: '#ffd23f', slots: false })));

  // The car park
  for (let i = 0; i < 8; i++) if (i !== 4 && i !== 3) f.add(parkedCar(park.x + 9.6, park.y + 4 + i * 5.6, ['#e8443a', '#3586e8', '#ffd23f', '#f2f2f2', '#46b84f', '#b05ce8', '#5b6470', '#ff8a3d'][i], Math.PI / 2));
  for (let i = 0; i < 9; i++) f.add({ x: park.x + 9.6, y: park.y + 1.2 + i * 5.6, reach: 4, layer: 'floor', paint(ctx) { ctx.fillStyle = '#ffffff'; ctx.fillRect(-3, -0.08, 6, 0.16); } });
  f.add(words(park.x + 2.6, park.y + 25, '⬅️ 🚪', 0.9), ...[5, 7, 9, 11, 13, 15, 32, 34, 36, 38, 40, 42].map((v) => bush(park.x + 1.6, park.y + v, 1.8, 1.4)));

  f.treasures = [
    [1.2, 1.8], [35.4, 1.8], [25.7, 13.6], [14.6, 17.4], [35.2, 17], [14.4, 20.8], [1, 34.8], [35.4, 25.6], [0.9, 41.6], [1, 53.2], [35.4, 53], [35.4, 37.4], [1, 69.8], [35.4, 69.8], [30.4, 72.8], [0.9, 88.3], [18.1, 88.4], [35.5, 83.6]
  ].map(([x, y]) => p(x, y));
  return {
    id: 'gamma', emoji: '🔨', name: 'Gamma', floors: [f], map: [210, 230],
    start: { level: 0, ...spot([34.4, 45]), a: Math.PI }, exit: { level: 0, ...spot([W + 1.6, 40]), w: 11, h: 10 },
    words: { shouts: [], welcome: '', safe: '', giveUp: '', sign: '' },
    desk: { level: 0, x: desk[0], y: desk[1], w: 6, h: 1.5 },
    places: Object.fromEntries(Object.entries(GAMMA_PLACES).map(([id, [place]]) => [id, place])),
    treasure: { icon: '🧙', one: 'Tuinkabouter', many: 'tuinkabouters', draw: gnome }
  };
}
