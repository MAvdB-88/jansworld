/**
 * The inside of the Sint Aloysiusschool. The shape is the real one, from the land register (BAG): the school of 1921, two
 * wings around a playground with a stair tower in the corner, and the gym of 1977 along the street. Which rooms there are on
 * every floor comes from the school's own safety plan: five classrooms downstairs, three of them for the after-school club,
 * with the staff room, the office and the archive; nine classrooms upstairs. Where exactly each room is, and everything in it,
 * is made up. (On the real top floor is a shooting club. Here you throw balls at tins.)
 *
 * Coordinates are real metres from the north west corner, with the building turned straight.
 */

import { text, plate } from '../interior.js';
import { Floor } from './floor.js';
import { block } from './walls.js';
import { ADULT, CHILD, Stander, Wanderer, Sitter, someone } from './folk.js';
import {
  disc, slab, shade, pic, words, rug, table, chair, tableSet, sofa, beanbag, plant, bookcase, bookrow, cupboard, lockers, counter, bench,
  computerDesk, board, poster, painting, wallClock, coats, drawings, wallMap, bunting, sinks, toilets, tree, bush, bikeRack, parkedCar, piano, INK
} from './furniture.js';
import { Ball, goal, match, dressUp, aquarium, hamster, floorPiano } from './gadgets.js';
import { classroom, circleOf, hanging, lamps } from './lesson.js';
import {
  court, hopscotch, swings, climbingFrame, sandpit, tableTennis, skelter, spaceHopper, lavaGame, rope, wallBars, basket, blockTower,
  trainSet, easel, tableFootball, Tagger
} from './play.js';
import { canThrow, volcano, trafficRoad, pancakes, robotPal, microphone, bellButton, cat, catOwner, marble } from './schoolThings.js';

const UNIT = 48 / 7; // metres: how wide a classroom in the south wing is

const LOOK = { scale: 1.3, origin: [5, 4], width: 62, height: 56, brick: '#a4553c', brickTop: '#b9674b', cut: '#d9c4ab', wallpaper: '#f6eed9', trim: '#ffffff', roof: '#a5563f' };
const HALLWAY = { surface: 'checker', colors: ['#f2e6cc', '#dcc79c'], wall: '#fbf3dc', panel: '#7fae8e', sign: false, plan: '#eadfc6' };

/** Everybody in the corridors, walking from one place to another */
function strollers(floor, seed, places, n) {
  for (let i = 0; i < n; i++) {
    const p = places[(i * 3 + 1) % places.length];
    floor.greet(new Wanderer({
      x: p.x, y: p.y, places, size: i % 3 ? CHILD : ADULT, look: someone(seed + i * 11, i % 3 ? { bag: ['#e8443a', '#3586e8', '#46b84f'][i % 3] } : {}),
      says: i % 3 ? ['Hoi!', 'Ik moet naar de wc!', 'Heb jij ook gym vandaag?', 'Wie zoek je?', 'Heb jij al een knikker gevonden?']
        : ['Dag jongen, moet jij niet in de les zijn?', 'Niet rennen op de gang, hè!', 'Goedemorgen!']
    }));
  }
}

const spot = (room, u, v, more = {}) => ({ x: room.x + u, y: room.y + v, ...more });

// ---------- Downstairs ----------

