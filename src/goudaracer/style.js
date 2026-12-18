/**
 * The cartoon look of the map: colours, textures (grass, bricks, tiles, waves) and drawings of roofs,
 * trees, ducks and bike symbols. Everything is drawn in world metres.
 */

export const INK = '#2a2230';

/** A canvas to draw on off screen; works on the page and in a worker */
export function createCanvas(width, height) {
  if (typeof document === 'undefined') return new OffscreenCanvas(width, height);
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

export const GROUND_COLOR = '#8fd15a';
export const AREA_COLOR = {
  residential: '#9bd865', commercial: '#eadfca', industrial: '#ddd5c8', farmland: '#b6e36c', allotments: '#86cc56',
  cemetery: '#7fc65a', grass: '#8fd15a', wetland: '#79c78a', park: '#7ccc4f', wood: '#5cb54a', sports: '#c5dc8e',
  pitch: '#62c64c', playground: '#f3d27a', terrace: '#cf8264', water: '#43a9f0', parking: '#a2abb6', plaza: '#f2e2bd', platform: '#d1cbc0',
  bridge: '#b3aca3'
};
export const GREEN_AREAS = new Set(['residential', 'farmland', 'allotments', 'cemetery', 'grass', 'wetland', 'park', 'wood', 'sports', 'pitch']);

export const ROOF_COLORS = [
  ['#e2673f', '#d4553a', '#cf6a43', '#bd4f3a', '#e57f46', '#94706a', '#76798a'], // houses: tiles
  ['#cfd3d9', '#bcc3cc', '#dcd5c6', '#c4ccd8'], // flats
  ['#dde1e6', '#c9d2da', '#e6ddc8', '#bfd0c6'], // shops, offices, industry
  ['#5f7192', '#68789a'], // church, monument
  ['#a8957e', '#93877a', '#8f9a8c'], // sheds
  ['#f2b55a', '#eaa64e'], // schools
  ['#cdd3da'] // car park on the roof
];
export const ROOF_DECK = 6; // building style: you can drive on it, so it is drawn under the roads

// Special buildings have a roof colour of their own, to go with their emblem (emblems.js)
const PLACE_ROOF = {
  hospital: '#f4f7f6', pool: '#dfeef5', station: '#ffd23e', police: '#5b8def', fire: '#ee4f43', church: '#7d8fc0',
  cheese: '#ffcf4a', townhall: '#e9a9b8', museum: '#d9b8ea', theatre: '#c65a86', cinema: '#6a5fa8', library: '#8fc9a0'
};

// Light comes from the north-west, so shadows fall to the south-east
const LIGHT = { x: -Math.SQRT1_2, y: -Math.SQRT1_2 };

/** Deterministic random number in [0, 1) for integer grid cell (ix, iy) */
export function hash(ix, iy, salt = 0) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

export function tracePath(ctx, pts, close) {
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  if (close) ctx.closePath();
}

/** Starts a path around an outline and its holes; fill or clip it with 'evenodd' */
export function traceRings(ctx, rings) {
  ctx.beginPath();
  for (const ring of rings) tracePath(ctx, ring, true);
}

export function pointInRings(rings, x, y) {
  let inside = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const yi = r[i + 1];
      const yj = r[j + 1];
      if ((yi > y) !== (yj > y) && x < ((r[j] - r[i]) * (y - yi)) / (yj - yi) + r[i]) inside = !inside;
    }
  }
  return inside;
}

// ---------- Textures ----------

function seeded(seed) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
}

/** A repeating texture of size metres, drawn by fn(ctx, px) on a canvas of px pixels */
function texture(ctx, size, px, fn) {
  const c = createCanvas(px, px);
  // The worker paints with the processor: a texture on the graphics chip would be fetched back for every fill
  fn(c.getContext('2d', { willReadFrequently: typeof document === 'undefined' }), px);
  const pattern = ctx.createPattern(c, 'repeat');
  pattern.setTransform(new DOMMatrix().scale(size / px));
  return pattern;
}

