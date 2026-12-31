/**
 * Café Het Zonnetje in the Keizerstraat from the inside: a wooden floor, walls of bricks full of paintings, wooden tables with
 * black chairs, and a vase with yellow flowers on the bar. The guests are perfectly ordinary. You come in at the front, and the
 * garden is through the door at the back.
 *
 * Units of about a metre: x to the right, y over the floor to the front (0 is at the back wall); what is at height h is
 * drawn h higher. A thing is { id, x, y, box (around (x, y): left, top, w, h), still(ctx, r) painted once, before(ctx, time, now)
 * and live(ctx, time, now) every frame }, in units of its own that are larger to the front (zonnetje.js). now: { talk: who talks,
 * look(x): which way to look to see you, knows: have you been in the Kaarslichtsteeg }.
 */

import {
  INK, SANS, alpha, at, box, bricks, clipped, dark, disc, glow, gradient, leaf, letters, light, oval, planks, poly, puff, rounded, shape, star,
  stroke
} from './brush.js';
import { GOLD, blossom, board } from './parts.js';
import { drawCat, drawGuest } from './guests.js';
import { HATS, drawCritter } from './folk.js';
import { broom, waffle } from './houses.js';

const W = 17;
const DEEP = 5.9;
const WALL = 4.9;
const DOOR = { x: 14.8, w: 1.7, h: 3.25 };
const WOOD = '#a8693a';
const BLACK = '#2e2a36';

/** A flower with yellow petals around a dark heart; r is its size */
export function sunflower(ctx, x, y, r, turn = 0, petals = 13) {
  for (const [n, d, c] of [[petals, 1, '#f2a71e'], [petals, 0.86, '#ffcf33']]) {
    for (let i = 0; i < n; i++) {
      const a = turn + ((i + (d < 1 ? 0.5 : 0)) / n) * Math.PI * 2;
      oval(ctx, x + Math.cos(a) * r * 0.66 * d, y + Math.sin(a) * r * 0.66 * d, r * 0.36, r * 0.15, c, r * 0.045, a);
    }
  }
  disc(ctx, x, y, r * 0.44, gradient(ctx, x - r * 0.3, y - r * 0.3, x + r * 0.3, y + r * 0.3, '#9a5f2a', '#5a3318'), r * 0.07);
  for (let i = 0; i < 9; i++) disc(ctx, x + Math.cos(i * 2.4) * r * 0.034 * i, y + Math.sin(i * 2.4) * r * 0.034 * i, r * 0.036, '#e0a24a', 0);
}

// ---------- On the wall ----------

/** A painting in a frame; draw() fills (0, 0) to (w, h) */
function painting(ctx, x, y, w, h, wood, draw, lamp = true) {
  box(ctx, x - 0.1, y - 0.05, w + 0.26, h + 0.27, 0.04, 'rgba(30,14,30,0.4)', 0);
  box(ctx, x - 0.13, y - 0.13, w + 0.26, h + 0.26, 0.05, gradient(ctx, x, y, x + w, y + h, light(wood, 0.4), wood, dark(wood, 0.3)), 0.05);
  shape(ctx, () => rounded(ctx, x - 0.065, y - 0.065, w + 0.13, h + 0.13, 0.03), null, 0.022, alpha(dark(wood, 0.6), 0.7));
  at(ctx, x, y, () => {
    clipped(ctx, () => ctx.rect(0, 0, w, h), draw);
    shape(ctx, () => ctx.rect(0, 0, w, h), null, 0.035);
  });
  if (!lamp) return;
  stroke(ctx, [x + w / 2, y - 0.13, x + w / 2, y - 0.3, x + w / 2, y - 0.31], INK, 0.045);
  box(ctx, x + w / 2 - 0.24, y - 0.37, 0.48, 0.1, 0.05, GOLD, 0.035);
}

function paintArt(ctx, r) {
  // Sunflowers in a cheese
  painting(ctx, 0.95, -4.2, 1.75, 2.05, '#c9923a', () => {
    ctx.fillStyle = gradient(ctx, 0, 0, 0, 2.05, '#7cc4c0', '#bfe3c8');
    ctx.fillRect(0, 0, 1.75, 2.05);
    for (let i = 0; i < 60; i++) stroke(ctx, [r() * 1.75, r() * 1.6, r() * 1.75, r() * 1.6].map((v, k, l) => (k === 2 ? l[0] + 0.14 : k === 3 ? l[1] + 0.05 : v)), 'rgba(255,255,255,0.22)', 0.03);
    ctx.fillStyle = '#d98a3a';
    ctx.fillRect(0, 1.62, 1.75, 0.5);
    for (const [x, y] of [[0.42, 0.75], [0.86, 0.44], [1.32, 0.72], [0.66, 1.05], [1.1, 1.02]]) {
      ctx.beginPath();
      ctx.moveTo(0.87, 1.5);
      ctx.quadraticCurveTo(0.87, 1.15, x, y);
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = '#3f7f3a';
      ctx.stroke();
    }
    disc(ctx, 0.87, 1.6, 0.34, gradient(ctx, 0.5, 1.3, 1.2, 1.9, '#ffe27a', '#e8a530'), 0.04);
    ctx.fillStyle = '#c4403a';
    ctx.fillRect(0.55, 1.68, 0.64, 0.14);
    for (const [x, y, s] of [[0.42, 0.75, 0.3], [0.86, 0.44, 0.34], [1.32, 0.72, 0.3], [0.66, 1.05, 0.25], [1.1, 1.02, 0.27]]) sunflower(ctx, x, y, s, x * 4, 11);
  });
  // The sun comes up over the polder. Or is it a cheese?
  painting(ctx, 11.98, -4.3, 1.5, 0.98, '#7a4a2a', () => {
    ctx.fillStyle = gradient(ctx, 0, 0, 0, 0.7, '#ff9a5a', '#ffd98a');
    ctx.fillRect(0, 0, 1.5, 0.7);
    disc(ctx, 0.62, 0.55, 0.32, '#ffd23f', 0.035);
    for (const [x, y, s] of [[0.52, 0.42, 0.05], [0.72, 0.38, 0.035], [0.7, 0.52, 0.045]]) disc(ctx, x, y, s, '#e8a530', 0);
    ctx.fillStyle = gradient(ctx, 0, 0.6, 0, 1, '#7fc05a', '#3f8a4a');
    ctx.fillRect(0, 0.62, 1.5, 0.4);
    poly(ctx, [0.5, 1, 0.66, 0.62, 0.7, 0.62, 0.86, 1], '#8fd0f0', 0);
    poly(ctx, [1.12, 0.66, 1.16, 0.4, 1.28, 0.4, 1.32, 0.66], '#4a3040', 0);
    for (let i = 0; i < 4; i++) stroke(ctx, [1.22, 0.4, 1.22 + Math.cos(i * 1.57 + 0.5) * 0.24, 0.4 + Math.sin(i * 1.57 + 0.5) * 0.24], '#4a3040', 0.035);
  });
  // A thoughtful one
  painting(ctx, 12.15, -2.92, 1.16, 1.12, '#4a3a55', () => {
    ctx.fillStyle = '#f3e4c4';
    ctx.fillRect(0, 0, 1.16, 1.12);
    waffle(ctx, 0.58, 0.46, 0.34);
    letters(ctx, 'Dit is geen wafel.', 0.58, 0.96, 0.125, { fill: '#5a3a2a', weight: 700 });
  }, false);
  // The cat with the pearl
  painting(ctx, 16, -4.05, 0.92, 1.2, GOLD, () => {
    ctx.fillStyle = '#1d1a24';
    ctx.fillRect(0, 0, 0.92, 1.2);
    poly(ctx, [0.1, 1.25, 0.24, 0.82, 0.7, 0.82, 0.86, 1.25], '#a87a34', 0.03);
    poly(ctx, [0.62, 0.3, 0.86, 0.5, 0.8, 1.05, 0.68, 0.7], '#e8c04a', 0.03);
    for (const [a, b] of [[0.24, 0.36], [0.56, 0.68]]) poly(ctx, [a, 0.42, (a + b) / 2, 0.16, b + 0.04, 0.4], '#f09a3e', 0.03);
    disc(ctx, 0.46, 0.55, 0.26, '#f3a24a', 0.03);
    shape(ctx, () => {
      ctx.moveTo(0.18, 0.5);
      ctx.quadraticCurveTo(0.42, 0.18, 0.74, 0.46);
      ctx.quadraticCurveTo(0.46, 0.34, 0.18, 0.5);
    }, '#3f7fd0', 0.028);
    for (const x of [0.36, 0.54]) {
      oval(ctx, x, 0.56, 0.05, 0.055, '#fff', 0.014);
      disc(ctx, x + 0.01, 0.565, 0.028, INK, 0);
    }
    poly(ctx, [0.43, 0.65, 0.48, 0.65, 0.455, 0.68], '#d8606a', 0);
    disc(ctx, 0.68, 0.78, 0.05, '#f4f6ff', 0.018);
  });
}