function groundFloor() {
  const f = new Floor({ ...LOOK, name: 'begane grond', short: '0', ground: 'grass' });

  // Outside
  const yard = f.room('Schoolplein', -3, -2, 24, 36, { outdoor: true, surface: 'paving', colors: ['#cbb59c'], edges: { all: 'fence' }, sign: false, plan: '#d9cbb6' });
  const corner = f.room('Schoolplein', 24, 21.6, 29.1, 36, { outdoor: true, surface: 'paving', colors: ['#cbb59c'], edges: {}, sign: false, plan: '#d9cbb6' });
  f.passage(24, 28.9, 'v', 14.2 * 1.3);
  const street = f.room('Straat', 47.7, -4, 51.9, 52, { outdoor: true, closed: true, surface: 'paving', colors: ['#c7bcb0'], sign: false, plan: '#c4bbb2' });

  // The gym of 1977
  const gym = f.room('Gymzaal', 26.4, 0, 43.6, 13.4, { kind: 'gym', roof: '#6f7a84', surface: 'planks', colors: ['#e2b06a'], wall: '#eaf0f4', panel: '#5b8fb8', hello: '🐒 De gymzaal!<small>De vloer is lava: haal jij alle bananen? Druk op START bij de rode mat.</small>' });
  const store = f.room('Toestelberging', 24, 1.4, 26.4, 11.8, { surface: 'concrete', colors: ['#c4beb4'], wall: '#d6d0c4', windows: false, signAt: [4.6, 2.4] });
  const boys = f.room('Kleedkamer', 25.2, 13.4, 31.3, 20.2, { surface: 'tiles', colors: ['#dbe9ee'], wall: '#cfe5ec', windows: false });
  const girls = f.room('Kleedkamer', 31.3, 13.4, 36.7, 21.3, { surface: 'tiles', colors: ['#f3e2ea'], wall: '#f6d6e2', windows: false, sign: false });
  const lobby = f.room('Hal', 36.7, 13.4, 43.6, 21.3, { ...HALLWAY, edges: { e: false } });
  const hall = f.room('Hal', 43.6, 7.2, 47.7, 21.3, { ...HALLWAY, edges: { w: false } });
  f.door(47.7, 14.3, 'v', 2.8, { kind: 'glass', swing: -1 });
  f.door(42, 13.4, 'h', 2.4, { kind: 'double', color: '#5b8fb8' });
  f.door(26.4, 6.6, 'v', 3, { kind: 'slide' });
  f.door(28.3, 13.4, 'h', 1.8, { color: '#5b8fb8' });
  f.door(34, 13.4, 'h', 1.8, { color: '#e07aa0' });
  f.door(36.7, 17.2, 'v', 1.8, { color: '#e07aa0' });

  // The school of 1921
  const east = f.room('Gang', 36.7, 21.3, 39.7, 36, { ...HALLWAY, edges: { s: false } });
  const tower = f.room('Trappenhuis', 29.1, 29.8, 36.7, 36, { ...HALLWAY, surface: 'tiles', colors: ['#e9dfca'], panel: '#6d7fc0' });
  const south = f.room('Gang', 0, 36, 43, 39.2, { ...HALLWAY });
  const office = f.room('Kantoor', 39.7, 21.3, 48, 27.9, { surface: 'carpet', colors: ['#7f9a86'], wall: '#f3e8cd' });
  const staff = f.room('Lerarenkamer', 39.7, 27.9, 48, 36, { surface: 'parquet', colors: ['#c98f52'], wall: '#fbe3c0', hello: '☕ De lerarenkamer!<small>Daar mag je eigenlijk niet komen… Pak snel een koekje!</small>' });
  const wc = f.room('Toiletten', 43, 36, 48, 39.2, { surface: 'tiles', colors: ['#cfe9e6'], wall: '#bfe3df', windows: false });
  f.passage(38.2, 21.3, 'h', 3.4);
  f.passage(38.2, 36, 'h', 3.4);
  f.passage(36.7, 33.1, 'v', 7);
  f.door(29.1, 32.55, 'v', 2, { kind: 'glass' });
  f.door(14.5, 36, 'h', 3, { kind: 'glass' });
  f.door(39.7, 25.4, 'v', 1.8, { color: '#6d4a2f' });
  f.door(39.7, 30.4, 'v', 1.8, { color: '#6d4a2f' });
  f.door(43, 37.9, 'v', 1.7, { color: '#5fb8c9' });

  const unit = (i, name, look, door = 0.8) => {
    const r = f.room(name, i * UNIT, 39.2, (i + 1) * UNIT, 47.2, { surface: 'lino', ...look });
    f.door((i + door) * UNIT, 39.2, 'h', 1.9, { color: look.door || '#c98a4b' });
    return r;
  };
  const build = unit(0, 'BSO Bouwhoek', { colors: ['#cfe6fb'], wall: '#ffe6b0', hello: '🧱 De bouwhoek van de BSO!<small>Hoe hoog wordt jouw toren?</small>' });
  const studio = unit(1, 'BSO Atelier', { colors: ['#e7ddf7'], wall: '#fff0f5', hello: '🎨 Het atelier!<small>Pak een kwast en maak een schilderij.</small>' });
  const games = unit(2, 'BSO Speelkamer', { colors: ['#d9f0cf'], wall: '#d9ecff', hello: '⚽ De speelkamer van de BSO!<small>Doe mee met tafelvoetbal.</small>' });
  const g5a = unit(3, 'Groep 5A', { colors: ['#ffe9c4'], wall: '#fdf6e3', shouts: ['Hé! Wij hebben biologie!', 'Je laat de hamster schrikken!', 'Naar je eigen klas!'] });
  const g5b = unit(4, 'Groep 5B', { colors: ['#dfe9ff'], wall: '#f3ecff', shouts: ['Hé! Wij zijn aan het lezen!', 'Jij hoort hier niet!', 'Eruit, en zachtjes!'] });
  const caretaker = unit(5, 'Conciërge', { surface: 'concrete', colors: ['#cbc3b5'], wall: '#e7dcc4', hello: '🧰 Het hok van de conciërge!<small>In de kist zitten gevonden voorwerpen: zet maar iets op je hoofd.</small>' }, 0.25);
  const archive = f.room('Archief', 6 * UNIT, 39.2, 48, 47.2, { surface: 'oldplanks', colors: ['#b58a58'], wall: '#e8dcc0', hello: '📜 Het archief: alles van de school sinds 1921.' });
  f.door(42.1, 39.2, 'h', 1.6, { color: '#6d4a2f' });

  furnishYard(f, yard, corner);
  furnishStreet(f, street);
  furnishGym(f, { gym, store, boys, girls });
  furnishHall(f, hall, lobby);
  furnishCorridor(f, { east, south, tower });

  // The office, with the microphone for the whole school
  f.add(
    rug(office.cx, office.cy + 1.4, 5, 3.2, { color: '#a8483f', edge: '#f3d9a0', pattern: 'rings', second: '#d98a5a' }),
    computerDesk(office.x + 6.2, office.y + 3.4, 2.6, { color: '#8a5a34' }), chair(office.x + 6.2, office.y + 2.6, Math.PI / 2, { color: '#2a2a33' }),
    microphone(office.x + 4, office.y + 3.4),
    cupboard(office.x + 1.6, office.y + 1.6, 2.4, { on: [['📁', -0.6], ['🏆', 0.4]] }), bookcase(office.right - 1.7, office.y + 1.6, 2.6, { seed: 5 }),
    sofa(office.x + 2, office.bottom - 1.1, 2.6, 's', { color: '#c8553d' }), plant(office.right - 0.8, office.bottom - 0.9, 1.1, 'palm')
  );
  f.hang(office, 4.6, 1.5, painting(1.5, (ctx) => {
    ctx.fillStyle = '#bfe2f2';
    ctx.fillRect(-1, -1, 2, 2);
    ctx.fillStyle = '#a4553c';
    ctx.fillRect(-0.55, -0.1, 1.1, 0.5);
    ctx.fillStyle = '#5a3a2a';
    ctx.fillRect(-0.62, -0.2, 1.24, 0.12);
    text(ctx, '1921', 0, 0.17, 0.24, '#fff6d8');
  }));
  f.greet(new Stander({
    x: office.x + 6.2, y: office.y + 2.4, a: Math.PI / 2, look: { shirt: '#34495e', hair: '#8d8d8d' }, icon: '👓',
    says: ['Dag! Ik ben de directeur.', 'Niet aan de microfoon komen, hè!', 'Loop je wel zachtjes door de gang?', 'Deze school staat hier al sinds 1921!']
  }));

  // The staff room: coffee, a sofa and the biscuit tin
  f.add(
    rug(staff.x + 3.2, staff.y + 6.4, 4.6, 3.6, { color: '#3f7f86', edge: '#ffe2a8', pattern: 'stripes', second: 'rgba(255,255,255,0.18)' }),
    sofa(staff.x + 3.2, staff.y + 4.9, 3.6, 'n', { color: '#d9774a' }), sofa(staff.x + 1, staff.y + 7.2, 2.4, 'w', { color: '#d9774a', cushions: ['#ffd23f'] }),
    table(staff.x + 3.4, staff.y + 6.8, 1.6, 0.9, { on: [['☕', -0.4, -0.1], ['📰', 0.3, -0.05]] }),
    counter(staff.x + 2.7, staff.y + 1.75, 4.6, 0.95, { top: '#eef0ee', front: '#9b6a45', on: [['☕', -1.6, -0.2], ['🍪', -0.4, -0.18, 0.6], ['🍎', 0.6, -0.18], ['🫖', 1.6, -0.2]] }),
    ...tableSet(staff.right - 2.6, staff.y + 5.2, 1.7, 3.6, { west: 3, e: 3, chairs: ['#46b84f', '#3586e8'], on: [['📚', 0, -1, 0.6], ['✏️', 0.3, 0], ['🥪', -0.2, 0.9]] }),
    lockers(staff.right - 1.9, staff.y + 1.65, 5, { colors: ['#e9d8b4', '#d9c49a'] }), plant(staff.x + 0.8, staff.bottom - 0.8, 1),
    {
      x: staff.x + 2.3, y: staff.y + 1.9, reach: 1,
      spot: {
        r: 1.6, icon: '🍪', label: 'KOEKJE', dy: 0.5,
        run: (b) => {
          b.eat('🍪', 'een koekje van de leraren');
          b.floor.people.find((p) => p.guard)?.say('Hé! Dat zijn ónze koekjes!', 2.5);
        }
      }
    }
  );
  f.hang(staff, staff.w - 5.4, 0.6, wallClock());
  f.greet(
    new Sitter({ x: staff.x + 2.4, y: staff.y + 5, a: Math.PI / 2, size: ADULT, look: { shirt: '#c0392b', hair: '#d9d0c0' }, icon: '☕' }),
    new Stander({ guard: true, x: staff.x + 5.9, y: staff.y + 2.9, a: 2, look: { shirt: '#2f8f3a', hair: '#e8b04a', longHair: true }, says: ['Pauze! Even geen kinderen…', 'Mmm, koffie.', 'Mag jij hier wel komen?'] }),
    new Sitter({ x: staff.right - 3.9, y: staff.y + 4.2, a: 0, size: ADULT, look: { shirt: '#7a4fd0', hair: '#1d1d1d' }, icon: '📝' })
  );

  // Toilets
  f.add(toilets(wc.x + 1.9, wc.y + 1.15, 3, { wide: 1.45, deep: 1.2 }), sinks(wc.x + 1.9, wc.bottom - 0.42, 2));

  // The after-school club: building, painting, playing
  f.hang(build, 3.2, 3.8, board(['BOUWHOEK 🧱'], 3.8, 'white'));
  f.add(
    rug(build.x + 2.6, build.y + 4.6, 4.2, 3.6, { color: '#3f8fd0', edge: '#ffd23f', pattern: 'dots', second: '#5aa8e6' }), blockTower(build.x + 2.6, build.y + 4.7),
    pic(build.x + 1.1, build.y + 3.5, '🟥', 0.4), pic(build.x + 4, build.y + 5.6, '🟦', 0.4), pic(build.x + 1.3, build.y + 5.9, '🟨', 0.4),
    trainSet(build.x + 5.6, build.y + 8, 4.6, 2.8), pic(build.right - 1, build.y + 3.4, '🦖', 1.1), pic(build.right - 1.7, build.y + 4.5, '🦕', 0.9),
    cupboard(build.x + 1.6, build.bottom - 0.75, 2.4, { color: '#ffb84d', on: [['🤖', -0.6, 0.6], ['🚚', 0.4]] })
  );
  f.greet(circleOf(build.x + 2.6, build.y + 4.7, 1.75, 4, 4), new Sitter({ x: build.x + 5.6, y: build.y + 6.1, a: Math.PI / 2, look: someone(91) }),
    new Stander({ x: build.x + 6.2, y: build.y + 2.6, a: 2.4, look: { shirt: '#ff8a3d', hair: '#3b2414', longHair: true }, says: ['Welkom bij de BSO!', 'Kun jij een toren van tien bouwen?', 'Geef de trein eens een zetje!'] }));

  f.hang(studio, 3, 4.4, drawings(5, 8));
  f.add(
    easel(studio.x + 1.5, studio.y + 3.6, 1), easel(studio.x + 3.6, studio.y + 3.3, 2), easel(studio.x + 5.7, studio.y + 3.6, 3),
    ...tableSet(studio.x + 4.4, studio.y + 7.4, 3.6, 1.7, { n: 3, s: 3, chairs: ['#ffd23f', '#ff6fae', '#46b84f'], color: '#f3efe6', on: [['🎨', -1.1, -0.2, 0.7], ['✂️', 0, 0.1], ['🖍️', 0.7, -0.2], ['🏺', 1.3, 0.1, 0.6]] }),
    sinks(studio.x + 1.5, studio.bottom - 0.65, 2), pic(studio.right - 0.8, studio.bottom - 0.9, '🏺', 0.9),
    ...[['#e8443a', 1.4, 5.2], ['#3586e8', 6.8, 5.4], ['#ffd23f', 7.6, 8.6], ['#46b84f', 2, 8.2]].map(([c, u, v]) => ({
      x: studio.x + u, y: studio.y + v, reach: 0.7, layer: 'floor',
      paint: (ctx) => [[0, 0, 0.3], [0.3, 0.14, 0.14], [-0.26, 0.2, 0.1], [0.1, -0.32, 0.09]].forEach(([p, q, r]) => disc(ctx, p, q, r, c, 0))
    }))
  );
  f.greet(...[0, 1, 2].map((i) => new Sitter({ x: studio.x + 3.2 + i * 1.2, y: studio.y + 6.25, a: Math.PI / 2, look: someone(120 + i) })),
    new Stander({ x: studio.x + 7.6, y: studio.y + 4.6, a: Math.PI, look: { shirt: '#b05ce8', hair: '#a3522a', longHair: true }, says: ['Wat een mooi schilderij!', 'Pak maar een kwast!', 'Op dat doek mag jij schilderen.'] }));

  f.hang(games, 3.4, 3.4, bunting(3.4));
  f.add(
    tableFootball(games.x + 3, games.y + 4), ...[-0.7, 0.7].map((d) => beanbag(games.x + 6.9, games.y + 4 + d * 1.2, d < 0 ? '#ff6fae' : '#46b84f')),
    rug(games.x + 6.4, games.y + 7.8, 3.6, 3, { color: '#ff8a3d', edge: '#fff0c9', round: true, pattern: 'rings', second: '#ffc27a' }),
    table(games.x + 6.4, games.y + 7.8, 1.5, 1.1, { round: true, on: [['🎲', -0.3, 0], ['🃏', 0.25, -0.05]] }),
    bookcase(games.x + 1.7, games.bottom - 0.75, 2.6, { seed: 12 }), {
      ...counter(games.x + 3.5, games.y + 7.4, 1.4, 1, { top: '#e8443a', front: '#ffffff', stripes: '#e8443a', on: [['🍿', 0, -0.1, 0.8]] }),
      spot: { r: 1.7, icon: '🍿', label: 'POPCORN', run: (b) => b.eat('🍿', 'popcorn') }
    }
  );
  f.greet(new Stander({ x: games.x + 3.2, y: games.y + 2.7, a: Math.PI / 2, size: CHILD, look: someone(33), icon: '⚽' }), new Stander({ x: games.x + 2, y: games.y + 5.6, a: -Math.PI / 2, size: CHILD, look: someone(38) }),
    circleOf(games.x + 6.4, games.y + 7.8, 1.35, 4, 77));

  // Two groups that are having a lesson
  classroom(f, g5a, {
    say: 'DIERENWEEK 🐾', seats: 'groups', deep: 2, seed: 3, teacher: { shirt: '#d2691e', hair: '#a3522a' }, chairs: '#46b84f', on: ['🐾', '📗'], extras: false
  });
  f.add(aquarium(g5a.x + 2, g5a.bottom - 0.8, 2.6, 1.05), hamster(g5a.x + 5, g5a.bottom - 0.8), plant(g5a.right - 0.8, g5a.bottom - 0.9, 1.1), hanging(g5a.x + 2.4, g5a.y + 6.4, '🦋', 0.8), hanging(g5a.x + 6.5, g5a.y + 5.6, '🦜', 0.9));
  classroom(f, g5b, {
    say: ['Er was eens…', 'een draak!'], seats: 'circle', n: 10, seed: 6, staff: 'De meester', teacher: { shirt: '#34495e', hair: '#1d1d1d', longHair: false }, chairs: ['#e8443a', '#ffd23f', '#3586e8']
  });
  f.add(rug(g5b.cx, g5b.y + g5b.h * 0.6, 4, 3.4, { round: true, color: '#7d5bd0', edge: '#ffe9b0', pattern: 'rings', second: '#a98be6' }), pic(g5b.cx, g5b.y + g5b.h * 0.6, '🐉', 1.6));

  // The caretaker: tools, lost property, and all the balls from the roof
  f.hang(caretaker, 5.4, 4, (ctx) => {
    slab(ctx, -2, 0.1, 4, 0.82, 0.04, '#d9b98a', 0.05);
    ['🔨', '🪚', '🔧', '🪛', '🗝️', '📏', '✂️'].forEach((t, i) => text(ctx, t, -1.65 + i * 0.55, 0.5, 0.46));
  });
  f.add(
    counter(caretaker.x + 5.6, caretaker.y + 1.8, 4.2, 1, { top: '#c98f52', front: '#7a4a2a', on: [['🔩', -1.4], ['🪣', 0.2], ['🧴', 1.2]] }),
    dressUp(caretaker.x + 2, caretaker.y + 5), words(caretaker.x + 2.4, caretaker.y + 6.4, 'Gevonden voorwerpen', 0.36, INK),
    pic(caretaker.right - 1.2, caretaker.bottom - 1.3, '⚽', 0.7), pic(caretaker.right - 1.9, caretaker.bottom - 1, '🏀', 0.75), pic(caretaker.right - 0.8, caretaker.bottom - 2, '🎾', 0.5),
    pic(caretaker.right - 2.5, caretaker.bottom - 1.6, '🏐', 0.65), pic(caretaker.x + 1.2, caretaker.bottom - 1.2, '🪜', 1.4), pic(caretaker.x + 2.7, caretaker.bottom - 1, '🧹', 1.2),
    table(caretaker.x + 5.8, caretaker.y + 6.2, 2, 1.2, { on: [['📻', -0.5, -0.1, 0.6], ['☕', 0.4, 0]] }), chair(caretaker.x + 5.8, caretaker.y + 7.2)
  );
  f.greet(new Stander({
    x: caretaker.x + 5.4, y: caretaker.y + 3.1, a: -Math.PI / 2, look: { shirt: '#4b6ea8', hair: '#c9c2b8' }, icon: '🔧', ...catOwner
  }));

  // The archive
  f.hang(archive, 4.2, 2.4, wallMap(2.4));
  f.hang(archive, 6.6, 1.1, painting(1.1, (ctx) => {
    ctx.fillStyle = '#c9b48a';
    ctx.fillRect(-1, -1, 2, 2);
    for (let i = 0; i < 5; i++) disc(ctx, -0.36 + i * 0.18, 0.05 + (i % 2) * 0.08, 0.08, '#6b4f38', 0);
  }, '#5a3a24'));
  f.add(
    ...[0, 1, 2].map((i) => bookrow(archive.x + 2 + i * 2.2, archive.y + 6.2, 4.6, { seed: i + 3, wood: '#8a5a34' })),
    table(archive.right - 1.6, archive.y + 2.4, 1.8, 1.1, { color: '#8a5a34', on: [['📜', -0.4, 0], ['🔍', 0.35, 0]] }), pic(archive.right - 0.9, archive.bottom - 1, '📦', 1), pic(archive.right - 0.9, archive.bottom - 2, '📦', 0.9),
    pic(archive.x + 0.9, archive.bottom - 0.9, '🕸️', 0.8)
  );

  f.treasures = [[store.x + 0.7, store.bottom - 0.7], [archive.x + 0.9, archive.y + 8.4], [yard.x + 2.2, yard.bottom - 2.2], [boys.x + 0.9, boys.bottom - 0.9]];
  return f;
}

