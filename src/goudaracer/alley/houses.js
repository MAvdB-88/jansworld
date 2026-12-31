/**
 * The houses of the Kaarslichtsteeg, from the gate to the jetty. Every shop looks like what it sells: a stack of giant
 * books, a copper pot with a lid, a tower that is an owl. A house is painted once on a canvas of its own (alley.js):
 * body() the walls, which get the colours of the evening over them, and lights() all that shines. live() is drawn every
 * frame: smoke, flames, and what moves.
 *
 * Coordinates are units from the left bottom corner of the house: x to the right, y up is negative.
 */

import {
  INK, alpha, at, blocks, box, bricks, clamp, clipped, dark, disc, drips, flame, glow, gradient, ivy, leaf, letters, light, mix, oval, planks,
  poly, puff, rng, scales, shape, smooth, star, stroke, trace, tube, twinkle
} from './brush.js';
import { GOLD, board, doorway, flowerBox, golden, lantern, pane, ribbon } from './parts.js';
import { drawCritter, drawOwl } from './folk.js';

const TAU = Math.PI * 2;

/** A stroopwafel: r is its radius */
export function waffle(ctx, x, y, r, turn = 0) {
  at(ctx, x, y, () => {
    disc(ctx, 0, 0, r, gradient(ctx, -r, -r, r, r, '#f7cf86', '#d9933f', '#a9612a'), Math.min(0.06, r * 0.09));
    clipped(ctx, () => ctx.arc(0, 0, r * 0.93, 0, TAU), () => {
      const step = r * 0.29;
      for (const [w, c, d] of [[r * 0.075, 'rgba(110,56,22,0.75)', 0], [r * 0.03, 'rgba(255,232,170,0.6)', r * 0.045]]) {
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.beginPath();
        for (let i = -4; i <= 4; i++) {
          ctx.moveTo(i * step + d, -r);
          ctx.lineTo(i * step + d, r);
          ctx.moveTo(-r, i * step + d);
          ctx.lineTo(r, i * step + d);
        }
        ctx.stroke();
      }
    });
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, 3.6, 4.9);
    ctx.lineWidth = r * 0.07;
    ctx.strokeStyle = 'rgba(255,246,214,0.6)';
    ctx.stroke();
  }, turn);
}

/** Puffs that rise from a chimney; one(x, y, size, age, i) draws one */
function puffs(time, x, y, n, speed, one, { rise = 2.4, drift = 0.7 } = {}) {
  for (let i = 0; i < n; i++) {
    const k = (time * speed + i / n) % 1;
    one(x + Math.sin(k * 5 + i * 2.3) * 0.16 + k * k * drift, y - k * rise, 0.16 + k * 0.34, k, i);
  }
}

const smoke = (ctx, color) => (x, y, s, k) => puff(ctx, x, y, s * 1.5, color, Math.sin(Math.PI * Math.min(1, k * 1.05 + 0.05)) * 0.62);

/** A chimney of bricks */
function chimney(ctx, x, y, w, h, color, r, lean = 0) {
  at(ctx, x, y, () => {
    clipped(ctx, () => ctx.rect(0, -h, w, h), () => bricks(ctx, 0, -h, w, h, color, r));
    shape(ctx, () => ctx.rect(0, -h, w, h), null, 0.055);
    box(ctx, -0.08, -h - 0.16, w + 0.16, 0.2, 0.03, light(color, 0.18), 0.05);
  }, lean);
}

// ---------- The gate back to the garden ----------

const MOON = { x: 3.4, y: -2.05, r: 1.55 };

const gate = {
  id: 'gate', w: 7.2, h: 6.2, door: MOON.x, reach: 1.25,
  name: 'Het Zonnetje', icon: '☀️', label: 'NAAR DE TUIN',
  body(ctx, r) {
    // An old garden wall, higher around the moon
    const wall = () => trace(ctx, [0, 0, 0, -3, 1, -3.15, 1.7, -3.9, 2.4, -4.35, 3.4, -4.55, 4.4, -4.35, 5.1, -3.9, 5.8, -3.15, 7.2, -3.05, 7.2, 0]);
    clipped(ctx, wall, () => bricks(ctx, 0, -4.8, 7.2, 4.8, '#9a4f3e', r));
    shape(ctx, wall, null, 0.07);
    // Coping stones
    const top = [0, -3, 1, -3.15, 1.7, -3.9, 2.4, -4.35, 3.4, -4.55, 4.4, -4.35, 5.1, -3.9, 5.8, -3.15, 7.2, -3.05];
    stroke(ctx, top, INK, 0.36);
    stroke(ctx, top, '#c9bda4', 0.25);
    // A ring of blue and white tiles around the moon
    disc(ctx, MOON.x, MOON.y, MOON.r + 0.42, '#d9cfbb', 0.07);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU;
      at(ctx, MOON.x + Math.cos(a) * (MOON.r + 0.21), MOON.y + Math.sin(a) * (MOON.r + 0.21), () => {
        box(ctx, -0.17, -0.2, 0.34, 0.4, 0.03, i % 2 ? '#eef2f5' : '#3b6fc0', 0.03);
        shape(ctx, () => star(ctx, 0, 0, 0.1, 4, 0.4), i % 2 ? '#3b6fc0' : '#eef2f5', 0);
      }, a);
    }
    disc(ctx, MOON.x, MOON.y, MOON.r, '#1c1440', 0.07);
    ivy(ctx, [0.1, 0, 0.3, -1.2, 0.2, -2.2, 0.7, -3.1, 1.5, -3.6], r, { size: 0.17, every: 0.08 });
    ivy(ctx, [7.1, 0, 6.8, -1.1, 7, -2, 6.3, -2.9, 5.4, -3.4, 5, -3.9], r, { size: 0.17, every: 0.08 });
    ivy(ctx, [6.8, -1.1, 6.1, -1.7, 6.2, -2.4], r, { size: 0.14, every: 0.09 });
  },
  lights(ctx) {
    board(ctx, 'Het Zonnetje', MOON.x, -4.98, 2.7, 0.5, { color: '#8a3b2a', size: 0.31 });
  },
  live(ctx, time) {
    const { x, y, r } = MOON;
    // Through the round gate you see the garden in the sun
    clipped(ctx, () => ctx.arc(x, y, r - 0.04, 0, TAU), () => {
      ctx.fillStyle = gradient(ctx, 0, y - r, 0, y + r, '#8fd6ff', '#d9f3ff', '#a7dd7a', '#5aa84a');
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      disc(ctx, x + 0.62, y - 0.75, 0.33, '#fff3a6', 0);
      glow(ctx, x + 0.62, y - 0.75, 1.5, '#ffe27a', 0.8);
      for (let i = 0; i < 6; i++) {
        const fx = x - 1.25 + i * 0.5;
        const sway = Math.sin(time * 1.4 + i) * 0.05;
        const h = 0.75 + (i % 3) * 0.24;
        stroke(ctx, [fx, y + r, fx + sway, y + r - h], '#3c7f35', 0.06);
        for (let p = 0; p < 9; p++) {
          const a = p * 0.698 + time * 0.1;
          oval(ctx, fx + sway + Math.cos(a) * 0.16, y + r - h + Math.sin(a) * 0.16, 0.1, 0.055, '#ffc72e', 0.012, a);
        }
        disc(ctx, fx + sway, y + r - h, 0.1, '#7a4a22', 0.02);
      }
      // The light turns slowly, like water going round
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        for (let k = 0; k <= 30; k++) {
          const a = time * 0.5 + i * 2.094 + k * 0.13;
          const d = r * (0.25 + (k / 30) * 0.78);
          ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
        }
        ctx.lineWidth = 0.13;
        ctx.strokeStyle = 'rgba(255,250,214,0.34)';
        ctx.stroke();
      }
    });
    glow(ctx, x, y, 3.4, '#ffd97a', 0.32 + Math.sin(time * 1.7) * 0.05);
    for (let i = 0; i < 9; i++) {
      const a = time * 0.35 + i * 0.698;
      twinkle(ctx, x + Math.cos(a) * (r + 0.22), y + Math.sin(a) * (r + 0.22), 0.13 + Math.sin(time * 4 + i * 2) * 0.07, '#fff6c8');
    }
  }
};

// ---------- The bakery ----------