function paintRoom(ctx, r) {
  // Above the wall: beams
  ctx.fillStyle = '#2c1a24';
  ctx.fillRect(-3, -9, W + 6, 9);
  clipped(ctx, () => ctx.rect(-3, -WALL, W + 6, WALL), () => {
    bricks(ctx, -3, -WALL, W + 6, WALL, '#b8664a', r, { old: 0.75, h: 0.2, w: 0.52 });
    ctx.fillStyle = gradient(ctx, 0, -WALL, 0, 0, 'rgba(50,16,30,0.5)', 'rgba(255,214,150,0.08)', 'rgba(255,214,150,0.02)', 'rgba(50,16,30,0.2)');
    ctx.fillRect(-3, -WALL, W + 6, WALL);
  });
  for (const x of [2.5, 7.2, 12.6]) glow(ctx, x, -3, 3.4, '#ffcf8a', 0.4);
  box(ctx, -3, -WALL - 0.38, W + 6, 0.44, 0.04, gradient(ctx, 0, -WALL - 0.4, 0, -WALL, '#8a5a34', '#5a3520'), 0.06);
  // Panels along the bottom
  for (const [a, b] of [[-3, DOOR.x - DOOR.w / 2 - 0.2], [DOOR.x + DOOR.w / 2 + 0.2, W + 3]]) {
    planks(ctx, a, -1.12, b - a, 1.12, '#93592f', r, 0.42);
    box(ctx, a, -1.22, b - a, 0.14, 0.03, '#b8763f', 0.045);
    box(ctx, a, -0.14, b - a, 0.16, 0.02, '#6b3f22', 0.04);
  }
  paintArt(ctx, r);
  // Shelves behind the bar, with everything a café needs
  for (const y of [-3.25, -2.3]) {
    box(ctx, 4.7, y + 0.03, 5.2, 0.12, 0, 'rgba(30,14,30,0.35)', 0);
    box(ctx, 4.65, y, 5.2, 0.11, 0.03, WOOD, 0.045);
    for (let x = 4.85, i = 0; x < 9.6; i++) {
      const kind = Math.floor(r() * 4);
      if (kind === 0) {
        const c = ['#e8443a', '#3f8fd0', '#ffd23f', '#4bb05a', '#f4f0e4'][i % 5];
        for (const d of r() < 0.5 ? [0] : [0, -0.2]) {
          box(ctx, x, y - 0.21 + d, 0.27, 0.2, 0.05, c, 0.032);
          shape(ctx, () => ctx.arc(x + 0.29, y - 0.11 + d, 0.06, -1.4, 1.4), null, 0.03);
        }
        x += 0.45;
      } else if (kind === 1) {
        const c = ['#6abf8a', '#c4603a', '#8a6ad0', '#e8a530'][i % 4];
        const h = 0.42 + r() * 0.16;
        box(ctx, x, y - h, 0.19, h, 0.04, gradient(ctx, x, 0, x + 0.19, 0, light(c, 0.4), c, dark(c, 0.2)), 0.032);
        box(ctx, x + 0.055, y - h - 0.17, 0.08, 0.19, 0.02, dark(c, 0.1), 0.028);
        box(ctx, x + 0.02, y - h * 0.62, 0.15, 0.16, 0.01, '#fff6dc', 0.015);
        x += 0.29;
      } else if (kind === 2) {
        disc(ctx, x + 0.2, y - 0.17, 0.17, gradient(ctx, x, y - 0.3, x + 0.4, y, '#ffffff', '#b8d0ea'), 0.034);
        stroke(ctx, [x + 0.36, y - 0.2, x + 0.48, y - 0.32], INK, 0.05);
        disc(ctx, x + 0.2, y - 0.36, 0.04, '#3f6fc0', 0.022);
        shape(ctx, () => star(ctx, x + 0.2, y - 0.16, 0.08, 4, 0.4), '#3f6fc0', 0);
        x += 0.58;
      } else {
        box(ctx, x, y - 0.4, 0.3, 0.4, 0.05, 'rgba(220,240,255,0.75)', 0.034);
        for (let k = 0; k < 9; k++) disc(ctx, x + 0.06 + (k % 3) * 0.09, y - 0.07 - Math.floor(k / 3) * 0.09, 0.045, ['#d99a4a', '#e8443a', '#f6e6b0'][(k + i) % 3], 0.012);
        box(ctx, x - 0.02, y - 0.47, 0.34, 0.09, 0.03, '#d9b23a', 0.03);
        x += 0.42;
      }
    }
  }
  board(ctx, 'Het Zonnetje', 7.25, -4.25, 3.9, 0.82, { color: '#7a3b22', size: 0.56 });
  for (const s of [-1, 1]) at(ctx, 7.25 + s * 2.32, -4.25, () => {
    for (let i = 0; i < 12; i++) stroke(ctx, [Math.cos(i * 0.5236) * 0.23, Math.sin(i * 0.5236) * 0.23, Math.cos(i * 0.5236) * 0.34, Math.sin(i * 0.5236) * 0.34], GOLD, 0.055);
    disc(ctx, 0, 0, 0.19, '#ffd23f', 0.04);
  });
  // The blackboard
  at(ctx, 11.1, -2.75, () => {
    box(ctx, -0.6, -0.95, 1.2, 1.7, 0.05, WOOD, 0.05);
    box(ctx, -0.51, -0.86, 1.02, 1.52, 0.03, '#2a3a38', 0.03);
    const chalk = { font: SANS, weight: 700, fill: '#f4f6ea' };
    letters(ctx, 'VANDAAG', 0, -0.68, 0.17, { ...chalk, fill: '#ffe27a' });
    ['thee', 'koffie', 'appeltaart', 'limonade', 'zon'].forEach((s, i) => letters(ctx, s, -0.42, -0.42 + i * 0.2, 0.135, { ...chalk, align: 'left' }));
    ['1', '1', '2', '1', 'gratis'].forEach((s, i) => letters(ctx, s, 0.44, -0.42 + i * 0.2, 0.135, { ...chalk, align: 'right' }));
    for (let i = 0; i < 8; i++) stroke(ctx, [Math.cos(i * 0.785) * 0.07 - 0.05, 0.56 + Math.sin(i * 0.785) * 0.07, Math.cos(i * 0.785) * 0.12 - 0.05, 0.56 + Math.sin(i * 0.785) * 0.12], '#ffe27a', 0.02);
  });
  paintFloor(ctx, r);
  paintDoor(ctx, r);
  board(ctx, 'Tuin', DOOR.x, -3.72, 1.25, 0.44, { color: '#3f7a4a', size: 0.32 });
}