function furnishYard(f, yard, corner) {
  const at = (x, y) => f.at(x, y);
  // Football: three against three
  const [cx, cy] = at(10.5, 6.6);
  const w = 24;
  const h = 14;
  f.add(court(cx, cy, w, h, { kind: 'football', fill: 'rgba(80,140,90,0.55)' }));
  const goals = [{ x: cx - w / 2 - 1.1, y: cy - 1.9, w: 1.1, h: 3.8, team: 0 }, { x: cx + w / 2, y: cy - 1.9, w: 1.1, h: 3.8, team: 1 }];
  const score = [0, 0];
  const ball = new Ball(cx, cy, {
    size: 0.9, goals, field: { x: cx - w / 2 - 1, y: cy - h / 2 - 1, w: w + 2, h: h + 2 },
    onGoal(b, g) {
      const team = 1 - g.team;
      score[team]++;
      this.cheer = team;
      if (Math.hypot(b.me.x - cx, b.me.y - cy) > 18) return;
      b.events.sound.cheer();
      b.burst(g.x + 0.5, g.y + 1.9, { n: 22, icon: '🎉', speed: 5 });
      if (this.last === 'me') {
        b.events.tally?.count('goals');
        b.events.toast(`⚽ GOAAAL! Jij scoorde!<small>Oranje ${score[0]} - ${score[1]} Blauw</small>`, 2.5);
      }
    }
  });
  f.add(goal(goals[0], 'w'), goal(goals[1], 'e'), ball);
  f.add({ x: cx, y: cy - h / 2 - 0.9, reach: 3, draw: (ctx) => plate(ctx, `🟠 ${score[0]} - ${score[1]} 🔵`, 0, 0, '#ffffff', 0.7) });
  f.greet(match(ball, [[[cx - 9, cy], [cx - 4, cy - 3], [cx - 3, cy + 3.4]], [[cx + 9, cy], [cx + 4, cy - 3], [cx + 3, cy + 3.4]]], ['#ff8a3d', '#3586e8']));

  const [fx, fy] = at(4.4, 18.6);
  f.add(climbingFrame(fx, fy));
  f.add(sandpit(...at(12.6, 18.4), 6, 4.6));
  f.greet(circleOf(at(12.6, 18.4)[0], at(12.6, 18.4)[1], 1.6, 3, 201));
  f.add(swings(...at(4.2, 29.2), 4), hopscotch(...at(11.6, 34.4)), words(...at(11.6, 35.3), 'START', 0.5));
  f.add(tableTennis(...at(20.4, 19.4)));
  f.add(skelter(...at(18.2, 27.4)), skelter(at(18.2, 27.4)[0] + 2.4, at(18.2, 27.4)[1], '#3586e8'));
  // Trees with a bench around them, and the bikes
  for (const [x, y, s, c] of [[16.6, 22.8, 2.6, '#4c9a4a'], [0, 15.2, 2.4, '#5aa352'], [21.4, 33.2, 2.3, '#6fae4a'], [0.2, 24, 2.2, '#4c9a4a']]) {
    const [u, v] = at(x, y);
    f.add({
      x: u, y: v, reach: 1.6, layer: 'floor',
      paint(ctx) {
        disc(ctx, 0, 0, 1.15, '#c98f52', 0.07);
        disc(ctx, 0, 0, 0.72, '#6b4a2e', 0.05);
      }
    }, tree(u, v, s, c));
  }
  f.add(numberSnake(...at(12.4, 24)), compass(...at(20.6, 24.2)));
  f.add(bikeRack(corner.x + 3.2, corner.y + 2.2, 7), ...[0, 1, 2].map((i) => bush(yard.x + 3 + i * 9, yard.y - 0.7, 7, 1.1)));
  f.greet(
    new Tagger({ x: at(16.6, 22.8)[0] + 2, y: at(16.6, 22.8)[1], round: at(16.6, 22.8), far: 2.4, speed: 1.6, size: CHILD, look: someone(301), phase: 0 }),
    new Tagger({ x: at(16.6, 22.8)[0] - 2, y: at(16.6, 22.8)[1], round: at(16.6, 22.8), far: 2.5, speed: 1.6, size: CHILD, look: someone(302), phase: 1.2, icon: '😝' }),
    new Stander({ x: corner.x + 2.4, y: corner.y + 9, a: Math.PI, look: { shirt: '#ffd23f', hair: '#6b4226', longHair: true }, icon: '☕', says: ['Ik heb pleinwacht!', 'Speel je lekker?', 'Niet met zand gooien, hè!', 'De bel gaat zo!'] })
  );
  const places = [spot(yard, 6, 32), spot(yard, 21, 33), spot(yard, 30, 36, { wait: 2 }), spot(yard, 14, 24), spot(yard, 22, 41), spot(yard, 33, 26), spot(corner, 3, 12)];
  for (let i = 0; i < 5; i++) {
    const p = places[i];
    f.greet(new Wanderer({ x: p.x, y: p.y, places, size: CHILD, speed: 2.4 + i * 0.3, look: someone(320 + i), says: ['Jij bent hem!', 'Zullen we knikkeren?', 'Wie doet er mee met voetbal?', 'De schommel is het leukst!'] }));
  }
}

