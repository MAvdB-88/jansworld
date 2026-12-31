/**
 * Bridges, viaducts and tunnels: what is above what. Everyone is on one of three levels: in a tunnel (-1), on the
 * ground (0) or on a bridge (1). You go from one level to another only through a mouth: the strip across the road
 * where a bridge or tunnel starts (scripts/goudaracer/structures.mjs puts those in the right place). So from under a
 * viaduct you can never drive onto it, and from a bridge you cannot fall off.
 *
 * Every cell of the terrain grid (render.js) tells what is there on each level. Railways on a viaduct and buildings
 * over a passage are above the ground too, but nobody drives there.
 */

import { F, SIDE } from './map.js';

/** Bits of a terrain cell. The lowest two: what is on the ground (TERRAIN in render.js) */
export const CELL = {
  GROUND: 3,
  DECK: 4, // a bridge
  TUNNEL: 8,
  SLIM: 16, // only wide enough for bikes and people: the bridge, or without a bridge the way on the ground (of a wall: it is low)
  SLIM_TUNNEL: 32,
  ROOF: 64, // a railway viaduct or a building over the ground
  MOUTH: 128 // you can go from the ground to the bridge or tunnel here
};

/** Bridges, tunnels and passages narrower than this (m) are only for bikes and people. (None is just a bit wider) */
export const SLIM_ROAD = 2.6;
/** ... which are vehicles narrower than this */
export const SLIM_VEHICLE = 1.4;
export const isSlim = (road) => road.width < SLIM_ROAD;

export const PARAPET = 0.35; // metres: how wide the edge of a deck is
const RAIL_DECK = 2.5; // metres from the middle of a railway to the edge of its viaduct
const RAMP = 18; // metres of road that go down to a tunnel, between walls
const RAMP_WALL = 0.7;
export const REACH = 14; // metres around a mouth where it matters to a vehicle
const FLARE = 0.5; // metres that a bridge or tunnel is wider at its mouth, on each side: nobody gets caught on the corner
const OUTSIDE = 1; // metres of a mouth before the bridge or tunnel ...
const INSIDE = 0.7; // ... and in it. After that you are on the other level
const MORE = 0.7; // ... and before it, to be sure

/** Metres from the middle of a road to the outer edge of its cycle lane and pavement; side: -1 left, 1 right */
export const halfWidth = (road, side) => road.width / 2 +
  (road.sides & (side < 0 ? SIDE.CYCLE_LEFT : SIDE.CYCLE_RIGHT) ? 1.6 : 0) + (road.sides & (side < 0 ? SIDE.WALK_LEFT : SIDE.WALK_RIGHT) ? 1.8 : 0);

/** Metres from the middle of a bridge or tunnel road to its edges: { left, right } */
export const edgesOf = (road) => road.deck || { left: halfWidth(road, -1) + 0.3, right: halfWidth(road, 1) + 0.3 };

/** The outline of a strip along a line: from left metres on its left to right metres on its right */
export function strip(pts, left, right) {
  const n = pts.length >> 1;
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    let nx = 0;
    let ny = 0;
    for (const j of [i - 1, i]) {
      if (j < 0 || j >= n - 1) continue;
      const dx = pts[j * 2 + 2] - pts[j * 2];
      const dy = pts[j * 2 + 3] - pts[j * 2 + 1];
      const l = Math.hypot(dx, dy) || 1;
      nx -= dy / l;
      ny += dx / l;
    }
    const l = Math.hypot(nx, ny) || 1;
    const k = (i > 0 && i < n - 1 ? Math.min(1.6, 2 / l) : 1) / l;
    const x = pts[i * 2];
    const y = pts[i * 2 + 1];
    out[i * 2] = x - nx * k * left;
    out[i * 2 + 1] = y - ny * k * left;
    const m = (2 * n - 1 - i) * 2;
    out[m] = x + nx * k * right;
    out[m + 1] = y + ny * k * right;
  }
  return out;
}

const boxOf = (polygons, pad = 0) => {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const pts of polygons) {
    for (let i = 0; i < pts.length; i += 2) {
      minX = Math.min(minX, pts[i]);
      maxX = Math.max(maxX, pts[i]);
      minY = Math.min(minY, pts[i + 1]);
      maxY = Math.max(maxY, pts[i + 1]);
    }
  }
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
};