const slant = (x, y) => W / 2 + (x - W / 2) * (1 + y * 0.035); // the planks come towards you

function paintFloor(ctx, r) {
  const wide = 0.6;
  for (let x = -5; x < W + 5; x += wide) {
    for (let y = -r() * 1.6; y < DEEP + 1.5;) {
      const y1 = y + 1.5 + r() * 1.8;
      const [a, b] = [Math.max(0, y), Math.min(DEEP + 1.5, y1)];
      const k = r();
      const c = k < 0.5 ? dark('#c08a55', (0.5 - k) * 0.42) : light('#c08a55', (k - 0.5) * 0.4);
      if (b > a) {
        poly(ctx, [slant(x, a), a, slant(x + wide, a), a, slant(x + wide, b), b, slant(x, b), b], c, 0.022, 'rgba(70,34,20,0.75)');
        for (let i = 0; i < 2; i++) {
          const g = x + wide * (0.2 + r() * 0.6);
          stroke(ctx, [slant(g, a + 0.05), a + 0.05, slant(g + (r() - 0.5) * 0.1, (a + b) / 2), (a + b) / 2, slant(g, b - 0.05), b - 0.05], 'rgba(90,48,26,0.22)', 0.02);
        }
        if (r() < 0.25) oval(ctx, slant(x + wide * 0.5, a + (b - a) * 0.6), a + (b - a) * 0.6, 0.05, 0.035, 'rgba(80,40,22,0.55)', 0);
      }
      y = y1;
    }
  }
  ctx.fillStyle = gradient(ctx, 0, 0, 0, 1.2, 'rgba(40,14,30,0.5)', 'rgba(40,14,30,0)');
  ctx.fillRect(-5, 0, W + 10, 1.2);
  // A round rug, like a sun
  at(ctx, 7.7, 4.05, () => {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      poly(ctx, [Math.cos(a - 0.13) * 2.35, Math.sin(a - 0.13) * 2.35, Math.cos(a) * 2.85, Math.sin(a) * 2.85, Math.cos(a + 0.13) * 2.35, Math.sin(a + 0.13) * 2.35], i % 2 ? '#e8743a' : '#ffc72e', 0.05);
    }
    disc(ctx, 0, 0, 2.4, '#ffc72e', 0.06);
    disc(ctx, 0, 0, 2.05, '#e8743a', 0.05);
    disc(ctx, 0, 0, 1.72, '#ffe08a', 0.05);
  }, 0, 1, 0.42);
  // The mat at the front door
  at(ctx, 3.2, 5.42, () => {
    poly(ctx, [-0.95, -0.36, 0.95, -0.36, 1.06, 0.36, -1.06, 0.36], '#7a5a3a', 0.05);
    for (let i = -9; i < 10; i++) stroke(ctx, [i * 0.1, -0.31, i * 0.112, 0.31], 'rgba(40,20,20,0.25)', 0.025);
    letters(ctx, 'WELKOM', 0, 0.02, 0.34, { font: SANS, fill: '#f6e6c4' });
  });
}

