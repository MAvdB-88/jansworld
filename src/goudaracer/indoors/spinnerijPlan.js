/**
 * The inside of Cultuurhuis de Garenspinnerij, the yarn factory of 1862 where the drum lessons are. The shape is the real one, from
 * the land register (BAG): a long building of 80 by 22 metres with a slanted west end and the front door on the Turfsingel. The
 * rooms and their sizes are on its own website and in the technical list of the theatre: the practice rooms, room 0.12, the
 * theatre with 118 seats and a stage of 8.5 by 8 metres, studio 1.2 with its mirrors, foyer KLOS, gallery De Witte Ezel, room 2.4
 * and lounge De Verdieping. No floor plan could be found: which room is next to which is made up, and so are the steam engine,
 * the web of threads and the attic.
 *
 * Coordinates are real metres from the north west corner, with the building turned straight.
 */

import { text } from '../interior.js';
import { Floor } from './floor.js';
import { ADULT, CHILD, Stander, Wanderer, Sitter, Teacher, someone } from './folk.js';
import {
  disc, slab, pic, words, rug, table, chair, tableSet, sofa, armchair, beanbag, plant, bookcase, cupboard, counter, bench, computerDesk,
  board, poster, painting, wallClock, drawings, bunting, sinks, toilets, tree, bush, bikeRack, piano, grandPiano, musicStand, speaker, INK
} from './furniture.js';
import { addLift, dressUp, drawMirrored, floorPiano, trampoline, seat } from './gadgets.js';
import { classroom, hanging, lamps } from './lesson.js';
import { easel, tableFootball, tableTennis, rope } from './play.js';
import {
  spool, steamEngine, spinningMachine, column, theatreSign, hoist, theatreStage, controlDesk, instrument, gong, loopStation, bandStage,
  bigSpool, jukebox, danceFloor, yarnWeb, magicHat, cabinet, donkey, cableCar, film
} from './spinnerijThings.js';

const LOOK = {
  scale: 1.2, origin: [2, 9], width: 87, height: 34.5, brick: '#a8452f', brickTop: '#bd6a50', cut: '#e6d9c6', wallpaper: '#f6f3ea', trim: '#2f6fb0',
  frame: '#2f6fb0', fence: '#2f7fd0', roof: '#9a5a48'
};
const YELLOW = '#d9b45a'; // the bricks along the bottom of the walls
const GREY = ['#cfd2d6'];
const HALL = { surface: 'concrete', colors: ['#cdc8bf'], panel: YELLOW, sign: false, plan: '#e3dccf' };
const PRACTICE = { surface: 'lino', colors: ['#c5cad0'], wall: '#fbfaf5' }; // white rooms with a grey floor
const BLUE = '#2f6fb0';
const at = (room, u, v, more = {}) => ({ x: room.x + u, y: room.y + v, ...more });

function visitors(f, seed, places, n, says) {
  for (let i = 0; i < n; i++) {
    const p = places[(i * 2 + 1) % places.length];
    f.greet(new Wanderer({ x: p.x, y: p.y, places, size: i % 3 === 1 ? CHILD : ADULT, look: someone(seed + i * 13), says }));
  }
}

/** A small room where a music lesson is going on */
function lesson(f, name, box, { phrase, icons, say, shirt, hair, longHair, seed, n = 5, wall, more = {}, ...look }) {
  const room = f.room(name, ...box, { ...PRACTICE, lesson: phrase, ...(wall ? { wall } : {}), ...more });
  classroom(f, room, { say, kind: 'white', seats: 'circle', n, icons, seed, extras: false, plain: true, staff: 'De leraar', chairs: '#3a3542', teacher: { shirt, hair, longHair }, ...look });
  return room;
}

/** What is the same on every floor: the hall in the middle with the stairs, and the slanted stairwell in the west */
function frame(f, level) {
  const hall = f.room(level ? 'Overloop' : 'Hal', 18, 0.5, 32, 22.8, { ...HALL, ...(level > 2 ? { surface: 'oldplanks', colors: ['#b98a5a'], wall: '#d98a5a', panel: '#a8452f' } : {}) });
  if (level > 2) return { hall };
  const west = f.shape('Trappenhuis west', [[2.4, 0.5], [6.5, 0.5], [6.5, 22.8], [0, 22.8]], { ...HALL, colors: ['#b9bcc4'] });
  f.wall(2.4, 0.5, 6.5, 0.5, 'outer');
  f.wall(0, 22.8, 6.5, 22.8, 'outer');
  f.wall(2.4, 0.5, 0, 22.8, 'outer');
  const east = f.room('Trappenhuis oost', 77.5, 7.5, 82, 22.8, { ...HALL, colors: ['#b9bcc4'] });
  f.hang(east, 4.4, 1.4, poster(1.2, '#ffd23f', ['🥁', '🎭', '🎨'][level], `ETAGE ${level}`));
  return { hall, west, east };
}

const iron = (f, list) => list.map(([x, y]) => column(...f.at(x, y)));

// ---------- Downstairs: the practice rooms, the machines and the band ----------

