/**
 * The garden behind café Het Zonnetje: sunflowers, a pond, an apple tree, and an old wall with a stone sun that sleeps. All
 * flowers look at that one, not at the real sun. The same kind of room as the café (cafe.js explains how it works).
 */

import {
  INK, SANS, alpha, at, box, bricks, clipped, dark, disc, glow, gradient, ivy, leaf, letters, light, lerp, oval, poly, puff, shape, star, stroke,
  trace, tube
} from './brush.js';
import { HATS } from './folk.js';
import { blossom } from './parts.js';
import { mark } from './hero.js';
import { drawCat } from './guests.js';
import { StoneSun, snore } from './sun.js';
import { sunflower } from './cafe.js';

const W = 18;
const DEEP = 6;
const WALL = 4.9;
export const SUN = { x: 9, y: -2.05, r: 1.55 };
const POND = { x: 13.5, y: 4.05, rx: 2.2, ry: 0.92 };
const BLACK = '#2e2a36';
const stone = new StoneSun();

const TOP = [-4, -3.05, 6.4, -3.1, 7.3, -3.9, 8, -4.35, 9, -4.55, 10, -4.35, 10.7, -3.9, 11.6, -3.1, W + 4, -3.05];

function gable(ctx, x, w, h, color, r) {
  const y = -h;
  const steps = 4;
  const pts = [x, 0, x, y];
  for (let i = 1; i <= steps; i++) pts.push(x + (w * i) / 10, y - (i - 1) * 0.28, x + (w * i) / 10, y - i * 0.28);
  for (let i = steps; i > 0; i--) pts.push(x + w - (w * i) / 10, y - i * 0.28, x + w - (w * i) / 10, y - (i - 1) * 0.28);
  pts.push(x + w, y, x + w, 0);
  poly(ctx, pts, gradient(ctx, 0, y - 1, 0, 0, light(color, 0.25), color), 0.04, 'rgba(60,50,90,0.75)');
  for (const dx of [0.26, 0.6]) box(ctx, x + w * dx, y + 0.12, w * 0.15, 0.36, 0.02, r() < 0.4 ? '#fff0b0' : '#d6ecfa', 0.03, 'rgba(60,50,90,0.7)');
  box(ctx, x + w * 0.42, y - 0.62, w * 0.16, 0.3, 0.05, '#d6ecfa', 0.03, 'rgba(60,50,90,0.7)');
}