const bakery = {
  id: 'bakery', w: 7, h: 9.4, door: 5.35,
  name: 'De Zwevende Stroopwafel', icon: '🧇',
  body(ctx, r) {
    chimney(ctx, 5.15, -5.1, 0.62, 1.7, '#a4573f', r, 0.07);
    const gable = [0.15, -4.2, 0.15, -4.95, 1.05, -4.95, 1.05, -5.6, 1.85, -5.6, 1.85, -6.25, 2.65, -6.25, 2.65, -6.85, 4.35, -6.85, 4.35, -6.25, 5.15, -6.25, 5.15, -5.6, 5.95, -5.6, 5.95, -4.95, 6.85, -4.95, 6.85, -4.2];
    const wall = () => trace(ctx, [0.35, 0, ...gable, 6.65, 0]);
    clipped(ctx, wall, () => {
      ctx.fillStyle = gradient(ctx, 0, -7, 0, 0, '#ffe3cb', '#f7bfa6', '#e59a84');
      ctx.fillRect(0, -7, 7, 7);
      // Where the plaster fell off you see the bricks
      for (const [x, y, w, h] of [[0.2, -3.8, 0.75, 1.1], [5.95, -4.8, 0.9, 0.8], [3.05, -0.75, 1.1, 0.7], [1.9, -5.4, 0.8, 0.5]]) {
        clipped(ctx, () => {
          ctx.moveTo(x, y + h * 0.3);
          ctx.quadraticCurveTo(x + w * 0.2, y - 0.1, x + w * 0.55, y + 0.08);
          ctx.quadraticCurveTo(x + w * 1.1, y + 0.1, x + w, y + h * 0.55);
          ctx.quadraticCurveTo(x + w * 0.95, y + h * 1.1, x + w * 0.45, y + h * 0.92);
          ctx.quadraticCurveTo(x - 0.1, y + h, x, y + h * 0.3);
        }, () => bricks(ctx, x - 0.2, y - 0.2, w + 0.5, h + 0.4, '#b8674a', r));
      }
      // Beams like biscuit, with dots of icing
      const beam = (pts) => {
        stroke(ctx, pts, INK, 0.31);
        stroke(ctx, pts, '#9a5a2e', 0.21);
        for (let i = 0; i < pts.length - 2; i += 2) {
          const n = Math.floor(Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]) / 0.34);
          for (let j = 1; j < n; j++) disc(ctx, pts[i] + ((pts[i + 2] - pts[i]) * j) / n, pts[i + 1] + ((pts[i + 3] - pts[i + 1]) * j) / n, 0.05, '#fff6e6', 0);
        }
      };
      beam([0, -3.2, 7, -3.2]);
      beam([0, -4.95, 7, -4.95]);
      beam([0.32, 0, 0.2, -5]);
      beam([6.68, 0, 6.8, -5]);
      beam([3.5, -3.2, 3.5, -4.95]);
    });
    shape(ctx, wall, null, 0.075);
    drips(ctx, [0.05, -4.98, 1.1, -4.98], '#d98a2b', r, { deep: 0.6 });
    drips(ctx, [0.95, -5.63, 1.9, -5.63], '#d98a2b', r, { deep: 0.7 });
    drips(ctx, [1.75, -6.28, 2.7, -6.28], '#d98a2b', r, { deep: 0.6 });
    drips(ctx, [2.55, -6.88, 4.45, -6.88], '#d98a2b', r, { deep: 0.95 });
    drips(ctx, [4.3, -6.28, 5.25, -6.28], '#d98a2b', r, { deep: 0.5 });
    drips(ctx, [5.1, -5.63, 6.05, -5.63], '#d98a2b', r, { deep: 0.75 });
    drips(ctx, [5.9, -4.98, 6.95, -4.98], '#d98a2b', r, { deep: 0.6 });
    waffle(ctx, 3.5, -5.72, 0.52);
    // Barrels of syrup
    for (const [x, s] of [[0.02, 1], [6.95, 0.86]]) {
      at(ctx, x, 0, () => {
        shape(ctx, () => {
          ctx.moveTo(-0.3, 0);
          ctx.quadraticCurveTo(-0.46, -0.45, -0.3, -0.9);
          ctx.lineTo(0.3, -0.9);
          ctx.quadraticCurveTo(0.46, -0.45, 0.3, 0);
          ctx.closePath();
        }, gradient(ctx, -0.4, 0, 0.4, 0, '#c98a4c', '#8f552a'), 0.05);
        for (const y of [-0.2, -0.7]) stroke(ctx, [-0.36, y, 0.36, y], '#4a4458', 0.07);
        drips(ctx, [-0.32, -0.88, 0.32, -0.88], '#d98a2b', r, { deep: 0.34, thick: 0.08, line: 0.035 });
      }, 0, s);
    }
  },
  lights(ctx, r) {
    const cakes = () => {
      for (const y of [-1.62, -0.93]) {
        ctx.fillStyle = '#8a4b26';
        ctx.fillRect(0.6, y, 3, 0.09);
      }
      for (const [x, y, n] of [[1.05, -0.93, 5], [3.05, -0.93, 4], [2.3, -1.62, 3]]) {
        for (let i = 0; i < n; i++) oval(ctx, x + (r() - 0.5) * 0.05, y - 0.06 - i * 0.1, 0.27, 0.07, i % 2 ? '#d9933f' : '#eab565', 0.028);
      }
      // A cake with cherries, a pretzel, buns
      box(ctx, 1.66, -1.27, 0.74, 0.34, 0.07, '#ffd9e6', 0.035);
      drips(ctx, [1.66, -1.25, 2.4, -1.25], '#fff6f0', r, { deep: 0.16, thick: 0.06, line: 0.025 });
      for (const d of [0.16, 0.37, 0.58]) disc(ctx, 1.66 + d, -1.38, 0.07, '#e23d4e', 0.025);
      for (const d of [0, 0.34, 0.68]) oval(ctx, 0.88 + d, -1.72, 0.17, 0.12, '#e0a052', 0.03);
      waffle(ctx, 3.12, -1.88, 0.24);
    };
    pane(ctx, 0.72, -2.35, 2.78, 1.62, { top: 'arch', frame: '#8f4a34', bars: [4, 1], things: cakes });
    // The striped awning
    for (let i = 0; i < 8; i++) {
      const x = 0.42 + i * 0.425;
      shape(ctx, () => {
        ctx.moveTo(x + 0.2 - i * 0.05, -3.02);
        ctx.lineTo(x + 0.575 - i * 0.05, -3.02);
        ctx.lineTo(x + 0.425, -2.5);
        ctx.arc(x + 0.2125, -2.5, 0.2125, 0, Math.PI);
        ctx.closePath();
      }, i % 2 ? '#fff3e2' : '#ef7f9a', 0.045);
    }
    doorway(ctx, 5.35, 0, 1.08, 2.1, { color: '#a8433f', frame: '#f3d9b8', steps: 2 });
    for (const x of [1.35, 4.55]) {
      pane(ctx, x, -4.62, 1.05, 1.05, { top: 'round', frame: '#8f4a34', bars: [2, 2], sill: false });
      flowerBox(ctx, x - 0.12, -3.6, 1.3, r, ['#ff8fb0', '#fff3e2', '#ffd23f']);
    }
    ribbon(ctx, 'DE ZWEVENDE STROOPWAFEL', 3.5, -3.36, 5.5, 0.46, '#c4405e', 0.27);
  },
  live(ctx, time) {
    puffs(time, 5.42, -7, 6, 0.13, (x, y, s, k) => {
      // The smoke smells of cinnamon, and looks like hearts
      ctx.globalAlpha = Math.sin(Math.PI * k) * 0.6;
      at(ctx, x, y, () => shape(ctx, () => {
        ctx.moveTo(0, 0.42);
        ctx.bezierCurveTo(-0.9, -0.12, -0.42, -0.72, 0, -0.26);
        ctx.bezierCurveTo(0.42, -0.72, 0.9, -0.12, 0, 0.42);
      }, '#f3cbb0', 0), Math.sin(time + k * 4) * 0.3, s * 1.1);
      ctx.globalAlpha = 1;
    });
    // The stroopwafel that floats: this is what the shop is named after
    const y = -8.25 + Math.sin(time * 1.1) * 0.17;
    glow(ctx, 3.5, y, 2.1, '#ffb347', 0.5);
    at(ctx, 3.5, y, () => {
      for (const side of [-1, 1]) {
        const flap = Math.sin(time * 6) * 0.22;
        at(ctx, side * 0.72, -0.05, () => {
          for (let i = 0; i < 4; i++) oval(ctx, side * (0.33 - i * 0.045), 0.02 + i * 0.13, 0.36 - i * 0.06, 0.1, i % 2 ? '#fff' : '#eef3ff', 0.03, side * (-0.35 + i * 0.14));
        }, side * -flap);
      }
      waffle(ctx, 0, 0, 0.82, Math.sin(time * 0.6) * 0.14);
    });
    for (let i = 0; i < 5; i++) {
      const a = time * 0.8 + i * 1.257;
      twinkle(ctx, 3.5 + Math.cos(a) * 1.45, y + Math.sin(a) * 0.42, 0.14 + Math.sin(time * 5 + i * 2) * 0.06, '#fff2c0');
    }
    lantern(ctx, 4.42, -2.65, 0.36, time, 1);
    lantern(ctx, 6.3, -2.65, 0.36, time, 2);
  }
};

// ---------- The bookshop ----------

/** The edges of the pages of a giant book, over a rectangle */
function pages(ctx, x, y, w, h, r) {
  ctx.fillStyle = gradient(ctx, 0, y, 0, y + h, '#d9c79c', '#fbf0d2', '#fbf0d2', '#cdb98c');
  ctx.fillRect(x, y, w, h);
  for (let d = 0.05; d < h; d += 0.075) {
    ctx.strokeStyle = `rgba(122,92,50,${0.2 + r() * 0.35})`;
    ctx.lineWidth = 0.018;
    ctx.beginPath();
    ctx.moveTo(x, y + d);
    ctx.quadraticCurveTo(x + w / 2, y + d + (r() - 0.5) * 0.05, x + w, y + d);
    ctx.stroke();
  }
}

/** The back of a giant book, with golden bands */
function spine(ctx, x, y, w, h, color, bands) {
  shape(ctx, () => {
    ctx.moveTo(x + 0.14, y);
    ctx.lineTo(x + w - 0.14, y);
    ctx.quadraticCurveTo(x + w + 0.12, y + h / 2, x + w - 0.14, y + h);
    ctx.lineTo(x + 0.14, y + h);
    ctx.quadraticCurveTo(x - 0.12, y + h / 2, x + 0.14, y);
  }, gradient(ctx, 0, y, 0, y + h, dark(color, 0.15), light(color, 0.22), color, dark(color, 0.35)), 0.07);
  for (const b of bands) {
    ctx.fillStyle = gradient(ctx, 0, y, 0, y + h, '#a8741e', '#ffe08a', '#a8741e');
    ctx.fillRect(x + b - 0.05, y + 0.035, 0.1, h - 0.07);
    ctx.fillRect(x + b + 0.1, y + 0.035, 0.03, h - 0.07);
  }
}

const books = {
  id: 'books', w: 7, h: 8.4, door: 5.45,
  name: 'De Boekenwurm', icon: '📚',
  body(ctx, r) {
    // From the bottom: a thick red one, pages, the green one, a blue one, and an open book as the roof
    spine(ctx, 0.1, -2.95, 6.8, 2.95, '#9c2f3a', [0.55, 6.25]);
    at(ctx, 3.55, -2.95, () => {
      box(ctx, -3.25, -1.42, 6.5, 1.42, 0.05, '#2a2230', 0);
      pages(ctx, -3.05, -1.3, 6.1, 1.16, r);
      for (const y of [-1.45, -0.16]) box(ctx, -3.32, y, 6.6, 0.18, 0.06, gradient(ctx, 0, y, 0, y + 0.18, '#4cb3a4', '#1f7a72'), 0.055);
    }, -0.012);
    spine(ctx, 0.5, -5.62, 6.15, 1.18, '#2f7a46', [0.42, 5.7]);
    at(ctx, 3.35, -5.62, () => {
      box(ctx, -2.65, -0.82, 5.3, 0.82, 0.05, '#2a2230', 0);
      pages(ctx, -2.5, -0.7, 5, 0.6, r);
      for (const y of [-0.85, -0.14]) box(ctx, -2.72, y, 5.42, 0.16, 0.06, gradient(ctx, 0, y, 0, y + 0.16, '#5a86e0', '#2c4f9c'), 0.05);
    }, 0.02);
    // The roof
    for (const side of [-1, 1]) {
      const x = (k) => 3.4 + side * k;
      shape(ctx, () => trace(ctx, [x(0), -7.85, x(3.35), -6.2, x(3.2), -5.95, x(0), -7.55]), side < 0 ? '#7a3f9c' : '#5f2f80', 0.07);
      clipped(ctx, () => trace(ctx, [x(0), -7.62, x(2.95), -6.17, x(2.6), -6.38, x(0), -6.95]), () => {
        ctx.fillStyle = '#f6e8c6';
        ctx.fillRect(0, -8, 7, 2.2);
        for (let i = 0; i < 9; i++) stroke(ctx, [x(0), -7.6 + i * 0.075, x(3), -6.15 + i * 0.03], `rgba(122,92,50,${0.3 + r() * 0.3})`, 0.02);
      });
      shape(ctx, () => trace(ctx, [x(0), -7.55, x(2.95), -6.15, x(2.6), -6.4, x(0), -6.95]), null, 0.05);
    }
    // A red ribbon to know where you were
    shape(ctx, () => {
      ctx.moveTo(1.15, -5.45);
      ctx.bezierCurveTo(0.98, -4.9, 1.32, -4.6, 1.1, -3.55);
      ctx.lineTo(1.36, -3.78);
      ctx.lineTo(1.62, -3.52);
      ctx.bezierCurveTo(1.8, -4.6, 1.45, -4.9, 1.62, -5.45);
      ctx.closePath();
    }, gradient(ctx, 1, 0, 1.7, 0, '#ff6a6a', '#b3233a'), 0.05);
    // Books left outside, for who cannot wait
    let y = 0;
    for (const [w, h, c] of [[0.95, 0.19, '#c97a2b'], [0.8, 0.15, '#3f6fc0'], [0.86, 0.17, '#8e3a7a'], [0.6, 0.13, '#3f8f4a']]) {
      box(ctx, 3.92 - w / 2 + r() * 0.08, y - h, w, h, 0.03, c, 0.04);
      ctx.fillStyle = '#f6e8c6';
      ctx.fillRect(3.92 + w / 2 - 0.09, y - h + 0.035, 0.09, h - 0.07);
      y -= h;
    }
  },
  lights(ctx, r) {
    const shelf = () => {
      for (const y of [-1.52, -0.72]) {
        ctx.fillStyle = '#6b3a1e';
        ctx.fillRect(0.8, y, 2.9, 0.08);
        for (let x = 0.98; x < 3.35;) {
          const w = 0.1 + r() * 0.1;
          const h = 0.42 + r() * 0.24;
          at(ctx, x, y, () => {
            box(ctx, 0, -h, w, h, 0.01, ['#b3364a', '#2f7a72', '#3f6fc0', '#c98a2b', '#6a3f9c', '#4f8f3a'][Math.floor(r() * 6)], 0.022);
            ctx.fillStyle = 'rgba(255,224,138,0.8)';
            ctx.fillRect(0.015, -h * 0.8, w - 0.03, 0.03);
          }, r() < 0.12 ? 0.18 : 0);
          x += w + 0.012;
        }
      }
    };
    pane(ctx, 0.98, -2.3, 2.5, 1.62, { frame: '#6b2430', bars: [3, 1], things: shelf });
    doorway(ctx, 5.45, 0, 1.12, 2.1, { color: '#2c4f9c', frame: '#e8cf8f', steps: 1, glass: 'round' });
    for (const x of [2.55, 3.75, 4.95]) pane(ctx, x, -4.06, 0.72, 0.86, { top: 'round', frame: '#7a5a32', bars: [2, 2], sill: false, edge: 0.08 });
    golden(ctx, 'DE BOEKENWURM', 3.6, -5.03, 0.55);
    pane(ctx, 2.98, -7.02, 0.84, 0.84, { top: 'circle', frame: '#4a2566', bars: [2, 2] });
    board(ctx, 'LEZEN IS TOVEREN', 2.23, -2.62, 2.5, 0.32, { color: '#6b1f2a', size: 0.19 });
  },
  live(ctx, time) {
    // Letters float out of the roof
    puffs(time, 4.9, -7.05, 7, 0.09, (x, y, s, k, i) => {
      ctx.globalAlpha = Math.sin(Math.PI * k) * 0.9;
      letters(ctx, 'abcgoudx'[(i * 3 + Math.floor(time * 0.09 + i / 7)) % 8], x, y, 0.34 + s * 0.3, { fill: ['#ffe08a', '#9fd8ff', '#ffb0c8'][i % 3], edge: '#2a1a4a', turn: Math.sin(time + i * 2) * 0.4 });
      ctx.globalAlpha = 1;
    }, { rise: 2, drift: 1.1 });
    // The bookworm itself looks out of its hole now and then
    const out = smooth(clamp(Math.sin(time * 0.5) * 2 + 0.6));
    disc(ctx, 6.05, -3.62, 0.3, '#3a2616', 0.05);
    clipped(ctx, () => {
      ctx.rect(5.2, -5.2, 2, 1.66);
      ctx.arc(6.05, -3.62, 0.28, 0, TAU);
    }, () => at(ctx, 6.05, -3.35 + (1 - out) * 0.95, () => drawCritter(ctx, 'worm', { time, bust: true }), 0, 0.62));
    lantern(ctx, 4.5, -2.45, 0.36, time, 3);
    lantern(ctx, 6.42, -2.45, 0.36, time, 4);
  }
};

