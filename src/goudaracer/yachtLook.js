/**
 * What the superyacht looks like. Everything on it is drawn through its hull (yachtHull.js), so the pool, the helipad and
 * the windows are squeezed and wobble along with it.
 */

import { straightHull, halfWidth, LENGTH, BEAM } from './yachtHull.js';
import { drawJetSki } from './jetskiLook.js';
import { drawHelicopter } from './helicopterLook.js';
import { drawWalker } from './figures.js';

const INK = '#2a2230';
const WHITE = '#fbfcff';
const TEAK = '#d9a566';
const GLASS = '#23405e';
const NAME = 'KAASKONINGIN';
export const MODEL = 0.135; // size of the model in the garage

/** Points (s, side) of a shape, close together so that it bends along with the hull */
function dense(corners) {
  const out = [];
  corners.forEach(([s, y], i) => {
    const [s1, y1] = corners[(i + 1) % corners.length];
    const n = Math.max(1, Math.ceil(Math.hypot(s1 - s, y1 - y) / 1.5));
    for (let k = 0; k < n; k++) out.push([s + ((s1 - s) * k) / n, y + ((y1 - y) * k) / n]);
  });
  return out;
}

/** From s0 to s1 and just as wide to both sides, with round corners */
function deck(s0, s1, half, round = 1.2, mid = 0) {
  const corners = [];
  for (const [cs, cy, from] of [[s1 - round, mid + half - round, 0], [s0 + round, mid + half - round, 1], [s0 + round, mid - half + round, 2], [s1 - round, mid - half + round, 3]]) {
    for (let k = 0; k <= 4; k++) {
      const a = ((from + k / 4) * Math.PI) / 2;
      corners.push([cs + Math.cos(a) * round, cy + Math.sin(a) * round]);
    }
  }
  return dense(corners);
}

const circle = (s, y, r) => Array.from({ length: 22 }, (_, i) => [s + Math.cos((i * Math.PI) / 11) * r, y + Math.sin((i * Math.PI) / 11) * r]);

/** Along the edge of the hull, this many metres inside it (or outside it, below 0) */
function edge(s0, s1, inset) {
  const star = [];
  for (let s = s0; s <= s1 + 0.01; s += 1) star.push([s, Math.max(0.05, halfWidth(s) - inset)]);
  return [...star, ...star.map(([s, y]) => [s, -y]).reverse()];
}

const HULL = edge(0, LENGTH, 0);
const FOAM = edge(0, LENGTH, -0.75);
const LINES = [-1, 1].map((side) => Array.from({ length: LENGTH - 8 }, (_, i) => [i + 5, side * (halfWidth(i + 5) - 0.55)]));
const FOREDECK = edge(3, 19, 0.95);
const PLANKS = [-3, -2, -1, 0, 1, 2, 3].map((y) => [y, Array.from({ length: 17 }, (_, i) => [i + 3, y]).filter(([s]) => halfWidth(s) - 1.1 > Math.abs(y))]);
const AFTDECK = edge(47, LENGTH - 0.6, 0.7);
const DECKS = [deck(18.5, 49, 4.5, 2.4), deck(21, 45, 3.7, 2), deck(25, 42, 2.8, 1.6)];
const BRIDGE = dense([[21.3, -2.7], [20.9, 0], [21.3, 2.7], [23.2, 3.1], [22.8, 0], [23.2, -3.1]]);
const WINDOWS = [];
for (let s = 24.4; s < 42; s += 3) for (const side of [-1, 1]) WINDOWS.push(deck(s, s + 2.2, 0.28, 0.2, side * 3.25));
for (let s = 22; s < 46; s += 3.4) for (const side of [-1, 1]) WINDOWS.push(deck(s, s + 2.6, 0.24, 0.18, side * 4.08));
export const PAD = 12.4; // metres behind the tip
const HELIPAD = circle(PAD, 0, 3.5);
const H = [[[11, -1.3], [13.8, -1.3]], [[11, 1.3], [13.8, 1.3]], [[12.4, -1.3], [12.4, 1.3]]];
const TUB = circle(39.4, 0, 1.55);
const POOL = deck(50.4, 57.2, 2.5, 1);
const LOUNGERS = [[51.6, -4], [54.2, -3.9], [51.6, 4], [54.2, 3.9]];
const TOWELS = ['#ff6fae', '#ffd23f', '#46b84f', '#3586e8'];

function trace(ctx, hull, points, closed = true) {
  ctx.beginPath();
  points.forEach(([s, y], i) => {
    const [px, py] = hull.at(s, y);
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  });
  if (closed) ctx.closePath();
}

