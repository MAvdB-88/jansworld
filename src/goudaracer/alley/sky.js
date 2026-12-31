/**
 * What is behind the houses of the Kaarslichtsteeg: an evening sky with a moon of Gouda cheese, far away the church,
 * the town hall and the mill of Gouda, and roofs nearer by. The farther away, the slower it moves past.
 */

import { alpha, at, clipped, dark, disc, glow, gradient, light, mix, oval, poly, puff, rng, shape, stroke, twinkle } from './brush.js';
import { drawCritter, drawOwl } from './folk.js';

const TAU = Math.PI * 2;
// share: how much of your walking it moves; low: its colour at the bottom
const FAR = { w: 44, h: 7, share: 0.16, low: '#a86a98' };
const NEAR = { w: 24, h: 6.8, share: 0.45, low: '#703f78' };
const LIT = ['#ffd98a', '#ffc45c', '#ffe9b0', '#ffb347'];
const GLASS = ['#ff6a7a', '#ffd23f', '#5ad0e8', '#a08aff', '#6ad87a', '#ff9f4a'];
const MILL = { x: 4.6, y: -4.15 };

const canvasOf = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
};

/** A Dutch house as a silhouette with lit windows. kind: step, bell, neck, point or flat */
function house(ctx, x, w, h, kind, color, r, lit = 0.55) {
  const top = -h;
  const m = x + w / 2;
  const fill = gradient(ctx, x, 0, x + w, 0, light(color, 0.1), color, dark(color, 0.16));
  shape(ctx, () => {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, top);
    if (kind === 'step') {
      const n = 4;
      for (let i = 0; i < n; i++) {
        ctx.lineTo(x + (i * w) / (n * 2 + 1), top - i * 0.2);
        ctx.lineTo(x + ((i + 1) * w) / (n * 2 + 1), top - i * 0.2);
      }
      ctx.lineTo(x + (n * w) / (n * 2 + 1), top - n * 0.2);
      for (let i = n; i > 0; i--) {
        ctx.lineTo(x + w - (i * w) / (n * 2 + 1), top - i * 0.2);
        ctx.lineTo(x + w - (i * w) / (n * 2 + 1), top - (i - 1) * 0.2);
      }
    } else if (kind === 'bell') {
      ctx.bezierCurveTo(x + w * 0.28, top - 0.04, x + w * 0.2, top - 0.7, m, top - 0.76);
      ctx.bezierCurveTo(x + w * 0.8, top - 0.7, x + w * 0.72, top - 0.04, x + w, top);
    } else if (kind === 'neck') {
      ctx.quadraticCurveTo(x + w * 0.27, top, x + w * 0.27, top - 0.5);
      ctx.lineTo(x + w * 0.27, top - 0.62);
      ctx.quadraticCurveTo(m, top - 0.98, x + w * 0.73, top - 0.62);
      ctx.lineTo(x + w * 0.73, top - 0.5);
      ctx.quadraticCurveTo(x + w * 0.73, top, x + w, top);
    } else if (kind === 'point') ctx.lineTo(m, top - w * 0.55);
    ctx.lineTo(x + w, top);
    ctx.lineTo(x + w, 0);
    ctx.closePath();
  }, fill, 0);
  if (r() < 0.7) {
    const cx = x + w * (r() < 0.5 ? 0.12 : 0.74);
    ctx.fillStyle = dark(color, 0.12);
    ctx.fillRect(cx, top - 0.52, 0.2, 0.56);
    ctx.fillRect(cx - 0.04, top - 0.58, 0.28, 0.08);
  }
  // Windows, some with light
  const n = Math.max(2, Math.round(w / 0.5));
  for (let wy = top + 0.22; wy < -0.35; wy += 0.62) {
    for (let i = 0; i < n; i++) {
      const wx = x + ((i + 0.5) * w) / n - 0.1;
      const on = r() < lit;
      ctx.fillStyle = on ? LIT[Math.floor(r() * LIT.length)] : dark(color, 0.3);
      ctx.fillRect(wx, wy, 0.2, 0.34);
      ctx.fillStyle = alpha(dark(color, 0.4), 0.7);
      ctx.fillRect(wx + 0.088, wy, 0.024, 0.34);
      ctx.fillRect(wx, wy + 0.14, 0.2, 0.024);
      if (on) glow(ctx, wx + 0.1, wy + 0.17, 0.42, '#ffb347', 0.3);
    }
  }
  if (r() < 0.45 && kind !== 'flat') disc(ctx, m, top - 0.12, 0.09, r() < 0.7 ? LIT[0] : dark(color, 0.3), 0);
}

