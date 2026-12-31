/**
 * The Kaarslichtsteeg itself: the cobbles, the old wall behind the houses, the giant candles that light it, garlands of
 * lights, and the harbour at the end where the flying barge to the school is moored. What does not move is painted once.
 */

import {
  INK, at, blocks, box, bricks, clipped, dark, disc, flame, garland, glow, gradient, ivy, letters, light, oval, planks, poly, rng, rounded, shape, stroke,
  tube, twinkle
} from './brush.js';
import { GOLD, candlePost } from './parts.js';
import { HOUSES, STREET } from './houses.js';

const TAU = Math.PI * 2;
const WALL_END = STREET.quay - 2.6;
export const DEEP = 2.75; // how far the street goes on under the houses
const GROUND = { w: 13, h: DEEP + 0.4 };
const WALL = { w: 12, h: 3.3 };
const LIGHTS = ['#ffd23f', '#ff7ac0', '#7ad8ff', '#a8e85a', '#ffb347'];

/** The candles in the street stand between the houses. wax: the colour of the candle */
const between = HOUSES.slice(1).map((h, i) => (HOUSES[i].x + HOUSES[i].w + h.x) / 2);
export const LAMPS = between.slice(0, -1).map((x, i) => ({ x, y: 0.2, s: 1.12 + (i % 3) * 0.08, wax: ['#f6e3b4', '#f2b8c6', '#bfe6d4', '#f6e3b4', '#cfc0f0'][i % 5], seed: i * 1.7 }));

const paint = (w, h, px, draw) => {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * px);
  c.height = Math.ceil(h * px);
  const ctx = c.getContext('2d');
  ctx.setTransform(px, 0, 0, px, 0, 0);
  draw(ctx);
  return c;
};

/** Cobbles that go round: what sticks out on the right comes back in on the left */
function paintGround(px) {
  return paint(GROUND.w, GROUND.h, px, (ctx) => {
    const r = rng(31);
    ctx.fillStyle = '#3a2f58';
    ctx.fillRect(0, 0, GROUND.w, GROUND.h);
    const row = (y, h, long, color, round) => {
      const off = r() * long;
      const n = Math.round(GROUND.w / long);
      const cuts = Array.from({ length: n }, (_, i) => (i + (r() - 0.5) * 0.42) * (GROUND.w / n));
      for (let i = 0; i < n; i++) {
        const x0 = cuts[i] + off;
        const x1 = (i + 1 < n ? cuts[i + 1] : cuts[0] + GROUND.w) + off;
        const k = r();
        const c = k < 0.5 ? dark(color, (0.5 - k) * 0.45) : light(color, (k - 0.5) * 0.34);
        const dy = (r() - 0.5) * h * 0.08;
        for (const x of [x0, x0 - GROUND.w]) {
          if (x > GROUND.w || x + x1 - x0 < 0) continue;
          ctx.beginPath();
          rounded(ctx, x + 0.018, y + 0.018 + dy, x1 - x0 - 0.036, h - 0.036, round);
          ctx.fillStyle = c;
          ctx.fill();
          // Worn smooth: the light of the evening on the top
          ctx.beginPath();
          rounded(ctx, x + 0.05, y + 0.03 + dy, x1 - x0 - 0.1, h * 0.3, round * 0.6);
          ctx.fillStyle = `rgba(255,226,190,${0.08 + r() * 0.09})`;
          ctx.fill();
        }
      }
    };
    // The pavement along the houses, its kerb, and the street, with larger stones closer by
    row(0, 0.19, 0.72, '#a08aa4', 0.03);
    row(0.19, 0.22, 0.8, '#9a849f', 0.03);
    ctx.fillStyle = '#2f2549';
    ctx.fillRect(0, 0.41, GROUND.w, 0.2);
    row(0.41, 0.13, 1.1, '#c3aebb', 0.04);
    let y = 0.6;
    for (let h = 0.17; y < GROUND.h; h *= 1.1) {
      row(y, h, 0.24 + h * 0.95, '#7b6b92', h * 0.32);
      y += h;
    }
    // Two puddles with the sky in them
    for (const [px0, py, rx, ry] of [[3.4, 1.52, 0.95, 0.15], [9.7, 2.1, 1.2, 0.2]]) {
      oval(ctx, px0, py, rx, ry, 'rgba(30,20,70,0.55)', 0);
      oval(ctx, px0, py + 0.01, rx * 0.95, ry * 0.88, gradient(ctx, 0, py - ry, 0, py + ry, '#8a5aa8', '#4a3a88'), 0);
      oval(ctx, px0 - rx * 0.35, py - ry * 0.25, rx * 0.34, ry * 0.2, 'rgba(255,214,180,0.6)', 0);
      oval(ctx, px0 + rx * 0.4, py + ry * 0.25, rx * 0.2, ry * 0.12, 'rgba(255,240,214,0.5)', 0);
    }
    // Leaves and straws that blew in
    for (let i = 0; i < 26; i++) {
      const x = r() * GROUND.w;
      const ly = 0.5 + r() * 2.3;
      oval(ctx, x, ly, 0.05 + r() * 0.03, 0.022, ['#d9983f', '#b85a34', '#8fae4a'][Math.floor(r() * 3)], 0.01, r() * 3);
    }
    ctx.fillStyle = gradient(ctx, 0, 0, 0, GROUND.h, 'rgba(255,176,96,0.3)', [0.3, 'rgba(255,150,110,0.12)'], [0.62, 'rgba(50,26,100,0.22)'], 'rgba(24,12,60,0.72)');
    ctx.fillRect(0, 0, GROUND.w, GROUND.h);
  });
}