export function makePatterns(ctx) {
  return {
    grass: texture(ctx, 8, 96, (g, px) => {
      const rnd = seeded(7);
      for (let i = 0; i < 70; i++) {
        const x = rnd() * px;
        const y = rnd() * px;
        g.strokeStyle = rnd() < 0.5 ? 'rgba(40,110,30,0.28)' : 'rgba(255,255,200,0.25)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(x - 2, y - 3);
        g.lineTo(x, y);
        g.lineTo(x + 2, y - 3);
        g.stroke();
      }
      const flowers = ['#ffffff', '#ffe14d', '#ff7aa8', '#ffffff'];
      for (let i = 0; i < 7; i++) {
        g.fillStyle = flowers[i % flowers.length];
        g.beginPath();
        g.arc(rnd() * px, rnd() * px, 1.6, 0, Math.PI * 2);
        g.fill();
      }
    }),
    bricks: texture(ctx, 2, 48, (g, px) => {
      // Stretcher bond, the Dutch klinker street look
      const row = px / 8;
      g.strokeStyle = 'rgba(60,30,20,0.28)';
      g.lineWidth = 1;
      for (let r = 0; r < 8; r++) {
        const y = r * row + 0.5;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(px, y);
        g.stroke();
        for (let x = (r % 2) * row; x < px; x += row * 2) {
          g.beginPath();
          g.moveTo(x + 0.5, y);
          g.lineTo(x + 0.5, y + row);
          g.stroke();
        }
      }
    }),
    tiles: texture(ctx, 1.2, 24, (g, px) => {
      g.strokeStyle = 'rgba(90,80,70,0.25)';
      g.lineWidth = 1;
      g.strokeRect(0.5, 0.5, px / 2, px / 2);
      g.strokeRect(px / 2 + 0.5, px / 2 + 0.5, px / 2, px / 2);
    }),
    asphalt: texture(ctx, 4, 48, (g, px) => {
      const rnd = seeded(3);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
        g.fillRect(rnd() * px, rnd() * px, 1.5, 1.5);
      }
    }),
    waves: texture(ctx, 10, 120, (g, px) => {
      const rnd = seeded(11);
      g.strokeStyle = 'rgba(255,255,255,0.45)';
      g.lineWidth = 2;
      g.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const x = rnd() * px;
        const y = rnd() * px;
        g.beginPath();
        g.arc(x, y, 5, Math.PI * 1.15, Math.PI * 1.85);
        g.arc(x + 9, y, 5, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
      }
    })
  };
}

// ---------- Buildings ----------

function geometry(b) {
  if (b.geo) return b.geo;
  const p = b.pts;
  const n = p.length >> 1;
  let area = 0;
  let cx = 0;
  let cy = 0;
  let longest = 0;
  let shortest = Infinity;
  let lx = 1;
  let ly = 0;
  let sx = 1;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const x0 = p[i * 2];
    const y0 = p[i * 2 + 1];
    const x1 = p[j * 2];
    const y1 = p[j * 2 + 1];
    const cross = x0 * y1 - x1 * y0;
    area += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len > longest) {
      longest = len;
      lx = (x1 - x0) / len;
      ly = (y1 - y0) / len;
    }
    if (len > 1 && len < shortest) {
      shortest = len;
      sx = (x1 - x0) / len;
      sy = (y1 - y0) / len;
    }
  }
  area /= 2;
  cx /= 6 * area || 1;
  cy /= 6 * area || 1;
  area = Math.abs(area);
  // Row houses: the ridge runs along the street (the short side); otherwise along the long side
  const narrow = area < 110 && longest / Math.max(shortest, 0.1) > 1.25;
  const ux = narrow ? sx : lx;
  const uy = narrow ? sy : ly;
  let umin = Infinity;
  let umax = -Infinity;
  let vmin = Infinity;
  let vmax = -Infinity;
  for (let i = 0; i < n; i++) {
    const dx = p[i * 2] - cx;
    const dy = p[i * 2 + 1] - cy;
    const u = dx * ux + dy * uy;
    const v = -dx * uy + dy * ux;
    umin = Math.min(umin, u);
    umax = Math.max(umax, u);
    vmin = Math.min(vmin, v);
    vmax = Math.max(vmax, v);
  }
  b.geo = { area, cx, cy, ux, uy, umin, umax, vmin, vmax, vmid: (vmin + vmax) / 2 };
  return b.geo;
}

export function drawBuildingShadow(ctx, b) {
  const off = Math.min(4.5, 0.6 + b.levels * 0.55);
  ctx.save();
  ctx.translate(off, off);
  traceRings(ctx, b.rings);
  ctx.fill('evenodd');
  ctx.restore();
}

/** A field of dark blue solar panels in a four-sided outline */
function drawSolarPanels(ctx, p) {
  const across = Math.max(1, Math.round(Math.hypot(p[2] - p[0], p[3] - p[1]) / 3.6));
  const down = Math.max(1, Math.round(Math.hypot(p[6] - p[0], p[7] - p[1]) / 2.4));
  ctx.beginPath();
  tracePath(ctx, p, true);
  ctx.fillStyle = '#2f4a86';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.4;
  ctx.stroke();
  // Point at fractions (s, t) of the field; corners in the order 0, 1, 2, 3 around it
  const at = (s, t, k) => (p[k] * (1 - s) + p[2 + k] * s) * (1 - t) + (p[6 + k] * (1 - s) + p[4 + k] * s) * t;
  ctx.beginPath();
  for (let i = 1; i < across; i++) {
    ctx.moveTo(at(i / across, 0, 0), at(i / across, 0, 1));
    ctx.lineTo(at(i / across, 1, 0), at(i / across, 1, 1));
  }
  for (let i = 1; i < down; i++) {
    ctx.moveTo(at(0, i / down, 0), at(0, i / down, 1));
    ctx.lineTo(at(1, i / down, 0), at(1, i / down, 1));
  }
  ctx.strokeStyle = '#a9c3ee';
  ctx.lineWidth = 0.22;
  ctx.stroke();
}