function groundFloor() {
  const f = new Floor({ ...LOOK, name: 'begane grond', short: '0', ground: 'grass' });
  const street = f.room('Turfsingel', -2, -5.4, 85, 0.5, { outdoor: true, closed: true, surface: 'paving', colors: ['#b98a72'], sign: false, plan: '#d9c4b2' });
  f.room('Singel', -2, -9, 85, -5.4, { outdoor: true, closed: true, surface: 'water', colors: ['#5fa9c4'], sign: false, plan: '#8ccbe0', water: true });
  const { hall, west } = frame(f, 0);
  const entry = f.room('Entree', 20.5, 0.5, 27.5, 4.4, { surface: 'rubber', colors: ['#5a5560', '#645f6b'], sign: false, windows: false, edges: { s: 'glass', e: 'glass', w: 'glass' }, plan: '#c5bccb' });
  f.door(24, 0.5, 'h', 3.2, { kind: 'glass', swing: 1 });
  f.door(24, 4.4, 'h', 3, { kind: 'slide' });

  const laneW = f.room('Gang', 6.5, 7.5, 18, 11, { ...HALL });
  const laneE = f.room('Gang', 32, 7.5, 77.5, 11, { ...HALL });
  f.passage(18, 9.25, 'v', 3);
  f.passage(32, 9.25, 'v', 3);
  f.door(6.5, 9.25, 'v', 1.9, { color: BLUE });
  f.door(77.5, 9.25, 'v', 1.9, { color: BLUE });

  // Practice rooms 0.1 to 0.4 and 0.9: small and white, with a piano
  const pianoRoom = lesson(f, 'Piano', [6.5, 0.5, 12.2, 7.5], { phrase: 'pianoles', icons: ['🎹'], say: '♪ ♫ ♩ ♬', shirt: '#34495e', hair: '#d9d0c0', seed: 3, n: 3 });
  const guitar = lesson(f, 'Gitaar', [12.2, 0.5, 18, 7.5], { phrase: 'gitaarles', icons: ['🎸'], say: 'E A D G B E', shirt: '#d2691e', hair: '#3b2414', seed: 5 });
  const trumpet = lesson(f, 'Trompet', [32, 0.5, 37.6, 7.5], { phrase: 'trompetles', icons: ['🎺'], say: 'TÈÈÈT!', shirt: '#c0392b', hair: '#1d1d1d', seed: 7 });
  const sax = lesson(f, 'Saxofoon', [37.6, 0.5, 43.2, 7.5], { phrase: 'saxofoonles', icons: ['🎷'], say: '♩ ♬ ♪ ♫', shirt: '#1f8a8a', hair: '#6b4226', seed: 9 });
  const keys = lesson(f, 'Keyboard', [43.2, 0.5, 48.8, 7.5], { phrase: 'keyboardles', icons: ['🎹'], say: 'C D E F G', shirt: '#2f6fd0', hair: '#2b2b2f', longHair: true, seed: 11, n: 4 });
  for (const [r, x] of [[pianoRoom, 9.4], [guitar, 15.1], [trumpet, 34.8], [sax, 40.4], [keys, 46]]) f.door(x, 7.5, 'h', 1.8, { color: '#e8c33f' }), f.add(piano(r.right - 0.75, r.y + 4.6, -Math.PI / 2));
  const store = f.room('Instrumenten', 48.8, 0.5, 56.6, 7.5, { surface: 'planks', colors: ['#d3a56c'], wall: '#f3e3c3', hello: '🎻 Het instrumentenmagazijn.<small>Alles waar je op kunt spelen ligt hier. Probeer maar!</small>' });
  f.door(52.7, 7.5, 'h', 1.9, { color: '#e8c33f' });
  const wc = f.room('Toiletten', 56.6, 0.5, 62, 7.5, { surface: 'tiles', colors: ['#dfeaf2'], wall: '#7fb2dd', windows: false });
  f.door(59.3, 7.5, 'h', 1.8, { color: BLUE });
  const dock = f.room('Laden en lossen', 62, 0.5, 82, 7.5, { surface: 'concrete', colors: ['#b5b2aa'], wall: '#e6e0d3', hello: '📦 Het laadplatform.<small>Met deze takel gaan de spullen naar het theater.</small>' });
  f.door(68, 7.5, 'h', 2.6, { kind: 'double', color: '#7b8494' });

  // South side
  const strings = lesson(f, 'Viool', [6.5, 11, 18, 16.8], { phrase: 'vioolles', icons: ['🎻'], say: 'G  D  A  E', shirt: '#7a4fd0', hair: '#e8b04a', longHair: true, seed: 13, n: 6, at: 9.4 });
  f.door(10, 11, 'h', 1.9, { color: '#e8c33f' });
  const harps = f.room('Harpenkamer', 6.5, 16.8, 18, 22.8, { ...PRACTICE, surface: 'parquet', colors: ['#c98f52'], hello: '🎶 De harpenkamer.<small>Aai eens langs de snaren!</small>' });
  f.door(6.5, 20.2, 'v', 1.9, { color: BLUE });
  f.door(18, 20.2, 'v', 1.9, { color: BLUE });
  const orchestra = f.room('Orkest', 32, 11, 40, 22.8, { surface: 'parquet', colors: ['#cf9a5e'], wall: '#fbfaf5', lesson: 'de orkestrepetitie', shouts: ['Stop, stop! Wie stoort daar?', 'Wij zijn aan het oefenen!', 'Uit de maat! Eruit!'] });
  f.door(36, 11, 'h', 2.4, { kind: 'double', color: '#e8c33f' });
  const gonz = f.room('StudioGonz', 40, 11, 54.5, 22.8, { surface: 'lino', colors: ['#4a4658', 'rgba(255,255,255,0.18)'], wall: '#7a2f5a', windows: false, hello: '🎸 StudioGonz!<small>Klim op het podium en speel mee met de band.</small>' });
  f.door(47.2, 11, 'h', 2.6, { kind: 'double', color: '#e8443a' });
  const studio = f.room('Opnamestudio', 54.5, 11, 62, 22.8, { surface: 'carpet', colors: ['#5b4f74'], wall: '#3a3358', windows: false, hello: '🎧 De opnamestudio!<small>Zet geluiden aan en maak je eigen liedje.</small>' });
  f.door(58.2, 11, 'h', 1.9, { color: '#e8c33f' });
  const machines = f.room('Machinekamer', 62, 11, 77.5, 22.8, { surface: 'oldplanks', colors: ['#a9794a'], wall: '#c8694a', panel: '#8e3f2c', hello: '🏭 De oude machinekamer!<small>Schep kolen in de stoommachine en spin je eigen garen.</small>' });
  f.door(66, 11, 'h', 2.6, { kind: 'double', color: '#7a4a2a' });
  f.door(77.5, 20.8, 'v', 1.9, { color: BLUE });

  // Outside, along the water
  f.add(
    ...[4, 13, 38, 50, 63, 75].map((x) => tree(...f.at(x, -2.6), 2.3, '#5f9f4a')), bikeRack(...f.at(31, -0.9), 8), bikeRack(...f.at(16.8, -0.9), 6), bench(...f.at(44, -0.9), 3), bench(...f.at(57, -0.9), 3),
    ...[[8, '🦆'], [21, '🦢'], [35, '🦆'], [66, '🦆']].map(([x, icon]) => ({ x: f.at(x, 0)[0], y: f.at(0, -7.2)[1], reach: 4, draw: (ctx, b) => text(ctx, icon, Math.sin(b.time * 0.4 + x) * 2.5, Math.sin(b.time * 2 + x) * 0.07, 0.9) })),
    ...[20, 28].map((x) => plant(...f.at(x, -0.6), 1.4, 'flower')), words(...f.at(24, -3.2), 'GARENSPINNERIJ', 0.8, 'rgba(255,255,255,0.8)')
  );

  // The hall with the reception
  f.hang(hall, 14.2, 2, wallClock());
  f.add(
    rug(entry.cx, entry.cy + 0.4, 3.6, 2.2, { color: '#3c3a48', edge: '#5b5470' }),
    counter(hall.x + 12.6, hall.y + 7.8, 4.6, 1.2, { top: '#f6f3ea', front: BLUE, on: [['🖥️', -1.3, -0.2, 0.7], ['🌷', 0.2, -0.2], ['🎟️', 1.3, -0.1]] }),
    theatreSign(hall.right - 1, hall.y + 23.2 - 1.5), sofa(hall.x + 2.6, hall.bottom - 0.9, 3.2, 's', { color: '#2a3f74' }), plant(hall.x + 0.9, hall.y + 2.2, 1.3, 'palm'), plant(hall.x + 5.8, hall.bottom - 0.9, 1.1, 'flower'),
    ...iron(f, [[19.4, 7], [31, 13], [19, 13]]), lamps(hall, 2), bigSpool(hall.x + 8.4, hall.y + 10.6), words(hall.x + 6, hall.y + 13.4, '🥁 drumles: 1 omhoog', 0.55, INK)
  );
  f.greet(new Stander({ x: hall.x + 12.6, y: hall.y + 6.6, a: Math.PI / 2, look: { shirt: '#2f6fb0', hair: '#a3522a', longHair: true }, icon: '👋', says: ['Welkom in de Garenspinnerij!', 'Het drumlokaal is één trap omhoog, links.', 'Vroeger maakten ze hier garen voor kleren.', 'Er zijn garenklosjes verstopt!', 'Zoek je het theater? Eerste verdieping!'] }));

  // Instruments to try
  f.hang(store, 4.6, 4, (ctx) => ['🎸', '🎻', '🪕', '🎷', '🎺'].forEach((t, i) => text(ctx, t, -1.6 + i * 0.8, 0.55, 0.8)));
  f.add(
    instrument(store.x + 1.6, store.y + 3.2, { icon: '🪗', notes: [[60, 64, 67], [62, 65, 69], [59, 62, 67], [60, 64, 72]] }), instrument(store.x + 4.4, store.y + 3.2, { icon: '🪘', notes: ['tom1', 'floor', 'tom2', 'tom1'], label: 'TROMMEL' }),
    instrument(store.x + 7.4, store.y + 3.2, { icon: '🪈', notes: [84, 86, 88, 91, 88, 86] }), instrument(store.x + 1.6, store.y + 6.2, { icon: '🎺', notes: [67, 72, 76, 79, 76, 72], label: 'TOETER' }),
    instrument(store.x + 7.6, store.y + 6.2, { icon: '🪇', notes: ['hat', 'hat', 'ride'], label: 'SCHUD' }), rug(store.x + 4.6, store.y + 6, 3, 2.4, { color: '#8e3b2f', edge: '#e3b96a', pattern: 'rings', second: '#c9774a' })
  );
  f.add(toilets(wc.x + 1.6, wc.y + 1.25, 3, { wide: 1.6, deep: 1.6, color: BLUE }), sinks(wc.x + 2, wc.bottom - 0.6, 2), plant(wc.right - 0.8, wc.bottom - 0.9, 0.9));
  f.add(
    hoist(dock.x + 16.4, dock.y + 4.4), ...[[1.4, 2.8, '📦', 1.4], [3, 2.6, '📦', 1.2], [20.6, 2.6, '🥁', 1.5], [22.4, 3, '📦', 1.3], [10.6, 2.6, '🪜', 1.5]].map(([u, v, icon, s]) => pic(dock.x + u, dock.y + v, icon, s, { r: 0.5 })),
    speaker(dock.x + 12.8, dock.y + 2.4, 1.4), pic(dock.x + 21, dock.bottom - 1.4, '🛒', 1.4, { r: 0.5 }), lamps(dock, 2)
  );
  f.greet(new Stander({ x: dock.x + 13.6, y: dock.y + 5.2, a: 0.3, look: { shirt: '#ffb52e', hair: '#1d1d1d' }, icon: '👷', says: ['Pas op je hoofd! Er hangt een kist boven.', 'Al deze spullen zijn voor het theater.', 'De knop voor omhoog is al bezet, sorry!'] }));

  // Harps: every one its own string of notes
  const harp = (u, low) => instrument(harps.x + u, harps.y + 3.4, { button: '🎶', solid: 0.6, notes: [0, 2, 4, 5].map((k) => [0, 4, 7, 12, 16, 19].map((n) => low + k + n)), roll: 0.06, long: 0.9, label: 'AAI', paint(ctx) {
    ctx.beginPath();
    ctx.moveTo(-0.6, 0.6);
    ctx.lineTo(0.55, 0.3);
    ctx.quadraticCurveTo(0.75, -0.9, 0.3, -1.4);
    ctx.quadraticCurveTo(-0.1, -0.9, -0.5, -1.2);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,240,200,0.5)';
    ctx.fill();
    ctx.lineWidth = 0.26;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 0.16;
    ctx.strokeStyle = '#e3b13f';
    ctx.stroke();
    ctx.lineWidth = 0.025;
    ctx.strokeStyle = '#7a4a2a';
    ctx.beginPath();
    for (let i = 1; i < 7; i++) ctx.moveTo(-0.55 + i * 0.15, 0.55 - i * 0.04), ctx.lineTo(-0.5 + i * 0.13, -1.05 - (i > 3 ? (i - 3) * 0.08 : 0));
    ctx.stroke();
  } });
  f.add(harp(2.4, 60), harp(5.4, 55), harp(8.4, 50), ...[[11, 3], [12.2, 5]].map(([u, v]) => pic(harps.x + u, harps.y + v, '🎻', 1.7, { r: 0.5 })), rug(harps.x + 5.4, harps.y + 5, 8, 2.4, { color: '#c9b2dd', edge: '#7d5bd0', pattern: 'stripes', second: 'rgba(255,255,255,0.2)' }), lamps(harps, 2));
  f.greet(new Stander({ x: harps.x + 10, y: harps.y + 5.4, a: Math.PI, look: { shirt: '#ff6fae', hair: '#e8b04a', longHair: true }, says: ['Een harp heeft wel 47 snaren!', 'De grootste klinkt het laagst.'] }));

  // The orchestra in room 0.12: rows in a half circle around the conductor
  f.hang(orchestra, 7.9, 2.4, board('1 2 3 4', 2.4, 'white'));
  orchestra.staff = 'De dirigent';
  f.greet(new Teacher(orchestra, { x: orchestra.cx, y: orchestra.y + 3, stroll: 0.5, look: { shirt: '#22202c', hair: '#d9d0c0' } }));
  f.add(rug(orchestra.cx, orchestra.y + 3, 2.4, 1.6, { color: '#8e1f33', edge: '#e3b96a' }), musicStand(orchestra.cx, orchestra.y + 4.2, 0));
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 5 + ring; i++) {
    const a = Math.PI * (0.06 + (0.88 * i) / (4 + ring));
    const [x, y] = [orchestra.cx + Math.cos(a) * (2.7 + ring * 1.2), orchestra.y + 5 + Math.sin(a) * (3.2 + ring * 2.6)];
    const way = Math.atan2(orchestra.y + 3 - y, orchestra.cx - x);
    f.add(chair(x, y, way, { color: '#3a3542' }));
    f.greet(new Sitter({ x, y, a: way, size: (i + ring) % 2 ? CHILD : ADULT, look: someone(500 + ring * 20 + i * 3), plays: ring ? ['🥁', '🎺', '🎷', '🎺', '🪘', '🎷'][i] : '🎻', teacher: orchestra.teacher }));
  }

  // The band
  const podium = bandStage(gonz.cx, gonz.y + 4.4, 11, 5.2);
  f.add(
    podium, speaker(gonz.x + 1.4, gonz.y + 3, 1.6), speaker(gonz.right - 1.4, gonz.y + 3, 1.6), speaker(gonz.x + 1.4, gonz.y + 4.6, 1.3), speaker(gonz.right - 1.4, gonz.y + 4.6, 1.3),
    counter(gonz.right - 1.4, gonz.y + 10.6, 1.4, 4, { top: '#e2b878', front: '#5a3524', on: [['🧃', 0, -1.2], ['🥤', 0, -0.2], ['🍿', 0, 0.8]] })
  );
  f.greet(
    new Stander({ x: gonz.cx, y: gonz.y + 2.6, a: Math.PI / 2, look: { shirt: '#22202c', hair: '#e8443a', longHair: true }, dances: true, icon: '🥁' }),
    new Stander({ x: gonz.cx - 3.4, y: gonz.y + 4.4, a: Math.PI / 2, look: { shirt: '#e8443a', hair: '#1d1d1d' }, dances: true, icon: '🎸', says: ['Speel mee! Kies een instrument!', 'Wissel af, dan wordt de zaal gek!'] }),
    new Stander({ x: gonz.cx + 3.4, y: gonz.y + 4.4, a: Math.PI / 2, look: { shirt: '#46b84f', hair: '#e8b04a', longHair: true }, dances: true, icon: '🎤' }),
    ...Array.from({ length: 11 }, (_, i) => new Stander({ x: gonz.x + 2.6 + ((i * 1.37) % 11.2), y: gonz.y + 8.8 + (i % 3) * 1.5, a: -Math.PI / 2, size: i % 3 ? CHILD : ADULT, look: someone(540 + i * 3), dances: true, icon: i % 5 === 0 ? '🤘' : null }))
  );

  // Recording
  for (const u of [1.8, 7.2]) f.hang(studio, u, 2.6, (ctx) => {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) slab(ctx, -1.25 + i * 0.5, 0.08 + j * 0.46, 0.46, 0.42, 0.04, (i + j) % 2 ? '#6b5f8c' : '#8a7cae', 0.03);
  });
  f.add(loopStation(studio.cx, studio.y + 4), speaker(studio.x + 1, studio.y + 2.6, 1.2), speaker(studio.right - 1, studio.y + 2.6, 1.2), sofa(studio.cx, studio.bottom - 0.9, 4, 's', { color: '#e8743a' }), pic(studio.x + 1.4, studio.y + 8, '🎙️', 1.5, { r: 0.35 }), rug(studio.cx, studio.y + 9, 5, 3.4, { round: true, color: '#7d5bd0', edge: '#ffe9b0', pattern: 'rings', second: 'rgba(255,255,255,0.3)' }), lamps(studio, 1, 'rgba(255,140,220,0.2)'));
  f.greet(new Stander({ x: studio.right - 1.6, y: studio.y + 6, a: 2.4, look: { shirt: '#b05ce8', hair: '#1d1d1d' }, icon: '🎧', says: ['Begin met de beat!', 'Zet alle vijf geluiden aan!', 'Stil… we nemen op!'] }));

  // The factory of long ago
  const engine = steamEngine(machines.x + 9.4, machines.y + 4.2);
  f.hang(machines, 11.8, 5, painting(5, (ctx) => {
    ctx.fillStyle = '#e8d3a8';
    ctx.fillRect(-2.5, -1, 5, 2);
    ['🐑', '🧶', '🏭', '🧵', '👕'].forEach((t, i) => text(ctx, t, -1.9 + i * 0.95, 0.02, 0.55));
  }, '#5a3318'));
  f.add(
    engine, spinningMachine(machines.x + 8.6, machines.y + 9.6, 12, engine), ...[[1.2, 3.2], [2, 4], [1.2, 5]].map(([u, v]) => pic(machines.x + u, machines.y + v, '🪨', 1, { r: 0.3 })),
    ...[[16.8, 3], [17.4, 4.6]].map(([u, v]) => pic(machines.x + u, machines.y + v, '🧶', 1.4, { r: 0.5 })), pic(machines.x + 1.4, machines.bottom - 1.2, '🐑', 1.6, { r: 0.5 }), lamps(machines, 2, 'rgba(255,200,120,0.2)')
  );
  f.greet(new Stander({ x: machines.x + 16.4, y: machines.y + 7.2, a: 2.6, look: { shirt: '#4b6ea8', hair: '#8d8d8d' }, icon: '🧵', says: ['Hier werkten vroeger meer dan 400 mensen.', 'In 1862 begon de fabriek. Alles liep op stoom!', 'Drie scheppen kolen, dan draait het wiel.', 'Van wol maken wij draad, en van draad een trui.'] }));

  f.add(...iron(f, [[38, 10.3], [47.5 + 6, 10.3], [61, 10.3], [73, 10.3]]), ...[[1.4, 1.5], [22, 1.5], [44, 1.5]].map(([u, v]) => plant(laneE.x + u, laneE.y + v + 0.5, 1)), lamps(laneE, 4));
  f.hang(laneE, 19, 3, poster(2.4, '#c9f0b8', '🎼', 'MUZIEK'));
  visitors(f, 600, [at(laneE, 6, 2.4), at(laneE, 20, 2.4), at(laneE, 36, 2.4), at(laneE, 50, 2.4), at(hall, 9, 9), at(hall, 13, 25), at(laneW, 6, 2.4), at(dock, 8, 5), at(store, 5, 7)], 5, ['Ik heb zo pianoles.', 'Hoor je die trompet?', 'Ben jij de drummer?', 'Ik heb al drie klosjes gevonden!', 'Er staat een ezel boven. Echt waar!']);

  f.treasures = [[west.x + 2.2, west.bottom - 1.2], [harps.right - 1, harps.y + 2.2], [store.right - 0.9, store.bottom - 1], [dock.right - 1, dock.bottom - 1], [machines.x + 1.2, machines.y + 7.2], [gonz.x + 1.2, gonz.bottom - 1]];
  return { f, street, hall, entry };
}