/** Numbers in a snake across the playground, to jump along */
const numberSnake = (x, y) => ({
  x, y, reach: 7, layer: 'floor',
  paint(ctx) {
    const at = (i) => [-5.6 + i * 1.25, Math.sin(i * 0.9) * 1.1];
    for (let i = 9; i >= 0; i--) {
      disc(ctx, ...at(i), 0.72, ['#ff8a3d', '#ffd23f', '#46b84f', '#3586e8', '#b05ce8'][i % 5], 0.05);
      text(ctx, i ? String(i) : '', ...at(i), 0.75, '#ffffff');
    }
    const [u, v] = at(0);
    for (const d of [-0.25, 0.25]) disc(ctx, u - 0.2, v + d, 0.15, '#ffffff', 0.03), disc(ctx, u - 0.25, v + d, 0.07, INK, 0);
    ctx.strokeStyle = '#e8252a';
    ctx.lineWidth = 0.1;
    ctx.beginPath();
    ctx.moveTo(u - 0.7, v);
    ctx.lineTo(u - 1.15, v);
    ctx.lineTo(u - 1.4, v - 0.2);
    ctx.moveTo(u - 1.15, v);
    ctx.lineTo(u - 1.4, v + 0.2);
    ctx.stroke();
  }
});

/** A compass on the ground, as wide as two children */
const compass = (x, y) => ({
  x, y, reach: 3, layer: 'floor',
  paint(ctx) {
    disc(ctx, 0, 0, 2.1, 'rgba(255,255,255,0.35)', 0.07);
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      const long = i % 2 ? 1.2 : 1.85;
      for (const s of [-1, 1]) {
        ctx.fillStyle = s < 0 ? (i ? '#3586e8' : '#e8252a') : '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, -long);
        ctx.lineTo(s * 0.34, -0.34);
        ctx.lineTo(0, 0);
        ctx.fill();
      }
      ctx.restore();
    }
    ['N', 'O', 'Z', 'W'].forEach((s, i) => text(ctx, s, Math.sin((i * Math.PI) / 2) * 2.45, -Math.cos((i * Math.PI) / 2) * 2.45, 0.6, '#ffffff'));
  }
});

function furnishStreet(f, street) {
  const [left, top] = f.at(48.4, -4);
  const [right, bottom] = f.at(57, 52);
  const kerb = left + 4.6;
  f.add({
    x: left, y: (top + bottom) / 2, reach: 50, layer: 'ground',
    paint(ctx) {
      const half = (bottom - top) / 2;
      ctx.fillStyle = '#77747c';
      ctx.fillRect(kerb - left, -half, right - kerb, half * 2);
      ctx.fillStyle = '#ece6da';
      ctx.fillRect(kerb - left, -half, 0.22, half * 2);
    }
  }, {
    // The crossing in front of the door
    x: kerb + 3, y: f.at(0, 14.3)[1], reach: 5, layer: 'floor',
    paint(ctx) {
      ctx.fillStyle = '#f7f4ec';
      for (let v = -2; v < 2; v += 0.95) ctx.fillRect(-2.6, v, 6.2, 0.5);
    }
  });
  [[6, '#e8443a'], [21.5, '#46b84f'], [26.5, '#f2f2f2'], [31.5, '#3586e8'], [40, '#ffb52e']].forEach(([y, c]) => f.add(parkedCar(kerb + 1.6, f.at(0, y)[1], c)));
  [1, 35.6, 45].forEach((y) => f.add(tree(left + 2.8, f.at(0, y)[1], 1.9, '#5aa352')));
  f.add(
    words(street.x + 1.9, f.at(0, 14.3)[1], '🚪 ➡️', 0.8), ...[8.6, 10.6, 18, 20].map((y) => plant(street.x + 1.2, f.at(0, y)[1], 1.2, 'flower'))
  );
}

