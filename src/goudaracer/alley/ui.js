/**
 * What the scenes of the Kaarslichtsteeg have in common: parchment, buttons, speech bubbles, your purse with dukaten and the
 * letter from school. All in units (brush.js); a scene works out itself how large those are on the screen.
 */

import { INK, SANS, at, box, clamp, dark, disc, glow, gradient, letters, light, measure, oval, poly, rng, rounded, shape, stroke, wrap } from './brush.js';
import { GOLD } from './parts.js';
import { LIST, owns } from './goods.js';
import { coin, drawWare } from './wares.js';

export const PAPER = '#fbeecb';
const PAPER_LOW = '#e6c88e';

/** Is (x, y) on this rectangle? more: how far beside it still counts, for small fingers */
export const hit = (r, x, y, more = 0) => !!r && x >= r.x - more && x <= r.x + r.w + more && y >= r.y - more && y <= r.y + r.h + more;

const kept = new Map();
/** wrap() that remembers the answer: texts are drawn every frame */
export function lines(ctx, text, width, size, o) {
  const key = `${width.toFixed(2)}|${size.toFixed(3)}|${o?.font || ''}${o?.weight || ''}|${text}`;
  let found = kept.get(key);
  if (!found) {
    if (kept.size > 400) kept.clear();
    found = wrap(ctx, text, width, size, o);
    kept.set(key, found);
  }
  return found;
}

/** Text in lines under each other; y is the middle of the first one. Returns y of the line after the last */
export function paragraph(ctx, text, x, y, width, size, o = {}) {
  const step = size * (o.step || 1.28);
  for (const line of lines(ctx, text, width, size, o)) {
    letters(ctx, line, x, y, size, o);
    y += step;
  }
  return y;
}

/** A sheet of old paper with an uneven edge and golden corners */
export function parchment(ctx, x, y, w, h, { seed = 3, corners = true, line = 0.055 } = {}) {
  const r = rng(seed);
  const edge = () => {
    const n = (len) => Math.max(3, Math.round(len / 0.55));
    const pts = [];
    const side = (x0, y0, x1, y1) => {
      const k = n(Math.hypot(x1 - x0, y1 - y0));
      for (let i = 0; i < k; i++) pts.push(x0 + ((x1 - x0) * i) / k + (r() - 0.5) * 0.07, y0 + ((y1 - y0) * i) / k + (r() - 0.5) * 0.07);
    };
    side(x, y, x + w, y);
    side(x + w, y, x + w, y + h);
    side(x + w, y + h, x, y + h);
    side(x, y + h, x, y);
    ctx.moveTo((pts[0] + pts[2]) / 2, (pts[1] + pts[3]) / 2);
    for (let i = 2; i <= pts.length; i += 2) {
      const a = i % pts.length;
      const b = (i + 2) % pts.length;
      ctx.quadraticCurveTo(pts[a], pts[a + 1], (pts[a] + pts[b]) / 2, (pts[a + 1] + pts[b + 1]) / 2);
    }
    ctx.closePath();
  };
  box(ctx, x + 0.07, y + 0.12, w, h, 0.15, 'rgba(20,10,36,0.42)', 0);
  shape(ctx, edge, gradient(ctx, x, y, x + w * 0.3, y + h, '#fff7de', PAPER, PAPER_LOW), line);
  for (let i = 0; i < 5; i++) oval(ctx, x + w * (0.1 + r() * 0.8), y + h * (0.1 + r() * 0.8), 0.12 + r() * 0.3, 0.08 + r() * 0.2, 'rgba(190,140,70,0.09)', 0, r() * 3);
  if (!corners) return;
  const m = 0.16;
  shape(ctx, () => rounded(ctx, x + m, y + m, w - m * 2, h - m * 2, 0.12), null, 0.022, 'rgba(160,104,40,0.6)');
  for (const [cx, cy] of [[x + m, y + m], [x + w - m, y + m], [x + m, y + h - m], [x + w - m, y + h - m]]) {
    disc(ctx, cx, cy, 0.085, GOLD, 0.026);
    disc(ctx, cx, cy, 0.03, '#8a5418', 0);
  }
}