// ---------- The first floor: your drum room, the foyer, the theatre and the gallery ----------

function firstFloor() {
  const f = new Floor({ ...LOOK, name: 'eerste verdieping', short: '1', ground: 'below' });
  const { hall } = frame(f, 1);
  const drums = f.room('Drumlokaal', 6.5, 0.5, 18, 7.8, { surface: 'planks', colors: ['#d9a05c'], wall: '#e8743a', own: true, lesson: 'drumles' });
  const lane = f.room('Gang', 6.5, 7.8, 18, 11, { ...HALL });
  const beat = f.room('Slagwerk', 6.5, 11, 12.4, 22.8, { surface: 'parquet', colors: ['#c98f52'], wall: '#8e2f3a', hello: '🔨 De slagwerkkamer!<small>Alles waar je op kunt slaan. Durf jij de gong?</small>' });
  const choir = f.room('Koor', 12.4, 11, 18, 22.8, { surface: 'lino', colors: GREY, wall: '#cdeee6', lesson: 'koorles', shouts: ['Ho! Wij zingen hier!', 'Je zingt vals!', 'Eruit! Dit is de koorles!'] });
  const foyer = f.room('Foyer KLOS', 32, 0.5, 57, 8, { surface: 'concrete', colors: ['#bfc0c4'], wall: '#f6f3ea', panel: YELLOW, hello: '🥤 Foyer KLOS!<small>Neem iets lekkers. De bel gaat als de voorstelling begint.</small>' });
  const gallery = f.room('De Witte Ezel', 57, 0.5, 82, 7.5, { surface: 'planks', colors: ['#e3c9a0'], wall: '#ffffff', hello: '🖼️ Galerie De Witte Ezel.<small>En ja hoor, er staat een echte witte ezel!</small>' });
  const gang = f.room('Theatergang', 32, 8, 36, 17.4, { ...HALL, colors: ['#6a3040'], surface: 'carpet', wall: '#8e1f33', plan: '#c9a0a8' });
  const wc = f.room('Toiletten', 32, 17.4, 36, 22.8, { signAt: [2.4, -0.75], surface: 'tiles', colors: ['#dfeaf2'], wall: '#7fb2dd', windows: false });
  const theatre = f.room('Theater', 36, 8, 50.2, 22.8, { surface: 'carpet', colors: ['#3a2f3c', 'rgba(255,255,255,0.07)'], wall: '#22202a', windows: false, plan: '#c9535f', hello: '🎭 Het theater! 118 stoelen en een echt podium.<small>Klim op het podium om op te treden.</small>' });
  const dressing = f.room('Kleedkamer', 50.2, 8, 57, 15.4, { signAt: [6.4, -0.65], surface: 'lino', colors: ['#e6cfd8'], wall: '#f7a8c4', windows: false, hello: '💄 De kleedkamer.<small>Verkleed je en loop zo het podium op!</small>' });
  const behind = f.room('Achter het toneel', 50.2, 15.4, 57, 22.8, { signAt: [4.1, -0.75], surface: 'stage', colors: ['#5a4234'], wall: '#4a4250', windows: false });
  const studio = f.room('Dansstudio', 57, 7.5, 66.5, 22.8, { surface: 'planks', colors: ['#e6c08a'], wall: '#2c2935', windows: false, hello: '💃 Studio 1.2, met een spiegelwand.<small>Druk op DANSEN en volg de witte tegel.</small>' });
  const ballet = f.room('Ballet', 66.5, 7.5, 77.5, 22.8, { surface: 'planks', colors: ['#edd3a8'], wall: '#f7d3dc', lesson: 'balletles', shouts: ['Schoenen uit! Of nee: eruit!', 'Wij dansen hier!', 'Jij hebt geen tutu aan!'] });
  f.passage(18, 9.4, 'v', 3);
  f.door(6.5, 9.4, 'v', 1.9, { color: BLUE });
  f.door(14.6, 7.8, 'h', 2, { color: '#ffd23f' });
  f.door(9.4, 11, 'h', 1.9, { color: '#e8c33f' });
  f.door(15.2, 11, 'h', 1.9, { color: '#e8c33f' });
  f.passage(32, 4.4, 'v', 5);
  f.passage(57, 5, 'v', 3.4);
  f.passage(34, 8, 'h', 3.4);
  f.door(34, 17.4, 'h', 1.8, { color: BLUE });
  f.door(36, 16, 'v', 2.4, { kind: 'double', color: '#8e1f33' });
  f.door(50.2, 12.4, 'v', 1.9, { color: '#8e1f33' });
  f.door(53.6, 8, 'h', 1.9, { color: '#e8c33f' });
  f.door(53.6, 15.4, 'h', 1.9, { color: '#7b8494' });
  f.door(60.4, 7.5, 'h', 2, { color: '#e8c33f' });
  f.door(71, 7.5, 'h', 2, { color: '#e8c33f' });
  f.door(79.8, 7.5, 'h', 2, { color: BLUE });

  // Your drum room: a real kit on a rug, and the yellow stool
  f.hang(drums, 5.6, 5, board('BOEM  TSJAK! 🥁', 5));
  f.hang(drums, 11.4, 2.4, poster(2, '#ffe08a', '🥁', 'ROCK!'));
  const [dx, dy] = [drums.x + 5.4, drums.y + 5];
  drums.chair = { x: dx, y: dy - 1.15, a: Math.PI / 2 };
  f.add(
    rug(dx, dy - 0.1, 6, 4.4, { round: true, color: '#8e3b2f', edge: '#e3b96a', pattern: 'rings', second: '#c9774a' }),
    {
      x: dx, y: dy, boxes: [[-0.6, -0.2, 1.2, 1.1], [-1.9, -0.8, 0.9, 1], [1, -0.8, 0.9, 1]], reach: 3,
      paint(ctx) {
        for (const [u, v, r, c, hoop] of [[0, 0.45, 0.68, '#e8443a', 1], [-1.05, -0.35, 0.42, '#ffffff', 1], [1.15, -0.3, 0.48, '#e8443a', 1], [-0.42, -0.12, 0.34, '#e8443a', 1], [0.42, -0.12, 0.34, '#e8443a', 1], [-1.6, -0.75, 0.44, '#ffd23f', 0], [-1.35, 0.5, 0.55, '#ffd23f', 0], [1.5, 0.55, 0.55, '#ffd23f', 0]]) {
          disc(ctx, u + 0.06, v + 0.12, r, 'rgba(30,15,30,0.25)', 0);
          disc(ctx, u, v, r, c, 0.07);
          if (hoop) disc(ctx, u, v, r * 0.76, '#fbf6ea', 0.03);
          else disc(ctx, u, v, r * 0.2, '#c98f2a', 0.03);
        }
      }
    },
    { x: drums.chair.x, y: drums.chair.y, reach: 1.2, draw(ctx, b) { disc(ctx, 0, 0, 0.5 + Math.sin(b.time * 4) * 0.06, 'rgba(255,210,63,0.45)', 0); disc(ctx, 0, 0, 0.36, '#ffd23f', 0.06); } },
    ...[[10.6, 5], [12.2, 6.4]].map(([u, v], i) => instrument(drums.x + u, drums.y + v, { icon: '🪘', label: 'TROMMEL', notes: i ? ['floor', 'tom2'] : ['tom1', 'tom2', 'tom1', 'floor'], size: 1.4 })),
    speaker(drums.x + 1, drums.y + 2.4, 1.3), plant(drums.right - 0.9, drums.y + 2.1, 1.1, 'palm'), sofa(drums.x + 2, drums.bottom - 0.9, 2.6, 's', { color: '#2a3f74' }), lamps(drums, 2)
  );
  f.greet(new Teacher(drums, { x: drums.x + 9.6, y: drums.y + 3, stroll: 0.8, look: { shirt: '#2f8f3a', hair: '#3b2414' } }));

  // Percussion: a gong, a long marimba on the floor, and drums
  f.add(
    gong(beat.x + 2, beat.y + 3.4), instrument(beat.x + 5.2, beat.y + 3.2, { icon: '🪘', label: 'TROMMEL', notes: ['floor', 'tom2', 'tom1'], size: 1.6 }), instrument(beat.x + 1.4, beat.y + 7, { icon: '🔔', label: 'BEL', notes: [88, 91, 95, 100], long: 1.2 }),
    instrument(beat.x + 5.6, beat.y + 7, { icon: '🥁', label: 'ROFFEL', notes: ['snare', 'snare', 'kick', 'crash'], size: 1.5 }), floorPiano(beat.cx, beat.bottom - 2, 8, 0.78, 2.4), lamps(beat, 1)
  );
  f.greet(new Stander({ x: beat.cx + 0.4, y: beat.y + 9.4, a: -1.6, look: { shirt: '#ffb52e', hair: '#1d1d1d' }, says: ['Sla maar zo hard als je kunt!', 'Loop over de marimba: elke toets klinkt.', 'De gong voel je in je buik!'] }));

  // The choir stands in three rows
  f.hang(choir, 5.55, 2.1, board('do re mi', 2.1, 'white'));
  choir.staff = 'De koorleidster';
  f.greet(new Teacher(choir, { x: choir.x + 4.4, y: choir.y + 3, stroll: 0.8, look: { shirt: '#e0559a', hair: '#5a3218', longHair: true } }));
  for (let j = 0; j < 3; j++) f.add({ x: choir.cx, y: choir.y + 7.4 + j * 1.7, reach: 3.4, layer: 'floor', paint: (ctx) => slab(ctx, -2.6, -0.6, 5.2, 1.25, 0.08, ['#d9a45f', '#c98f4a', '#b97f3c'][j], 0.06) });
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) f.greet(new Sitter({ x: choir.cx - 1.9 + i * 1.27, y: choir.y + 7.4 + j * 1.7, a: -Math.PI / 2, look: someone(640 + j * 7 + i), icon: (i + j) % 3 === 0 ? '🎵' : null, teacher: choir.teacher }));
  f.add(piano(choir.x + 1.5, choir.y + 4.6, Math.PI / 2, '#1d1a24'));

  // The long foyer along the high windows, with the white bar and the pink wall
  f.add(
    {
      ...counter(foyer.x + 21, foyer.y + 3, 7, 1.2, { top: '#ffffff', front: '#f6f3ea', on: [['🥤', -2.8, -0.2], ['🧁', -1.5, -0.2], ['🍿', -0.2, -0.2], ['🍟', 1.1, -0.2], ['🍦', 2.4, -0.2]] }),
      update(dt, b) {
        if (b.act || Math.abs(b.me.x - this.x) > 4 || Math.abs(b.me.y - this.y - 1.4) > 1.4) return;
        b.offer([['🍿', 'POPCORN', 'popcorn voor de voorstelling'], ['🍦', 'IJSJE', 'een ijsje'], ['🥤', 'LIMONADE', 'limonade'], ['🧁', 'CAKEJE', 'een cakeje']].map(([icon, label, name]) => ({ icon, label, run: () => b.eat(icon, name) })));
      }
    },
    ...[18.4, 20, 21.6, 23.2].map((u) => ({ x: foyer.x + u, y: foyer.y + 4.5, reach: 0.6, paint: (ctx) => disc(ctx, 0, 0, 0.3, '#46b84f', 0.06) })),
    ...[3.4, 8.4, 13.4].flatMap((u, i) => tableSet(foyer.x + u, foyer.y + 3.2, 2.2, 1.4, { round: true, west: 1, e: 1, s: 1, chairs: '#ffd23f', color: '#3f7fd0', on: [[['☕', '🥤', '🍰'][i], 0, -0.1]] })),
    sofa(foyer.x + 27.4, foyer.y + 3.6, 2.8, 'e', { color: '#22305c' }), ...iron(f, [[37, 7], [44, 7], [51, 7]]), theatreSign(foyer.x + 0.9 + 0.2, foyer.y + 4.4), lamps(foyer, 3), plant(foyer.right - 0.9, foyer.y + 2.1, 1.2, 'palm')
  );
  f.greet(
    new Stander({ x: foyer.x + 21, y: foyer.y + 1.9, a: Math.PI / 2, look: { shirt: '#ff6fae', hair: '#1d1d1d', longHair: true }, icon: '🥤', says: ['Welkom bij KLOS!', 'Popcorn voor de voorstelling?', 'De ezel in de galerie eet alles op, hoor.'] }),
    ...[[1.98, 3.2, 0], [9.82, 3.2, Math.PI], [11.98, 3.2, 0], [13.4, 4.22, -Math.PI / 2]].map(([u, v, a], i) => new Sitter({ x: foyer.x + u, y: foyer.y + v, a, size: i % 2 ? CHILD : ADULT, look: someone(680 + i * 3), icon: i === 1 ? '😋' : null }))
  );

  // The gallery with the donkey
  for (const [u, color, icon] of [[3.6, '#fff1c9', '🌻'], [9.6, '#cfe6fb', '🌉'], [13.4, '#f7d3dc', '🧀'], [21, '#d5f0c9', '🫏'], [27, '#e3d3ff', '🌙']]) f.hang(gallery, u, 2.2, painting(2.2, (ctx) => {
    ctx.fillStyle = color;
    ctx.fillRect(-1.1, -1, 2.2, 2);
    text(ctx, icon, 0, 0.02, 0.6);
  }));
  f.add(
    donkey(gallery.x + 12, gallery.y + 5), rug(gallery.x + 12, gallery.y + 5, 4.4, 2.6, { color: '#8e1f33', edge: '#e3b96a' }), easel(gallery.x + 18, gallery.y + 4, 4), easel(gallery.x + 21, gallery.y + 4, 2),
    ...[[7, '🗿'], [24.6, '🏺'], [1.6, '🦢']].map(([u, icon]) => ({ x: gallery.x + u, y: gallery.y + 3.2, box: [1.1, 1], reach: 1.6, paint(ctx) { slab(ctx, -0.55, -0.4, 1.1, 1, 0.05, '#ffffff', 0.06); text(ctx, icon, 0, -0.45, 1.3); } })), lamps(gallery, 3, 'rgba(255,255,240,0.22)')
  );
  f.greet(
    new Stander({ x: gallery.x + 15.4, y: gallery.y + 3.2, a: 1.9, look: { shirt: '#f2f2f2', hair: '#8d8d8d', longHair: true }, icon: '🎨', says: ['Dit is onze witte ezel. Je mag erop rijden!', 'Een ezel is ook een ding om op te schilderen.', 'Schilder zelf ook iets!'] }),
    new Stander({ x: gallery.x + 4, y: gallery.y + 3, a: -Math.PI / 2, look: someone(700), icon: '🤔' })
  );

  // The theatre: the stage in the north, 118 seats on a slope in the south, and the control desk
  const { floor: boards, cloth, curtain, show } = theatreStage(theatre, theatre.cx, theatre.y + 8.8, 10.2, 8.3);
  f.add(boards, cloth, curtain, speaker(theatre.x + 1.4, theatre.y + 3, 1.6), speaker(theatre.right - 1.4, theatre.y + 3, 1.6), pic(theatre.x + 1.6, theatre.y + 6, '🎻', 1.3));
  for (let j = 0; j < 5; j++) {
    const y = theatre.y + 10.9 + j * 1.42;
    f.add({ x: theatre.cx, y, reach: 9, layer: 'floor', paint(ctx) { ctx.fillStyle = `rgba(${150 + j * 16},${104 + j * 11},${62 + j * 6},1)`; ctx.fillRect(-6.9, -0.62, 13.8, 1.4); ctx.fillStyle = 'rgba(30,15,20,0.5)'; ctx.fillRect(-6.9, -0.66, 13.8, 0.07); } });
    for (let i = 0; i < 12; i++) {
      if (j === 3 && i > 4 && i < 7) continue; // where the technician sits
      const x = theatre.cx + (i - 5.5) * 1.02 + (i > 5 ? 0.5 : -0.5);
      f.add(chair(x, y, -Math.PI / 2, { color: '#2d2a35' }));
      if ((i * 7 + j * 5) % 4 > 0) f.greet(new Sitter({ x, y, a: -Math.PI / 2, size: (i + j) % 3 ? ADULT * 0.86 : CHILD, look: someone(720 + j * 17 + i) }));
    }
  }
  f.add(controlDesk(theatre.cx, theatre.y + 10.9 + 3 * 1.42 - 0.1, show));
  f.hang(gang, 2.4, 1, poster(0.9, '#ffd98a', '🎭'));
  f.add(plant(gang.x + 0.8, gang.bottom - 0.9, 1), bench(gang.x + 0.7, gang.y + 5, 0.7, 2.6, '#8e1f33'));
  f.add(toilets(wc.x + 1.3, wc.y + 1.25, 2, { wide: 1.5, deep: 1.3, color: BLUE }), sinks(wc.x + 1.5, wc.bottom - 0.6, 2));

  // Behind the scenes
  f.hang(dressing, 6.3, 2.6, (ctx) => {
    slab(ctx, -1.3, 0.06, 2.6, 0.92, 0.05, '#cfe8f2', 0.07);
    for (let i = 0; i < 7; i++) disc(ctx, -1.2 + i * 0.4, 0.08, 0.09, '#ffe98a', 0.02);
  });
  f.add(dressUp(dressing.x + 2.4, dressing.y + 5.8, ['🎩', '👑', '🦄', '🐸', '🤡', '🦸']), counter(dressing.x + 6.3, dressing.y + 1.9, 2.8, 0.7, { top: '#ffffff', front: '#e07aa0', on: [['💄', -0.8, -0.1, 0.4], ['🪮', 0, -0.1, 0.4], ['💋', 0.8, -0.1, 0.4]] }), ...[0, 1, 2].map((i) => pic(dressing.x + 4.8 + i * 1.2, dressing.bottom - 1, ['👗', '🥻', '👘'][i], 1.1)));
  f.greet(new Stander({ x: dressing.right - 1.2, y: dressing.y + 4.4, a: Math.PI, look: { shirt: '#e8443a', hair: '#ffd23f', longHair: true }, icon: '😰', says: ['Ik ben zo zenuwachtig!', 'Toi toi toi!', 'De deur links gaat naar het podium.'] }));
  f.hang(behind, 4, 3, poster(2.4, '#c9b8d9', '🤫', 'STIL!'));
  f.add(hoist(behind.x + 5.8, behind.y + 4), ...[[1.4, 4, '🌳'], [1.4, 6, '🏰'], [3, 7.4, '🌙']].map(([u, v, icon]) => pic(behind.x + u, behind.y + v, icon, 1.7, { r: 0.5 })), cupboard(behind.right - 2, behind.bottom - 0.8, 2.6, { color: '#5b6470', on: [['🔦', -0.6], ['🎭', 0.5]] }));

  // Studio 1.2: the mirrors, and the floor that lights up
  f.hang(studio, 7.6, 7, (ctx) => {
    slab(ctx, -3.5, 0.04, 7, 0.98, 0.04, '#cfe8f2', 0.07);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (const u of [-2.6, -0.4, 1.9]) ctx.beginPath(), ctx.moveTo(u, 0.95), ctx.lineTo(u + 0.5, 0.1), ctx.lineTo(u + 0.8, 0.1), ctx.lineTo(u + 0.3, 0.95), ctx.fill();
  }, { over: (ctx, b) => { ctx.translate(-(studio.x + 7.6), -(studio.y + 0.15)); drawMirrored(ctx, b, studio.y + 0.3, studio); } });
  f.add(danceFloor(studio.cx, studio.y + 10.6, 5, 5, 1.7), speaker(studio.x + 1, studio.y + 5.4, 1.2), speaker(studio.right - 1, studio.y + 5.4, 1.2), hanging(studio.cx, studio.y + 6.8, '🪩', 1.3), bench(studio.cx, studio.bottom - 0.7, 4));
  f.greet(...[[1.2, 8.6], [10.2, 9], [1.2, 13], [10.2, 13.4]].map(([u, v], i) => new Stander({ x: studio.x + u, y: studio.y + v, a: i % 2 ? Math.PI : 0, size: i ? CHILD : ADULT, look: someone(800 + i * 5), dances: true, says: i ? null : ['Vijf, zes, zeven, acht!', 'Volg de witte tegel!'], icon: i ? null : '💃' })));

  // Ballet
  f.hang(ballet, 9.3, 5, (ctx) => {
    slab(ctx, -2.5, 0.04, 5, 0.98, 0.04, '#cfe8f2', 0.07);
    ctx.fillStyle = '#b9763a';
    ctx.fillRect(-2.6, 0.72, 5.2, 0.1);
  });
  ballet.staff = 'De balletjuf';
  f.greet(new Teacher(ballet, { x: ballet.cx, y: ballet.y + 3.4, stroll: 2, look: { shirt: '#22202c', hair: '#6b4226', longHair: true } }));
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
    const [x, y] = [ballet.x + 2 + i * 3.05, ballet.y + 7 + j * 3.4];
    f.add({ x, y, reach: 1.2, draw(ctx, b) { ctx.globalAlpha = 0.85; disc(ctx, 0, 0, 0.78 + Math.sin(b.time * 2.5) * 0.04, ['#ffb0cb', '#ffd0de', '#f7a8c4'][j], 0.05); ctx.globalAlpha = 1; } });
    f.greet(new Stander({ x, y, a: -Math.PI / 2, size: CHILD, look: someone(820 + j * 9 + i, { longHair: true }), dances: true }));
  }
  f.add(grandPiano(ballet.right - 1.9, ballet.y + 3.4));

  // The landing
  f.add(sofa(hall.x + 2.6, hall.bottom - 0.9, 3.2, 's', { color: '#2a3f74' }), plant(hall.x + 5.8, hall.bottom - 0.9, 1.1, 'palm'), plant(hall.x + 0.9, hall.y + 2.2, 1.2), words(hall.x + 3.6, hall.y + 11, '⬅️ 🥁', 0.8, INK), words(hall.right - 3, hall.y + 4.7, '🎭 ➡️', 0.8, INK), rug(hall.x + 9, hall.y + 9, 5, 4.4, { round: true, color: '#2f6fb0', edge: '#ffe9b0', pattern: 'rings', second: 'rgba(255,255,255,0.3)' }), grandPiano(hall.x + 9, hall.y + 8.6),
    instrument(hall.x + 9, hall.y + 10.6, { icon: '🎹', label: 'SPEEL', solid: 0.01, notes: [60, 64, 67, 72, 71, 67, 65, 69, 72, 74, 72, 67], paint: (ctx) => slab(ctx, -0.8, -0.3, 1.6, 0.6, 0.12, '#22202c', 0.06) }), ...iron(f, [[19.4, 7], [31, 13]]), lamps(hall, 2));
  f.hang(hall, 8, 6, bunting(6));
  f.hang(lane, 3, 2, poster(1.7, '#a8dfff', '🎼'));
  visitors(f, 860, [at(hall, 8, 5), at(hall, 13, 25), at(foyer, 6, 7), at(foyer, 16, 7), at(foyer, 25, 7), at(gallery, 5, 6), at(gallery, 24, 6), at(gang, 3, 4), at(lane, 6, 2.4)], 5, ['De voorstelling begint zo!', 'Zag je die ezel?', 'Popcorn!', 'Ik ga ballet doen.', 'Jij kunt vast goed drummen.']);

  f.treasures = [[drums.x + 1, drums.y + 5], [beat.x + 1, beat.y + 10.4], [theatre.right - 1, theatre.bottom - 1], [behind.x + 4.6, behind.bottom - 1.2], [gallery.right - 1, gallery.y + 5.4]];
  return { f, gallery };
}