export function drawBuilding(ctx, b) {
  const palette = ROOF_COLORS[b.style] || ROOF_COLORS[0];
  const color = PLACE_ROOF[b.place] || palette[b.seed % palette.length];
  const g = geometry(b);
  const pitched = (b.style === 0 || b.style === 3 || b.style === 5) && (!PLACE_ROOF[b.place] || b.place === 'church');
  const len = g.umax - g.umin;
  const wid = g.vmax - g.vmin;

  traceRings(ctx, b.rings);
  ctx.fillStyle = color;
  ctx.fill('evenodd');

  ctx.save();
  ctx.clip('evenodd');
  if (pitched) {
    // Two-tone gable roof in the roof frame (u along the ridge, v across it); the half facing away from
    // the light is darker
    ctx.transform(g.ux, g.uy, -g.uy, g.ux, g.cx, g.cy);
    const litPositive = -g.uy * LIGHT.x + g.ux * LIGHT.y > 0;
    ctx.fillStyle = 'rgba(40,10,0,0.22)';
    if (litPositive) ctx.fillRect(g.umin - 1, g.vmin - 1, len + 2, g.vmid - g.vmin + 1);
    else ctx.fillRect(g.umin - 1, g.vmid, len + 2, g.vmax - g.vmid + 1);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(g.umin - 1, litPositive ? g.vmid : g.vmin - 1, len + 2, wid / 2 + 1);
    ctx.strokeStyle = shade(color, 0.55);
    ctx.lineWidth = 0.3;
    ctx.beginPath();
    ctx.moveTo(g.umin, g.vmid);
    ctx.lineTo(g.umax, g.vmid);
    ctx.stroke();
    // Chimney on some houses
    if (b.style === 0 && g.area < 260 && b.seed % 5 < 3) {
      const u = g.umin + len * (0.2 + ((b.seed >> 3) % 60) / 100);
      const v = g.vmid + (litPositive ? -1 : 1) * Math.min(1.1, wid / 4);
      ctx.fillStyle = '#8c4a36';
      ctx.fillRect(u - 0.4, v - 0.4, 0.8, 0.8);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.15;
      ctx.strokeRect(u - 0.4, v - 0.4, 0.8, 0.8);
      ctx.fillStyle = '#3a2a2a';
      ctx.fillRect(u - 0.2, v - 0.2, 0.4, 0.4);
    }
  } else {
    // Flat roof: a raised light edge inside the outline and, on big buildings, some rooftop boxes
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (b.solar) {
      for (const panels of b.solar) drawSolarPanels(ctx, panels);
    } else if (g.area > 300) {
      ctx.transform(g.ux, g.uy, -g.uy, g.ux, g.cx, g.cy);
      const boxes = 1 + (b.seed % 3);
      for (let i = 0; i < boxes; i++) {
        const u = g.umin + len * (0.25 + 0.25 * i);
        const v = g.vmid + ((((b.seed >> (i * 4)) % 7) - 3) / 10) * wid;
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(u - 0.8, v - 0.5, 2, 1.4);
        ctx.fillStyle = '#eef1f4';
        ctx.fillRect(u - 1, v - 0.7, 2, 1.4);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.12;
        ctx.strokeRect(u - 1, v - 0.7, 2, 1.4);
      }
    }
  }
  ctx.restore();

  // Cartoon ink outline
  traceRings(ctx, b.rings);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.4;
  ctx.stroke();
}

// ---------- Trees, ducks, bike symbols ----------

const TREE_GREENS = [['#3f9e3a', '#57bd45', '#8be06a'], ['#2f8a3c', '#47a84a', '#7fd26b'], ['#4c9a2a', '#6cbb35', '#a5e061']];