/**
 * A button. b: { x, y, w, h }, the place it can be tapped too. o: color, down (is it being pressed), off (it does nothing now),
 * price (shows a dukaat), size, icon(ctx) (drawn left of the label, 1 unit = the height of the button)
 */
export function button(ctx, b, label, o = {}) {
  const color = o.off ? '#8f8798' : o.color || '#2f8f4a';
  const deep = Math.min(0.12, b.h * 0.12);
  const push = o.down ? deep * 0.8 : 0;
  const r = Math.min(b.h * 0.34, 0.34);
  box(ctx, b.x, b.y + deep, b.w, b.h, r, dark(color, 0.45), 0.05);
  box(ctx, b.x, b.y + push, b.w, b.h, r, gradient(ctx, 0, b.y, 0, b.y + b.h, light(color, 0.32), color, dark(color, 0.12)), 0.05);
  box(ctx, b.x + r * 0.5, b.y + push + b.h * 0.09, b.w - r, b.h * 0.2, b.h * 0.1, 'rgba(255,255,255,0.2)', 0);
  const font = { font: SANS, weight: 800 };
  let size = o.size || Math.min(0.42, b.h * 0.42);
  const beside = (k) => (o.price === undefined ? 0 : k * (1.7 + String(o.price).length * 0.62)) + (o.icon ? b.h * 0.8 : 0);
  size *= Math.min(1, (b.w - b.h * 0.5) / (measure(ctx, label, size, font) + beside(size)));
  const extra = beside(size);
  const w = measure(ctx, label, size, font);
  let x = b.x + b.w / 2 - (w + extra) / 2;
  const y = b.y + push + b.h / 2;
  if (o.icon) {
    at(ctx, x + b.h * 0.34, y, () => o.icon(ctx), 0, b.h * 0.7);
    x += b.h * 0.8;
  }
  letters(ctx, label, x + w / 2, y + size * 0.04, size, { ...font, fill: o.ink || '#ffffff', edge: o.ink ? null : 'rgba(20,10,36,0.45)', line: 0.12 });
  if (o.price !== undefined) {
    letters(ctx, String(o.price), x + w + size * 0.35, y + size * 0.04, size, { ...font, align: 'left', fill: '#fff3b0', edge: 'rgba(20,10,36,0.45)', line: 0.12 });
    coin(ctx, b.x + b.w / 2 + (w + extra) / 2 - size * 0.55, y, size * 0.55);
  }
}

/**
 * A speech bubble whose tail points to (x, y). o: width (at most), size, minX and maxX (it stays between those), side (-1: the tail
 * goes to the left, to someone who stands there), rise (then: how much of it is above the tail, 0 to 1), under (it hangs below the
 * point), show (0 to 1: it grows)
 */
export function bubble(ctx, text, x, y, o = {}) {
  const size = o.size || 0.3;
  const font = { font: SANS, weight: 700 };
  const rows = lines(ctx, text, o.width || 4, size, font);
  const w = Math.max(...rows.map((r) => measure(ctx, r, size, font))) + size * 1.3;
  const h = rows.length * size * 1.25 + size * 0.95;
  const tail = o.tail ?? size * 1.1;
  const cx = clamp(x, (o.minX ?? -Infinity) + w / 2, (o.maxX ?? Infinity) - w / 2);
  const show = o.show ?? 1;
  const side = o.side || 0;
  const bx = side ? (side < 0 ? x + tail : x - tail - w) : cx - w / 2;
  const by = side ? y - h * (o.rise ?? 0.4) : o.under ? y + tail : y - tail - h;
  at(ctx, x, y, () => {
    ctx.translate(-x, -y);
    const path = () => {
      const r = Math.min(size * 0.75, h / 2);
      rounded(ctx, bx, by, w, h, r);
    };
    const point = () => {
      const k = size * 0.42;
      if (side) {
        const ex = side < 0 ? bx : bx + w;
        ctx.moveTo(ex, y - k);
        ctx.lineTo(x, y + k * 0.3);
        ctx.lineTo(ex, y + k);
      } else {
        const ey = o.under ? by : by + h;
        const tx = clamp(x, bx + size, bx + w - size);
        ctx.moveTo(tx - k, ey);
        ctx.lineTo(x, y);
        ctx.lineTo(tx + k, ey);
      }
    };
    shape(ctx, () => {
      path();
      ctx.closePath();
    }, null, size * 0.32);
    shape(ctx, point, null, size * 0.32);
    shape(ctx, path, '#ffffff', 0);
    shape(ctx, point, '#ffffff', 0);
    rows.forEach((row, i) => letters(ctx, row, bx + w / 2, by + size * 1.08 + i * size * 1.25, size, { ...font, fill: INK }));
  }, 0, show);
  return { x: bx, y: by, w, h };
}