/** The slices that are under a bridge (or that are not) as a path, wide enough for everything on them */
function traceSlices(ctx, hull, under) {
  ctx.beginPath();
  const { slices } = hull;
  for (let i = 0; i < slices.length - 1; i++) {
    const a = slices[i];
    const b = slices[i + 1];
    if ((a.under && b.under) !== under) continue;
    const w = BEAM;
    // A little longer at both ends, so there is no seam between two slices
    const ex = (a.x - b.x) * (i ? 0.02 : 2);
    const ey = (a.y - b.y) * (i ? 0.02 : 2);
    const ox = (b.x - a.x) * (i < slices.length - 2 ? 0.02 : 3);
    const oy = (b.y - a.y) * (i < slices.length - 2 ? 0.02 : 3);
    ctx.moveTo(a.x + a.nx * w + ex, a.y + a.ny * w + ey);
    ctx.lineTo(b.x + b.nx * w + ox, b.y + b.ny * w + oy);
    ctx.lineTo(b.x - b.nx * w + ox, b.y - b.ny * w + oy);
    ctx.lineTo(a.x - a.nx * w + ex, a.y - a.ny * w + ey);
    ctx.closePath();
  }
}

/** The whole yacht. jetski and helicopter: are they on board; speed: for the foam */
export function drawYacht(ctx, hull, { time = 0, speed = 0, jetski = true, helicopter = true, flag = '#ff8a1f' } = {}) {
  const under = hull.slices.some((a, i) => a.under && hull.slices[i + 1]?.under);
  if (under) {
    // Seen through the bridge
    ctx.save();
    traceSlices(ctx, hull, true);
    ctx.clip();
    ctx.globalAlpha = 0.45;
    trace(ctx, hull, HULL);
    ctx.fillStyle = WHITE;
    ctx.fill();
    ctx.lineWidth = 0.35;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    traceSlices(ctx, hull, false);
    ctx.clip();
  }
  paint(ctx, hull, time, speed, jetski, helicopter, flag);
  if (under) ctx.restore();
}

