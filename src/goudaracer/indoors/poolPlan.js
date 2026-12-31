/**
 * The inside of the Groenhovenbad (2013). The shape is the real one, from the land register (BAG): 71 by 73 metres with the door in
 * the east. The layout follows the plan in the municipality's decision for the swimming pool: three halls with pools around a block
 * with the changing rooms, showers and toilets on the side of the pools, and a hall with the reception, the café and offices. The
 * pools have their real sizes: De Tobbe 33 by 25 metres with a stand, the Spaardersbad 25 by 15 with a diving pit and a 1 metre
 * board, the warm Trefkuil 16 by 10 with a floor that goes up and down, and outside 25 by 10 metres with rapids, a slide with loops
 * and two pools for toddlers. Which wall is where exactly is a guess: the building was made a little different from that plan.
 *
 * Coordinates are real metres from the north west corner, with the building turned straight.
 */

import { text } from '../interior.js';
import { Floor } from './floor.js';
import { ADULT, CHILD, Stander, Wanderer, Sitter, Teacher, someone } from './folk.js';
import {
  disc, slab, pic, words, rug, table, tableSet, sofa, plant, cupboard, counter, bench, computerDesk, lockers, board, poster, wallClock,
  coats, bunting, sinks, toilets, tree, bush, bikeRack, parkedCar, INK
} from './furniture.js';
import { Ball, Player, match, goal, slide, seat, dressUp, scoreboard } from './gadgets.js';
import { lamps, hanging } from './lesson.js';
import {
  rim, roundRim, ring, lappers, bather, divingBoard, diveRings, rapids, bubbles, bucket, fountain, movableFloor, cabins, stand, startBlocks,
  poolMicrophone, towel, parasol, underwater, pump, pipe, turboLever, duck
} from './poolThings.js';

const LOOK = {
  scale: 1, origin: [33, 6], width: 113, height: 83, brick: '#8d5a48', brickTop: '#a8705c', cut: '#dfe6ea', wallpaper: '#eaf6fa', trim: '#3f8fb5',
  frame: '#3f8fb5', fence: '#6a7a52', roof: '#8d98a3'
};
const TILES = { surface: 'tiles', colors: ['#efe7d4', 'rgba(120,100,70,0.16)'], wall: '#cfeaf5', panel: '#3fa7d8' };
const WET = { surface: 'tiles', colors: ['#d8eef0', 'rgba(60,110,120,0.18)'], wall: '#9fd6e8' };
const DRY = { surface: 'lino', colors: ['#d9dde0'], wall: '#f3f7f8' };
const WATER = { water: true, surface: 'water', edges: { all: false }, sign: false, outdoor: true };
const at = (room, u, v, more = {}) => ({ x: room.x + u, y: room.y + v, ...more });
/** In the halls you wear your swimming things: the rucksack stays in the locker */
const undress = (b) => (b.outfit.bag = null);
const dress = (b) => delete b.outfit.bag;

function visitors(f, seed, places, n, says, wet = false) {
  for (let i = 0; i < n; i++) {
    const p = places[(i * 2 + 1) % places.length];
    f.greet(new Wanderer({ x: p.x, y: p.y, places, size: i % 3 === 1 ? ADULT : CHILD, look: wet ? bather(seed + i * 13, { shirt: ['#f3c9a5', '#d9a071', '#8d5a3b', '#f7d7bd'][i % 4] }) : someone(seed + i * 13), says }));
  }
}

/** A pool where a lesson is going on, with a lifeguard on the side who comes after you */
function lesson(f, name, box, { lanes, each, down, floats, guard, hair, x, y, stroll, seed, color }) {
  const pool = f.room(name, ...box, { ...WATER, outdoor: false, colors: [color || '#3fb2e6'], lesson: name, staff: guard, shouts: ['HÉ! Hier is zwemles!', 'Uit het water, jij!', 'Dit is niet jouw badje!', 'Ho! Wij hebben les!'] });
  f.add(rim(pool, { lanes, down, name: `🏅 ${name}: les` }));
  const [u, v] = f.at(x, y);
  const teacher = f.greet(new Teacher(pool, { x: u, y: v, stroll, look: { shirt: '#e8443a', hair, longHair: guard === 'De badjuf', skin: '#e8443a' } }));
  f.greet(lappers(pool, teacher, { lanes, each, down, floats, seed }));
  return pool;
}

const machine = { turbo: false };

// ---------- The cellar ----------