/** The glass doors to the garden stand open: sun, grass and flowers */
function paintDoor(ctx, r) {
  const { x, w, h } = DOOR;
  const l = x - w / 2;
  box(ctx, l - 0.2, -h - 0.2, w + 0.4, h + 0.2, 0.05, gradient(ctx, l, 0, l + w, 0, '#f4ead2', '#d9c8a4'), 0.06);
  clipped(ctx, () => ctx.rect(l, -h, w, h), () => {
    ctx.fillStyle = gradient(ctx, 0, -h, 0, 0, '#8fd4f8', '#dff5ff', '#bfe88a', '#7cc452');
    ctx.fillRect(l, -h, w, h);
    ctx.fillStyle = '#c98a6a';
    ctx.fillRect(l, -1.85, w, 0.75);
    ctx.fillStyle = 'rgba(255,240,210,0.35)';
    for (let i = 0; i < 4; i++) ctx.fillRect(l, -1.85 + i * 0.19, w, 0.025);
    for (let i = 0; i < 26; i++) leaf(ctx, l + r() * w, -1.05 - r() * 0.4, 0.14, r() * 6, r() < 0.5 ? '#5fae44' : '#86cc5a');
    for (const [dx, y, s] of [[0.3, -1.7, 0.26], [0.82, -2.05, 0.3], [1.36, -1.62, 0.25]]) {
      stroke(ctx, [l + dx, -0.8, l + dx, y], '#4a8a3a', 0.06);
      sunflower(ctx, l + dx, y, s, dx, 11);
    }
    for (let i = 0; i < 14; i++) blossom(ctx, l + r() * w, -0.75 + r() * 0.4, 0.07, ['#ff8ab0', '#ffffff', '#c6a6ff'][i % 3], r() * 6);
    for (let i = 0; i < 4; i++) oval(ctx, x - 0.2 + i * 0.12, -0.42 + i * 0.14, 0.24 + i * 0.05, 0.05, '#e4dcc8', 0.02);
    ctx.fillStyle = gradient(ctx, l, -h, l + w, 0, 'rgba(255,250,210,0.55)', 'rgba(255,250,210,0)');
    ctx.fillRect(l, -h, w, h);
  });
  shape(ctx, () => ctx.rect(l, -h, w, h), null, 0.05);
  // The doors, folded back against the wall
  for (const s of [-1, 1]) {
    const x0 = x + s * (w / 2 + 0.04);
    const x1 = x0 + s * 0.5;
    poly(ctx, [x0, -h, x1, -h + 0.16, x1, 0.24, x0, 0], '#f4ead2', 0.05);
    for (const [a, b] of [[0.05, 0.3], [0.36, 0.6], [0.66, 0.8]]) poly(ctx, [x0 + s * 0.09, -h * (1 - a), x1 - s * 0.08, -h * (1 - a) + 0.12, x1 - s * 0.08, -h * (1 - b) + 0.14, x0 + s * 0.09, -h * (1 - b)], 'rgba(200,236,255,0.8)', 0.03);
  }
  // Its sun lies on the floor
  for (const [a, b] of [[-0.8, -0.08], [0.08, 0.8]]) poly(ctx, [x + a, 0.06, x + b, 0.06, x + b * 1.55 - 1.9, 4.7, x + a * 1.55 - 1.9, 4.7], gradient(ctx, 0, 0, 0, 4.7, 'rgba(255,240,170,0.62)', 'rgba(255,240,170,0)'), 0);
}

// ---------- What stands on the floor ----------

/** A black chair from the side; dir 1: you sit on it looking to the right */
function chair(ctx, x, dir) {
  at(ctx, x, 0, () => {
    oval(ctx, 0, 0.01, 0.4, 0.08, 'rgba(20,10,36,0.3)', 0);
    for (const [a, b] of [[-0.24, -0.3], [0.24, 0.27]]) stroke(ctx, [a, -0.52, b, 0], BLACK, 0.075);
    for (const [a, b] of [[-0.12, -0.14], [0.14, 0.14]]) stroke(ctx, [a, -0.52, b, -0.09], dark(BLACK, 0.3), 0.065);
    ctx.beginPath();
    ctx.moveTo(-0.27, -0.55);
    ctx.quadraticCurveTo(-0.27, -0.9, -0.38, -1.2);
    ctx.lineWidth = 0.09;
    ctx.strokeStyle = BLACK;
    ctx.stroke();
    box(ctx, -0.31, -0.6, 0.62, 0.11, 0.05, '#46404f', 0.03);
    stroke(ctx, [-0.24, -0.575, 0.22, -0.575], 'rgba(255,255,255,0.25)', 0.02);
  }, 0, dir, 1);
}

/** The back of the chair of who sits behind the table */
function chairBack(ctx) {
  for (const s of [-1, 1]) stroke(ctx, [s * 0.4, -0.3, s * 0.44, -1.5], BLACK, 0.085);
  ctx.beginPath();
  ctx.moveTo(-0.45, -1.52);
  ctx.quadraticCurveTo(0, -1.66, 0.45, -1.52);
  ctx.lineWidth = 0.15;
  ctx.strokeStyle = BLACK;
  ctx.stroke();
  for (const y of [-1.3, -1.12]) stroke(ctx, [-0.42, y, 0.42, y], BLACK, 0.06);
}

function roundTable(ctx, r) {
  oval(ctx, 0.05, 0.03, 1.05, 0.2, 'rgba(20,10,36,0.34)', 0);
  oval(ctx, 0, -0.03, 0.46, 0.11, '#4a3422', 0.045);
  box(ctx, -0.09, -0.78, 0.18, 0.76, 0.04, gradient(ctx, -0.09, 0, 0.09, 0, '#8a5a34', '#4f3120'), 0.045);
  shape(ctx, () => {
    ctx.ellipse(0, -0.8, 1.08, 0.31, 0, 0, Math.PI);
    ctx.lineTo(-1.08, -0.88);
    ctx.ellipse(0, -0.88, 1.08, 0.31, 0, Math.PI, 0, true);
    ctx.closePath();
  }, dark(WOOD, 0.3), 0.05);
  oval(ctx, 0, -0.9, 1.08, 0.31, gradient(ctx, -1, -1.2, 1, -0.6, light(WOOD, 0.4), light(WOOD, 0.12), WOOD), 0.05);
  clipped(ctx, () => ctx.ellipse(0, -0.9, 1.04, 0.28, 0, 0, Math.PI * 2), () => {
    for (let i = 0; i < 9; i++) {
      const y = -1.16 + i * 0.065;
      stroke(ctx, [-1.1, y, -0.3, y + (r() - 0.5) * 0.05, 0.4, y + (r() - 0.5) * 0.05, 1.1, y], 'rgba(80,42,20,0.28)', 0.02);
    }
  });
}

function cup(ctx, x, y, color = '#ffffff') {
  oval(ctx, x, y + 0.03, 0.2, 0.06, light(color, 0.2), 0.028);
  shape(ctx, () => {
    ctx.moveTo(x - 0.12, y - 0.14);
    ctx.quadraticCurveTo(x - 0.1, y + 0.03, x, y + 0.03);
    ctx.quadraticCurveTo(x + 0.1, y + 0.03, x + 0.12, y - 0.14);
    ctx.closePath();
  }, color, 0.03);
  oval(ctx, x, y - 0.14, 0.12, 0.036, '#8a4a22', 0.026);
  shape(ctx, () => ctx.arc(x + 0.14, y - 0.07, 0.05, -1.4, 1.5), null, 0.028);
}