/** Your purse, with its right top corner at (x, y): a little leather bag and how many dukaten are in it. bump: 0 to 1, it jumps */
export function drawPurse(ctx, x, y, n, { bump = 0, time = 0, s = 1 } = {}) {
  at(ctx, x, y, () => {
    const label = String(n);
    const w = 1.28 + label.length * 0.27;
    box(ctx, -w, 0, w, 0.74, 0.37, 'rgba(24,12,44,0.78)', 0.03, GOLD);
    at(ctx, -w + 0.46, 0.38, () => {
      // The bag, tied with a string
      shape(ctx, () => {
        ctx.moveTo(-0.13, -0.2);
        ctx.bezierCurveTo(-0.52, 0.05, -0.4, 0.4, 0, 0.4);
        ctx.bezierCurveTo(0.4, 0.4, 0.52, 0.05, 0.13, -0.2);
        ctx.closePath();
      }, gradient(ctx, -0.35, 0, 0.35, 0, '#c98a5a', '#9a5c34', '#6b3a22'), 0.045);
      for (const [cx, cy, r] of [[-0.12, -0.27, 0.12], [0.1, -0.29, 0.13], [0, -0.35, 0.12]]) coin(ctx, cx, cy, r, 0.3);
      poly(ctx, [-0.2, -0.32, -0.13, -0.18, 0.13, -0.18, 0.22, -0.3, 0.1, -0.24, 0, -0.29, -0.1, -0.23], '#b0764a', 0.035);
      stroke(ctx, [-0.14, -0.18, 0.14, -0.18], '#e8c060', 0.05);
      stroke(ctx, [0.13, -0.17, 0.22, -0.02], '#e8c060', 0.03);
    }, Math.sin(time * 14) * 0.12 * bump, 0.86 + bump * 0.25);
    letters(ctx, label, -0.22, 0.4, 0.46, { font: SANS, align: 'right', fill: '#ffe9a0', edge: INK, line: 0.14 });
  }, 0, s);
}

/** The letter from school, small: what you have is there in colour, with a tick. (x, y): right top corner. Returns its place */
export function drawList(ctx, x, y, progress, { time = 0, s = 1, fresh = null } = {}) {
  const size = 0.62;
  const w = 0.36 + LIST.length * size;
  at(ctx, x, y, () => {
    parchment(ctx, -w, 0, w, 0.98, { seed: 11, corners: false, line: 0.035 });
    LIST.forEach((item, i) => {
      const cx = -w + 0.18 + size * (i + 0.5);
      const have = owns(progress, item.id);
      const jump = fresh?.id === item.id ? Math.max(0, 1 - fresh.t) : 0;
      const id = have ? progress.magic.filter((m) => m === item.id || m.startsWith(`${item.id}-`)).pop() : item.id;
      ctx.save();
      if (!have) ctx.globalAlpha *= 0.3;
      if (jump) glow(ctx, cx, 0.48, 0.9 * jump, '#ffe27a', jump);
      at(ctx, cx, 0.49, () => drawWare(ctx, id, have ? time : 0), jump * Math.sin(time * 16) * 0.3, 0.52 * (1 + jump * 0.5));
      ctx.restore();
      if (have) {
        disc(ctx, cx + 0.17, 0.78, 0.13, '#2f9f4a', 0.025);
        stroke(ctx, [cx + 0.11, 0.78, cx + 0.16, 0.83, cx + 0.24, 0.72], '#ffffff', 0.04);
      }
    });
  }, 0, s);
  return { x: x - w * s, y, w: w * s, h: s };
}