const POSTERS = [
  { x: 1.5, title: 'GEZOCHT', lines: ['een sok.', 'Paars. Loopt', 'zelf weg.'], c: '#fff3d0' },
  { x: 4.6, title: 'KAASMARKT', lines: ['elke volle maan', 'om middernacht'], c: '#ffe08a' },
  { x: 7.8, title: 'TE KOOP', lines: ['vliegend tapijt.', 'Weg = weg.'], c: '#d8f0ff' },
  { x: 10.6, title: 'LES', lines: ['Onzichtbaar', 'worden? Kom', 'gewoon langs!'], c: '#ffe0ec' }
];

/** The wall you see between the houses, with ivy over the top and things stuck on it */
function paintWall(px) {
  return paint(WALL.w, WALL.h, px, (ctx) => {
    const r = rng(77);
    ctx.translate(0, WALL.h);
    clipped(ctx, () => ctx.rect(0, -2.75, WALL.w, 2.75), () => bricks(ctx, 0, -2.75, WALL.w, 2.75, '#8a4f5e', r));
    blocks(ctx, 0, -2.92, WALL.w, 0.22, '#a898a8', r, 0.24);
    for (const p of POSTERS) {
      at(ctx, p.x, -1.55, () => {
        poly(ctx, [-0.42, -0.5, 0.42, -0.52, 0.43, 0.48, -0.41, 0.5], p.c, 0.03);
        letters(ctx, p.title, 0, -0.32, 0.14, { fill: '#7a2f3f' });
        p.lines.forEach((l, i) => letters(ctx, l, 0, -0.1 + i * 0.16, 0.105, { fill: '#4a2f3a', weight: 700 }));
      }, (r() - 0.5) * 0.12);
    }
    ivy(ctx, [0, -2.9, 1.4, -2.95, 3, -2.85, 4.4, -2.95, 6, -2.88, 7.6, -2.95, 9, -2.86, 10.6, -2.94, 12, -2.9], r, { size: 0.15, every: 0.07 });
    for (const x of [0.4, 3.1, 6.3, 9.2, 11.7]) ivy(ctx, [x, -2.8, x + 0.15, -2.1, x - 0.05, -1.5], r, { size: 0.13, every: 0.1 });
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = gradient(ctx, 0, -3.3, 0, 0, 'rgba(38,22,92,0.62)', 'rgba(58,28,84,0.5)');
    ctx.fillRect(0, -3.3, WALL.w, 3.3);
  });
}