const steam = (ctx, x, y, time, s = 1) => {
  for (let i = 0; i < 3; i++) {
    const k = (time * 0.45 + i / 3) % 1;
    puff(ctx, x + Math.sin(k * 6 + i) * 0.05 * s, y - k * 0.55 * s, (0.05 + k * 0.1) * s, '#ffffff', Math.sin(k * Math.PI) * 0.5);
  }
};

const things = [
  {
    // Coats, and a hat that is just fashion
    id: 'rack', x: 0.35, y: 0.62, box: [-0.75, -2.3, 1.5, 2.45],
    still(ctx) {
      oval(ctx, 0, 0, 0.42, 0.1, 'rgba(20,10,36,0.35)', 0);
      for (const s of [-1, 0, 1]) stroke(ctx, [0, -0.22, s * 0.34, 0], '#5a3520', 0.075);
      stroke(ctx, [0, -0.1, 0, -2], '#6b4126', 0.095);
      disc(ctx, 0, -2.06, 0.09, '#8a5a34', 0.04);
      for (const [x, c, long] of [[-0.34, '#3f6f9a', 1.25], [0.33, '#6a3f9c', 1.4]]) {
        stroke(ctx, [0, -1.62, x * 0.8, -1.76], '#5a3520', 0.055);
        shape(ctx, () => {
          ctx.moveTo(x - 0.1, -1.74);
          ctx.quadraticCurveTo(x - 0.32, -1.5, x - 0.3, -1.74 + long);
          ctx.lineTo(x + 0.3, -1.74 + long);
          ctx.quadraticCurveTo(x + 0.32, -1.5, x + 0.1, -1.74);
          ctx.closePath();
        }, gradient(ctx, x - 0.3, 0, x + 0.3, 0, light(c, 0.2), c, dark(c, 0.3)), 0.045);
        stroke(ctx, [x, -1.6, x + 0.01, -1.76 + long], 'rgba(20,10,36,0.4)', 0.025);
      }
      for (const [x, y] of [[0.22, -1.1], [0.42, -0.9], [0.24, -0.65], [0.4, -1.35]]) shape(ctx, () => star(ctx, x, y, 0.055), '#ffe08a', 0);
      at(ctx, 0.02, -2, () => HATS.point(ctx, '#6a3f9c', 0), 0.16, 0.85);
    }
  },
  {
    id: 'owner', x: 7.05, y: 0.55, box: null,
    live(ctx, time, now) {
      at(ctx, 0, -0.9, () => drawGuest(ctx, 'owner', { time, talk: now.talk === 'owner', look: now.look(7.05), hold: (g) => {
        // She dries a cup
        at(g, 0.02, -0.12, () => {
          box(g, -0.12, -0.12, 0.24, 0.24, 0.05, '#ffd23f', 0.032);
          shape(g, () => g.arc(0.15, 0, 0.06, -1.4, 1.4), null, 0.03);
        }, Math.sin(time * 5) * 0.25);
        poly(g, [-0.12, 0.02, 0.12, -0.04, 0.16, 0.3, -0.08, 0.34], '#ffffff', 0.028);
      } }), 0, 1.12);
    }
  },
  {
    id: 'bar', x: 7.2, y: 1.45, box: [-3.2, -2.75, 6.4, 2.95],
    still(ctx, r) {
      oval(ctx, 0, 0.02, 3.1, 0.16, 'rgba(20,10,36,0.4)', 0);
      clipped(ctx, () => ctx.rect(-2.9, -1.1, 5.8, 1.1), () => planks(ctx, -2.9, -1.1, 5.8, 1.1, '#8a5230', r, 0.48));
      for (let x = -2.72; x < 2.6; x += 1.12) box(ctx, x, -0.86, 0.92, 0.66, 0.05, 'rgba(60,28,16,0.28)', 0.03, 'rgba(40,18,14,0.6)');
      shape(ctx, () => ctx.rect(-2.9, -1.1, 5.8, 1.1), null, 0.06);
      // A sun of brass in the middle
      for (let i = 0; i < 12; i++) stroke(ctx, [0.05 + Math.cos(i * 0.5236) * 0.24, -0.53 + Math.sin(i * 0.5236) * 0.24, 0.05 + Math.cos(i * 0.5236) * 0.36, -0.53 + Math.sin(i * 0.5236) * 0.36], GOLD, 0.055);
      disc(ctx, 0.05, -0.53, 0.2, gradient(ctx, -0.1, -0.7, 0.2, -0.35, '#fff0a8', GOLD), 0.045);
      stroke(ctx, [-2.8, -0.13, 2.8, -0.13], INK, 0.1);
      stroke(ctx, [-2.8, -0.13, 2.8, -0.13], '#e0b04a', 0.06);
      poly(ctx, [-3.02, -1.1, 3.02, -1.1, 2.9, -1.52, -2.9, -1.52], gradient(ctx, 0, -1.52, 0, -1.1, '#c98a50', '#e0a868'), 0.055);
      box(ctx, -3.05, -1.13, 6.1, 0.14, 0.05, '#a8683a', 0.05);
      for (let i = 0; i < 5; i++) stroke(ctx, [-2.8, -1.45 + i * 0.075, -0.6, -1.44 + i * 0.075, 2.8, -1.45 + i * 0.075], 'rgba(100,54,26,0.25)', 0.018);
      paintVase(ctx, -1.98, -1.24, r);
      // Apple pie under glass
      at(ctx, 1.02, -1.26, () => {
        oval(ctx, 0, 0, 0.46, 0.11, '#ffffff', 0.035);
        shape(ctx, () => {
          ctx.moveTo(-0.34, -0.05);
          ctx.lineTo(-0.34, -0.2);
          ctx.quadraticCurveTo(0, -0.33, 0.34, -0.2);
          ctx.lineTo(0.34, -0.05);
          ctx.quadraticCurveTo(0, 0.06, -0.34, -0.05);
        }, gradient(ctx, 0, -0.3, 0, 0, '#f0b860', '#b8702c'), 0.035);
        for (let i = -2; i < 3; i++) stroke(ctx, [i * 0.13 - 0.05, -0.25 + Math.abs(i) * 0.02, i * 0.13 + 0.05, -0.12], '#8a4a1c', 0.026);
        shape(ctx, () => {
          ctx.moveTo(-0.43, -0.02);
          ctx.bezierCurveTo(-0.46, -0.62, 0.46, -0.62, 0.43, -0.02);
        }, 'rgba(220,242,255,0.34)', 0.03);
        disc(ctx, 0, -0.51, 0.055, '#e8f6ff', 0.026);
        stroke(ctx, [-0.3, -0.18, -0.24, -0.34], 'rgba(255,255,255,0.8)', 0.035);
      });
      // The coffee machine
      at(ctx, 2.18, -1.22, () => {
        box(ctx, -0.5, -0.86, 1, 0.86, 0.08, gradient(ctx, 0, -0.86, 0, 0, '#ffffff', '#c8ccd8', '#8a90a4'), 0.05);
        box(ctx, -0.42, -0.42, 0.84, 0.32, 0.04, '#4a4658', 0.035);
        box(ctx, -0.55, -0.98, 1.1, 0.16, 0.05, '#d9543f', 0.045);
        for (const x of [-0.2, 0.18]) {
          box(ctx, x - 0.07, -0.44, 0.14, 0.09, 0.02, '#1e1a26', 0.025);
          stroke(ctx, [x, -0.38, x + 0.02, -0.32], INK, 0.04);
        }
        cup(ctx, -0.18, -0.14, '#ffd23f');
        for (const [x, c] of [[-0.3, '#4bb05a'], [-0.14, '#ffd23f'], [0.02, '#e8443a']]) disc(ctx, x, -0.62, 0.045, c, 0.022);
        disc(ctx, 0.28, -0.62, 0.1, '#ffffff', 0.026);
        stroke(ctx, [0.28, -0.62, 0.33, -0.68], '#e8443a', 0.022);
        for (const x of [-0.34, -0.12, 0.1, 0.32]) box(ctx, x - 0.08, -1.1, 0.16, 0.13, 0.03, '#ffffff', 0.026);
      });
      cup(ctx, -1.05, -1.22, '#ffffff');
      // A jar for who liked it
      at(ctx, 0.28, -1.2, () => {
        box(ctx, -0.13, -0.32, 0.26, 0.32, 0.05, 'rgba(220,242,255,0.7)', 0.03);
        for (const [x, y] of [[-0.05, -0.05], [0.05, -0.06], [0, -0.12]]) disc(ctx, x, y, 0.05, GOLD, 0.02);
        letters(ctx, 'FOOI', 0, -0.23, 0.085, { font: SANS, fill: '#7a3b22' });
      });
    },
    live(ctx, time) {
      steam(ctx, 2.55, -2.3, time, 1.3);
      steam(ctx, -1.05, -1.44, time + 3);
    }
  },
  {
    // The paper of tomorrow
    id: 'reader', x: 2.45, y: 2.75, box: [-1.75, -1.35, 3.5, 1.65],
    before(ctx, time, now) {
      chairBack(ctx);
      at(ctx, 0, -0.98, () => drawGuest(ctx, 'reader', { time, talk: now.talk === 'reader', look: now.look(2.45) }), 0, 1.02);
    },
    still(ctx, r) {
      chair(ctx, -1.35, 1);
      roundTable(ctx, r);
      cup(ctx, 0.72, -0.9);
    },
    live(ctx, time) {
      at(ctx, -0.05, -1.02 + Math.sin(time * 1.4) * 0.01, () => {
        poly(ctx, [-0.62, -0.42, 0, -0.35, 0, 0.17, -0.6, 0.1], '#fbf8ee', 0.035);
        poly(ctx, [0.62, -0.42, 0, -0.35, 0, 0.17, 0.6, 0.1], '#efeadb', 0.035);
        letters(ctx, 'GOUDSE KRANT', -0.31, -0.29, 0.066, { fill: INK, turn: 0.1 });
        letters(ctx, 'ZON SLAAPT', -0.31, -0.18, 0.074, { font: SANS, fill: '#a8332c', turn: 0.1 });
        letters(ctx, 'NOG STEEDS', -0.31, -0.09, 0.074, { font: SANS, fill: '#a8332c', turn: 0.1 });
        for (let i = 0; i < 4; i++) {
          stroke(ctx, [-0.53, -0.02 + i * 0.035, -0.08, 0.03 + i * 0.035], 'rgba(40,30,50,0.45)', 0.013);
          stroke(ctx, [0.08, -0.24 + i * 0.05, 0.5, -0.29 + i * 0.05], 'rgba(40,30,50,0.45)', 0.013);
        }
        box(ctx, 0.12, -0.03, 0.3, 0.12, 0.01, 'rgba(120,120,140,0.5)', 0.012);
        for (const s of [-1, 1]) disc(ctx, s * 0.6, -0.12, 0.075, '#f3c7a2', 0.032);
      });
      steam(ctx, 0.72, -1.1, time);
    }
  },
  {
    // With a hat on the chair and something to sweep with
    id: 'lady', x: 7.55, y: 3.95, box: [-1.85, -1.45, 3.7, 1.75],
    before(ctx, time, now) {
      broom(ctx, 1.02, -1.02, 0.62, -1.42, 'wild', 0);
      chairBack(ctx);
      at(ctx, 0, -0.98, () => drawGuest(ctx, 'lady', { time, talk: now.talk === 'lady', look: now.look(7.55), reach: -0.4 + Math.max(0, Math.sin(time * 0.7)) * -0.5, hold: (g) => cup(g, 0.02, -0.02, '#f7d0e0') }), 0, 1.02);
    },
    still(ctx, r) {
      chair(ctx, -1.4, 1);
      chair(ctx, 1.45, -1);
      at(ctx, -1.36, -0.63, () => HATS.point(ctx, '#7a4a9c', 0), 0.05, 0.95);
      roundTable(ctx, r);
      oval(ctx, -0.42, -0.88, 0.25, 0.08, '#ffffff', 0.03);
      poly(ctx, [-0.6, -0.92, -0.28, -0.96, -0.24, -0.86, -0.6, -0.82], '#e0a24a', 0.03);
      poly(ctx, [-0.6, -0.92, -0.28, -0.96, -0.3, -1.04, -0.56, -1.02], '#f8d48a', 0.03);
      disc(ctx, -0.38, -1.07, 0.06, '#ffffff', 0.02);
      oval(ctx, 0.5, -0.88, 0.2, 0.06, '#f7d0e0', 0.028);
      box(ctx, 0.05, -1.06, 0.13, 0.18, 0.03, 'rgba(220,242,255,0.8)', 0.026);
      stroke(ctx, [0.12, -1.04, 0.1, -1.24], '#4a8a3a', 0.03);
      disc(ctx, 0.1, -1.28, 0.075, '#ffd23f', 0.024);
    }
  },
  {
    id: 'painter', x: 11.05, y: 2.0, box: [-0.2, -2.2, 2.1, 2.35],
    still(ctx) {
      // The easel
      oval(ctx, 1.12, 0.02, 0.6, 0.1, 'rgba(20,10,36,0.3)', 0);
      for (const [a, b] of [[1.1, 0.68], [1.14, 1.56]]) stroke(ctx, [a, -2.06, b, 0], '#8a5a34', 0.075);
      stroke(ctx, [0.76, -0.66, 1.5, -0.66], '#6b4126', 0.1);
      box(ctx, 0.64, -1.8, 0.96, 1.1, 0.03, '#fffaf0', 0.05);
      ctx.fillStyle = gradient(ctx, 0, -1.76, 0, -0.76, '#a9def8', '#c9ecc0');
      ctx.fillRect(0.68, -1.76, 0.88, 1.02);
      for (let i = 0; i < 14; i++) at(ctx, 1.12, -1.26, () => poly(ctx, [0.23, -0.05, 0.4, 0, 0.23, 0.05], i % 2 ? '#ffb52e' : '#ffd23f', 0.018), i * 0.449);
      disc(ctx, 1.12, -1.26, 0.25, '#ffd96a', 0.03);
      ctx.beginPath();
      for (const x of [1.03, 1.21]) {
        ctx.moveTo(x + 0.045, -1.29);
        ctx.arc(x, -1.29, 0.045, 0.1, Math.PI - 0.1);
      }
      ctx.lineWidth = 0.026;
      ctx.strokeStyle = INK;
      ctx.stroke();
      disc(ctx, 1.12, -1.16, 0.035, '#8a2a30', 0.016);
    },
    live(ctx, time, now) {
      at(ctx, 0, 0, () => drawGuest(ctx, 'painter', { time, stand: true, talk: now.talk === 'painter', look: now.talk === 'painter' ? now.look(11.05) : 1, reach: -0.75 + Math.sin(time * 3) * 0.16, hold: (g) => {
        stroke(g, [-0.02, 0.05, 0.24, -0.12], '#a8693a', 0.04);
        stroke(g, [0.24, -0.12, 0.31, -0.165], '#ffc72e', 0.07);
      } }), 0, 1.06);
    }
  },
  {
    id: 'cat', x: 13.2, y: 3.35, box: null,
    live(ctx, time, now) {
      drawCat(ctx, time, { talk: now.talk === 'cat', wink: now.talk === 'cat' });
    }
  },
  {
    id: 'plant', x: 16.75, y: 0.75, box: [-1.05, -3.1, 2.1, 3.25],
    still(ctx, r) {
      oval(ctx, 0, 0.01, 0.5, 0.12, 'rgba(20,10,36,0.36)', 0);
      for (let i = 0; i < 13; i++) {
        const a = -Math.PI * (0.08 + (i / 12) * 0.84);
        const long = 1.35 + r() * 0.85;
        const x = Math.cos(a) * long * 0.52;
        const y = -0.65 + Math.sin(a) * long;
        ctx.beginPath();
        ctx.moveTo(0, -0.6);
        ctx.quadraticCurveTo(x * 0.3, y * 0.75, x, y);
        ctx.lineWidth = 0.045;
        ctx.strokeStyle = '#2f6a3a';
        ctx.stroke();
        leaf(ctx, x, y, 0.36 + r() * 0.1, a + 0.4 * Math.sign(x), i % 2 ? '#3f9a50' : '#5cb85a');
      }
      poly(ctx, [-0.34, -0.66, 0.34, -0.66, 0.26, 0, -0.26, 0], gradient(ctx, -0.3, 0, 0.3, 0, '#f0b04a', '#c4702a'), 0.05);
      box(ctx, -0.39, -0.75, 0.78, 0.15, 0.03, '#e8a040', 0.045);
    }
  }
];