function paint(ctx, hull, time, speed, jetski, helicopter, flag) {
  const v = Math.min(1, Math.abs(speed) / 12);
  const fill = (points, color, line = 0.18) => {
    trace(ctx, hull, points);
    ctx.fillStyle = color;
    ctx.fill();
    if (!line) return;
    ctx.lineWidth = line;
    ctx.strokeStyle = INK;
    ctx.stroke();
  };
  const spot = (s, y, draw) => {
    const [x, py] = hull.at(s, y);
    const { angle, size } = hull.frameAt(s);
    ctx.save();
    ctx.translate(x, py);
    ctx.rotate(angle);
    ctx.scale(1, size);
    draw();
    ctx.restore();
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Foam all around, more of it at speed, and bubbles behind the engines
  fill(FOAM, `rgba(240,252,255,${0.35 + v * 0.4})`, 0);
  if (v > 0.05) {
    ctx.fillStyle = 'rgba(240,252,255,0.9)';
    spot(LENGTH, 0, () => {
      for (let i = 0; i < 26; i++) {
        const k = (time * 0.9 + i / 26) % 1;
        ctx.beginPath();
        ctx.arc(-0.4 - k * 13 * v, Math.sin(i * 2.4) * (3.4 + k * 1.6), 1.05 * (1 - k) + 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.strokeStyle = 'rgba(240,252,255,0.9)';
    ctx.lineWidth = 0.55;
    const { freeLeft, freeRight } = hull.slices[4];
    spot(0, 0, () => {
      for (const side of [-1, 1]) {
        // Not onto the bank
        const wide = Math.min(4.4 + 2.4 * v, side < 0 ? freeLeft : freeRight);
        ctx.beginPath();
        ctx.moveTo(0.9, 0);
        ctx.quadraticCurveTo(-2.5, side * wide * 0.36, -6 - 4 * v, side * wide);
        ctx.stroke();
      }
    });
  }
  // The hull, with a blue line around it
  fill(HULL, WHITE, 0.32);
  ctx.lineWidth = 0.38;
  ctx.strokeStyle = '#1f4fbf';
  for (const line of LINES) {
    trace(ctx, hull, line, false);
    ctx.stroke();
  }
  // Wooden decks in front and behind
  fill(FOREDECK, TEAK);
  fill(AFTDECK, TEAK);
  ctx.lineWidth = 0.07;
  ctx.strokeStyle = 'rgba(110,70,30,0.55)';
  for (const [, plank] of PLANKS) {
    trace(ctx, hull, plank, false);
    ctx.stroke();
  }
  // The helipad
  fill(HELIPAD, '#4c5a66', 0.2);
  trace(ctx, hull, HELIPAD.map(([s, y]) => [12.4 + (s - 12.4) * 0.84, y * 0.84]));
  ctx.lineWidth = 0.24;
  ctx.strokeStyle = '#ffd23f';
  ctx.stroke();
  ctx.lineWidth = 0.55;
  ctx.strokeStyle = '#ffffff';
  for (const [a, b] of H) {
    trace(ctx, hull, [a, b], false);
    ctx.stroke();
  }
  if (helicopter) spot(PAD, 0, () => drawHelicopter(ctx, { time }));
  // The pool, with light on the water, and sunbathers around it
  fill(POOL, '#ffffff');
  fill(POOL.map(([s, y]) => [53.8 + (s - 53.8) * 0.89, y * 0.84]), '#39c6ee', 0.12);
  ctx.lineWidth = 0.14;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  for (const y of [-1.2, 0, 1.2]) {
    trace(ctx, hull, Array.from({ length: 10 }, (_, i) => [51.6 + i * 0.5, y + Math.sin(i * 1.5 + time * 2 + y) * 0.22]), false);
    ctx.stroke();
  }
  LOUNGERS.forEach(([s, y], i) => {
    fill(deck(s - 0.9, s + 0.9, 0.42, 0.2, y), TOWELS[i], 0.12);
    if (i === 1 || i === 2) {
      spot(s, y, () => {
        ctx.scale(1.7, 1.7);
        drawWalker(ctx, { shirt: i === 1 ? '#b05ce8' : '#e8443a', hair: i === 1 ? '#e8b04a' : '#3b2414', longHair: i === 1 });
      });
    }
  });
  // Three storeys, each a bit smaller, with windows
  DECKS.forEach((points, i) => {
    fill(points.map(([s, y]) => [s + 0.35, y]), 'rgba(30,40,60,0.28)', 0);
    fill(points, ['#eef2f8', '#f7f9fd', WHITE][i]);
    if (i === 1) {
      fill(BRIDGE, GLASS, 0.14);
      for (const w of WINDOWS) fill(w, GLASS, 0);
    }
  });
  // On the roof: a hot tub with bubbles, the radar, domes, and its name
  fill(TUB, TEAK, 0.14);
  fill(TUB.map(([s, y]) => [39.4 + (s - 39.4) * 0.78, y * 0.78]), '#6fdcf5', 0.1);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 7; i++) {
    const [x, y] = hull.at(39.4 + Math.sin(i * 2.4 + time) * 0.8, Math.cos(i * 1.7 + time * 1.3) * 0.8);
    ctx.beginPath();
    ctx.arc(x, y, 0.13 + 0.07 * Math.sin(time * 5 + i), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const y of [-1.7, 1.7]) fill(circle(26.9, y, 0.7), '#ffffff', 0.13);
  spot(26.9, 0, () => {
    ctx.rotate(time * 1.6);
    ctx.fillStyle = INK;
    ctx.fillRect(-0.2, -1.25, 0.4, 2.5);
    ctx.fillStyle = '#e8443a';
    ctx.fillRect(-0.12, -1.15, 0.24, 2.3);
  });
  [...NAME].forEach((letter, i) => spot(36.8 - i * 0.78, 0, () => {
    ctx.font = '900 1.05px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1f4fbf';
    ctx.fillText(letter, 0, 0);
  }));
  // The flag at the stern, and the jet ski on its platform
  if (jetski) {
    spot(59.6, 0, () => {
      ctx.rotate(-Math.PI / 2);
      drawJetSki(ctx, { dry: true });
    });
  }
  spot(LENGTH - 0.6, 3.2, () => {
    for (const [k, color] of [[0, flag], [1, '#ffffff'], [2, flag]]) {
      ctx.fillStyle = color;
      ctx.fillRect(-1.5, -0.6 + k * 0.4 + Math.sin(time * 5) * 0.06, 1.5, 0.4);
    }
    ctx.lineWidth = 0.1;
    ctx.strokeStyle = INK;
    ctx.strokeRect(-1.5, -0.6 + Math.sin(time * 5) * 0.06, 1.5, 1.2);
  });
}

let model = null;
/** The model of the yacht on a stand, for in the garage; ctx is in metres with the middle of it at (0, 0), facing +x */
export function drawYachtModel(ctx, { time = 0 } = {}) {
  model ||= straightHull();
  ctx.fillStyle = '#8a5a2e';
  for (const x of [-2.4, 2]) ctx.fillRect(x, -1, 0.5, 2);
  ctx.scale(MODEL, MODEL);
  ctx.translate(LENGTH / 2, 0);
  drawYacht(ctx, model, { time });
}