/** Makes the box of a road or railway big enough for its bridge or tunnel, and the shadow of that */
function growBox(item) {
  const a = item.bbox;
  const b = boxOf([...item.outline, ...(item.floor || [])], 1.5);
  item.bbox = { minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) };
}

/** Unit direction of the line pts from its start (or, with end, from its end), and the length of its first piece */
function directionFrom(pts, end) {
  const i = end ? pts.length - 2 : 0;
  const j = end ? i - 2 : 2;
  const length = Math.hypot(pts[j] - pts[i], pts[j + 1] - pts[i + 1]) || 1;
  return { x: pts[i], y: pts[i + 1], dx: (pts[j] - pts[i]) / length, dy: (pts[j + 1] - pts[i + 1]) / length, length };
}

/** A shape across a mouth, from u0 to u1 metres into the bridge or tunnel; per end { u, left, right } */
function across({ x, y, dx, dy }, a, b) {
  const at = (u, v) => [x + dx * u - dy * v, y + dy * u + dx * v];
  return Float32Array.from([...at(a.u, -a.left), ...at(b.u, -b.left), ...at(b.u, b.right), ...at(a.u, a.right)]);
}

/**
 * Works out where everything is. A bridge or tunnel road gets an outline, a top (the outline without the railings) and a
 * floor (the part you can drive on, wider where you come in): lists of polygons that go round the same way, the first is
 * the road itself. Also open: per end whether you can get on there, and ends: whether it is the end of a jetty.
 */
export class Levels {
  constructor(map) {
    this.map = map;
    this.mouths = []; // { x, y, dx, dy: into the bridge or tunnel, left, right: metres to its edges, level, road, zone (list), apron, head, bbox }
    this.ramps = []; // { pts: from the mouth up to the ground, left, right, slim, mouth, bbox }
    this.covers = []; // { over: the level it hides, outline, building, road: the bridge, tunnel or passage itself (not of a railway), bbox }: see below.js
    const structures = map.roads.filter((road) => road.level);
    for (const road of structures) this.addRoad(road);
    this.addJoints(structures);
    for (const road of structures) {
      if (road.level < 0) this.addCover(-1, [strip(this.fromWall(road), edgesOf(road).left, edgesOf(road).right), ...road.outline.slice(1)], road);
      else if (road.flags & F.VIADUCT) this.addCover(0, road.outline, road);
    }
    for (const road of map.roads) {
      if (!(road.flags & F.PASSAGE)) continue;
      // Only the part of this that is in a building is under it
      road.outline = [strip(road.pts, halfWidth(road, -1) + 0.4, halfWidth(road, 1) + 0.4)];
      this.addCover(0, road.outline, road, true);
    }
    for (const line of map.lines) {
      if (line.type !== 'rail' || !line.level) continue;
      line.outline = [strip(line.pts, RAIL_DECK, RAIL_DECK)];
      growBox(line);
      this.addCover(0, line.outline);
      if (line.level > 1) this.addCover(1, line.outline);
    }
  }

  addCover(over, outline, road = null, building = false) {
    this.covers.push({ over, outline, road, building, bbox: boxOf(outline, 8) }); // (long vehicles are under it before their middle is)
  }

  /** The line of a tunnel from the wall over its entrance on */
  fromWall({ pts, open }) {
    const line = Array.from(pts);
    [0, 1].forEach((end) => {
      const { x, y, dx, dy, length } = directionFrom(line, end);
      if (open[end] && length > INSIDE + 0.1) line.splice(end ? line.length - 2 : 0, 2, x + dx * INSIDE, y + dy * INSIDE);
    });
    return line;
  }

  addRoad(road) {
    const { nodes, level, pts } = road;
    const { left, right } = edgesOf(road);
    const edge = level > 0 ? PARAPET : 0;
    road.outline = [strip(pts, left, right)];
    road.top = [strip(pts, left - edge, right - edge)];
    road.floor = [...road.top];
    road.ends = [false, false];
    road.open = [0, 1].map((end) => {
      const node = nodes[end ? nodes.length - 1 : 0];
      const others = this.map.roadsAtNode.get(node).filter((r) => r !== road);
      // On in another bridge, a jetty, or down to the ground
      if (others.length ? others.every((r) => r.level === level) : road.deck?.closed & (end + 1)) {
        road.ends[end] = !others.length;
        return false;
      }
      this.addMouth(road, end, end ? { left: right, right: left } : { left, right }, others);
      // The roads on the ground end straight there: round ends would lie on the water under the bridge
      for (const r of others) {
        if (r.level) continue;
        r.flat ||= [false, false];
        if (r.nodes[0] === node) r.flat[0] = true;
        if (r.nodes[r.nodes.length - 1] === node) r.flat[1] = true;
      }
      return true;
    });
    for (let i = 1; i < nodes.length - 1; i++) {
      for (const other of new Set(this.map.roadsAtNode.get(nodes[i]))) if (!other.level) this.addSideMouth(road, i, other);
    }
    growBox(road);
  }