function cellar() {
  const f = new Floor({ ...LOOK, name: 'kelder', short: '-1', ground: 'plain', groundColors: ['#5b4a40'] });
  const look = { surface: 'concrete', colors: ['#a9adb3'], wall: '#8d97a1', windows: false };
  const main = f.room('Techniekkelder', 5, 39.6, 43.5, 58, { ...look, edges: { n: 'glass' }, dark: 0.18, lights: (b) => [[b.me.x, b.me.y, 5, null]], hello: '⚙️ De techniekkelder!<small>Door het raam kijk je onder water in het grote bad. Kun jij de haai vinden?</small>' });
  f.add(underwater(main.cx, main.y, main.w, 9.4));
  const stairsAt = f.at(10.6, 48);
  f.add(
    pump(main.x + 13, main.y + 8, '#3f7fd0', machine), pump(main.x + 17, main.y + 8, '#46b84f', machine), pump(main.x + 21, main.y + 8, '#ff8a3d', machine), turboLever(main.x + 26, main.y + 7.6, machine),
    ...[0, 1, 2].map((i) => ({
      x: main.x + 31 + i * 2.9, y: main.y + 14.2, r: 1.25, reach: 2,
      paint(ctx) { disc(ctx, 0.15, 0.25, 1.35, 'rgba(30,15,30,0.3)', 0); disc(ctx, 0, 0, 1.3, '#cfd9df', 0.08); disc(ctx, 0, 0, 0.95, '#b9c6ce', 0.04); disc(ctx, 0, 0, 0.28, '#e8443a', 0.05); text(ctx, ['FILTER', 'ZAND', 'CHLOOR'][i], 0, 0.62, 0.32); }
    })),
    pipe(main.x + 13, main.y + 9, [[0, 0], [0, 3.2], [18, 3.2], [18, 4]], '#3f7fd0'), pipe(main.x + 17, main.y + 9, [[0, 0], [0, 2.2], [16.9, 2.2], [16.9, 4]], '#46b84f'), pipe(main.x + 21, main.y + 9, [[0, 0], [0, 1.2], [15.8, 1.2], [15.8, 4]], '#ff8a3d'),
    bench(main.x + 6, main.y + 3.2, 4), bench(main.x + 16, main.y + 3.2, 4), bench(main.x + 26, main.y + 3.2, 4), cupboard(main.x + 16, main.bottom - 0.8, 3, { color: '#5b6470', on: [['🔧', -0.8], ['🧰', 0], ['🔦', 0.8]] }), pic(main.x + 22, main.bottom - 1.2, '🛢️', 1.5, { r: 0.5 }), pic(main.x + 23.6, main.bottom - 1, '🛢️', 1.3, { r: 0.5 }), pic(main.x + 1.4, main.bottom - 1.2, '🧹', 1.3)
  );
  f.greet(
    new Stander({ x: main.x + 28.4, y: main.y + 9.4, a: 2.6, look: { shirt: '#3f6fa8', hair: '#8d8d8d' }, icon: '🔧', says: ['Hier maken wij het water schoon.', 'Met deze hendel gaat de glijbaan buiten op TURBO!', 'Een haai? Welnee. Die is van plastic… denk ik.', 'Het water van de Trefkuil is 30 graden!'] }),
    new Stander({ x: main.x + 11, y: main.y + 4.4, a: -Math.PI / 2, size: CHILD, look: someone(12), icon: '😮', says: ['Ik zie allemaal benen!', 'Een haai! Echt waar!'] })
  );
  f.treasures = [[main.right - 1, main.y + 2.4], [main.x + 27, main.bottom - 1]];
  return { f, stairsAt };
}

// ---------- The pools ----------

