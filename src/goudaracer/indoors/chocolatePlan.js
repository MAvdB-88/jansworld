/**
 * The inside of the Chocoladefabriek, the old chocolate factory of Steenland where the town library is. The shape is the real one,
 * from the land register (BAG): 28 by 66 metres with a round entrance on the square. The rooms and their sizes (Steenlandzaal,
 * Drukkerswerkplaats, Melk, Wit and Puur, the grandstand stairs, the youth library, the study cabins in shipping containers, Mirakel,
 * VRSPACE, the roof terraces) are in the library's own folders and photos. No floor plan could be found: which room is next to
 * which is made up, and so are the slide and the chocolate machine.
 *
 * Coordinates are real metres from the north west corner, with the building turned straight.
 */

import { text } from '../interior.js';
import { Floor } from './floor.js';
import { ADULT, CHILD, Stander, Wanderer, Sitter, Teacher, someone } from './folk.js';
import {
  disc, slab, pic, words, rug, table, chair, tableSet, sofa, armchair, beanbag, plant, bookcase, bookrow, cupboard, counter, bench,
  computerDesk, board, poster, painting, wallClock, drawings, wallMap, bunting, sinks, toilets, tree, bush, bikeRack, speaker, INK
} from './furniture.js';
import { addLift, slide, seat, dressUp, drawMirrored, floorPiano } from './gadgets.js';
import { circleOf, hanging, lamps } from './lesson.js';
import { robotPal } from './schoolThings.js';
import {
  chocolateMachine, floorDrawing, bookReturn, readingTable, container, storyWall, press, greenScreen, vrGlasses, printer3d, coin, grandstand
} from './chocolateThings.js';

const LOOK = {
  scale: 1.3, origin: [8, 4], width: 44, height: 75, brick: '#8f7f68', brickTop: '#a69579', cut: '#d8d4cc', wallpaper: '#f7f5f0', trim: '#b8274a',
  frame: '#c98f3f', fence: '#4f7fc4', roof: '#8d8f98'
};
const GREY = ['#d3d3da']; // the smooth floor that is everywhere in the building
const HALL = { surface: 'lino', colors: GREY, sign: false, plan: '#dcdce4' };
const at = (room, u, v, more = {}) => ({ x: room.x + u, y: room.y + v, ...more });

/** Visitors who walk from one place to another */
function visitors(f, seed, places, n, says) {
  for (let i = 0; i < n; i++) {
    const p = places[(i * 2 + 1) % places.length];
    f.greet(new Wanderer({ x: p.x, y: p.y, places, size: i % 3 === 1 ? CHILD : ADULT, look: someone(seed + i * 13), says }));
  }
}

/** White lines on the floor, as in the real building */
const lines = (x, y, w, h, seed = 1) => ({
  x, y, reach: Math.hypot(w, h) / 2, layer: 'floor',
  paint(ctx) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const u = -w / 2 + ((i + 0.5) * w) / 4;
      const r = 0.4 + ((i * seed) % 3) * 0.16;
      ctx.moveTo(u + r, 0);
      ctx.arc(u, 0, r, 0, Math.PI * 2);
      ctx.moveTo(u, -r);
      ctx.lineTo(u, -h / 2);
      ctx.lineTo(u + w / 4, -h / 2);
      ctx.moveTo(u + r, 0);
      ctx.lineTo(u + w / 4 - 0.5, 0);
    }
    ctx.stroke();
  }
});

/** What every floor has in the same place: the hall with the stairs, two lifts and the toilets */
function frame(f, level) {
  const hall = f.room(level ? 'Vide' : 'Hal', 5, 10.6, 28.2, 24, { ...HALL });
  const wc = f.room('Toiletten', 23.6, 19.4, 28.2, 24, { surface: 'tiles', colors: ['#f0d9e2'], wall: '#d64f7c', windows: false, signAt: [-2.2, 1.2] });
  f.door(23.6, 21.4, 'v', 1.8, { color: '#b8274a' });
  f.add(toilets(wc.x + 1.5, wc.y + 1.15, 2, { wide: 1.45, deep: 1.3, color: '#b8274a' }), sinks(wc.x + 2.6, wc.bottom - 0.42, 2));
  return hall;
}

// ---------- Downstairs ----------