export class Street {
  constructor() {
    this.size = 0;
  }

  prepare(size) {
    if (this.size === size) return;
    this.size = size;
    this.ground = paintGround(size);
    this.wall = paintWall(size);
    this.posts = LAMPS.map((l) => paint(1.6, 3.1, size, (ctx) => candlePost(ctx, 0.8, 2.95, l.s, l.wax)));
  }

  release() {
    if (!this.size) return;
    for (const c of [this.ground, this.wall, ...this.posts]) c.width = c.height = 0;
    this.size = 0;
  }

  /** Behind the houses. ctx in units, from: x of the left edge of the screen, to: of the right */
  drawWall(ctx, from, to) {
    for (let x = Math.floor(from / WALL.w) * WALL.w; x < to; x += WALL.w) {
      if (x + WALL.w <= STREET.quay) ctx.drawImage(this.wall, x, -WALL.h, WALL.w + 0.01, WALL.h);
      else if (x < STREET.quay) {
        clipped(ctx, () => ctx.rect(x, -WALL.h, WALL_END - x, WALL.h), () => ctx.drawImage(this.wall, x, -WALL.h, WALL.w, WALL.h));
      }
    }
    if (to > WALL_END - 1) drawPillar(ctx, WALL_END);
  }

  drawGround(ctx, from, to) {
    const { quay } = STREET;
    for (let x = Math.floor(from / GROUND.w) * GROUND.w; x < Math.min(to, quay); x += GROUND.w) {
      if (x + GROUND.w <= quay) ctx.drawImage(this.ground, x, 0, GROUND.w + 0.01, GROUND.h);
      else clipped(ctx, () => ctx.rect(x, 0, quay - x, GROUND.h), () => ctx.drawImage(this.ground, x, 0, GROUND.w, GROUND.h));
    }
  }

  /** The light of the candles and the windows on the stones */
  drawPools(ctx, from, to, time) {
    for (const l of LAMPS) {
      if (l.x < from - 4 || l.x > to + 4) continue;
      const on = 0.4 + Math.sin(time * 5 + l.seed * 3) * 0.03;
      at(ctx, l.x, 0.95, () => glow(ctx, 0, 0, 3.1, '#ffb45a', on), 0, 1, 0.34);
    }
    for (const h of HOUSES) {
      if (h.closed || h.x + h.w < from || h.x > to || h.id === 'jetty') continue;
      at(ctx, h.x + h.door, 0.32, () => glow(ctx, 0, 0, 2.1, '#ffcf7a', 0.4), 0, 1, 0.3);
    }
  }

  drawLamps(ctx, from, to, time) {
    LAMPS.forEach((l, i) => {
      if (l.x < from - 4 || l.x > to + 4) return;
      ctx.drawImage(this.posts[i], l.x - 0.8, l.y - 2.95, 1.6, 3.1);
      const top = l.y - 2.44 * l.s;
      flame(ctx, l.x, top, 0.5 * l.s, time, l.seed, l.color || '#ffb52e');
      glow(ctx, l.x, top - 0.2, 3.7, l.color || '#ffb45a', 0.3 + Math.sin(time * 6 + l.seed) * 0.02);
    });
  }

  /** Lights over the street, from house to house, so that the name on every house stays free */
  drawGarlands(ctx, from, to, time) {
    for (let i = 0; i < between.length; i++) {
      const x0 = i ? between[i - 1] : STREET.from - 2;
      const x1 = i < between.length - 1 ? between[i] : WALL_END;
      if (x1 < from || x0 > to) continue;
      garland(ctx, x0, HANGS, x1, HANGS, SAG[HOUSES[i].id] ?? 0.5, time, LIGHTS, Math.max(7, Math.round((x1 - x0) * 1.15)));
    }
  }
}