function paintGarden(ctx, r) {
  ctx.fillStyle = gradient(ctx, 0, -9, 0, -3, '#4aaef0', '#a4dcfa', '#e6f7f2');
  ctx.fillRect(-4, -10, W + 8, 10);
  disc(ctx, 15.7, -5.05, 0.42, '#fff6b8', 0);
  glow(ctx, 15.7, -5.05, 2.6, '#ffe88a', 0.9);
  // Gouda behind the wall, with the long church
  gable(ctx, -0.6, 1.5, 3.3, '#c98a72', r);
  gable(ctx, 1, 1.25, 3.55, '#d8b48a', r);
  poly(ctx, [2.5, 0, 2.5, -3.5, 3, -4.2, 6.6, -4.2, 7, -3.5, 7, 0], '#8f9ab8', 0.04, 'rgba(60,50,90,0.75)');
  box(ctx, 3.05, -4.75, 0.85, 4.7, 0, '#b0a4a8', 0.04, 'rgba(60,50,90,0.75)');
  poly(ctx, [2.98, -4.75, 3.47, -5.6, 3.97, -4.75], '#7484a8', 0.04, 'rgba(60,50,90,0.75)');
  disc(ctx, 3.47, -4.4, 0.18, '#f4f0e0', 0.03, 'rgba(60,50,90,0.75)');
  for (let x = 4.3; x < 6.8; x += 0.6) shape(ctx, () => {
    ctx.moveTo(x, -3.1);
    ctx.lineTo(x, -3.55);
    ctx.quadraticCurveTo(x + 0.14, -3.8, x + 0.28, -3.55);
    ctx.lineTo(x + 0.28, -3.1);
  }, '#d6ecfa', 0.028, 'rgba(60,50,90,0.6)');
  gable(ctx, 11.5, 1.4, 3.4, '#d49a7a', r);
  gable(ctx, 13, 1.2, 3.15, '#c8b89a', r);
  gable(ctx, 16.4, 1.5, 3.45, '#c08a86', r);
  for (const [x, y, s] of [[14.7, -3.1, 0.75], [15.4, -3, 0.6], [10.9, -3.2, 0.5], [2.3, -3.1, 0.5]]) {
    for (let i = 0; i < 9; i++) disc(ctx, x + (r() - 0.5) * s * 1.6, y - r() * s * 0.9, s * 0.42, i % 2 ? '#7fbf6a' : '#93cf78', 0);
  }
  // The old wall, higher around the sun
  const wall = () => trace(ctx, [...TOP, W + 4, 0, -4, 0]);
  clipped(ctx, wall, () => {
    bricks(ctx, -4, -4.7, W + 8, 4.7, '#b46a50', r, { h: 0.19, w: 0.5, old: 0.9 });
    for (let i = 0; i < 26; i++) oval(ctx, r() * W, -r() * 3, 0.3 + r() * 0.6, 0.14 + r() * 0.3, r() < 0.5 ? 'rgba(110,150,70,0.16)' : 'rgba(255,230,190,0.13)', 0, r() * 3);
    ctx.fillStyle = gradient(ctx, 0, -3.2, 0, 0, 'rgba(255,230,170,0.16)', 'rgba(60,30,50,0.32)');
    ctx.fillRect(-4, -4.7, W + 8, 4.7);
  });
  shape(ctx, wall, null, 0.06);
  stroke(ctx, TOP, INK, 0.36);
  stroke(ctx, TOP, '#d8ccb0', 0.25);
  for (const [pts, s] of [[[4.4, 0, 4.7, -1.2, 4.4, -2.3, 5.2, -3, 6.2, -3.05], 0.2], [[6.6, -3.1, 7.1, -3.6, 7.6, -4.1, 8.2, -4.4], 0.15], [[12.9, 0, 12.6, -1.3, 13.1, -2.4, 12.4, -3.05, 11.4, -3.2, 10.8, -3.8], 0.19], [[17.7, 0, 17.4, -1.6, 17.9, -3], 0.2]]) ivy(ctx, pts, r, { size: s, every: 0.075 });
  // Grass
  ctx.fillStyle = gradient(ctx, 0, 0, 0, DEEP + 1, '#79bf4c', '#8fd25c', '#69b545');
  ctx.fillRect(-4, 0, W + 8, DEEP + 3);
  for (let i = -5; i < 15; i += 2) poly(ctx, [i * 1.5, 0, i * 1.5 + 1.5, 0, i * 1.7 + 1.3, DEEP + 2, i * 1.7 - 0.5, DEEP + 2], 'rgba(255,255,190,0.13)', 0);
  for (let i = 0; i < 330; i++) {
    const [x, y] = [r() * (W + 6) - 3, 0.3 + r() * (DEEP + 0.8)];
    const s = 0.07 + y * 0.012;
    stroke(ctx, [x - s * 0.7, y - s, x, y, x + s * 0.1, y - s * 1.5, x, y, x + s * 0.8, y - s], r() < 0.5 ? 'rgba(50,120,40,0.5)' : 'rgba(210,245,140,0.55)', 0.022);
  }
  for (let i = 0; i < 70; i++) blossom(ctx, r() * (W + 4) - 2, 0.8 + r() * (DEEP - 0.6), 0.055, ['#ffffff', '#ffffff', '#ffe27a', '#ffc4dc'][i % 4], r() * 6);
  ctx.fillStyle = gradient(ctx, 0, 0, 0, 0.9, 'rgba(30,50,40,0.42)', 'rgba(30,50,40,0)');
  ctx.fillRect(-4, 0, W + 8, 0.9);
  // Stepping stones to the sun
  for (let i = 0; i < 9; i++) {
    const k = i / 8;
    const x = lerp(lerp(3.6, 5.4, k), lerp(5.4, SUN.x, k), k);
    const y = lerp(DEEP - 0.35, 0.85, Math.pow(k, 0.85));
    const s = 0.75 + y * 0.07;
    oval(ctx, x + 0.04, y + 0.07, 0.6 * s, 0.24 * s, 'rgba(30,60,30,0.4)', 0);
    oval(ctx, x, y, 0.6 * s, 0.24 * s, gradient(ctx, x - 0.5, y - 0.2, x + 0.5, y + 0.2, '#f4ecd8', '#c8bca4'), 0.045, (r() - 0.5) * 0.15);
    stroke(ctx, [x - 0.2, y - 0.05, x, y + 0.02, x + 0.12, y - 0.04], 'rgba(90,80,90,0.3)', 0.02);
  }
  paintBorder(ctx, r);
  paintPond(ctx, r);
}

