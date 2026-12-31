/**
 * Furniture for inside the buildings, seen from above and a little from the south. Every function gives a thing for
 * Floor.add(): x and y are its middle, in metres of the game. Things on a wall are for Floor.hang().
 */

import { roundRect } from '../vehicle.js';
import { text } from '../interior.js';
import { block } from './walls.js';
import { FACE } from './floor.js';
import { chance } from './surfaces.js';
import { SHIRTS } from './folk.js';

export const INK = '#2a2230';

export function disc(ctx, x, y, r, color, edge = 0.06) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  if (!edge) return;
  ctx.lineWidth = edge;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

export function slab(ctx, x, y, w, h, r, color, edge = 0.06) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
  if (!edge) return;
  ctx.lineWidth = edge;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

/** A soft shadow under something of w by h */
export function shade(ctx, w, h, more = 0.12) {
  ctx.fillStyle = 'rgba(30,15,30,0.2)';
  roundRect(ctx, -w / 2 + 0.08, -h / 2 + 0.1, w + more, h + more, 0.18);
  ctx.fill();
}

/** Glow around something you can use; beat: seconds */
export function glow(ctx, x, y, r, beat, color = '255,196,0') {
  const k = 0.5 + Math.sin(beat * 4) * 0.25;
  ctx.beginPath();
  ctx.arc(x, y, r + k * 0.25, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(${color},${k})`;
  ctx.fill();
}

const solid = (x, y, w, h, paint, more) => ({ x, y, box: [w, h], paint, ...more });
const flat = (x, y, reach, paint, more) => ({ x, y, reach, layer: 'floor', paint, ...more });

/** A picture made of one emoji; r: you cannot walk through it */
export const pic = (x, y, icon, size = 1, more = {}) => ({
  x, y, reach: size,
  paint(ctx) {
    ctx.fillStyle = 'rgba(30,15,30,0.2)';
    ctx.beginPath();
    ctx.ellipse(size * 0.06, size * 0.4, size * 0.42, size * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, icon, 0, 0, size);
  },
  ...more
});

/** Words painted on the floor */
export const words = (x, y, s, size = 1, color = 'rgba(255,255,255,0.85)', a = 0) => flat(x, y, size * s.length * 0.4 + 0.5, (ctx) => text(ctx, s, 0, 0, size, color), { a });

// ---------- Living rooms, halls and classrooms ----------

/** look: { color, edge, round: true, pattern: 'stripes', 'dots', 'rings' or 'flowers', second } */
export const rug = (x, y, w, h, look = {}) => flat(x, y, Math.hypot(w, h) / 2, (ctx) => {
  const { color = '#c8553d', edge = '#ffe2a8', second = '#ffb84d', round, pattern } = look;
  const outline = (less) => {
    ctx.beginPath();
    if (round) ctx.ellipse(0, 0, w / 2 - less, h / 2 - less, 0, 0, Math.PI * 2);
    else roundRect(ctx, -w / 2 + less, -h / 2 + less, w - less * 2, h - less * 2, 0.16);
  };
  outline(0);
  ctx.fillStyle = edge;
  ctx.fill();
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = 'rgba(42,34,48,0.55)';
  ctx.stroke();
  outline(0.18);
  ctx.fillStyle = color;
  ctx.fill();
  if (!pattern) return;
  ctx.save();
  ctx.clip();
  ctx.fillStyle = second;
  if (pattern === 'stripes') for (let u = -w / 2; u < w / 2; u += 0.9) ctx.fillRect(u, -h / 2, 0.4, h);
  if (pattern === 'rings') {
    ctx.strokeStyle = second;
    ctx.lineWidth = 0.22;
    for (let k = 0.7; k > 0.1; k -= 0.25) {
      ctx.beginPath();
      ctx.ellipse(0, 0, (w / 2) * k, (h / 2) * k, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (pattern === 'dots' || pattern === 'flowers') {
    for (let i = -Math.ceil(w); i < w; i++) {
      for (let j = -Math.ceil(h); j < h; j++) {
        const u = i * 0.75 + (j % 2) * 0.37;
        const v = j * 0.65;
        ctx.beginPath();
        ctx.arc(u, v, pattern === 'dots' ? 0.13 : 0.2, 0, Math.PI * 2);
        ctx.fill();
        if (pattern === 'flowers') disc(ctx, u, v, 0.08, '#fff3c9', 0);
      }
    }
  }
  ctx.restore();
});

/** on: what lies on it, as [icon, dx, dy, size] */
export const table = (x, y, w, h, { color = '#d99a5b', front = 0.16, on = [], round = false, ...more } = {}) => solid(x, y, w, h, (ctx) => {
  shade(ctx, w, h);
  if (round) {
    ctx.beginPath();
    ctx.ellipse(0, 0.07, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(60,30,20,0.75)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, w / 2, h / 2 - 0.04, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 0.06;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else {
    block(ctx, -w / 2, -h / 2, w, h, color, front);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let v = -h / 2 + 0.18; v < h / 2 - front - 0.1; v += 0.34) ctx.fillRect(-w / 2 + 0.1, v, w - 0.2, 0.05);
  }
  for (const [icon, dx, dy, size = 0.5] of on) text(ctx, icon, dx, dy, size);
}, more);

/** You can walk over a chair; a: the way someone on it looks */
export const chair = (x, y, a = -Math.PI / 2, { color = '#e8443a', ...more } = {}) => ({
  x, y, a, reach: 0.6,
  paint(ctx) {
    ctx.fillStyle = 'rgba(30,15,30,0.2)';
    ctx.fillRect(-0.24, -0.24, 0.58, 0.58);
    slab(ctx, -0.28, -0.28, 0.56, 0.56, 0.12, color, 0.05);
    slab(ctx, -0.38, -0.3, 0.16, 0.6, 0.07, color, 0.05);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-0.12, -0.18, 0.3, 0.12);
  },
  ...more
});

/** A table with chairs around it: n, e, s and w say how many there are on each side */
export function tableSet(x, y, w, h, { n = 0, e = 0, s = 0, west = 0, chairs = '#3586e8', ...look } = {}) {
  const out = [];
  const colors = Array.isArray(chairs) ? chairs : [chairs];
  const color = () => colors[out.length % colors.length];
  for (let i = 0; i < n; i++) out.push(chair(x - w / 2 + ((i + 0.5) * w) / n, y - h / 2 - 0.32, Math.PI / 2, { color: color() }));
  for (let i = 0; i < s; i++) out.push(chair(x - w / 2 + ((i + 0.5) * w) / s, y + h / 2 + 0.32, -Math.PI / 2, { color: color() }));
  for (let i = 0; i < west; i++) out.push(chair(x - w / 2 - 0.32, y - h / 2 + ((i + 0.5) * h) / west, 0, { color: color() }));
  for (let i = 0; i < e; i++) out.push(chair(x + w / 2 + 0.32, y - h / 2 + ((i + 0.5) * h) / e, Math.PI, { color: color() }));
  return [...out, table(x, y, w, h, look)];
}

/** back: the side of its back, 'n', 'e', 's' or 'w' */
export const sofa = (x, y, w, back = 'n', { color = '#3f5fa8', cushions = ['#ffd23f', '#ff6fae'], ...more } = {}) => {
  const a = { n: 0, e: Math.PI / 2, s: Math.PI, w: -Math.PI / 2 }[back];
  return {
    x, y, a, box: [w, 1.15],
    paint(ctx) {
      shade(ctx, w, 1.15);
      slab(ctx, -w / 2, -0.58, w, 1.16, 0.28, color);
      const seats = Math.max(1, Math.round((w - 0.5) / 1.05));
      const s = (w - 0.56) / seats;
      for (let i = 0; i < seats; i++) {
        slab(ctx, -w / 2 + 0.28 + i * s, -0.2, s - 0.04, 0.72, 0.14, color, 0.04);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        roundRect(ctx, -w / 2 + 0.34 + i * s, -0.14, s - 0.16, 0.56, 0.1);
        ctx.fill();
      }
      cushions.forEach((c, i) => {
        const u = i % 2 ? w / 2 - 0.62 - i * 0.12 : -w / 2 + 0.62 + i * 0.35;
        ctx.save();
        ctx.translate(u, -0.12);
        ctx.rotate(i % 2 ? 0.4 : -0.35);
        slab(ctx, -0.23, -0.2, 0.46, 0.42, 0.12, c, 0.045);
        ctx.restore();
      });
    },
    ...more
  };
};

export const armchair = (x, y, back = 'n', color = '#c8443a') => sofa(x, y, 1.35, back, { color, cushions: [] });

export const beanbag = (x, y, color = '#ff8a3d') => ({
  x, y, r: 0.42, reach: 0.9,
  paint(ctx) {
    ctx.fillStyle = 'rgba(30,15,30,0.2)';
    ctx.beginPath();
    ctx.ellipse(0.1, 0.14, 0.72, 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    disc(ctx, 0, 0, 0.64, color);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(-0.08, -0.12, 0.36, 0.28, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
});

const GREENS = ['#2f8f4a', '#46a85c', '#5fbd6c', '#2a7a45'];
/** kind: 'leaves', 'palm', 'flower' or 'cactus' */
export const plant = (x, y, size = 1, kind = 'leaves', pot = '#c8693f') => ({
  x, y, r: 0.36 * size, reach: size * 1.1,
  paint(ctx) {
    ctx.scale(size, size);
    ctx.fillStyle = 'rgba(30,15,30,0.2)';
    ctx.beginPath();
    ctx.arc(0.12, 0.16, 0.62, 0, Math.PI * 2);
    ctx.fill();
    disc(ctx, 0, 0.08, 0.36, pot);
    disc(ctx, 0, 0.02, 0.27, '#5b3a26', 0);
    if (kind === 'cactus') {
      disc(ctx, 0, -0.05, 0.26, '#3f9a55');
      ctx.strokeStyle = '#d9f2c0';
      ctx.lineWidth = 0.04;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) ctx.moveTo(0, -0.05), ctx.lineTo(Math.cos(i * 0.785) * 0.25, -0.05 + Math.sin(i * 0.785) * 0.25);
      ctx.stroke();
      disc(ctx, 0, -0.08, 0.09, '#ff6fae', 0.03);
      return;
    }
    const n = kind === 'palm' ? 8 : 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + chance(x, y, i) * 0.5;
      const long = (kind === 'palm' ? 0.95 : 0.62) * (0.8 + chance(y, x, i) * 0.35);
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(long * 0.55, 0, long * 0.5, kind === 'palm' ? 0.11 : 0.19, 0, 0, Math.PI * 2);
      ctx.fillStyle = GREENS[i % GREENS.length];
      ctx.fill();
      ctx.lineWidth = 0.025;
      ctx.strokeStyle = 'rgba(20,60,30,0.7)';
      ctx.stroke();
      ctx.restore();
    }
    if (kind === 'flower') for (let i = 0; i < 5; i++) disc(ctx, Math.cos(i * 1.26) * 0.36, Math.sin(i * 1.26) * 0.36, 0.12, SHIRTS[(i * 2 + Math.floor(x)) % SHIRTS.length], 0.03);
  }
});

/** A bookcase against a wall, seen from the front */
export const bookcase = (x, y, w, { depth = 0.95, wood = '#a5713d', seed = 1, ...more } = {}) => solid(x, y, w, depth, (ctx) => {
  shade(ctx, w, depth);
  block(ctx, -w / 2, -depth / 2, w, depth, wood, depth - 0.24, '#6e4623');
  const top = -depth / 2 + 0.3;
  const high = (depth - 0.4) / 2;
  for (let row = 0; row < 2; row++) {
    const y0 = top + row * (high + 0.04);
    for (let u = -w / 2 + 0.1, i = 0; u < w / 2 - 0.16; i++) {
      const c = chance(seed + x, row, i);
      const wide = 0.08 + c * 0.07;
      const tall = high * (0.72 + chance(i, seed, row + y) * 0.26);
      if (c > 0.08) {
        ctx.fillStyle = SHIRTS[Math.floor(chance(i, row, seed + y) * SHIRTS.length)];
        ctx.fillRect(u, y0 + high - tall, wide - 0.015, tall);
      }
      u += wide;
    }
    ctx.fillStyle = wood;
    ctx.fillRect(-w / 2 + 0.06, y0 + high, w - 0.12, 0.05);
  }
}, more);

/** A free-standing bookcase that runs from north to south, seen from above */
export const bookrow = (x, y, h, { wood = '#a5713d', w = 0.9, seed = 1 } = {}) => solid(x, y, w, h, (ctx) => {
  shade(ctx, w, h);
  block(ctx, -w / 2, -h / 2, w, h, wood, 0.12);
  for (const side of [-1, 1]) {
    for (let v = -h / 2 + 0.12, i = 0; v < h / 2 - 0.3; i++) {
      const wide = 0.09 + chance(i, seed, side) * 0.08;
      ctx.fillStyle = SHIRTS[Math.floor(chance(i, side, seed + x) * SHIRTS.length)];
      ctx.fillRect(side < 0 ? -w / 2 + 0.07 : 0.05, v, w / 2 - 0.12, wide - 0.02);
      v += wide;
    }
  }
});

/** A cupboard with doors, against a wall; on: icons on top of it */
export const cupboard = (x, y, w, { depth = 0.9, color = '#c98f52', doors = Math.max(1, Math.round(w / 0.8)), on = [], ...more } = {}) => solid(x, y, w, depth, (ctx) => {
  shade(ctx, w, depth);
  block(ctx, -w / 2, -depth / 2, w, depth, color, depth * 0.56);
  const d = w / doors;
  for (let i = 0; i < doors; i++) {
    ctx.lineWidth = 0.04;
    ctx.strokeStyle = 'rgba(42,34,48,0.6)';
    ctx.strokeRect(-w / 2 + i * d + 0.06, depth * -0.02, d - 0.12, depth * 0.44);
    disc(ctx, -w / 2 + (i + (i % 2 ? 0.2 : 0.8)) * d, depth * 0.2, 0.05, '#ffd23f', 0.02);
  }
  for (const [icon, dx, size = 0.55] of on) text(ctx, icon, dx, -depth / 2 + 0.12, size);
}, more);

/** Lockers next to each other */
export const lockers = (x, y, n, { colors = ['#3586e8', '#46b84f', '#ffd23f', '#e8443a'], wide = 0.62, ...more } = {}) => solid(x, y, n * wide, 0.95, (ctx) => {
  const w = n * wide;
  shade(ctx, w, 0.95);
  for (let i = 0; i < n; i++) {
    const u = -w / 2 + i * wide;
    block(ctx, u, -0.48, wide, 0.95, colors[i % colors.length], 0.72);
    ctx.strokeStyle = 'rgba(42,34,48,0.5)';
    ctx.lineWidth = 0.035;
    ctx.strokeRect(u + 0.07, -0.18, wide - 0.14, 0.28);
    ctx.strokeRect(u + 0.07, 0.14, wide - 0.14, 0.26);
    ctx.fillStyle = '#ffffff';
    for (const v of [-0.06, 0.25]) ctx.fillRect(u + wide - 0.2, v, 0.06, 0.09);
  }
}, more);

export const counter = (x, y, w, h, { top = '#f3e3c8', front = '#8a5a34', on = [], stripes = null, ...more } = {}) => solid(x, y, w, h, (ctx) => {
  shade(ctx, w, h);
  block(ctx, -w / 2, -h / 2, w, h, top, Math.min(0.5, h * 0.42), front, 0.12);
  if (stripes) {
    ctx.fillStyle = stripes;
    const low = Math.min(0.5, h * 0.42);
    for (let u = -w / 2 + 0.2; u < w / 2 - 0.2; u += 0.4) ctx.fillRect(u, h / 2 - low + 0.07, 0.18, low - 0.12);
  }
  for (const [icon, dx, dy = -0.1, size = 0.55] of on) text(ctx, icon, dx, dy, size);
}, more);

export const bench = (x, y, w, h = 0.55, color = '#c98f52', more = {}) => solid(x, y, w, h, (ctx) => {
  shade(ctx, w, h);
  block(ctx, -w / 2, -h / 2, w, h, color, w > h ? 0.12 : 0.08);
  ctx.fillStyle = 'rgba(60,30,10,0.35)';
  if (w > h) ctx.fillRect(-w / 2 + 0.08, -0.05, w - 0.16, 0.05);
  else ctx.fillRect(-0.03, -h / 2 + 0.08, 0.05, h - 0.2);
}, more);

/** A desk with a computer on it; a: the way the person behind it looks */
export const computerDesk = (x, y, w = 1.6, { color = '#e7d9c0', screen = '#5fc6ee', ...more } = {}) => solid(x, y, w, 0.85, (ctx) => {
  shade(ctx, w, 0.85);
  block(ctx, -w / 2, -0.43, w, 0.85, color, 0.14);
  slab(ctx, -0.36, -0.38, 0.72, 0.34, 0.05, INK, 0);
  slab(ctx, -0.31, -0.34, 0.62, 0.26, 0.03, screen, 0);
  slab(ctx, -0.3, 0.04, 0.6, 0.18, 0.04, '#f6f6f6', 0.035);
  disc(ctx, 0.45, 0.13, 0.07, '#f6f6f6', 0.03);
}, more);

// ---------- On the wall ----------

/** A school board: kind 'chalk', 'white' or 'digi' */
export const board = (say, w, kind = 'chalk') => (ctx) => {
  slab(ctx, -w / 2, 0.12, w, FACE - 0.34, 0.06, { chalk: '#22543d', white: '#fdfdfd', digi: '#1d3a63' }[kind], 0);
  ctx.lineWidth = 0.09;
  ctx.strokeStyle = kind === 'white' ? '#b8c0c8' : kind === 'digi' ? '#2a2a33' : '#d9a86a';
  ctx.stroke();
  const list = Array.isArray(say) ? say : [say];
  list.forEach((s, i) => text(ctx, s, 0, 0.12 + ((FACE - 0.34) * (i + 0.5)) / list.length, list.length > 1 ? 0.34 : 0.5, kind === 'white' ? '#2b4fa8' : '#ffffff'));
  slab(ctx, -w / 2 + 0.2, FACE - 0.22, w - 0.4, 0.08, 0.03, '#c98f52', 0.03);
};

export const poster = (w, color, icon, say = '') => (ctx) => {
  ctx.fillStyle = 'rgba(30,15,30,0.2)';
  ctx.fillRect(-w / 2 + 0.05, 0.16, w, 0.72);
  slab(ctx, -w / 2, 0.12, w, 0.72, 0.04, color, 0.04);
  text(ctx, icon, 0, say ? 0.38 : 0.48, say ? 0.42 : 0.56);
  if (say) text(ctx, say, 0, 0.7, 0.18);
};

export const painting = (w, paint, frame = '#c99a3a') => (ctx) => {
  ctx.fillStyle = 'rgba(30,15,30,0.25)';
  ctx.fillRect(-w / 2 - 0.02, 0.12, w + 0.14, 0.82);
  slab(ctx, -w / 2 - 0.07, 0.07, w + 0.14, 0.82, 0.04, frame, 0.04);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-w / 2, 0.14, w, 0.68);
  ctx.clip();
  ctx.translate(0, 0.48);
  paint(ctx, w, 0.68);
  ctx.restore();
};

export const wallClock = () => (ctx) => {
  disc(ctx, 0, 0.42, 0.28, '#ffffff', 0.07);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.045;
  ctx.beginPath();
  ctx.moveTo(0.12, 0.32);
  ctx.lineTo(0, 0.42);
  ctx.lineTo(-0.02, 0.22);
  ctx.stroke();
};

/** Pegs with coats and bags */
export const coats = (n, seed = 1) => (ctx) => {
  const w = n * 0.52;
  slab(ctx, -w / 2 - 0.1, 0.2, w + 0.2, 0.1, 0.03, '#c98f52', 0.03);
  for (let i = 0; i < n; i++) {
    const c = chance(seed, i);
    if (c < 0.16) continue;
    const u = -w / 2 + (i + 0.5) * 0.52;
    ctx.fillStyle = SHIRTS[Math.floor(chance(i, seed) * SHIRTS.length)];
    if (c < 0.7) {
      ctx.beginPath();
      ctx.moveTo(u, 0.26);
      ctx.lineTo(u + 0.22, 0.45);
      ctx.lineTo(u + 0.17, 0.98);
      ctx.lineTo(u - 0.17, 0.98);
      ctx.lineTo(u - 0.22, 0.45);
      ctx.closePath();
      ctx.fill();
    } else roundRect(ctx, u - 0.17, 0.4, 0.34, 0.46, 0.1), ctx.fill();
    ctx.lineWidth = 0.04;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
};

/** A row of drawings by the children */
export const drawings = (n, seed = 1) => (ctx) => {
  const icons = ['🐉', '🏠', '🌈', '🚗', '🦄', '🐱', '⛵', '🌻', '🚀', '🦖', '⚽', '🍕', '🐙', '🏰'];
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * 0.78;
    ctx.save();
    ctx.translate(u, 0.48);
    ctx.rotate((chance(seed, i) - 0.5) * 0.16);
    slab(ctx, -0.32, -0.27, 0.64, 0.54, 0.02, '#fffdf6', 0.035);
    text(ctx, icons[Math.floor(chance(i, seed) * icons.length)], 0, 0.02, 0.36);
    ctx.restore();
  }
};

export const wallMap = (w = 2.4) => painting(w, (ctx) => {
  ctx.fillStyle = '#9fd4ee';
  ctx.fillRect(-w / 2, -0.4, w, 0.8);
  ctx.fillStyle = '#7fc06a';
  for (const [x, y, a, b] of [[-0.75, -0.08, 0.3, 0.16], [-0.6, 0.17, 0.13, 0.17], [0, -0.1, 0.18, 0.12], [0.08, 0.12, 0.17, 0.16], [0.6, -0.1, 0.42, 0.16], [0.85, 0.18, 0.16, 0.08]]) {
    ctx.beginPath();
    ctx.ellipse((x * w) / 2.4, y, (a * w) / 2.4, b, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}, '#a5713d');

/** Little flags on a string, along the wall */
export const bunting = (w) => (ctx) => {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.03;
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0.05);
  ctx.quadraticCurveTo(0, 0.4, w / 2, 0.05);
  ctx.stroke();
  const n = Math.round(w / 0.5);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const u = -w / 2 + t * w;
    const v = 0.05 + 0.7 * t * (1 - t);
    ctx.fillStyle = SHIRTS[(i * 4) % SHIRTS.length];
    ctx.beginPath();
    ctx.moveTo(u - 0.16, v);
    ctx.lineTo(u + 0.16, v);
    ctx.lineTo(u, v + 0.32);
    ctx.fill();
  }
};

// ---------- Kitchen and toilets ----------

export const sinks = (x, y, n) => solid(x, y, n * 1.1, 0.8, (ctx) => {
  const w = n * 1.1;
  shade(ctx, w, 0.8);
  block(ctx, -w / 2, -0.4, w, 0.8, '#eef3f6', 0.22);
  for (let i = 0; i < n; i++) {
    const u = -w / 2 + (i + 0.5) * 1.1;
    slab(ctx, u - 0.32, -0.28, 0.64, 0.38, 0.14, '#bcd9e6', 0.04);
    slab(ctx, u - 0.05, -0.36, 0.1, 0.22, 0.04, '#9aa3ad', 0.03);
  }
});

/** A row of toilets with doors, against the wall above it. Walk in and you can flush them */
export function toilets(x, y, n, { color = '#5fb8c9', wide = 1.5, deep = 2 } = {}) {
  const out = [];
  for (let i = 0; i <= n; i++) out.push(solid(x + i * wide, y + deep / 2, 0.14, deep, (ctx) => slab(ctx, -0.07, -deep / 2, 0.14, deep, 0.02, color, 0.05)));
  for (let i = 0; i < n; i++) {
    const cx = x + (i + 0.5) * wide;
    out.push({
      x: cx, y: y + 0.6, box: [0.62, 0.8], reach: 1.2, flush: 0,
      paint(ctx) {
        slab(ctx, -0.3, -0.42, 0.6, 0.28, 0.06, '#ffffff', 0.05);
        ctx.beginPath();
        ctx.ellipse(0, 0.12, 0.27, 0.34, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 0.05;
        ctx.strokeStyle = INK;
        ctx.stroke();
      },
      update(dt) {
        this.flush = Math.max(0, this.flush - dt);
      },
      draw(ctx, b) {
        ctx.beginPath();
        ctx.ellipse(0, 0.14, 0.17, 0.23, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#7fd0ee';
        ctx.fill();
        if (this.flush <= 0) return;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.05;
        ctx.beginPath();
        for (let k = 0; k < 14; k++) ctx.lineTo(Math.cos(k * 0.8 - b.time * 14) * k * 0.012, 0.14 + Math.sin(k * 0.8 - b.time * 14) * k * 0.016);
        ctx.stroke();
      },
      spot: {
        r: 1.15, dy: 0.8, icon: '🚽', label: 'SPOEL',
        run(b, t) {
          t.flush = 1.6;
          b.events.sound.flush();
          b.burst(t.x, t.y, { n: 6, color: '#bfeaff', speed: 1.6, size: 0.3 });
        }
      }
    });
  }
  return out;
}

// ---------- Outside ----------

/** You can walk under the crown */
export const tree = (x, y, size = 2, color = '#4c9a4a') => ({
  x, y, r: 0.32, reach: size + 0.6,
  paint(ctx) {
    ctx.fillStyle = 'rgba(20,40,20,0.22)';
    ctx.beginPath();
    ctx.arc(0.5, 0.7, size, 0, Math.PI * 2);
    ctx.fill();
    disc(ctx, 0, 0, 0.34, '#7a4f2e');
  },
  far(ctx) { // from a floor upstairs
    this.over(ctx, { time: 0, me: { x: x + 99, y } });
  },
  over(ctx, b) {
    const under = Math.hypot(b.me.x - x, b.me.y - y) < size + 0.3;
    ctx.globalAlpha = under ? 0.35 : 0.93;
    const sway = Math.sin(b.time * 0.9 + x) * 0.05;
    disc(ctx, sway, -0.1, size, color);
    ctx.fillStyle = 'rgba(255,255,160,0.22)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(sway + Math.cos(i * 1.05 + x) * size * 0.55, -0.1 + Math.sin(i * 1.05 + x) * size * 0.55, size * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
});

export const bush = (x, y, w, h = 0.9, color = '#4c9a4a') => solid(x, y, w, h, (ctx) => {
  ctx.fillStyle = 'rgba(20,40,20,0.2)';
  ctx.fillRect(-w / 2 + 0.1, -h / 2 + 0.15, w, h);
  const n = Math.max(2, Math.round(w / 0.55));
  for (const pass of [0, 1]) {
    for (let i = 0; i < n; i++) {
      const u = -w / 2 + ((i + 0.5) * w) / n;
      const v = (chance(i, x) - 0.5) * h * 0.3;
      if (pass) disc(ctx, u - 0.08, v - 0.1, h * 0.28, 'rgba(255,255,170,0.25)', 0);
      else disc(ctx, u, v, h * 0.55, color, 0.05);
    }
  }
});

/** A parked car from above, its nose to the north */
export const parkedCar = (x, y, color = '#3586e8', a = 0) => solid(x, y, 2.3, 4.6, (ctx) => {
  ctx.fillStyle = 'rgba(20,20,40,0.25)';
  ctx.fillRect(-0.95, -2.05, 2.4, 4.6);
  ctx.fillStyle = INK;
  for (const [u, v] of [[-1.2, -1.6], [0.95, -1.6], [-1.2, 0.9], [0.95, 0.9]]) ctx.fillRect(u, v, 0.25, 0.8);
  slab(ctx, -1.08, -2.25, 2.16, 4.5, 0.55, color, 0.08);
  slab(ctx, -0.86, -1.1, 1.72, 2.6, 0.35, '#8fd0ee', 0.05);
  slab(ctx, -0.8, -0.55, 1.6, 1.5, 0.2, color, 0.04);
  for (const u of [-0.72, 0.72]) disc(ctx, u, -2.05, 0.17, '#fff3b0', 0.03), disc(ctx, u, 2.08, 0.14, '#e8252a', 0.03);
}, { a });

export const bikeRack = (x, y, n) => solid(x, y, n * 0.75, 1.5, (ctx) => {
  const w = n * 0.75;
  for (let i = 0; i < n; i++) {
    if (chance(i, x) < 0.2) continue;
    const u = -w / 2 + (i + 0.5) * 0.75;
    ctx.lineWidth = 0.09;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(u, -0.72);
    ctx.lineTo(u, 0.72);
    ctx.stroke();
    ctx.lineWidth = 0.12;
    ctx.strokeStyle = SHIRTS[(i * 3 + Math.floor(x)) % SHIRTS.length];
    ctx.beginPath();
    ctx.moveTo(u, -0.35);
    ctx.lineTo(u, 0.35);
    ctx.stroke();
    ctx.lineWidth = 0.07;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(u - 0.24, -0.4);
    ctx.lineTo(u + 0.24, -0.4);
    ctx.stroke();
    slab(ctx, u - 0.08, 0.22, 0.16, 0.24, 0.05, INK, 0);
  }
  ctx.lineWidth = 0.07;
  ctx.strokeStyle = '#9aa3ad';
  ctx.strokeRect(-w / 2, -0.95, w, 0.2);
});

// ---------- Music ----------

/** a: 0 when the player sits at the south side, looking north */
export const piano = (x, y, a = 0, color = '#5a3324', more = {}) => solid(x, y, 2.1, 0.95, (ctx) => {
  shade(ctx, 2.1, 0.95);
  block(ctx, -1.05, -0.48, 2.1, 0.95, color, 0.1);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-0.92, 0.04, 1.84, 0.32);
  ctx.fillStyle = INK;
  for (let i = 0; i < 14; i++) {
    ctx.fillRect(-0.92 + i * 0.1314, 0.04, 0.02, 0.32);
    if (i % 7 !== 2 && i % 7 !== 6) ctx.fillRect(-0.92 + i * 0.1314 + 0.09, 0.04, 0.08, 0.19);
  }
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(-0.3, -0.34, 0.6, 0.24);
}, { a, ...more });

export const grandPiano = (x, y, a = 0, color = '#1d1a24', more = {}) => solid(x, y, 2.6, 2.6, (ctx) => {
  ctx.fillStyle = 'rgba(30,15,30,0.25)';
  ctx.beginPath();
  ctx.ellipse(0.15, 0.1, 1.4, 1.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-1.25, 1.2);
  ctx.lineTo(-1.25, -0.9);
  ctx.bezierCurveTo(-1.2, -1.5, -0.2, -1.5, -0.05, -0.85);
  ctx.bezierCurveTo(0.1, -0.2, 1.25, -0.2, 1.25, 0.55);
  ctx.lineTo(1.25, 1.2);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.08;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.ellipse(-0.7, -0.5, 0.28, 0.6, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-1.12, 0.78, 2.24, 0.34);
  ctx.fillStyle = INK;
  for (let i = 0; i < 17; i++) {
    ctx.fillRect(-1.12 + i * 0.1318, 0.78, 0.02, 0.34);
    if (i % 7 !== 2 && i % 7 !== 6) ctx.fillRect(-1.12 + i * 0.1318 + 0.09, 0.78, 0.08, 0.2);
  }
}, { a, ...more });

export const musicStand = (x, y, a = 0) => ({
  x, y, a, reach: 0.8,
  paint(ctx) {
    slab(ctx, -0.42, -0.2, 0.84, 0.4, 0.05, '#4a4552', 0.05);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-0.34, -0.14, 0.32, 0.28);
    ctx.fillRect(0.02, -0.14, 0.32, 0.28);
    ctx.fillStyle = INK;
    for (const u of [-0.3, 0.06]) for (const v of [-0.08, 0, 0.08]) ctx.fillRect(u, v, 0.24, 0.018);
  }
});

export const speaker = (x, y, size = 1) => solid(x, y, 0.9 * size, 0.9 * size, (ctx) => {
  shade(ctx, 0.9 * size, 0.9 * size);
  ctx.scale(size, size);
  block(ctx, -0.45, -0.45, 0.9, 0.9, '#3a3542', 0.6);
  disc(ctx, 0, 0.2, 0.2, '#6b6478', 0.04);
  disc(ctx, 0, -0.04, 0.09, '#6b6478', 0.03);
});