/** Where the wall ends and the harbour begins; the last garland hangs from its pole */
function drawPillar(ctx, x) {
  tube(ctx, () => {
    ctx.moveTo(x, -3);
    ctx.lineTo(x, HANGS - 0.06);
  }, '#5a4a78', 0.09, 0.04);
  disc(ctx, x, HANGS - 0.1, 0.1, GOLD, 0.03);
  box(ctx, x - 0.36, -3, 0.72, 3.05, 0.04, gradient(ctx, x - 0.36, 0, x + 0.36, 0, '#8a7a9c', '#6b5a86', '#40335f'), 0.06);
  for (let y = -2.55; y < 0; y += 0.5) stroke(ctx, [x - 0.34, y, x + 0.34, y], 'rgba(28,18,54,0.45)', 0.03);
  box(ctx, x - 0.47, -3.2, 0.94, 0.24, 0.05, '#9a8aac', 0.055);
  letters(ctx, 'HAVEN', x, -1.8, 0.17, { fill: '#ffe9a0', edge: INK, line: 0.2 });
}

const HANGS = -4.32;
const SAG = { gate: 0.5, bakery: 0.32, books: 0.72, candles: 0.66, wands: 0.8, robes: 0.72, bank: 0.88, cauldrons: 0.1, owls: 0.14, potions: 0.3, brooms: 0.6, fireworks: 0.95 };

// ---------- The harbour ----------

/** Water with the lights of the evening in it, from x0 to x1; ctx in units */
export function drawWater(ctx, x0, x1, time) {
  const top = -0.05;
  ctx.fillStyle = gradient(ctx, 0, top, 0, DEEP + 0.4, '#8a4f98', [0.25, '#4f3a92'], '#1c1650');
  ctx.fillRect(x0, top, x1 - x0, DEEP + 0.5);
  for (let i = 0; i < 9; i++) {
    const y = top + 0.1 + i * i * 0.034 + i * 0.05;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 0.35) ctx.lineTo(x, y + Math.sin(x * 2.1 + time * 1.4 + i * 2) * 0.02 * (1 + i * 0.3));
    ctx.lineWidth = 0.022 + i * 0.004;
    ctx.strokeStyle = `rgba(255,${200 - i * 6},${190 + i * 6},${0.34 - i * 0.025})`;
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const x = x0 + ((i * 2.37) % (x1 - x0));
    const on = Math.sin(time * 2 + i * 1.9);
    if (on > 0.2) oval(ctx, x + Math.sin(time + i) * 0.06, 0.2 + ((i * 0.53) % 2), 0.17 * on, 0.022, 'rgba(255,226,150,0.85)', 0);
  }
}

/**
 * The flying barge of the school: an old Dutch sailing barge that hangs in the air on stars. (0, 0) is the middle of its
 * keel, about 7 long, the bow to the right. o: time, sail (0 to 1: how far it is up)
 */