/** Flowers along the wall: hollyhocks, as everywhere in Gouda, lavender and daisies */
function paintBorder(ctx, r) {
  for (const [a, b] of [[-1.2, 0.7], [3, 6.9], [11.1, 15.1], [17, 19]]) {
    for (let x = a; x < b; x += 0.085) leaf(ctx, x, -0.1 + r() * 0.42, 0.15 + r() * 0.09, -1.57 + (r() - 0.5) * 1.9, r() < 0.5 ? '#3f8f45' : '#5fae4a');
    for (let x = a + 0.1; x < b; x += 0.26) {
      if (r() < 0.45) for (let k = 0; k < 6; k++) disc(ctx, x + (r() - 0.5) * 0.04, 0.02 - k * 0.075, 0.042, '#9a7ae0', 0.012, 'rgba(50,30,90,0.6)');
      else blossom(ctx, x, 0.1 - r() * 0.22, 0.1, ['#ff8ab0', '#ffffff', '#ff6a5a', '#ffd23f'][Math.floor(r() * 4)], r() * 6);
    }
  }
  for (const [x, h, c] of [[-0.6, 1.9, '#e84a8a'], [-0.1, 2.3, '#ffd0e0'], [3.5, 1.7, '#c4305a'], [14.2, 2, '#ff8ab0'], [14.65, 2.35, '#c4305a'], [17.4, 2.1, '#ffd0e0']]) {
    stroke(ctx, [x, 0.1, x + 0.06, -h], '#4a8a3a', 0.06);
    for (let k = 0; k < 9; k++) {
      const y = -h + 0.12 + k * ((h - 0.4) / 9);
      if (k > 5) leaf(ctx, x + (k % 2 ? 0.18 : -0.14), y, 0.19, k % 2 ? 0.3 : 2.8, '#4f9a45');
      blossom(ctx, x + (k % 2 ? 0.11 : -0.08), y, 0.07 + k * 0.012, c, k);
    }
  }
}

function paintPond(ctx, r) {
  const { x, y, rx, ry } = POND;
  oval(ctx, x, y, rx + 0.12, ry + 0.1, '#4f8f3f', 0);
  oval(ctx, x, y, rx, ry, gradient(ctx, 0, y - ry, 0, y + ry, '#8fd8f0', '#4aa8d8', '#2f7fb8'), 0.05);
  for (let i = 0; i < 27; i++) {
    const a = (i / 27) * Math.PI * 2;
    const s = 0.2 + r() * 0.09;
    oval(ctx, x + Math.cos(a) * (rx + 0.05), y + Math.sin(a) * (ry + 0.04), s, s * 0.62, light('#a8a2a8', r() * 0.6), 0.04, r());
  }
  for (const [dx, dy, s] of [[-1.25, 0.2, 0.36], [-0.8, 0.45, 0.27], [1.2, -0.35, 0.34], [0.75, -0.55, 0.22]]) {
    shape(ctx, () => {
      ctx.moveTo(x + dx, y + dy);
      ctx.ellipse(x + dx, y + dy, s, s * 0.42, 0, 0.5, 6.1);
      ctx.closePath();
    }, '#5fb84a', 0.032);
    if (s > 0.3) for (let i = 0; i < 6; i++) oval(ctx, x + dx - 0.05 + Math.cos(i) * 0.07, y + dy - 0.07 + Math.sin(i) * 0.03, 0.075, 0.04, '#ffd0e4', 0.014, i);
  }
  for (let i = 0; i < 9; i++) {
    const rx0 = x + rx * 0.8 + r() * 0.5;
    const h = 0.7 + r() * 0.6;
    stroke(ctx, [rx0, y - 0.45, rx0 + (r() - 0.5) * 0.24, y - 0.45 - h], '#4a8a3a', 0.04);
    if (i % 2) stroke(ctx, [rx0 + 0.02, y - 0.45 - h * 0.85, rx0 + 0.03, y - 0.45 - h * 0.62], '#7a4526', 0.1);
  }
}