// ---------- The candle maker, who is not at home ----------

function giantCandle(ctx, x, w, h, color, r) {
  shape(ctx, () => {
    ctx.moveTo(x - w / 2, 0);
    ctx.lineTo(x - w / 2 + 0.05, -h);
    ctx.quadraticCurveTo(x - w * 0.2, -h - 0.28, x, -h - 0.06);
    ctx.quadraticCurveTo(x + w * 0.25, -h - 0.3, x + w / 2 - 0.05, -h + 0.1);
    ctx.lineTo(x + w / 2, 0);
    ctx.closePath();
  }, gradient(ctx, x - w / 2, 0, x + w / 2, 0, light(color, 0.45), light(color, 0.1), color, dark(color, 0.38)), 0.075);
  clipped(ctx, () => ctx.rect(x - w / 2, -h - 0.4, w, h + 0.4), () => {
    ctx.fillStyle = gradient(ctx, 0, -h - 0.3, 0, -h + 1.4, 'rgba(255,190,90,0.75)', 'rgba(255,170,70,0)');
    ctx.fillRect(x - w / 2 + 0.06, -h + 0.05, w - 0.12, 1.4);
  });
  drips(ctx, [x - w / 2, -h + 0.12, x - w * 0.15, -h + 0.02, x + w * 0.2, -h + 0.04, x + w / 2, -h + 0.16], light(color, 0.4), r, { deep: 1.5, thick: 0.14, line: 0.045 });
  stroke(ctx, [x, -h - 0.02, x + 0.03, -h - 0.36], INK, 0.09);
}

const candles = {
  id: 'candles', w: 5.6, h: 8.6, door: 2.8, closed: true,
  name: 'Kaarsenmakerij Goudvlam', icon: '🕯️',
  sign: 'Even weg: ik steek de sterren aan. Tot straks! — Goudvlam',
  wicks: [[0.98, -4.42, 0.62], [2.83, -6.2, 0.95], [4.77, -3.62, 0.55]],
  body(ctx, r) {
    giantCandle(ctx, 0.95, 1.6, 4.05, '#e8a18a', r);
    giantCandle(ctx, 4.74, 1.5, 3.25, '#9fc6b8', r);
    giantCandle(ctx, 2.8, 2.9, 5.85, '#f0d9a0', r);
    // The brass plate they stand on
    shape(ctx, () => {
      ctx.moveTo(-0.05, -0.42);
      ctx.lineTo(5.65, -0.42);
      ctx.quadraticCurveTo(5.5, 0, 5.1, 0);
      ctx.lineTo(0.5, 0);
      ctx.quadraticCurveTo(0.1, 0, -0.05, -0.42);
    }, gradient(ctx, 0, -0.42, 0, 0, '#ffe08a', '#c98a2b', '#7a4a1a'), 0.065);
    for (let x = 0.4; x < 5.5; x += 0.42) disc(ctx, x, -0.25, 0.055, '#7a4a1a', 0);
  },
  lights(ctx) {
    const cold = ['#8d86c4', '#57508f', '#352d66'];
    pane(ctx, 1.92, -4.35, 0.62, 0.9, { top: 'point', frame: '#8a5a2a', glass: cold, bars: [2, 2], sill: false });
    pane(ctx, 3.06, -4.35, 0.62, 0.9, { top: 'point', frame: '#8a5a2a', glass: cold, bars: [2, 2], sill: false });
    pane(ctx, 0.62, -2.85, 0.62, 0.8, { top: 'round', frame: '#8a5a2a', glass: cold, bars: [2, 2], sill: false });
    pane(ctx, 4.42, -2.35, 0.62, 0.8, { top: 'round', frame: '#8a5a2a', glass: cold, bars: [2, 2], sill: false });
    doorway(ctx, 2.8, -0.42, 1.05, 1.95, { color: '#5a3a24', frame: '#c98a2b', steps: 0, glass: null, top: 'point' });
    board(ctx, 'GOUDVLAM', 2.8, -3.02, 2.45, 0.5, { color: '#7a3a1a', size: 0.36 });
    at(ctx, 2.8, -1.45, () => {
      stroke(ctx, [-0.3, -0.1, 0, -0.38, 0.3, -0.1], INK, 0.03);
      box(ctx, -0.44, -0.12, 0.88, 0.34, 0.04, '#fff3d6', 0.04);
      letters(ctx, 'gesloten', 0, 0.06, 0.2, { fill: '#8a2a2a' });
    }, -0.07);
  },
  live(ctx, time) {
    for (const [i, [x, y, s]] of this.wicks.entries()) flame(ctx, x, y, s * 1.5, time, i + 11);
  }
};

// ---------- The wand shop, with a tree growing through it ----------

/** A cloud of leaves */
function crown(ctx, x, y, rx, ry, color, r, n = 90) {
  oval(ctx, x, y, rx, ry, dark(color, 0.42), 0.07);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r());
    const lx = x + Math.cos(a) * rx * d * 1.02;
    const ly = y + Math.sin(a) * ry * d * 1.02;
    const high = clamp((y - ly) / ry / 2 + 0.5);
    leaf(ctx, lx, ly, 0.17 + r() * 0.13, r() * TAU, mix(dark(color, 0.35), light(color, 0.4), high * 0.75 + r() * 0.25));
  }
}

const wands = {
  id: 'wands', w: 7.6, h: 8.9, door: 5, reach: 1.1,
  name: 'Twijg & Vonk', icon: '🪄',
  lamps: [[1.05, -5.75, 0.55, 0.38], [2.55, -5.35, 0.9, 0.42], [6.85, -4.75, 0.7, 0.42], [7.35, -5.75, 0.45, 0.36]],
  body(ctx, r) {
    // The little house that was here first
    const wall = () => trace(ctx, [0.3, 0, 0.18, -3.75, 4.4, -3.95, 4.4, 0]);
    clipped(ctx, wall, () => {
      ctx.fillStyle = gradient(ctx, 0, -4, 0, 0, '#cfe0b8', '#a9c391', '#87a274');
      ctx.fillRect(0, -4.2, 4.6, 4.2);
      for (const pts of [[0.2, -2.85, 4.4, -2.85], [0.28, 0, 0.2, -3.9], [2.2, -2.85, 2.2, -3.95], [0.3, -2.85, 1.2, -3.9], [2.2, -3.85, 3.2, -2.85], [0.2, -0.5, 4.4, -0.5]]) {
        stroke(ctx, pts, INK, 0.3);
        stroke(ctx, pts, '#5c4226', 0.2);
      }
      blocks(ctx, 0.2, -0.5, 4.3, 0.5, '#8c8a86', r, 0.34);
    });
    shape(ctx, wall, null, 0.07);
    const roof = () => trace(ctx, [-0.25, -3.62, 0.95, -5.3, 4.6, -5.5, 4.6, -3.85]);
    clipped(ctx, roof, () => scales(ctx, -0.4, -5.6, 5.2, 2.1, '#4c7a5e', r));
    shape(ctx, roof, null, 0.075);
    // The trunk
    const trunk = () => {
      ctx.moveTo(2.95, 0);
      ctx.bezierCurveTo(3.55, -0.5, 3.6, -1.5, 3.55, -2.6);
      ctx.bezierCurveTo(3.5, -3.9, 3.1, -4.8, 2.1, -5.9);
      ctx.lineTo(2.55, -6.15);
      ctx.bezierCurveTo(3.4, -5.35, 3.9, -5, 4.4, -5.2);
      ctx.bezierCurveTo(4.35, -5.9, 4.1, -6.4, 3.9, -6.9);
      ctx.lineTo(4.5, -7);
      ctx.bezierCurveTo(4.8, -6.2, 5, -5.7, 5.35, -5.35);
      ctx.bezierCurveTo(6, -5.4, 6.5, -5.8, 7, -6.3);
      ctx.lineTo(7.3, -5.95);
      ctx.bezierCurveTo(6.7, -5, 6.35, -4, 6.35, -2.8);
      ctx.bezierCurveTo(6.35, -1.6, 6.5, -0.6, 7.35, 0);
      ctx.closePath();
    };
    clipped(ctx, trunk, () => {
      ctx.fillStyle = gradient(ctx, 3.2, 0, 7, 0, '#a87b4c', '#80562f', '#4d3220');
      ctx.fillRect(2, -7.2, 6, 7.2);
      for (let i = 0; i < 46; i++) {
        const x = 3.1 + r() * 3.8;
        const y = -6.6 + r() * 6.4;
        const h = 0.5 + r() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + (r() - 0.5) * 0.4, y + h / 2, x + (r() - 0.5) * 0.25, y + h);
        ctx.lineWidth = 0.03 + r() * 0.04;
        ctx.strokeStyle = r() < 0.6 ? 'rgba(48,28,24,0.6)' : 'rgba(255,220,160,0.2)';
        ctx.stroke();
      }
    });
    shape(ctx, trunk, null, 0.08);
    // Roots over the pavement
    for (const [x0, x1, y] of [[3.3, 2.35, -0.1], [6.7, 7.85, -0.08], [6.4, 7.2, 0]]) {
      tube(ctx, () => {
        ctx.moveTo(x0, -0.34);
        ctx.quadraticCurveTo((x0 + x1) / 2, -0.42, x1, y + 0.05);
      }, '#80562f', 0.2, 0.05);
    }
    for (const [x, y, rx, ry, c] of [
      [1.35, -6.75, 1.45, 0.95, '#2f8f6a'], [6.6, -6.65, 1.35, 0.95, '#3a9c5a'], [2.7, -7.45, 1.4, 0.95, '#3fae6a'], [5.6, -7.55, 1.45, 0.95, '#2f8f6a'], [4.15, -7.95, 1.4, 0.82, '#57bf6e']
    ]) crown(ctx, x, y, rx, ry, c, r);
    // Toadstools at its foot
    for (const [x, s] of [[2.75, 0.8], [7.05, 1], [7.4, 0.65]]) {
      at(ctx, x, 0, () => {
        box(ctx, -0.07, -0.26, 0.14, 0.26, 0.05, '#fbeed6', 0.04);
        shape(ctx, () => {
          ctx.arc(0, -0.24, 0.24, Math.PI, 0);
          ctx.closePath();
        }, '#e0454a', 0.045);
        for (const [a, b] of [[-0.1, -0.32], [0.08, -0.38], [0.14, -0.28]]) disc(ctx, a, b, 0.035, '#fff', 0);
      }, 0, s);
    }
  },
  lights(ctx) {
    const show = () => {
      ctx.fillStyle = '#6a2a4a';
      ctx.fillRect(0.7, -0.98, 2.4, 0.3);
      ['#f7e0a8', '#c98a4c', '#e8a0b4', '#9fd8c0', '#caa0e8'].forEach((c, i) => {
        stroke(ctx, [0.98 + i * 0.36, -0.95, 1.12 + i * 0.36, -1.72 - (i % 2) * 0.14], INK, 0.09);
        stroke(ctx, [0.98 + i * 0.36, -0.95, 1.12 + i * 0.36, -1.72 - (i % 2) * 0.14], dark(c, 0.12), 0.05);
        twinkle(ctx, 1.12 + i * 0.36, -1.8 - (i % 2) * 0.14, 0.15, '#fffbe0');
      });
    };
    pane(ctx, 0.72, -2.2, 2.1, 1.42, { top: 'arch', frame: '#4d3220', bars: [3, 1], things: show });
    pane(ctx, 0.62, -3.68, 0.72, 0.66, { frame: '#4d3220', bars: [2, 2], sill: false });
    pane(ctx, 2.42, -3.68, 0.72, 0.66, { frame: '#4d3220', bars: [2, 2], sill: false });
    doorway(ctx, 5, 0, 1.3, 1.95, { color: '#3f7a5a', frame: '#c9a46a', steps: 1, glass: 'circle' });
    pane(ctx, 4.72, -3.5, 0.62, 0.62, { top: 'circle', frame: '#4d3220', bars: [2, 2] });
    pane(ctx, 5.5, -4.3, 0.42, 0.42, { top: 'circle', frame: '#4d3220', bars: [2, 2] });
    board(ctx, 'TWIJG & VONK', 1.9, -2.55, 3, 0.44, { color: '#33543c', size: 0.31 });
  },
  live(ctx, time) {
    for (const [i, [x, y, drop, s]] of this.lamps.entries()) {
      const sway = Math.sin(time * 0.9 + i * 2) * 0.05;
      stroke(ctx, [x, y, x + sway, y + drop], INK, 0.03);
      lantern(ctx, x + sway, y + drop, s, time, i + 20, i % 2 ? '#a8f08a' : '#ffc45c');
    }
    // Sparks among the leaves
    for (let i = 0; i < 14; i++) {
      const x = 0.6 + ((i * 2.7) % 6.6);
      const y = -6.2 - ((i * 1.37) % 2);
      const on = Math.sin(time * 1.6 + i * 2.4);
      if (on > 0) {
        glow(ctx, x, y, 0.45, '#ffe27a', on * 0.5);
        twinkle(ctx, x, y, 0.13 * on, '#fffbe0');
      }
    }
    for (let i = 0; i < 4; i++) {
      const k = (time * 0.09 + i * 0.27) % 1;
      at(ctx, 1.2 + i * 1.8 + Math.sin(time + i * 3) * 0.4, -6 + k * 5.9, () => leaf(ctx, 0, 0, 0.13, 0, '#8fd06a'), time * 1.2 + i);
    }
  }
};