  addMouth(road, end, { left, right }, others) {
    const { x, y, dx, dy, length } = directionFrom(road.pts, end);
    const mouth = { x, y, dx, dy, left, right, level: road.level, road, end };
    const edge = road.level > 0 ? PARAPET : 0;
    // The opening is a funnel: wider outside than inside
    const wide = { left: left + FLARE, right: right + FLARE };
    const size = (u) => {
      const less = (FLARE + edge) * Math.min(1, Math.max(0, u / 1.5));
      return { u, left: wide.left - less, right: wide.right - less };
    };
    const deep = Math.min(1.5, length);
    road.floor.push(across(mouth, size(-OUTSIDE), size(0)), across(mouth, size(0), size(deep)));
    // (more than a cell further out than the floor, and wider, so everything outside is a mouth. What is not floor does not count)
    const [out, edgeOf, inside] = [-OUTSIDE - MORE, 0, INSIDE].map((u) => ({ u, left: size(u).left + 0.3, right: size(u).right + 0.3 }));
    mouth.zone = [across(mouth, out, edgeOf), across(mouth, edgeOf, inside)];
    // No railing of another bridge in front of it
    mouth.front = across(mouth, { u: -OUTSIDE, left: left - edge, right: right - edge }, { u: 0, left: left - edge, right: right - edge });
    // The ground is always free of buildings and water there
    mouth.apron = across(mouth, { ...wide, u: others.length ? -OUTSIDE - 0.2 : -0.4 }, { ...wide, u: INSIDE });
    // Over the entrance of a tunnel is a wall
    if (road.level < 0) mouth.head = across(mouth, { ...wide, u: INSIDE }, { ...wide, u: INSIDE + 1 });
    this.push(mouth);
    if (road.level < 0) this.addRamp(mouth, others);
  }

  /** A path that joins a bridge or tunnel halfway */
  addSideMouth(road, i, other) {
    const { pts } = road;
    const x = pts[i * 2];
    const y = pts[i * 2 + 1];
    const node = road.nodes[i];
    const along = Math.atan2(pts[i * 2 + 3] - y, pts[i * 2 + 2] - x);
    const { left, right } = edgesOf(road);
    other.nodes.forEach((n, k) => {
      if (n !== node) return;
      for (const m of [k - 1, k + 1]) {
        if (m < 0 || m >= other.nodes.length) continue;
        const a = Math.atan2(other.pts[m * 2 + 1] - y, other.pts[m * 2] - x);
        const slope = Math.sin(a - along);
        const d = Math.max(0.3, (slope < 0 ? left : right) / Math.max(0.4, Math.abs(slope)) - 0.5);
        const mouth = {
          x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, dx: -Math.cos(a), dy: -Math.sin(a),
          left: halfWidth(other, 1), right: halfWidth(other, -1), level: road.level, road, side: true
        };
        const size = { left: mouth.left + 0.3, right: mouth.right + 0.3 };
        const zone = { left: size.left + 0.3, right: size.right + 0.3 };
        mouth.apron = across(mouth, { ...size, u: -OUTSIDE }, { ...size, u: INSIDE });
        mouth.zone = [across(mouth, { ...zone, u: -OUTSIDE - MORE }, { ...zone, u: INSIDE })];
        road.floor.push(mouth.apron);
        road.top.push(mouth.apron);
        this.push(mouth);
      }
    });
  }

  push(mouth) {
    const { x, y } = mouth;
    mouth.bbox = { minX: x - REACH, maxX: x + REACH, minY: y - REACH, maxY: y + REACH };
    this.mouths.push(mouth);
  }