const things = [
  {
    id: 'tree', x: 1.6, y: 1.5, box: [-2.6, -5.9, 5.2, 6.1],
    still(ctx, r) {
      oval(ctx, 0.1, 0.02, 1.5, 0.3, 'rgba(30,60,30,0.38)', 0);
      shape(ctx, () => {
        ctx.moveTo(-0.42, 0.06);
        ctx.quadraticCurveTo(-0.16, -0.5, -0.22, -1.5);
        ctx.lineTo(-0.75, -2.4);
        ctx.lineTo(-0.5, -2.5);
        ctx.lineTo(-0.02, -1.9);
        ctx.lineTo(0.5, -2.6);
        ctx.lineTo(0.72, -2.45);
        ctx.lineTo(0.2, -1.5);
        ctx.quadraticCurveTo(0.14, -0.5, 0.46, 0.06);
        ctx.closePath();
      }, gradient(ctx, -0.4, 0, 0.4, 0, '#a8754a', '#7a4f30', '#52341f'), 0.055);
      for (const [a, b] of [[-0.08, -0.4], [0.06, -0.9], [-0.1, -1.25]]) stroke(ctx, [a, b, a + 0.02, b - 0.28], 'rgba(40,22,18,0.4)', 0.03);
      const puffs = [];
      for (let i = 0; i < 26; i++) puffs.push([Math.cos(i * 2.4) * Math.sqrt(i) * 0.33, -3.3 + Math.sin(i * 2.4) * Math.sqrt(i) * 0.25, 0.62 + r() * 0.18]);
      for (const [x, y, s] of puffs) disc(ctx, x, y, s + 0.05, INK, 0);
      puffs.sort((a, b) => b[1] - a[1]);
      for (const [x, y, s] of puffs) disc(ctx, x, y, s, gradient(ctx, x - s, y - s, x + s, y + s, '#a4dc66', '#69b548', '#418f3f'), 0);
      for (let i = 0; i < 90; i++) leaf(ctx, (r() - 0.5) * 3.5, -3.3 + (r() - 0.5) * 2.6, 0.11, r() * 6, r() < 0.5 ? '#8fce58' : '#4c9a42');
      for (const [x, y] of [[-1.2, -3], [-0.5, -3.7], [0.3, -2.75], [1.1, -3.4], [0.5, -4.1], [-0.9, -2.45], [1.35, -2.7], [-0.1, -3.1]]) {
        disc(ctx, x, y, 0.15, gradient(ctx, x - 0.1, y - 0.1, x + 0.12, y + 0.12, '#ff8a6a', '#d8302c'), 0.035);
        stroke(ctx, [x, y - 0.13, x + 0.03, y - 0.22], INK, 0.03);
        disc(ctx, x - 0.05, y - 0.05, 0.03, 'rgba(255,255,255,0.8)', 0);
      }
      // A birdhouse, with a very small front door
      at(ctx, -0.02, -1.35, () => {
        box(ctx, -0.21, -0.24, 0.42, 0.46, 0.03, '#ffd86a', 0.04);
        poly(ctx, [-0.32, -0.2, 0, -0.5, 0.32, -0.2], '#c4504a', 0.045);
        disc(ctx, 0, -0.06, 0.085, '#2a1a24', 0.024);
        box(ctx, 0.06, 0.07, 0.09, 0.13, 0.03, '#3f7fd0', 0.02);
      });
    }
  },
  {
    // Washing: clearly belongs to nobody special
    id: 'line', x: 4.6, y: 0.95, box: null,
    live(ctx, time) {
      const [x0, x1] = [-2.6, 1.3];
      stroke(ctx, [x1, 0.05, x1, -2.25], INK, 0.15);
      stroke(ctx, [x1, 0.05, x1, -2.25], '#a87a4a', 0.09);
      const y = (k) => -2.1 + Math.sin(k * Math.PI) * 0.22;
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) ctx.lineTo(lerp(x0, x1, i / 16), y(i / 16));
      ctx.lineWidth = 0.03;
      ctx.strokeStyle = '#fff8e6';
      ctx.stroke();
      const hang = (k, draw) => at(ctx, lerp(x0, x1, k), y(k), () => {
        draw();
        for (const s of [-1, 1]) box(ctx, s * 0.15 - 0.022, -0.06, 0.044, 0.13, 0.015, '#e8b46a', 0.018);
      }, Math.sin(time * 1.3 + k * 9) * 0.07);
      hang(0.36, () => {
        for (const d of [-0.12, 0.12]) {
          shape(ctx, () => {
            ctx.moveTo(d - 0.07, 0);
            ctx.lineTo(d - 0.07, 0.42);
            ctx.quadraticCurveTo(d - 0.05, 0.56, d + 0.13, 0.54);
            ctx.quadraticCurveTo(d + 0.17, 0.42, d + 0.07, 0.38);
            ctx.lineTo(d + 0.07, 0);
            ctx.closePath();
          }, '#ffffff', 0.032);
          for (const v of [0.08, 0.2, 0.32]) stroke(ctx, [d - 0.055, v, d + 0.055, v], '#e8443a', 0.055);
        }
      });
      hang(0.6, () => {
        const robe = '#3f4fa8';
        poly(ctx, [-0.2, 0, 0.2, 0, 0.58, 0.32, 0.46, 0.5, 0.27, 0.38, 0.4, 1.2, -0.4, 1.2, -0.27, 0.38, -0.46, 0.5, -0.58, 0.32], gradient(ctx, -0.4, 0, 0.4, 0, light(robe, 0.25), robe, dark(robe, 0.2)), 0.042);
        for (const [x, v, s] of [[-0.15, 0.5, 0.06], [0.12, 0.35, 0.05], [0.18, 0.82, 0.065], [-0.2, 0.98, 0.055], [0, 0.7, 0.045]]) mark(ctx, 'star', x, v, s, '#ffe08a');
      });
      hang(0.84, () => at(ctx, 0, 0.03, () => HATS.point(ctx, '#3f4fa8', time), Math.PI, 0.8));
    }
  },
  {
    id: 'sign', x: 6.75, y: 0.75, box: [-0.85, -1.4, 1.7, 1.5],
    still(ctx) {
      box(ctx, -0.055, -0.75, 0.11, 0.8, 0.02, '#8a5a34', 0.04);
      at(ctx, 0, -0.98, () => {
        box(ctx, -0.72, -0.33, 1.44, 0.66, 0.05, gradient(ctx, 0, -0.33, 0, 0.33, '#f4dcae', '#d8b070'), 0.05);
        letters(ctx, 'Slaapt sinds 1272', 0, -0.1, 0.165, { fill: '#5a3018' });
        letters(ctx, 'Niet kietelen!', 0, 0.13, 0.15, { font: SANS, fill: '#a8332c' });
      }, -0.05);
    }
  },
  {
    // He is fishing, but do not say that he is alive
    id: 'gnome', x: 10.75, y: 4.35, box: null,
    live(ctx, time, now) {
      oval(ctx, 0, 0.01, 0.3, 0.07, 'rgba(30,60,30,0.4)', 0);
      tube(ctx, () => {
        ctx.moveTo(0.2, -0.36);
        ctx.quadraticCurveTo(0.7, -1.15, 1.25, -0.98);
      }, '#a87a4a', 0.04, 0.024);
      stroke(ctx, [1.25, -0.98, 1.27, -0.2 + Math.sin(time * 1.7) * 0.05], 'rgba(255,255,255,0.85)', 0.016);
      disc(ctx, 1.27, -0.18 + Math.sin(time * 1.7) * 0.05, 0.055, '#e8443a', 0.02);
      poly(ctx, [-0.24, 0, 0.24, 0, 0.17, -0.5, -0.17, -0.5], '#3f6fc0', 0.042);
      stroke(ctx, [-0.21, -0.19, 0.21, -0.19], '#2a1a24', 0.06);
      box(ctx, -0.05, -0.23, 0.1, 0.085, 0.01, '#ffd23f', 0.018);
      disc(ctx, 0.02, -0.6, 0.19, '#f3c39c', 0.036);
      shape(ctx, () => {
        ctx.moveTo(-0.18, -0.6);
        ctx.quadraticCurveTo(-0.16, -0.22, 0.03, -0.2);
        ctx.quadraticCurveTo(0.2, -0.24, 0.21, -0.6);
        ctx.quadraticCurveTo(0.02, -0.46, -0.18, -0.6);
      }, '#ffffff', 0.036);
      for (const x of [-0.03, 0.11]) disc(ctx, x, -0.65, now.talk === 'gnome' || time % 7 > 6.7 ? 0.034 : 0.024, INK, 0);
      disc(ctx, 0.05, -0.58, 0.045, '#e8907a', 0.02);
      shape(ctx, () => {
        ctx.moveTo(-0.22, -0.7);
        ctx.quadraticCurveTo(-0.1, -1.2, 0.03 + Math.sin(time) * 0.01, -1.32);
        ctx.quadraticCurveTo(0.14, -1, 0.24, -0.7);
        ctx.quadraticCurveTo(0, -0.78, -0.22, -0.7);
      }, gradient(ctx, -0.2, 0, 0.2, 0, '#ff6a5a', '#c42a30'), 0.042);
    }
  },
  {
    id: 'parasol', x: 16.1, y: 1.85, box: [-1.9, -3.7, 3.8, 3.95],
    still(ctx) {
      oval(ctx, 0, 0.05, 1.7, 0.32, 'rgba(30,60,30,0.36)', 0);
      box(ctx, -0.05, -3.1, 0.1, 3.1, 0.03, '#f4ecd8', 0.04);
      for (const s of [-1, 1]) {
        for (const [a, b] of [[0.95, 0.9], [1.35, 1.42]]) stroke(ctx, [s * a, -0.5, s * b, 0], BLACK, 0.07);
        ctx.beginPath();
        ctx.moveTo(s * 1.38, -0.52);
        ctx.quadraticCurveTo(s * 1.4, -0.9, s * 1.52, -1.15);
        ctx.lineWidth = 0.08;
        ctx.strokeStyle = BLACK;
        ctx.stroke();
        box(ctx, s * 1.16 - 0.27, -0.58, 0.54, 0.1, 0.04, '#46404f', 0.03);
      }
      for (const s of [-1, 1]) stroke(ctx, [s * 0.1, -0.76, s * 0.42, 0.02], '#8a5a34', 0.075);
      oval(ctx, 0, -0.8, 0.82, 0.22, gradient(ctx, -0.8, -1, 0.8, -0.6, '#e8b47a', '#b87a44'), 0.05);
      box(ctx, 0.3, -1.12, 0.17, 0.27, 0.03, 'rgba(255,236,140,0.9)', 0.03);
      stroke(ctx, [0.4, -1.1, 0.48, -1.3], '#e8443a', 0.03);
      for (let i = 0; i < 6; i++) {
        const [a, b] = [-1.65 + i * 0.55, -1.1 + i * 0.55];
        shape(ctx, () => {
          ctx.moveTo(0, -3.6);
          ctx.quadraticCurveTo(a * 0.75, -3.4, a, -2.55);
          ctx.quadraticCurveTo((a + b) / 2, -2.34, b, -2.55);
          ctx.quadraticCurveTo(b * 0.75, -3.4, 0, -3.6);
        }, i % 2 ? '#fff8e6' : '#ffc72e', 0.045);
      }
      disc(ctx, 0, -3.62, 0.07, '#e8443a', 0.03);
    }
  },
  {
    id: 'frog', x: POND.x + 1.2, y: POND.y - 0.3, box: null,
    live(ctx, time, now) {
      const breath = Math.sin(time * 3) * 0.015;
      for (const s of [-1, 1]) oval(ctx, s * 0.17, -0.04, 0.12, 0.06, '#4f9a3a', 0.028);
      oval(ctx, 0, -0.14, 0.2 + breath, 0.15, '#7acb4e', 0.034);
      for (const s of [-1, 1]) {
        disc(ctx, s * 0.1, -0.28, 0.075, '#7acb4e', 0.03);
        disc(ctx, s * 0.1, -0.285, 0.042, '#fffbe0', 0.015);
        disc(ctx, s * 0.1 + 0.01, -0.285, 0.022, INK, 0);
      }
      ctx.beginPath();
      ctx.arc(0, -0.19, 0.1, 0.2, Math.PI - 0.2);
      ctx.lineWidth = 0.024;
      ctx.strokeStyle = INK;
      ctx.stroke();
      if (now.talk === 'frog') oval(ctx, 0, -0.11, 0.06, 0.03 + Math.abs(Math.sin(time * 11)) * 0.02, '#8a2a3a', 0.018);
      poly(ctx, [-0.09, -0.36, -0.11, -0.5, -0.045, -0.43, 0, -0.52, 0.045, -0.43, 0.11, -0.5, 0.09, -0.36], '#ffd23f', 0.026);
    }
  },
  {
    id: 'barrow', x: 16.6, y: 5.15, box: [-1.15, -1.15, 2.3, 1.3],
    still(ctx, r) {
      oval(ctx, 0, 0.02, 0.95, 0.16, 'rgba(30,60,30,0.38)', 0);
      stroke(ctx, [0.4, -0.36, 1.02, -0.52], '#8a5a34', 0.08);
      stroke(ctx, [0.4, -0.3, 0.46, 0], '#8a5a34', 0.08);
      disc(ctx, -0.62, -0.2, 0.21, '#4a4458', 0.05);
      disc(ctx, -0.62, -0.2, 0.06, '#d9dce8', 0.025);
      for (let i = 0; i < 26; i++) leaf(ctx, (r() - 0.5) * 1.15, -0.62 - r() * 0.2, 0.14, r() * 6, r() < 0.5 ? '#3f8f45' : '#5fae4a');
      for (let i = 0; i < 13; i++) blossom(ctx, -0.52 + i * 0.087, -0.7 - r() * 0.28, 0.12, ['#ff8ab0', '#c6a6ff', '#ffffff', '#ff8a4a'][i % 4], r() * 6);
      poly(ctx, [-0.72, -0.62, 0.68, -0.62, 0.46, -0.2, -0.46, -0.2], gradient(ctx, 0, -0.6, 0, -0.2, '#5ab8a8', '#2f7f7a'), 0.05);
    }
  }
];

