/**
 * The shops of the Kaarslichtsteeg from the inside: the wall behind the counter, the shelves and the counter itself.
 * They are painted once for the size of the screen (shop.js); live() is what moves, every frame.
 *
 * R: { W, H (the size of the room, units), desk (y of the top of the counter), shelves: [{ x, y, w }], keeper (x of who works there),
 * tall (the screen is higher than wide) }
 */

import {
  INK, alpha, at, blocks, box, bricks, clipped, dark, disc, drips, flame, glow, gradient, ivy, leaf, letters, light, oval, planks, poly, puff, rng,
  rounded, shape, star, stroke, trace, tube, twinkle
} from './brush.js';
import { GOLD, opening, pane } from './parts.js';
import { waffle } from './houses.js';
import { drawOwl } from './folk.js';
import { coin, pot, wand } from './wares.js';

const TAU = Math.PI * 2;
const BOOKS = ['#a8433f', '#2f7a6a', '#4a3fa8', '#c98a2b', '#7a3f8a', '#3f6fc0', '#5a8a3a', '#8a5a3a', '#c4507a'];

/** A row of books on a shelf from x to x + w, standing on y */
function books(ctx, x, y, w, h, r) {
  for (let d = 0; d < w - 0.1; ) {
    const bw = 0.13 + r() * 0.15;
    const bh = h * (0.62 + r() * 0.34);
    const c = BOOKS[Math.floor(r() * BOOKS.length)];
    if (r() < 0.07) {
      d += 0.24;
      continue;
    }
    at(ctx, x + d, y, () => {
      ctx.fillStyle = gradient(ctx, 0, 0, bw, 0, light(c, 0.2), c, dark(c, 0.3));
      ctx.fillRect(0, -bh, bw, bh);
      ctx.fillStyle = 'rgba(255,224,140,0.75)';
      ctx.fillRect(0.012, -bh * 0.84, bw - 0.024, 0.035);
      ctx.fillRect(0.012, -bh * 0.2, bw - 0.024, 0.025);
      ctx.strokeStyle = 'rgba(28,18,54,0.8)';
      ctx.lineWidth = 0.02;
      ctx.strokeRect(0, -bh, bw, bh);
    }, r() < 0.06 ? 0.16 : 0);
    d += bw + 0.012;
  }
}

/** A picture in a golden frame; draw(ctx) around (0, 0), about one unit wide */
function framed(ctx, x, y, w, h, back, draw) {
  box(ctx, x - w / 2 + 0.05, y - h / 2 + 0.08, w, h, 0.05, 'rgba(20,10,36,0.35)', 0);
  box(ctx, x - w / 2, y - h / 2, w, h, 0.05, gradient(ctx, x - w / 2, y - h / 2, x + w / 2, y + h / 2, '#ffe9a0', '#c98a2b', '#8a5418'), 0.045);
  box(ctx, x - w / 2 + 0.1, y - h / 2 + 0.1, w - 0.2, h - 0.2, 0.02, back, 0.03);
  clipped(ctx, () => ctx.rect(x - w / 2 + 0.1, y - h / 2 + 0.1, w - 0.2, h - 0.2), () => at(ctx, x, y, () => draw(ctx)));
}

const shade = (ctx, R, top, low) => {
  ctx.fillStyle = gradient(ctx, 0, 0, 0, R.desk, top, low);
  ctx.fillRect(0, 0, R.W, R.H);
};

/** Boards for the goods, on golden brackets */
function boards(ctx, R, color) {
  for (const s of R.shelves) {
    ctx.fillStyle = 'rgba(20,10,36,0.3)';
    ctx.fillRect(s.x + 0.08, s.y + 0.2, s.w - 0.16, 0.16);
    for (const d of [0.4, s.w - 0.4]) {
      ctx.beginPath();
      ctx.moveTo(s.x + d, s.y + 0.62);
      ctx.quadraticCurveTo(s.x + d, s.y + 0.2, s.x + d + (d < 1 ? 0.35 : -0.35), s.y + 0.2);
      ctx.lineWidth = 0.09;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 0.045;
      ctx.strokeStyle = GOLD;
      ctx.stroke();
    }
    box(ctx, s.x, s.y, s.w, 0.22, 0.04, gradient(ctx, 0, s.y, 0, s.y + 0.22, light(color, 0.3), color, dark(color, 0.25)), 0.05);
  }
}