function furnishGym(f, { gym, store, boys, girls }) {
  const mid = [gym.cx, gym.cy + 0.5];
  f.add(court(mid[0], mid[1], 19.4, 13.4, { kind: 'basket', color: 'rgba(214,58,46,0.8)' }), court(mid[0], mid[1], 13, 8, { kind: 'volley', color: 'rgba(40,96,190,0.7)', width: 0.08 }), lamps(gym, 3));
  f.hang(gym, 3.2, 5, wallBars(5));
  f.hang(gym, 17, 5, wallBars(5));
  f.hang(gym, 10, 2, poster(1.6, '#ffe08a', '🐒', 'APENKOOI'));
  f.add(basket(gym.x + 0.2, gym.cy + 0.6, 1), basket(gym.right - 0.2, gym.cy + 0.6, -1));
  // De vloer is lava: once round the gym
  const { things, monkeys } = lavaGame(gym, [
    { kind: 'mat', x: 19.6, y: 14.4, w: 2.6, h: 2, color: '#e8443a' }, // start, near the door
    { kind: 'bench', x: 16, y: 14.8, w: 3.6, h: 0.6 },
    { kind: 'box', x: 12.6, y: 14.6, w: 1.5, h: 1.3, banana: true },
    { kind: 'hoop', x: 10.4, y: 14.2, round: 0.62 },
    { kind: 'hoop', x: 8.4, y: 14.9, round: 0.62, color: '#ffd23f' },
    { kind: 'mat', x: 5.6, y: 14.6, w: 2.2, h: 1.7, banana: true },
    { kind: 'trampoline', x: 3.2, y: 12.6, w: 1.5, h: 1.5 },
    { kind: 'mat', x: 3, y: 8.8, w: 2.4, h: 1.8, banana: true, color: '#46b84f' },
    { kind: 'bench', x: 3.2, y: 5.6, w: 0.7, h: 3.2 },
    { kind: 'mat', x: 3.4, y: 2.7, w: 2, h: 1.6, banana: true },
    { kind: 'hoop', x: 6, y: 2.9, round: 0.62, color: '#b05ce8' },
    { kind: 'box', x: 8.2, y: 3.4, w: 1.5, h: 1.3 },
    { kind: 'mat', x: 10.8, y: 4, w: 2, h: 1.8, color: '#ff8a3d', banana: true },
    { kind: 'mat', x: 15.6, y: 4, w: 2, h: 1.8, color: '#ff8a3d', banana: true },
    { kind: 'hoop', x: 18, y: 3.2, round: 0.62, color: '#e8443a' },
    { kind: 'mat', x: 20.2, y: 4.2, w: 2, h: 2, banana: true },
    { kind: 'trampoline', x: 19.6, y: 7.2, w: 1.5, h: 1.5 },
    { kind: 'box', x: 17, y: 9.4, w: 1.7, h: 1.4, banana: true },
    { kind: 'bench', x: 13.6, y: 9.6, w: 3.6, h: 0.65 },
    { kind: 'hoop', x: 10.6, y: 9.2, round: 0.7, color: '#3586e8' },
    { kind: 'hoop', x: 13.2, y: 12.1, round: 0.62, color: '#46b84f' },
    { kind: 'hoop', x: 18.6, y: 11.8, round: 0.62, color: '#ffd23f' }
  ], { seconds: 60 });
  f.add(...things, rope(gym.x + 11.9, gym.x + 14.5, gym.y + 4));
  f.greet(monkeys, new Stander({
    x: gym.right - 1.5, y: gym.y + 12, a: Math.PI, look: { shirt: '#1f8a8a', hair: '#1d1d1d' }, icon: '📣',
    says: ['Vandaag: apenkooi!', 'Spring van mat naar mat!', 'De ringen en matten zijn veilig!', 'Alle bananen? Dan krijg je draken!']
  }));
  // The store: everything to play with
  f.add(
    spaceHopper(store.x + 1.4, store.y + 3.2), spaceHopper(store.x + 1.2, store.y + 5, '#46b84f'), pic(store.x + 2.2, store.y + 2, '🏐', 0.7), pic(store.x + 0.8, store.y + 1.9, '🏀', 0.8),
    cupboard(store.x + 0.6, store.y + 9.6, 0.9, { depth: 2.4 }), pic(store.x + 0.7, store.y + 7.3, '🎾', 0.5), pic(store.x + 2.2, store.bottom - 1.4, '🏸', 0.9)
  );
  for (const [room, c] of [[boys, '#5b8fb8'], [girls, '#e07aa0']]) {
    f.hang(room, room.w * 0.3, 2.6, coats(5, room.x));
    f.add(
      bench(room.x + 0.55, room.y + 4.4, 0.6, 3.6, c), bench(room.right - 0.55, room.bottom - 2.3, 0.6, 3, c), pic(room.x + 1.4, room.y + 4, '👟', 0.5), pic(room.x + 0.6, room.y + 5.4, '🎒', 0.6), lamps(room, 1),
      shower(room.x + 1.5, room.bottom - 1), shower(room.x + 3.4, room.bottom - 1)
    );
  }
}

const shower = (x, y) => ({
  x, y, reach: 1.4, on: 0,
  paint(ctx) {
    slab(ctx, -0.8, -0.8, 1.6, 1.6, 0.1, '#bcd9e6', 0.05);
    disc(ctx, 0, 0, 0.14, '#7d8a96', 0.03);
  },
  update(dt) {
    this.on = Math.max(0, this.on - dt);
  },
  over(ctx, b) {
    if (this.on <= 0) return;
    ctx.strokeStyle = 'rgba(150,215,255,0.9)';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const u = ((i * 0.37) % 1.3) - 0.65;
      const v = ((i * 0.61 + b.time * 3) % 1.6) - 0.9;
      ctx.moveTo(u, v);
      ctx.lineTo(u - 0.05, v + 0.3);
    }
    ctx.stroke();
  },
  spot: {
    r: 1.2, icon: '🚿', label: 'DOUCHE',
    run(b, t) {
      t.on = 4;
      b.events.sound.splash();
      b.events.toast('🚿 Brrr, koud! Zo word je lekker schoon.', 2);
    }
  }
});

function furnishHall(f, hall, lobby) {
  f.hang(hall, 2.6, 3.4, bunting(3.4));
  f.hang(lobby, 2.6, 4, coats(7, 3));
  f.add(
    words(hall.cx - 0.3, hall.y + 12.6, 'WELKOM', 0.9, 'rgba(180,110,40,0.75)', -Math.PI / 2),
    rug(hall.right - 1.4, f.at(0, 14.3)[1], 2, 3, { color: '#6b7a4c', edge: '#4c5a34' }),
    // The cabinet with the cups
    {
      ...cupboard(hall.x + 2.6, hall.y + 1.8, 3.4, { color: '#a5713d', doors: 3 }),
      over: (ctx) => ['🏆', '🥇', '🏆', '🥈', '⚽'].forEach((t, i) => text(ctx, t, -1.3 + i * 0.65, -0.42, 0.55))
    },
    bench(hall.right - 0.6, hall.y + 5.2, 0.65, 3), plant(hall.right - 0.8, hall.y + 2.6, 1.2, 'palm'), plant(hall.right - 0.8, hall.bottom - 1, 1.1, 'flower'),
    bench(lobby.x + 3.4, lobby.y + 1.75, 4.6, 0.55), table(lobby.x + 3.6, lobby.y + 5.4, 2.6, 1.5, { color: '#f3efe6', on: [['🗞️', -0.7, 0], ['💐', 0, -0.2, 0.8], ['✉️', 0.8, 0]] }),
    pic(lobby.x + 1, lobby.y + 5.8, '🛴', 1.1), pic(lobby.x + 1.2, lobby.y + 7, '🛹', 0.8), lamps(lobby, 2), lamps(hall, 1), bellButton(hall.x + 0.9, hall.y + 13.9)
  );
  f.greet(
    new Stander({ x: hall.x + 1.7, y: hall.y + 5.6, a: 0.6, look: { shirt: '#ff6fae', hair: '#e8b04a', longHair: true }, icon: '👋', says: ['Goedemorgen! Welkom op school!', 'Groep 6 is boven. Neem de trap!', 'De gymzaal is hierachter.', 'Zoek de knikkers! Er zijn er tien.'] }),
    new Sitter({ x: hall.right - 0.75, y: hall.y + 4.6, a: Math.PI, size: ADULT, look: { shirt: '#46b84f', hair: '#3b2414', longHair: true }, icon: '📱' })
  );
}

