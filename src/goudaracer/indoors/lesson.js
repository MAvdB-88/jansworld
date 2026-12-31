/**
 * Rooms where a lesson is going on: a board, a teacher in front of it, and children at their desks, in groups, in a circle or
 * with an instrument. In a room of your own (own: true) one yellow chair is free: sitting down on it starts your lesson.
 */

import { text } from '../interior.js';
import { FACE } from './floor.js';
import { Teacher, Sitter, someone, CHILD } from './folk.js';
import { chair, table, slab, glow, shade, board, poster, drawings, wallClock, cupboard, bookcase, plant, rug, INK } from './furniture.js';
import { block } from './walls.js';
import { chance } from './surfaces.js';

const DESKS = ['#e0a765', '#d99a5b', '#e6b578'];

/** A small desk with a notebook; north: the child sits on that side of it */
const desk = (x, y, { color = DESKS[0], north = false, on = '' } = {}) => ({
  x, y, box: [1.45, 0.72],
  paint(ctx) {
    shade(ctx, 1.45, 0.72);
    block(ctx, -0.73, -0.36, 1.45, 0.72, color, 0.12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-0.3, north ? -0.26 : -0.16, 0.46, 0.34);
    ctx.fillStyle = 'rgba(60,90,190,0.5)';
    for (let i = 0; i < 3; i++) ctx.fillRect(-0.25, (north ? -0.2 : -0.1) + i * 0.09, 0.34, 0.025);
    slab(ctx, 0.28, -0.2, 0.3, 0.1, 0.04, '#ff6fae', 0.025);
    if (on) text(ctx, on, 0.46, 0.02, 0.36);
  }
});

/** The free yellow chair */
const myChair = (x, y, a) => ({
  x, y, reach: 1.4,
  draw(ctx, b) {
    glow(ctx, 0, 0, 0.8, b.time);
    ctx.rotate(a);
    slab(ctx, -0.32, -0.34, 0.66, 0.68, 0.14, '#ffd23f', 0.06);
    slab(ctx, -0.42, -0.36, 0.18, 0.72, 0.08, '#ffb52e', 0.06);
  }
});

/** Where the children sit, in a room of w by h: [x, y, direction, desk], with the front of the room in the north */
const SEATS = {
  rows(w, h, { across = 3, deep = 3 } = {}) {
    const out = [];
    const top = 4.05;
    const pitch = Math.min(2.15, (h - top - 0.7) / deep);
    for (let j = 0; j < deep; j++) for (let i = 0; i < across; i++) {
      const u = (w / across) * (i + 0.5);
      const v = top + j * pitch;
      out.push([u, v + 0.72, -Math.PI / 2, { x: u, y: v }]);
    }
    return out;
  },
  /** Four desks together, with the children along the sides, so that everybody can see the board */
  groups(w, h, { across = 2, deep = 2 } = {}) {
    const out = [];
    for (let j = 0; j < deep; j++) for (let i = 0; i < across; i++) {
      const u = (w / across) * (i + 0.5);
      const v = 4.6 + (j * (h - 4.9)) / deep;
      out.push([null, null, null, { x: u, y: v, w: 1.5, h: 2.1 }]);
      for (const dy of [-0.55, 0.5]) out.push([u - 1.18, v + dy, 0], [u + 1.18, v + dy, Math.PI]);
    }
    return out;
  },
  circle(w, h, { n = 9 } = {}) {
    const [cx, cy] = [w / 2, h * 0.6];
    const [rx, ry] = [Math.min(3, w / 2 - 1.2), Math.min(2.7, h * 0.3)];
    return Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + 0.55 + (i * (Math.PI * 2 - 1.1)) / (n - 1);
      return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, a + Math.PI];
    });
  }
};

/**
 * Furnishes a room as a classroom.
 * look: { say: on the board, kind: of the board ('chalk', 'white' or 'digi'), at: middle of the board, metres from the left, boardWidth,
 *   seats: 'rows', 'groups', 'circle' or a list [x, y, direction], and how many: { across, deep, n }, mine: number of your
 *   own chair, chairs: colour, desks: colour, on: things on the desks, icons: what the children hold or play, teacher: { shirt, hair, longHair },
 *   staff: 'De juf' or 'De meester', seed, plain: true for an empty wall, extras: false }
 */
