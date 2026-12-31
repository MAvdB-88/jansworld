/**
 * Paints what goes over or under something else: bridges, viaducts and jetties, railways, the ways down to tunnels, the
 * tunnels themselves and the gates through buildings. Where all of that is, comes from levels.js. Used by render.js, also
 * in a worker: nothing here may use the page.
 */

import { F } from './map.js';
import { INK, pointInRings, tracePath, traceRings } from './style.js';
import { offsetLine } from './roadShape.js';
import { PARAPET, RAMP_WALL_WIDTH, edgesOf, halfWidth, isSlim, rampWalls, strip } from './levels.js';

const SHADOW = 0.9; // metres that the shadow of a bridge falls beside it
const LOW = 1.5; // metres at the start of a bridge that are too low for a shadow
const CONCRETE = '#d3ccbf';
const STEEL = '#dfe4ea';
const WOOD = '#c69a66';
const WOOD_RAILING = '#9a6a3e';
const LAMP = 9; // metres between the lamps in a tunnel
const GLOW = { least: 1.3, most: 3.4, strong: 0.55 }; // metres around a lamp that it lights, in a narrow and a wide tunnel
const CANOPY = 3; // metres: a roof over a path that is no longer than this has no gates

const isWooden = (road) => !!road.deck?.wood;

const fillAll = (ctx, polygons) => {
  ctx.beginPath();
  for (const polygon of polygons) tracePath(ctx, polygon, true);
  ctx.fill(); // (they all go round the same way, so nothing falls out where they overlap)
};

/** A line without its first and last metres, or null when nothing is left */
function shorter(pts, first, last) {
  const cut = (line, metres) => {
    let left = metres;
    for (let i = 2; i < line.length; i += 2) {
      const [dx, dy] = [line[i] - line[i - 2], line[i + 1] - line[i - 1]];
      const l = Math.hypot(dx, dy);
      if (l > left) return [line[i - 2] + (dx * left) / l, line[i - 1] + (dy * left) / l, ...line.slice(i)];
      left -= l;
    }
    return null;
  };
  const turned = (line) => {
    const out = [];
    for (let i = line.length - 2; i >= 0; i -= 2) out.push(line[i], line[i + 1]);
    return out;
  };
  let line = Array.from(pts);
  if (first) line = cut(line, first);
  if (line && last) line = cut(turned(line), last);
  return line && (last ? turned(line) : line);
}

/** Calls fn(x, y, dx, dy) every step metres along a line, starting half a step from its start */
function along(pts, step, fn) {
  let next = step / 2;
  let walked = 0;
  for (let i = 2; i < pts.length; i += 2) {
    const [dx, dy] = [pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]];
    const l = Math.hypot(dx, dy);
    for (; l && next <= walked + l; next += step) {
      const t = (next - walked) / l;
      fn(pts[i - 2] + dx * t, pts[i - 1] + dy * t, dx / l, dy / l);
    }
    walked += l;
  }
}

// ---------- Railways ----------

/** Railways, all on the same level: on the ground, or on a viaduct with a shadow */
export function paintRails(ctx, lines) {
  if (!lines.length) return;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  if (lines[0].level) {
    castShadow(ctx, lines.flatMap((l) => l.outline));
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.6;
    for (const l of lines) for (const outline of l.outline) strokeSides(ctx, outline);
    ctx.fillStyle = CONCRETE;
    fillAll(ctx, lines.flatMap((l) => l.outline));
  } else {
    for (const l of lines) {
      ctx.beginPath();
      tracePath(ctx, l.pts, false);
      ctx.strokeStyle = INK;
      ctx.lineWidth = l.width + 0.5;
      ctx.stroke();
    }
  }
  for (const l of lines) {
    ctx.beginPath();
    tracePath(ctx, l.pts, false);
    ctx.strokeStyle = '#b3a593';
    ctx.lineWidth = l.width;
    ctx.stroke();
    ctx.setLineDash([0.3, 0.5]);
    ctx.strokeStyle = '#7a5a40';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#555a66';
    ctx.lineWidth = 0.18;
    for (const off of [-0.72, 0.72]) {
      ctx.beginPath();
      tracePath(ctx, offsetLine(l.pts, off), false);
      ctx.stroke();
    }
  }
}

/** Draws the two long sides of a strip (levels.js), not its ends */
function strokeSides(ctx, outline) {
  const half = outline.length / 2;
  ctx.beginPath();
  tracePath(ctx, outline.slice(0, half), false);
  tracePath(ctx, outline.slice(half), false);
  ctx.stroke();
}