function groundFloor() {
  const f = new Floor({ ...LOOK, name: 'begane grond', short: '0', ground: 'grass', groundColors: ['#7fb65a'] });
  // Outside: the lawn around the west side, the square in front of the door
  const lawnLook = { outdoor: true, surface: 'grass', colors: ['#8cc665'], plan: '#a9cf8a', enter: undress };
  const lawn = f.room('Ligweide', -32, -5, 0, 76, { ...lawnLook, edges: { w: 'fence', n: 'fence', s: 'fence', e: false }, sign: false, hello: '🌞 De ligweide!<small>Met wildwaterbad, bubbels en een glijbaan met lussen.</small>' });
  f.room('Ligweide', 0, 43.3, 9.6, 76, { ...lawnLook, edges: { s: 'fence', w: false, n: false, e: false }, sign: false });
  f.room('Ligweide', 9.6, 57.9, 16.2, 76, { ...lawnLook, edges: { s: 'fence', e: 'fence', w: false, n: false }, sign: false });
  const square = f.room('Plein', 71.4, 10, 80, 48, { outdoor: true, closed: true, surface: 'paving', colors: ['#c4b5a4'], sign: false, plan: '#d5c9b9' });

  const tobbe = f.room('De Tobbe', 0, 0, 43.5, 43.3, { ...TILES, enter: undress, hello: '🏊 De Tobbe, het grote bad!<small>Doe mee met waterpolo. Maar bij Diploma C is les…</small>' });
  const saver = f.room('Spaardersbad', 16.2, 43.3, 43.5, 73.2, { ...TILES, enter: undress, hello: '🤿 Het Spaardersbad, met de duikplank!<small>Loop de plank op en kies een sprong.</small>' });
  const tech = f.room('Techniek', 9.6, 43.3, 16.2, 57.9, { surface: 'concrete', colors: ['#b5bac0'], wall: '#d5dbe0', hello: '🪜 Hier ga je naar de kelder.' });
  const toilet = f.room('Toiletten', 43.5, 3.4, 47.5, 13, { ...WET, windows: false });
  const showers = f.room('Douches', 43.5, 13, 47.5, 24, { ...WET, windows: false, enter: undress, hello: '🚿 Eerst douchen, dan zwemmen!' });
  const foot = f.room('Blotevoetengang', 43.5, 24, 47.5, 37.3, { ...WET, windows: false, sign: false, enter: undress });
  const change = f.room('Kleedkamers', 47.5, 3.4, 57, 24, { ...WET, colors: ['#e3edf0', 'rgba(60,110,120,0.18)'], windows: false, hello: '🩳 De kleedkamers.<small>Bij de kist kun je iets grappigs opzetten.</small>' });
  const cafe = f.room('Zwemcafé', 57, 3.4, 67.6, 24, { surface: 'planks', colors: ['#d8ae78'], wall: '#fff1d6', panel: '#ff8a3d', enter: dress, hello: '🍟 Het zwemcafé!<small>Zwemmen maakt hongerig.</small>' });
  const terrace = f.room('Terras', 47.5, -4.6, 67.6, 3.4, { outdoor: true, surface: 'deck', colors: ['#c9a070'], edges: { n: 'rail', e: 'rail', w: 'rail' }, plan: '#c9b68f' });
  const hall = f.room('Hal', 47.5, 24, 67.6, 37.3, { ...DRY, surface: 'checker', colors: ['#e9eef0', '#dbe5ea', 1.2], panel: '#3fa7d8', sign: false, enter: dress });
  const entry = f.room('Entree', 67.6, 27.2, 71.4, 34, { surface: 'rubber', colors: ['#5a5560', '#645f6b'], sign: false, edges: { n: 'glass', s: 'glass', e: 'glass' }, plan: '#c5bccb' });
  const lane = f.room('Gang', 43.5, 37.3, 51, 70.5, { ...WET, windows: false, sign: false, enter: undress });
  const group = f.room('Groepskleedkamer', 51, 37.3, 59, 51, { ...WET, wall: '#ffd98a', windows: false });
  const guards = f.room('Badmeesterkamer', 59, 37.3, 67.7, 51, { ...DRY, wall: '#ffc9bd', hello: '🛟 De kamer van de badmeesters.<small>Zie je de microfoon? Iedereen in het bad hoort je!</small>' });
  const warm = f.room('Trefkuil', 51, 51, 67.7, 70.5, { ...TILES, wall: '#ffe2b8', panel: '#ff8a3d', enter: undress });

  // Doors
  f.door(71.4, 30.6, 'v', 3, { kind: 'glass' });
  f.door(67.6, 30.6, 'v', 3, { kind: 'slide' });
  f.door(62.4, 24, 'h', 2.6, { kind: 'double', color: '#ff8a3d' });
  f.door(52.4, 24, 'h', 2.4, { kind: 'double', color: '#3fa7d8' });
  f.door(47.5, 31, 'v', 2.4, { kind: 'slide' });
  f.passage(43.5, 31, 'v', 2.6);
  f.passage(45.5, 37.3, 'h', 2.6);
  f.passage(45.5, 24, 'h', 2.4);
  f.door(47.5, 19, 'v', 1.9, { color: '#3fa7d8' });
  f.passage(43.5, 19, 'v', 2.2);
  f.door(47.5, 9, 'v', 1.8, { color: '#3fa7d8' });
  f.door(62.4, 3.4, 'h', 2.8, { kind: 'glass' });
  f.door(62, 37.3, 'h', 1.9, { color: '#e8443a' });
  f.door(51, 44, 'v', 1.9, { color: '#ffb52e' });
  f.passage(43.5, 53, 'v', 2.8);
  f.passage(51, 60, 'v', 2.8);
  f.door(0, 21.5, 'v', 3, { kind: 'glass' });
  f.passage(40, 43.3, 'h', 3);
  f.door(16.2, 46, 'v', 1.9, { color: '#7b8494' });
  f.door(9.6, 55.6, 'v', 1.9, { color: '#7b8494', sign: false });

  // De Tobbe: water polo in the north, Diploma C in the south, and a narrow bridge in between
  const polo = f.room('Waterpolo', 5, 5.6, 30, 20.6, { ...WATER, outdoor: false, colors: ['#3fb2e6'], hello: '🤽 Waterpolo!<small>Zwem tegen de bal om te schieten. Jij speelt bij geel en scoort rechts.</small>' });
  lesson(f, 'Diploma C', [5, 22.4, 30, 38.4], { lanes: 6, each: 3, guard: 'De badmeester', hair: '#3b2414', x: 17, y: 40.6, stroll: 7, seed: 3 });
  const nets = [{ x: polo.x + 0.1, y: polo.cy - 1.7, w: 1.3, h: 3.4, team: 0 }, { x: polo.right - 1.4, y: polo.cy - 1.7, w: 1.3, h: 3.4, team: 1 }];
  const score = [0, 0];
  const ball = new Ball(polo.cx, polo.cy, {
    icon: '🏐', size: 0.8, goals: nets, field: { x: polo.x + 0.1, y: polo.y + 0.2, w: polo.w - 0.2, h: polo.h - 0.4 }, drag: 1.3,
    onGoal(b, g) {
      const us = g.team === 1;
      score[us ? 0 : 1]++;
      this.cheer = us ? 0 : 1;
      if (us && this.last === 'me') {
        b.events.tally?.count('pologoals');
        b.events.earn(1);
        b.events.toast('🤽 GOAL! Jij scoort! +1 🐉', 2);
      }
      b.cheer(us ? '💛' : '💙', 3);
      b.events.sound[us ? 'cheer' : 'whistle']();
      b.burst(this.x, this.y, { n: 18, color: '#e6f8ff', speed: 5 });
    }
  });
  const swim = (who) => new Player({ ...who, speed: 1.9, size: 1.9, look: { ...who.look, cap: who.look.shirt } });
  f.add(
    rim(polo, { name: '🤽 Waterpolo', at: 0.2 }), goal(nets[0], 'w'), goal(nets[1], 'e'), ball, startBlocks(polo.cx, polo.y - 1.4, 8, 2.8),
    { x: polo.cx, y: polo.cy, reach: 9, layer: 'floor', paint(ctx) { for (const [u, c] of [[-polo.w / 2 + 3.4, '#e8443a'], [0, '#ffffff'], [polo.w / 2 - 3.4, '#e8443a']]) for (let v = -polo.h / 2 + 0.3; v < polo.h / 2; v += 1) disc(ctx, u, v, 0.09, c, 0); } },
    { x: polo.cx, y: polo.bottom + 0.9, reach: 14, layer: 'floor', paint: (ctx) => slab(ctx, -12.8, -0.62, 25.6, 1.24, 0.1, '#dfe9ee', 0.07) },
    scoreboard(polo.cx + 8.2, tobbe.y + 1.75, () => `🤽 geel ${score[0]} - ${score[1]} blauw`)
  );
  f.greet(match(ball, [[[polo.x + 2, polo.cy], [polo.x + 7, polo.y + 4], [polo.x + 8, polo.bottom - 4]], [[polo.right - 2, polo.cy], [polo.right - 7, polo.y + 4], [polo.right - 8, polo.bottom - 4]]], ['#ffd23f', '#2f6fd0'], { make: swim }));
  f.greet(new Stander({ x: polo.x - 2, y: polo.cy, a: 0, look: { shirt: '#ffffff', hair: '#1d1d1d' }, icon: '📣', says: ['Hier speelden de vrouwen in 2016 voor de Olympische Spelen!', 'Zwem met vaart tegen de bal!', 'Geel gaat naar rechts!'] }));

  // The stand along the east side, for 250 people
  const [sx, sy] = f.at(38, 11);
  f.add(stand(sx, sy, 6, 13));
  for (let j = 0; j < 6; j++) for (let i = 0; i < 13; i++) {
    const v = (i - 6) * 1.3;
    if (Math.abs(v) < 0.8 || (i * 5 + j * 3) % 7 > 2) continue;
    f.greet(new Sitter({ x: sx - 4.5 + j * 1.5 + 0.9, y: sy + v, a: Math.PI, size: (i + j) % 2 ? CHILD : ADULT * 0.9, look: someone(40 + i * 5 + j), icon: (i + j * 2) % 9 === 0 ? ['📣', '🚩', '🥤'][j % 3] : null }));
  }
  f.hang(tobbe, 38, 7, bunting(7));
  f.add(...[[33, 25], [33, 36], [2.4, 3], [2.4, 40.6]].map(([x, y]) => plant(...f.at(x, y), 1.4, 'palm')), bench(...f.at(36, 39.8), 4), bench(...f.at(41, 25), 3), pic(...f.at(32.6, 41), '🛟', 1.3), words(...f.at(2.6, 21.5), '⬅️ 🌞', 0.8, INK), lamps(tobbe, 3));
  visitors(f, 90, [at(tobbe, 2.4, 8), at(tobbe, 2.4, 30), at(tobbe, 12, 41), at(tobbe, 32, 41), at(tobbe, 32, 22), at(tobbe, 37, 32), at(tobbe, 32, 3.2)], 6, ['Niet rennen!', 'Het water is lekker!', 'Ik heb al Diploma A.', 'Er zit een gele eend bij de kleedkamers.', 'Pas op, het is glad!'], true);

  // Spaardersbad: two lessons in the shallow part, and the diving pit
  lesson(f, 'Diploma A', [21, 47.4, 28.6, 56.4], { lanes: 3, each: 2, down: true, floats: true, guard: 'De badjuf', hair: '#a3522a', x: 19, y: 52, stroll: 0.3, seed: 11, color: '#5cc4ec' });
  lesson(f, 'Diploma B', [30, 47.4, 37.6, 56.4], { lanes: 3, each: 2, down: true, guard: 'De badjuf', hair: '#e8b04a', x: 40.4, y: 51, stroll: 0.4, seed: 17 });
  const pit = f.room('Duikput', 21, 59.4, 37.6, 70.6, { ...WATER, outdoor: false, colors: ['#1f7fc4'] });
  const plank = f.room('Duikplank', 35.2, 64.1, 38, 65.9, { surface: 'plain', colors: ['#e9f4fb'], edges: { all: false }, sign: false });
  f.add(
    rim(pit, { name: '🤿 Duikput: 4 meter diep', at: 0.4 }), divingBoard(plank.x, plank.cy, 6, [pit.x + 9.6, plank.cy]),
    diveRings(pit, [[2, 2], [5, 8.6], [8, 2.4], [11.6, 9.2], [14.6, 2.2]].map(([u, v]) => [pit.x + u, pit.y + v])),
    pic(...f.at(18.6, 60), '🪜', 1.4), pic(...f.at(18.6, 70.6), '🛟', 1.3), bench(...f.at(28, 72.3), 4), plant(...f.at(42.2, 71.8), 1.3, 'palm'), lamps(saver, 2)
  );
  // The jury
  f.greet(...[0, 1, 2].map((i) => new Sitter({ x: f.at(41.8, 0)[0], y: f.at(0, 61.6 + i * 1.5)[1], a: Math.PI, size: ADULT, look: someone(200 + i * 4), icon: i === 1 ? '📋' : null })));
  f.greet(new Stander({ x: f.at(40.2, 0)[0], y: f.at(0, 68)[1], a: 2.6, look: { shirt: '#e8443a', hair: '#1d1d1d' }, icon: '🛟', says: ['Loop de plank op en kies je sprong!', 'Druk op NU! als de bal in het groen is.', 'In de put liggen ringen. Kun jij ze opduiken?'] }));

  // The Trefkuil: your own warm pool, with a floor that goes up and down
  const own = f.room('Jouw badje', 54.2, 54.4, 64.2, 69, { ...WATER, outdoor: false, colors: ['#4fd0ee'], own: true });
  own.staff = 'De badmeester';
  const floorButton = movableFloor(own, warm.x + 1.6, warm.y + 6);
  f.add(
    rim(own, { color: '#ffd23f', name: '⭐ Jouw badje: 30 graden!', plateColor: '#ffd23f' }), floorButton,
    diveRings(own, [[1.6, 2.2], [8.2, 3.6], [4.8, 7.6], [1.8, 12.4], [8.4, 12.6]].map(([u, v]) => [own.x + u, own.y + v])),
    ...[[2.4, 5, '🦆'], [7.6, 9.6, '🦆'], [3, 10, '🐊'], [7, 5.6, '🦩']].map(([u, v, icon], i) => ({
      x: own.x + u, y: own.y + v, reach: 2.5, home: [own.x + u, own.y + v],
      update(dt, b) {
        // Toys float away from you, and slowly back again
        const d = Math.hypot(this.x - b.me.x, this.y - b.me.y);
        const push = d < 1.2 && !b.act ? 3 * (1.2 - d) : 0;
        const go = (p, m, lo, hi, h) => Math.max(lo, Math.min(hi, p + ((d ? ((p - m) / d) * push : 0) + (h - p) * 0.12) * dt * 3));
        this.x = go(this.x, b.me.x, own.x + 0.8, own.right - 0.8, this.home[0]);
        this.y = go(this.y, b.me.y, own.y + 0.8, own.bottom - 0.8, this.home[1]);
      },
      draw(ctx, b) { text(ctx, icon, Math.sin(b.time * 0.7 + i) * 0.2, Math.cos(b.time * 0.9 + i) * 0.12, i > 1 ? 1.7 : 0.9); }
    })),
    new Ball(own.cx, own.y + 3, { icon: '🏐', size: 0.9, drag: 1.5, field: { x: own.x + 0.1, y: own.y + 0.1, w: own.w - 0.2, h: own.h - 0.2 } }),
    plant(warm.right - 1, warm.y + 2.2, 1.4, 'palm'), plant(warm.x + 1, warm.bottom - 1, 1.3, 'palm'), bench(warm.right - 1.6, warm.y + 10, 0.7, 4), lamps(warm, 2, 'rgba(255,200,120,0.24)'), words(warm.x + 1.6, warm.y + 7.2, 'bodem', 0.45, INK)
  );
  f.greet(new Teacher(own, { x: warm.x + 1.7, y: warm.y + 12, stroll: 0.3, look: { shirt: '#e8443a', hair: '#1d1d1d' } }));
  f.hang(warm, 11.4, 5, board('30 °C  LEKKER WARM', 5, 'digi'));

  // The way in: reception, turnstiles, offices
  const gates = [0, 1, 2].map((i) => ({
    x: hall.x + 4.4, y: hall.y + 4.4 + i * 2.8, box: [2, 0.36], reach: 2.2,
    paint(ctx) { shade3(ctx); slab(ctx, -1, -0.2, 2, 0.42, 0.12, '#9aa8b2', 0.06); disc(ctx, 0.8, 0, 0.12, '#46b84f', 0.03); },
    draw(ctx, b) { const near = Math.abs(b.me.x - this.x) < 1.6; ctx.fillStyle = near ? '#5dff7a' : '#3fa7d8'; ctx.fillRect(-0.1, 0.25, 0.14, near ? 0.5 : 2.1); }
  }));
  f.hang(hall, 11.2, 5, board('WELKOM  🏊', 5, 'digi'));
  f.hang(hall, 18.4, 1, wallClock());
  f.add(
    ...gates, counter(hall.x + 10.6, hall.y + 9.8, 6, 1.3, { top: '#ffffff', front: '#3fa7d8', on: [['🖥️', -1.8, -0.2, 0.7], ['🎟️', -0.2, -0.2], ['🥽', 1, -0.2], ['🩳', 2.2, -0.2]] }),
    rug(entry.cx, entry.cy + 0.4, 2.6, 4, { color: '#3c3a48', edge: '#5b5470' }), sofa(hall.right - 2, hall.bottom - 1, 2.8, 's', { color: '#3fa7d8' }), plant(hall.right - 0.9, hall.y + 2.2, 1.3, 'palm'), plant(hall.x + 7, hall.bottom - 0.9, 1.1), lamps(hall, 2),
    words(hall.x + 6.8, hall.y + 6.4, '⬅️ 🏊', 0.9, INK), pic(hall.x + 16, hall.y + 2.8, '🛍️', 1)
  );
  f.greet(new Stander({ x: hall.x + 10.6, y: hall.y + 11.2, a: -Math.PI / 2, look: { shirt: '#3fa7d8', hair: '#e8b04a', longHair: true }, icon: '🎟️', says: ['Welkom in het Groenhovenbad!', 'Jouw badje is de Trefkuil: linksaf en naar beneden.', 'Buiten is de glijbaan open!', 'Er zijn zestien badeendjes ontsnapt. Help je zoeken?'] }));
  visitors(f, 300, [at(hall, 12, 4), at(hall, 17, 8), at(hall, 7.6, 11), at(cafe, 4, 14), at(change, 7.6, 12), at(entry, 2, 3)], 4, ['Ben je je handdoek niet vergeten?', 'Mijn haar is nog nat.', 'Eerst een frietje!', 'Mijn bandje zit te strak.']);

  // Changing rooms: two double rows of cabins with lockers in between, as on the plan
  f.hang(change, 6.6, 2.4, (ctx) => { slab(ctx, -1.2, 0.05, 2.4, 0.94, 0.05, '#cfe8f2', 0.07); text(ctx, '💨', -0.5, 0.5, 0.5); text(ctx, '💨', 0.5, 0.5, 0.5); });
  f.add(
    ...[3.8, 5.1, 9.6, 10.9].map((v, i) => cabins(change.x + 5, change.y + v, 6, i)), lockers(change.x + 5, change.y + 15.2, 9), lockers(change.x + 5, change.y + 16.1, 9, { colors: ['#ffd23f', '#3fa7d8', '#ff8a3d', '#46b84f'] }),
    dressUp(change.right - 1.4, change.bottom - 1.3, ['🥽', '🤿', '👒', '🦈', '🐸', '🎀']), bench(change.x + 2.2, change.y + 13, 3)
  );
  f.greet(new Stander({ x: change.x + 1.3, y: change.y + 7.4, a: 0.4, look: someone(320), icon: '🧦', says: ['Waar is mijn andere sok?', 'Welk kluisje was het ook alweer?'] }));
  f.add(...toiletRow(toilet), sinks(toilet.x + 1.8, toilet.bottom - 0.6, 2));
  for (const [v, side] of [[1.7, 1], [4, 1], [8, 1]]) f.add({
    x: showers.x + 0.9 + (side > 0 ? 0 : 2), y: showers.y + v + 0.6, reach: 1.6, on: 0,
    paint(ctx) { disc(ctx, 0, 0, 0.75, 'rgba(60,140,170,0.25)', 0); slab(ctx, -0.75, -0.16, 0.5, 0.32, 0.1, '#c9d3da', 0.05); },
    update(dt, b) {
      const under = Math.hypot(b.me.x - this.x, b.me.y - this.y) < 0.9;
      if (under && this.on <= 0) b.events.sound.waterJet();
      this.on = under ? 1 : Math.max(0, this.on - dt * 2);
      if (under && Math.random() < dt * 20) b.burst(b.me.x, b.me.y, { n: 1, color: '#dff4ff', speed: 1.6, size: 0.3 });
    },
    over(ctx, b) {
      if (this.on <= 0) return;
      ctx.strokeStyle = 'rgba(190,235,255,0.9)';
      ctx.lineWidth = 0.06;
      for (let i = 0; i < 12; i++) { const t = (b.time * 3 + i * 0.31) % 1; const u = -0.5 + (i % 6) * 0.2; ctx.beginPath(); ctx.moveTo(u, -0.9 + t * 1.2); ctx.lineTo(u + 0.03, -0.65 + t * 1.2); ctx.stroke(); }
    }
  });
  f.greet(new Stander({ x: showers.x + 0.9, y: showers.y + 9.8, a: 0, size: CHILD, look: bather(340, { shirt: '#f3c9a5' }), icon: '🎶', says: ['La la laaa! Ik zing altijd onder de douche.'] }));
  f.hang(group, 4.6, 5.4, coats(6, 9));
  f.add(bench(group.cx + 0.6, group.y + 2.3, 5), bench(group.right - 1, group.cy + 1, 0.7, 6), bench(group.x + 3, group.bottom - 1, 4), ...[[2, 3.4, '👟'], [4, 3.2, '🎒'], [5.6, 7, '🧦'], [3.4, 11.4, '👟'], [2, 10, '🩱']].map(([u, v, i]) => pic(group.x + u, group.y + v, i, 0.7)));
  f.greet(...[0, 1, 2].map((i) => new Stander({ x: group.x + 2.4 + i * 1.6, y: group.y + 6 + (i % 2) * 2, a: i * 2, size: CHILD, look: someone(350 + i * 3), dances: i === 1, icon: i ? null : '🤪', says: i ? null : ['Wij hebben schoolzwemmen!', 'Wie het laatst in het water ligt!'] })));
  f.add(...[41, 56, 66].map((y) => lockers(...f.at(49.4, y), 3, { colors: ['#3fa7d8', '#ffd23f', '#ff8a3d'] })), words(...f.at(47.2, 48), '⬇️ 🦆 jouw badje', 0.55, INK), lamps(lane, 1), pic(...f.at(49.6, 69.4), '🧽', 0.9));

  // The lifeguards
  f.hang(guards, 6.4, 3, board('ROOSTER 🛟', 3, 'white'));
  f.add(poolMicrophone(guards.x + 2, guards.y + 5), computerDesk(guards.x + 5.6, guards.y + 5, 2), table(guards.x + 3.4, guards.y + 9.6, 2.6, 1.5, { on: [['☕', -0.7, 0], ['🩹', 0.1, 0], ['📋', 0.8, 0]] }), cupboard(guards.right - 1.8, guards.bottom - 0.8, 2.6, { color: '#e8443a', on: [['🩹', -0.6], ['⛑️', 0.5]] }), sofa(guards.right - 1, guards.y + 9, 3, 'e', { color: '#e8443a' }), ...[0, 1].map((i) => pic(guards.x + 0.9 + i, guards.bottom - 0.9, '🛟', 1.1)));
  f.greet(new Stander({ x: guards.x + 5.6, y: guards.y + 6.6, a: -Math.PI / 2, look: { shirt: '#e8443a', hair: '#5a3218', longHair: true }, says: ['Even pauze…', 'Roep maar iets om, dat vinden ze leuk!', 'Vandaag zwemmen er vier klassen.'] }));

  // The café and its terrace
  f.hang(cafe, 2.6, 3.4, poster(3, '#ffe08a', '🍟', 'FRIET'));
  f.add(
    {
      ...counter(cafe.x + 3.6, cafe.y + 5, 5.4, 1.2, { top: '#ffffff', front: '#ff8a3d', stripes: '#ffffff', on: [['🍟', -2, -0.2], ['🍔', -0.8, -0.2], ['🍦', 0.4, -0.2], ['🥤', 1.6, -0.2]] }),
      update(dt, b) {
        if (b.act || Math.abs(b.me.x - this.x) > 3.4 || Math.abs(b.me.y - this.y - 1.3) > 1.4) return;
        b.offer([['🍟', 'FRIET', 'friet met mayo'], ['🍦', 'IJSJE', 'een ijsje'], ['🧇', 'WAFEL', 'een wafel'], ['🥤', 'LIMONADE', 'limonade']].map(([icon, label, name]) => ({ icon, label, run: () => b.eat(icon, name) })));
      }
    },
    ...[[2.4, 11], [6.8, 10], [2.4, 16], [6.8, 15]].flatMap(([u, v], i) => tableSet(cafe.x + u, cafe.y + v, 1.6, 1.5, { round: true, west: 1, e: 1, chairs: ['#3fa7d8', '#ff8a3d'], on: [[['🍟', '🥤', '🍦', '🧇'][i], 0, -0.1]] })), plant(cafe.right - 0.9, cafe.bottom - 1, 1.2, 'palm'), lamps(cafe, 1, 'rgba(255,214,140,0.22)'),
    ...[3, 8, 12.4].flatMap((u, i) => [...tableSet(terrace.x + u, terrace.y + 4, 1.4, 1.4, { round: true, west: 1, e: 1, chairs: '#ffd23f', on: [['🧃', 0, 0]] }), parasol(terrace.x + u, terrace.y + 3.6, ['#e8443a', '#3fa7d8', '#46b84f'][i])]), bush(terrace.x + 17, terrace.y + 1, 4, 1)
  );
  f.greet(
    new Stander({ x: cafe.x + 3.6, y: cafe.y + 3.6, a: Math.PI / 2, look: { shirt: '#ffffff', hair: '#a3522a' }, icon: '👨‍🍳', says: ['Friet? Komt eraan!', 'Eerst afdrogen, hè. Je druipt!'] }),
    ...[[1.1, 11, 0], [8.1, 10, Math.PI], [5.5, 15, 0]].map(([u, v, a], i) => new Sitter({ x: cafe.x + u, y: cafe.y + v, a, size: i % 2 ? ADULT : CHILD, look: someone(380 + i * 3), icon: i ? null : '😋' })), new Sitter({ x: terrace.x + 1.9, y: terrace.y + 4, a: 0, size: ADULT, look: someone(390), icon: '😎' })
  );

  // The stairs to the cellar
  f.add(pic(tech.x + 4.8, tech.y + 3, '🧰', 1.1, { r: 0.4 }), words(tech.x + 4.4, tech.y + 11, '🪜', 0.9), cupboard(tech.x + 4.6, tech.y + 8, 2, { color: '#5b6470' }));

  // Outside: rapids, bubbles, the slide, and the pools for toddlers
  const wild = f.room('Buitenbad', -18, 0, -6, 25, { ...WATER, closed: true, colors: ['#49c1ea'], hello: '🌊 Het buitenbad met de stroomversnelling!<small>Laat je rond het eiland drijven.</small>' });
  const [ix, iy] = [wild.cx, wild.y + 6.2];
  const top = f.at(-14, 37);
  const [ex, ey] = [wild.x + 5.4, wild.bottom - 3];
  const line = [[-14, 37], [-19, 37.6], [-25, 35], [-27, 30], [-24.6, 25.6], [-20.4, 26.6], [-19.6, 31], [-22.6, 33.4], [-26, 30.4], [-24.4, 22], [-20, 19.4]].map(([x, y]) => f.at(x, y));
  const bubble = [wild.x + 2.4, wild.y + 15];
  f.add(
    rim(wild, { name: '🌊 Buitenbad', at: 0.75 }), rapids(ix, iy, 1.7, 5.4), bubbles(...bubble, 2),
    seat(...bubble, 0, { icon: '🫧', label: 'BUBBELEN', say: '🫧 Blub blub blub… heerlijk warm!', icon2: '🫧', out: [bubble[0] + 2.4, bubble[1]] }),
    // The tower with the steps
    { x: top[0] + 1.6, y: top[1], reach: 4, layer: 'floor', boxes: [[-2.8, -1.4, 5.6, 0.16], [-2.8, 1.24, 5.6, 0.16]], paint(ctx) {
      slab(ctx, -2.9, -1.5, 5.8, 3, 0.1, '#7a4a2a', 0.08);
      for (let i = 0; i < 9; i++) { ctx.fillStyle = `rgb(${235 - i * 8},${196 - i * 8},${140 - i * 6})`; ctx.fillRect(2.75 - (i + 1) * 0.42, -1.3, 0.38, 2.6); }
      slab(ctx, -2.75, -1.3, 1.8, 2.6, 0.06, '#ffd23f', 0.05);
    } },
    { ...slide([...line, [ex, ey]], { time: () => (machine.turbo ? 3 : 5.2), wide: 1.7, color: '#2f7fd0', inside: '#8fd0ff', water: true, start: 0.8, done(b) {
      b.events.tally?.count('slides');
      b.events.sound.splash();
      b.burst(ex, ey, { n: 26, color: '#e6f8ff', speed: 6, size: 0.6 });
    } }) }, words(top[0] + 6.4, top[1], '⬅️ GLIJBAAN', 0.7, INK),
    ...[[-30, 3], [-29, 14], [-30, 44], [-22, 47], [-30, 70], [-18, 73], [12.6, 66], [-3, 47]].map(([x, y], i) => tree(...f.at(x, y), 2 + (i % 3) * 0.4, i % 2 ? '#5aa352' : '#6fb85a')), ...[[-26, -4], [-18, -4], [-10, -4], [5, 75], [-8, 75], [-24, 75]].map(([x, y]) => bush(...f.at(x, y), 5, 1.2)),
    ...[[-26, 8, '#e8443a'], [-22.5, 9, '#3fa7d8'], [-26, 18, '#ffd23f'], [-26, 51, '#46b84f'], [-22, 52, '#ff8a3d'], [-26, 58, '#b05ce8'], [5, 50, '#e8443a'], [11, 62, '#3fa7d8']].map(([x, y, c]) => towel(...f.at(x, y), c)),
    ...[[-26, 8, '#e8443a'], [-26, 51, '#3fa7d8'], [5, 50, '#ff8a3d']].map(([x, y, c]) => parasol(f.at(x, y)[0] - 1.6, f.at(x, y)[1], c)),
    seat(...f.at(-22, 52), -Math.PI / 2, { icon: '🌞', label: 'ZONNEN', say: '🌞 Lekker in het zonnetje…', icon2: '☀️', out: f.at(-20.2, 52) })
  );
  f.greet(...[[-22.5, 9], [-26, 18], [-26, 58], [11, 62], [5, 50]].map(([x, y], i) => new Sitter({ x: f.at(x, y)[0], y: f.at(x, y)[1], a: -Math.PI / 2 + i, size: i % 2 ? CHILD : ADULT, look: bather(420 + i, { shirt: '#d9a071' }), icon: ['😎', '📖', '🍉', '😴', '🧴'][i] })));
  const [tx, ty] = f.at(-13, 61);
  const [px, py] = f.at(0, 62);
  f.shape('Kleuterbad', ring(-13, 61, 6), { ...WATER, closed: true, water: false, surface: 'water', colors: ['#8fdcf5'], pace: 0.8, hello: '🪣 Het kleuterbad. Pas op voor de emmer!' });
  f.shape('Peuterbad', ring(0, 62, 4.4), { ...WATER, closed: true, water: false, surface: 'water', colors: ['#a9e6f7'], pace: 0.8 });
  f.add(
    roundRim(tx, ty, 6, '#ff8a3d', '🪣 Kleuterbad'), roundRim(px, py, 4.4, '#ffd23f', '🐘 Peuterbad'), bucket(tx, ty - 1.5), fountain(tx - 3.2, ty + 2, '#e8443a'), fountain(tx + 3, ty + 2.2, '#46b84f'), fountain(px, py, null, '🐘'),
    slide([[tx + 5.8, ty - 4.6], [tx + 4.4, ty - 3.6], [tx + 2.6, ty - 2.2]], { time: 0.8, wide: 1.2, color: '#ff6fae', inside: '#ffc2d8', water: true, start: 0.7, done(b) { b.events.tally?.count('slides'); b.events.sound.splash(); } })
  );
  f.greet(...[[-3.6, -2], [1.4, 3.6], [3.6, -0.6]].map(([u, v], i) => new Stander({ x: tx + u, y: ty + v, a: i * 2, size: CHILD * 0.8, look: bather(440 + i, { shirt: '#f3c9a5' }), dances: true, icon: i ? null : '💦' })), new Stander({ x: px + 2, y: py + 1.6, a: 3.6, size: CHILD * 0.75, look: bather(450, { shirt: '#f7d7bd' }), icon: '👶' }));

  // An ice cream cart, and football on the grass
  const cart = f.at(-3.4, 30);
  f.add({
    x: cart[0], y: cart[1], box: [1.8, 1.2], reach: 2.4,
    paint(ctx) { slab(ctx, -0.95, -0.6, 1.9, 1.3, 0.12, '#ffffff', 0.07); ctx.fillStyle = '#ff9fc0'; ctx.fillRect(-0.9, 0.2, 1.8, 0.4); text(ctx, '🍦', -0.4, -0.2, 0.6); text(ctx, '🍧', 0.4, -0.2, 0.6); },
    update(dt, b) {
      if (b.act || Math.hypot(b.me.x - this.x, b.me.y - this.y) > 2.2) return;
      b.offer([['🍦', 'VANILLE', 'een vanille-ijsje'], ['🍓', 'AARDBEI', 'aardbeienijs'], ['🍧', 'WATERIJS', 'waterijs']].map(([icon, label, name]) => ({ icon: icon === '🍓' ? '🍨' : icon, label, run: () => b.eat(icon === '🍓' ? '🍨' : icon, name) })));
    }
  }, parasol(cart[0], cart[1] - 0.6, '#ff6fae'));
  f.greet(new Stander({ x: cart[0] + 1.6, y: cart[1] - 0.4, a: Math.PI, look: { shirt: '#ff9fc0', hair: '#1d1d1d' }, icon: '🍦', says: ['IJsjes! Lekkere ijsjes!', 'De glijbaan heeft twee lussen. Durf jij?', 'In de kelder zit een hendel voor TURBO…'] }));
  visitors(f, 460, [at(lawn, 5, 22), at(lawn, 28, 32), at(lawn, 28, 45), at(lawn, 7, 60), at(lawn, 24, 48), at(lawn, 12, 8)], 5, ['Kom je ook van de glijbaan?', 'Het eiland is van mij!', 'De emmer heeft mij geraakt!', 'Mag ik ook een ijsje?'], true);

  // In front of the door
  f.add(bikeRack(square.x + 3, square.y + 15.4, 6), bikeRack(square.x + 3, square.y + 26.6, 6), tree(square.x + 5.6, square.y + 5, 2.4, '#5aa352'), tree(square.x + 5.4, square.y + 33, 2.4, '#5aa352'), parkedCar(square.x + 5.6, square.y + 11, '#e8443a', 0), parkedCar(square.x + 2.2, square.y + 11, '#ffd23f', 0), words(square.x + 4.4, square.y + 20.6, '⬅️ 🚪', 0.8));
  f.add(hanging(cafe.x + 5, cafe.y + 13, '🐬', 1.4), hanging(hall.x + 12, hall.y + 6, '🐠', 1.4));

  f.treasures = [
    f.at(42.2, 41.6), f.at(1.6, 37), f.at(42.4, 2.6), f.at(18, 72), [pit.x + 1.4, pit.y + 5.6], [change.right - 1, change.y + 7.4], [toilet.x + 3, toilet.y + 5.4], [cafe.right - 1, cafe.y + 3], [group.x + 1, group.bottom - 2.4], [guards.right - 1.2, guards.y + 3],
    [warm.right - 1.2, warm.bottom - 1], [ix + 3, iy + 3], f.at(-30.6, 38), f.at(14.6, 74)
  ];
  const exit = { x: square.x + 2.6, y: entry.y - 2, w: 6, h: 11 };
  return { f, entry, exit, own, warm };
}