/** A window of coloured glass, as the Sint-Jan is famous for */
function stained(ctx, x, y, w, h, r) {
  const path = () => {
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - h * 0.68);
    ctx.quadraticCurveTo(x, y - h * 0.9, x + w / 2, y - h);
    ctx.quadraticCurveTo(x + w, y - h * 0.9, x + w, y - h * 0.68);
    ctx.lineTo(x + w, y);
    ctx.closePath();
  };
  clipped(ctx, path, () => {
    const cw = w / 3;
    for (let cy = 0; cy < h; cy += 0.12) {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = GLASS[Math.floor(r() * GLASS.length)];
        ctx.fillRect(x + i * cw, y - cy - 0.12, cw, 0.12);
      }
    }
    ctx.fillStyle = 'rgba(50,26,90,0.8)';
    for (let i = 1; i < 3; i++) ctx.fillRect(x + i * cw - 0.012, y - h, 0.024, h);
  });
  shape(ctx, path, null, 0.035, 'rgba(50,26,90,0.9)');
  glow(ctx, x + w / 2, y - h / 2, h * 0.85, GLASS[Math.floor(r() * GLASS.length)], 0.38);
}

/** The Sint-Janskerk: the longest church of the country, a row of chapels with coloured windows, and a tower at one end */
function church(ctx, x, color, r) {
  const roof = dark(color, 0.22);
  // Tower
  poly(ctx, [x, 0, x, -3.7, x + 1.35, -3.7, x + 1.35, 0], gradient(ctx, x, 0, x + 1.35, 0, light(color, 0.14), dark(color, 0.12)), 0);
  poly(ctx, [x - 0.08, -3.7, x + 1.43, -3.7, x + 1.1, -4.1, x + 0.25, -4.1], roof, 0);
  poly(ctx, [x + 0.36, -4.1, x + 0.4, -4.75, x + 0.95, -4.75, x + 1, -4.1], color, 0);
  shape(ctx, () => {
    ctx.moveTo(x + 0.32, -4.75);
    ctx.bezierCurveTo(x + 0.42, -5.1, x + 0.6, -5.2, x + 0.675, -6.1);
    ctx.bezierCurveTo(x + 0.75, -5.2, x + 0.93, -5.1, x + 1.03, -4.75);
    ctx.closePath();
  }, roof, 0);
  disc(ctx, x + 0.675, -6.12, 0.06, LIT[0], 0);
  disc(ctx, x + 0.675, -3.15, 0.33, '#ffe9b0', 0.05, dark(color, 0.4));
  stroke(ctx, [x + 0.675, -3.15, x + 0.675, -3.38], '#4a2a5a', 0.035);
  stroke(ctx, [x + 0.675, -3.15, x + 0.83, -3.08], '#4a2a5a', 0.035);
  glow(ctx, x + 0.675, -3.15, 0.9, '#ffd98a', 0.5);
  for (const d of [0.52, 0.76]) {
    ctx.fillStyle = LIT[1];
    ctx.fillRect(x + d, -4.6, 0.1, 0.36);
  }
  // Nave, with the high roof and a small turret in the middle
  poly(ctx, [x + 1.3, 0, x + 1.3, -2.5, x + 1.7, -3.35, x + 10.2, -3.35, x + 10.75, -2.5, x + 10.9, 0], gradient(ctx, 0, -3.35, 0, -2, light(roof, 0.08), roof), 0);
  poly(ctx, [x + 5.55, -3.3, x + 5.65, -3.95, x + 5.95, -3.95, x + 6.05, -3.3], color, 0);
  poly(ctx, [x + 5.55, -3.93, x + 5.8, -4.85, x + 6.05, -3.93], roof, 0);
  // Eight chapels, each with a gable of its own; the transept is higher
  for (let i = 0; i < 8; i++) {
    const cx = x + 1.35 + i * 1.18;
    const tall = i === 4 ? 0.75 : 0;
    poly(ctx, [cx, 0, cx, -1.95 - tall, cx + 0.59, -2.6 - tall * 1.25, cx + 1.18, -1.95 - tall, cx + 1.18, 0], gradient(ctx, cx, 0, cx + 1.18, 0, light(color, 0.12), color, dark(color, 0.14)), 0);
    stroke(ctx, [cx, 0, cx, -1.95 - tall], dark(color, 0.25), 0.05);
    stained(ctx, cx + 0.29, -0.4, 0.6, 1.6 + tall, r);
  }
}