/** The vase with yellow flowers, that everybody knows from the bar */
function paintVase(ctx, x, y, r) {
  at(ctx, x, y, () => {
    oval(ctx, 0.04, 0.02, 0.3, 0.07, 'rgba(60,28,16,0.35)', 0);
    const flowers = [[-0.5, -1.05], [-0.26, -1.3], [0.03, -1.42], [0.31, -1.27], [0.52, -1.02], [-0.33, -0.88], [0.34, -0.84], [-0.02, -1.08], [0.13, -0.78]];
    for (const [fx, fy] of flowers) {
      ctx.beginPath();
      ctx.moveTo(fx * 0.12, -0.5);
      ctx.quadraticCurveTo(fx * 0.3, fy * 0.8, fx, fy);
      ctx.lineWidth = 0.035;
      ctx.strokeStyle = '#3f8a3a';
      ctx.stroke();
    }
    for (let i = 0; i < 18; i++) leaf(ctx, (r() - 0.5) * 0.95, -0.6 - r() * 0.5, 0.12 + r() * 0.06, r() * 6, r() < 0.5 ? '#4a9a44' : '#6ab850');
    for (const [fx, fy] of flowers) sunflower(ctx, fx, fy, 0.215 + r() * 0.03, r() * 3, 11);
    shape(ctx, () => {
      ctx.moveTo(-0.13, -0.62);
      ctx.bezierCurveTo(-0.1, -0.45, -0.27, -0.42, -0.25, -0.2);
      ctx.bezierCurveTo(-0.24, -0.02, -0.12, 0.02, 0, 0.02);
      ctx.bezierCurveTo(0.12, 0.02, 0.24, -0.02, 0.25, -0.2);
      ctx.bezierCurveTo(0.27, -0.42, 0.1, -0.45, 0.13, -0.62);
      ctx.closePath();
    }, gradient(ctx, -0.25, 0, 0.25, 0, '#ffffff', '#dfe9f6', '#9ab4d8'), 0.042);
    shape(ctx, () => star(ctx, 0, -0.2, 0.12, 6, 0.45), '#3f6fc0', 0);
    stroke(ctx, [-0.19, -0.36, 0.19, -0.36], '#3f6fc0', 0.03);
    stroke(ctx, [-0.2, -0.05, 0.2, -0.05], '#3f6fc0', 0.03);
  });
}