export function drawBarge(ctx, o = {}) {
  const { time = 0, sail = 0.35 } = o;
  glow(ctx, 0, 0.1, 4.6, '#7ad8ff', 0.5 + Math.sin(time * 1.6) * 0.06);
  for (let i = 0; i < 16; i++) {
    const k = (time * 0.35 + i / 16) % 1;
    twinkle(ctx, -3 + ((i * 1.7) % 6), 0.1 + k * 0.9, 0.12 * (1 - k), i % 2 ? '#bff0ff' : '#fff3b0', 1 - k);
  }
  // Mast, boom and sail
  stroke(ctx, [0.5, -5.95, -3.2, -0.9], INK, 0.03);
  tube(ctx, () => {
    ctx.moveTo(0.5, -0.6);
    ctx.lineTo(0.5, -6);
  }, '#a8703a', 0.13, 0.045);
  const wind = Math.sin(time * 1.1) * 0.12;
  const top = -2 - sail * 3.6;
  shape(ctx, () => {
    ctx.moveTo(0.42, -1.75);
    ctx.lineTo(0.42, top);
    ctx.quadraticCurveTo(-0.6, top - 0.22, -1.1 - sail * 0.5, top - 0.28);
    ctx.quadraticCurveTo(-2.9 - wind - sail * 0.4, -2.9, -2.95, -1.6);
    ctx.closePath();
  }, gradient(ctx, -3, 0, 0.5, 0, '#8a3f2e', '#c4603a', '#a84f32'), 0.055);
  if (sail > 0.3) {
    at(ctx, -1.15 - wind * 0.5, (top - 1.75) / 2 - 0.1, () => {
      glow(ctx, 0, 0, 1.1 * sail, '#ffe27a', 0.7);
      disc(ctx, 0, 0, 0.45, '#ffe08a', 0.035);
      letters(ctx, 'G', 0, 0.03, 0.62, { fill: '#8a3f2e' });
    }, 0, 0.5 + sail * 0.6);
  }
  tube(ctx, () => {
    ctx.moveTo(0.45, -1.68);
    ctx.lineTo(-3.1, -1.52);
  }, '#a8703a', 0.09, 0.035);
  // Jib
  shape(ctx, () => {
    ctx.moveTo(0.62, -1.4 - sail * 3.9);
    ctx.quadraticCurveTo(1.7 + wind, -2.4, 3.1, -1);
    ctx.lineTo(0.62, -1.25);
    ctx.closePath();
  }, gradient(ctx, 0.6, 0, 3, 0, '#f4e2bc', '#d9b888'), 0.05);
  stroke(ctx, [0.5, -5.95, 3.3, -0.95], INK, 0.03);
  // Pennant
  shape(ctx, () => {
    ctx.moveTo(0.5, -6.1);
    ctx.quadraticCurveTo(1 + wind, -6.25, 1.65, -5.95 + wind * 0.6);
    ctx.quadraticCurveTo(1 + wind, -5.95, 0.5, -5.78);
    ctx.closePath();
  }, '#c4303a', 0.04);
  disc(ctx, 0.5, -6.12, 0.09, GOLD, 0.03);
  o.crew?.(ctx);
  // Hull with leeboard
  const hull = () => {
    ctx.moveTo(-3.55, -1.02);
    ctx.quadraticCurveTo(-3.5, -0.15, -2.7, 0);
    ctx.lineTo(2.4, 0);
    ctx.quadraticCurveTo(3.4, -0.12, 3.75, -1.22);
    ctx.quadraticCurveTo(0, -0.55, -3.55, -1.02);
    ctx.closePath();
  };
  shape(ctx, hull, gradient(ctx, 0, -1.1, 0, 0, '#b0703c', '#7a4526', '#4f2c1e'), 0.07);
  clipped(ctx, hull, () => {
    for (const y of [-0.62, -0.4, -0.2]) stroke(ctx, [-3.6, y - 0.08, 0, y + 0.06, 3.7, y - 0.1], 'rgba(42,20,20,0.45)', 0.025);
    stroke(ctx, [-3.6, -0.88, -1, -0.65, 1.4, -0.66, 3.8, -1.05], '#2f8f7a', 0.13);
    stroke(ctx, [-3.6, -0.8, -1, -0.57, 1.4, -0.58, 3.8, -0.96], GOLD, 0.03);
  });
  shape(ctx, () => ctx.ellipse(-0.55, -0.22, 0.36, 0.72, 0.16, 0, TAU), gradient(ctx, -0.9, 0, -0.2, 0, '#c98a4c', '#8a5430'), 0.055);
  disc(ctx, -0.5, -0.72, 0.07, GOLD, 0.025);
  // Cabin with lit windows
  shape(ctx, () => {
    ctx.moveTo(-3, -0.95);
    ctx.lineTo(-2.92, -1.38);
    ctx.quadraticCurveTo(-2.1, -1.52, -1.3, -1.32);
    ctx.lineTo(-1.25, -0.78);
    ctx.closePath();
  }, '#3f7a6a', 0.05);
  for (const x of [-2.62, -2.1, -1.6]) {
    disc(ctx, x, -1.1, 0.13, '#ffe08a', 0.035);
    glow(ctx, x, -1.1, 0.6, '#ffb347', 0.5);
  }
  letters(ctx, 'De Goudvonk', 1.75, -0.36, 0.27, { fill: '#ffe9a0', edge: INK, line: 0.14 });
  // Lanterns on the bow and the stern
  for (const [x, y] of [[3.72, -1.42], [-3.55, -1.24]]) {
    stroke(ctx, [x, y + 0.24, x, y - 0.05], INK, 0.05);
    disc(ctx, x, y - 0.16, 0.14, '#ffe9a0', 0.035);
    glow(ctx, x, y - 0.16, 1.2, '#ffb347', 0.7 + Math.sin(time * 7 + x) * 0.07);
  }
}