/** The town hall on the Markt: a high front with steps, a spire on top and a turret on each corner */
function townHall(ctx, x, color, r) {
  const front = [0, 0, 0, -2.5, 0.35, -2.5, 0.35, -2.85, 0.68, -2.85, 0.68, -3.25, 0.98, -3.25, 0.98, -3.7, 1.24, -3.7, 1.24, -4.15, 1.76, -4.15, 1.76, -3.7, 2.02, -3.7, 2.02, -3.25, 2.32, -3.25, 2.32, -2.85, 2.65, -2.85, 2.65, -2.5, 3, -2.5, 3, 0];
  at(ctx, x, 0, () => {
    poly(ctx, front, gradient(ctx, 0, 0, 3, 0, light(color, 0.2), color, dark(color, 0.14)), 0);
    poly(ctx, [1.26, -4.15, 1.5, -5.7, 1.74, -4.15], dark(color, 0.22), 0);
    disc(ctx, 1.5, -5.72, 0.055, LIT[0], 0);
    for (const d of [-0.1, 2.76]) {
      poly(ctx, [d, -1.7, d, -3.05, d + 0.34, -3.05, d + 0.34, -1.7, d + 0.17, -1.4], light(color, 0.1), 0);
      poly(ctx, [d - 0.07, -3.05, d + 0.17, -4, d + 0.41, -3.05], dark(color, 0.22), 0);
      ctx.fillStyle = LIT[1];
      ctx.fillRect(d + 0.12, -2.8, 0.1, 0.3);
    }
    // Shutters in red and white, as on the real one
    for (const [y, n, h] of [[-0.55, 4, 0.55], [-1.5, 4, 0.62], [-2.35, 3, 0.5], [-3.1, 1, 0.42]]) {
      for (let i = 0; i < n; i++) {
        const wx = 1.5 + (i - (n - 1) / 2) * 0.68;
        ctx.fillStyle = LIT[Math.floor(r() * LIT.length)];
        ctx.fillRect(wx - 0.12, y - h, 0.24, h);
        glow(ctx, wx, y - h / 2, 0.5, '#ffb347', 0.35);
        for (const s of [-1, 1]) {
          ctx.fillStyle = '#c4506a';
          ctx.fillRect(wx + (s < 0 ? -0.24 : 0.12), y - h, 0.12, h);
          ctx.fillStyle = '#f0dce8';
          ctx.fillRect(wx + (s < 0 ? -0.24 : 0.12), y - h * 0.68, 0.12, h * 0.34);
        }
      }
    }
    disc(ctx, 1.5, -3.78, 0.15, '#ffe9b0', 0.03, dark(color, 0.4));
  });
}