export const CAFE = {
  id: 'cafe', w: W, deep: DEEP, wall: WALL, label: '☀️ Café Het Zonnetje', things, paint: paintRoom, slant,
  // What you walk around: ellipses
  blocks: [
    { x: 7.2, y: 0.75, rx: 3.2, ry: 0.95 }, { x: 0.35, y: 0.5, rx: 0.5, ry: 0.35 }, { x: 2.45, y: 2.65, rx: 1.75, ry: 0.55 }, { x: 7.55, y: 3.85, rx: 1.85, ry: 0.55 },
    { x: 11.05, y: 1.95, rx: 0.55, ry: 0.32 }, { x: 12.2, y: 1.95, rx: 0.6, ry: 0.3 }, { x: 13.2, y: 3.3, rx: 0.65, ry: 0.26 }, { x: 16.75, y: 0.65, rx: 0.6, ry: 0.35 }
  ],
  exits: [
    { id: 'street', x: 3.2, y: 5.42, r: 0.95, icon: '🚪', label: 'NAAR BUITEN', up: 0.9 },
    { id: 'garden', x: DOOR.x, y: 0.3, r: 0.95, icon: '🌻', label: 'NAAR DE TUIN', up: 2.45 }
  ],
  from: { street: { x: 3.2, y: 5.0 }, garden: { x: DOOR.x, y: 0.55 } },
  // Who says what; once you know the way: secret
  folk: [
    { id: 'owner', x: 7.05, y: 1.2, up: 2.75, name: 'Mevrouw Zonneveld',
      lines: ['Welkom in Het Zonnetje! Een tafeltje? Of kom je voor… de tuin?', 'De tuin is achter, door de deur. Doe maar zachtjes: er slaapt daar iemand.', 'De appeltaart is bijna op. Er komen hier zoveel tovenaars! Eh… tekenaars.'],
      secret: ['Aha, daar ben je weer! Thee, of meteen door naar de steeg?', 'Je hebt sterrenstof op je schouder. Ssst, ik zeg niks!', 'Zeg de zon gedag van me. Hij snurkt de laatste tijd zo.'] },
    { id: 'reader', x: 2.45, y: 2.75, up: 2.35, name: 'Meneer Pen',
      lines: ['In de krant staat: ZON SLAAPT NOG STEEDS. Al sinds 1272!', 'Ik lees de krant van morgen. Het wordt een leuke dag.', 'Hier gebeurt nooit iets. Echt nooit. Kijk maar niet naar die hoed.'],
      secret: ['Heeft de Mollenbank nog open? Mijn spaarvarken is weggevlogen.', 'De krant van morgen zegt dat jij een ketel koopt. Klopt dat?'] },
    { id: 'lady', x: 7.55, y: 3.95, up: 2.4, name: 'Mevrouw Van Zolder',
      lines: ['Die bezem? Daar veeg ik mee. Heel hoog. Boven de daken.', 'Mijn hoed is puntig, ja. Dat is nu mode.', 'Taart eet je met een vorkje. En thee roer je met de klok mee, anders gaat het regenen.'],
      secret: ['Vlieg jij ook weleens in je pyjama? Heerlijk rustig!', 'Stekel verkoopt goede bezems. Zeg maar dat je van mij komt.'] },
    { id: 'painter', x: 11.05, y: 2.0, up: 2.5, name: 'Saar',
      lines: ['Ik schilder de zon uit de tuin. Maar hij doet zijn ogen niet open!', 'Geel, geel, nog meer geel… Klaar!', 'Dat schilderij met die mol? Dat keek vanochtend nog de andere kant op.'],
      secret: ['Jij hebt de zon wakker gekregen, hè? Welke kleur zijn zijn ogen?', 'Als de poort opengaat, ruikt het hier naar kaarsen.'] },
    { id: 'cat', x: 13.2, y: 3.35, up: 0.75, name: 'Pannenkoek',
      lines: ['Prrr…', 'Wat kijk je? Ik ben een gewone kat. Miauw.', 'Achter in de tuin. De muur. Je hebt het niet van mij.'],
      secret: ['Prrr… breng je een visje mee uit de steeg?', 'Miauw. Dat betekent: hallo.'] }
  ],

  /** Behind everything that stands on the floor, every frame */
  back(ctx, time, now) {
    // Someone on this painting looks at you
    at(ctx, 3.62, -3.3, () => {
      oval(ctx, 0.03, 0.08, 0.6, 0.76, 'rgba(30,14,30,0.4)', 0);
      oval(ctx, 0, 0, 0.6, 0.76, gradient(ctx, -0.5, -0.6, 0.5, 0.6, '#fff0b0', GOLD, '#9a6420'), 0.05);
      clipped(ctx, () => ctx.ellipse(0, 0, 0.48, 0.63, 0, 0, Math.PI * 2), () => {
        ctx.fillStyle = gradient(ctx, 0, -0.6, 0, 0.6, '#4a5a4a', '#2a2a34');
        ctx.fillRect(-0.6, -0.8, 1.2, 1.6);
        at(ctx, -0.03, 0.62, () => drawCritter(ctx, 'mole', { bust: true, time: time * 0.6, look: now.look(3.62), seed: 3 }), 0, 0.92);
      });
      oval(ctx, 0, 0, 0.48, 0.63, null, 0.035);
      box(ctx, -0.36, 0.84, 0.72, 0.17, 0.03, GOLD, 0.028);
      letters(ctx, 'Onbekende heer', 0, 0.93, 0.085, { fill: '#4a2a14' });
    });
    // Dust dances in the sun
    glow(ctx, DOOR.x, -1.5, 2.9, '#fff2b8', 0.42);
  },

  /** In front of everything */
  front(ctx, time) {
    for (const [x, y] of [[4.42, -3.85], [6.3, -3.55], [8.6, -3.55], [10.22, -3.85]]) {
      const sway = Math.sin(time * 0.8 + x) * 0.02;
      stroke(ctx, [x, -WALL - 0.1, x + sway, y - 0.28], INK, 0.035);
      at(ctx, x + sway, y, () => {
        glow(ctx, 0, 0.1, 1.9, '#ffd98a', 0.42);
        shape(ctx, () => {
          ctx.moveTo(-0.11, -0.3);
          ctx.quadraticCurveTo(-0.36, -0.22, -0.42, 0.06);
          ctx.lineTo(0.42, 0.06);
          ctx.quadraticCurveTo(0.36, -0.22, 0.11, -0.3);
          ctx.closePath();
        }, gradient(ctx, -0.4, 0, 0.4, 0, '#ffe07a', '#f2b22e', '#d98a1e'), 0.045);
        oval(ctx, 0, 0.07, 0.4, 0.075, '#fffbe0', 0.035);
      });
    }
    for (let i = 0; i < 22; i++) {
      const k = (time * 0.035 + i * 0.618) % 1;
      const y = -2.6 + k * 5.6;
      const x = DOOR.x - 0.7 + ((i * 0.37) % 1) * 1.4 - (y + 2.6) * 0.36 + Math.sin(time * 0.5 + i) * 0.14;
      disc(ctx, x, y, 0.022 + (i % 3) * 0.008, `rgba(255,250,210,${0.75 * Math.sin(k * Math.PI)})`, 0);
    }
  }
};