/** The counter across the whole room, with panels in front; look: { top, front, panel } */
function counter(ctx, R, { top, front, panel }, emblem) {
  const y = R.desk;
  const low = R.tall ? y + 1.35 : R.H;
  ctx.fillStyle = gradient(ctx, 0, y, 0, low, front, dark(front, 0.35));
  ctx.fillRect(0, y, R.W, low - y);
  const n = Math.round(R.W / 2.6);
  const pw = R.W / n;
  for (let i = 0; i < n; i++) {
    const h = low - y - 0.9;
    if (h < 0.35) break;
    box(ctx, i * pw + 0.22, y + 0.52, pw - 0.44, h, 0.1, gradient(ctx, 0, y + 0.5, 0, low, light(panel, 0.12), dark(panel, 0.24)), 0.05);
    shape(ctx, () => rounded(ctx, i * pw + 0.36, y + 0.66, pw - 0.72, Math.max(0.1, h - 0.28), 0.06), null, 0.025, alpha(light(panel, 0.5), 0.5));
    if (emblem && h > 1) at(ctx, (i + 0.5) * pw, y + 0.52 + h / 2, () => emblem(ctx, i), 0, Math.min(1, h * 0.5));
  }
  ctx.fillStyle = 'rgba(20,10,36,0.35)';
  ctx.fillRect(0, y + 0.3, R.W, 0.16);
  box(ctx, -0.2, y, R.W + 0.4, 0.34, 0.06, gradient(ctx, 0, y, 0, y + 0.34, light(top, 0.35), top, dark(top, 0.2)), 0.06);
  if (R.tall) {
    // The wall under the counter goes on behind the goods
    ctx.fillStyle = gradient(ctx, 0, low, 0, low + 0.7, 'rgba(20,10,36,0.55)', 'rgba(20,10,36,0)');
    ctx.fillRect(0, low, R.W, 0.7);
  }
}

/** A lamp from the ceiling with a shade; it is lit in live() */
const lampAt = (ctx, x, y, color) => {
  stroke(ctx, [x, -0.2, x, y - 0.3], INK, 0.045);
  shape(ctx, () => {
    ctx.moveTo(x - 0.13, y - 0.32);
    ctx.lineTo(x + 0.13, y - 0.32);
    ctx.quadraticCurveTo(x + 0.22, y - 0.05, x + 0.46, y);
    ctx.lineTo(x - 0.46, y);
    ctx.quadraticCurveTo(x - 0.22, y - 0.05, x - 0.13, y - 0.32);
  }, gradient(ctx, x - 0.4, 0, x + 0.4, 0, light(color, 0.3), color, dark(color, 0.3)), 0.05);
  disc(ctx, x, y + 0.04, 0.13, '#fff3b8', 0.03);
};
const shine = (ctx, x, y, time, color = '#ffc45c') => glow(ctx, x, y + 0.05, 3.1, color, 0.42 + Math.sin(time * 3 + x) * 0.03);