// ---------- The tailor, a spider ----------

function web(ctx, x, y, r, color, width = 0.03, spokes = 10) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.beginPath();
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  for (const k of [0.3, 0.55, 0.8, 1]) {
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * TAU;
      const b = ((i + 1) / spokes) * TAU;
      ctx.moveTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
      ctx.quadraticCurveTo(x + Math.cos((a + b) / 2) * r * k * 0.86, y + Math.sin((a + b) / 2) * r * k * 0.86, x + Math.cos(b) * r * k, y + Math.sin(b) * r * k);
    }
  }
  ctx.stroke();
}

/** A reel of thread as a pillar */
function reel(ctx, x, y, w, h, color) {
  box(ctx, x - w / 2, y - h + 0.1, w, h - 0.2, 0.08, gradient(ctx, x - w / 2, 0, x + w / 2, 0, light(color, 0.35), color, dark(color, 0.3)), 0.05);
  ctx.strokeStyle = alpha(dark(color, 0.6), 0.55);
  ctx.lineWidth = 0.022;
  for (let d = 0.2; d < h - 0.15; d += 0.075) {
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + 0.02, y - d);
    ctx.lineTo(x + w / 2 - 0.02, y - d - 0.05);
    ctx.stroke();
  }
  for (const d of [0, h - 0.16]) box(ctx, x - w / 2 - 0.1, y - d - 0.16, w + 0.2, 0.16, 0.05, '#c99a5e', 0.05);
}

const robes = {
  id: 'robes', w: 6.6, h: 9.3, door: 1.65,
  name: 'Spinsel & Draad', icon: '🧵',
  body(ctx, r) {
    const wall = () => {
      ctx.moveTo(0.35, 0);
      ctx.lineTo(0.2, -4.7);
      ctx.bezierCurveTo(0.9, -4.75, 1.45, -5.1, 1.5, -5.9);
      ctx.lineTo(1.55, -7.1);
      ctx.quadraticCurveTo(3.3, -8.35, 5.05, -7.1);
      ctx.lineTo(5.1, -5.9);
      ctx.bezierCurveTo(5.15, -5.1, 5.7, -4.75, 6.4, -4.7);
      ctx.lineTo(6.25, 0);
      ctx.closePath();
    };
    // The needle on the roof, with a thread around the house
    stroke(ctx, [3.3, -7.3, 3.62, -9.05], INK, 0.2);
    stroke(ctx, [3.3, -7.3, 3.62, -9.05], '#dfe6f2', 0.11);
    oval(ctx, 3.55, -8.65, 0.045, 0.15, INK, 0, 0.18);
    clipped(ctx, wall, () => {
      bricks(ctx, 0, -8.6, 6.7, 8.6, '#6a4a9c', r, { h: 0.19, w: 0.48 });
      ctx.fillStyle = gradient(ctx, 0, -8, 0, 0, 'rgba(255,190,240,0.2)', 'rgba(40,20,80,0.12)');
      ctx.fillRect(0, -8.6, 6.7, 8.6);
    });
    // White stone along the edges and between the floors
    ctx.save();
    shape(ctx, wall, null, 0.34);
    shape(ctx, wall, null, 0.23, '#e4dcf0');
    ctx.restore();
    for (const y of [-3.08, -4.75]) box(ctx, 0.12, y - 0.12, 6.36, 0.25, 0.05, '#e4dcf0', 0.055);
    // Curls at the shoulders of the gable
    for (const side of [-1, 1]) {
      const x = 3.3 + side * 2.12;
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * TAU * 1.5;
        const d = 0.42 * (1 - i / 48);
        ctx.lineTo(x + side * Math.cos(a) * d, -5.25 + Math.sin(a) * d);
      }
      for (const [w, c] of [[0.22, INK], [0.13, '#e4dcf0']]) {
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.stroke();
      }
    }
    for (const [x, c] of [[0.62, '#e2557f'], [2.72, '#35b0a8']]) reel(ctx, x, 0, 0.42, 2.92, c);
  },
  lights(ctx, r) {
    // Two dolls with a robe on
    const doll = (x, c, trim) => {
      stroke(ctx, [x, -0.7, x, -1], INK, 0.05);
      shape(ctx, () => {
        ctx.moveTo(x - 0.12, -1.95);
        ctx.quadraticCurveTo(x - 0.42, -1.8, x - 0.4, -1.45);
        ctx.lineTo(x - 0.24, -1.42);
        ctx.lineTo(x - 0.42, -0.82);
        ctx.quadraticCurveTo(x, -0.72, x + 0.42, -0.82);
        ctx.lineTo(x + 0.24, -1.42);
        ctx.lineTo(x + 0.4, -1.45);
        ctx.quadraticCurveTo(x + 0.42, -1.8, x + 0.12, -1.95);
        ctx.closePath();
      }, gradient(ctx, x - 0.4, 0, x + 0.4, 0, light(c, 0.2), dark(c, 0.2)), 0.04);
      stroke(ctx, [x - 0.4, -0.88, x, -0.78, x + 0.4, -0.88], trim, 0.05);
      for (let i = 0; i < 6; i++) twinkle(ctx, x + (r() - 0.5) * 0.42, -1.65 + r() * 0.7, 0.05, trim);
      disc(ctx, x, -2.08, 0.13, '#e8cfae', 0.035);
    };
    pane(ctx, 3.35, -2.62, 2.5, 1.98, {
      top: 'arch', frame: '#3b2a5c', bars: [1, 1], glass: ['#fff0d8', '#f7b8c8', '#b0609c'],
      things: () => {
        doll(3.95, '#2c3f8f', '#ffe08a');
        doll(5.22, '#2f8f5a', '#e8ffd0');
        poly(ctx, [4.38, -0.7, 4.78, -0.7, 4.66, -1.2, 4.5, -1.2], '#c4405e', 0.03);
      }
    });
    doorway(ctx, 1.65, 0, 1.12, 2.15, { color: '#8e2f6a', frame: '#e4dcf0', steps: 2, glass: 'point', top: 'point' });
    for (const x of [0.95, 2.85, 4.75]) pane(ctx, x, -4.5, 0.9, 1.12, { top: 'round', frame: '#3b2a5c', bars: [2, 2], sill: false, glass: ['#fff0d8', '#ffc08a', '#c4608c'] });
    // The great window like a web
    disc(ctx, 3.3, -6.35, 1.02, '#e4dcf0', 0.06);
    const g = ctx.createRadialGradient(3.3, -6.35, 0.1, 3.3, -6.35, 0.9);
    g.addColorStop(0, '#fff6d8');
    g.addColorStop(0.55, '#ff9fc0');
    g.addColorStop(1, '#8a3f9c');
    disc(ctx, 3.3, -6.35, 0.86, g, 0.05);
    web(ctx, 3.3, -6.35, 0.86, '#3b2a5c', 0.045);
    board(ctx, 'SPINSEL & DRAAD', 3.95, -2.88, 4.3, 0.46, { color: '#5a2f80', size: 0.33 });
  },
  live(ctx, time) {
    // Cloth hung out to look at, moving in the wind
    ['#e2557f', '#35b0a8', '#f0b63a', '#6a8fe8'].forEach((c, i) => {
      const x = 1.02 + i * 1.2;
      const wave = (k) => Math.sin(time * 1.5 + i + k * 3) * 0.06 * k;
      shape(ctx, () => {
        ctx.moveTo(x, -4.65);
        for (let k = 0; k <= 1; k += 0.2) ctx.lineTo(x + wave(k), -4.65 - 0 + k * 0);
        ctx.lineTo(x + 0.92, -4.65);
        ctx.quadraticCurveTo(x + 0.46 + wave(1), -4.16 + Math.sin(time * 1.2 + i) * 0.03, x, -4.65);
      }, c, 0.05);
      shape(ctx, () => {
        ctx.moveTo(x + 0.06, -4.6);
        ctx.quadraticCurveTo(x + 0.46 + wave(1), -4.3, x + 0.86, -4.6);
      }, null, 0.03, light(c, 0.5));
    });
    // Thread from the needle, and an apprentice who comes down on it
    const down = 1.1 + Math.sin(time * 0.55) * 0.85;
    ctx.beginPath();
    ctx.moveTo(3.56, -8.62);
    ctx.bezierCurveTo(4.6, -8.9, 5.7, -8.1, 5.92, -5.6);
    ctx.lineTo(5.92, -5.6 + down);
    ctx.lineWidth = 0.028;
    ctx.strokeStyle = '#ffe9f4';
    ctx.stroke();
    at(ctx, 5.92, -5.6 + down + 0.2, () => drawCritter(ctx, 'spider', { time, bust: true }), Math.sin(time * 1.1) * 0.12, 0.42);
    lantern(ctx, 1.65, -2.92, 0.34, time, 6, '#ff9fc0');
  }
};

// ---------- The bank of the moles ----------

const HILL = [0, 0, 0.35, -1.5, 1.7, -3.15, 3.6, -4.3, 6, -4.75, 8.4, -4.3, 10.3, -3.15, 11.65, -1.5, 12, 0];

function hillPath(ctx) {
  ctx.moveTo(HILL[0], HILL[1]);
  for (let i = 2; i < HILL.length - 2; i += 2) ctx.quadraticCurveTo(HILL[i], HILL[i + 1], (HILL[i] + HILL[i + 2]) / 2, (HILL[i + 1] + HILL[i + 3]) / 2);
  ctx.lineTo(HILL[HILL.length - 2], HILL[HILL.length - 1]);
  ctx.closePath();
}