function furnishCorridor(f, { east, south, tower }) {
  // Coats, benches and drawings along the corridors
  for (let i = 0; i < 6; i++) {
    const u = 3.6 + i * 8.9;
    if (u > south.w - 3) break;
    if (Math.abs(south.x + u - f.at(14.5, 0)[0]) < 4.4 || Math.abs(south.x + u - f.at(38.2, 0)[0]) < 4.6) continue;
    f.hang(south, u, 3.2, coats(6, i + 2));
    f.add(bench(south.x + u, south.y + 1.75, 3.2, 0.5), pic(south.x + u + 1.2, south.y + 2.3, '🎒', 0.55), pic(south.x + u - 0.6, south.y + 2.25, '👟', 0.4));
  }
  f.add(
    lockers(east.x + 0.62, east.y + 5.6, 1, { wide: 0.9 }), plant(south.x + 0.9, south.bottom - 1, 1.1, 'palm'), pic(south.right - 0.9, south.y + 1.9, '🧯', 0.8), lamps(south, 6), lamps(east, 1),
    pic(tower.x + 1, tower.y + 1.9, '🚲', 1), lamps(tower, 1, 'rgba(120,255,160,0.14)')
  );
  f.hang(tower, 5, 1.6, poster(1.4, '#d8d3f7', '🪜', 'NAAR BOVEN'));
  strollers(f, 500, [spot(south, 4, 3.2), spot(south, 20, 3.1), spot(south, 36, 3.2), spot(south, 50, 3), spot(east, 2, 6), spot(east, 2, 15), spot(tower, 5, 4.6)], 4);
}

// ---------- Upstairs ----------