function groundFloor() {
  const f = new Floor({ ...LOOK, name: 'begane grond', short: '0', ground: 'grass' });
  const square = f.room('Plein', -8, -2, 5, 54.2, { outdoor: true, closed: true, surface: 'paving', colors: ['#c9b9a6'], sign: false, plan: '#d5c9b9' });
  f.room('Plein', 5, -2, 6, 0.8, { outdoor: true, closed: true, surface: 'paving', colors: ['#c9b9a6'], sign: false, plan: '#d5c9b9' });
  const hall = frame(f, 0);
  const entry = f.room('Entree', 1.2, 11.6, 5, 17, { surface: 'rubber', colors: ['#5a5560', '#645f6b'], sign: false, windows: true, edges: { w: 'glass', n: 'glass', s: 'glass', e: 'glass' }, plan: '#c5bccb' });
  f.door(1.2, 14.2, 'v', 3, { kind: 'glass', swing: -1 });
  f.door(5, 14.2, 'v', 3.2, { kind: 'slide' });
  const cafe = f.room('Kruim', 5, 0.8, 28.2, 10.6, { surface: 'planks', colors: ['#d8b07a'], wall: '#f3efe6', panel: '#2f7f63', hello: '🥐 Restaurant Kruim!<small>Zin in warme chocolademelk?</small>' });
  f.door(10, 10.6, 'h', 3.2, { kind: 'open' });
  const youth = f.room('Jeugdbibliotheek', 5, 24, 28.2, 40, { surface: 'lino', colors: ['#e3dde6'], wall: '#f27aa8', hello: '📚 De jeugdbibliotheek!<small>Kies een leestafel en lees een boek. Of kom van boven met de glijbaan!</small>' });
  f.door(9, 24, 'h', 3.6, { kind: 'open' });
  const work = f.room('Jeugdwerkplaats', 5, 40, 14, 49.3, { surface: 'concrete', colors: ['#d9d4c6'], wall: '#ffe08a', hello: '✂️ De jeugdwerkplaats!<small>Maak iets moois, of verkleed je.</small>' });
  const lane = f.room('Gang', 14, 40, 19.4, 54.2, { ...HALL });
  const stage = f.room('Steenlandzaal', 19.4, 40, 28.2, 49.3, {
    surface: 'lino', colors: ['#dad6cc'], wall: '#2a2833', lesson: 'een lezing', shouts: ['Ssst! De lezing is bezig!', 'Hé! Wij luisteren!', 'Zachtjes, alsjeblieft!']
  });
  const cacao = f.room('Cacao', 19.4, 49.3, 28.2, 54.2, { surface: 'carpet', colors: ['#6b3f26', 'rgba(255,220,170,0.22)'], wall: '#8a5330', hello: '☕ Zaal Cacao.' });
  const stock = f.room('Laden en lossen', 5, 49.3, 14, 54.2, { surface: 'concrete', colors: ['#bdb9b0'], wall: '#e6e2d8', hello: '📦 Laden en lossen: hier komen de boeken binnen.' });
  const making = f.room('Chocolademakerij', 0, 54.2, 28.2, 64.3, { surface: 'checker', colors: ['#f7efe0', '#e8cfae', 1], wall: '#fff3dc', panel: '#8a5330', hello: '🍫 De Chocolademakerij!<small>Kies bij het begin van de machine wat voor reep jij wilt.</small>' });
  f.passage(16.7, 40, 'h', 4);
  f.passage(16.7, 54.2, 'h', 4);
  f.door(14, 43.6, 'v', 1.9, { color: '#c98f3f' });
  f.door(19.4, 46.6, 'v', 1.9, { color: '#c98f3f' });
  f.door(19.4, 51.4, 'v', 1.8, { color: '#c98f3f' });
  f.door(14, 53, 'v', 1.8, { color: '#c98f3f' });

  // The square with the terrace of the café, bicycles and big trees
  f.add(
    ...[[-4, 3], [-4.6, 22], [-3.6, 33], [-5, 45]].map(([x, y]) => tree(...f.at(x, y), 2.6, '#5aa352')), bikeRack(...f.at(1, 20.4), 7), bikeRack(...f.at(1, 25), 7),
    ...[1, 5, 9].flatMap((y, i) => tableSet(...f.at(1.6, y), 1.3, 1.3, { round: true, west: 1, e: 1, chairs: ['#d64f7c', '#2f7f63'], on: [[['☕', '🍰', '🧃'][i], 0, -0.05]] })),
    words(...f.at(-1.4, 14.2), '⬅️ 🚪', 0.8), ...[27.6, 30, 32.4, 36, 38.4, 40.8, 47, 50].map((y) => plant(...f.at(4, y), 1.3, 'flower'))
  );
  f.greet(new Sitter({ x: f.at(1.6, 1)[0] - 1.2, y: f.at(0, 1)[1], a: 0, size: ADULT, look: someone(5) }), new Sitter({ x: f.at(1.6, 9)[0] + 1.2, y: f.at(0, 9)[1], a: Math.PI, size: ADULT, look: someone(8) }));

  // The hall
  const [sx, sy] = f.at(11, 14.2);
  const [ex, ey] = f.at(20, 19.2);
  f.add(
    grandstand((sx + ex) / 2, (sy + ey) / 2 - 1.55, ex - sx, ey - sy - 3.1), rug(entry.x + 2.6, entry.y + entry.h / 2 - 0.1, 3.4, 2.8, { color: '#3c3a48', edge: '#5b5470' }),
    words(hall.x + 3.4, hall.y + 7.4, 'CHOCOLADE', 0.8, 'rgba(90,50,30,0.6)', -Math.PI / 2), words(hall.x + 4.3, hall.y + 7.4, 'FABRIEK', 0.8, 'rgba(90,50,30,0.6)', -Math.PI / 2),
    // The service desk
    counter(hall.x + 14, hall.y + 15.2, 5, 1.2, { top: '#f3efe6', front: '#d64f7c', on: [['🖥️', -1.4, -0.2, 0.7], ['🌷', 0.2, -0.2], ['📚', 1.4, -0.15]] }),
    bookReturn(hall.x + 5.2, hall.y + 15.4, 6), plant(hall.x + 0.9, hall.y + 2.2, 1.3, 'palm'), plant(hall.x + 9.2, hall.bottom - 1, 1.1, 'flower'), lamps(hall, 3),
    sofa(hall.right - 5, hall.y + 2, 2.6, 'n', { color: '#d64f7c' })
  );
  const story = storyWall(6.4);
  f.hang(hall, 15.4, 6.4, story.paint, story);
  f.greet(
    new Stander({ x: hall.x + 14, y: hall.y + 14.1, a: Math.PI / 2, look: { shirt: '#d64f7c', hair: '#a3522a', longHair: true }, icon: '👋', says: ['Welkom in de Chocoladefabriek!', 'Hier maakten ze vroeger chocolade.', 'Toneelclub Mirakel is helemaal boven.', 'Zoek de chocolademunten! Er zijn er twaalf.'] }),
    ...[[0.24, 0.35], [0.5, 0.65], [0.78, 0.3], [0.63, 0.2]].map(([u, v], i) => new Sitter({ x: sx + (ex - sx) * u, y: sy + (ey - sy - 3.1) * v, a: Math.PI, size: i % 2 ? CHILD : ADULT, look: someone(20 + i), icon: ['📖', null, '🎧', '💬'][i] }))
  );

  // Restaurant Kruim, with its green tiles
  f.hang(cafe, 15.6, 5, board('KRUIM  ☕ 🥐', 5));
  f.add(
    {
      ...counter(cafe.x + 15.6, cafe.y + 2.6, 9, 1.2, { top: '#f3efe6', front: '#2f7f63', stripes: '#3f9a7a', on: [['☕', -3.6, -0.2], ['🥐', -2.2, -0.2], ['🍰', -0.9, -0.2], ['🧁', 0.4, -0.2], ['🥪', 1.7, -0.2], ['🍪', 2.9, -0.2]] }),
      update(dt, b) {
        if (b.act || Math.abs(b.me.x - this.x) > 5 || Math.abs(b.me.y - this.y - 1.3) > 1.4) return;
        b.offer([['☕', 'CHOCOMEL', 'warme chocolademelk'], ['🥐', 'CROISSANT', 'een croissantje'], ['🍰', 'TAART', 'chocoladetaart'], ['🧇', 'WAFEL', 'een Goudse stroopwafel']]
          .map(([icon, label, name]) => ({ icon, label, run: () => b.eat(icon, name) })));
      }
    },
    ...[[3, 3.4], [3, 7.4], [8.4, 7.8], [13.6, 9], [19, 8.4], [24.4, 8.8], [26, 4.2]].flatMap(([u, v], i) => tableSet(cafe.x + u, cafe.y + v, 1.5, 1.5, { round: i % 2 === 0, west: 1, e: 1, chairs: ['#2f7f63', '#d64f7c'], on: [[['🍵', '🥧', '🧃', '🍲'][i % 4], 0, -0.1]] })),
    plant(cafe.right - 0.9, cafe.bottom - 1, 1.3, 'palm'), plant(cafe.x + 0.9, cafe.y + 2.1, 1.1), lamps(cafe, 4, 'rgba(255,214,140,0.2)')
  );
  f.greet(
    new Stander({ x: cafe.x + 13.4, y: cafe.y + 1.6, a: Math.PI / 2, look: { shirt: '#ffffff', hair: '#1d1d1d' }, icon: '👨‍🍳', says: ['Welkom bij Kruim!', 'Onze chocolademelk is de lekkerste van Gouda.', 'Kijk, de taart is net klaar!'] }),
    ...[[1.8, 3.4, 0], [4.2, 7.4, Math.PI], [7.2, 7.8, 0], [12.4, 9, 0], [14.8, 9, Math.PI], [20.2, 8.4, Math.PI], [23.2, 8.8, 0], [27.2, 4.2, Math.PI]].map(([u, v, a], i) => new Sitter({ x: cafe.x + u, y: cafe.y + v, a, size: i % 3 ? ADULT : CHILD, look: someone(40 + i), icon: i % 4 === 1 ? '😋' : null }))
  );

  // The youth library: a long green wave to sit on, three reading tables, and the landing place of the slide
  f.hang(youth, 21, 4, drawings(5, 3));
  f.add(
    {
      x: youth.x + 13, y: youth.y + 11, reach: 9, layer: 'stuff', boxes: Array.from({ length: 12 }, (_, i) => [-7 + i * 1.2, Math.sin(i * 0.75) * 1.1 - 0.45, 1.2, 0.9]),
      paint(ctx) {
        for (const [w, c, d] of [[1.35, 'rgba(30,15,30,0.22)', 0.2], [1.25, INK, 0], [1.1, '#3f9a4a', 0], [0.6, '#6cc46a', -0.12]]) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let i = 0; i <= 44; i++) ctx.lineTo(-6.4 + i * 0.3, Math.sin(i * 0.1875) * 1.1 + d);
          ctx.stroke();
        }
      }
    },
    readingTable(youth.x + 4, youth.y + 5.4, 'kinderboeken', 'Kinderboeken', '📚', '#ff8a3d'), words(youth.x + 4, youth.y + 3.6, 'Kinderboeken', 0.55, INK),
    readingTable(youth.x + 12.6, youth.y + 5.4, 'sprookjes', 'Sprookjes', '🏰', '#b05ce8'), words(youth.x + 12.6, youth.y + 3.6, 'Sprookjes', 0.55, INK),
    readingTable(youth.x + 4, youth.y + 16.4, 'dierenboeken', 'Dierenboeken', '🐘', '#46b84f'), words(youth.x + 4, youth.y + 14.6, 'Dierenboeken', 0.55, INK),
    ...[[8.2, 1], [16.8, 2], [23.4, 3]].map(([u, s]) => bookrow(youth.x + u, youth.y + 5.2, 4.4, { seed: s, wood: '#f3efe6' })),
    ...[[8.6, 4], [13.8, 5], [18.6, 6]].map(([u, s]) => bookcase(youth.x + u, youth.bottom - 0.8, 3.4, { seed: s, wood: '#f3efe6' })),
    rug(youth.right - 5, youth.y + 14.6, 6.4, 5.4, { round: true, color: '#7d5bd0', edge: '#ffe9b0', pattern: 'dots', second: 'rgba(255,255,255,0.35)' }),
    ...[[1.2, 5.6, '#ff8a3d'], [2.2, 8.4, '#ffd23f'], [1.2, 16.6, '#46b84f'], [6.6, 17.6, '#6cc46a'], [11, 8, '#b05ce8'], [14.8, 7.8, '#ff6fae']].map(([u, v, c]) => beanbag(youth.x + u, youth.y + v, c)),
    pic(youth.right - 1.4, youth.y + 3.4, '🐳', 1.8, { r: 0.6 }), pic(youth.right - 1.2, youth.bottom - 1.2, '🧸', 1.4), hanging(youth.x + 12.6, youth.y + 6.6, '🏰', 1.2), hanging(youth.x + 4, youth.y + 17.8, '🦒', 1.2), hanging(youth.x + 4.6, youth.y + 7, '🎈', 0.9),
    lamps(youth, 3)
  );
  f.greet(
    ...[[7.6, 10, 1.57], [10.6, 12.2, -1.57], [14.4, 9.8, 1.57], [17.6, 12.6, -1.57]].map(([u, v, a], i) => new Sitter({ x: youth.x + u, y: youth.y + v, a, look: someone(60 + i), icon: i % 2 ? '📖' : null })),
    new Stander({ x: youth.x + 20.4, y: youth.y + 4, a: Math.PI / 2, look: { shirt: '#3f9a4a', hair: '#d9d0c0', longHair: true }, icon: '📖', says: ['Welk boek ga jij lezen?', 'Bij de paarse tafel liggen de sprookjes.', 'De glijbaan begint boven, in de bieb!'] })
  );
  visitors(f, 80, [at(youth, 6.4, 9), at(youth, 20.6, 8), at(youth, 11, 14.6), at(youth, 21, 18), at(youth, 2, 11), at(hall, 7, 13), at(hall, 5, 3), at(lane, 3.5, 9), at(lane, 3.5, 16)], 5, ['Ik zoek een boek over draken.', 'Ssst, ik lees!', 'Dit was vroeger een fabriek!', 'Heb jij al een munt gevonden?']);

  // The youth workshop
  f.hang(work, 3.4, 3.4, drawings(4, 9));
  f.add(
    ...tableSet(work.x + 4.4, work.y + 5, 3.6, 1.8, { n: 3, s: 3, chairs: ['#e8443a', '#3586e8', '#46b84f'], color: '#f3efe6', on: [['✂️', -1.2, 0], ['🎨', -0.3, -0.2, 0.7], ['🧶', 0.6, 0.1], ['🖍️', 1.3, -0.1]] }),
    dressUp(work.x + 2, work.bottom - 2, ['🎩', '👑', '🧙', '🐸', '👒', '🥸']), cupboard(work.right - 2, work.bottom - 0.8, 3, { on: [['🧵', -0.9], ['🧸', 0], ['🎀', 0.9]] }), hanging(work.x + 8.8, work.y + 4, '🪁', 1), lamps(work, 1)
  );
  f.greet(...[0, 1].map((i) => new Sitter({ x: work.x + 3.4 + i * 1.5, y: work.y + 3.5, a: Math.PI / 2, look: someone(130 + i) })), new Stander({ x: work.x + 8.4, y: work.y + 6, a: Math.PI, look: { shirt: '#ff8a3d', hair: '#3b2414', longHair: true }, says: ['Knutsel je mee?', 'In de kist zitten gekke hoeden!'] }));

  // A talk in the Steenlandzaal
  f.hang(stage, 5.4, 5, board(['1899  STEENLAND', 'Bakkers en chocola'], 5, 'digi'));
  stage.staff = 'De spreker';
  f.greet(new Teacher(stage, { x: stage.x + 5.4, y: stage.y + 2.6, stroll: 1.6, look: { shirt: '#34495e', hair: '#d9d0c0' } }));
  for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) {
    const [x, y] = [stage.x + 2.4 + i * 1.3 + (i > 2 ? 0.7 : 0), stage.y + 5.6 + j * 1.9];
    f.add(chair(x, y, -Math.PI / 2, { color: '#e8442a' }));
    if ((i * 5 + j * 3) % 7 > 1) f.greet(new Sitter({ x, y, a: -Math.PI / 2, size: ADULT, look: someone(150 + i * 3 + j * 17), teacher: stage.teacher }));
  }
  f.add(speaker(stage.right - 0.9, stage.y + 2), speaker(stage.x + 0.9, stage.y + 2));

  f.add(
    ...tableSet(cacao.x + 5.6, cacao.y + 3.4, 5, 1.7, { n: 4, s: 4, chairs: '#2a2a33', color: '#f3efe6', on: [['☕', -1.8, 0], ['🍫', -0.6, -0.1], ['🍪', 0.6, 0], ['💧', 1.8, 0]] }), plant(cacao.right - 0.9, cacao.y + 2.1, 1.1, 'palm'),
    pic(stock.x + 1.2, stock.y + 2.6, '📦', 1.3, { r: 0.5 }), pic(stock.x + 2.6, stock.y + 2.4, '📦', 1.1, { r: 0.4 }), pic(stock.x + 1.4, stock.bottom - 1, '📦', 1.2, { r: 0.45 }), pic(stock.x + 6, stock.y + 2.3, '🛒', 1.4, { r: 0.5 }), bookcase(stock.x + 7, stock.bottom - 0.75, 3.6, { seed: 21 })
  );
  f.greet(new Stander({ x: stock.x + 4.4, y: stock.y + 3.6, a: 2.6, look: { shirt: '#4b6ea8', hair: '#6b4226' }, icon: '📦', says: ['Deze boeken gaan naar boven.', 'Pas op je tenen!', 'Honderd dozen vandaag…'] }));

  // Making chocolate
  f.hang(making, 5, 5.6, painting(5.6, (ctx) => {
    ctx.fillStyle = '#f3e6c4';
    ctx.fillRect(-2.8, -1, 5.6, 2);
    ['🏠', '🥖', '🍫', '👨‍🍳', '🍞'].forEach((t, i) => text(ctx, t, -2.1 + i * 1.05, 0.02, 0.55));
  }, '#5a3318'));
  f.hang(making, 32, 3, poster(2.6, '#ffe08a', '🍫', 'STEENLAND 1899'));
  f.add(
    chocolateMachine(making.x + 18, making.y + 5, 20), floorDrawing(making.x + 18, making.y + 9.6, 20, 4.4),
    ...[[2.2, 3.4, '🌰'], [3.8, 3, '🌰'], [2.4, 5.2, '🥛'], [2.2, 10.8, '🍬']].map(([u, v, icon]) => ({ x: making.x + u, y: making.y + v, r: 0.7, reach: 1.2, paint(ctx) { disc(ctx, 0.1, 0.16, 0.78, 'rgba(30,15,30,0.22)', 0); disc(ctx, 0, 0, 0.75, '#b98650', 0.07); disc(ctx, 0, 0, 0.56, '#5a3318', 0.03); text(ctx, icon, 0, 0, 0.6); } })),
    cupboard(making.right - 2, making.bottom - 0.8, 3, { color: '#8a5330', on: [['🍫', -0.9], ['🐰', 0], ['🥚', 0.9]] }), pic(making.right - 1.6, making.y + 3, '🎁', 1.5, { r: 0.5 }), lamps(making, 4, 'rgba(255,214,140,0.18)')
  );
  f.greet(
    new Stander({ x: making.x + 9.4, y: making.y + 3, a: 1.2, look: { shirt: '#ffffff', hair: '#8d8d8d' }, icon: '👨‍🍳', says: ['Ik ben de chocolademaker!', 'Kies eerst melk, puur of wit.', 'De bonen worden eerst gebrand.', 'Loop maar mee langs de machine!'] }),
    new Stander({ x: making.x + 29.6, y: making.y + 7.2, a: -2, size: CHILD, look: someone(171), icon: '😋', says: ['Mag ik een stukje?', 'De tekening op de vloer beweegt!'] })
  );
  f.add(lines(lane.cx, lane.y + 13, 5.6, 3, 2), plant(lane.x + 0.8, lane.y + 2, 1, 'flower'));

  f.treasures = [[cafe.right - 1, cafe.y + 2.2], [youth.right - 5, youth.y + 14.6], [stock.x + 3.2, stock.bottom - 0.8], [making.x + 1, making.bottom - 1], [hall.x + 21.8, hall.y + 13.8]];
  return { f, square, entry, hall, youth };
}