const VAULT = { y: -1.42, s: 0.83 };

/** A pillar of stacked golden coins */
function coins(ctx, x, y, h, w, r) {
  for (let d = 0; d < h; d += 0.13) {
    const dx = (r() - 0.5) * 0.07;
    box(ctx, x - w / 2 + dx, y - d - 0.15, w, 0.15, 0.05, gradient(ctx, x - w / 2, 0, x + w / 2, 0, '#ffe79a', '#e8b23a', '#a86f1e'), 0.035);
  }
}

const bank = {
  id: 'bank', w: 12, h: 7.6, door: 6, reach: 1.4,
  name: 'De Mollenbank', icon: '🏦',
  heaps: [[1.15, 0.05], [10.75, 1.7], [11.75, 3.1]],
  body(ctx, r) {
    for (const [x, y, w, h] of [[2.95, -3.4, 0.5, 1.15], [8.75, -3.35, 0.5, 1.45]]) chimney(ctx, x, y, w, h, '#8d7a72', r, x < 6 ? -0.05 : 0.05);
    clipped(ctx, () => hillPath(ctx), () => {
      ctx.fillStyle = gradient(ctx, 0, -5, 0, 0, '#7ecb5a', '#4f9c46', '#2f6b3a');
      ctx.fillRect(0, -5, 12, 5);
      for (let i = 0; i < 900; i++) {
        const x = r() * 12;
        const y = -4.8 + r() * 4.8;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 0.02, y - 0.1, x + (r() - 0.5) * 0.12, y - 0.13 - r() * 0.09);
        ctx.lineWidth = 0.028;
        ctx.strokeStyle = r() < 0.5 ? 'rgba(190,236,120,0.55)' : 'rgba(26,74,44,0.55)';
        ctx.stroke();
      }
    });
    shape(ctx, () => hillPath(ctx), null, 0.08);
    for (let i = 0; i < 46; i++) {
      const x = 0.7 + r() * 10.6;
      const y = -0.2 - r() * 3.6;
      const high = 4.6 * Math.sqrt(Math.max(0, 1 - ((x - 6) / 6) ** 2)) - 0.35;
      if (-y > high || (Math.abs(x - 6) < 2.9 && y > -4.1)) continue;
      const c = ['#ffffff', '#ffd23f', '#ff9fc0', '#c6a6ff'][Math.floor(r() * 4)];
      for (let p = 0; p < 5; p++) disc(ctx, x + Math.cos(p * 1.257) * 0.055, y + Math.sin(p * 1.257) * 0.055, 0.042, c, 0);
      disc(ctx, x, y, 0.036, '#e8a020', 0);
    }
    // The front, of old stone
    const front = () => trace(ctx, [3.25, 0, 3.25, -3.3, 6, -4.95, 8.75, -3.3, 8.75, 0]);
    clipped(ctx, front, () => blocks(ctx, 3.1, -5, 5.8, 5, '#b9b2a6', r, 0.46));
    shape(ctx, front, null, 0.08);
    poly(ctx, [2.85, -3.2, 6, -5.2, 9.15, -3.2, 8.85, -2.96, 6, -4.75, 3.15, -2.96], '#d9d2c2', 0.075);
    box(ctx, 3, -3.12, 6, 0.6, 0.06, gradient(ctx, 0, -3.12, 0, -2.52, '#e4ddcc', '#b9b09c'), 0.065);
    for (const x of [3.55, 8.45]) {
      box(ctx, x - 0.4, -0.3, 0.8, 0.3, 0.04, '#d9d2c2', 0.055);
      coins(ctx, x, -0.3, 2.1, 0.52, r);
      box(ctx, x - 0.4, -2.56, 0.8, 0.18, 0.04, '#d9d2c2', 0.055);
    }
    for (const [i, w] of [[0, 4.4], [1, 3.9]].values()) box(ctx, 6 - w / 2, -0.15 * (i + 1), w, 0.16, 0.03, '#cfc8b8', 0.05);
    // Molehills
    for (const [x] of this.heaps) {
      shape(ctx, () => {
        ctx.moveTo(x - 0.62, 0.02);
        ctx.quadraticCurveTo(x - 0.42, -0.4, x - 0.2, -0.46);
        ctx.lineTo(x + 0.22, -0.46);
        ctx.quadraticCurveTo(x + 0.45, -0.38, x + 0.62, 0.02);
        ctx.closePath();
      }, '#6b4a34', 0.055);
      for (let i = 0; i < 12; i++) disc(ctx, x - 0.42 + r() * 0.84, -0.05 - r() * 0.26, 0.04 + r() * 0.04, r() < 0.5 ? '#8a644a' : '#523625', 0);
      oval(ctx, x, -0.46, 0.22, 0.07, '#2a1a18', 0.035);
    }
  },
  lights(ctx) {
    golden(ctx, 'DE MOLLENBANK', 6, -2.81, 0.45);
    // Coat of arms: a mole's paw on a candle and a coin
    disc(ctx, 6, -3.88, 0.42, GOLD, 0.05);
    shape(ctx, () => star(ctx, 6, -3.88, 0.32, 8, 0.7), '#fff0b0', 0.02);
    letters(ctx, 'M', 6, -3.86, 0.42, { fill: '#7a4a1a' });
    // The round door of the vault
    at(ctx, 6, VAULT.y, () => {
      disc(ctx, 0, 0, 1.3, '#6e675c', 0.075);
      disc(ctx, 0, 0, 1.13, gradient(ctx, -1, -1.1, 1, 1.1, '#ffe9a0', '#d99a33', '#8a5418'), 0.06);
      for (let i = 0; i < 12; i++) disc(ctx, Math.cos(i * 0.5236), Math.sin(i * 0.5236), 0.065, '#fff0b8', 0.028);
      disc(ctx, 0, 0, 0.82, gradient(ctx, -0.7, -0.7, 0.8, 0.7, '#c98a2b', '#f0c050', '#9a621e'), 0.05);
    }, 0, VAULT.s);
    for (const [x, y, s] of [[1.55, -1.75, 0.66], [2.45, -2.75, 0.5], [9.7, -2.85, 0.5], [10.35, -1.85, 0.66]]) pane(ctx, x - s / 2, y - s / 2, s, s, { top: 'circle', frame: '#7a5232', bars: [2, 2] });
  },
  live(ctx, time) {
    puffs(time, 3.1, -4.85, 5, 0.12, smoke(ctx, '#cfd2e8'));
    puffs(time + 3, 9.1, -5.05, 5, 0.12, smoke(ctx, '#cfd2e8'));
    // The wheel on the door turns a bit, and back
    const turn = Math.sin(time * 0.35) * 1.6;
    at(ctx, 6, VAULT.y, () => {
      for (let i = 0; i < 5; i++) {
        at(ctx, 0, 0, () => {
          stroke(ctx, [0, 0, 0, -0.6], INK, 0.17);
          stroke(ctx, [0, 0, 0, -0.6], '#ffe08a', 0.09);
          disc(ctx, 0, -0.62, 0.1, '#ffe9a0', 0.04);
        }, (i / 5) * TAU);
      }
      disc(ctx, 0, 0, 0.2, '#fff0b8', 0.05);
      letters(ctx, '★', 0, 0.02, 0.24, { fill: '#a86f1e' });
    }, turn, VAULT.s);
    twinkle(ctx, 5.45, -1.98, 0.2 + Math.sin(time * 3) * 0.1, '#ffffff', 0.9);
    // Moles come up to have a look
    for (const [i, [x, seed]] of this.heaps.entries()) {
      const up = smooth(clamp(Math.sin(time * 0.7 + seed * 2.4) * 2.2 - 0.4));
      if (up < 0.03) continue;
      clipped(ctx, () => ctx.rect(x - 0.8, -2, 1.6, 1.56), () => at(ctx, x, -0.1 + (1 - up) * 0.85, () => drawCritter(ctx, 'mole', { time: time + i, bust: true, hat: i === 1 ? 'cap' : null }), 0, 0.62));
    }
    // A mole does not like the light: it looks through a periscope
    const look = Math.sin(time * 0.6) * 0.5;
    tube(ctx, () => trace(ctx, [4.25, -4.3, 4.25, -5.25], false), '#b98a3a', 0.13, 0.045);
    at(ctx, 4.25, -5.25, () => {
      box(ctx, -0.14, -0.16, 0.5, 0.28, 0.08, '#d9a94a', 0.045);
      disc(ctx, 0.36, -0.02, 0.12, '#bfe8ff', 0.04);
    }, 0, look < 0 ? -1 : 1, 1);
    lantern(ctx, 4.32, -2.28, 0.4, time, 7);
    lantern(ctx, 7.68, -2.28, 0.4, time, 8);
  }
};

// ---------- The copper pot ----------

const POT = { x: 3.75, y: -2.75, rx: 3.4, ry: 2.45 };