export function drawTreeShadow(ctx, t) {
  ctx.beginPath();
  ctx.ellipse(t.x + t.r * 0.45, t.y + t.r * 0.45, t.r, t.r * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawTree(ctx, t) {
  const [dark, mid, light] = TREE_GREENS[t.kind];
  ctx.beginPath();
  ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
  ctx.fillStyle = dark;
  ctx.fill();
  ctx.lineWidth = 0.3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Bumpy crown
  ctx.fillStyle = mid;
  for (let i = 0; i < 5; i++) {
    const a = t.spin + (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(t.x + Math.cos(a) * t.r * 0.35 - t.r * 0.08, t.y + Math.sin(a) * t.r * 0.35 - t.r * 0.08, t.r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.32, 0, Math.PI * 2);
  ctx.fillStyle = light;
  ctx.fill();
}

export function drawDuck(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.ellipse(-0.5, 0, 1.0, 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6a48';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.08;
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.6, 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2f7a3e';
  ctx.beginPath();
  ctx.arc(0.5, 0, 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffb21a';
  ctx.fillRect(0.7, -0.07, 0.22, 0.14);
  ctx.restore();
}

export function drawBikeSymbol(ctx, x, y, dx, dy) {
  ctx.save();
  ctx.transform(dx, dy, -dy, dx, x, y);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 0.13;
  ctx.lineJoin = 'round';
  for (const u of [-0.5, 0.5]) {
    ctx.beginPath();
    ctx.arc(u, 0.2, 0.3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-0.5, 0.2);
  ctx.lineTo(-0.1, -0.25);
  ctx.lineTo(0.35, -0.25);
  ctx.lineTo(0.5, 0.2);
  ctx.moveTo(-0.1, -0.25);
  ctx.lineTo(0, 0.2);
  ctx.lineTo(0.35, -0.25);
  ctx.moveTo(0.35, -0.25);
  ctx.lineTo(0.3, -0.45);
  ctx.stroke();
  ctx.restore();
}

// Where each turn's arrow branch ends, and the direction its head points (u forward, v to the right)
const TURN_BRANCH = {
  through: { end: [1.0, 0], dir: [1, 0] },
  left: { ctrl: [0.75, 0], end: [0.85, -0.65], dir: [0.15, -1] },
  right: { ctrl: [0.75, 0], end: [0.85, 0.65], dir: [0.15, 1] },
  slight_left: { ctrl: [0.6, 0], end: [1.1, -0.45], dir: [0.7, -0.7] },
  slight_right: { ctrl: [0.6, 0], end: [1.1, 0.45], dir: [0.7, 0.7] },
  sharp_left: { ctrl: [0.5, -0.3], end: [0.2, -0.7], dir: [-0.5, -0.9] },
  sharp_right: { ctrl: [0.5, 0.3], end: [0.2, 0.7], dir: [-0.5, 0.9] },
  reverse: { ctrl: [1.3, -0.7], end: [-0.2, -0.75], dir: [-1, 0] },
  merge_to_left: { from: [-2.1, 0.4], end: [1.1, -0.45], dir: [0.85, -0.5] },
  merge_to_right: { from: [-2.1, -0.4], end: [1.1, 0.45], dir: [0.85, 0.5] }
};

/** A painted turn arrow in a lane; turns like ['left'] or ['through', 'right'], about 4.5 m long at size 1 */
export function drawTurnArrow(ctx, x, y, dx, dy, turns, size = 1) {
  const branches = turns.map((t) => TURN_BRANCH[t]).filter(Boolean);
  if (!branches.length) return;
  ctx.save();
  ctx.transform(dx * size, dy * size, -dy * size, dx * size, x, y);
  ctx.strokeStyle = ctx.fillStyle = 'rgba(251,251,245,0.92)';
  ctx.lineWidth = 0.3;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  const merge = branches.find((b) => b.from);
  ctx.beginPath();
  for (const b of branches) {
    const [fx, fy] = b.from || [-2.1, 0];
    ctx.moveTo(fx, fy);
    if (!b.from) ctx.lineTo(0, 0);
    if (b.ctrl) ctx.quadraticCurveTo(b.ctrl[0], b.ctrl[1], b.end[0], b.end[1]);
    else ctx.lineTo(b.end[0], b.end[1]);
    if (merge) break;
  }
  ctx.stroke();
  ctx.beginPath();
  for (const b of merge ? [merge] : branches) {
    const l = Math.hypot(b.dir[0], b.dir[1]);
    const ux = b.dir[0] / l;
    const uy = b.dir[1] / l;
    const [ex, ey] = b.end;
    ctx.moveTo(ex + ux * 0.8, ey + uy * 0.8);
    ctx.lineTo(ex - uy * 0.42, ey + ux * 0.42);
    ctx.lineTo(ex + uy * 0.42, ey - ux * 0.42);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

/** "No entry" sign seen from above, beside the road; (dx, dy) is the allowed direction of travel */
export function drawNoEntrySign(ctx, x, y, dx, dy) {
  ctx.save();
  ctx.transform(dx, dy, -dy, dx, x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.arc(0.25, 0.25, 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 0, 1.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e0261d';
  ctx.beginPath();
  ctx.arc(0, 0, 0.88, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(-0.18, -0.62, 0.36, 1.24); // the white bar lies across the road
  ctx.restore();
}