/** The stone mill without its sails: those turn */
function millBody(ctx, x, color) {
  poly(ctx, [x - 1.05, 0, x - 0.62, -3.9, x + 0.62, -3.9, x + 1.05, 0], gradient(ctx, x - 1, 0, x + 1, 0, light(color, 0.2), color, dark(color, 0.18)), 0);
  shape(ctx, () => {
    ctx.moveTo(x - 0.7, -3.85);
    ctx.bezierCurveTo(x - 0.62, -4.6, x + 0.5, -4.75, x + 0.76, -3.85);
    ctx.closePath();
  }, dark(color, 0.25), 0);
  stroke(ctx, [x - 1.35, -1.75, x + 1.35, -1.75], dark(color, 0.3), 0.09);
  for (let i = 0; i <= 8; i++) stroke(ctx, [x - 1.32 + i * 0.33, -1.75, x - 1.32 + i * 0.33, -2.02], dark(color, 0.3), 0.03);
  stroke(ctx, [x - 1.35, -2.02, x + 1.35, -2.02], dark(color, 0.3), 0.035);
  for (const s of [-1, 1]) stroke(ctx, [x + s * 1.2, -1.72, x + s * 0.85, -1.2], dark(color, 0.3), 0.05);
  for (const [dx, y] of [[-0.3, -0.9], [0.3, -0.9], [0, -2.5], [-0.24, -3.25], [0.24, -3.25]]) {
    ctx.fillStyle = LIT[0];
    ctx.fillRect(x + dx - 0.09, y - 0.16, 0.18, 0.32);
    glow(ctx, x + dx, y, 0.45, '#ffb347', 0.4);
  }
}

/** Haze over a layer: the lower, the more of the evening light between you and it */
function haze(ctx, w, h, top, low) {
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = gradient(ctx, 0, -h, 0, 0, top, low);
  ctx.fillRect(0, -h, w, h);
  ctx.globalCompositeOperation = 'source-over';
}

function paintFar(px) {
  const c = canvasOf(FAR.w * px, FAR.h * px);
  const ctx = c.getContext('2d');
  ctx.setTransform(px, 0, 0, px, 0, FAR.h * px);
  const r = rng(21);
  const base = '#74489a';
  const kinds = ['step', 'bell', 'neck', 'point', 'step', 'flat'];
  // A row at the back, and the landmarks with houses at their feet
  for (let x = 0; x < FAR.w; ) {
    const w = 0.9 + r() * 0.8;
    house(ctx, x, w, 1.2 + r() * 1.1, kinds[Math.floor(r() * kinds.length)], light(base, 0.12), r, 0.3);
    x += w;
  }
  millBody(ctx, MILL.x, base);
  church(ctx, 13, base, r);
  townHall(ctx, 27, light(base, 0.06), r);
  // The water tower
  poly(ctx, [35.2, 0, 35.35, -2.9, 36.75, -2.9, 36.9, 0], base, 0);
  poly(ctx, [35.05, -2.9, 35.05, -3.9, 37.05, -3.9, 37.05, -2.9], light(base, 0.08), 0);
  poly(ctx, [34.95, -3.9, 36.05, -4.85, 37.15, -3.9], dark(base, 0.2), 0);
  for (const x of [35.35, 35.85, 36.35]) {
    ctx.fillStyle = LIT[1];
    ctx.fillRect(x, -3.65, 0.2, 0.42);
  }
  for (const [from, to] of [[0, 3.2], [6.2, 12.8], [24.4, 26.8], [30.4, 35], [37.3, FAR.w]]) {
    for (let x = from; x < to; ) {
      const w = Math.min(to - x, 0.95 + r() * 0.75);
      if (w > 0.6) house(ctx, x, w, 0.75 + r() * 0.95, kinds[Math.floor(r() * kinds.length)], dark(base, 0.08), r, 0.5);
      x += w;
    }
  }
  haze(ctx, FAR.w, FAR.h, 'rgba(90,60,160,0.12)', 'rgba(246,150,150,0.42)');
  return c;
}