function castShadow(ctx, polygons) {
  ctx.save();
  ctx.translate(SHADOW, SHADOW);
  ctx.fillStyle = 'rgba(20, 40, 10, 0.3)';
  fillAll(ctx, polygons);
  ctx.restore();
}

// ---------- Bridges ----------

/** Bridges with their railings; mouths: near them; paintRoads(roads) paints the roads on them */
export function paintDecks(ctx, decks, mouths, pat, paintRoads) {
  if (!decks.length) return;
  ctx.save();
  // Where you come onto a bridge there is no railing of the bridge beside it
  for (const { front, level, road } of mouths) {
    if (!front || level < 0 || isSlim(road)) continue;
    const { minX, minY, maxX, maxY } = road.bbox;
    ctx.beginPath();
    ctx.rect(minX - 500, minY - 500, maxX - minX + 1000, maxY - minY + 1000);
    tracePath(ctx, front, true);
    ctx.clip('evenodd');
  }
  // Low ends, where you drive onto it, have no shadow
  castShadow(ctx, decks.flatMap((road) => {
    const { left, right } = edgesOf(road);
    const line = shorter(road.pts, road.open[0] ? LOW : 0, road.open[1] ? LOW : 0);
    return line ? [strip(line, left, right)] : [];
  }));
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.6;
  for (const road of decks) {
    const [outline, ...joints] = road.outline;
    strokeSides(ctx, outline);
    const n = outline.length;
    ctx.beginPath();
    for (const joint of joints) tracePath(ctx, joint, true);
    // The end of a jetty
    if (road.ends[0]) tracePath(ctx, [outline[0], outline[1], outline[n - 2], outline[n - 1]], false);
    if (road.ends[1]) tracePath(ctx, outline.slice(n / 2 - 2, n / 2 + 2), false);
    ctx.stroke();
  }
  // The railings, and in between the deck
  const wooden = decks.filter(isWooden);
  const others = decks.filter((road) => !isWooden(road));
  for (const [roads, railing] of [[wooden, WOOD_RAILING], [others, CONCRETE]]) {
    ctx.fillStyle = railing;
    for (const road of roads) {
      if (railing === CONCRETE) ctx.fillStyle = isSlim(road) ? STEEL : CONCRETE;
      fillAll(ctx, road.outline);
    }
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.3;
  for (const road of decks) {
    ctx.beginPath();
    strokeSides(ctx, road.top[0]);
    ctx.beginPath();
    for (const joint of road.top.slice(1)) tracePath(ctx, joint, true);
    ctx.stroke();
  }
  // Beside the road the deck has tiles, like a pavement
  for (const style of ['#e4dccd', pat.tiles]) {
    ctx.fillStyle = style;
    fillAll(ctx, others.flatMap((road) => road.top));
  }
  for (const road of wooden) paintPlanks(ctx, road);
  if (!others.length) {
    ctx.restore();
    return;
  }
  ctx.beginPath();
  for (const road of others) for (const polygon of road.top) tracePath(ctx, polygon, true);
  ctx.clip();
  paintRoads(others);
  // Where the bridge starts is a joint in the road
  ctx.strokeStyle = 'rgba(42, 34, 48, 0.6)';
  ctx.lineWidth = 0.14;
  ctx.beginPath();
  for (const road of others) {
    if (isSlim(road) || road.flags & F.STONES) continue;
    const edges = edgesOf(road);
    for (const end of [0, 1]) {
      if (!road.open[end]) continue;
      const [left, right] = [-1, 1].map((side) => Math.min(halfWidth(road, end ? -side : side) + 0.3, (end ? -side : side) < 0 ? edges.left : edges.right));
      const i = end ? road.pts.length - 2 : 0;
      const j = end ? i - 2 : 2;
      const [x, y] = [road.pts[i], road.pts[i + 1]];
      const l = Math.hypot(road.pts[j] - x, road.pts[j + 1] - y) || 1;
      const [dx, dy] = [(road.pts[j] - x) / l, (road.pts[j + 1] - y) / l];
      for (const u of [0.12, 0.42]) {
        ctx.moveTo(x + dx * u - dy * right, y + dy * u + dx * right);
        ctx.lineTo(x + dx * u + dy * left, y + dy * u - dx * left);
      }
    }
  }
  ctx.stroke();
  ctx.restore();
}

/** A deck of wooden planks */
function paintPlanks(ctx, road) {
  ctx.save();
  ctx.beginPath();
  for (const polygon of road.top) tracePath(ctx, polygon, true);
  ctx.clip();
  ctx.fillStyle = WOOD;
  fillAll(ctx, road.top);
  const { left, right } = edgesOf(road);
  ctx.strokeStyle = 'rgba(92, 56, 24, 0.6)';
  ctx.lineWidth = 0.08;
  ctx.beginPath();
  along(road.pts, 0.34, (x, y, dx, dy) => {
    ctx.moveTo(x + dy * (left + 1), y - dx * (left + 1));
    ctx.lineTo(x - dy * (right + 1), y + dx * (right + 1));
  });
  ctx.stroke();
  ctx.restore();
}

/**
 * Red and white posts at the start of a narrow bridge, with just room for a bike between them: this is not for cars.
 * decks: all bridges here; onRoad(x, y, mouth): is another road there?
 */
export function paintPosts(ctx, mouths, decks, onRoad) {
  for (const mouth of mouths) {
    const { x, y, dx, dy, left, right, road, side, level } = mouth;
    if (side || level < 0 || !isSlim(road)) continue;
    const at = (u, v) => [x + dx * u - dy * v, y + dy * u + dx * v];
    // A cycle path beside a road on the same bridge
    if ([-left - 0.6, right + 0.6].some((v) => decks.some((deck) => !isSlim(deck) && pointInRings(deck.outline, ...at(1, v))))) continue;
    // On the bridge itself when it starts at the side of a street
    const u = onRoad(...at(-0.35, 0), mouth) ? 0.45 : -0.35;
    for (const v of [-left + 0.7, right - 0.7]) {
      const [px, py] = at(u, v);
      if (u < 0 && onRoad(px, py, mouth)) continue;
      for (const [r, color, off] of [[0.36, 'rgba(20, 40, 10, 0.3)', 0.2], [0.36, INK, 0], [0.26, '#e23b2e', 0], [0.13, '#ffffff', 0]]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px + off, py + off, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// ---------- Down to a tunnel, and through a building ----------

/** The road that goes down to a tunnel between two walls, and the entrance of the tunnel */
export function paintRamps(ctx, ramps, mouths) {
  for (const ramp of ramps) {
    const { pts, left, right } = ramp;
    let total = 0;
    for (let i = 2; i < pts.length; i += 2) total += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
    const dark = (d) => `rgba(18, 14, 34, ${(0.6 * Math.max(0, 1 - d / total) ** 1.4).toFixed(3)})`;
    // The deeper, the darker
    let from = 0;
    for (let i = 2; i < pts.length; i += 2) {
      const piece = [pts[i - 2], pts[i - 1], pts[i], pts[i + 1]];
      const l = Math.hypot(piece[2] - piece[0], piece[3] - piece[1]);
      const gradient = ctx.createLinearGradient(...piece);
      for (const t of [0, 0.33, 0.67, 1]) gradient.addColorStop(t, dark(from + l * t));
      ctx.fillStyle = gradient;
      ctx.beginPath();
      tracePath(ctx, strip(piece, left + 0.1, right + 0.1), true);
      ctx.fill();
      from += l;
    }
    // The wall on the side of the light throws a shadow, wider where it is higher
    const n = pts.length / 2;
    [-left, right].forEach((off, k) => {
      const [nx, ny] = [(pts[1] - pts[3]) * (k ? -1 : 1), (pts[2] - pts[0]) * (k ? -1 : 1)];
      const reach = (nx + ny) / (Math.hypot(nx, ny) || 1);
      if (reach < 0.2) return;
      let d = 0;
      const inner = Array.from({ length: n }, (_, i) => {
        if (i) d += Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
        return off + (k ? -1 : 1) * reach * (1 - d / total);
      });
      const [a, b] = [offsetLine(pts, off), offsetLine(pts, inner)];
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      for (let i = 1; i < n; i++) ctx.lineTo(a[i * 2], a[i * 2 + 1]);
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(b[i * 2], b[i * 2 + 1]);
      ctx.closePath();
      ctx.fillStyle = 'rgba(18, 14, 34, 0.28)';
      ctx.fill();
    });
  }
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  for (const [more, color] of [[0.5, INK], [0, CONCRETE]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = RAMP_WALL_WIDTH + more;
    for (const ramp of ramps) {
      for (const wall of rampWalls(ramp, offsetLine)) {
        ctx.beginPath();
        tracePath(ctx, wall, false);
        ctx.stroke();
      }
    }
  }
  for (const mouth of mouths) {
    if (mouth.level > 0) continue;
    if (mouth.head) paintGate(ctx, mouth, mouth.head);
    else paintStairwell(ctx, mouth);
  }
}

/** Where stairs come out in the side of a tunnel: down into the dark, between two walls */
function paintStairwell(ctx, { x, y, dx, dy, left, right }) {
  const DEEP = 5;
  ctx.save();
  ctx.transform(dx, dy, -dy, dx, x, y); // u down the stairs, v to the right
  const gradient = ctx.createLinearGradient(-DEEP, 0, 0.6, 0);
  gradient.addColorStop(0, 'rgba(12, 9, 24, 0)');
  gradient.addColorStop(1, 'rgba(12, 9, 24, 0.9)');
  ctx.fillStyle = gradient;
  ctx.fillRect(-DEEP, -left, DEEP + 0.6, left + right);
  ctx.beginPath();
  ctx.moveTo(-DEEP, -left - 0.2);
  ctx.lineTo(0.8, -left - 0.2);
  ctx.lineTo(0.8, right + 0.2);
  ctx.lineTo(-DEEP, right + 0.2);
  ctx.lineJoin = 'miter';
  for (const [width, color] of [[0.75, INK], [0.4, CONCRETE]]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.restore();
}

/** The entrance of a tunnel: dark, with a wall over it */
function paintGate(ctx, { x, y, dx, dy, left, right }, head) {
  ctx.save();
  ctx.transform(dx, dy, -dy, dx, x, y); // u into the tunnel, v to the right
  const gradient = ctx.createLinearGradient(-1.6, 0, 0.7, 0);
  gradient.addColorStop(0, 'rgba(12, 9, 24, 0)');
  gradient.addColorStop(1, 'rgba(12, 9, 24, 0.85)');
  ctx.fillStyle = gradient;
  ctx.fillRect(-1.6, -left, 2.4, left + right);
  ctx.restore();
  ctx.beginPath();
  tracePath(ctx, head, true);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.5;
  ctx.stroke();
  ctx.fillStyle = CONCRETE;
  ctx.fill();
}

/** Where a road goes into a building: a lintel in the front, and dark under it. passages: roads; buildings: near them */
export function paintGates(ctx, passages, buildings) {
  for (const road of passages) {
    const { pts } = road;
    const gates = [];
    let walked = 0;
    for (let i = 2; i < pts.length; i += 2) {
      const [ax, ay, bx, by] = [pts[i - 2], pts[i - 1], pts[i], pts[i + 1]];
      const l = Math.hypot(bx - ax, by - ay);
      if (l < 0.01) continue;
      for (const gate of gatesOn(road, ax, ay, (bx - ax) / l, (by - ay) / l, l, buildings)) gates.push({ ...gate, d: walked + gate.t });
      walked += l;
    }
    gates.sort((a, b) => a.d - b.d);
    // Under a canopy of a few metres it is not dark
    const dark = gates.filter((gate, i) => {
      const other = gates[i + gate.way];
      return !other || other.way === gate.way || Math.abs(other.d - gate.d) > CANOPY;
    });
    const [left, right] = [halfWidth(road, -1) + 0.2, halfWidth(road, 1) + 0.2];
    for (const { x, y, dx, dy, ex, ey, from, to, way } of dark) {
      // Straight out of the front, also when the road comes out at an angle
      const k = ey * dx - ex * dy > 0 ? 1 : -1;
      const [nx, ny] = [ey * k, -ex * k];
      const quad = (u0, u1) => [x + ex * from + nx * u0, y + ey * from + ny * u0, x + ex * to + nx * u0, y + ey * to + ny * u0,
        x + ex * to + nx * u1, y + ey * to + ny * u1, x + ex * from + nx * u1, y + ey * from + ny * u1];
      const gradient = ctx.createLinearGradient(x - nx * 1.6, y - ny * 1.6, x, y);
      gradient.addColorStop(0, 'rgba(12, 9, 24, 0)');
      gradient.addColorStop(1, 'rgba(12, 9, 24, 0.75)');
      ctx.save();
      ctx.beginPath();
      tracePath(ctx, strip([x - dx * 4, y - dy * 4, x + dx * 2, y + dy * 2], way > 0 ? left : right, way > 0 ? right : left), true);
      ctx.clip();
      ctx.fillStyle = gradient;
      ctx.beginPath();
      tracePath(ctx, quad(-1.6, 0), true);
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      tracePath(ctx, quad(-0.1, 0.65), true);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.4;
      ctx.stroke();
      ctx.fillStyle = CONCRETE;
      ctx.fill();
    }
  }
}

/** The places where a piece of road crosses the front of a building, with (dx, dy) into it and (ex, ey) along that front */
function gatesOn(road, ax, ay, dx, dy, length, buildings) {
  const gates = [];
  for (const bld of buildings) {
    const bb = bld.bbox;
    if (Math.max(ax, ax + dx * length) < bb.minX || Math.min(ax, ax + dx * length) > bb.maxX || Math.max(ay, ay + dy * length) < bb.minY || Math.min(ay, ay + dy * length) > bb.maxY) continue;
    for (const ring of bld.rings) {
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const [qx, qy] = [ring[j], ring[j + 1]];
        const size = Math.hypot(ring[i] - qx, ring[i + 1] - qy);
        if (size < 0.3) continue;
        const [ex, ey] = [(ring[i] - qx) / size, (ring[i + 1] - qy) / size];
        const k = dx * ey - dy * ex; // the sine of the angle between them
        if (Math.abs(k) < 0.3) continue;
        const t = ((qx - ax) * ey - (qy - ay) * ex) / k;
        const s = ((qx - ax) * dy - (qy - ay) * dx) / k;
        if (t < 0 || t > length || s < 0 || s > size) continue;
        const [x, y] = [ax + dx * t, ay + dy * t];
        const inside = (u) => buildings.some((o) => pointInRings(o.rings, x + dx * u, y + dy * u));
        const ahead = inside(0.7);
        if (ahead === inside(-0.7)) continue; // from one building into the next
        const way = ahead ? 1 : -1;
        const w = (Math.max(halfWidth(road, -1), halfWidth(road, 1)) + 0.3) / Math.abs(k);
        // Not round the corner of the building
        gates.push({ x, y, t, way, dx: dx * way, dy: dy * way, ex, ey, from: -Math.min(w, s + 0.2), to: Math.min(w, size - s + 0.2) });
      }
    }
  }
  return gates;
}

// ---------- What you see when you are under something ----------

/** The ground under bridges and in buildings is in the shade. covers: see levels.js */
export function paintShade(ctx, covers, passages) {
  ctx.fillStyle = 'rgba(16, 14, 44, 0.3)';
  ctx.beginPath();
  for (const cover of covers) if (cover.over === 0) for (const polygon of cover.outline) tracePath(ctx, polygon, true);
  ctx.fill();
  // The walls of a passage
  for (const [width, color] of [[0.7, INK], [0.3, '#8f8796']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (const road of passages) strokeSides(ctx, road.outline[0]);
  }
}

/** The inside of tunnels: walls, the road and lamps; paintRoads(roads) paints the roads */
export function paintTunnels(ctx, tunnels, paintRoads) {
  const outlines = tunnels.flatMap((road) => road.outline);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const outline of outlines) tracePath(ctx, outline, true);
  ctx.stroke();
  ctx.fillStyle = '#9a94a0';
  fillAll(ctx, outlines);
  paintRoads(tunnels);
  ctx.fillStyle = 'rgba(14, 12, 40, 0.38)';
  fillAll(ctx, outlines);
  // Lamps along both walls
  ctx.save();
  ctx.beginPath();
  for (const outline of outlines) tracePath(ctx, outline, true);
  ctx.clip();
  for (const road of tunnels) {
    const { left, right } = edgesOf(road);
    const reach = Math.max(GLOW.least, Math.min(GLOW.most, (left + right) * 0.45));
    along(road.pts, LAMP, (x, y, dx, dy) => {
      for (const side of [-1, 1]) {
        const [v, beyond] = side < 0 ? [-left + 0.15, -left - 0.7] : [right - 0.15, right + 0.7];
        // (No wall there: the tunnel goes on with the road beside this one)
        if (tunnels.some((other) => other !== road && pointInRings(other.outline, x - dy * beyond, y + dx * beyond))) continue;
        const [lx, ly] = [x - dy * v, y + dx * v];
        const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, reach);
        glow.addColorStop(0, `rgba(255, 224, 140, ${(GLOW.strong * reach) / GLOW.most})`);
        glow.addColorStop(1, 'rgba(255, 224, 140, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(lx - reach, ly - reach, reach * 2, reach * 2);
        ctx.fillStyle = '#fff3c4';
        ctx.fillRect(lx - 0.18, ly - 0.18, 0.36, 0.36);
      }
    });
  }
  ctx.restore();
}