const cauldrons = {
  id: 'cauldrons', w: 7.5, h: 8.4, door: 3.75,
  name: 'De Pruttelpot', icon: '🫕',
  body(ctx, r) {
    // Feet, and the fire it stands on
    for (const [x, lean] of [[1.35, 0.3], [6.15, -0.3]]) {
      at(ctx, x, 0, () => shape(ctx, () => {
        ctx.moveTo(-0.24, 0);
        ctx.lineTo(0.24, 0);
        ctx.lineTo(0.34, -1.3);
        ctx.lineTo(-0.34, -1.3);
        ctx.closePath();
      }, gradient(ctx, -0.3, 0, 0.3, 0, '#c9763f', '#7a3a22'), 0.07), 0, 1);
      disc(ctx, x + lean * 0.1, -0.12, 0.2, '#a85a30', 0.05);
    }
    for (const x of [2, 2.6, 4.9, 5.5]) {
      at(ctx, x, -0.1, () => box(ctx, -0.42, -0.11, 0.84, 0.22, 0.1, '#5c3a26', 0.045), (x - 3.75) * 0.1);
    }
    // Rings to lift it by
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(POT.x + side * 3.42, -3.5, 0.34, 0.52, 0, 0, TAU);
      for (const [w, c] of [[0.27, INK], [0.16, '#d9a04a']]) {
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.stroke();
      }
    }
    const belly = () => {
      ctx.moveTo(POT.x - 2.95, -4.75);
      ctx.bezierCurveTo(POT.x - 4.1, -3.2, POT.x - 3.3, -0.55, POT.x - 1.2, -0.32);
      ctx.lineTo(POT.x + 1.2, -0.32);
      ctx.bezierCurveTo(POT.x + 3.3, -0.55, POT.x + 4.1, -3.2, POT.x + 2.95, -4.75);
      ctx.closePath();
    };
    const copper = ctx.createRadialGradient(2.3, -3.8, 0.3, 3.75, -2.7, 4);
    copper.addColorStop(0, '#ffd9a0');
    copper.addColorStop(0.28, '#e8935a');
    copper.addColorStop(0.65, '#b85a34');
    copper.addColorStop(1, '#6b2a24');
    shape(ctx, belly, copper, 0.085);
    clipped(ctx, belly, () => {
      // Plates with rivets, and dents
      for (const y of [-3.35, -1.65]) {
        ctx.beginPath();
        ctx.ellipse(POT.x, y - 0.5, 3.9, 0.62, 0, 0, Math.PI);
        ctx.lineWidth = 0.05;
        ctx.strokeStyle = 'rgba(70,22,22,0.6)';
        ctx.stroke();
        for (let i = 0; i <= 18; i++) {
          const a = (i / 18) * Math.PI;
          disc(ctx, POT.x + Math.cos(a) * 3.9, y - 0.38 + Math.sin(a) * 0.62, 0.05, '#ffcf94', 0.02);
        }
      }
      for (let i = 0; i < 40; i++) oval(ctx, 0.5 + r() * 6.6, -4.6 + r() * 4, 0.1 + r() * 0.12, 0.07 + r() * 0.06, r() < 0.5 ? 'rgba(255,220,160,0.16)' : 'rgba(80,20,30,0.14)', 0);
      ctx.fillStyle = gradient(ctx, 0, -1.4, 0, -0.2, 'rgba(255,120,40,0)', 'rgba(255,130,40,0.55)');
      ctx.fillRect(0, -1.4, 7.5, 1.2);
    });
    box(ctx, POT.x - 3.2, -5.12, 6.4, 0.46, 0.2, gradient(ctx, 0, -5.12, 0, -4.66, '#ffd9a0', '#d97f48', '#8a3f28'), 0.075);
  },
  lights(ctx) {
    doorway(ctx, 3.75, 0, 1.2, 2.02, { color: '#5a3a2a', frame: '#e8b070', steps: 2, glass: 'round' });
    for (const x of [1.72, 5.78]) {
      disc(ctx, x, -2.2, 0.6, '#d99a5a', 0.06);
      for (let i = 0; i < 8; i++) disc(ctx, x + Math.cos(i * 0.785) * 0.5, -2.2 + Math.sin(i * 0.785) * 0.5, 0.05, '#7a3a22', 0);
      pane(ctx, x - 0.38, -2.58, 0.76, 0.76, { top: 'circle', frame: '#8a4a2a', bars: [2, 2], edge: 0.05 });
    }
    board(ctx, 'DE PRUTTELPOT', 3.75, -3.72, 3.9, 0.6, { color: '#6b2a24', size: 0.44, r: 0.2 });
  },
  live(ctx, time) {
    // What is cooking in there comes over the edge
    const lift = Math.max(0, Math.sin(time * 1.7)) * 0.2 + Math.abs(Math.sin(time * 13)) * 0.03;
    for (let i = 0; i < 9; i++) {
      const k = (time * 0.35 + i * 0.37) % 1;
      const x = 1.1 + ((i * 1.31) % 5.4);
      disc(ctx, x, -5.08 - Math.sin(k * Math.PI) * 0.22, 0.2 + ((i * 7) % 3) * 0.06, i % 2 ? '#a8e85a' : '#7fd04a', 0.045);
      disc(ctx, x - 0.07, -5.18 - Math.sin(k * Math.PI) * 0.22, 0.05, 'rgba(255,255,255,0.8)', 0);
    }
    box(ctx, POT.x - 3.2, -5.12, 6.4, 0.3, 0.14, gradient(ctx, 0, -5.12, 0, -4.8, '#ffe2b0', '#d97f48'), 0.06);
    puffs(time, 1.3, -5.4, 5, 0.17, smoke(ctx, '#d8f5c0'), { rise: 2.2, drift: -0.7 });
    puffs(time + 2, 6.2, -5.4, 5, 0.17, smoke(ctx, '#d8f5c0'), { rise: 2.4 });
    at(ctx, POT.x, -5.12 - lift, () => {
      shape(ctx, () => {
        ctx.moveTo(-3.05, 0);
        ctx.bezierCurveTo(-2.6, -1.35, -1.2, -1.75, 0, -1.78);
        ctx.bezierCurveTo(1.2, -1.75, 2.6, -1.35, 3.05, 0);
        ctx.closePath();
      }, gradient(ctx, -2.6, -1.6, 2.4, 0, '#ffdfae', '#e08a52', '#a84f30', '#74301f'), 0.08);
      ctx.beginPath();
      ctx.ellipse(-0.9, -1.02, 1.1, 0.32, -0.28, Math.PI, TAU);
      ctx.lineWidth = 0.1;
      ctx.strokeStyle = 'rgba(255,244,214,0.55)';
      ctx.stroke();
      box(ctx, -3.2, -0.16, 6.4, 0.24, 0.1, '#e8a066', 0.06);
      box(ctx, -0.14, -2.02, 0.28, 0.32, 0.05, '#a85a30', 0.05);
      disc(ctx, 0, -2.18, 0.28, gradient(ctx, -0.2, -2.4, 0.2, -2, '#ffe9b0', '#d98a3a'), 0.06);
    }, Math.sin(time * 1.7) * 0.015 + Math.sin(time * 13) * 0.004);
    // Embers under it
    for (const x of [2.1, 2.7, 4.8, 5.4]) flame(ctx, x, -0.12, 0.42 + Math.sin(time * 6 + x) * 0.08, time, x, '#ff8a2e');
    lantern(ctx, 2.72, -2.72, 0.34, time, 9);
    lantern(ctx, 4.78, -2.72, 0.34, time, 10);
  }
};

// ---------- The house that is an owl ----------

const EYES = [[2, -5.55], [4.5, -5.55]];

const owls = {
  id: 'owls', w: 6.5, h: 9, door: 3.25,
  name: 'Het Uilenhuis', icon: '🦉',
  body(ctx, r) {
    const owl = () => {
      ctx.moveTo(0.75, 0);
      ctx.bezierCurveTo(-0.15, -1.6, -0.1, -3.6, 0.3, -5);
      ctx.bezierCurveTo(0.3, -6.3, 0.35, -7.4, 0.1, -8.6);
      ctx.bezierCurveTo(1.05, -8.05, 1.9, -7.75, 3.25, -7.72);
      ctx.bezierCurveTo(4.6, -7.75, 5.45, -8.05, 6.4, -8.6);
      ctx.bezierCurveTo(6.15, -7.4, 6.2, -6.3, 6.2, -5);
      ctx.bezierCurveTo(6.6, -3.6, 6.65, -1.6, 5.75, 0);
      ctx.closePath();
    };
    clipped(ctx, owl, () => {
      scales(ctx, -0.3, -8.8, 7.2, 8.9, '#9a6a44', r, 0.42);
      ctx.fillStyle = gradient(ctx, 0, 0, 6.5, 0, 'rgba(255,220,160,0.2)', 'rgba(60,30,60,0.05)', 'rgba(40,20,60,0.4)');
      ctx.fillRect(-0.3, -8.8, 7.2, 8.9);
    });
    // The light belly
    clipped(ctx, owl, () => clipped(ctx, () => ctx.ellipse(3.25, -1.75, 2.1, 2.5, 0, 0, TAU), () => scales(ctx, 1, -4.4, 4.6, 4.5, '#e8cfa0', r, 0.36)));
    shape(ctx, () => ctx.ellipse(3.25, -1.75, 2.1, 2.5, 0, Math.PI * 0.76, Math.PI * 2.24), null, 0.05);
    shape(ctx, owl, null, 0.085);
    // Folded wings
    for (const side of [-1, 1]) {
      at(ctx, 3.25 + side * 2.62, -4.1, () => {
        for (let i = 4; i >= 0; i--) {
          shape(ctx, () => {
            ctx.moveTo(-0.32 + i * 0.1, i * 0.36);
            ctx.bezierCurveTo(-0.62 + i * 0.1, 1.2 + i * 0.36, -0.2 + i * 0.1, 1.9 + i * 0.3, 0.3 + i * 0.06, 2.25 + i * 0.28);
            ctx.bezierCurveTo(0.55, 1.4 + i * 0.3, 0.5, 0.6 + i * 0.3, 0.42, i * 0.3);
            ctx.closePath();
          }, i % 2 ? '#7a4f33' : '#8a5c3c', 0.05);
        }
      }, 0, side, 1);
    }
    // The mask around the eyes
    for (const [x, y] of EYES) {
      disc(ctx, x, y, 1.32, '#f0dcb4', 0.07);
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * TAU;
        stroke(ctx, [x + Math.cos(a) * 1.02, y + Math.sin(a) * 1.02, x + Math.cos(a) * 1.25, y + Math.sin(a) * 1.25], 'rgba(122,79,51,0.6)', 0.04);
      }
    }
    poly(ctx, [3.25, -6.55, 2.72, -7.15, 3.25, -7.35, 3.78, -7.15], '#7a4f33', 0.05);
    // Claws around the threshold
    for (const x of [1.75, 4.75]) for (const d of [-0.26, 0, 0.26]) shape(ctx, () => ctx.ellipse(x + d, -0.13, 0.15, 0.19, 0, 0, TAU), '#e8a53a', 0.045);
  },
  lights(ctx) {
    for (const [x, y] of EYES) {
      const g = ctx.createRadialGradient(x, y, 0.1, x, y, 0.95);
      g.addColorStop(0, '#fff6c0');
      g.addColorStop(0.6, '#ffc02e');
      g.addColorStop(1, '#d9701e');
      disc(ctx, x, y, 0.93, '#6b4226', 0.07);
      disc(ctx, x, y, 0.84, g, 0.04);
    }
    doorway(ctx, 3.25, 0, 1.15, 2.05, { color: '#5a3a7a', frame: '#e8cf9a', steps: 1, glass: 'round' });
    for (const [x, y] of [[1.45, -2.6], [5.05, -2.6]]) pane(ctx, x - 0.3, y - 0.3, 0.6, 0.6, { top: 'circle', frame: '#6b4226', bars: [2, 2] });
    ribbon(ctx, 'HET UILENHUIS', 3.25, -3.55, 4, 0.52, '#4a3080', 0.37);
  },
  /** o.look: where you are, seen from here; the house keeps an eye on you */
  live(ctx, time, o = {}) {
    const blink = (time % 5.2) < 0.22 ? Math.sin(((time % 5.2) / 0.22) * Math.PI) : 0;
    const wink = (time % 17) > 16 ? 1 : 0;
    for (const [i, [x, y]] of EYES.entries()) {
      glow(ctx, x, y, 2.1, '#ffb52e', 0.34);
      const dx = clamp((o.look ?? 3.25) - x, -6, 6) / 6;
      disc(ctx, x + dx * 0.34, y + 0.16 - Math.abs(dx) * 0.06, 0.4, '#241636', 0);
      disc(ctx, x + dx * 0.34 - 0.13, y - 0.02, 0.12, '#fff', 0);
      const lid = i ? Math.max(blink, wink) : blink;
      clipped(ctx, () => ctx.arc(x, y, 0.88, 0, TAU), () => {
        const h = 0.36 + lid * 1.42;
        shape(ctx, () => ctx.rect(x - 1, y - 0.95, 2, h), '#a9794e', 0.06);
      });
    }
    // The beak is a small roof over the sign
    poly(ctx, [3.25, -3.95, 2.78, -4.85, 3.25, -5.12, 3.72, -4.85], gradient(ctx, 2.8, -5, 3.7, -4, '#ffd98a', '#e8953a'), 0.06);
    stroke(ctx, [3.25, -5.05, 3.25, -4.05], 'rgba(122,60,20,0.5)', 0.04);
    // Owls at home, and one that comes flying round
    at(ctx, 0.72, -8.18, () => drawOwl(ctx, 'steenuil', { time, blink: 2 }), 0, 0.62);
    at(ctx, 5.72, -8.16, () => drawOwl(ctx, 'ransuil', { time, blink: 4 }), 0, -0.62, 0.62);
    const a = time * 0.4;
    const fx = 3.25 + Math.cos(a) * 4.2;
    at(ctx, fx, -8.6 + Math.sin(a * 2) * 0.35, () => drawOwl(ctx, 'kerkuil', { time, fly: true }), 0, Math.sin(a) > 0 ? -0.62 : 0.62, 0.62);
    lantern(ctx, 2.22, -2.5, 0.34, time, 12);
    lantern(ctx, 4.28, -2.5, 0.34, time, 13);
  }
};

// ---------- Doctor Das, who thinks he is invisible ----------

const FLASK = { x: 3, y: -2.85, r: 2.45 };