const BLOOMS = [[4.95, 1.75], [5.45, 2.2], [5.95, 1.6], [11.75, 1.65], [12.25, 2.25], [12.8, 1.8], [13.4, 2.1], [13.85, 1.55]];

export const GARDEN = {
  id: 'garden', w: W, deep: DEEP, wall: WALL, label: '🌻 De tuin', things, paint: paintGarden, slant: (x) => x,
  blocks: [
    { x: 1.6, y: 1.4, rx: 0.6, ry: 0.4 }, { x: 5.9, y: 0.95, rx: 0.2, ry: 0.15 }, { x: 6.8, y: 0.7, rx: 0.4, ry: 0.2 }, { x: POND.x, y: POND.y, rx: 2.55, ry: 1.12 },
    { x: 10.75, y: 4.3, rx: 0.35, ry: 0.2 }, { x: 16.1, y: 1.8, rx: 1.6, ry: 0.4 }, { x: 16.6, y: 5.1, rx: 1, ry: 0.35 }
  ],
  exits: [
    { id: 'cafe', x: 3.6, y: 5.6, r: 1, icon: '☕', label: 'NAAR HET CAFÉ', up: 0.9 },
    { id: 'spell', x: SUN.x, y: 0.4, r: 1.35, icon: '🪄', label: 'ZEG DE SPREUK', up: 4.35 }
  ],
  from: { cafe: { x: 3.6, y: 5.1 }, alley: { x: SUN.x, y: 0.75 } },
  folk: [
    { id: 'gnome', x: 10.75, y: 4.35, up: 1.35, name: 'Tuinkabouter',
      lines: ['Ik ben van steen. Echt waar. Loop maar door.', 'Ssst! Anders bijten de vissen niet.', 'Die zon daar? Die wordt alleen wakker van de juiste spreuk.'] },
    { id: 'frog', x: POND.x + 1.2, y: POND.y - 0.3, up: 0.6, name: 'Kikker',
      lines: ['Kwaak. Nee, ik ben geen prins. Ik ben boekhouder.', 'Kwaak! Lees goed wat de zon vraagt. Dan weet je de spreuk.', 'Het water is heerlijk. Een beetje nat, maar heerlijk.'] },
    { id: 'gardencat', x: 15.3, y: -3.2, up: 0.95, name: 'Pannenkoek',
      lines: ['Miauw. Nee, ik ben een ándere kat.', 'Alle zonnebloemen kijken naar die stenen zon. Raar, hè?', 'Van boven zie je alles. Alles! Prrr.'] },
    { id: 'sun', x: SUN.x, y: SUN.y, up: 0.4, name: 'De zon', wide: 1.5,
      lines: ['Zzz… nog vijf minuutjes…', 'Snurk… wie praat daar? Zeg de spreuk… zzz…', 'Zzz… stroopwafels… zzz…'] }
  ],

  back(ctx, time, now) {
    for (let i = 0; i < 4; i++) {
      const x = ((i * 6.3 + time * (0.1 + i * 0.02)) % (W + 8)) - 4;
      const y = -5.25 - ((i * 0.63) % 1) * 1.4;
      for (const [dx, dy, s] of [[-0.62, 0.1, 0.42], [-0.15, -0.1, 0.58], [0.4, 0, 0.5], [0.85, 0.13, 0.34]]) puff(ctx, x + dx, y + dy, s, '#ffffff', 0.9);
    }
    at(ctx, SUN.x, SUN.y, () => stone.draw(ctx, SUN.r, { time, px: now.px, awake: now.awake || 0, talk: now.talk === 'sun', open: now.open || 0, lit: now.open || 0 }));
    if (!now.open && !now.awake) snore(ctx, SUN.x + 0.45, SUN.y - 0.15, 0.32, time);
    // The other cat, on the wall
    at(ctx, 15.3, -3.2, () => drawCat(ctx, time, { asleep: false, talk: now.talk === 'gardencat' }), 0, -0.95, 0.95);
    // Every sunflower looks at the stone sun
    this.head ||= bloom();
    for (const [x, h] of BLOOMS) {
      const sway = Math.sin(time * 1.1 + x) * 0.05;
      const to = Math.sign(SUN.x - x);
      ctx.beginPath();
      ctx.moveTo(x, 0.25);
      ctx.quadraticCurveTo(x - to * 0.06, -h * 0.6, x + sway + to * 0.08, -h);
      ctx.lineWidth = 0.1;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 0.06;
      ctx.strokeStyle = '#5aa044';
      ctx.stroke();
      leaf(ctx, x + 0.17, -h * 0.35, 0.22, -0.5 + sway, '#5aa044');
      leaf(ctx, x - 0.17, -h * 0.58, 0.2, 3.6 + sway, '#6fb84e');
      at(ctx, x + sway + to * 0.1, -h, () => ctx.drawImage(this.head, -0.5, -0.5, 1, 1), sway * 2 + to * 0.12, to * 0.92, 1);
    }
  },

  /** On the water, before what stands around it */
  low(ctx, time) {
    const { x, y } = POND;
    for (const [i, c] of [[0, '#ff8a2e'], [1, '#ffb04a'], [2, '#ff6a3a']]) {
      const a = time * (0.35 + i * 0.09) + i * 2.1;
      at(ctx, x - 0.1 + Math.cos(a) * (1.1 - i * 0.24), y + 0.12 + Math.sin(a) * 0.34, () => {
        oval(ctx, 0, 0, 0.17, 0.062, c, 0.02);
        poly(ctx, [-0.14, 0, -0.27, -0.06 + Math.sin(time * 9) * 0.02, -0.27, 0.06], c, 0.02);
      }, Math.atan2(Math.cos(a) * 0.34, -Math.sin(a)));
    }
    for (let i = 0; i < 3; i++) {
      const k = (time * 0.3 + i / 3) % 1;
      oval(ctx, x - 1.48, y + 0.23, 0.12 + k * 0.5, 0.04 + k * 0.17, null, 0.022, 0, `rgba(255,255,255,${0.6 * (1 - k)})`);
    }
  },

  front(ctx, time) {
    // Butterflies and bees
    for (let i = 0; i < 5; i++) {
      const x = ((i * 3.7 + Math.sin(time * 0.3 + i * 2) * 1.8 + 1.5) % W + W) % W;
      const y = -0.6 - (i % 3) * 0.7 + Math.sin(time * 1.1 + i * 3) * 0.5;
      const flap = 0.35 + Math.abs(Math.sin(time * 9 + i)) * 0.65;
      const c = ['#ff8a2e', '#ffffff', '#7ab8ff', '#ffd23f', '#ff8ab0'][i];
      for (const s of [-1, 1]) {
        oval(ctx, x + s * 0.09 * flap, y - 0.04, 0.09 * flap, 0.1, c, 0.02, s * 0.4);
        oval(ctx, x + s * 0.07 * flap, y + 0.08, 0.065 * flap, 0.07, alpha(c, 0.85), 0.018);
      }
      stroke(ctx, [x, y - 0.1, x, y + 0.12], INK, 0.03);
    }
    for (let i = 0; i < 4; i++) {
      const [bx, h] = BLOOMS[i * 2];
      const x = bx + Math.sin(time * 1.9 + i * 4) * 0.55;
      const y = -h - 0.1 + Math.sin(time * 3.1 + i) * 0.3;
      oval(ctx, x, y - 0.06, 0.05, 0.035 + Math.abs(Math.sin(time * 40)) * 0.02, 'rgba(255,255,255,0.8)', 0.01);
      oval(ctx, x, y, 0.075, 0.05, '#ffd23f', 0.018);
      stroke(ctx, [x, y - 0.04, x, y + 0.04], INK, 0.026);
    }
  },

  release() {
    stone.release();
    if (this.head) this.head.width = 0;
    this.head = null;
  }
};

/** A picture of a sunflower: there are many, and they move */
function bloom() {
  const c = document.createElement('canvas');
  c.width = c.height = 140;
  const g = c.getContext('2d');
  g.setTransform(140, 0, 0, 140, 70, 70);
  sunflower(g, 0, 0, 0.46);
  return c;
}