// ---------- The second floor: making things, magic and the web of threads ----------

function secondFloor(gallery) {
  const f = new Floor({ ...LOOK, name: 'tweede verdieping', short: '2', ground: 'below' });
  const { hall } = frame(f, 2);
  const laneW = f.room('Gang', 6.5, 7.5, 18, 11, { ...HALL });
  const lane = f.room('Gang', 32, 7.5, 77.5, 11, { ...HALL });
  const sewing = f.room('Kostuumatelier', 6.5, 0.5, 18, 7.5, { surface: 'planks', colors: ['#dcb27a'], wall: '#ffe2b8', hello: '🧵 Het kostuumatelier.<small>Hier maken ze de kleren voor het theater. Pas eens iets!</small>' });
  const youth = f.room('Jeugdtheater', 6.5, 11, 18, 22.8, { surface: 'stage', colors: ['#9a6a44'], wall: '#5b3f8c', lesson: 'de toneelrepetitie', shouts: ['Cut! Wie loopt daar door het beeld?', 'Jij staat niet in het script!', 'Wij repeteren hier!'] });
  const paint = f.room('Schildersatelier', 32, 0.5, 43.6, 7.5, { surface: 'oldplanks', colors: ['#d9c3a0'], wall: '#ffffff', hello: '🎨 Het schildersatelier.<small>Kies een ezel en maak een schilderij.</small>' });
  const clay = f.room('Keramiek', 43.6, 0.5, 52, 7.5, { surface: 'tiles', colors: ['#e6d9c6'], wall: '#cfe3d3', hello: '🏺 De kleikamer.' });
  const magic = f.room('Zaal 2.4', 52, 0.5, 63.4, 7.5, { surface: 'carpet', colors: ['#3f3470', 'rgba(255,230,120,0.22)'], wall: '#2a2150', hello: '🪄 Zaal 2.4: vandaag een goochelaar!<small>Durf jij in de verdwijnkast?</small>' });
  const wc = f.room('Toiletten', 63.4, 0.5, 68.6, 7.5, { surface: 'tiles', colors: ['#dfeaf2'], wall: '#7fb2dd', windows: false });
  const cinema = f.room('Filmzaaltje', 68.6, 0.5, 82, 7.5, { surface: 'carpet', colors: ['#6a2438'], wall: '#33202e', windows: false, dark: 0.45, lights: () => [[cinema.x + 8, cinema.y + 2.4, 6, 'rgba(180,220,255,0.18)']], hello: '🎬 Het filmzaaltje.<small>Ga zitten en kijk een tekenfilm.</small>' });
  const musical = f.room('Musical', 32, 11, 42, 22.8, { surface: 'planks', colors: ['#d9a566'], wall: '#f9cfe9', lesson: 'de musicalles', shouts: ['Stop de muziek!', 'Dit is de musicalles!', 'Jij hoort niet in dit lied!'] });
  const web = f.room('Garenweb', 42, 11, 63.4, 22.8, { surface: 'lino', colors: ['#3a3f58', 'rgba(255,255,255,0.12)'], wall: '#22263c', windows: false, plan: '#e58a8a', hello: '🧵 Het Garenweb!<small>Kom jij bij de gouden klos zonder een draad te raken?</small>' });
  const circus = f.room('Acrobatiek', 63.4, 11, 77.5, 22.8, { surface: 'rubber', colors: ['#3f7fb0', '#5592c0'], wall: '#ffd98a', hello: '🤸 Springen en slingeren!' });
  f.passage(18, 9.25, 'v', 3);
  f.passage(32, 9.25, 'v', 3);
  f.door(6.5, 9.25, 'v', 1.9, { color: BLUE });
  f.door(77.5, 9.25, 'v', 1.9, { color: BLUE });
  for (const x of [12, 38, 48, 57.6, 75]) f.door(x, 7.5, 'h', 1.9, { color: '#e8c33f' });
  f.door(66, 7.5, 'h', 1.8, { color: BLUE });
  f.door(12, 11, 'h', 1.9, { color: '#e8c33f' });
  f.door(37, 11, 'h', 1.9, { color: '#e8c33f' });
  f.door(44.4, 11, 'h', 2.2, { color: '#e8443a' });
  f.door(70, 11, 'h', 2.4, { kind: 'double', color: '#e8c33f' });

  // Costumes
  f.hang(sewing, 5, 6, (ctx) => ['👗', '🥻', '👘', '🧥', '🦺', '👔', '🥼'].forEach((t, i) => text(ctx, t, -2.5 + i * 0.84, 0.55, 0.9)));
  f.add(
    dressUp(sewing.x + 2.4, sewing.y + 5.6, ['🎩', '👑', '🧙', '🏴‍☠️', '🤠', '🧚']), ...tableSet(sewing.x + 7, sewing.y + 4.8, 3.6, 1.5, { n: 0, s: 3, chairs: '#e8743a', on: [['🧵', -1.2, 0], ['✂️', -0.3, -0.1], ['👖', 0.5, 0, 0.7], ['🪡', 1.3, 0]] }),
    ...[['🔴', '#e8443a', 10.6], ['🔵', '#2f6fd0', 11.9], ['🟡', '#f5c22e', 13.1]].map(([icon, color, u]) => ({
      x: sewing.x + u, y: sewing.y + 3.4, r: 0.4, reach: 1.2,
      paint(ctx) { slab(ctx, -0.4, -0.55, 0.8, 1.1, 0.2, color, 0.06); text(ctx, '🧵', 0, 0, 0.5); },
      spot: { r: 1.6, icon, label: 'VERF JE TRUI', run(b) { b.outfit.shirt = color; b.events.sound.swish(); b.burst(b.me.x, b.me.y, { n: 14, color, speed: 3 }); } }
    })), lamps(sewing, 2)
  );
  f.greet(new Stander({ x: sewing.x + 7, y: sewing.y + 3.2, a: Math.PI / 2, look: { shirt: '#ffb52e', hair: '#c9c2b8', longHair: true }, icon: '🪡', says: ['Hou stil, ik meet je op.', 'Vroeger spon men hier het garen, nu naaien wij ermee!', 'Welke kleur wil jij?'] }));

  // The youth theatre with a cardboard castle
  f.hang(youth, 2.9, 4.6, board('DE DRAAK VAN GOUDA', 4.6));
  youth.staff = 'De regisseur';
  f.greet(new Teacher(youth, { x: youth.x + 3, y: youth.y + 4.4, stroll: 1, look: { shirt: '#22202c', hair: '#a3522a' } }));
  f.add(
    { x: youth.x + 8, y: youth.y + 9.6, box: [5.6, 1.6], reach: 4, paint(ctx) {
      for (const s of [-2.3, 0, 2.3]) slab(ctx, s - 0.7, -1.9, 1.4, 2.6, 0.05, '#c9c2d9', 0.08), [0, 1, 2].forEach((i) => slab(ctx, s - 0.7 + i * 0.5, -2.2, 0.36, 0.4, 0.03, '#c9c2d9', 0.06));
      slab(ctx, -2.6, -0.9, 5.2, 1.6, 0.05, '#dcd6e8', 0.08);
      slab(ctx, -0.55, -0.3, 1.1, 1, 0.4, '#5a3524', 0.06);
      text(ctx, '🚩', -2.2, -2.5, 0.7);
      text(ctx, '🚩', 2.4, -2.5, 0.7);
    } }, pic(youth.x + 2.6, youth.y + 10.6, '🌲', 2, { r: 0.4 }), pic(youth.x + 12.4, youth.y + 7, '🌲', 2, { r: 0.4 })
  );
  f.greet(...[['🐉', 5.4, 6.8], ['👸', 9.6, 6.6], ['⚔️', 7.6, 5.4], ['🧙', 11, 11.6]].map(([icon, u, v], i) => new Stander({ x: youth.x + u, y: youth.y + v, a: i * 1.6, size: CHILD, look: someone(900 + i * 3), icon, dances: i === 0 })));

  // Painting and clay
  f.add(...[1.8, 4.6, 7.4, 10.2, 12.6].map((u, i) => easel(paint.x + u, paint.y + 3.4, i)), pic(paint.x + 6.2, paint.y + 6.4, '🍎', 0.8, { r: 0.3 }), table(paint.x + 6.2, paint.y + 6.6, 1.6, 1, { on: [['🍎', -0.4, -0.1], ['🍐', 0.1, -0.1], ['🍇', 0.5, 0]] }), lamps(paint, 2));
  f.hang(paint, 7, 5, drawings(6, 4));
  f.greet(...[4.6, 10.2].map((u, i) => new Stander({ x: paint.x + u + 0.9, y: paint.y + 4.6, a: -2, size: i ? CHILD : ADULT, look: someone(920 + i), icon: '🖌️', says: ['Mooi hè?', 'Een beetje meer blauw…', 'Dit wordt een kaas. Of een maan.'] })));
  const wheel = (u) => ({
    x: clay.x + u, y: clay.y + 4, r: 0.7, reach: 1.6, form: 0, spin: 0,
    paint: (ctx) => { disc(ctx, 0.1, 0.14, 0.82, 'rgba(30,15,30,0.22)', 0); disc(ctx, 0, 0, 0.8, '#8d97a6', 0.07); },
    update(dt) { this.spin = Math.max(0, this.spin - dt * 0.6); },
    draw(ctx, b) {
      ctx.rotate(this.spin > 0 ? b.time * 9 : 0);
      if (this.spin > 0 || !this.form) disc(ctx, 0.04, 0, 0.42, '#b8734a', 0.05), disc(ctx, 0.04, 0, 0.2 + this.spin * 0.12, '#8a5030', 0.03);
      else text(ctx, ['🏺', '🍵', '🫖', '🥣', '🧀'][this.form % 5], 0, 0, 0.95);
    },
    spot: { r: 2, icon: '🏺', label: 'KLEIEN', run(b, t) { t.form++; t.spin = 1; b.events.sound.robot(); b.burst(t.x, t.y, { n: 8, color: '#b8734a', speed: 2, size: 0.35 }); } }
  });
  f.add(wheel(2.2), wheel(5), bookcase(clay.x + 8.4, clay.y + 1.7, 2.4, { seed: 91 }), pic(clay.right - 1, clay.bottom - 1.6, '🔥', 1, { r: 0.4 }), sinks(clay.x + 7.6, clay.bottom - 0.6, 2), lamps(clay, 1));
  f.greet(new Stander({ x: clay.x + 7, y: clay.y + 4, a: Math.PI, look: { shirt: '#8a5030', hair: '#e8b04a', longHair: true }, says: ['Laat de schijf maar draaien!', 'Gouda was vroeger beroemd om zijn aardewerk.'] }));

  // The magician; one cabinet here, the other in the gallery
  f.add(
    { x: magic.x + 4.6, y: magic.y + 3.4, reach: 4.5, layer: 'floor', paint(ctx) { slab(ctx, -4, -2, 8, 3.6, 0.15, '#7a4ac0', 0.08); for (let i = 0; i < 8; i++) disc(ctx, -3.5 + i, 1.4, 0.12, '#ffe98a', 0.02); } },
    magicHat(magic.x + 3, magic.y + 3.8), cabinet(magic.x + 6.6, magic.y + 3, { level: 1, x: gallery.right - 3.4, y: gallery.y + 5 }),
    ...[0, 1, 2, 3].map((i) => chair(magic.x + 2 + i * 1.5, magic.y + 6.7, -Math.PI / 2, { color: '#ffd23f' })), hanging(magic.x + 11, magic.y + 4, '🌟', 1), lamps(magic, 1, 'rgba(200,160,255,0.25)')
  );
  f.greet(
    new Stander({ x: magic.x + 1.4, y: magic.y + 3.2, a: 0.9, look: { shirt: '#22202c', hair: '#1d1d1d' }, icon: '🎩', says: ['Ik ben de Grote Garini!', 'Zwaai met de toverstok bij de hoed!', 'Wie in de kast stapt, verdwijnt…'] }),
    ...[0, 2, 3].map((i) => new Sitter({ x: magic.x + 2 + i * 1.5, y: magic.y + 6.7, a: -Math.PI / 2, look: someone(940 + i), icon: i === 2 ? '😮' : null }))
  );
  f.add(toilets(wc.x + 1.5, wc.y + 1.25, 3, { wide: 1.55, deep: 1.6, color: BLUE }), sinks(wc.x + 1.6, wc.bottom - 0.6, 2));

  // Cartoons
  f.add(film(cinema.x + 8, cinema.y + 2, 9, 2.8), { x: cinema.x + 8, y: cinema.y + 1.2, box: [9, 2], reach: 1 });
  for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) {
    const [x, y] = [cinema.x + 4 + i * 1.6, cinema.y + 5 + j * 1.6];
    if (i === 3 && j === 0) f.add(chair(x, y, -Math.PI / 2, { color: '#ffd23f' }), seat(x, y, -Math.PI / 2, { icon: '🍿', label: 'KIJKEN', icon2: '😆', say: '🎬 De kat zit achter de muis aan, en de hond achter de kat!', out: [x, y + 0.8] }));
    else {
      f.add(chair(x, y, -Math.PI / 2, { color: '#c8443a' }));
      if ((i + j * 2) % 3) f.greet(new Sitter({ x, y, a: -Math.PI / 2, look: someone(960 + i + j * 8), icon: i === 1 ? '😂' : null }));
    }
  }

  // Musical
  f.hang(musical, 2.6, 3.8, board('LA LA LA!', 3.8));
  musical.staff = 'De zanglerares';
  f.greet(new Teacher(musical, { x: musical.x + 5, y: musical.y + 3, stroll: 1.8, look: { shirt: '#b05ce8', hair: '#e8443a', longHair: true } }));
  f.greet(...Array.from({ length: 8 }, (_, i) => new Stander({ x: musical.x + 2.2 + (i % 4) * 2.5, y: musical.y + 7 + Math.floor(i / 4) * 3, a: -Math.PI / 2, size: CHILD, look: someone(980 + i * 3), dances: true, icon: i % 3 ? null : '🎶' })));
  f.add(piano(musical.right - 0.8, musical.y + 5, -Math.PI / 2), speaker(musical.x + 1, musical.y + 2.4, 1.2));

  // The web, from left to right
  const threads = [
    { kind: 'blink', x: 5 }, { kind: 'gate', x: 7.6 }, { kind: 'gate', x: 10.2, p: 2.6 }, { kind: 'spin', x: 14, r: 2.6, y: -3 }, { kind: 'spin', x: 14, r: 2.6, y: 3, pace: -1 }, { kind: 'blink', x: 17.6, p: 1 },
    { kind: 'blink', x: 19.4, p: 3 }, { kind: 'gate', x: 21.6, pace: 1.3 }
  ];
  f.add(yarnWeb(web, threads));
  f.hang(web, 13, 6, board('GARENWEB  🧵', 6, 'digi'));

  // Trampolines and a rope
  f.add(
    ...[[2.6, 4, '#e8443a'], [5.8, 4, '#ffd23f'], [9, 4, '#46b84f'], [12.2, 4, '#b05ce8']].map(([u, v, c]) => trampoline(circus.x + u, circus.y + v, 1.25, c)), rope(circus.x + 3, circus.x + 13, circus.y + 8),
    { x: circus.x + 8, y: circus.y + 8.2, reach: 5, layer: 'floor', paint(ctx) { slab(ctx, -3.8, -1.3, 7.6, 2.6, 0.2, '#e8443a', 0.07); slab(ctx, -3.6, -1.1, 7.2, 2.2, 0.15, '#f06a5c', 0.03); } },
    beanbag(circus.right - 1.2, circus.bottom - 1.2, '#46b84f'), beanbag(circus.right - 2.8, circus.bottom - 1, '#ffd23f'), lamps(circus, 2)
  );
  f.hang(circus, 12.6, 5.6, bunting(5.6));
  f.greet(
    new Stander({ x: circus.x + 15, y: circus.y + 6, a: 2.6, look: { shirt: '#e8443a', hair: '#1d1d1d' }, icon: '🤸', says: ['Van trampoline naar trampoline!', 'Pak het touw en slinger naar de overkant!'] }),
    ...[0, 1].map((i) => new Stander({ x: circus.x + 5 + i * 5, y: circus.y + 11.6, a: -1.2, size: CHILD, look: someone(1010 + i), icon: i ? '🤹' : null, dances: true }))
  );

  f.add(
    ...iron(f, [[41, 10.3], [51, 10.3], [61, 10.3], [73, 10.3], [19.4, 7], [31, 13]]), plant(hall.x + 0.9, hall.y + 2.2, 1.2, 'palm'), sofa(hall.x + 2.6, hall.bottom - 0.9, 3.2, 's', { color: '#2a3f74' }), pic(hall.x + 13, hall.y + 3.2, '🧶', 2.2, { r: 0.7 }),
    instrument(hall.x + 7.6, hall.y + 4, { icon: '🔔', label: 'BEL', notes: [72, 76, 79, 84], long: 1.4, size: 1.8 }), lamps(hall, 2), lamps(lane, 4)
  );
  f.hang(hall, 8, 5, poster(4, '#ffc2d8', '🧵', 'WEB'));
  visitors(f, 1030, [at(hall, 8, 8), at(hall, 13, 25), at(lane, 8, 2.4), at(lane, 24, 2.4), at(lane, 42, 2.4), at(laneW, 7, 2.4), at(clay, 7, 6), at(circus, 14, 10)], 5, ['Ik raakte alle draden…', 'Waar is mijn penseel?', 'Boven kun je zweven!', 'De goochelaar heeft mijn broertje laten verdwijnen!']);

  f.treasures = [[sewing.right - 0.9, sewing.bottom - 1], [youth.x + 1, youth.bottom - 1], [paint.x + 1, paint.bottom - 1], [cinema.right - 1, cinema.bottom - 1], [circus.x + 1.2, circus.bottom - 1.2]];
  return { f, magic };
}