const potions = {
  id: 'potions', w: 6, h: 8.4, door: 3, closed: true,
  name: 'De drankjes van dokter Das', icon: '🧪',
  sign: 'Gesloten: ik ben per ongeluk onzichtbaar. Wie vindt mij? — dokter Das',
  body(ctx, r) {
    // The iron stand
    for (const side of [-1, 1]) {
      tube(ctx, () => trace(ctx, [3 + side * 1.5, -1.5, 3 + side * 2.35, 0], false), '#5b5470', 0.16, 0.05);
    }
    box(ctx, 0.35, -0.22, 5.3, 0.24, 0.05, '#5b5470', 0.055);
    const { x, y, r: R } = FLASK;
    // The neck with the cork
    shape(ctx, () => trace(ctx, [x - 0.62, y - R + 0.35, x - 0.5, -7, x + 0.5, -7, x + 0.62, y - R + 0.35]), gradient(ctx, 2.4, 0, 3.6, 0, '#c8f0ee', '#5fb0b8', '#2f6f80'), 0.075);
    box(ctx, x - 0.66, -7.18, 1.32, 0.26, 0.1, '#a8e0e0', 0.06);
    disc(ctx, x, y, R, gradient(ctx, 1, -5, 5, -0.6, '#bff0ee', '#4f9fae', '#245a70'), 0.085);
    clipped(ctx, () => ctx.arc(x, y, R - 0.14, 0, TAU), () => {
      ctx.fillStyle = gradient(ctx, 0, -3.7, 0, -0.4, '#ff9fd8', '#d94fae', '#7a2a8f');
      ctx.fillRect(0, -3.7, 6, 4);
      for (let i = 0; i < 26; i++) disc(ctx, 0.8 + r() * 4.4, -3.5 + r() * 3, 0.04 + r() * 0.09, 'rgba(255,230,250,0.3)', 0);
    });
    ctx.beginPath();
    ctx.arc(x, y, R - 0.34, 3.5, 4.5);
    ctx.lineWidth = 0.2;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.stroke();
  },
  lights(ctx) {
    doorway(ctx, 3, -0.2, 1.05, 1.95, { color: '#3b2a5c', frame: '#c9a46a', steps: 0, glass: null });
    board(ctx, 'DOKTER DAS', 3, -2.72, 2.85, 0.5, { color: '#2a4f6a', size: 0.35 });
    letters(ctx, 'drankjes & druppels', 3, -3.17, 0.24, { fill: '#fff0fa', edge: '#5a1f6a', line: 0.24 });
    at(ctx, 3, -1.25, () => {
      stroke(ctx, [-0.3, -0.1, 0, -0.38, 0.3, -0.1], INK, 0.03);
      box(ctx, -0.44, -0.12, 0.88, 0.34, 0.04, '#fff3d6', 0.04);
      letters(ctx, 'gesloten', 0, 0.06, 0.2, { fill: '#8a2a2a' });
    }, 0.06);
  },
  live(ctx, time) {
    const { x, y, r: R } = FLASK;
    clipped(ctx, () => ctx.arc(x, y, R - 0.14, 0, TAU), () => {
      ctx.beginPath();
      ctx.moveTo(0.4, -3.3);
      for (let i = 0; i <= 24; i++) ctx.lineTo(0.4 + i * 0.22, -3.72 + Math.sin(time * 1.8 + i * 0.6) * 0.07);
      ctx.lineTo(5.7, -3.3);
      ctx.fillStyle = gradient(ctx, 0, -3.8, 0, -3.3, 'rgba(255,214,242,0.95)', 'rgba(255,190,232,0)');
      ctx.fill();
      for (let i = 0; i < 16; i++) {
        const k = (time * (0.12 + (i % 4) * 0.035) + i * 0.137) % 1;
        const bx = 1 + ((i * 1.93) % 4.1) + Math.sin(time * 2 + i) * 0.06;
        disc(ctx, bx, -0.6 - k * 3, 0.06 + (i % 3) * 0.05, 'rgba(255,240,252,0.5)', 0.02, 'rgba(255,255,255,0.8)');
      }
    });
    glow(ctx, x, y + 0.4, 3.4, '#ff6fd0', 0.26 + Math.sin(time * 1.3) * 0.05);
    // The cork jumps when it bubbles too hard
    const pop = Math.max(0, Math.sin(time * 0.9) - 0.86) * 6;
    at(ctx, x, -7.18 - pop * 0.6, () => shape(ctx, () => trace(ctx, [-0.5, 0.12, -0.6, -0.52, 0.6, -0.52, 0.5, 0.12]), gradient(ctx, -0.5, 0, 0.5, 0, '#e0b070', '#a8743a'), 0.06), pop * 0.12);
    if (pop > 0) for (let i = 0; i < 6; i++) disc(ctx, x + Math.cos(i * 1.05) * (0.5 + pop * 0.5), -7.3 - Math.sin(i * 0.6 + 0.3) * pop, 0.09, '#ff9fd8', 0.03);
  }
};

// ---------- The brooms ----------

/** A broom from the side: the handle to the right. kind: school, wild or swift (see goods.js) */
export function broom(ctx, x, y, s, turn = 0, kind = 'school', time = 0) {
  const looks = {
    school: { wood: '#b98650', tail: '#e8c060', band: '#c4405e' },
    wild: { wood: '#7a4a2a', tail: '#9fae4a', band: '#3f8f4a' },
    swift: { wood: '#2c2a4a', tail: '#6ad0e8', band: '#ffd23f' }
  };
  const { wood, tail, band } = looks[kind] || looks.school;
  at(ctx, x, y, () => {
    if (kind === 'swift') glow(ctx, -0.8, 0, 1.3, '#6ad0e8', 0.55);
    tube(ctx, () => {
      ctx.moveTo(-0.45, 0);
      ctx.quadraticCurveTo(0.3, kind === 'wild' ? 0.13 : 0.04, 1.15, kind === 'swift' ? -0.16 : -0.04);
    }, wood, 0.085, 0.035);
    for (let i = 0; i < 17; i++) {
      const k = (i / 16) * 2 - 1;
      const wave = Math.sin(time * 7 + i) * 0.025;
      ctx.beginPath();
      ctx.moveTo(-0.42, k * 0.07);
      ctx.quadraticCurveTo(-0.85, k * 0.36, -1.28 + Math.abs(k) * 0.2, k * (kind === 'swift' ? 0.16 : 0.27) + wave);
      ctx.lineWidth = 0.085;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = i % 3 ? tail : light(tail, 0.35);
      ctx.stroke();
    }
    for (const d of [-0.52, -0.42]) stroke(ctx, [d, -0.13, d, 0.13], band, 0.065);
    if (kind === 'swift') {
      // Small wings, like the bird it is named after
      for (const side of [-1, 1]) shape(ctx, () => {
        ctx.moveTo(-0.2, 0);
        ctx.quadraticCurveTo(-0.3, side * 0.24, -0.72, side * 0.4);
        ctx.quadraticCurveTo(-0.45, side * 0.12, -0.42, 0);
      }, '#ffd23f', 0.035);
    }
  }, turn, s);
}

const brooms = {
  id: 'brooms', w: 8, h: 8.7, door: 5.65,
  name: 'Veeg & Vlieg', icon: '🧹',
  body(ctx, r) {
    const wall = () => trace(ctx, [0.75, 0, 0.6, -3.7, 7.4, -3.85, 7.25, 0]);
    clipped(ctx, wall, () => {
      ctx.fillStyle = gradient(ctx, 0, -4, 0, 0, '#bfe0f2', '#8fc0dd', '#6b9cc0');
      ctx.fillRect(0, -4.2, 8, 4.2);
      for (const pts of [[0.6, -2.95, 7.4, -2.95], [0.7, 0, 0.62, -3.8], [7.28, 0, 7.36, -3.8], [4.15, 0, 4.15, -3.9], [0.7, -2.95, 1.6, -3.8], [7.3, -2.95, 6.4, -3.8]]) {
        stroke(ctx, pts, INK, 0.31);
        stroke(ctx, pts, '#8a4a30', 0.21);
      }
      blocks(ctx, 0.6, -0.42, 6.8, 0.42, '#9a948c', r, 0.32);
    });
    shape(ctx, wall, null, 0.07);
    // The roof is one enormous broom
    tube(ctx, () => trace(ctx, [4, -6.8, 5.05, -8.1], false), '#a86a3a', 0.34, 0.06);
    disc(ctx, 5.08, -8.12, 0.24, '#c4405e', 0.06);
    const roof = () => {
      ctx.moveTo(3.35, -7.02);
      ctx.bezierCurveTo(1.9, -6.2, 0.5, -4.9, -0.35, -3.05);
      ctx.quadraticCurveTo(4, -3.75, 8.35, -3.05);
      ctx.bezierCurveTo(7.5, -4.9, 6.1, -6.2, 4.65, -7.02);
      ctx.closePath();
    };
    shape(ctx, roof, '#c99a3a', 0.085);
    clipped(ctx, roof, () => {
      for (let i = 0; i < 190; i++) {
        const k = r() * 2 - 1;
        const x0 = 4 + k * 0.55;
        const x1 = 4 + k * 4.5;
        const y1 = -3 - (1 - Math.abs(k)) * 0.45 - r() * 0.2;
        ctx.beginPath();
        ctx.moveTo(x0, -7);
        ctx.bezierCurveTo(4 + k * 1.6, -6, 4 + k * 3.4, -5, x1, y1);
        ctx.lineWidth = 0.035 + r() * 0.05;
        ctx.strokeStyle = ['#f2d078', '#e0b04e', '#a8772a', '#7a5320', '#ffe6a0'][Math.floor(r() * 5)];
        ctx.stroke();
      }
    });
    // Loose straws along the edge
    for (let i = 0; i < 70; i++) {
      const k = (i / 69) * 2 - 1;
      const x = 4 + k * 4.32;
      const y = -3.06 - (1 - k * k) * 0.36;
      stroke(ctx, [x, y - 0.1, x + k * 0.08 + (r() - 0.5) * 0.08, y + 0.13 + r() * 0.16], r() < 0.5 ? '#e0b04e' : '#a8772a', 0.05);
    }
    // Rope that holds it together
    for (const [y, w] of [[-6.62, 0.95], [-6.36, 1.28]]) {
      for (const [lw, c] of [[0.24, INK], [0.15, '#c4405e']]) {
        ctx.beginPath();
        ctx.moveTo(4 - w, y + 0.18);
        ctx.quadraticCurveTo(4, y - 0.1, 4 + w, y + 0.18);
        ctx.lineWidth = lw;
        ctx.strokeStyle = c;
        ctx.stroke();
      }
    }
  },
  lights(ctx) {
    pane(ctx, 1.12, -2.42, 2.65, 1.75, {
      frame: '#6b3a26', bars: [1, 1],
      things: (c) => {
        broom(c, 2.45, -1.95, 0.86, -0.08, 'swift');
        broom(c, 2.4, -1.45, 0.8, 0.05, 'wild');
        broom(c, 2.45, -1, 0.8, -0.04, 'school');
      }
    });
    doorway(ctx, 5.65, 0, 1.25, 2.1, { color: '#a8433f', frame: '#e8d9b0', steps: 1, glass: 'circle' });
    pane(ctx, 3.42, -5.35, 1.16, 1.02, { top: 'round', frame: '#6b3a26', bars: [2, 2], sill: false });
    board(ctx, 'VEEG & VLIEG', 3.05, -2.78, 3.6, 0.5, { color: '#234a7a', size: 0.37 });
  },
  live(ctx, time) {
    // Brooms tied to a rail, that want to go out
    for (const x of [-0.2, 1.75]) stroke(ctx, [x, 0.25, x, -0.62], INK, 0.16);
    for (const x of [-0.2, 1.75]) stroke(ctx, [x, 0.25, x, -0.62], '#8a5a34', 0.09);
    tube(ctx, () => trace(ctx, [-0.4, -0.56, 1.95, -0.56], false), '#8a5a34', 0.1, 0.035);
    for (let i = 0; i < 2; i++) {
      const pull = Math.sin(time * 2.1 + i * 2);
      const bx = 0.35 + i * 0.95;
      const by = -1.22 - pull * 0.12 - i * 0.2;
      stroke(ctx, [bx, -0.56, bx + 0.12, by + 0.05], '#e8d9b0', 0.03);
      broom(ctx, bx, by, 0.62, -0.18 + Math.sin(time * 3 + i) * 0.09, i ? 'wild' : 'school', time * 2);
    }
    // The windsock
    stroke(ctx, [7.15, -5.2, 7.15, -6.9], INK, 0.12);
    stroke(ctx, [7.15, -5.2, 7.15, -6.9], '#d9d2c2', 0.06);
    for (let i = 4; i >= 0; i--) {
      const a = i * 0.3;
      const droop = 0.08 * i * i * (0.5 + Math.sin(time * 1.1) * 0.4);
      const wave = Math.sin(time * 5 + i) * 0.04 * i;
      const h = 0.25 - i * 0.03;
      poly(ctx, [7.18 + a, -6.86 + droop * 0.5 + wave - h + 0.2, 7.5 + a, -6.84 + droop * 0.6 + wave - h + 0.23, 7.5 + a, -6.84 + droop * 0.6 + wave + h + 0.17, 7.18 + a, -6.86 + droop * 0.5 + wave + h + 0.2], i % 2 ? '#fff3e2' : '#f07a3a', 0.04);
    }
    lantern(ctx, 4.62, -2.5, 0.36, time, 14);
    lantern(ctx, 6.72, -2.5, 0.36, time, 15);
  }
};