/** Roofs behind the houses of the street; the picture goes round, so it can be drawn next to itself */
function paintNear(px) {
  const c = canvasOf(NEAR.w * px, NEAR.h * px);
  const ctx = c.getContext('2d');
  ctx.setTransform(px, 0, 0, px, 0, NEAR.h * px);
  const r = rng(8);
  const kinds = ['step', 'neck', 'bell', 'step', 'point', 'neck'];
  let x = 0;
  for (let i = 0; x < NEAR.w - 0.01; i++) {
    const w = NEAR.w - x < 3 ? NEAR.w - x : 1.5 + r() * 0.75;
    house(ctx, x, w, 3.5 + r() * 1.7, kinds[i % kinds.length], mix('#40286f', '#56357f', r()), r, 0.5);
    x += w;
  }
  haze(ctx, NEAR.w, NEAR.h, 'rgba(60,34,120,0.05)', 'rgba(210,110,140,0.32)');
  return c;
}

/** The moon over Gouda is a cheese, and someone has been nibbling at it. (0, 0) is its middle, 1 its radius */
function moon(ctx, time) {
  glow(ctx, 0, 0, 4.2, '#ffd98a', 0.5);
  glow(ctx, 0, 0, 2.1, '#fff0b0', 0.55);
  const wheel = () => {
    ctx.arc(0, 0, 1, -0.55, TAU - 1.12);
    // The bites
    ctx.quadraticCurveTo(0.3, -0.66, 0.5, -0.62);
    ctx.quadraticCurveTo(0.55, -0.42, 0.72, -0.44);
    ctx.quadraticCurveTo(0.72, -0.5, 0.852, -0.522);
    ctx.closePath();
  };
  shape(ctx, wheel, gradient(ctx, -0.7, -0.8, 0.7, 0.9, '#fff6c4', '#ffdf7a', '#f2b23a'), 0.05, '#c9822e');
  clipped(ctx, wheel, () => {
    for (const [x, y, a, b] of [[-0.42, -0.3, 0.2, 0.17], [0.22, -0.22, 0.12, 0.1], [-0.12, 0.32, 0.24, 0.19], [0.5, 0.3, 0.15, 0.13], [-0.66, 0.24, 0.1, 0.09], [0.16, 0.74, 0.12, 0.09], [-0.16, -0.72, 0.1, 0.08], [0.12, 0.06, 0.06, 0.05], [0.72, -0.1, 0.08, 0.08]]) {
      oval(ctx, x, y, a, b, '#e0a035', 0);
      oval(ctx, x + a * 0.12, y + b * 0.2, a * 0.84, b * 0.8, '#f0b94c', 0);
    }
    ctx.beginPath();
    ctx.arc(0, 0, 0.93, 2.2, 4.1);
    ctx.lineWidth = 0.06;
    ctx.strokeStyle = 'rgba(255,255,236,0.8)';
    ctx.stroke();
  });
  // Who did that?
  at(ctx, 0.62, -0.55, () => drawCritter(ctx, 'mouse', { time, seed: 2, look: 0.6, coat: '#a8433f' }), 0.52, -0.3, 0.3);
}

/** Fields of the sky between the stars where clouds are: [x, y, size] as shares of the screen */
const CLOUDS = [[0.08, 0.3, 1.5], [0.36, 0.17, 1.1], [0.62, 0.36, 1.8], [0.93, 0.24, 1.25], [1.2, 0.33, 1.6]];
const STARS = (() => {
  const r = rng(5);
  return Array.from({ length: 95 }, () => ({ x: r(), y: r() ** 1.35, s: 0.4 + r() ** 3 * 1.5, seed: r() * 9, big: r() < 0.13 }));
})();
const POST = [{ kind: 'kerkuil', y: 0.13, v: 0.034, at: 0.1, s: 0.62 }, { kind: 'ransuil', y: 0.27, v: -0.026, at: 0.62, s: 0.5 }, { kind: 'velduil', y: 0.07, v: -0.041, at: 0.35, s: 0.42 }];