// ---------- The first floor ----------

function firstFloor(slideTo) {
  const f = new Floor({ ...LOOK, name: 'eerste verdieping', short: '1', ground: 'below' });
  const hall = frame(f, 1);
  const print = f.room('Drukkerswerkplaats', 5, 0.8, 16, 10.6, { surface: 'concrete', colors: ['#d3d6d3'], wall: '#eef0ea', hello: '🖨️ De Drukkerswerkplaats!<small>Kies een poster en laat de pers draaien. Krijg jij de waslijn vol?</small>' });
  const archive = f.room('Streekarchief', 16, 0.8, 28.2, 10.6, { surface: 'parquet', colors: ['#b9824a'], wall: '#efe0c2', hello: '📜 Het Streekarchief: hier ligt heel oud papier.' });
  const books = f.room('Bibliotheek', 5, 24, 28.2, 40, { surface: 'lino', colors: ['#d9dbe3'], wall: '#f7f5f0', hello: '📚 De bibliotheek!<small>Zie je de glijbaan? Zo ben je snel beneden.</small>' });
  const puur = f.room('Puur', 5, 40, 14, 45, { surface: 'lino', colors: GREY, wall: '#5a3524', lesson: 'een vergadering', shouts: ['Hé! Wij vergaderen hier!', 'Dit is zaal Puur, geen speeltuin!'] });
  const media = f.room('Mediawerkplaats', 5, 45, 14, 54.2, { surface: 'lino', colors: ['#c6c9d6'], wall: '#3a3f58', hello: '🎬 De Mediawerkplaats!<small>Ga voor het groene scherm staan en kijk op de tv.</small>' });
  const lane = f.room('Gang', 14, 40, 19.2, 54.2, { ...HALL, edges: { e: 'glass' } });
  const melk = f.room('Melk', 19.2, 40, 23.6, 47, { surface: 'lino', colors: GREY, wall: '#c98a5a', edges: { e: 'glass', w: 'glass' }, hello: '🥛 Zaal Melk. De wand naar zaal Wit kan open!' });
  const wit = f.room('Wit', 23.6, 40, 28.2, 47, { surface: 'lino', colors: GREY, wall: '#fffaf0', edges: { w: 'glass' } });
  const lounge = f.room('Luchtfoto', 19.2, 47, 28.2, 54.2, { surface: 'carpet', colors: ['#5f8f72'], wall: '#eaf3ea', edges: { w: 'glass' }, hello: '🛩️ Gouda van boven!<small>Loop maar over de stad.</small>' });
  const study = f.room('Studiezaal', 0, 54.2, 28.2, 64.3, {
    surface: 'carpet', colors: ['#8a9bb5'], wall: '#dfe6f0', lesson: 'de studiezaal', chase: 4.4, shouts: ['Ssst! STILTE!', 'Hier studeren mensen!', 'Niet rennen in de bieb!']
  });
  f.door(10, 10.6, 'h', 2, { color: '#c98f3f' });
  f.door(21, 10.6, 'h', 2, { color: '#c98f3f' });
  f.door(9, 24, 'h', 3.6, { kind: 'open' });
  f.passage(16.6, 40, 'h', 4);
  f.door(14, 43.4, 'v', 1.8, { color: '#5a3524' });
  f.door(14, 50, 'v', 1.8, { color: '#c98f3f' });
  f.door(19.2, 45, 'v', 1.9, { kind: 'slide' });
  f.door(23.6, 45, 'v', 2.4, { kind: 'slide' });
  f.door(19.2, 51.6, 'v', 1.9, { kind: 'slide' });
  f.door(16.6, 54.2, 'h', 2.6, { kind: 'double', color: '#3f5fa8' });

  const [sx, sy] = f.at(11, 14.2);
  const [ex, ey] = f.at(20, 19.2);
  f.add(
    grandstand((sx + ex) / 2, (sy + ey) / 2 - 1.55, ex - sx, ey - sy - 3.1, true), words((sx + ex) / 2, sy + 1.6, 'pas op, diep!', 0.5, 'rgba(255,255,255,0.75)'), plant(hall.x + 0.9, hall.y + 2.2, 1.2, 'palm'), plant(hall.x + 19.4, hall.bottom - 1, 1.1),
    sofa(hall.x + 1.8, hall.bottom - 1, 2.6, 's', { color: '#3f7f86' }), hanging(hall.x + 5, hall.y + 4, '🍫', 1.2), lamps(hall, 3)
  );
  f.hang(hall, 25, 2.4, wallMap(2.4));

  // Printing, as it was done with lead letters
  f.hang(print, 10.6, 3, poster(2.6, '#ffffff', '🖨️', 'A B C D E F'));
  f.add(
    press(print.x + 5.2, print.y + 5.4, [print.x + 10, print.y + 5, 6]), ...tableSet(print.x + 10, print.y + 9, 3.6, 1.7, { n: 2, s: 2, chairs: '#2a2a33', color: '#e2b878', on: [['🔤', -1, 0], ['🖋️', 0, 0], ['📜', 1, 0]] }),
    ...[0, 1].map((i) => ({
      x: print.x + 1, y: print.y + 4 + i * 3.6, box: [1.1, 3], reach: 2,
      paint(ctx) {
        slab(ctx, -0.55, -1.5, 1.1, 3, 0.05, '#7a4a2a', 0.07);
        for (let j = 0; j < 7; j++) slab(ctx, -0.42, -1.38 + j * 0.4, 0.84, 0.3, 0.03, j % 2 ? '#c98f52' : '#b9763a', 0.03), disc(ctx, 0.28, -1.23 + j * 0.4, 0.05, '#ffd23f', 0);
      }
    })), sinks(print.right - 1.6, print.bottom - 0.6, 2), lamps(print, 1)
  );
  f.greet(new Stander({ x: print.x + 7.8, y: print.y + 3, a: 2.4, look: { shirt: '#1f8a8a', hair: '#3b2414' }, icon: '🖋️', says: ['Deze pers is meer dan honderd jaar oud.', 'Elke letter is van lood.', 'Pas op: natte inkt!'] }));

  // The archive with old maps
  f.hang(archive, 11.6, 5, wallMap(5));
  f.add(
    ...[0, 1, 2].map((i) => bookrow(archive.x + 2 + i * 2.4, archive.y + 7, 7, { seed: 30 + i, wood: '#7a4a2a' })), readingTable(archive.x + 11.4, archive.y + 6.6, 'kinderboeken', 'Oude boeken', '📜', '#e3cfae'),
    armchair(archive.right - 1.4, archive.y + 8.6, 'e', '#7a3a2a'), pic(archive.x + 9.2, archive.bottom - 1.2, '🌍', 1.5, { r: 0.5 }), rug(archive.x + 11.4, archive.y + 6.8, 5, 4, { color: '#8e3b2f', edge: '#e3b96a', pattern: 'rings', second: '#c9774a' })
  );
  f.greet(new Stander({ x: archive.x + 9, y: archive.y + 3.4, a: 1.2, look: { shirt: '#7a4a2a', hair: '#d9d0c0' }, icon: '🔍', says: ['Dit papier is heel erg oud.', 'Niet met plakkerige chocoladevingers, hoor!', 'Gouda had vroeger een stadsmuur.'] }));

  // The library: cases, wing chairs, study cabins in containers, and the slide down
  const [tx, ty] = slideTo;
  f.add(
    ...[[7, 1], [10, 2], [13, 3], [16, 4]].map(([u, s]) => bookrow(books.x + u, books.y + 6, 6, { seed: 50 + s, wood: '#f3efe6' })),
    ...[['#e8743a', 0], ['#2f7f9a', 1], ['#d64f7c', 2], ['#5aa352', 3]].map(([c, i]) => container(books.x + 2.6 + i * 4.3, books.bottom - 2.6, 3.4, 4, c)),
    ...[0, 1, 2, 3].map((i) => table(books.x + 2.6 + i * 4.3, books.bottom - 2.9, 2, 0.9, { on: [['💻', 0, -0.1, 0.6]] })),
    ...[[1.4, 4, 'w', '#b8274a'], [1.4, 6.6, 'w', '#3f5fa8'], [4.4, 5.2, 'e', '#ffb52e']].map(([u, v, back, c]) => armchair(books.x + u, books.y + v, back, c)), rug(books.x + 2.9, books.y + 5.2, 3.8, 4.6, { color: '#c9b2dd', edge: '#7d5bd0', pattern: 'stripes', second: 'rgba(255,255,255,0.2)' }),
    seat(books.x + 1.5, books.y + 9, 0, { icon: '😴', label: 'LUIEREN', icon2: '💤', say: '😴 Lekker lui met een boek…', out: [books.x + 3, books.y + 9.4] }), armchair(books.x + 1.4, books.y + 9, 'w', '#46b84f'),
    slide([[books.right - 9, books.y + 3.2], [books.right - 5.6, books.y + 3], [books.right - 2.6, books.y + 5.6], [books.right - 4.4, books.y + 9.4], [tx, ty]], {
      time: 2.6, wide: 1.6, color: '#d64f7c', inside: '#ffb0cb', start: 0.8,
      done(b) {
        b.events.tally?.count('slides');
        b.go(0, tx, ty);
        b.burst(tx, ty, { n: 14, icon: '🎉', speed: 3 });
      }
    }), words(books.right - 9, books.y + 4.9, 'GLIJBAAN', 0.5, INK), lamps(books, 3)
  );
  f.greet(
    ...[0, 1, 3].map((i) => new Sitter({ x: books.x + 2.6 + i * 4.3, y: books.bottom - 1.7, a: -Math.PI / 2, size: ADULT, look: someone(200 + i), icon: i === 1 ? '🎧' : '✏️' })), new Sitter({ x: books.x + 1.5, y: books.y + 4, a: 0, size: ADULT, look: someone(210), icon: '📰' }),
    new Stander({ x: books.x + 18, y: books.y + 4.2, a: 1.6, look: { shirt: '#34495e', hair: '#a3522a', longHair: true }, icon: '📚', says: ['Zoek je een spannend boek?', 'De groene stoel zit heerlijk.', 'Durf jij van de glijbaan?'] })
  );
  visitors(f, 230, [at(books, 5.6, 11.5), at(books, 20, 11), at(books, 11.6, 11.6), at(hall, 5, 9), at(hall, 5, 14), at(hall, 20, 3), at(lane, 3.3, 5), at(lane, 3.3, 15)], 4, ['Ssst…', 'Dit boek heb ik al drie keer gelezen!', 'Weet jij waar de lift is?', 'Boven is een dakterras.']);

  // Meeting rooms named after chocolate
  f.hang(puur, 5.8, 2.6, board('PUUR 🍫', 2.6, 'white'));
  puur.staff = 'De voorzitter';
  f.greet(new Teacher(puur, { x: puur.x + 8.8, y: puur.y + 2.4, stroll: 0.5, look: { shirt: '#22202c', hair: '#8d8d8d' } }));
  f.add(...tableSet(puur.x + 5, puur.y + 4.2, 5, 1.5, { n: 4, s: 4, chairs: '#2a2a33', color: '#f3efe6', on: [['💻', -1.6, -0.1], ['📈', 0, 0], ['☕', 1.6, 0]] }));
  f.greet(...[0, 2, 3].map((i) => new Sitter({ x: puur.x + 3.1 + i * 1.25, y: puur.y + 5.4, a: -Math.PI / 2, size: ADULT, look: someone(250 + i), teacher: puur.teacher })));
  for (const [r, c] of [[melk, '#c98a5a'], [wit, '#f3e3bd']]) f.add(...tableSet(r.x + 3, r.y + 5, 2, 3.4, { west: 3, e: 3, chairs: c, color: '#ffffff', on: [['🍪', 0, -0.9], ['💧', 0, 0.4]] }), plant(r.right - 0.8, r.y + 2.1, 0.9));
  f.greet(new Sitter({ x: wit.x + 1.7, y: wit.y + 4, a: 0, size: ADULT, look: someone(262), icon: '💬' }), new Sitter({ x: wit.x + 4.3, y: wit.y + 5, a: Math.PI, size: ADULT, look: someone(263) }));

  // Making films in front of a green screen
  const green = greenScreen(4.4);
  f.hang(media, 6, 4.4, green.paint, green);
  f.add(pic(media.x + 9.8, media.y + 5.4, '🎥', 1.4, { r: 0.45 }), pic(media.x + 1.4, media.y + 3, '💡', 1.1), computerDesk(media.x + 1.6, media.y + 7, 2), computerDesk(media.x + 1.6, media.y + 9.4, 2), lamps(media, 1, 'rgba(160,200,255,0.16)'));
  f.greet(new Sitter({ x: media.x + 1.6, y: media.y + 8, a: -Math.PI / 2, look: someone(270), icon: '🎬' }), new Stander({ x: media.x + 9.4, y: media.y + 8.6, a: -2.4, look: { shirt: '#22202c', hair: '#1d1d1d' }, icon: '🎬', says: ['Stilte… en ACTIE!', 'Voor het groene scherm kun je overal zijn.', 'Kies maar: de maan of de zee?'] }));

  // Gouda from above, as big as a carpet
  f.add({
    x: lounge.cx, y: lounge.cy + 0.6, reach: 7, layer: 'floor',
    paint(ctx) {
      const [w, h] = [lounge.w - 1.6, lounge.h - 3];
      slab(ctx, -w / 2, -h / 2, w, h, 0.1, '#8fbf7a', 0.06);
      ctx.beginPath();
      ctx.rect(-w / 2, -h / 2, w, h);
      ctx.clip();
      ctx.strokeStyle = '#5fb8e0';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.36, h * 0.38, 0, 0, Math.PI * 2);
      ctx.moveTo(-w / 2, h * 0.42);
      ctx.quadraticCurveTo(0, h * 0.2, w / 2, h * 0.48);
      ctx.stroke();
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4;
        const r = Math.sqrt(i / 46);
        ctx.fillStyle = i % 3 ? '#c8693f' : '#a8503a';
        ctx.fillRect(Math.cos(a) * r * w * 0.31 - 0.2, Math.sin(a) * r * h * 0.32 - 0.15, 0.42, 0.3);
      }
      [['⛪', -0.6, 0.6, 1], ['🏛️', 0.3, -0.3, 0.9], ['🌬️', -w * 0.42, -h * 0.2, 0.8], ['🏊', w * 0.42, -h * 0.34, 0.7], ['🚉', 0.4, -h * 0.44, 0.7], ['🍫', w * 0.2, h * 0.12, 0.6], ['⛵', -w * 0.3, h * 0.38, 0.6]].forEach(([t, u, v, s]) => text(ctx, t, u, v, s));
    }
  });
  f.greet(new Stander({ x: lounge.right - 1, y: lounge.y + 2.2, a: 2.4, look: someone(280), says: ['Kijk, daar woon ik!', 'De Chocoladefabriek staat er ook op.'] }));

  // The quiet study room
  f.hang(study, 18, 5, board('STILTE  🤫', 5, 'white'));
  study.staff = 'De bibliothecaris';
  f.greet(new Teacher(study, { x: study.x + 18, y: study.y + 2.4, stroll: 3, look: { shirt: '#34495e', hair: '#d9d0c0', longHair: true } }));
  for (let i = 0; i < 5; i++) {
    const x = study.x + 4.4 + i * 7;
    f.add(...tableSet(x, study.y + 6.4, 4, 1.8, { n: 3, s: 3, chairs: '#3f5fa8', color: '#e2b878', on: [['💡', 0, -0.2], ['📚', -1.2, 0.1], ['📓', 1.2, 0]] }));
    f.greet(...[0, 1, 2].filter((k) => (k + i) % 3).map((k) => new Sitter({ x: x - 1.35 + k * 1.35, y: study.y + 7.9, a: -Math.PI / 2, size: ADULT, look: someone(300 + i * 5 + k), teacher: study.teacher })));
  }
  f.add(...[0, 1, 2, 3, 4].map((i) => bookcase(study.x + 4.4 + i * 7, study.bottom - 0.8, 4.6, { seed: 70 + i })), plant(study.x + 0.9, study.y + 2.1, 1.2, 'palm'), plant(study.right - 0.9, study.y + 2.1, 1.2, 'palm'));

  f.treasures = [[archive.x + 1, archive.bottom - 0.9], [books.right - 1, books.bottom - 1], [media.x + 1, media.bottom - 0.9], [wit.right - 0.9, wit.bottom - 0.9]];
  return f;
}