function firstFloor() {
  const f = new Floor({ ...LOOK, name: 'eerste verdieping', short: '1', ground: 'below' });
  const east = f.room('Gang', 36.7, 21.3, 39.7, 36, { ...HALLWAY, edges: { s: false } });
  const tower = f.room('Trappenhuis', 29.1, 29.8, 36.7, 36, { ...HALLWAY, surface: 'tiles', colors: ['#e9dfca'], panel: '#6d7fc0' });
  const south = f.room('Gang', 0, 36, 43, 39.2, { ...HALLWAY });
  const wc = f.room('Toiletten', 43, 36, 48, 39.2, { surface: 'tiles', colors: ['#cfe9e6'], wall: '#bfe3df', windows: false });
  f.passage(38.2, 36, 'h', 3.4);
  f.passage(36.7, 33.1, 'v', 7);
  f.door(43, 37.9, 'v', 1.7, { color: '#5fb8c9' });
  const unit = (i, name, look, door = 0.8) => {
    const r = f.room(name, i * UNIT, 39.2, (i + 1) * UNIT, 47.2, { surface: 'lino', ...look });
    f.door((i + door) * UNIT, 39.2, 'h', 1.9, { color: look.door || '#c98a4b' });
    return r;
  };
  const music = unit(0, 'Muzieklokaal', { surface: 'planks', colors: ['#d9a566'], wall: '#f9d6ea', shouts: ['Je verstoort de muziek!', 'Ssst, wij oefenen!', 'Naar je eigen klas!'] });
  const g8a = unit(1, 'Groep 8A', { surface: 'planks', colors: ['#c9925a'], wall: '#f7d3dc', shouts: ['Wij repeteren de musical!', 'Van het podium af!', 'Hé! Jij zit niet in groep 8!'] });
  const mine = unit(2, 'Groep 6', { colors: ['#fff0a8'], wall: '#fffbe6', own: true, door: '#ffd23f' });
  const g8b = unit(3, 'Groep 8B', { colors: ['#dcdfe6'], wall: '#eef0f4', chase: 4.6, shouts: ['STILTE! Wij hebben een toets!', 'Ssst!! De toets!', 'Eruit! Nu!'] });
  const g7a = unit(4, 'Groep 7A', { colors: ['#e4efd6'], wall: '#eaf6e0', shouts: ['Wij oefenen voor het verkeersexamen!', 'Hé! Rood licht!', 'Stop! Naar je eigen klas!'] });
  const g7b = unit(5, 'Groep 7B', { colors: ['#f8ddc4'], wall: '#fdeedd', shouts: ['Pas op, een proefje!', 'Weg bij die vulkaan!', 'Hé! Naar je eigen klas!'] });
  const kitchen = f.room('BSO Keuken', 6 * UNIT, 39.2, 48, 47.2, { surface: 'checker', colors: ['#ffffff', '#ffd9c9', 0.9], wall: '#ffe9d6', hello: '🥞 De keuken van de BSO!<small>Vandaag bakken we pannenkoeken. Doe je mee?</small>' });
  f.door(42.1, 39.2, 'h', 1.6);
  const space = f.room('Groep 6B', 39.7, 21.3, 48, 28.2, { surface: 'carpet', colors: ['#2b2f5e', 'rgba(255,255,255,0.35)'], wall: '#1f2450', shouts: ['Wij zijn onderweg naar Mars!', 'Hé ruimtewezen! Eruit!', 'Verkeerde groep 6!'] });
  const lab = f.room('Techniekklas', 39.7, 28.2, 48, 36, { surface: 'concrete', colors: ['#c9d3d8'], wall: '#d5f0f0', hello: '🤖 De techniekklas!<small>Robot Rob wil graag met je mee.</small>' });
  f.door(39.7, 26.4, 'v', 1.8);
  f.door(39.7, 33.9, 'v', 1.8);

  // Music: a piano lesson, and a piano on the floor that you play with your feet
  classroom(f, music, {
    say: '♪  ♫  ♩  ♬', seed: 21, plain: true, teacher: { shirt: '#2f6fd0', hair: '#a3522a' }, at: 2.6, boardWidth: 3.4, extras: false,
    seats: [[1.4, 8.9, -1.2], [3, 9.3, -1.4], [4.8, 9.3, -1.7], [6.6, 9, -2]], icons: ['🎸', '🎻', '🎺', '🪇']
  });
  f.add(floorPiano(music.x + 4.2, music.y + 5.6, 7, 1.05, 2.4), piano(music.x + 7, music.y + 2.9, 0, '#5a3324'), pic(music.x + 0.8, music.y + 7.2, '🥁', 1.1), pic(music.right - 0.9, music.y + 7.2, '🎷', 1), pic(music.right - 0.8, music.bottom - 0.9, '🎻', 1));

  // Groep 8A practises the musical, as every groep 8 does
  classroom(f, g8a, {
    say: 'MUSICAL ⭐', seed: 25, plain: true, extras: false, teacher: { shirt: '#8e2f8e', hair: '#1d1d1d' }, at: 3, boardWidth: 3.6, staff: 'De meester',
    seats: [[1.4, 9.2, -1.57], [2.9, 9.4, -1.57], [4.4, 9.2, -1.57], [5.9, 9.4, -1.57], [7.4, 9.2, -1.57]]
  });
  f.add(
    {
      x: g8a.x + 4.2, y: g8a.y + 5.3, reach: 4, layer: 'floor',
      paint(ctx) {
        ctx.fillStyle = 'rgba(30,15,30,0.25)';
        ctx.fillRect(-3.3, -1.5, 6.8, 3.4);
        block(ctx, -3.4, -1.6, 6.8, 3.4, '#8a4b2a', 0.3);
        ctx.fillStyle = 'rgba(255,220,170,0.18)';
        for (let v = -1.4; v < 1.3; v += 0.5) ctx.fillRect(-3.3, v, 6.6, 0.05);
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) slab(ctx, s * 3.2 - 0.2 - s * i * 0.28, -1.7, 0.4, 1.9, 0.12, i % 2 ? '#a81f35' : '#c92c46', 0.04);
        for (let i = 0; i < 7; i++) disc(ctx, -2.7 + i * 0.9, 1.35, 0.13, '#ffd23f', 0.03);
      }
    },
    hanging(g8a.x + 1.6, g8a.y + 4, '🌟', 0.7), hanging(g8a.x + 6.8, g8a.y + 4, '🌙', 0.7)
  );
  f.greet([['🏴‍☠️', 2.6], ['👸', 4.2], ['🦁', 5.8]].map(([icon, u], i) => new Stander({ x: g8a.x + u, y: g8a.y + 5, a: Math.PI / 2, size: CHILD, dances: true, icon, look: someone(60 + i) })));

  // Your own class
  classroom(f, mine, {
    say: 'QUIZ!  ⭐', seats: 'rows', across: 3, deep: 3, mine: 4, seed: 11, chairs: '#46b84f', desks: '#e6b578', teacher: { shirt: '#2f8f3a', hair: '#6b4226' }
  });
  f.hang(mine, 1.1, 1.6, bunting(1.6));

  // Groep 8B has a test: be quiet
  classroom(f, g8b, {
    say: ['TOETS', '🤫 Ssst!'], kind: 'white', seats: 'rows', across: 4, deep: 3, seed: 31, desks: '#dfe3e8', chairs: '#5b6470', staff: 'De meester', teacher: { shirt: '#4a4a55', hair: '#d9d0c0', longHair: false }
  });

  // Groep 7A learns the traffic rules on a road of their own
  classroom(f, g7a, {
    say: 'VERKEER 🚦', seed: 37, teacher: { shirt: '#c0392b', hair: '#e8b04a' }, extras: false,
    seats: [[0.9, 5, 0], [0.9, 6.6, 0], [0.9, 8.2, 0], [8, 5, Math.PI], [8, 6.6, Math.PI], [8, 8.2, Math.PI]]
  });
  f.add(trafficRoad(g7a.x + 4.45, g7a.y + 6.7, 4.6, 5));

  // Groep 7B: a volcano
  classroom(f, g7b, {
    say: 'VULKANEN 🌋', seed: 41, teacher: { shirt: '#16a085', hair: '#3b2414' }, extras: false, at: 3.4, boardWidth: 4.4, plain: true,
    seats: [[1.6, 5.2, 0.6], [1.3, 7, 0], [1.8, 8.8, -0.6], [7.3, 5.2, 2.5], [7.6, 7, Math.PI], [7.1, 8.8, -2.5], [4.4, 9.7, -1.57]]
  });
  f.add(volcano(g7b.x + 4.45, g7b.y + 6.6));

  // Pancakes in the after-school kitchen
  f.hang(kitchen, 5.4, 2.4, poster(2, '#ffe08a', '🥞', 'PANNENKOEKENDAG'));
  f.add(
    pancakes(kitchen.x + 4.6, kitchen.y + 5), counter(kitchen.x + 2.6, kitchen.bottom - 0.8, 4.2, 1, { top: '#eef0ee', front: '#e07a4a', on: [['🥣', -1.4], ['🥚', -0.5], ['🥛', 0.4], ['🧈', 1.3]] }),
    ...tableSet(kitchen.right - 2, kitchen.bottom - 2.8, 1.5, 2.6, { west: 2, e: 2, chairs: ['#ff6fae', '#ffd23f'], on: [['🥞', 0, -0.6, 0.6], ['🍯', 0, 0.3]] }), plant(kitchen.x + 0.8, kitchen.y + 2.2, 1, 'flower')
  );
  f.greet(
    new Stander({ x: kitchen.x + 6.6, y: kitchen.y + 3.6, a: 2.2, look: { shirt: '#ffffff', hair: '#a3522a', longHair: true }, icon: '👩‍🍳', says: ['Vandaag bakken we pannenkoeken!', 'Omdraaien als hij goudbruin is!', 'Met stroop of met suiker?'] }),
    new Sitter({ x: kitchen.right - 3.1, y: kitchen.bottom - 3.5, a: 0, look: someone(71), icon: '😋' }), new Sitter({ x: kitchen.right - 0.9, y: kitchen.bottom - 2.2, a: Math.PI, look: someone(72) })
  );

  // The other groep 6 is on its way to Mars
  classroom(f, space, { say: '🚀 10… 9… 8…', kind: 'digi', seats: 'groups', across: 2, deep: 1, seed: 45, teacher: { shirt: '#ffffff', hair: '#2b2b2f' }, desks: '#7c88b8', chairs: '#ff8a3d', on: ['👩‍🚀', '🪐'], plain: true, extras: false });
  f.add(
    hanging(space.x + 2.2, space.y + 3.8, '🌍', 1.1), hanging(space.x + 5.2, space.y + 3.4, '🔴', 0.8), hanging(space.x + 8.6, space.y + 3.9, '🟠', 1.2, '#ffe2a8'), hanging(space.x + 5.4, space.y + 7.6, '🌕', 1),
    pic(space.right - 1.2, space.bottom - 1.4, '🚀', 2), pic(space.x + 1.2, space.bottom - 1, '🔭', 1.2)
  );

  // Making robots
  f.hang(lab, 3.4, 2.8, board('01000010', 2.8, 'digi'));
  f.add(
    computerDesk(lab.right - 1.5, lab.y + 3, 1.9), computerDesk(lab.right - 1.5, lab.y + 5, 1.9), computerDesk(lab.right - 1.5, lab.y + 7, 1.9),
    ...tableSet(lab.x + 5, lab.y + 6.4, 3, 1.6, { n: 2, s: 2, chairs: '#5b8fb8', color: '#e9eef2', on: [['🔋', -1, -0.1], ['⚙️', -0.2, 0.1], ['🔧', 0.5, -0.1], ['💡', 1.1, 0.1]] }),
    cupboard(lab.x + 8, lab.y + 1.6, 2.4, { color: '#7fa7b8', on: [['🖨️', -0.5, 0.7], ['📦', 0.5]] })
  );
  f.greet(robotPal(lab.x + 2.2, lab.y + 4.2), new Sitter({ x: lab.x + 4.2, y: lab.y + 5.3, a: Math.PI / 2, look: someone(81) }), new Sitter({ x: lab.x + 5.8, y: lab.y + 7.6, a: -Math.PI / 2, look: someone(83) }),
    new Stander({ x: lab.x + 6.8, y: lab.y + 2.8, a: 2, look: { shirt: '#ffb52e', hair: '#1d1d1d' }, says: ['Deze robot loopt achter je aan!', 'Tik op de robot, dan gaat hij mee.', 'Wat zal ik nu eens uitvinden?'] }));

  f.add(toilets(wc.x + 1.9, wc.y + 1.15, 3, { wide: 1.45, deep: 1.2, color: '#e58a5a' }), sinks(wc.x + 1.9, wc.bottom - 0.42, 2));
  for (let i = 0; i < 6; i++) {
    const u = 3.6 + i * 8.9;
    if (Math.abs(south.x + u - f.at(38.2, 0)[0]) < 4.6 || u > south.w - 3) continue;
    f.hang(south, u, 3.2, i % 2 ? drawings(4, i + 40) : coats(6, i + 12));
    f.add(bench(south.x + u, south.y + 1.75, 3.2, 0.5), pic(south.x + u + 1, south.y + 2.3, '🎒', 0.55));
  }
  f.add(plant(south.x + 0.9, south.bottom - 1, 1.1), lamps(south, 6), lamps(east, 1), pic(south.right - 0.9, south.y + 1.9, '🧯', 0.8), bookcase(east.cx, east.y + 1.6, 2.4, { seed: 9 }), lamps(tower, 1, 'rgba(120,255,160,0.14)'));
  strollers(f, 540, [spot(south, 3, 3.2), spot(south, 18, 3.1), spot(south, 30, 3.2), spot(south, 50, 3), spot(east, 2, 6), spot(east, 2, 15)], 3);
  f.treasures = [[music.x + 0.8, music.y + 9.6], [lab.x + 0.9, lab.bottom - 0.9], [kitchen.x + 0.8, kitchen.y + 7.6]];
  return f;
}

// ---------- The attic ----------