export class Backdrop {
  constructor() {
    this.size = 0; // pixels per unit the pictures were painted for
  }

  prepare(size) {
    if (this.size === size) return;
    this.size = size;
    this.farPx = size * 0.62; // far away nobody sees that it is less sharp
    this.nearPx = size * 0.72;
    this.far = paintFar(this.farPx);
    this.near = paintNear(this.nearPx);
  }

  /** Gives the pictures back, for when you leave */
  release() {
    if (!this.size) return;
    for (const c of [this.far, this.near]) c.width = c.height = 0;
    this.size = 0;
  }

  /**
   * v: { width, height (pixels of the screen), s (pixels per unit), dpr, x (where the camera is, units), left (x at the left edge),
   * ground (y on the screen where the houses stand), up (how high the camera is, units) }. extra(ctx): what flies between the
   * towers and the roofs, drawn in pixels
   */
  draw(ctx, v, time, extra) {
    this.prepare(v.s * v.dpr);
    const { width, s, ground } = v;
    const horizon = ground - v.up * s * 0.84;
    ctx.fillStyle = gradient(ctx, 0, Math.min(0, horizon - 9 * s), 0, horizon - 1.6 * s, '#120d36', [0.3, '#2a1a66'], [0.58, '#5e3190'], [0.8, '#b2558f'], [0.94, '#f0907a'], '#ffc08a');
    ctx.fillRect(0, 0, width, Math.max(1, ground + 2));

    const high = horizon - 2.4 * s; // the sky above the roofs
    for (const t of STARS) {
      const x = ((((t.x - v.x * 0.0012) % 1) + 1) % 1) * width;
      const y = t.y * high * 0.86;
      const on = 0.45 + Math.sin(time * (1 + t.s) + t.seed * 7) * 0.4;
      if (t.big) twinkle(ctx, x, y, s * 0.085 * (0.8 + on * 0.6), '#fff8dc', 0.5 + on * 0.5);
      else {
        ctx.globalAlpha = Math.max(0.12, on) * (1 - t.y * 0.55);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, t.s * 1.3, t.s * 1.3);
        ctx.globalAlpha = 1;
      }
    }
    // Now and then a shooting star
    const k = (time * 0.11) % 1;
    if (k < 0.07) {
      const n = Math.floor(time * 0.11);
      const x0 = ((n * 0.37) % 1) * width * 0.8 + width * 0.15;
      const y0 = high * (0.05 + ((n * 0.61) % 1) * 0.3);
      const d = (k / 0.07) * s * 4.5;
      ctx.lineWidth = 0.05 * s;
      ctx.lineCap = 'round';
      ctx.strokeStyle = gradient(ctx, x0 - d, y0 + d * 0.42, x0 - d + s * 1.7, y0 + (d - s * 1.7) * 0.42, 'rgba(255,255,255,0.95)', 'rgba(255,255,255,0)');
      ctx.beginPath();
      ctx.moveTo(x0 - d, y0 + d * 0.42);
      ctx.lineTo(x0 - d + s * 1.7, y0 + (d - s * 1.7) * 0.42);
      ctx.stroke();
      twinkle(ctx, x0 - d, y0 + d * 0.42, s * 0.16, '#ffffff');
    }

    const mx = width * 0.74 - v.x * 0.03 * s;
    const my = Math.max(s * 1.05, high * 0.23) + v.up * 0.05 * s;
    at(ctx, mx, my, () => moon(ctx, time), -0.12, s * 1.02);
    this.drawClouds(ctx, v, time, high);
    this.drawPost(ctx, v, time, high);