/** Toilets in a narrow room, below each other */
const toiletRow = (r) => [toilets(r.x + 1.5, r.y + 1.15 + 0.1, 2, { wide: 1.45, deep: 1.4, color: '#3fa7d8' })];

function shade3(ctx) {
  ctx.fillStyle = 'rgba(30,15,30,0.2)';
  ctx.fillRect(-0.9, -0.05, 2, 0.45);
}

export function poolPlan() {
  machine.turbo = false;
  const { f: below, stairsAt } = cellar();
  const { f, entry, exit, warm } = groundFloor();
  // Caught: you are put down next to your own pool
  for (const r of f.rooms) if (r.lesson) r.out = [warm.x + 1.7, warm.y + 9];
  return {
    id: 'pool', emoji: '🏊', name: 'Groenhovenbad', floors: [below, f],
    start: { level: 1, x: entry.x + 1.6, y: entry.cy, a: Math.PI },
    exit: { level: 1, ...exit },
    stairs: [{ x: stairsAt[0], y: stairsAt[1], w: 2.2, h: 6, up: 's', low: 0, color: [190, 198, 206], rail: '#ffd23f' }],
    words: {
      shouts: ['HÉ! Hier is zwemles!', 'Uit het water, jij!', 'Dit is niet jouw badje!'], welcome: 'Hoi! Zwem maar lekker!', safe: 'O, je gaat naar je eigen badje!', giveUp: 'Pff… niet meer doen, hè!', sign: 'van jou'
    },
    treasure: { icon: '🦆', one: 'Badeendje', many: 'badeendjes', draw: duck }
  };
}
