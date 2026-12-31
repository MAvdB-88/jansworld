/**
 * What the houses in the Kaarslichtsteeg are made of: windows with light behind them, doors, signs, flower boxes,
 * and the giant candles that light the street. Units as in brush.js.
 */

import {
  INK, alpha, arched, at, box, clipped, dark, disc, flame, glow, gradient, leaf, letters, light, measure, oval, poly, rounded, shape, stroke
} from './brush.js';

export const GOLD = '#e8b23a';
export const WARM = ['#fff0b8', '#ffc45c', '#e07a34']; // light behind glass, from the middle to the edge

/** The outline of a window or door. top: flat, round, point, arch (a little round) or circle */
export function opening(ctx, x, y, w, h, top = 'flat') {
  const m = x + w / 2;
  if (top === 'circle') {
    ctx.moveTo(x + w, y + h / 2);
    ctx.ellipse(m, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    return;
  }
  ctx.moveTo(x, y + h);
  if (top === 'round') {
    ctx.lineTo(x, y + w / 2);
    ctx.arc(m, y + w / 2, w / 2, Math.PI, 0);
  } else if (top === 'point') {
    ctx.lineTo(x, y + w * 0.75);
    ctx.quadraticCurveTo(x + w * 0.04, y + w * 0.25, m, y);
    ctx.quadraticCurveTo(x + w * 0.96, y + w * 0.25, x + w, y + w * 0.75);
  } else if (top === 'arch') {
    ctx.lineTo(x, y + w * 0.16);
    ctx.quadraticCurveTo(m, y - w * 0.14, x + w, y + w * 0.16);
  } else {
    ctx.lineTo(x, y);
    ctx.lineTo(x + w, y);
  }
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

/**
 * A window with light behind it. o: top, frame (colour), glass (three colours), bars [across, down], sill, edge (width
 * of the frame), things(ctx): what stands behind the glass, dim (0 to 1: nobody at home)
 */
export function pane(ctx, x, y, w, h, o = {}) {
  const { top = 'flat', frame = '#6b4226', glass = WARM, bars = [2, 3], edge = 0.11, sill = true, dim = 0 } = o;
  const low = top === 'circle' ? edge : 0;
  shape(ctx, () => opening(ctx, x - edge, y - edge, w + edge * 2, h + edge + low, top), gradient(ctx, x, y, x + w, y + h, light(frame, 0.22), frame, dark(frame, 0.25)), 0.055);
  clipped(ctx, () => opening(ctx, x, y, w, h, top), () => {
    const g = ctx.createRadialGradient(x + w / 2, y + h * 0.62, 0.05, x + w / 2, y + h * 0.55, Math.max(w, h) * 0.85);
    g.addColorStop(0, dark(glass[0], dim));
    g.addColorStop(0.45, dark(glass[1], dim));
    g.addColorStop(1, dark(glass[2], dim));
    ctx.fillStyle = g;
    ctx.fillRect(x - 0.1, y - 0.1, w + 0.2, h + 0.2);
    o.things?.(ctx);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.1, y + h);
    ctx.lineTo(x + w * 0.55, y);
    ctx.lineTo(x + w * 0.75, y);
    ctx.lineTo(x + w * 0.3, y + h);
    ctx.fill();
    ctx.fillStyle = 'rgba(42,20,40,0.28)';
    ctx.fillRect(x, y - 0.1, w, 0.17);
    ctx.fillStyle = frame;
    for (let i = 1; i < bars[0]; i++) ctx.fillRect(x + (w * i) / bars[0] - 0.028, y - 0.1, 0.056, h + 0.2);
    for (let i = 1; i < bars[1]; i++) ctx.fillRect(x, y + (h * i) / bars[1] - 0.028, w, 0.056);
  });
  shape(ctx, () => opening(ctx, x, y, w, h, top), null, 0.045);
  if (sill && top !== 'circle') box(ctx, x - edge - 0.08, y + h - 0.02, w + edge * 2 + 0.16, 0.13, 0.03, light(frame, 0.12), 0.05);
}

/** Two shutters beside a window */
export function shutters(ctx, x, y, w, h, color, wide = 0.42) {
  for (const sx of [x - wide - 0.13, x + w + 0.13]) {
    box(ctx, sx, y - 0.04, wide, h + 0.06, 0.03, color, 0.05);
    ctx.fillStyle = 'rgba(28,18,54,0.28)';
    for (let d = 0.14; d < h - 0.08; d += 0.13) ctx.fillRect(sx + 0.07, y + d, wide - 0.14, 0.045);
    shape(ctx, () => ctx.arc(sx + wide / 2, y + 0.16, 0.05, 0, Math.PI * 2), alpha(INK, 0.6), 0);
  }
}

/** A box with flowers under a window */
export function flowerBox(ctx, x, y, w, r, colors, wood = '#7a4a2a') {
  for (let i = 0; i < w * 16; i++) leaf(ctx, x + r() * w, y - r() * 0.2, 0.1 + r() * 0.06, r() * 6.3, r() < 0.5 ? '#3f8f4a' : '#59ad55');
  for (let i = 0; i < w * 9; i++) blossom(ctx, x + 0.05 + r() * (w - 0.1), y - 0.04 - r() * 0.26, 0.07 + r() * 0.03, colors[Math.floor(r() * colors.length)], r() * 6);
  box(ctx, x, y, w, 0.24, 0.04, gradient(ctx, 0, y, 0, y + 0.24, light(wood, 0.15), dark(wood, 0.2)), 0.05);
  // What hangs over the edge
  for (let i = 0; i < w * 5; i++) leaf(ctx, x + r() * w, y + 0.04 + r() * 0.22, 0.08, 1.2 + r() * 0.8, '#4b9c4c');
}

export function blossom(ctx, x, y, s, color, turn = 0) {
  for (let i = 0; i < 5; i++) {
    const a = turn + i * 1.2566;
    disc(ctx, x + Math.cos(a) * s * 0.7, y + Math.sin(a) * s * 0.7, s * 0.55, color, 0.012, 'rgba(28,18,54,0.5)');
  }
  disc(ctx, x, y, s * 0.42, '#ffe27a', 0);
}

/**
 * A door with the bottom in the middle at (x, y). o: top, color, frame, steps (how many), glass (shape of its window or null),
 * knob (side: 1 right, -1 left)
 */
export function doorway(ctx, x, y, w, h, o = {}) {
  const { top = 'round', color = '#7a3b2a', frame = '#d8c9a8', steps = 1, glass = 'circle', knob = 1, edge = 0.17 } = o;
  const base = y - steps * 0.13;
  for (let i = 0; i < steps; i++) {
    const more = (steps - i) * 0.16;
    box(ctx, x - w / 2 - edge - more, y - (i + 1) * 0.13, w + edge * 2 + more * 2, 0.14, 0.03, dark('#b7ab98', i * 0.06), 0.05);
  }
  shape(ctx, () => opening(ctx, x - w / 2 - edge, base - h - edge, w + edge * 2, h + edge, top), gradient(ctx, x - w, 0, x + w, 0, light(frame, 0.2), frame, dark(frame, 0.25)), 0.06);
  clipped(ctx, () => opening(ctx, x - w / 2, base - h, w, h, top), () => {
    ctx.fillStyle = gradient(ctx, x - w / 2, 0, x + w / 2, 0, light(color, 0.14), color, dark(color, 0.22));
    ctx.fillRect(x - w / 2, base - h, w, h);
    ctx.fillStyle = 'rgba(28,18,54,0.4)';
    for (let d = 0.24; d < w; d += 0.24) ctx.fillRect(x - w / 2 + d, base - h, 0.03, h);
    ctx.fillStyle = 'rgba(42,20,40,0.35)';
    ctx.fillRect(x - w / 2, base - h, w, 0.14);
    ctx.fillRect(x - w / 2, base - h, 0.07, h);
  });
  shape(ctx, () => opening(ctx, x - w / 2, base - h, w, h, top), null, 0.05);
  // Iron hinges
  for (const d of [0.32, h - Math.min(0.75, h * 0.36)]) {
    const s = -knob;
    stroke(ctx, [x + (s * w) / 2, base - d, x + s * (w / 2 - w * 0.55), base - d], INK, 0.075);
    disc(ctx, x + s * (w / 2 - w * 0.55), base - d, 0.055, INK, 0);
  }
  if (glass) {
    const s = w * 0.46;
    pane(ctx, x - s / 2, base - h * 0.78, s, s * (glass === 'circle' ? 1 : 1.25), { top: glass, frame: dark(color, 0.3), bars: [2, 2], sill: false, edge: 0.06 });
  }
  disc(ctx, x + knob * w * 0.36, base - h * 0.42, 0.07, GOLD, 0.035);
  return base;
}

/** A sign flat against the house, with golden letters. o: color, fill, size, font, r */
export function board(ctx, s, x, y, w, h, o = {}) {
  const color = o.color || '#3b2a5c';
  box(ctx, x - w / 2 + 0.05, y - h / 2 + 0.07, w, h, 0.1, 'rgba(20,10,36,0.45)', 0);
  box(ctx, x - w / 2, y - h / 2, w, h, o.r ?? 0.1, gradient(ctx, 0, y - h / 2, 0, y + h / 2, light(color, 0.2), color, dark(color, 0.25)), 0.06);
  shape(ctx, () => rounded(ctx, x - w / 2 + 0.07, y - h / 2 + 0.07, w - 0.14, h - 0.14, (o.r ?? 0.1) * 0.8), null, 0.028, o.trim || GOLD);
  let size = o.size || h * 0.56;
  size = Math.min(size, (size * (w - h * 0.62)) / measure(ctx, s, size, o)); // the letters stay inside the edge
  golden(ctx, s, x, y + size * 0.05, size, o);
}

/** Letters of gold (or o.fill: [top, bottom]) with an ink edge */
export function golden(ctx, s, x, y, size, o = {}) {
  const [a, b] = o.fill || ['#fff3b0', '#f0a92c'];
  letters(ctx, s, x + size * 0.04, y + size * 0.07, size, { ...o, fill: 'rgba(20,10,36,0.6)', edge: 'rgba(20,10,36,0.6)' });
  ctx.save();
  ctx.translate(x, y);
  letters(ctx, s, 0, 0, size, { ...o, edge: INK, line: 0.16, fill: mixed(a, b) });
  ctx.restore();
}

const mixed = (a, b) => (a === b ? a : light(b, 0.35));

/** Letters on a ribbon that is curved like a smile (r > 0: bent down at the ends) */
export function ribbon(ctx, s, x, y, w, h, color, size) {
  const r = w * 1.5;
  const a = w / r / 2;
  const cy = y + r;
  const edge = (k) => {
    ctx.arc(x, cy, r + h / 2, -Math.PI / 2 - k, -Math.PI / 2 + k);
    ctx.arc(x, cy, r - h / 2, -Math.PI / 2 + k, -Math.PI / 2 - k, true);
    ctx.closePath();
  };
  // The ends, folded behind it
  for (const side of [-1, 1]) {
    at(ctx, x + Math.sin(side * a) * r, cy - Math.cos(side * a) * r, () => {
      poly(ctx, [side * -0.12, -h * 0.22, side * 0.5, -h * 0.22, side * 0.32, h * 0.28, side * 0.5, h * 0.78, side * -0.12, h * 0.78], dark(color, 0.38), 0.055);
    }, side * a);
  }
  shape(ctx, () => edge(a + 0.02), gradient(ctx, x, y - h, x, y + h * 1.4, light(color, 0.25), color, dark(color, 0.18)), 0.06);
  arched(ctx, s, x, cy, r - size * 0.04, size, { edge: INK, line: 0.16, fill: '#fff3c4' });
}

/** A sign that hangs from an iron arm and swings a little. draw(ctx) draws the picture around (0, 0), about 0.8 wide */
export function hanging(ctx, x, y, side, time, draw, { color = '#3b2a5c', seed = 0, size = 1 } = {}) {
  const reach = 0.95 * size;
  stroke(ctx, [x, y, x + side * reach * 1.12, y], INK, 0.09);
  ctx.beginPath();
  ctx.moveTo(x, y + 0.42 * size);
  ctx.quadraticCurveTo(x + side * 0.1, y + 0.05, x + side * reach * 0.6, y);
  ctx.lineWidth = 0.055;
  ctx.strokeStyle = INK;
  ctx.stroke();
  disc(ctx, x + side * reach * 1.14, y, 0.07, GOLD, 0.03);
  at(ctx, x + side * reach * 0.62, y, () => {
    for (const d of [-0.24, 0.24]) stroke(ctx, [d, 0, d, 0.2], INK, 0.035);
    box(ctx, -0.46, 0.18, 0.92, 0.92, 0.18, gradient(ctx, 0, 0.18, 0, 1.1, light(color, 0.18), dark(color, 0.18)), 0.06);
    shape(ctx, () => rounded(ctx, -0.4, 0.24, 0.8, 0.8, 0.13), null, 0.025, GOLD);
    at(ctx, 0, 0.64, () => draw(ctx));
  }, Math.sin(time * 1.3 + seed) * 0.05, size);
}

/** A small lantern on a wall or a chain */
export function lantern(ctx, x, y, s, time, seed = 0, color = '#ffb52e') {
  const on = 0.85 + Math.sin(time * 7 + seed * 5) * 0.08;
  glow(ctx, x, y + s * 0.55, s * 3.6, color, 0.5 * on);
  poly(ctx, [x - s * 0.34, y + s * 0.2, x + s * 0.34, y + s * 0.2, x + s * 0.25, y + s * 0.95, x - s * 0.25, y + s * 0.95], '#ffe9a0', 0.04);
  flame(ctx, x, y + s * 0.88, s * 0.5, time, seed, color);
  stroke(ctx, [x, y + s * 0.2, x, y + s * 0.95], alpha(INK, 0.5), 0.02);
  poly(ctx, [x - s * 0.44, y + s * 0.22, x + s * 0.44, y + s * 0.22, x + s * 0.12, y - s * 0.12, x - s * 0.12, y - s * 0.12], '#4a3a55', 0.04);
  box(ctx, x - s * 0.32, y + s * 0.93, s * 0.64, s * 0.12, 0.02, '#4a3a55', 0.035);
}

const WAX = '#f6e3b4';

/** A street lamp of the Kaarslichtsteeg without its flame: a giant candle on an iron foot; (x, y) is its foot. Returns the wick */
export function candlePost(ctx, x, y, s = 1, wax = WAX) {
  at(ctx, x, y, () => {
    oval(ctx, 0.12, 0.02, 0.6, 0.13, 'rgba(20,10,36,0.4)', 0);
    poly(ctx, [-0.34, 0, 0.34, 0, 0.2, -0.16, -0.2, -0.16], '#4a4458', 0.05);
    box(ctx, -0.07, -0.98, 0.14, 0.86, 0.04, gradient(ctx, -0.07, 0, 0.07, 0, '#6e6780', '#3c364a'), 0.05);
    disc(ctx, 0, -0.55, 0.11, '#5b5470', 0.045);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 0.05, -0.64);
      ctx.quadraticCurveTo(side * 0.36, -0.62, side * 0.32, -0.92);
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    poly(ctx, [-0.42, -1.08, 0.42, -1.08, 0.24, -0.94, -0.24, -0.94], '#6e6780', 0.05);
    // The candle, with wax that ran down
    shape(ctx, () => {
      ctx.moveTo(-0.24, -1.08);
      ctx.lineTo(-0.23, -2.3);
      ctx.quadraticCurveTo(-0.12, -2.42, 0.02, -2.34);
      ctx.quadraticCurveTo(0.14, -2.44, 0.23, -2.26);
      ctx.lineTo(0.24, -1.08);
      ctx.closePath();
    }, gradient(ctx, -0.24, 0, 0.24, 0, light(wax, 0.4), wax, dark(wax, 0.28)), 0.055);
    for (const [dx, y0, long, w] of [[-0.23, -2.26, 0.62, 0.07], [-0.08, -2.33, 0.36, 0.06], [0.13, -2.33, 0.78, 0.075], [0.23, -2.2, 0.3, 0.06]]) {
      shape(ctx, () => {
        ctx.moveTo(dx - w, y0);
        ctx.quadraticCurveTo(dx - w * 0.5, y0 + long * 0.6, dx - w * 0.9, y0 + long);
        ctx.arc(dx, y0 + long, w * 0.9, Math.PI, 0, true);
        ctx.quadraticCurveTo(dx + w * 0.5, y0 + long * 0.6, dx + w, y0);
        ctx.closePath();
      }, light(wax, 0.35), 0.032);
    }
    // The flame shines through the top of it
    ctx.fillStyle = gradient(ctx, 0, -2.36, 0, -1.7, 'rgba(255,170,60,0.75)', 'rgba(255,190,90,0)');
    ctx.fillRect(-0.21, -2.3, 0.42, 0.6);
    stroke(ctx, [0, -2.34, 0.01, -2.46], INK, 0.045);
  }, 0, s);
  return { x: x + 0.01 * s, y: y - 2.42 * s };
}