// ---------- The second floor, with the roof terraces ----------

function secondFloor() {
  const f = new Floor({ ...LOOK, name: 'tweede verdieping', short: '2', ground: 'below' });
  const hall = frame(f, 2);
  const north = f.room('Dakterras', 5, 0.8, 28.2, 10.6, { outdoor: true, surface: 'deck', colors: ['#c9a070'], edges: { all: 'rail' }, plan: '#c9b68f', signAt: [18.6, 13.3], hello: '🌤️ Het dakterras!<small>Kijk door de verrekijker.</small>' });
  const club = f.room('Mirakel', 5, 24, 18.4, 40, { surface: 'planks', colors: ['#b98650'], wall: '#8e2f5a', own: true, windows: false, lesson: 'toneelclub Mirakel' });
  const vr = f.room('VRSPACE', 18.4, 24, 28.2, 32, { surface: 'carpet', colors: ['#2a2850', 'rgba(120,160,255,0.3)'], wall: '#1f1d3d', windows: false, hello: '🥽 VRSPACE!<small>Zet de bril op en je bent ergens anders.</small>' });
  const tech = f.room('Techniekwerkplaats', 18.4, 32, 28.2, 45, { surface: 'concrete', colors: ['#c4ccd4'], wall: '#dcecf0', hello: '🔧 De Techniekwerkplaats!<small>Print iets met de 3D-printer en neem het mee.</small>' });
  const wardrobe = f.room('Kleedkamer', 5, 40, 13, 45, { surface: 'planks', colors: ['#c9925a'], wall: '#f7d3dc', hello: '👗 De kleedkamer van Mirakel. Zet iets geks op je hoofd!' });
  const lane = f.room('Gang', 13, 40, 18.4, 45, { ...HALL });
  const south = f.room('Daktuin', 5, 45, 28.2, 54.2, { outdoor: true, surface: 'grass', colors: ['#86bd5e'], edges: { all: 'rail' }, plan: '#a9cf8a', signAt: [13.8, -0.9], hello: '🐝 De daktuin!<small>Hier wonen bijen. Ze maken honing.</small>' });
  f.door(16, 10.6, 'h', 3, { kind: 'glass' });
  f.door(9, 24, 'h', 2.6, { kind: 'double', color: '#ffd23f' });
  f.door(21.6, 24, 'h', 2, { color: '#4a4a8a' });
  f.door(26.6, 32, 'h', 1.9, { color: '#5b8fb8' });
  f.door(18.4, 42.6, 'v', 1.9, { color: '#5b8fb8' });
  f.door(15.6, 40, 'h', 2, { color: '#8e2f5a' });
  f.door(13, 42.6, 'v', 1.8, { color: '#8e2f5a' });
  f.door(15.6, 45, 'h', 2.4, { kind: 'glass' });

  // Light from the big window in the roof
  f.add({
    x: hall.x + 10, y: hall.y + 8, reach: 9, layer: 'floor',
    paint(ctx) {
      ctx.fillStyle = 'rgba(255,248,205,0.4)';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) ctx.fillRect(-7.4 + i * 3.8 + j * 0.8, -4 + j * 4, 3.4, 3.6);
    }
  }, sofa(hall.x + 1.8, hall.bottom - 1, 2.6, 's', { color: '#8e2f5a' }), floorPiano(hall.x + 11.4, hall.y + 9.2, 12, 1.15, 2.6), plant(hall.x + 0.9, hall.y + 2.2, 1.2, 'palm'), hanging(hall.x + 9, hall.y + 6, '🎭', 1.6), hanging(hall.x + 13, hall.y + 8, '⭐', 0.9), lamps(hall, 2));
  f.hang(hall, 5, 4, bunting(4));
  f.hang(hall, 23, 2, poster(1.8, '#ffc2d8', '🎭', 'MIRAKEL'));

  // Your theatre club: a stage, a mirror to practise faces in, and a yellow star for you
  const [mx, my] = [club.x + 8.7, club.y + 6.6];
  f.hang(club, 8.7, 8, (ctx) => {
    slab(ctx, -4, 0.04, 8, FACE_HIGH, 0.05, '#cfe8f2', 0.08);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (const u of [-3, -0.6, 2]) ctx.beginPath(), ctx.moveTo(u, 0.95), ctx.lineTo(u + 0.5, 0.1), ctx.lineTo(u + 0.8, 0.1), ctx.lineTo(u + 0.3, 0.95), ctx.fill();
    for (let i = 0; i < 9; i++) disc(ctx, -3.8 + i * 0.95, 0.06, 0.1, '#ffe98a', 0.02);
  }, { over: (ctx, b) => { ctx.translate(-(club.x + 8.7), -(club.y + 0.15)); drawMirrored(ctx, b, club.y + 0.3, club); } });
  f.add(
    {
      x: mx, y: my - 0.4, reach: 7, layer: 'floor',
      paint(ctx) {
        ctx.fillStyle = 'rgba(30,15,30,0.25)';
        ctx.fillRect(-5.3, -2.9, 11, 6.8);
        slab(ctx, -5.5, -3.2, 11, 6.8, 0.15, '#6b2f2a', 0.09);
        slab(ctx, -5.3, -3, 10.6, 5.9, 0.1, '#a5613a', 0.05);
        ctx.fillStyle = 'rgba(60,20,10,0.25)';
        for (let v = -2.6; v < 2.8; v += 0.5) ctx.fillRect(-5.3, v, 10.6, 0.04);
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) slab(ctx, s * 5.1 - 0.25 - s * i * 0.3, -3.3, 0.5, 3.4, 0.12, i % 2 ? '#a81f35' : '#c92c46', 0.05);
        for (let i = 0; i < 11; i++) disc(ctx, -4.8 + i * 0.96, 3.25, 0.14, '#ffd23f', 0.03);
      }
    },
    { x: mx, y: my, reach: 1.6, layer: 'floor', draw: (ctx, b) => text(ctx, '⭐', 0, 0, 1.7 + Math.sin(b.time * 4) * 0.12) },
    ...[0, 1].flatMap((j) => [0, 1, 2, 3, 4, 5, 6].map((i) => chair(club.x + 3.4 + i * 1.75, club.y + 13 + j * 2.2, -Math.PI / 2, { color: j ? '#8e2f5a' : '#d64f7c' }))),
    speaker(club.x + 1, club.y + 2.2), speaker(club.right - 1, club.y + 2.2), pic(club.x + 1.2, club.y + 6, '🎺', 1), pic(club.right - 1.2, club.y + 6, '🎸', 1.2)
  );
  club.chair = { x: mx, y: my, a: -Math.PI / 2 };
  f.greet(new Teacher(club, { x: club.x + 3.2, y: club.y + 10.6, stroll: 0.6, look: { shirt: '#e0559a', hair: '#5a3218', longHair: true } }));
  f.greet(...[[0, 1], [0, 3], [0, 6], [1, 2], [1, 5]].map(([j, i], k) => new Sitter({ x: club.x + 3.4 + i * 1.75, y: club.y + 13 + j * 2.2, a: -Math.PI / 2, look: someone(400 + k * 3), icon: k === 2 ? '👏' : null })));
  f.add(dressUp(wardrobe.x + 3, wardrobe.y + 4, ['🎩', '👑', '🦁', '🏴‍☠️', '🤡', '🧙']), ...[0, 1, 2].map((i) => pic(wardrobe.x + 6 + i * 1.3, wardrobe.y + 2.3, ['👗', '🥻', '👘'][i], 1.1)), pic(wardrobe.right - 1, wardrobe.bottom - 1, '👠', 0.8));

  f.add(vrGlasses(vr.cx, vr.y + 3, vr), lamps(vr, 1, 'rgba(120,140,255,0.25)'));
  f.greet(new Stander({ x: vr.x + 1.2, y: vr.y + 2.4, a: 0.6, look: { shirt: '#5b5fd0', hair: '#1d1d1d' }, icon: '🥽', says: ['Zet de bril maar op!', 'Naar de maan of naar de dino\'s?', 'Niet tegen de muur lopen, hè!'] }));

  f.hang(tech, 4.6, 3, board('01000111', 3, 'digi'));
  f.add(
    printer3d(tech.x + 2, tech.y + 5), printer3d(tech.x + 2, tech.y + 8), ...tableSet(tech.x + 7.4, tech.y + 7, 4, 2, { n: 3, s: 3, chairs: '#5b8fb8', color: '#e9eef2', on: [['🔋', -1.4, 0], ['⚙️', -0.4, 0.1], ['🔧', 0.6, -0.1], ['💡', 1.4, 0.1]] }),
    computerDesk(tech.right - 1.6, tech.bottom - 1.2, 2), computerDesk(tech.right - 4.2, tech.bottom - 1.2, 2), cupboard(tech.x + 8, tech.y + 1.6, 3, { color: '#7fa7b8', on: [['📦', -0.9], ['🔩', 0], ['🧲', 0.9]] }), lamps(tech, 1)
  );
  f.greet(robotPal(tech.x + 4.6, tech.y + 11.6), new Sitter({ x: tech.x + 6.2, y: tech.y + 5.5, a: Math.PI / 2, look: someone(430) }), new Sitter({ x: tech.x + 8.6, y: tech.y + 8.5, a: -Math.PI / 2, look: someone(432) }),
    new Stander({ x: tech.x + 4.4, y: tech.y + 3.4, a: 1.8, look: { shirt: '#ffb52e', hair: '#a3522a' }, icon: '🔧', says: ['De printer maakt elke keer iets anders.', 'Laagje voor laagje!', 'Die robot wil graag met iemand mee.'] }));
  f.add(plant(lane.x + 0.9, lane.y + 2.2, 1));

  // On the roof
  const views = [['⛪', 'Je ziet de toren van de Sint-Janskerk!'], ['🌬️', 'Daar draait een molen!'], ['🧀', 'Op de Markt ligt kaas!'], ['🚁', 'Kijk, een drone! Zou dat jouw maatje zijn?'], ['⛵', 'Er vaart een boot op de Hollandsche IJssel.']];
  for (const [r, u, v] of [[north, 2, 2], [north, north.w - 2, 2]]) f.add({
    ...pic(r.x + u, r.y + v, '🔭', 1.6, { r: 0.5 }), seenViews: 0,
    spot: { r: 2, icon: '👀', label: 'KIJKEN', run(b, t) {
      const [icon, say] = views[t.seenViews++ % views.length];
      b.events.sound.ding();
      b.events.toast(`${icon} ${say}`, 3);
    } }
  });
  f.add(
    ...[7, 15, 23].flatMap((u) => tableSet(north.x + u, north.y + 7, 1.4, 1.4, { round: true, west: 1, e: 1, chairs: ['#ffd23f', '#d64f7c'], on: [['🧃', 0, 0]] })), ...[4, 11, 19, 27].map((u) => bush(north.x + u, north.y + 1, 3.4, 1)),
    ...[[2.4, 7.4], [8, 8.4], [20, 8], [27, 7]].map(([u, v], i) => tree(south.x + u, south.y + v, 1.7, i % 2 ? '#5aa352' : '#7fbf5a')), ...[5, 11.6, 23.6].map((u) => bush(south.x + u, south.y + 2, 3.6, 1.1)), bench(south.x + 15, south.y + 9.6, 3.4),
    {
      x: south.x + 26, y: south.y + 3.4, box: [2.6, 1.1], reach: 5, honey: 0,
      paint(ctx) {
        for (const [u, c] of [[-0.85, '#ffd23f'], [0, '#7fd0ee'], [0.85, '#ff9fc0']]) slab(ctx, u - 0.38, -0.5, 0.76, 1, 0.05, c, 0.06), ctx.fillStyle = INK, ctx.fillRect(u - 0.2, 0.28, 0.4, 0.08);
      },
      over: (ctx, b) => { for (let i = 0; i < 7; i++) text(ctx, '🐝', Math.sin(b.time * (1 + i * 0.13) + i * 2) * 2.2, Math.cos(b.time * (1.3 + i * 0.1) + i) * 1.5, 0.4); },
      spot: { r: 2.4, icon: '🍯', label: 'HONING', run: (b) => b.eat('🍯', 'honing van het dak') }
    },
    seat(south.x + 15, south.y + 9.4, -Math.PI / 2, { icon: '🌞', label: 'ZONNEN', say: '🌞 Even lekker in de zon…', icon2: '☀️', out: [south.x + 15, south.y + 8] })
  );
  visitors(f, 460, [at(hall, 6, 13), at(hall, 14, 4), at(hall, 18, 13), at(north, 11, 4), at(north, 19, 4), at(south, 13, 5), at(south, 6, 6), at(lane, 3.5, 4)], 4, ['Wat een uitzicht!', 'Ik ga zo toneelspelen.', 'Zag je de bijen?', 'De robot is lief!']);
  f.greet(circleOf(south.x + 11, south.y + 5.4, 1.3, 3, 470));
  f.treasures = [[north.right - 1.2, north.bottom - 1.2], [south.x + 1, south.bottom - 1], [wardrobe.x + 0.9, wardrobe.bottom - 0.9]];
  return f;
}