// ---------- The attic: lounge De Verdieping, and a cable car over the drop ----------

function attic() {
  const f = new Floor({ ...LOOK, name: 'zolder', short: '3', ground: 'below' });
  const { hall } = frame(f, 3);
  const wood = { surface: 'oldplanks', colors: ['#b98a5a'], wall: '#d98a5a', panel: '#a8452f' };
  const lounge = f.room('De Verdieping', 32, 0.5, 50, 22.8, { ...wood, surface: 'planks', colors: ['#c99a66'], edges: { e: 'rail' }, hello: '🛋️ Lounge De Verdieping!<small>Spelletjes, muziek, en een kabelbaan naar de klossenzolder.</small>' });
  const bridge = f.room('Loopbrug', 50, 18.6, 66, 21.4, { surface: 'deck', colors: ['#9aa3ad'], sign: false, edges: { n: 'rail', s: 'rail', e: false, w: false }, windows: false });
  const far = f.room('Klossenzolder', 66, 0.5, 82, 22.8, { ...wood, edges: { w: 'rail' }, hello: '🧵 De klossenzolder: hier liggen duizend klosjes!' });
  f.passage(32, 9.25, 'v', 3.4);
  f.passage(50, 20, 'v', 3);
  f.passage(66, 20, 'v', 3);
  f.wall(50, 0.5, 66, 0.5, 'outer');
  f.wall(50, 22.8, 66, 22.8, 'outer');

  // The drop: you look down into the old factory, with its steel trusses
  const [px, py] = f.at(50, 0.5);
  const [qx, qy] = f.at(66, 22.8);
  f.add({
    x: (px + qx) / 2, y: (py + qy) / 2, reach: 18, layer: 'ground',
    paint(ctx) {
      const [w, h] = [qx - px, qy - py];
      ctx.fillStyle = '#2b2233';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      slab(ctx, -w / 2 + 2, -h / 2 + 2.4, w - 4, h - 4.6, 0.1, '#4a3a44', 0);
      ctx.fillStyle = 'rgba(255,220,160,0.12)';
      for (let i = 0; i < 6; i++) ctx.fillRect(-w / 2 + 3 + i * 2.4, -h / 2 + 3, 1.4, h - 6);
      for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) {
        disc(ctx, -w / 2 + 3 + i * 1.65, -h / 2 + 5 + j * 4, 0.3, ['#8e4a4a', '#4a5f8e', '#4a8e5f', '#8e7a4a'][(i + j) % 4], 0);
        if (i % 3 === 1) disc(ctx, -w / 2 + 3.6 + i * 1.65, -h / 2 + 6.6 + j * 4, 0.2, '#c9b8a8', 0);
      }
      ctx.fillStyle = 'rgba(30,20,45,0.35)';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      // Trusses across
      for (const v of [-h * 0.36, -h * 0.02]) {
        for (const [c, l] of [[INK, 0.34], ['#7b8ea8', 0.2]]) {
          ctx.strokeStyle = c;
          ctx.lineWidth = l;
          ctx.beginPath();
          ctx.moveTo(-w / 2, v);
          ctx.lineTo(w / 2, v);
          ctx.moveTo(-w / 2, v + 1.5);
          for (let i = 0; i <= 12; i++) ctx.lineTo(-w / 2 + (i * w) / 12, v + (i % 2 ? 0 : 1.5));
          ctx.moveTo(-w / 2, v + 1.5);
          ctx.lineTo(w / 2, v + 1.5);
          ctx.stroke();
        }
      }
    }
  });
  const [ax, ay] = f.at(47.4, 6);
  const [bx, by] = f.at(68.8, 8);
  f.add(cableCar(ax, ay, bx, by), words(ax - 3.4, ay, 'KABELBAAN ➡️', 0.5, INK));

  f.hang(lounge, 4, 5, painting(4.6, (ctx) => {
    ctx.fillStyle = '#2a3f74';
    ctx.fillRect(-2.3, -1, 4.6, 2);
    ['🎷', '🎹', '🥁'].forEach((t, i) => text(ctx, t, -1.3 + i * 1.3, 0.02, 0.6));
  }));
  f.add(
    jukebox(lounge.x + 9.6, lounge.y + 2.4), tableFootball(lounge.x + 4.6, lounge.y + 6.4), tableTennis(lounge.x + 14, lounge.y + 15.4),
    ...[[2, 17.4, 'w', '#2a3f74'], [5.6, 17.4, 'e', '#e8743a']].map(([u, v, back, c]) => sofa(lounge.x + u, lounge.y + v, 3, back, { color: c })), table(lounge.x + 3.8, lounge.y + 17.4, 1.2, 1.8, { round: true, color: '#3f7fd0', on: [['♟️', 0, -0.2], ['🥤', 0, 0.4]] }), rug(lounge.x + 3.8, lounge.y + 17.4, 6.4, 4.6, { color: '#c8693f', edge: '#ffe9b0', pattern: 'stripes', second: 'rgba(255,255,255,0.25)' }),
    seat(lounge.x + 4, lounge.y + 21.4, -Math.PI / 2, { icon: '😴', label: 'LUIEREN', icon2: '💤', say: '😴 Lekker liggen in De Verdieping…', out: [lounge.x + 5.4, lounge.y + 20.6] }), beanbag(lounge.x + 4, lounge.y + 21.6, '#46b84f'), armchair(lounge.x + 16.8, lounge.y + 2.4, 'n', '#46b84f'),
    { ...counter(lounge.x + 13, lounge.y + 20.4, 5, 1.1, { top: '#ffffff', front: '#e8743a', on: [['🥤', -1.6, -0.1], ['🍕', -0.3, -0.1, 0.6], ['🍩', 1.2, -0.1]] }), update(dt, b) {
      if (b.act || Math.abs(b.me.x - this.x) > 3 || Math.abs(b.me.y - this.y + 1.2) > 1.3) return;
      b.offer([['🍕', 'PIZZA', 'een stuk pizza'], ['🍩', 'DONUT', 'een donut'], ['🥤', 'LIMONADE', 'limonade']].map(([icon, label, name]) => ({ icon, label, run: () => b.eat(icon, name) })));
    } }, ...iron(f, [[36, 11], [43, 11]]), lamps(lounge, 2, 'rgba(255,214,140,0.2)'), hanging(lounge.x + 9, lounge.y + 11, '🧶', 1.2), hanging(lounge.x + 13, lounge.y + 8, '💡', 0.8)
  );
  f.greet(
    new Stander({ x: lounge.x + 13, y: lounge.y + 21.6, a: -Math.PI / 2, look: { shirt: '#e8743a', hair: '#3b2414' }, icon: '🍕', says: ['Welkom in De Verdieping!', 'De kabelbaan gaat over het diepe gat. Hou je vast!', 'Terug kan ook over de brug.'] }),
    ...[[9, 5.4], [11.4, 5], [10.2, 6.6]].map(([u, v], i) => new Stander({ x: lounge.x + u, y: lounge.y + v, a: i * 2, size: i ? CHILD : ADULT, look: someone(1100 + i * 3), dances: true, icon: i ? null : '🕺' })),
    new Sitter({ x: lounge.x + 2, y: lounge.y + 16.8, a: 0, size: ADULT, look: someone(1110), icon: '🤔' }), new Sitter({ x: lounge.x + 5.6, y: lounge.y + 17.8, a: Math.PI, look: someone(1112) })
  );

  // A thousand spools
  const rack = (u, v, n) => ({
    x: far.x + u, y: far.y + v, box: [n * 0.62, 1.7], reach: n * 0.4 + 1.4,
    paint(ctx) {
      slab(ctx, -n * 0.31, -0.85, n * 0.62, 1.7, 0.06, '#8a5a34', 0.08);
      for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) disc(ctx, -n * 0.31 + 0.31 + i * 0.62, -0.55 + j * 0.54, 0.22, ['#e8443a', '#3586e8', '#46b84f', '#ffd23f', '#b05ce8', '#ff8a3d', '#ff6fae'][(i * 3 + j * 2 + n) % 7], 0.045), disc(ctx, -n * 0.31 + 0.31 + i * 0.62, -0.55 + j * 0.54, 0.07, '#f3e3c3', 0);
    }
  });
  f.add(rack(11, 5, 14), rack(6, 12.4, 14), rack(12.6, 16.6, 14), rack(6, 20.6, 10), pic(far.right - 1.6, far.y + 9.4, '🕸️', 1.8), pic(far.x + 2, far.y + 3, '🐈', 1, { spot: { r: 1.8, icon: '🐈', label: 'AAI', run(b) { b.events.sound.meow(); b.burst(b.me.x, b.me.y, { n: 6, icon: '❤️', speed: 2 }); } } }), lamps(far, 2, 'rgba(255,214,140,0.18)'));
  f.greet(new Stander({ x: far.x + 15.6, y: far.y + 13.6, a: 2.8, look: { shirt: '#7a4a2a', hair: '#d9d0c0' }, icon: '🧵', says: ['Ik tel de klosjes. 997, 998…', 'O nee, nu ben ik de tel kwijt!', 'In 1917 was hier brand. Gelukkig staat alles er nog.'] }));

  f.add(sofa(hall.x + 2.6, hall.bottom - 0.9, 3.2, 's', { color: '#e8743a' }), plant(hall.x + 0.9, hall.y + 2.2, 1.2), pic(hall.x + 13, hall.y + 3, '📦', 1.6, { r: 0.6 }), pic(hall.x + 14.6, hall.y + 3.2, '📦', 1.3, { r: 0.5 }), lamps(hall, 1), words(hall.x + 13, hall.y + 10.6, '🛋️ ➡️', 0.8, INK));
  f.hang(hall, 8, 4, drawings(5, 8));
  f.treasures = [[lounge.x + 1, lounge.y + 12], [bridge.cx, bridge.cy], [far.right - 1, far.y + 2.6], [far.x + 6, far.y + 16.4]];
  return f;
}