    this.layer(ctx, v, this.far, FAR, this.farPx, -0.9, () => this.sails(ctx, time));
    extra?.(ctx);
    this.layer(ctx, v, this.near, NEAR, this.nearPx, 0);
  }

  drawClouds(ctx, v, time, high) {
    const { width, s } = v;
    for (const [i, [cx, cy, size]] of CLOUDS.entries()) {
      const x = ((((cx * width - v.x * 0.055 * s + time * (3 + i)) % (width * 1.4)) + width * 1.4) % (width * 1.4)) - width * 0.2;
      const y = cy * high + v.up * 0.09 * s;
      // Long and flat, with a pink belly from the light of the evening
      for (let j = 0; j < 6; j++) {
        const d = (j - 2.5) * 0.7 * size * s;
        const r = (1.15 - Math.abs(j - 2.5) * 0.2 + ((i * 3 + j * 5) % 4) * 0.07) * size * s * 0.8;
        at(ctx, x + d, y - ((j * 7 + i) % 3) * 0.07 * s, () => {
          puff(ctx, 0, 0, r, '#8f58a4', 0.26);
          puff(ctx, r * 0.1, r * 0.34, r * 0.8, '#f0909a', 0.15);
        }, 0, 1.75, 0.42);
      }
    }
  }

  /** The owls with the post */
  drawPost(ctx, v, time, high) {
    const { width, s } = v;
    for (const o of POST) {
      const wide = width + 5 * s;
      const x = ((((o.at + time * o.v) * wide - v.x * 0.1 * s) % wide) + wide) % wide - 2.5 * s;
      const y = high * (0.1 + o.y * 1.7) + Math.sin(time * 1.1 + o.at * 9) * 0.22 * s + v.up * 0.12 * s;
      at(ctx, x, y, () => drawOwl(ctx, o.kind, { time: time + o.at * 5, fly: true, letter: true }), 0, (o.v < 0 ? -1 : 1) * o.s * s, o.s * s);
    }
  }

  /** One of the pictures; drawn next to itself as often as needed. over(left) draws on it, in units */
  layer(ctx, v, picture, { w, h, share, low }, px, sink, over) {
    const { width, s, ground } = v;
    const y = ground - v.up * s * (1 - share) + sink * s - h * s; // when you fly up it sinks less than the street
    let x = -(v.left * share * s) % (w * s);
    if (x > 0) x -= w * s;
    for (; x < width; x += w * s) {
      if (x + w * s < 0) continue;
      ctx.drawImage(picture, x, y, picture.width * (s / px), picture.height * (s / px));
      if (v.up > 0) {
        ctx.fillStyle = low;
        ctx.fillRect(x, y + h * s - 1, w * s + 1, Math.max(0, ground - y - h * s + 2));
      }
      if (over) {
        ctx.save();
        ctx.translate(x, y + h * s);
        ctx.scale(s, s);
        over();
        ctx.restore();
      }
    }
  }

  /** The sails of the mill, with a light on each tip */
  sails(ctx, time) {
    at(ctx, MILL.x, MILL.y, () => {
      for (let i = 0; i < 4; i++) {
        at(ctx, 0, 0, () => {
          stroke(ctx, [0, 0, 0, -2.5], '#4a2c74', 0.075);
          ctx.fillStyle = 'rgba(240,200,220,0.4)';
          ctx.fillRect(0.02, -2.42, 0.42, 1.95);
          for (let d = 0; d <= 6; d++) stroke(ctx, [0, -0.47 - d * 0.325, 0.44, -0.47 - d * 0.325], '#5a3785', 0.032);
          stroke(ctx, [0.44, -0.47, 0.44, -2.42], '#5a3785', 0.032);
          glow(ctx, 0, -2.5, 0.42, ['#ffd23f', '#ff7ac0', '#7ad8ff', '#a8e85a'][i], 0.9);
          disc(ctx, 0, -2.5, 0.055, '#ffffff', 0);
        }, time * 0.35 + (i * Math.PI) / 2);
      }
      disc(ctx, 0, 0, 0.13, '#4a2c74', 0);
    });
  }
}