// ---------- The office of bangs ----------

/** A tower like a rocket */
function rocketTower(ctx, x, w, h, a, b) {
  for (const side of [-1, 1]) poly(ctx, [x + (side * w) / 2, -1.35, x + side * (w / 2 + 0.42), 0, x + (side * w) / 2, 0], b, 0.065);
  box(ctx, x - w / 2, -h, w, h, 0.05, gradient(ctx, x - w / 2, 0, x + w / 2, 0, light(a, 0.3), a, dark(a, 0.3)), 0.07);
  clipped(ctx, () => ctx.rect(x - w / 2, -h, w, h), () => {
    for (let y = 0; y < h + w; y += 0.72) poly(ctx, [x - w / 2, -y, x + w / 2, -y - 0.5, x + w / 2, -y - 0.82, x - w / 2, -y - 0.32], alpha(b, 0.85), 0);
  });
  shape(ctx, () => ctx.rect(x - w / 2, -h, w, h), null, 0.07);
  shape(ctx, () => {
    ctx.moveTo(x - w / 2 - 0.12, -h);
    ctx.quadraticCurveTo(x - w * 0.36, -h - w * 1.1, x, -h - w * 1.55);
    ctx.quadraticCurveTo(x + w * 0.36, -h - w * 1.1, x + w / 2 + 0.12, -h);
    ctx.closePath();
  }, gradient(ctx, x - w / 2, 0, x + w / 2, 0, light(b, 0.35), b, dark(b, 0.3)), 0.07);
}

const fireworks = {
  id: 'fireworks', w: 7, h: 8.7, door: 3.5,
  name: 'Het Knalkantoor', icon: '🎆',
  body(ctx, r) {
    chimney(ctx, 2.35, -5.1, 0.5, 1.35, '#3f4f8f', r, -0.16);
    chimney(ctx, 4.4, -5.15, 0.5, 1.6, '#8f3f4f', r, 0.13);
    const wall = () => trace(ctx, [1.05, 0, 0.95, -4.5, 3.5, -6.1, 6.05, -4.5, 5.95, 0]);
    clipped(ctx, wall, () => {
      ctx.fillStyle = gradient(ctx, 0, -6, 0, 0, '#35458f', '#27306b', '#1f2350');
      ctx.fillRect(0, -6.3, 7, 6.3);
      // Painted stars, and patches of other colours
      for (const [x, y, w, h, c] of [[1.1, -3.3, 1, 0.9, '#a8333f'], [4.9, -4.3, 1, 0.8, '#3f8f7a'], [4.6, -0.9, 1.3, 0.8, '#a8333f'], [1.2, -0.7, 0.9, 0.6, '#7a4fa0']]) {
        at(ctx, x, y, () => {
          planks(ctx, 0, 0, w, h, c, r, 0.22, false);
          shape(ctx, () => ctx.rect(0, 0, w, h), null, 0.05);
          for (const [a, b] of [[0.08, 0.08], [w - 0.08, 0.08], [0.08, h - 0.08], [w - 0.08, h - 0.08]]) disc(ctx, a, b, 0.035, '#d9d2c2', 0);
        }, (r() - 0.5) * 0.14);
      }
      for (let i = 0; i < 26; i++) shape(ctx, () => star(ctx, 1 + r() * 5, -5.8 + r() * 5.6, 0.07 + r() * 0.07), 'rgba(255,214,90,0.75)', 0);
    });
    shape(ctx, wall, null, 0.08);
    const roof = [0.62, -4.32, 3.5, -6.45, 6.38, -4.32];
    stroke(ctx, roof, INK, 0.46);
    stroke(ctx, roof, '#d8483f', 0.33);
    ctx.setLineDash([0.28, 0.42]);
    stroke(ctx, roof, '#ffe9b0', 0.33);
    ctx.setLineDash([]);
    rocketTower(ctx, 0.72, 1.05, 5.1, '#e0483f', '#f4ecd8');
    rocketTower(ctx, 6.28, 1.05, 6.1, '#f0a92c', '#2f4f9c');
    // Handle with care
    for (const [x, s, c] of [[1.75, 1, '#a8333f'], [5.3, 0.9, '#2f7a72']]) {
      at(ctx, x, 0, () => {
        box(ctx, -0.33, -0.72, 0.66, 0.72, 0.12, gradient(ctx, -0.3, 0, 0.3, 0, light(c, 0.2), dark(c, 0.25)), 0.05);
        for (const y of [-0.17, -0.58]) stroke(ctx, [-0.33, y, 0.33, y], GOLD, 0.055);
        letters(ctx, 'niet', 0, -0.46, 0.17, { fill: '#fff' });
        letters(ctx, 'schudden', 0, -0.3, 0.13, { fill: '#fff' });
        for (const d of [-0.12, 0.06]) stroke(ctx, [d, -0.72, d * 1.8, -1.1], '#e8d9b0', 0.06);
      }, 0, s);
    }
  },
  lights(ctx) {
    // A window like a star that bursts
    const g = ctx.createRadialGradient(3.5, -4.2, 0.1, 3.5, -4.2, 1.15);
    g.addColorStop(0, '#fffbe0');
    g.addColorStop(0.5, '#ffd23f');
    g.addColorStop(1, '#f0642e');
    shape(ctx, () => star(ctx, 3.5, -4.2, 1.28, 8, 0.6), '#f4ecd8', 0.06);
    shape(ctx, () => star(ctx, 3.5, -4.2, 1.02, 8, 0.6), g, 0.05);
    for (let i = 0; i < 8; i++) stroke(ctx, [3.5, -4.2, 3.5 + Math.cos(i * 0.785 + 0.39) * 0.62, -4.2 + Math.sin(i * 0.785 + 0.39) * 0.62], '#a8482a', 0.045);
    doorway(ctx, 3.5, 0, 1.2, 2.05, { color: '#d8483f', frame: '#ffd98a', steps: 1, glass: 'circle' });
    for (const [x, y] of [[0.72, -3.2], [0.72, -4.4], [6.28, -3.4], [6.28, -4.8]]) pane(ctx, x - 0.24, y - 0.24, 0.48, 0.48, { top: 'circle', frame: '#5b5470', bars: [2, 2] });
    board(ctx, 'HET KNALKANTOOR', 3.5, -2.72, 4.2, 0.55, { color: '#a8333f', size: 0.38 });
  },
  live(ctx, time) {
    // Sparks out of the chimneys, and now and then a small rocket
    for (const [cx, cy, c, seed] of [[2.42, -6.55, '#ffd23f', 0], [4.86, -6.85, '#ff7ac0', 1.3]]) {
      for (let i = 0; i < 12; i++) {
        const k = (time * 0.7 + i / 12 + seed) % 1;
        const a = -Math.PI / 2 + Math.sin(i * 5.3 + seed) * 0.8;
        const d = k * 1.15;
        twinkle(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d + k * k * 0.8, 0.13 * (1 - k), i % 3 ? c : '#ffffff', 1 - k * 0.5);
      }
      glow(ctx, cx, cy, 0.9, c, 0.45 + Math.sin(time * 15 + seed) * 0.1);
    }
    const k = (time * 0.16) % 1;
    if (k < 0.32) {
      const up = k / 0.32;
      const y = -6.4 - up * 2.2;
      stroke(ctx, [4.8, y, 4.8, y + 0.35], '#ffe9b0', 0.06);
      glow(ctx, 4.8, y + 0.3, 0.6, '#ffb347', 0.7);
    } else if (k < 0.62) {
      const open = (k - 0.32) / 0.3;
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU;
        const d = Math.sqrt(open) * 1.25;
        twinkle(ctx, 4.8 + Math.cos(a) * d, -8.6 + Math.sin(a) * d + open * open * 0.35, 0.2 * (1 - open), ['#ffd23f', '#ff7ac0', '#7ad8ff'][Math.floor(time * 0.16) % 3]);
      }
      glow(ctx, 4.8, -8.6, 1.9, '#ffd98a', (1 - open) * 0.6);
    }
    lantern(ctx, 2.5, -2.4, 0.36, time, 16, '#ff9a5a');
    lantern(ctx, 4.5, -2.4, 0.36, time, 17, '#ff9a5a');
  }
};

// ---------- The jetty, where the flying barge to the school leaves ----------

const jetty = {
  id: 'jetty', w: 13.5, h: 7.6, door: 4.6, reach: 1.7,
  name: 'De steiger', icon: '⛵', label: 'STEIGER',
  body(ctx, r) {
    // The street ends at the water; the quay
    clipped(ctx, () => ctx.rect(0, -0.7, 3.1, 0.75), () => blocks(ctx, 0, -0.7, 3.1, 0.8, '#8d8794', r, 0.42));
    shape(ctx, () => ctx.rect(0, -0.7, 3.1, 0.75), null, 0.06);
    box(ctx, -0.1, -0.86, 3.35, 0.2, 0.05, '#b7b0ba', 0.055);
    // A post with signs to everywhere
    tube(ctx, () => trace(ctx, [1.75, -0.8, 1.75, -4.5], false), '#8a5a34', 0.2, 0.05);
    disc(ctx, 1.75, -4.62, 0.17, GOLD, 0.05);
  },
  lights(ctx) {
    const arrow = (s, y, side, color, turn, w = 2.5) => at(ctx, 1.75, y, () => {
      const a = side * 0.15;
      const b = side * w;
      poly(ctx, [-a, -0.22, b - side * 0.25, -0.22, b, 0, b - side * 0.25, 0.22, -a, 0.22], gradient(ctx, 0, -0.22, 0, 0.22, light(color, 0.2), dark(color, 0.18)), 0.055);
      letters(ctx, s, (b - side * 0.1) / 2, 0.02, 0.21, { fill: '#fff3c4', edge: INK, line: 0.16 });
    }, turn);
    arrow('Toverschool Goudvonk', -4.1, 1, '#5a2f80', -0.04, 2.75);
    arrow('De maan (ver)', -3.55, 1, '#2c4f9c', 0.05, 1.9);
    arrow('Gouda', -3.05, -1, '#a8433f', 0.03, 1.35);
  },
  live() {}
};

/** From left to right. x is worked out from the widths, with a little air between them */
const ORDER = [[gate, 0], [bakery, 0.55], [books, 0.5], [candles, 0.45], [wands, 0.5], [robes, 0.6], [bank, 0.7], [cauldrons, 0.7], [owls, 0.5], [potions, 0.5], [brooms, 0.95], [fireworks, 0.6], [jetty, 0.55]];

let end = 0;
export const HOUSES = ORDER.map(([house, space], i) => {
  const x = end + space;
  end = x + house.w;
  return Object.assign(house, { x, seed: i * 37 + 5 });
});

/** Where the street stops: at the edge of the quay */
export const STREET = { from: 0.7, to: jetty.x + 12.2, quay: jetty.x + 3.1 };
export const houseOf = (id) => HOUSES.find((h) => h.id === id);

const MARGIN = 1.3; // units around a house for what sticks out

/** Paints a house on a canvas of its own; px: pixels per unit */
export function paintHouse(house, px) {
  const canvas = document.createElement('canvas');
  const width = house.w + MARGIN * 2;
  const height = house.h + 0.6;
  canvas.width = Math.ceil(width * px);
  canvas.height = Math.ceil(height * px);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(px, 0, 0, px, MARGIN * px, house.h * px);
  const r = rng(house.seed);
  house.body(ctx, r);
  // The colours of the evening: blue from above, warm from the lights in the street
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = gradient(ctx, 0, -house.h, 0, 0, 'rgba(44,30,120,0.5)', [0.55, 'rgba(58,34,120,0.3)'], [0.85, 'rgba(140,70,90,0.1)'], 'rgba(255,170,80,0.12)');
  ctx.fillRect(-MARGIN, -house.h, width, height);
  ctx.globalCompositeOperation = 'source-over';
  house.lights(ctx, r);
  return { canvas, x: house.x - MARGIN, y: -house.h, w: canvas.width / px, h: canvas.height / px };
}