  /** Where bridges or tunnels go on in each other at an angle, their edges leave a gap: fills those */
  addJoints(structures) {
    const ends = new Map();
    for (const road of structures) {
      for (const end of [0, 1]) {
        const node = road.nodes[end ? road.nodes.length - 1 : 0];
        if (!ends.has(node)) ends.set(node, []);
        ends.get(node).push({ road, end });
      }
    }
    for (const list of ends.values()) {
      for (const level of [-1, 1]) {
        const arms = list.filter((o) => o.road.level === level);
        // (Bridges that start beside each other do not leave one)
        const ways = arms.map(({ road, end }) => directionFrom(road.pts, end));
        if (!ways.some((a, i) => ways.slice(i + 1).some((b) => a.dx * b.dx + a.dy * b.dy < 0.3))) continue;
        const corners = (less) => {
          const points = arms.flatMap(({ road, end }) => {
            const mouth = directionFrom(road.pts, end);
            const { left, right } = edgesOf(road);
            const u = Math.min(0.3, mouth.length / 2);
            const size = { u, left: (end ? right : left) - less, right: (end ? left : right) - less };
            const p = across(mouth, size, size);
            return [[p[0], p[1]], [p[4], p[5]]];
          });
          const { x, y } = directionFrom(arms[0].road.pts, arms[0].end);
          points.sort((p, q) => Math.atan2(p[1] - y, p[0] - x) - Math.atan2(q[1] - y, q[0] - x));
          return Float32Array.from(points.flat());
        };
        // It belongs to the widest of them
        const { road } = arms.reduce((a, b) => (b.road.width > a.road.width ? b : a));
        road.outline.push(corners(0));
        const floor = corners(level > 0 ? PARAPET : 0);
        road.floor.push(floor);
        road.top.push(floor);
      }
    }
  }

  /** The road that goes down to a tunnel, from the first junction before it */
  addRamp(mouth, others) {
    const { map } = this;
    const { nodes } = mouth.road;
    const node = nodes[mouth.end ? nodes.length - 1 : 0];
    const next = others.filter((r) => !r.level).map((r) => {
      const at = r.nodes.indexOf(node);
      const step = at === 0 ? 1 : at === r.nodes.length - 1 ? -1 : 0;
      if (!step) return null;
      const dx = r.pts[(at + step) * 2] - mouth.x;
      const dy = r.pts[(at + step) * 2 + 1] - mouth.y;
      return { r, at, step, dot: (dx * mouth.dx + dy * mouth.dy) / (Math.hypot(dx, dy) || 1) };
    }).filter((o) => o && o.dot < -0.7).sort((a, b) => a.dot - b.dot)[0];
    if (!next) return;
    const { r, at, step } = next;
    const pts = [mouth.x, mouth.y];
    let left = RAMP;
    for (let i = at + step; i >= 0 && i < r.nodes.length && left > 0; i += step) {
      const x0 = pts[pts.length - 2];
      const y0 = pts[pts.length - 1];
      const dx = r.pts[i * 2] - x0;
      const dy = r.pts[i * 2 + 1] - y0;
      const l = Math.hypot(dx, dy) || 1;
      // Not into the next junction
      const junction = map.roadsAtNode.get(r.nodes[i]).filter((o) => o !== r);
      const room = junction.length ? l - 0.5 - Math.max(...junction.map((o) => o.width / 2)) : l;
      const k = Math.min(1, left / l, Math.max(0, room / l));
      if (k > 0.02) pts.push(x0 + dx * k, y0 + dy * k);
      left -= l;
      if (k < 1) break;
    }
    if (pts.length < 4) return;
    // (The ramp goes the other way than the mouth: left and right change places)
    const [toLeft, toRight] = [Math.max(halfWidth(r, -step), mouth.right - 0.3), Math.max(halfWidth(r, step), mouth.left - 0.3)];
    this.ramps.push({ pts: Float32Array.from(pts), left: toLeft, right: toRight, slim: isSlim(mouth.road), road: r, mouth, bbox: boxOf([pts], Math.max(toLeft, toRight) + 2) });
  }
}

/** The walls along a ramp down to a tunnel, as two lines in the middle of walls of this width */
export const rampWalls = (ramp, offsetLine, width = RAMP_WALL) => [-(ramp.left + width / 2), ramp.right + width / 2].map((off) => offsetLine(ramp.pts, off));
export const RAMP_WALL_WIDTH = RAMP_WALL;