/** The wooden landing stage beside the barge, from the quay on */
export function drawPier(ctx, x0, x1) {
  const r = rng(9);
  for (let x = x0 + 0.4; x < x1; x += 1.6) {
    box(ctx, x - 0.11, 0.2, 0.22, 1.5, 0.06, '#6b4530', 0.05);
    box(ctx, x - 0.14, 1.28, 0.28, 1.5, 0.07, '#7a5038', 0.055);
  }
  poly(ctx, [x0 - 0.1, 0.16, x1, 0.16, x1 + 0.35, 1.42, x0 - 0.1, 1.42], '#a8754a', 0.06);
  clipped(ctx, () => {
    ctx.moveTo(x0 - 0.1, 0.16);
    ctx.lineTo(x1, 0.16);
    ctx.lineTo(x1 + 0.35, 1.42);
    ctx.lineTo(x0 - 0.1, 1.42);
  }, () => {
    planks(ctx, x0 - 0.1, 0.16, x1 - x0 + 0.6, 1.3, '#9a6a48', r, 0.36);
    ctx.fillStyle = gradient(ctx, 0, 0.16, 0, 1.42, 'rgba(70,34,110,0.4)', 'rgba(60,26,90,0.12)');
    ctx.fillRect(x0 - 0.2, 0, x1 - x0 + 1, 1.6);
  });
  box(ctx, x0 - 0.12, 1.4, x1 - x0 + 0.48, 0.17, 0.03, '#7a4f34', 0.05);
}

/** Barrels, crates and pots with flowers that stand about in the street; x between houses, y how far to the front */
export function drawProps(ctx, from, to) {
  for (const p of PROPS) if (p.x > from - 1 && p.x < to + 1) at(ctx, p.x, p.y, () => LOOKS[p.look](ctx), 0, p.s || 1);
}