export function spinnerijPlan() {
  const { f, hall, entry } = groundFloor();
  const { f: first, gallery } = firstFloor();
  const { f: second, magic } = secondFloor(gallery);
  // The other cabinet stands in the gallery, at the far end
  first.add(cabinet(gallery.right - 3.4, gallery.y + 3, { level: 2, x: magic.x + 6.6, y: magic.y + 5.2 }));
  const at0 = (x, y) => f.at(x, y);
  const flight = (x, y, w, h, up, low) => ({ x: at0(x, y)[0], y: at0(x, y)[1], w: w * LOOK.scale, h: h * LOOK.scale, up, low, color: [205, 210, 218], rail: BLUE });
  const plan = {
    id: 'spinnerij', emoji: '🎵', name: 'Garenspinnerij', floors: [f, first, second, attic()],
    start: { level: 0, x: entry.cx, y: entry.y + 2.4, a: Math.PI / 2 },
    exit: { level: 0, x: entry.x, y: at0(0, -5)[1], w: entry.w, h: 4.2 * LOOK.scale },
    stairs: [
      flight(20.5, 13.4, 7, 2.1, 'e', 0), flight(20.5, 17.2, 7, 2.1, 'w', 1), flight(20.5, 13.4, 7, 2.1, 'e', 2),
      flight(2.7, 2.6, 1.8, 5, 'n', 0), flight(2.2, 12, 1.8, 5, 's', 1), flight(79.7, 9.8, 1.8, 5, 's', 0), flight(79.7, 16.4, 1.8, 5, 's', 1)
    ],
    words: {
      shouts: ['HÉ! Wij zijn aan het oefenen!', 'Je verstoort de muziek!', 'Eruit! Dit is jouw les niet!', 'Ssst! Naar je eigen les!'],
      welcome: 'Hoi drummer! Pak je stokken!', safe: 'O, jij hoort bij de drumles!', giveUp: 'Pff… niet meer doen, hè!', sign: 'jouw les'
    },
    treasure: { icon: '🧵', one: 'Garenklosje', many: 'garenklosjes', draw: spool }
  };
  addLift(plan, { x: 28.6, y: 17, w: 3, h: 3.2, side: 'w', levels: [0, 1, 2] });
  return plan;
}
