/**
 * The brush for the Kaarslichtsteeg: shapes with an ink edge, materials (bricks, planks, roof tiles, wax) and light.
 * Everything is drawn in units of about a metre, y down, with the street at y = 0. What looks random (a crooked
 * brick) comes from rng(seed), so it is the same every time.
 */

export const INK = '#2a2230';
export const SERIF = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
export const SANS = 'system-ui, sans-serif';
const TAU = Math.PI * 2;

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => k * k * (3 - 2 * k);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Numbers from 0 to 1 that are the same every time for the same seed */
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Colours ----------

const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Between two colours (#rrggbb): k = 0 is a, 1 is b */
export function mix(a, b, k) {
  const x = parts(a);
  const y = parts(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
}

export const light = (c, k) => mix(c, '#fff6dc', k);
export const dark = (c, k) => mix(c, '#1c1236', k);
export function alpha(c, a) {
  const [r, g, b] = parts(c);
  return `rgba(${r},${g},${b},${a})`;
}

export function gradient(ctx, x0, y0, x1, y1, ...stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => (Array.isArray(c) ? g.addColorStop(c[0], c[1]) : g.addColorStop(i / (stops.length - 1), c)));
  return g;
}

// ---------- Shapes ----------

/** Fills and outlines whatever draw() puts in the path */
export function shape(ctx, draw, fill, line = 0.06, edge = INK) {
  ctx.beginPath();
  draw();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (line) {
    ctx.lineWidth = line;
    ctx.strokeStyle = edge;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

/** A path along points [x, y, x, y, ...] */
export function trace(ctx, pts, close = true) {
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  if (close) ctx.closePath();
}

export const poly = (ctx, pts, fill, line, edge) => shape(ctx, () => trace(ctx, pts), fill, line, edge);

/** A rectangle with round corners, in the path */
export function rounded(ctx, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

export const box = (ctx, x, y, w, h, r, fill, line, edge) => shape(ctx, () => rounded(ctx, x, y, w, h, r), fill, line, edge);
export const disc = (ctx, x, y, r, fill, line, edge) => shape(ctx, () => ctx.arc(x, y, Math.max(0, r), 0, TAU), fill, line, edge);
export const oval = (ctx, x, y, rx, ry, fill, line, turn = 0, edge = INK) => shape(ctx, () => ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, TAU), fill, line, edge);

/** An open line along points */
export function stroke(ctx, pts, color, width) {
  ctx.beginPath();
  trace(ctx, pts, false);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** A thick line with an ink edge; draw() puts it in the path */
export function tube(ctx, draw, color, width, edge = 0.06) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [c, w] of [[INK, width + edge * 2], [color, width]]) {
    ctx.beginPath();
    draw();
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.stroke();
  }
}

export function star(ctx, x, y, r, points = 5, inner = 0.45, turn = -Math.PI / 2) {
  for (let i = 0; i < points * 2; i++) {
    const a = turn + (i * Math.PI) / points;
    const d = i % 2 ? r * inner : r;
    if (i) ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    else ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
}

/** Draws inside a path only */
export function clipped(ctx, path, draw) {
  ctx.save();
  ctx.beginPath();
  path();
  ctx.clip();
  draw();
  ctx.restore();
}

/** Draws at another place, turned and scaled */
export function at(ctx, x, y, draw, turn = 0, sx = 1, sy = sx) {
  ctx.save();
  ctx.translate(x, y);
  if (turn) ctx.rotate(turn);
  if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  draw();
  ctx.restore();
}

// ---------- Letters ----------

/** o: fill, edge (colour), font, weight, align, turn, line (width of the edge, as a share of the size) */
export function letters(ctx, s, x, y, size, o = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (o.turn) ctx.rotate(o.turn);
  // Small sizes are drawn large and scaled down: some browsers round the size of letters
  const k = size < 4 ? size / 40 : 1;
  const px = size / k;
  ctx.scale(k, k);
  ctx.font = `${o.weight || 800} ${px}px ${o.font || SERIF}`;
  ctx.textAlign = o.align || 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  if (o.edge) {
    ctx.lineWidth = px * (o.line ?? 0.2);
    ctx.strokeStyle = o.edge;
    ctx.strokeText(s, 0, 0);
  }
  ctx.fillStyle = o.fill || INK;
  ctx.fillText(s, 0, 0);
  ctx.restore();
}

/** How wide these letters are */
export function measure(ctx, s, size, o = {}) {
  ctx.save();
  ctx.font = `${o.weight || 800} 40px ${o.font || SERIF}`;
  const w = (ctx.measureText(s).width * size) / 40;
  ctx.restore();
  return w;
}

/** Breaks a text into lines that fit */
export function wrap(ctx, s, width, size, o) {
  const lines = [];
  for (const part of s.split('\n')) {
    let now = '';
    for (const word of part.split(' ')) {
      const next = now ? `${now} ${word}` : word;
      if (now && measure(ctx, next, size, o) > width) {
        lines.push(now);
        now = word;
      } else now = next;
    }
    lines.push(now);
  }
  return lines;
}

/** Letters along an arc: r is the radius, from the centre (x, y); the text is in the middle at the top */
export function arched(ctx, s, x, y, r, size, o = {}) {
  const w = measure(ctx, s, size, o) * (o.space || 1.06);
  let a = -w / r / 2;
  for (const c of s) {
    const cw = measure(ctx, c, size, o) * (o.space || 1.06);
    a += cw / r / 2;
    at(ctx, x + Math.sin(a) * r, y - Math.cos(a) * r, () => letters(ctx, c, 0, 0, size, o), a);
    a += cw / r / 2;
  }
}

// ---------- Light ----------

const GLOW = 128;
const glows = new Map();

function glowPicture(color) {
  let c = glows.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = GLOW;
  c.height = GLOW;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(GLOW / 2, GLOW / 2, 0, GLOW / 2, GLOW / 2, GLOW / 2);
  r.addColorStop(0, alpha(color, 1));
  r.addColorStop(0.18, alpha(color, 0.62));
  r.addColorStop(0.45, alpha(color, 0.2));
  r.addColorStop(0.75, alpha(color, 0.05));
  r.addColorStop(1, alpha(color, 0));
  g.fillStyle = r;
  g.fillRect(0, 0, GLOW, GLOW);
  glows.set(color, c);
  return c;
}

/** Light around something; add: brighter where lights come together */
export function glow(ctx, x, y, r, color, strength = 1, add = true) {
  if (strength <= 0 || r <= 0) return;
  const { globalAlpha, globalCompositeOperation } = ctx;
  if (add) ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = globalAlpha * Math.min(1, strength);
  ctx.drawImage(glowPicture(color), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = globalAlpha;
  ctx.globalCompositeOperation = globalCompositeOperation;
}

const clouds = new Map();

/** A soft puff of smoke or cloud: r is its radius, a how thick it is */
export function puff(ctx, x, y, r, color, a = 1) {
  if (a <= 0 || r <= 0) return;
  let c = clouds.get(color);
  if (!c) {
    c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const g = c.getContext('2d');
    const soft = g.createRadialGradient(42, 38, 0, 48, 48, 48);
    soft.addColorStop(0, alpha(light(color, 0.5), 0.95));
    soft.addColorStop(0.5, alpha(color, 0.8));
    soft.addColorStop(0.78, alpha(color, 0.34));
    soft.addColorStop(1, alpha(color, 0));
    g.fillStyle = soft;
    g.fillRect(0, 0, 96, 96);
    clouds.set(color, c);
  }
  const { globalAlpha } = ctx;
  ctx.globalAlpha = globalAlpha * Math.min(1, a);
  ctx.drawImage(c, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = globalAlpha;
}

/** A candle flame on its wick at (x, y); s is its height */
export function flame(ctx, x, y, s, time, seed = 0, color = '#ffb52e') {
  const sway = Math.sin(time * 5.3 + seed * 7) * 0.1 + Math.sin(time * 11 + seed * 3) * 0.05;
  const h = s * (0.94 + Math.sin(time * 9 + seed * 5) * 0.07);
  glow(ctx, x, y - h * 0.5, s * 3.2, color, 0.42 + Math.sin(time * 8 + seed) * 0.05);
  const drop = (k, fill) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - s * 0.42 * k, y - h * 0.1, x - s * 0.3 * k, y - h * 0.5 * k, x + sway * s, y - h * k);
    ctx.bezierCurveTo(x + s * 0.3 * k, y - h * 0.5 * k, x + s * 0.42 * k, y - h * 0.1, x, y);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  drop(1, color);
  drop(0.72, '#ffe27a');
  drop(0.42, '#fffbe6');
}

/** A star that twinkles: four points */
export function twinkle(ctx, x, y, r, color, a = 1) {
  if (r <= 0 || a <= 0) return;
  const { globalAlpha } = ctx;
  ctx.globalAlpha = globalAlpha * a;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = globalAlpha;
}

// ---------- Materials ----------

/** Rows of bricks over a rectangle: clip it to the wall first. o: h and w of a brick, old (how uneven, 0 to 1) */
export function bricks(ctx, x, y, w, h, color, r, o = {}) {
  const bh = o.h || 0.17;
  const bw = o.w || 0.44;
  const old = o.old ?? 0.6;
  ctx.fillStyle = dark(color, 0.34);
  ctx.fillRect(x, y, w, h);
  let row = 0;
  for (let by = y; by < y + h; by += bh, row++) {
    for (let bx = x - (row % 2 ? bw / 2 : 0); bx < x + w; bx += bw) {
      const k = r();
      const c = k < 0.5 ? dark(color, (0.5 - k) * 0.5 * old) : light(color, (k - 0.5) * 0.45 * old);
      ctx.fillStyle = c;
      const jut = (r() - 0.5) * 0.02 * old;
      ctx.fillRect(bx + 0.014, by + 0.014 + jut, bw - 0.028, bh - 0.028);
      ctx.fillStyle = 'rgba(255,240,210,0.13)';
      ctx.fillRect(bx + 0.014, by + 0.014 + jut, bw - 0.028, 0.026);
    }
  }
}

/** Uneven blocks of stone over a rectangle */
export function blocks(ctx, x, y, w, h, color, r, size = 0.5) {
  ctx.fillStyle = dark(color, 0.45);
  ctx.fillRect(x, y, w, h);
  for (let by = y, row = 0; by < y + h; row++) {
    const bh = size * (0.62 + r() * 0.5);
    for (let bx = x - r() * size; bx < x + w;) {
      const bw = size * (0.9 + r() * 1.1);
      const k = r();
      ctx.beginPath();
      rounded(ctx, bx + 0.02, by + 0.02, bw - 0.04, bh - 0.04, 0.07);
      ctx.fillStyle = k < 0.5 ? dark(color, (0.5 - k) * 0.4) : light(color, (k - 0.5) * 0.35);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,246,220,0.12)';
      ctx.fillRect(bx + 0.06, by + 0.035, bw - 0.12, 0.035);
      bx += bw;
    }
    by += bh;
  }
}

/** Planks over a rectangle; upright or lying */
export function planks(ctx, x, y, w, h, color, r, size = 0.32, upright = true) {
  const long = upright ? w : h;
  for (let d = 0; d < long; d += size) {
    const k = r();
    ctx.fillStyle = k < 0.5 ? dark(color, (0.5 - k) * 0.4) : light(color, (k - 0.5) * 0.3);
    const s = Math.min(size, long - d);
    if (upright) ctx.fillRect(x + d, y, s, h);
    else ctx.fillRect(x, y + d, w, s);
    // Grain, a knot now and then, and the seam
    ctx.strokeStyle = alpha(dark(color, 0.5), 0.35);
    ctx.lineWidth = 0.018;
    for (let i = 0; i < 2; i++) {
      const g = d + s * (0.25 + r() * 0.5);
      const wave = (r() - 0.5) * 0.08;
      ctx.beginPath();
      if (upright) {
        ctx.moveTo(x + g, y);
        ctx.bezierCurveTo(x + g + wave, y + h * 0.3, x + g - wave, y + h * 0.7, x + g, y + h);
      } else {
        ctx.moveTo(x, y + g);
        ctx.bezierCurveTo(x + w * 0.3, y + g + wave, x + w * 0.7, y + g - wave, x + w, y + g);
      }
      ctx.stroke();
    }
    if (r() < 0.3) {
      const kx = upright ? x + d + s / 2 : x + r() * w;
      const ky = upright ? y + r() * h : y + d + s / 2;
      oval(ctx, kx, ky, 0.035, 0.05, alpha(dark(color, 0.5), 0.5), 0);
    }
    ctx.fillStyle = alpha(dark(color, 0.75), 0.75);
    if (upright) ctx.fillRect(x + d, y, 0.03, h);
    else ctx.fillRect(x, y + d, w, 0.03);
  }
}

/** Round roof tiles like the scales of a fish, over a rectangle: clip it to the roof first */
export function scales(ctx, x, y, w, h, color, r, size = 0.36) {
  ctx.fillStyle = dark(color, 0.55);
  ctx.fillRect(x, y, w, h);
  const step = size * 0.62;
  const rows = Math.ceil(h / step) + 1;
  // From the bottom up, so that the round end of every row lies over the row below it
  for (let row = rows - 1; row >= 0; row--) {
    const cy = y + row * step;
    for (let cx = x - (row % 2 ? size / 2 : 0); cx < x + w + size; cx += size) {
      const k = r();
      ctx.beginPath();
      ctx.moveTo(cx - size / 2, cy - step);
      ctx.lineTo(cx - size / 2, cy);
      ctx.arc(cx, cy, size / 2, Math.PI, 0, true);
      ctx.lineTo(cx + size / 2, cy - step);
      ctx.closePath();
      ctx.fillStyle = k < 0.55 ? dark(color, (0.55 - k) * 0.55) : light(color, (k - 0.55) * 0.5);
      ctx.fill();
      ctx.lineWidth = 0.025;
      ctx.strokeStyle = alpha(dark(color, 0.8), 0.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, size / 2 - 0.045, 0.25, Math.PI - 0.25);
      ctx.strokeStyle = 'rgba(255,244,214,0.16)';
      ctx.stroke();
    }
  }
}

/** Something thick that runs down from an edge: syrup or wax. pts: the edge, from left to right */
export function drips(ctx, pts, color, r, { deep = 0.7, thick = 0.16, line = 0.05 } = {}) {
  const along = [];
  for (let i = 0; i < pts.length - 2; i += 2) {
    const [x0, y0, x1, y1] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.3));
    for (let j = 0; j < n; j++) along.push([lerp(x0, x1, j / n), lerp(y0, y1, j / n)]);
  }
  along.push([pts[pts.length - 2], pts[pts.length - 1]]);
  const draw = () => {
    ctx.moveTo(along[0][0], along[0][1] - thick);
    for (const [x, y] of along) ctx.lineTo(x, y - thick);
    for (let i = along.length - 1; i > 0; i--) {
      const [x1, y1] = along[i];
      const [x0, y0] = along[i - 1];
      const long = r() < 0.45 ? deep * (0.35 + r() * 0.65) : 0.08 + r() * 0.12;
      const mx = (x0 + x1) / 2;
      const my = (y0 + y1) / 2;
      const w = Math.abs(x1 - x0) * 0.36 + 0.02;
      ctx.lineTo(x1, y1 + 0.02);
      ctx.quadraticCurveTo(mx + w, my + 0.03, mx + w * 0.8, my + long * 0.6);
      ctx.arc(mx, my + long, w * 0.85, 0.2, Math.PI - 0.2);
      ctx.quadraticCurveTo(mx - w, my + 0.03, x0, y0 + 0.02);
    }
    ctx.closePath();
  };
  shape(ctx, draw, color, line);
  ctx.beginPath();
  along.forEach(([x, y], i) => (i ? ctx.lineTo(x, y - thick * 0.55) : ctx.moveTo(x, y - thick * 0.55)));
  ctx.lineWidth = thick * 0.3;
  ctx.strokeStyle = 'rgba(255,250,230,0.5)';
  ctx.stroke();
}

/** Ivy along points: a stalk with leaves on both sides */
export function ivy(ctx, pts, r, { color = '#3f8f4a', size = 0.16, every = 0.13 } = {}) {
  ctx.beginPath();
  trace(ctx, pts, false);
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = dark(color, 0.6);
  ctx.stroke();
  for (let i = 0; i < pts.length - 2; i += 2) {
    const [x0, y0, x1, y1] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]];
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / every);
    for (let j = 0; j < n; j++) {
      const s = size * (0.65 + r() * 0.7);
      const x = lerp(x0, x1, j / n) + (r() - 0.5) * size * 2.2;
      const y = lerp(y0, y1, j / n) + (r() - 0.5) * size * 2.2;
      leaf(ctx, x, y, s, r() * TAU, r() < 0.5 ? dark(color, r() * 0.35) : light(color, r() * 0.25));
    }
  }
}