function attic() {
  const f = new Floor({ ...LOOK, name: 'zolder', short: '2', ground: 'below', wallpaper: '#a97c50', trim: '#d9b98a' });
  const landing = f.room('Trappenhuis', 29.1, 29.8, 36.7, 36, { surface: 'oldplanks', colors: ['#b58a58'], wall: '#c9a273', sign: false });
  const dark = f.room('Donkere zolder', 0, 36, 29.1, 47.2, {
    surface: 'oldplanks', colors: ['#a4764a'], wall: '#8f6640', windows: false, hello: '🔦 De donkere zolder!<small>Gelukkig heb je een zaklamp. Wat glimt daar?</small>',
    dark: 0.86,
    lights: (b) => {
      const { me } = b;
      const flicker = 1 + Math.sin(b.time * 23) * 0.015;
      const [dx, dy] = [Math.cos(me.angle), Math.sin(me.angle)];
      return [[me.x, me.y, 2.6 * flicker, 'rgba(255,220,140,0.12)'], ...[2, 3.6, 5.4].map((d, i) => [me.x + dx * d, me.y + dy * d, (2.1 + i * 0.7) * flicker, 'rgba(255,220,140,0.08)']),
        [b.cat?.x || 0, b.cat?.y || 0, 1.3]];
    }
  });
  const range = f.room('Gooizolder', 29.1, 36, 48, 47.2, { surface: 'planks', colors: ['#c99257'], wall: '#d9b98a', hello: '🥫 Blikgooien!<small>Druk op GOOI! als de pijl goed staat.</small>' });
  f.door(33, 36, 'h', 2);
  f.door(29.1, 45, 'v', 1.8, { color: '#6d4a2f' });

  // Rafters over the whole attic
  for (const r of [dark, range]) {
    for (let u = 3; u < r.w - 1; u += 5) {
      f.add({
        x: r.x + u, y: r.cy, reach: r.h / 2 + 0.5, layer: 'top',
        paint(ctx) {
          ctx.fillStyle = 'rgba(20,10,10,0.18)';
          ctx.fillRect(0.1, -r.h / 2 + 0.3, 0.5, r.h - 0.6);
          slab(ctx, -0.18, -r.h / 2 + 0.15, 0.36, r.h - 0.3, 0.02, 'rgba(122,78,42,0.85)', 0.04);
        }
      });
    }
  }
  const D = (u, v) => [dark.x + u, dark.y + v];
  f.hang(dark, 5.6, 2.8, wallMap(2.8));
  f.hang(dark, 16.5, 1.4, painting(1.4, (ctx) => {
    ctx.fillStyle = '#3a4a3a';
    ctx.fillRect(-1, -1, 2, 2);
    text(ctx, '👴', 0, 0, 0.6);
  }));
  f.add(
    // Old school things
    ...[0, 1, 2].flatMap((i) => [0, 1].map((j) => ({
      x: dark.x + 4 + i * 2.4, y: dark.y + 5.2 + j * 2.2, box: [1.7, 1.2],
      paint(ctx) {
        shade(ctx, 1.7, 1.2);
        block(ctx, -0.85, -0.6, 1.7, 0.72, '#7a4a2a', 0.1);
        disc(ctx, 0.5, -0.4, 0.09, '#22202c', 0.02); // for the ink
        block(ctx, -0.8, 0.2, 1.6, 0.36, '#8a5a34', 0.08);
      }
    }))),
    pic(...D(14, 4), '🦴', 0.8), pic(...D(12.6, 3), '💀', 1.2, { r: 0.4 }), pic(...D(15.6, 3), '🧮', 1.3, { r: 0.45 }), pic(...D(22, 3.4), '🗿', 1.5, { r: 0.5 }), pic(...D(30, 3), '🕰️', 1.5, { r: 0.5 }),
    pic(...D(1.2, 1.9), '🕸️', 1.4), pic(...D(36.4, 13.3), '🕸️', 1.3), pic(...D(19, 13.4), '🕷️', 0.7),
    dressUp(...D(24.6, 8.4), ['🎩', '👑', '🪖', '👒', '🎓', '🧢']), words(...D(24.6, 9.7), 'Kist van de musical', 0.42, '#ffe9b0'),
    ...[[17, 9], [18, 10.4], [17.4, 11.6], [29, 11.8], [30.4, 12.4], [33.6, 9], [8, 12.4], [1.4, 11.4], [2.6, 12.8]].map(([u, v], i) => ({
      x: dark.x + u, y: dark.y + v, box: [1.15, 1], reach: 1.2,
      paint(ctx) {
        shade(ctx, 1.15, 1);
        block(ctx, -0.57, -0.5, 1.15, 1, '#c9975a', 0.36);
        ctx.fillStyle = 'rgba(255,240,200,0.6)';
        ctx.fillRect(-0.57, -0.24, 1.15, 0.1);
        text(ctx, ['📚', '🎄', '🧸', '🎃', '🪀', '📷'][i % 6], 0.2, 0.32, 0.3);
      }
    })),
    pic(...D(33, 3.2), '🎄', 1.7, { r: 0.5 }), pic(...D(27, 3), '🪆', 1), pic(...D(11.4, 12.6), '🛷', 1.5), pic(...D(35, 5), '🚲', 1.6, { r: 0.5 }),
    ...ghost(f, D(20, 6.4))
  );
  f.greet(cat(...D(33, 12)));

  canThrow(f, range);
  f.add(cupboard(range.x + 2, range.bottom - 0.8, 2.6, { on: [['🎾', -0.6], ['🥎', 0.3]] }), bench(range.x + 6, range.bottom - 0.6, 3), plant(range.right - 0.9, range.bottom - 1, 1, 'cactus'), lamps(range, 3), pic(landing.x + 1, landing.bottom - 1, '🧹', 1), lamps(landing, 1));
  f.hang(range, 3, 3, bunting(3));
  f.greet(new Stander({ x: range.x + 3.6, y: range.y + 8.4, a: -0.4, look: { shirt: '#e8443a', hair: '#8d8d8d' }, icon: '🥫', says: ['Drie ballen, tien blikken!', 'Goed richten… en gooien!', 'Alles om? Dan krijg je draken!'] }));
  f.treasures = [D(36, 12.4), D(1, 6.8), D(21.6, 12.8)];
  return f;
}

/** A ghost that only flees from your torch */
const ghost = (f, [x, y]) => [{
  x, y, reach: 12, home: [x, y], shy: 0,
  update(dt, b) {
    const d = Math.hypot(b.me.x - this.x, b.me.y - this.y);
    if (d < 3 && !this.shy) {
      this.shy = 6;
      b.events.sound.zap();
      b.burst(this.x, this.y, { n: 8, icon: '💨', speed: 3 });
      b.events.tally?.count('ghost');
      b.events.toast('👻 Boe!<small>Of was het een laken?</small>', 2);
    }
    this.shy = Math.max(0, this.shy - dt);
    this.x = this.home[0] + Math.sin(b.time * 0.4) * 5;
    this.y = this.home[1] + Math.sin(b.time * 0.7) * 2;
  },
  over(ctx, b) {
    if (this.shy > 0) return;
    ctx.globalAlpha = 0.55 + Math.sin(b.time * 2) * 0.15;
    text(ctx, '👻', 0, Math.sin(b.time * 3) * 0.2, 1.5);
    ctx.globalAlpha = 1;
  }
}];

export function schoolPlan() {
  const floors = [groundFloor(), firstFloor(), attic()];
  const [f] = floors;
  const [x, y] = f.at(29.1, 29.8);
  const [right, bottom] = f.at(36.7, 36);
  const [ex, ey] = f.at(47.7, 14.3);
  return {
    id: 'school', emoji: '🏫', name: 'School', floors,
    start: { level: 0, x: ex - 1.6, y: ey, a: Math.PI },
    exit: { level: 0, x: ex + 0.9, y: ey - 3, w: 6, h: 6 },
    stairs: [
      { x: x + 2, y: bottom - 2.35, w: right - x - 2.6, h: 2.2, up: 'w', low: 0, strip: '#5dff9a', rail: '#8a5a34' },
      { x: x + 2, y: y + 1.35, w: right - x - 4.2, h: 2.1, up: 'e', low: 1, strip: '#ff8ae2', rail: '#8a5a34' }
    ],
    words: {
      shouts: ['HÉ! Jij hoort hier niet!', 'Wat doe jij hier?!', 'Eruit! Wij hebben les!', 'Naar je eigen klas!'],
      welcome: 'Hoi! Ga maar lekker zitten!', safe: 'O, je zit in groep 6!', giveUp: 'Pff… niet meer doen, hè!', sign: 'jouw klas'
    },
    treasure: { icon: '🔮', one: 'Knikker', many: 'knikkers', draw: marble }
  };
}