const FACE_HIGH = 0.98;

export function chocolatePlan() {
  const { f, entry, youth } = groundFloor();
  const floors = [f, firstFloor([youth.right - 5, youth.y + 14.6]), secondFloor()];
  const [x, y] = f.at(11, 14.2);
  const [right, bottom] = f.at(20, 19.2);
  const plan = {
    id: 'chocolate', emoji: '🍫', name: 'Chocoladefabriek', floors,
    start: { level: 0, x: entry.x + 1.6, y: entry.y + (14.2 - 11.6) * 1.3, a: 0 },
    exit: { level: 0, x: entry.x - 6.8, y: entry.y + (14.2 - 11.6) * 1.3 - 4, w: 6, h: 8 },
    stairs: [
      { x, y: bottom - 3, w: right - x, h: 2.8, up: 'e', low: 0, color: [226, 176, 114], rail: '#3f7fd0' },
      { x: x + 1, y: f.at(0, 21.4)[1], w: 8, h: 2.3, up: 'w', low: 1, color: [226, 176, 114], rail: '#3f7fd0' }
    ],
    words: {
      shouts: ['Ssst! STILTE!', 'Wij zijn hier bezig!', 'Niet rennen in de bieb!', 'Hé! Jij hoort hier niet!'],
      welcome: 'Hoi toneelspeler! Ga maar op de ster staan!', safe: 'O, jij hoort bij Mirakel!', giveUp: 'Pff… zachtjes doen, hè!', sign: 'jouw club'
    },
    treasure: { icon: '🪙', one: 'Chocolademunt', many: 'chocolademunten', draw: coin }
  };
  for (const v of [10.9, 14.7]) addLift(plan, { x: 24.8, y: v, w: 3.2, h: 3, side: 'w', levels: [0, 1, 2] });
  return plan;
}