export function leaf(ctx, x, y, s, turn, color) {
  const c = Math.cos(turn);
  const d = Math.sin(turn);
  const p = (u, v) => [x + c * u - d * v, y + d * u + c * v];
  ctx.beginPath();
  ctx.moveTo(...p(-s, 0));
  ctx.quadraticCurveTo(...p(-s * 0.1, -s * 0.85), ...p(s, 0));
  ctx.quadraticCurveTo(...p(-s * 0.1, s * 0.85), ...p(-s, 0));
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.018;
  ctx.strokeStyle = 'rgba(28,18,54,0.55)';
  ctx.stroke();
}

/** A string of small lights between two points, hanging through; they flicker one by one */
export function garland(ctx, x0, y0, x1, y1, sag, time, colors, n = 9) {
  const y = (k) => lerp(y0, y1, k) + Math.sin(k * Math.PI) * sag;
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) ctx.lineTo(lerp(x0, x1, i / 20), y(i / 20));
  ctx.lineWidth = 0.035;
  ctx.strokeStyle = 'rgba(28,18,54,0.9)';
  ctx.stroke();
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const x = lerp(x0, x1, k);
    const c = colors[i % colors.length];
    const on = 0.7 + Math.sin(time * 2.2 + i * 2.1 + x0) * 0.3;
    glow(ctx, x, y(k) + 0.12, 0.62, c, 0.5 * on);
    oval(ctx, x, y(k) + 0.12, 0.075, 0.1, light(c, 0.25 + on * 0.35), 0.025);
  }
}