export function classroom(floor, room, look = {}) {
  const { x, y, w, h } = room;
  const {
    say = 'A  B  C', kind = 'chalk', seats = 'groups', seed = Math.round(x + y * 3), chairs = '#3586e8', desks = DESKS[seed % 3],
    at = w * 0.42, boardWidth = Math.min(4.6, w * 0.5), mine = -1, icons = null, on = [], extras = true
  } = look;
  room.staff = look.staff || 'De juf';
  floor.hang(room, at, boardWidth, board(say, boardWidth, room.own ? 'digi' : kind));
  if (!look.plain) {
    floor.hang(room, w - 0.75, 0.6, wallClock());
    if (at - boardWidth / 2 > 1.5) floor.hang(room, (at - boardWidth / 2) / 2, 0.8, poster(0.8, ['#ffe08a', '#a8dfff', '#ffc2d8', '#c9f0b8'][seed % 4], ['🦋', '🧮', '🗺️', '🦕', '🎨'][seed % 5]));
    const left = w - 1.2 - (at + boardWidth / 2) - 0.3;
    if (left > 0.9) floor.hang(room, at + boardWidth / 2 + 0.25 + left / 2, left, drawings(Math.floor(left / 0.78), seed));
  }
  const teacher = floor.greet(new Teacher(room, {
    x: x + at, y: y + 2.15, stroll: Math.max(0.6, boardWidth / 2 - 0.5), look: { shirt: '#e0559a', hair: '#5a3218', longHair: true, ...look.teacher }
  }));
  const list = Array.isArray(seats) ? seats : SEATS[seats](w, h, look);
  let n = -1;
  for (const [u, v, a, top] of list) {
    if (top?.w) {
      floor.add(table(x + top.x, y + top.y, top.w, top.h, { color: desks, on: [[on[seed % (on.length || 1)] || '📚', 0, -0.2, 0.5], ['✏️', 0.35, 0.45, 0.36], ['📓', -0.35, 0.5, 0.36]] }));
      continue;
    }
    n++;
    if (top) floor.add(desk(x + top.x, y + top.y, { color: n === mine ? '#ffb52e' : desks, on: on[n % (on.length || 1)] }));
    if (n === mine) {
      room.chair = { x: x + u, y: y + v, a };
      floor.add(myChair(x + u, y + v, a));
      continue;
    }
    floor.add(chair(x + u, y + v, a, { color: Array.isArray(chairs) ? chairs[n % chairs.length] : chairs }));
    floor.greet(new Sitter({ x: x + u + Math.cos(a) * 0.05, y: y + v + Math.sin(a) * 0.05, a, teacher, plays: icons?.[n % icons.length], look: someone(seed * 13 + n) }));
  }
  if (extras) {
    floor.add(
      cupboard(x + w * 0.27, y + h - 0.75, Math.min(2.6, w * 0.32), { on: [['🌍', -0.6, 0.6], ['📦', 0.4, 0.5]] }),
      bookcase(x + w * 0.68, y + h - 0.75, Math.min(2.4, w * 0.3), { seed }),
      plant(x + w - 0.65, y + h - 0.8, 1, ['leaves', 'palm', 'flower', 'cactus'][seed % 4])
    );
  }
  return teacher;
}

/** Children on the floor around something, as in the after-school club: they belong to nobody */
export const circleOf = (x, y, r, n, seed, more = {}) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2 + chance(seed, i) * 0.4;
  return new Sitter({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, a: a + Math.PI, size: CHILD, look: someone(seed + i * 7), ...more });
});

/** A corner to read in: a rug with a few beanbags */
export const cosyCorner = (x, y, w = 2.6, h = 2, color = '#7d5bd0') => rug(x, y, w, h, { color, edge: '#ffe9b0', pattern: 'dots', second: 'rgba(255,255,255,0.35)' });

/** Something that hangs from the ceiling: seen above everything, and it sways */
export const hanging = (x, y, icon, size = 1, ring = null) => ({
  x, y, reach: size + 0.6,
  over(ctx, b) {
    const under = Math.hypot(b.me.x - x, b.me.y - y) < size + 0.3;
    ctx.globalAlpha = under ? 0.4 : 1;
    const u = Math.sin(b.time * 0.8 + x) * 0.12;
    ctx.strokeStyle = 'rgba(42,34,48,0.5)';
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.1);
    ctx.lineTo(u, 0);
    ctx.stroke();
    if (ring) {
      ctx.strokeStyle = ring;
      ctx.lineWidth = 0.1;
      ctx.beginPath();
      ctx.ellipse(u, 0, size * 0.75, size * 0.22, -0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
    text(ctx, icon, u, 0, size);
    ctx.globalAlpha = 1;
  }
});

/** Lamps along the ceiling, only their soft light */
export const lamps = (room, n, color = 'rgba(255,250,220,0.16)') => Array.from({ length: n }, (_, i) => ({
  x: room.x + ((i + 0.5) * room.w) / n, y: room.y + room.h / 2 + FACE / 2, reach: room.h, layer: 'floor',
  paint(ctx) {
    const r = Math.min(room.h, room.w / n) * 0.48;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,250,220,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
  }
}));

export { INK };