const barrel = (ctx, lid) => {
  oval(ctx, 0.05, 0.01, 0.36, 0.08, 'rgba(20,10,36,0.35)', 0);
  shape(ctx, () => {
    ctx.moveTo(-0.24, 0);
    ctx.quadraticCurveTo(-0.36, -0.36, -0.24, -0.72);
    ctx.lineTo(0.24, -0.72);
    ctx.quadraticCurveTo(0.36, -0.36, 0.24, 0);
    ctx.closePath();
  }, gradient(ctx, -0.3, 0, 0.3, 0, '#c08a54', '#8a5a34', '#543022'), 0.05);
  for (const y of [-0.18, -0.54]) stroke(ctx, [-0.29, y, 0.29, y], '#4a4458', 0.06);
  oval(ctx, 0, -0.72, 0.24, 0.07, lid, 0.045);
};
const LOOKS = {
  barrel: (ctx) => barrel(ctx, '#6b4530'),
  frogs(ctx) {
    barrel(ctx, '#3f8f5a');
    for (const [x, y] of [[-0.09, -0.8], [0.1, -0.83]]) {
      oval(ctx, x, y, 0.1, 0.08, '#6cba4a', 0.028);
      for (const d of [-0.05, 0.05]) disc(ctx, x + d, y - 0.075, 0.035, '#fff', 0.02);
    }
  },
  crate(ctx) {
    oval(ctx, 0.06, 0.01, 0.46, 0.08, 'rgba(20,10,36,0.35)', 0);
    const r = rng(4);
    clipped(ctx, () => ctx.rect(-0.38, -0.6, 0.76, 0.6), () => planks(ctx, -0.38, -0.6, 0.76, 0.6, '#b07a48', r, 0.2, false));
    shape(ctx, () => ctx.rect(-0.38, -0.6, 0.76, 0.6), null, 0.05);
    stroke(ctx, [-0.34, -0.05, 0.34, -0.55], '#7a4a2a', 0.09);
    letters(ctx, 'BREEKBAAR', 0, -0.3, 0.115, { fill: '#fff3c4', edge: INK, line: 0.2 });
  },
  pot(ctx) {
    oval(ctx, 0.04, 0.01, 0.3, 0.07, 'rgba(20,10,36,0.35)', 0);
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.27;
      const d = 0.42 + (i % 3) * 0.1;
      const x = Math.cos(a) * d;
      const y = -0.36 + Math.sin(a) * d;
      stroke(ctx, [0, -0.32, x, y], '#3f8f4a', 0.045);
      const c = ['#ffd23f', '#ff9fc0', '#c6a6ff'][i % 3];
      for (let p = 0; p < 6; p++) oval(ctx, x + Math.cos(p * 1.047) * 0.075, y + Math.sin(p * 1.047) * 0.075, 0.055, 0.035, c, 0.012, p * 1.047);
      disc(ctx, x, y, 0.045, '#7a4a22', 0);
    }
    poly(ctx, [-0.24, -0.36, 0.24, -0.36, 0.17, 0, -0.17, 0], gradient(ctx, -0.24, 0, 0.24, 0, '#e08a5a', '#a84f34'), 0.05);
    box(ctx, -0.28, -0.42, 0.56, 0.12, 0.03, '#d97a4c', 0.045);
  },
  pumpkin(ctx) {
    oval(ctx, 0.04, 0.01, 0.36, 0.07, 'rgba(20,10,36,0.35)', 0);
    for (const x of [-0.17, 0.17, 0]) oval(ctx, x, -0.24, 0.19, 0.24, gradient(ctx, x - 0.2, 0, x + 0.2, 0, '#ffb04a', '#e87a24', '#b85418'), 0.04);
    stroke(ctx, [0, -0.46, 0.05, -0.6], '#4f8a3a', 0.08);
    for (const x of [-0.12, 0.12]) poly(ctx, [x - 0.06, -0.24, x + 0.06, -0.24, x, -0.35], '#ffe9a0', 0.02);
    shape(ctx, () => {
      ctx.moveTo(-0.18, -0.16);
      ctx.quadraticCurveTo(0, 0.02, 0.18, -0.16);
      ctx.quadraticCurveTo(0, -0.08, -0.18, -0.16);
    }, '#ffe9a0', 0.02);
    glow(ctx, 0, -0.2, 0.9, '#ffb347', 0.5);
  },
  books(ctx) {
    oval(ctx, 0.04, 0.01, 0.36, 0.07, 'rgba(20,10,36,0.35)', 0);
    ['#a8433f', '#2f7a6a', '#4a3fa8', '#c98a2b'].forEach((c, i) => {
      at(ctx, ((i * 5) % 3) * 0.03 - 0.03, -i * 0.14, () => {
        box(ctx, -0.3, -0.14, 0.6, 0.14, 0.02, c, 0.035);
        box(ctx, 0.2, -0.115, 0.09, 0.09, 0.01, '#f4e6c2', 0.015);
      });
    });
  }
};
const LOOK_ORDER = ['pot', 'crate', 'pumpkin', 'barrel', 'books', 'frogs'];
const PROPS = between.slice(0, -1).flatMap((x, i) => [
  { x: x - 0.62, y: 0.32, look: LOOK_ORDER[(i * 2) % 6], s: 0.95 },
  { x: x + 0.66, y: 0.36, look: LOOK_ORDER[(i * 2 + 3) % 6], s: 0.9 }
]).filter((p) => HOUSES.every((h) => Math.abs(p.x - h.x - h.door) > 1.25));