export const ROOMS = {
  bakery: {
    counter: { top: '#fbeedd', front: '#c4506a', panel: '#e88aa0' },
    lamp: '#e2557f',
    paint(ctx, R, r) {
      for (let x = 0, i = 0; x < R.W; x += 0.55, i++) {
        ctx.fillStyle = i % 2 ? '#f9d3cf' : '#fdeadd';
        ctx.fillRect(x, 0, 0.56, R.H);
      }
      shade(ctx, R, 'rgba(120,50,90,0.42)', 'rgba(255,170,90,0.12)');
      // The oven, behind the baker
      const x = R.keeper;
      const oven = () => opening(ctx, x - 2.1, R.desk - 5.1, 4.2, 5.6, 'round');
      clipped(ctx, oven, () => bricks(ctx, x - 2.2, R.desk - 5.3, 4.4, 5.8, '#b5644a', r, { h: 0.24, w: 0.6 }));
      shape(ctx, oven, null, 0.08);
      const mouth = () => opening(ctx, x - 1.45, R.desk - 4.1, 2.9, 4.2, 'round');
      shape(ctx, mouth, gradient(ctx, 0, R.desk - 4, 0, R.desk, '#3a1a24', '#a8431e', '#ff9a3a'), 0.08);
      // Shelves with waffles beside it
      for (const y of [R.desk - 1.05, R.desk - 2.45]) {
        const from = x + 2.35;
        const to = R.tall ? R.W - 0.3 : Math.min(R.shelves[0]?.x - 0.2 || R.W, from + 1.8);
        if (to - from < 0.8) continue;
        box(ctx, from, y, to - from, 0.13, 0.03, '#a8643f', 0.045);
        for (let d = from + 0.35; d < to - 0.25; d += 0.62) {
          if (r() < 0.55) for (let i = 0; i < 4; i++) oval(ctx, d, y - 0.08 - i * 0.12, 0.26, 0.075, i % 2 ? '#e0a050' : '#c98440', 0.03);
          else waffle(ctx, d, y - 0.29, 0.27, r());
        }
      }
      // Icing along the ceiling
      drips(ctx, [0, 0.12, R.W, 0.12], '#fff0f2', r, { deep: 0.55, thick: 0.3, line: 0.05 });
      boards(ctx, R, '#b5644a');
    },
    emblem: (ctx) => waffle(ctx, 0, 0, 0.62, 0.3),
    live(ctx, R, time) {
      for (let i = 0; i < 5; i++) flame(ctx, R.keeper - 1 + i * 0.5, R.desk - 0.05, 1 + Math.sin(time * 5 + i * 2) * 0.15, time, i, '#ff8a2e');
      glow(ctx, R.keeper, R.desk - 1.4, 3.6, '#ff9a4a', 0.5 + Math.sin(time * 7) * 0.05);
    }
  },

  books: {
    counter: { top: '#a86f3e', front: '#5a2f24', panel: '#7a4530' },
    lamp: '#2f7a6a',
    paint(ctx, R, r) {
      ctx.fillStyle = '#3f2320';
      ctx.fillRect(0, 0, R.W, R.H);
      const step = 1.32;
      for (let y = 1.15; y < R.H + 1; y += step) {
        ctx.fillStyle = gradient(ctx, 0, y - step, 0, y, '#2a1618', '#4f2c24');
        ctx.fillRect(0, y - step + 0.1, R.W, step - 0.1);
        books(ctx, 0.05, y, R.W, 1.1, r);
        box(ctx, -0.1, y, R.W + 0.2, 0.13, 0.02, '#8a5636', 0.04);
      }
      for (let x = 2.4; x < R.W; x += 3.4) box(ctx, x, -0.2, 0.17, R.H + 1, 0.02, '#7a4a30', 0.045);
      shade(ctx, R, 'rgba(24,12,40,0.55)', 'rgba(60,24,30,0.22)');
      if (!R.tall) {
        // A quiet piece of wall, so you can see the goods
        const s = R.shelves[0];
        box(ctx, s.x - 0.15, 1.75, s.w + 0.3, R.desk - 1.75, 0.12, 'rgba(50,24,34,0.72)', 0.05);
      } else {
        ctx.fillStyle = 'rgba(50,24,34,0.6)';
        ctx.fillRect(0, R.desk, R.W, R.H - R.desk);
      }
      // A ladder on a rail
      const lx = R.keeper + (R.tall ? 4.6 : 2.6);
      for (const d of [0, 0.62]) stroke(ctx, [lx + d, R.desk, lx + d + 0.35, 0.2], INK, 0.16);
      for (const d of [0, 0.62]) stroke(ctx, [lx + d, R.desk, lx + d + 0.35, 0.2], '#c98a4c', 0.09);
      for (let i = 1; i < 12; i++) stroke(ctx, [lx + i * 0.03, R.desk - i * 0.58, lx + 0.62 + i * 0.03, R.desk - i * 0.58], '#c98a4c', 0.08);
      boards(ctx, R, '#8a5636');
    },
    emblem: (ctx) => {
      poly(ctx, [-0.6, -0.3, 0, -0.18, 0.6, -0.3, 0.6, 0.35, 0, 0.47, -0.6, 0.35], '#f4e6c2', 0.05);
      stroke(ctx, [0, -0.18, 0, 0.47], INK, 0.045);
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) stroke(ctx, [s * 0.12, -0.02 + i * 0.13, s * 0.48, -0.1 + i * 0.13], 'rgba(120,80,40,0.6)', 0.03);
    },
    live(ctx, R, time) {
      // Books that fly back to their place
      for (let i = 0; i < 3; i++) {
        const k = (time * 0.05 + i / 3) % 1;
        const x = -1 + k * (R.W + 2);
        const y = 1 + i * 0.75 + Math.sin(time * 1.2 + i * 2) * 0.3;
        const flap = Math.sin(time * 9 + i) * 0.35;
        at(ctx, x, y, () => {
          const c = BOOKS[i * 2 + 1];
          for (const s of [-1, 1]) at(ctx, 0, 0, () => {
            poly(ctx, [0, -0.05, 0.42, -0.14, 0.42, 0.24, 0, 0.32], c, 0.035);
            poly(ctx, [0.02, -0.08, 0.38, -0.17, 0.38, 0.18, 0.02, 0.27], '#f8eccc', 0.02);
          }, s * (flap - 0.25), s, 1);
        }, 0.1);
      }
    }
  },

  wands: {
    counter: { top: '#c98a4c', front: '#6b4226', panel: '#8a5a34' },
    lamp: '#5a8a3a',
    paint(ctx, R, r) {
      // Inside a hollow tree
      ctx.fillStyle = gradient(ctx, 0, 0, R.W, 0, '#4f2e1e', '#8a5636', '#a8703f', '#8a5636', '#4a2a1c');
      ctx.fillRect(0, 0, R.W, R.H);
      for (let i = 0; i < R.W * 7; i++) {
        const x = r() * R.W;
        const y = r() * R.H;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + (r() - 0.5) * 0.5, y + 0.8, x + (r() - 0.5) * 0.5, y + 1.6, x + (r() - 0.5) * 0.3, y + 2 + r() * 2);
        ctx.lineWidth = 0.03 + r() * 0.05;
        ctx.strokeStyle = r() < 0.55 ? 'rgba(50,24,18,0.42)' : 'rgba(255,214,150,0.16)';
        ctx.stroke();
      }
      for (const [x, y, s] of [[R.W * 0.44, 1.7, 0.5], [R.W * 0.93, 3.4, 0.6], [0.7, 5.2, 0.42]]) {
        for (let i = 4; i > 0; i--) oval(ctx, x, y, s * i * 0.3, s * i * 0.4, i % 2 ? '#7a4a2e' : '#5a321f', 0.03, 0.2);
      }
      shade(ctx, R, 'rgba(24,16,50,0.42)', 'rgba(255,190,100,0.1)');
      // Mushrooms that give light
      for (const [x, y] of [[0.5, R.desk - 1.5], [0.95, R.desk - 2.1], [R.W - 0.6, R.desk - 1.2], [R.W - 0.95, R.desk - 2]]) {
        shape(ctx, () => ctx.ellipse(x, y, 0.3, 0.2, 0, Math.PI, TAU), '#7ad8c8', 0.045);
        poly(ctx, [x - 0.07, y, x + 0.07, y, x + 0.05, y + 0.24, x - 0.05, y + 0.24], '#e8fff6', 0.035);
        glow(ctx, x, y, 0.9, '#7affe0', 0.45);
      }
      ivy(ctx, [0, 0.4, R.W * 0.2, 0.15, R.W * 0.5, 0.35, R.W * 0.8, 0.1, R.W, 0.4], r, { size: 0.2, every: 0.1 });
    },
    emblem: (ctx) => at(ctx, -0.5, 0.36, () => wand(ctx, 'wilg', 'ster', { spark: 0 }), -0.65, 1.2),
    live(ctx, R, time) {
      for (let i = 0; i < 9; i++) twinkle(ctx, ((i * 1.93 + time * 0.1) % R.W), 0.8 + ((i * 2.7) % 5) + Math.sin(time + i) * 0.2, 0.09 + Math.sin(time * 3 + i * 2) * 0.05, '#ffe9a0', 0.8);
    }
  },

  robes: {
    counter: { top: '#d9c8f0', front: '#5a2f80', panel: '#7a4aa8' },
    lamp: '#c4407a',
    paint(ctx, R, r) {
      ctx.fillStyle = gradient(ctx, 0, 0, 0, R.desk, '#4a2a72', '#7a4a9c');
      ctx.fillRect(0, 0, R.W, R.H);
      // Wallpaper with cobwebs
      for (let y = 0.7; y < R.H; y += 1.5) for (let x = (Math.round(y / 1.5) % 2) * 0.9 + 0.5; x < R.W; x += 1.8) {
        for (let i = 0; i < 6; i++) stroke(ctx, [x, y, x + Math.cos(i * 1.047) * 0.4, y + Math.sin(i * 1.047) * 0.4], 'rgba(230,200,255,0.17)', 0.025);
        for (const d of [0.18, 0.32]) shape(ctx, () => trace(ctx, Array.from({ length: 6 }, (_, i) => [x + Math.cos(i * 1.047) * d, y + Math.sin(i * 1.047) * d]).flat()), null, 0.02, 'rgba(230,200,255,0.17)');
      }
      shade(ctx, R, 'rgba(30,12,60,0.42)', 'rgba(255,160,200,0.1)');
      // Spools of thread behind the counter
      const from = R.tall ? R.keeper + 2 : 0.4;
      const to = R.tall ? R.W - 0.3 : Math.min(R.shelves[0].x - 0.3, 6);
      for (const [row, y] of [[0, R.desk - 0.05], [1, R.desk - 1.35], [2, R.desk - 2.65]]) {
        if (row) box(ctx, from, y, to - from, 0.12, 0.03, '#3b2060', 0.045);
        for (let x = from + 0.35, i = row; x < to - 0.2; x += 0.62, i++) {
          if (Math.abs(x - R.keeper) < 1.6 && !R.tall) continue;
          const c = ['#e2557f', '#35b0a8', '#f0b63a', '#6a8fe8', '#a8e85a', '#ff8a5a', '#ffffff'][i % 7];
          box(ctx, x - 0.24, y - 0.12, 0.48, 0.12, 0.03, '#d9a86a', 0.035);
          box(ctx, x - 0.18, y - 0.72, 0.36, 0.62, 0.05, gradient(ctx, x - 0.2, 0, x + 0.2, 0, light(c, 0.35), c, dark(c, 0.3)), 0.04);
          for (let j = 1; j < 8; j++) stroke(ctx, [x - 0.17, y - 0.12 - j * 0.075, x + 0.17, y - 0.15 - j * 0.075], 'rgba(20,10,36,0.22)', 0.018);
          box(ctx, x - 0.24, y - 0.82, 0.48, 0.12, 0.03, '#d9a86a', 0.035);
        }
      }
      // Curtains
      for (const s of [0, 1]) at(ctx, s ? R.W : 0, 0, () => {
        shape(ctx, () => {
          ctx.moveTo(-0.2, -0.2);
          ctx.lineTo(1.7, -0.2);
          ctx.quadraticCurveTo(1.1, 1.9, 0.5, 2.6);
          ctx.quadraticCurveTo(0.75, 4, 0.42, 6);
          ctx.lineTo(-0.2, 6);
          ctx.closePath();
        }, gradient(ctx, 0, 0, 1.5, 0, '#8a2a5a', '#c4407a', '#7a2450'), 0.06);
        stroke(ctx, [0, 2.55, 0.6, 2.62], GOLD, 0.11);
        for (const d of [0.3, 0.7, 1.1]) stroke(ctx, [d, 0, d * 0.5, 2.4], 'rgba(40,10,40,0.3)', 0.05);
      }, 0, s ? -1 : 1, 1);
      boards(ctx, R, '#8a5aa8');
    },
    emblem: (ctx) => {
      stroke(ctx, [-0.4, 0.42, 0.42, -0.42], INK, 0.15);
      stroke(ctx, [-0.4, 0.42, 0.42, -0.42], '#e8ecf4', 0.08);
      oval(ctx, 0.36, -0.36, 0.06, 0.025, INK, 0, -0.78);
      ctx.beginPath();
      ctx.moveTo(0.36, -0.36);
      ctx.bezierCurveTo(0.8, 0.3, 0.1, 0.1, 0.35, 0.55);
      ctx.lineWidth = 0.04;
      ctx.strokeStyle = '#ffd0e4';
      ctx.stroke();
    },
    live() {}
  },

  cauldrons: {
    counter: { top: '#e8a066', front: '#7a3a22', panel: '#a85a34' },
    lamp: '#3f8f5a',
    paint(ctx, R, r) {
      ctx.fillStyle = gradient(ctx, 0, 0, R.W, R.H, '#d98a54', '#b5623a', '#8a4028');
      ctx.fillRect(0, 0, R.W, R.H);
      // Copper plates with rivets
      for (let y = 0; y < R.H; y += 1.7) for (let x = (Math.round(y / 1.7) % 2) * -1.1; x < R.W; x += 2.2) {
        box(ctx, x + 0.03, y + 0.03, 2.14, 1.64, 0.06, ['rgba(255,214,160,0.12)', 'rgba(90,30,24,0.14)', 'rgba(255,190,120,0.05)'][Math.floor(r() * 3)], 0.04, 'rgba(80,28,24,0.5)');
        for (const [a, b] of [[0.18, 0.18], [2.02, 0.18], [0.18, 1.52], [2.02, 1.52]]) disc(ctx, x + a, y + b, 0.05, '#ffcf94', 0.018);
      }
      shade(ctx, R, 'rgba(50,16,40,0.5)', 'rgba(255,150,70,0.12)');
      // Pans and ladles on a rail
      const y = 1.35;
      stroke(ctx, [R.tall ? 1.2 : 0.2, y, R.W, y], INK, 0.13);
      stroke(ctx, [R.tall ? 1.2 : 0.2, y, R.W, y], '#d9b060', 0.06);
      for (let x = R.tall ? 5.2 : 6.2, i = 0; x < R.W - 0.5; x += 0.95, i++) {
        stroke(ctx, [x, y, x, y + 0.5], '#4a3a40', 0.06);
        if (i % 3 === 0) disc(ctx, x, y + 0.86, 0.36, gradient(ctx, x - 0.3, 0, x + 0.3, 0, '#ffd9a8', '#c9703f', '#7a3320'), 0.05);
        else if (i % 3 === 1) shape(ctx, () => ctx.arc(x, y + 0.52, 0.27, 0, Math.PI), '#c0c6d2', 0.05);
        else {
          stroke(ctx, [x, y + 0.4, x, y + 0.85], '#c98a4c', 0.09);
          oval(ctx, x, y + 0.98, 0.16, 0.2, '#e8b878', 0.045);
        }
      }
      boards(ctx, R, '#8a4a30');
    },
    emblem: (ctx) => pot(ctx, 'copper', 0.5),
    live(ctx, R, time) {
      // The soup of the day, beside the cook
      const x = R.keeper + (R.tall ? 5 : 2.35);
      at(ctx, x, R.desk - 0.5, () => pot(ctx, 'tin', time, '#c86ae0'), 0, 1.15);
      for (let i = 0; i < 5; i++) {
        const k = (time * 0.22 + i / 5) % 1;
        puff(ctx, x + Math.sin(k * 6 + i) * 0.2, R.desk - 1 - k * 2.4, 0.3 + k * 0.5, '#d8a0f0', 0.5 * Math.sin(k * Math.PI));
      }
    }
  },

  owls: {
    counter: { top: '#c9a06a', front: '#4a3080', panel: '#6a4aa8' },
    lamp: '#7a4f33',
    paint(ctx, R, r) {
      // A round tower, light in the middle
      blocks(ctx, 0, 0, R.W, R.H, '#9a8478', r, 0.62);
      ctx.fillStyle = gradient(ctx, 0, 0, R.W, 0, 'rgba(24,12,50,0.75)', [0.3, 'rgba(60,34,80,0.2)'], [0.7, 'rgba(60,34,80,0.2)'], 'rgba(24,12,50,0.75)');
      ctx.fillRect(0, 0, R.W, R.H);
      shade(ctx, R, 'rgba(24,14,70,0.5)', 'rgba(255,180,110,0.08)');
      // A window with the night in it, where they fly in and out
      const x = R.tall ? R.W - 1.9 : R.keeper + 2.75;
      const w = R.tall ? 1.9 : 1.6;
      pane(ctx, x - w / 2, R.desk - 4.3, w, 2.6, { top: 'round', frame: '#6b4226', bars: [1, 1], glass: ['#8a7ae0', '#4a3aa8', '#1c1650'], things: () => {
        for (let i = 0; i < 9; i++) twinkle(ctx, x - w / 2 + r() * w, R.desk - 4.1 + r() * 2, 0.07 + r() * 0.05, '#fff6d8');
        disc(ctx, x + 0.35, R.desk - 3.4, 0.3, '#ffe08a', 0);
      } });
      // Straw and feathers
      for (let i = 0; i < 40; i++) stroke(ctx, [r() * R.W, R.desk + 0.02, r() * 0.3 + r() * R.W, R.desk - 0.06], '#d9b45a', 0.03);
      for (const s of R.shelves) {
        tube(ctx, () => {
          ctx.moveTo(s.x - 0.1, s.y + 0.1);
          ctx.bezierCurveTo(s.x + s.w * 0.3, s.y - 0.02, s.x + s.w * 0.6, s.y + 0.22, s.x + s.w + 0.1, s.y + 0.08);
        }, '#8a5a34', 0.2, 0.05);
        for (let i = 0; i < 6; i++) leaf(ctx, s.x + r() * s.w, s.y + 0.22 + r() * 0.1, 0.16, 1 + r(), i % 2 ? '#5a9a4a' : '#7ab85a');
      }
    },
    emblem: (ctx) => {
      for (const s of [-1, 1]) disc(ctx, s * 0.3, -0.08, 0.27, '#ffc02e', 0.05);
      for (const s of [-1, 1]) disc(ctx, s * 0.3, -0.08, 0.13, INK, 0);
      poly(ctx, [-0.09, 0.12, 0.09, 0.12, 0, 0.4], '#e8953a', 0.04);
    },
    live(ctx, R, time) {
      // Feathers float down
      for (let i = 0; i < 5; i++) {
        const k = (time * 0.07 + i / 5) % 1;
        const x = ((i * 3.7) % R.W) + Math.sin(time + i) * 0.5;
        at(ctx, x, k * R.desk, () => {
          oval(ctx, 0, 0, 0.2, 0.06, '#f4e6d0', 0.018);
          stroke(ctx, [-0.2, 0, 0.26, 0], '#b08a60', 0.018);
        }, Math.sin(time * 1.4 + i) * 0.7);
      }
      const k = (time * 0.09) % 1;
      if (k < 0.5) at(ctx, -1 + (k / 0.5) * (R.W + 2), 1.5 + Math.sin(time * 1.3) * 0.3, () => drawOwl(ctx, 'bosuil', { time, fly: true, letter: true }), 0, 0.9);
    }
  },

  brooms: {
    counter: { top: '#c98a4c', front: '#2f5f8a', panel: '#4a86b5' },
    lamp: '#a8433f',
    paint(ctx, R, r) {
      planks(ctx, 0, 0, R.W, R.H, '#86b4d0', r, 0.7);
      shade(ctx, R, 'rgba(20,24,80,0.5)', 'rgba(255,190,110,0.12)');
      const spots = R.tall ? [[R.W - 2.5, 4.1], [R.W - 0.95, 4.3]] : [[R.keeper + 2.6, 4.5], [R.keeper + 2.6, 6.1]];
      framed(ctx, spots[0][0], spots[0][1], 1.35, 1.25, '#cfe8ff', () => {
        oval(ctx, 0.1, 0.32, 0.5, 0.12, '#8fc95a', 0);
        stroke(ctx, [-0.45, 0.1, 0.42, -0.16], '#8a5a34', 0.06);
        disc(ctx, 0.03, -0.12, 0.13, '#f28c28', 0.03);
        disc(ctx, 0.08, -0.31, 0.1, '#ffd9b0', 0.03);
        letters(ctx, '1', 0.42, -0.38, 0.26, { fill: '#c4303a' });
      });
      framed(ctx, spots[1][0], spots[1][1], 1.1, 0.95, '#ffe9c0', () => {
        shape(ctx, () => {
          ctx.moveTo(-0.17, -0.27);
          ctx.lineTo(0.17, -0.27);
          ctx.quadraticCurveTo(0.17, 0.05, 0, 0.09);
          ctx.quadraticCurveTo(-0.17, 0.05, -0.17, -0.27);
        }, GOLD, 0.035);
        box(ctx, -0.15, 0.17, 0.3, 0.09, 0.02, '#8a5418', 0.03);
        stroke(ctx, [0, 0.09, 0, 0.2], '#c98a2b', 0.06);
      });
      // Straw on the floor of the shop
      for (let i = 0; i < 30; i++) {
        const x = r() * R.W;
        stroke(ctx, [x, R.desk, x + (r() - 0.5) * 0.4, R.desk - 0.05 - r() * 0.07], '#d9b45a', 0.03);
      }
      boards(ctx, R, '#8a5a34');
    },
    emblem: (ctx) => {
      stroke(ctx, [0.45, -0.45, -0.1, 0.1], '#c98a4c', 0.11);
      for (let i = -3; i <= 3; i++) stroke(ctx, [-0.08, 0.08, -0.45 + i * 0.055, 0.43 + i * 0.055], i % 2 ? '#f2d078' : '#d9a83a', 0.075);
      stroke(ctx, [-0.2, 0.02, -0.02, 0.2], '#c4405e', 0.07);
    },
    live(ctx, R, time) {
      // One broom does its work by itself
      const x = R.W * 0.5 + Math.sin(time * 0.4) * R.W * 0.36;
      const y = R.tall ? R.desk + 0.02 : R.desk - 0.02;
      at(ctx, x, y - 0.85, () => {
        stroke(ctx, [0, -0.7, 0, 0.45], INK, 0.12);
        stroke(ctx, [0, -0.7, 0, 0.45], '#b98650', 0.07);
        for (let i = -3; i <= 3; i++) stroke(ctx, [i * 0.03, 0.4, i * 0.075, 0.84], i % 2 ? '#f2d078' : '#d9a83a', 0.06);
        stroke(ctx, [-0.09, 0.44, 0.09, 0.44], '#c4405e', 0.06);
      }, Math.sin(time * 6) * 0.22, 0.8);
    }
  },

  fireworks: {
    counter: { top: '#f0b63a', front: '#7a2430', panel: '#a8333f' },
    lamp: '#ff9a4a',
    paint(ctx, R, r) {
      ctx.fillStyle = gradient(ctx, 0, 0, 0, R.desk, '#1f2350', '#35458f');
      ctx.fillRect(0, 0, R.W, R.H);
      for (let i = 0; i < R.W * 5; i++) shape(ctx, () => star(ctx, r() * R.W, r() * R.H, 0.06 + r() * 0.1), ['rgba(255,214,90,0.7)', 'rgba(255,150,200,0.55)', 'rgba(150,220,255,0.55)'][i % 3], 0);
      shade(ctx, R, 'rgba(16,8,50,0.4)', 'rgba(255,140,90,0.14)');
      // Crates that should not get warm
      const from = R.tall ? R.keeper + 2.1 : 0.2;
      for (const [i, [x, y, w, h, c, s]] of [[from, 0, 1.5, 1, '#a8333f', 'NIET SCHUDDEN'], [from + 0.2, 1, 1.3, 0.85, '#3f8f7a', 'OEPS'], [from + 1.6, 0, 1.25, 1.15, '#c98a2b', 'AU'], [from + 3, 0, 1.3, 0.9, '#7a4fa0', 'SSST']].entries()) {
        if ((!R.tall && x + w > R.shelves[0].x - 0.1) || x + w > R.W) continue;
        at(ctx, x, R.desk - y, () => {
          clipped(ctx, () => ctx.rect(0, -h, w, h), () => planks(ctx, 0, -h, w, h, c, r, 0.24, false));
          shape(ctx, () => ctx.rect(0, -h, w, h), null, 0.055);
          letters(ctx, s, w / 2, -h / 2, Math.min(0.22, (w / s.length) * 1.25), { fill: '#fff3c4', edge: INK, line: 0.2 });
        }, i === 1 ? -0.05 : 0);
      }
      boards(ctx, R, '#a8333f');
    },
    emblem: (ctx) => shape(ctx, () => star(ctx, 0, 0, 0.6, 8, 0.55), '#ffd23f', 0.05),
    live(ctx, R, time) {
      for (let i = 0; i < 3; i++) {
        const k = (time * 0.4 + i / 3) % 1;
        const x = ((Math.floor(time * 0.4 + i / 3) * 3.7 + i * 5.3) % R.W);
        for (let j = 0; j < 12; j++) twinkle(ctx, x + Math.cos(j * 0.524) * k * 0.9, 1.1 + i * 0.4 + Math.sin(j * 0.524) * k * 0.9 + k * k * 0.3, 0.12 * (1 - k), ['#ffd23f', '#ff7ac0', '#7ad8ff'][i], 1 - k);
      }
    }
  },

  bank: {
    counter: { top: '#e4ddcc', front: '#6b4a34', panel: '#8a6444' },
    lamp: '#d9a94a',
    paint(ctx, R, r) {
      // A hall dug out of the hill, with pillars
      ctx.fillStyle = gradient(ctx, 0, 0, 0, R.H, '#4a3226', '#7a5438');
      ctx.fillRect(0, 0, R.W, R.H);
      for (let i = 0; i < R.W * 9; i++) oval(ctx, r() * R.W, r() * R.H, 0.06 + r() * 0.12, 0.05 + r() * 0.07, r() < 0.5 ? 'rgba(40,20,18,0.3)' : 'rgba(255,210,150,0.13)', 0, r() * 3);
      // Shelves with small drawers, one for each vault
      const y0 = 1.9;
      const y1 = R.desk - 0.1;
      const cw = 1.02;
      for (let y = y0, row = 0; y < y1 - 0.5; y += 0.72, row++) for (let x = 0.15, i = 0; x < R.W; x += cw, i++) {
        if (r() < 0.05) continue;
        box(ctx, x, y, cw - 0.1, 0.62, 0.05, gradient(ctx, 0, y, 0, y + 0.6, '#b58a5a', '#8a6038'), 0.045);
        letters(ctx, String(1200 + ((row * 37 + i * 11) % 90)), x + cw / 2 - 0.05, y + 0.2, 0.19, { fill: '#4a2a18' });
        disc(ctx, x + cw / 2 - 0.05, y + 0.43, 0.055, GOLD, 0.02);
      }
      shade(ctx, R, 'rgba(24,12,40,0.6)', 'rgba(60,30,20,0.35)');
      for (const x of R.tall ? [0.45, R.W - 0.45] : [5.6, R.W - 0.6]) {
        box(ctx, x - 0.42, 1, 0.84, R.desk - 0.9, 0.05, gradient(ctx, x - 0.4, 0, x + 0.4, 0, '#fff6e4', '#d9cdb4', '#9a8a70'), 0.065);
        for (const d of [-0.2, 0, 0.2]) stroke(ctx, [x + d, 1.3, x + d, R.desk - 0.2], 'rgba(120,100,74,0.4)', 0.045);
        box(ctx, x - 0.58, 0.72, 1.16, 0.34, 0.05, '#e8dcc2', 0.06);
      }
      // The ceiling: roots with crystals
      for (let i = 0; i < R.W * 1.6; i++) {
        const x = r() * R.W;
        const l = 0.4 + r() * 1;
        tube(ctx, () => {
          ctx.moveTo(x, -0.2);
          ctx.quadraticCurveTo(x + (r() - 0.5) * 0.5, l * 0.5, x + (r() - 0.5) * 0.6, l);
        }, '#6b4a30', 0.07 + r() * 0.05, 0.03);
      }
    },
    emblem: (ctx) => coin(ctx, 0, 0, 0.55),
    live(ctx, R, time) {
      // Heaps of dukaten on the counter
      const heaps = R.tall ? [[R.keeper + 2.7, 7], [R.keeper + 3.9, 11], [R.keeper + 5.1, 5]] : [[0.75, 9], [4.75, 6]];
      for (const [x, n] of heaps) for (let i = 0; i < n; i++) {
        const y = R.desk - 0.07 - i * 0.115;
        oval(ctx, x + Math.sin(i * 2.4) * 0.03, y, 0.3, 0.085, '#f2bd3a', 0.03);
        oval(ctx, x + Math.sin(i * 2.4) * 0.03, y - 0.025, 0.21, 0.05, '#ffe08a', 0);
        if (i === n - 1) twinkle(ctx, x + 0.12, y - 0.05, 0.15 + Math.sin(time * 4 + x) * 0.06, '#ffffff');
      }
    }
  }
};

/** Paints the whole room, without what moves */
export function paintRoom(ctx, id, R) {
  const room = ROOMS[id];
  const r = rng(id.length * 7 + 3);
  ctx.lineCap = 'round';
  room.paint(ctx, R, r);
  for (const [x, y] of R.lamps) lampAt(ctx, x, y, room.lamp);
  counter(ctx, R, room.counter, room.emblem);
  // Darker in the corners
  const g = ctx.createRadialGradient(R.W / 2, R.desk * 0.75, R.H * 0.35, R.W / 2, R.H * 0.5, Math.hypot(R.W, R.H) * 0.62);
  g.addColorStop(0, 'rgba(16,8,40,0)');
  g.addColorStop(1, 'rgba(16,8,40,0.46)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, R.W, R.H);
}

/** What moves in the room, behind who works there */
export function liveRoom(ctx, id, R, time) {
  ROOMS[id].live(ctx, R, time);
  for (const [x, y] of R.lamps) shine(ctx, x, y, time);
}
