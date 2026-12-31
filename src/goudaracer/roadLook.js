/**
 * What roads look like where they start, end and meet: the outlines of everything paved, as polygons.
 * - A dead end is closed, with rounded corners and the pavement going round it. So is a street that goes on as a path.
 * - A side road stops at the edge of the road it comes out on, however skew it is, so that road goes on undisturbed.
 * - Corners between two roads are rounded, like kerbs, and a pavement that ends gets narrower first.
 * - A road stops where a bridge or tunnel starts (levels.js).
 *
 * A road is drawn as bands on top of each other (LAYER): the ink around it, the pavement, the cycle lanes and the
 * carriageway. All of this is worked out when a road is painted for the first time, so it costs nothing at the start.
 */

import { SIDE } from './map.js';
import { PARAPET } from './levels.js';

export const CYCLE_WIDTH = 1.6;
export const WALK_WIDTH = 1.8;

const STREETS = new Set(['pedestrian', 'track', 'service', 'busway', 'living_street', 'residential', 'unclassified', 'tertiary_link', 'tertiary',
  'secondary_link', 'secondary', 'primary_link', 'primary', 'trunk_link', 'trunk', 'motorway_link', 'motorway']);
/** A street, or only a path? */
export const isStreet = (road) => STREETS.has(road.kind);

/** ... or a way for bikes, which goes on through a pavement too */
const isWay = (road) => isStreet(road) || road.kind === 'cycleway';

const SIDEWAYS = 0.35; // a path beside the end of a street, not further on
const STRAIGHT = -0.72; // dot product of the directions of two arms that go on in each other
const BEND = -0.92; // ... with a bend that shows
const ON = 2.7; // radians: on a side with a wider angle than this a road goes on in another one, without a corner
const REACH = 26; // metres of an arm that matter for a corner
const FAR = 80; // ... between two arms that leave in almost the same direction
const NARROW = 0.4; // radians: the angle between such arms
const NOSE = 0.6; // metres: how round the grass between those starts
/** Metres of ink around a road */
export const inkPad = (road) => (isStreet(road) || road.kind === 'cycleway' ? 0.3 : 0.17);
/** Metres of ink between a carriageway and its pavement */
export const KERB = 0.15;
const MAX_ROADS = 4000; // outlines to remember
const FADE = 2.5; // metres in which a pavement comes to an end
const SPIKE = 0.5; // metres that the end of a side road can have a point
const WIDE = 30; // metres of a line across a road, on each side
const BACK = 14; // metres that the edge of a road is made longer at most, to reach the line where it stops
const AHEAD = 18; // metres of a side road at most that lie under the main road

/** Where the edge of a band is, from the middle of the road: the carriageway, with cycle lane, with pavement */
const CAR = 0;
const CYCLE = 1;
const OUTER = 2;

const unit = (x, y) => {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};

/** The line pts (x, y, ...) moved sideways: off metres to the right at every point. Outside bends are round */
function moveSideways(pts, off) {
  const n = pts.length >> 1;
  const out = [];
  let [px, py] = [0, 0];
  for (let i = 0; i < n; i++) {
    const x = pts[i * 2];
    const y = pts[i * 2 + 1];
    const o = typeof off === 'number' ? off : off[i];
    const last = i === n - 1;
    const [dx, dy] = last ? [px, py] : unit(pts[i * 2 + 2] - x, pts[i * 2 + 3] - y);
    if (!i || last) {
      out.push(x - dy * o, y + dx * o);
    } else {
      const cross = px * dy - py * dx; // positive: turns right
      const dot = px * dx + py * dy;
      if (cross * o < 0 && dot < 0.94) {
        const a0 = Math.atan2(px * o, -py * o);
        const turn = Math.atan2(cross, dot);
        const steps = Math.ceil(Math.abs(turn) / 0.35);
        for (let k = 0; k <= steps; k++) {
          const a = a0 + (turn * k) / steps;
          out.push(x + Math.cos(a) * Math.abs(o), y + Math.sin(a) * Math.abs(o));
        }
      } else {
        const [mx, my] = unit(-py - dy, px + dx);
        // (Up to where both sides cross, unless the pieces of road are too short for that)
        const half = Math.sqrt((1 + dot) / 2);
        const room = Math.min(Math.hypot(x - pts[i * 2 - 2], y - pts[i * 2 - 1]), Math.hypot(pts[i * 2 + 2] - x, pts[i * 2 + 3] - y));
        const fits = Math.abs(o) * Math.sqrt(Math.max(0, 1 - half * half)) < room * half;
        const k = Math.min(fits ? 12 : 2.5, 1 / Math.max(0.08, half));
        out.push(x + mx * o * k, y + my * o * k);
      }
    }
    [px, py] = [dx, dy];
  }
  return out;
}

const reversed = (pts) => {
  const out = [];
  for (let i = pts.length - 2; i >= 0; i -= 2) out.push(pts[i], pts[i + 1]);
  return out;
};

/**
 * The line pts from where it comes out over the line `stop` on (that goes from its left to its right), made longer to
 * reach it: { pts, d: how far along pts that is, at: how far along `stop`, in pieces }. Null when it never comes out.
 * When it does more than once that is the last time, or the one closest to d = near
 */
function startAt(pts, stop, near) {
  const [dx, dy] = unit(pts[2] - pts[0], pts[3] - pts[1]);
  const line = [pts[0] - dx * BACK, pts[1] - dy * BACK, ...pts.slice(2)];
  let found = null;
  let walked = -BACK;
  for (let i = 0; i < line.length - 2 && walked < AHEAD; i += 2) {
    const [rx, ry] = [line[i + 2] - line[i], line[i + 3] - line[i + 1]];
    for (let j = 0; j < stop.length - 2; j += 2) {
      const [sx, sy] = [stop[j + 2] - stop[j], stop[j + 3] - stop[j + 1]];
      const k = sx * ry - sy * rx;
      if (k > -1e-9) continue; // that is going in, or along it
      const [wx, wy] = [line[i] - stop[j], line[i + 1] - stop[j + 1]];
      const t = (sy * wx - sx * wy) / k;
      const u = (ry * wx - rx * wy) / k;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const d = walked + t * Math.hypot(rx, ry);
      if (!found || (near === undefined ? d > found.d : Math.abs(d - near) < Math.abs(found.d - near))) found = { d, pts: [line[i] + rx * t, line[i + 1] + ry * t, ...line.slice(i + 2)], at: j / 2 + u };
    }
    walked += Math.hypot(rx, ry);
  }
  return found;
}

/** The points of a line between two places on it (in pieces, as in startAt), in that order */
function pointsBetween(line, from, to) {
  const out = [];
  if (from <= to) for (let i = Math.ceil(from + 1e-6); i < to; i++) out.push(line[i * 2], line[i * 2 + 1]);
  else for (let i = Math.floor(from - 1e-6); i > to; i--) out.push(line[i * 2], line[i * 2 + 1]);
  return out;
}

/** A long line across the direction (nx, ny) at a point, from the left to the right of that direction */
const lineAcross = (x, y, nx, ny) => [x + ny * WIDE, y - nx * WIDE, x - ny * WIDE, y + nx * WIDE];

/**
 * A round curve from (x0, y0), where you come along the direction (dx0, dy0), to (x1, y1), where you go on along
 * (dx1, dy1): points [x, y, nx, ny], with the direction to its left
 */
function bow(x0, y0, dx0, dy0, x1, y1, dx1, dy1) {
  const turn = Math.acos(Math.max(-1, Math.min(1, dx0 * dx1 + dy0 * dy1)));
  const [wx, wy] = [x1 - x0, y1 - y0];
  // How far it is to where those two directions cross
  const k = dx0 * dy1 - dy0 * dx1;
  const t0 = (wx * dy1 - wy * dx1) / k;
  const t1 = (wy * dx0 - wx * dy0) / k;
  const part = turn > 0.01 ? (4 / 3) * (Math.tan(turn / 4) / Math.tan(turn / 2)) : 2 / 3;
  let [h0, h1] = [t0 * part, t1 * part];
  // (When that is too far away: as in a part of a circle)
  if (!(t0 > 0 && t1 > 0 && t0 < 40 && t1 < 40)) h0 = h1 = ((2 / 3) * Math.hypot(wx, wy) * Math.tan(turn / 4)) / Math.max(0.05, Math.sin(turn / 2));
  const [ax, ay] = [x0 + dx0 * h0, y0 + dy0 * h0];
  const [bx, by] = [x1 - dx1 * h1, y1 - dy1 * h1];
  const out = [];
  const n = Math.max(4, Math.ceil(turn / 0.25));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const s = 1 - t;
    const [p, q, r, v] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
    const [ex, ey] = i === 0 ? [dx0, dy0] : i === n ? [dx1, dy1] : unit(
      s * s * (ax - x0) + 2 * s * t * (bx - ax) + t * t * (x1 - bx),
      s * s * (ay - y0) + 2 * s * t * (by - ay) + t * t * (y1 - by)
    );
    out.push([p * x0 + q * ax + r * bx + v * x1, p * y0 + q * ay + r * by + v * y1, ey, -ex]);
  }
  return out;
}

/** Points on a smooth curve that starts along (x0, y0) to (cx, cy) and ends along (cx, cy) to (x1, y1) */
function curve(x0, y0, cx, cy, x1, y1) {
  const out = [];
  const n = 7;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const a = (1 - t) * (1 - t);
    const b = 2 * t * (1 - t);
    out.push(a * x0 + b * cx + t * t * x1, a * y0 + b * cy + t * t * y1);
  }
  return out;
}

/** Goes round the end of a road with corners of radius r: from the end of the line one to the start of the line two, instead of those two points */
function roundEnd(one, two, r) {
  const n = one.length;
  const [ax, ay, bx, by] = [one[n - 2], one[n - 1], two[0], two[1]];
  const corner = (x, y, x0, y0, x1, y1) => {
    const [ux, uy] = unit(x0 - x, y0 - y);
    const [vx, vy] = unit(x1 - x, y1 - y);
    const a = Math.min(r, Math.hypot(x0 - x, y0 - y) * 0.9);
    const b = Math.min(r, Math.hypot(x1 - x, y1 - y) * 0.9);
    return [x + ux * a, y + uy * a, x, y, x + vx * b, y + vy * b];
  };
  const half = [(ax + bx) / 2, (ay + by) / 2];
  return [...curve(...corner(ax, ay, one[n - 4], one[n - 3], ...half)), ...curve(...corner(bx, by, ...half, two[2], two[3]))];
}

/**
 * Where two lines cross first (each from its start): { x, y, i, j: the pieces, behind }, or null. The start of each is
 * made longer, back to where it came from; behind: is it there that they cross?
 */
function crossing(a, b) {
  const longer = (p) => {
    const [dx, dy] = unit(p[2] - p[0], p[3] - p[1]);
    return [p[0] - dx * 9, p[1] - dy * 9, ...p.slice(2)];
  };
  const p = longer(a);
  const q = longer(b);
  for (let sum = 0; sum <= p.length / 2 + q.length / 2 - 4; sum++) {
    for (let i = Math.max(0, sum - (q.length / 2 - 2)); i <= Math.min(sum, p.length / 2 - 2); i++) {
      const j = sum - i;
      const rx = p[i * 2 + 2] - p[i * 2];
      const ry = p[i * 2 + 3] - p[i * 2 + 1];
      const sx = q[j * 2 + 2] - q[j * 2];
      const sy = q[j * 2 + 3] - q[j * 2 + 1];
      const k = rx * sy - ry * sx;
      if (Math.abs(k) < 1e-9) continue;
      const wx = q[j * 2] - p[i * 2];
      const wy = q[j * 2 + 1] - p[i * 2 + 1];
      const t = (wx * sy - wy * sx) / k;
      const u = (wx * ry - wy * rx) / k;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const behind = (!i && t * Math.hypot(rx, ry) < 9) || (!j && u * Math.hypot(sx, sy) < 9);
      return { x: p[i * 2] + rx * t, y: p[i * 2 + 1] + ry * t, i, j, behind };
    }
  }
  return null;
}

/** The point `far` metres along a line from the point c ({ x, y }) on its piece i, and the points up to there */
function along(pts, c, i, far) {
  const out = [];
  let { x, y } = c;
  for (let k = i + 1; k * 2 < pts.length; k++) {
    const l = Math.hypot(pts[k * 2] - x, pts[k * 2 + 1] - y);
    if (l >= far) {
      out.push(x + ((pts[k * 2] - x) * far) / (l || 1), y + ((pts[k * 2 + 1] - y) * far) / (l || 1));
      return out;
    }
    far -= l;
    x = pts[k * 2];
    y = pts[k * 2 + 1];
    out.push(x, y);
  }
  return out;
}

const lengthOf = (pts) => {
  let l = 0;
  for (let i = 2; i < pts.length; i += 2) l += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return l;
};

/** The outline around a number of points, without dents */
function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const h = [];
    for (const q of list) {
      while (h.length > 1) {
        const [a, b] = [h[h.length - 2], h[h.length - 1]];
        if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break;
        h.pop();
      }
      h.push(q);
    }
    return h.slice(0, -1);
  };
  return [...half(p), ...half(p.reverse())].flat();
}

export class RoadLook {
  /** orderOf(road): roads with a higher number are painted over the others; surfaceOf(road): what it is made of; isWater(x, y): is there water? */
  constructor(map, orderOf, surfaceOf, isWater = () => false) {
    this.map = map;
    this.orderOf = orderOf;
    this.surfaceOf = surfaceOf;
    this.isWater = isWater;
    this.nodes = new Map(); // node -> what is there
    this.roads = new Map(); // road -> its outlines
  }

  /** Forgets everything when it is getting to be a lot */
  tidy() {
    if (this.roads.size < MAX_ROADS) return;
    this.roads.clear();
    this.nodes.clear();
  }

  // ---------- Roads ----------

  /** Metres from the middle of the road to its edges at every point of its line: { pts, hw, sh } as in roadShape.js */
  shapeOf(road) {
    if (road.shape) return road.shape;
    const known = this.roads.get(road)?.shape;
    if (known) return known;
    const { pts } = road;
    const n = pts.length >> 1;
    const hw = new Array(n).fill(road.width / 2);
    // A path gets as narrow as the one it goes on in
    const line = Array.from(pts);
    for (const end of [1, 0]) {
      const to = this.narrowsTo(road, end);
      if (!to) continue;
      const i = end ? line.length - 2 : 0;
      const j = end ? i - 2 : 2;
      const l = Math.hypot(line[j] - line[i], line[j + 1] - line[i + 1]);
      if (l > 3.5) {
        const t = 3 / l;
        const mid = [line[i] + (line[j] - line[i]) * t, line[i + 1] + (line[j + 1] - line[i + 1]) * t];
        line.splice(end ? i : 2, 0, ...mid);
        hw.splice(end ? hw.length - 1 : 1, 0, road.width / 2);
      }
      hw[end ? hw.length - 1 : 0] = to;
    }
    const shape = { pts: line, hw, sh: new Array(hw.length).fill(0) };
    this.entry(road).shape = shape;
    return shape;
  }

  /** Half the width of the narrower path that this path goes on in at an end, or 0 */
  narrowsTo(road, end) {
    const node = road.nodes[end ? road.nodes.length - 1 : 0];
    const others = this.map.roadsAtNode.get(node).filter((r) => r !== road);
    if (others.length !== 1 || isStreet(others[0]) || others[0].width > road.width - 0.2) return 0;
    const { nodes, width } = others[0];
    return nodes[0] === node || nodes[nodes.length - 1] === node ? width / 2 : 0;
  }

  entry(road) {
    let e = this.roads.get(road);
    if (!e) this.roads.set(road, (e = {}));
    return e;
  }

  /** Extra metres outside the carriageway on a side (-1 left, 1 right), up to an edge (CAR, CYCLE or OUTER) */
  extra(road, side, edge) {
    const { sides } = road;
    return (edge >= CYCLE && sides & (side < 0 ? SIDE.CYCLE_LEFT : SIDE.CYCLE_RIGHT) ? CYCLE_WIDTH : 0) +
      (edge >= OUTER && sides & (side < 0 ? SIDE.WALK_LEFT : SIDE.WALK_RIGHT) ? WALK_WIDTH : 0);
  }

  /** The line of an edge of the road, pad metres further out */
  edgeLine(road, side, edge, pad = 0) {
    const { line, off } = this.offsets(road, side, edge);
    return moveSideways(line, pad ? off.map((o) => o + side * pad) : off);
  }

  /** The middle of the road, and how far an edge is to the right of it at every point: { line, off, added: points before the second one } */
  offsets(road, side, edge) {
    const entry = this.entry(road);
    const name = `off${side},${edge}`;
    if (entry[name]) return entry[name];
    const { pts, hw, sh } = this.shapeOf(road);
    const more = this.extra(road, side, edge);
    const line = Array.from(pts);
    const off = Array.from(hw, (w, i) => sh[i] + side * (w + more));
    let added = 0;
    // Where the road goes on without this pavement or cycle lane, that comes to an end gradually
    for (const end of more ? [1, 0] : []) {
      const beyond = this.extraBeyond(road, end, side, edge);
      if (beyond > more - 0.1) continue;
      const i = end ? off.length - 1 : 0;
      const j = end ? i - 1 : 1;
      const l = Math.hypot(line[j * 2] - line[i * 2], line[j * 2 + 1] - line[i * 2 + 1]);
      const o = off[i] - side * (more - beyond);
      if (l > FADE + 0.3) {
        const t = FADE / l;
        const mid = [line[i * 2] + (line[j * 2] - line[i * 2]) * t, line[i * 2 + 1] + (line[j * 2 + 1] - line[i * 2 + 1]) * t];
        line.splice(end ? i * 2 : 2, 0, ...mid);
        off.splice(end ? i : 1, 0, off[i] + (off[j] - off[i]) * t);
        if (!end) added = 1;
      }
      off[end ? off.length - 1 : 0] = o;
    }
    return (entry[name] = { line, off, added });
  }

  /** The same as extra, of the road that goes on on that side of this one at an end. (Infinity when there is a corner) */
  extraBeyond(road, end, side, edge) {
    const last = road.nodes.length - 1;
    const here = this.nodeAt(road.nodes[end ? last : 0]);
    const me = here.arms.find((a) => a.road === road && a.end && a.i === (end ? last : 0));
    const way = side * me.step; // 1: right as you leave the node
    const turnTo = (a) => (way * (a.angle - me.angle) + Math.PI * 4) % (Math.PI * 2);
    const ways = here.arms.filter((a) => a !== me && isWay(a.road)).sort((a, b) => turnTo(a) - turnTo(b));
    const next = ways.find((a) => a.street === me.street) || (!me.street && ways[0]);
    if (!next || !isWay(road) || next.road === road || turnTo(ways[0]) < ON) return Infinity;
    if (road.level && !next.level) return Infinity; // on a bridge it starts at once
    // A pavement can end where a path comes out on it
    const path = here.arms.find((a) => a !== me && !isWay(a.road) && turnTo(a) < turnTo(next));
    if (path && Math.abs(me.dx * path.dx + me.dy * path.dy) < 0.5) return Infinity;
    // (Seen from the node left and right change places)
    const further = ways.filter((a) => turnTo(a) <= turnTo(next) || (a.street === me.street && turnTo(a) < Math.PI * 2 - ON));
    // Cycle lane goes on in cycle lane, and pavement in pavement
    const own = [CYCLE, OUTER].map((to) => this.extra(road, side, to));
    return Math.max(...further.map((a) => {
      const [cycle, all] = [CYCLE, OUTER].map((to) => this.extra(a.road, -way * a.step, to));
      return Math.min(own[0], cycle) + (edge >= OUTER ? Math.min(own[1] - own[0], all - cycle) : 0);
    }));
  }

  /**
   * A band of the road up to an edge on both sides, pad metres wider, as { polygon, left, right, exits, line, width }: a
   * polygon with its sides, where those start at both ends (startAt), and for bends so sharp that the polygon folds over
   * a line to draw with that width too. under: is it so short that it does not come out from under the road at an end?
   */
  band(road, edge, pad = 0) {
    const entry = this.entry(road);
    const name = `${edge},${pad}`;
    if (entry[name]) return entry[name];
    const cuts = [this.cutOf(road, 0), this.cutOf(road, 1)];
    let left = this.edgeLine(road, -1, edge, pad);
    let right = this.edgeLine(road, 1, edge, pad);
    // Pavements on both sides go round a closed end, unless there is water
    const both = edge === OUTER && [-1, 1].every((side) => this.extra(road, side, OUTER) > this.extra(road, side, CYCLE));
    const round = cuts.map(({ closed, x, y, nx, ny }) => (both && closed && !this.isWater(x - nx * WALK_WIDTH, y - ny * WALK_WIDTH) ? WALK_WIDTH : 0));
    // Along the left edge to the end, across, back along the right edge, and across again
    const known = pad ? this.band(road, edge).exits : [];
    const exits = [];
    const across = [0, 1].map((end) => {
      const cut = cuts[end];
      const further = cut.closed ? pad + round[end] : 0;
      const stop = further ? lineAcross(cut.x - cut.nx * further, cut.y - cut.ny * further, cut.nx, cut.ny) : cut.stop;
      // (Seen from the end into the road left and right change places)
      const [l, r] = (end ? [right, left] : [left, right]).map((line, i) => startAt(end ? reversed(line) : line, stop, known[end]?.[i]));
      if (!l || !r) return []; // all of it lies on the other road
      exits[end] = [l.d, r.d];
      [left, right] = end ? [reversed(r.pts), reversed(l.pts)] : [l.pts, r.pts];
      if (cut.closed) return cut.closed + further;
      return pointsBetween(stop, r.at, l.at);
    });
    const back = reversed(right);
    const [across0, across1] = [[back, left], [left, back]].map(([one, two], end) => (Array.isArray(across[end]) ? across[end] : roundEnd(one, two, across[end])));
    const [gone0, gone1] = across.map((a) => (Array.isArray(a) ? 0 : 2));
    const polygon = [...left.slice(gone0, left.length - gone1), ...across1, ...back.slice(gone1, back.length - gone0), ...across0];
    const folds = this.folds(road, Math.max(...[-1, 1].map((side) => this.extra(road, side, edge))) + pad);
    return (entry[name] = { polygon, left, right, exits, under: !exits[0] || !exits[1], ...(folds ? this.inner(road, cuts, left, right, pad) : { line: null }) });
  }

  /** Does an edge this many metres outside the carriageway cross itself on the inside of a bend? */
  folds(road, more) {
    const { pts, hw } = this.shapeOf(road);
    let before = 0; // metres of the piece of road that its first bend takes
    for (let i = 0; i < hw.length - 1; i++) {
      const [dx, dy] = [pts[i * 2 + 2] - pts[i * 2], pts[i * 2 + 3] - pts[i * 2 + 1]];
      let after = 0;
      if (i < hw.length - 2) {
        const [ex, ey] = [pts[i * 2 + 4] - pts[i * 2 + 2], pts[i * 2 + 5] - pts[i * 2 + 3]];
        after = (hw[i + 1] + more) * Math.tan(Math.min(1.5, Math.abs(Math.atan2(dx * ey - dy * ex, dx * ex + dy * ey)) / 2));
      }
      if (before + after > Math.hypot(dx, dy)) return true;
      before = after;
    }
    return false;
  }

  /** The line to draw inside a band */
  inner(road, cuts, left, right, pad) {
    const { pts, hw } = this.shapeOf(road);
    let line = Array.from(pts);
    for (const end of [0, 1]) {
      if (end) line = reversed(line);
      const [x, y] = line;
      const [dx, dy] = unit(line[2] - x, line[3] - y);
      const corner = (edge) => (end ? edge.slice(-2) : edge.slice(0, 2));
      const into = Math.max(cuts[end].closed && 0.3, ...[left, right].map((edge) => (corner(edge)[0] - x) * dx + (corner(edge)[1] - y) * dy));
      const rest = lengthOf(line);
      if (into > 0 && rest > into + 0.2) line = this.without(line, into);
      else if (into > 0) return { line: null };
      if (end) line = reversed(line);
    }
    return { line, width: 2 * (Math.min(...hw) + pad) };
  }

  /** A line without its first metres */
  without(line, metres) {
    const rest = [];
    let left = metres;
    for (let i = 2; i < line.length; i += 2) {
      const l = Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
      if (!rest.length && l <= left) {
        left -= l;
        continue;
      }
      if (!rest.length) rest.push(line[i - 2] + ((line[i] - line[i - 2]) * left) / l, line[i - 1] + ((line[i + 1] - line[i - 1]) * left) / l);
      rest.push(line[i], line[i + 1]);
    }
    return rest;
  }

  // ---------- Nodes ----------

  nodeAt(node) {
    const known = this.nodes.get(node);
    if (known) return known;
    const arms = [];
    const here = { node, x: this.map.nx[node], y: this.map.ny[node], arms, mains: [], corners: null };
    this.nodes.set(node, here); // (shapeOf looks at the nodes too)
    for (const road of new Set(this.map.roadsAtNode.get(node))) {
      const last = road.nodes.length - 1;
      road.nodes.forEach((n, i) => {
        if (n !== node) return;
        for (const step of [1, -1]) {
          if (i + step < 0 || i + step > last) continue;
          arms.push(this.arm(road, i, step, i === 0 || i === last));
        }
      });
    }
    arms.sort((a, b) => a.angle - b.angle);
    return here;
  }

  /** The roads that leave a node on a level, in the order in which they go round it. (From the ground you go on over a bridge) */
  armsOn(here, level) {
    return level ? here.arms.filter((a) => a.level === level) : here.arms;
  }

  /** The two of those that go on in each other, or null */
  mainOf(here, level) {
    if (here.mains[level + 1] !== undefined) return here.mains[level + 1];
    const arms = this.armsOn(here, level);
    // Where streets meet, the paths there do not count
    const streets = arms.filter((a) => a.street);
    const pool = streets.length > 1 ? streets : arms;
    let main = null;
    let best = -Infinity;
    pool.forEach((a, i) => pool.slice(i + 1).forEach((b) => {
      const dot = a.dx * b.dx + a.dy * b.dy;
      if (dot > STRAIGHT) return;
      const score = Math.min(a.order, b.order) + (a.road === b.road ? 2.5 : 0) + (a.road.name && a.road.name === b.road.name ? 1 : 0) - dot * 2 + Math.min(a.road.width, b.road.width) / 5;
      if (score > best) {
        best = score;
        main = [a, b];
      }
    }));
    return (here.mains[level + 1] = main);
  }

  /** The street that stops at a node where only paths go on, or null */
  closedAt(here, level) {
    const arms = this.armsOn(here, level);
    const streets = arms.filter((a) => a.street);
    const main = this.mainOf(here, level);
    const [street] = streets;
    if (streets.length !== 1 || !street.end) return null;
    return !main || main.includes(street) || arms.some((a) => a.dx * street.dx + a.dy * street.dy < BEND) ? street : null;
  }

  arm(road, i, step, end) {
    const { pts } = road;
    const [x, y] = [pts[i * 2], pts[i * 2 + 1]];
    let j = i + step;
    // (Not by a first piece of a few centimetres)
    while (j + step >= 0 && j + step < pts.length / 2 && Math.hypot(pts[j * 2] - x, pts[j * 2 + 1] - y) < 0.8) j += step;
    const [dx, dy] = unit(pts[j * 2] - x, pts[j * 2 + 1] - y);
    const shape = this.shapeOf(road);
    let at = i === 0 ? 0 : shape.hw.length - 1;
    if (!end) while (at && Math.hypot(shape.pts[at * 2] - x, shape.pts[at * 2 + 1] - y) > 0.01) at--;
    // side: 1 right of the arm, as you leave the node
    const extra = (side, edge) => Math.min(this.extra(road, side, edge), end && edge > CAR ? this.extraBeyond(road, i ? 1 : 0, side, edge) : Infinity);
    const reach = (side, edge) => shape.hw[at] + side * step * shape.sh[at] + extra(side * step, edge);
    const whole = (end && shape.whole?.[i ? 1 : 0]) || null; // the road of which this is a lane here
    return { road, i, step, end, at, x, y, dx, dy, angle: Math.atan2(dy, dx), street: isStreet(road), order: this.orderOf(road), level: road.level, reach, whole };
  }

  /** Part of the edge of an arm, from the node on: side 1 is right as you leave the node */
  armEdge(arm, side, edge, pad = 0, reach = REACH) {
    const { road, i, at, step } = arm;
    const { line: pts, off: offsets, added } = this.offsets(road, side * step, edge);
    const line = [];
    const off = [];
    let left = reach;
    const n = offsets.length;
    for (let k = !i ? 0 : i === road.nodes.length - 1 ? n - 1 : at + added; k >= 0 && k < n && left > 0; k += step) {
      if (line.length) left -= Math.hypot(pts[k * 2] - line[line.length - 2], pts[k * 2 + 1] - line[line.length - 1]);
      line.push(pts[k * 2], pts[k * 2 + 1]);
      off.push(step * offsets[k] + side * pad);
    }
    return moveSideways(line, off);
  }

  /**
   * How a road ends, seen from there into the road: { stop: the line where it stops, from its left to its right,
   * closed: the radius of its corners, or 0 when it is open, x, y, nx, ny: a point on a straight stop and its direction }
   */
  cutOf(road, end) {
    const entry = this.entry(road);
    const name = end ? 'cut1' : 'cut0';
    if (entry[name]) return entry[name];
    const last = road.nodes.length - 1;
    const here = this.nodeAt(road.nodes[end ? last : 0]);
    const me = here.arms.find((a) => a.road === road && a.end && a.i === (end ? last : 0));
    return (entry[name] = this.cut(here, me));
  }

  cut(here, me) {
    const straight = (nx, ny, back = 0, closed = 0) => {
      const [x, y] = [here.x - nx * back, here.y - ny * back];
      return { stop: lineAcross(x, y, nx, ny), closed, x, y, nx, ny };
    };
    const arms = this.armsOn(here, me.level);
    const others = arms.filter((a) => a !== me);
    // A bridge starts at its entrance, and the end of a jetty has an edge
    if (me.level && !others.length) return straight(me.dx, me.dy, here.arms.length > 1 ? 0 : -PARAPET);
    const radius = me.road.kind === 'steps' ? 0.1 : Math.min(me.street ? 1.3 : 0.9, me.road.width / 2);
    if (!others.length) return straight(me.dx, me.dy, 0, this.atBorder(here) ? 0 : radius);

    // A street that goes on as paths only stops here, and those come out from under it: at its end or its sides
    const closed = others.some((a) => a.level !== me.level) ? null : this.closedAt(here, me.level);
    if (closed) {
      const { dx, dy } = closed;
      const beside = others.concat(me).filter((a) => a !== closed && !(a.dx * dx + a.dy * dy < -SIDEWAYS));
      const further = beside.length ? Math.max(...beside.map((a) => a.road.width / 2)) + 0.3 : 0;
      if (closed === me) return straight(dx, dy, further, further ? 0.4 : radius);
      if (!beside.includes(me)) return straight(-dx, -dy, 0.4 - further);
      const side = dx * me.dy - dy * me.dx > 0 ? 1 : -1;
      return straight(-dy * side, dx * side, Math.min(0.4, closed.road.width / 4) - closed.reach(side, OUTER));
    }
    const main = this.mainOf(here, me.level);
    // (The lanes of a road that splits all go on from the end of that road)
    const whole = me.whole && others.find((a) => a.end && a.road === me.whole);
    const partner = whole || others.find((a) => a.whole === me.road) || (main?.includes(me) ? main.find((a) => a !== me) : others.length === 1 ? others[0] : null);
    if (partner) {
      // Under the start of a bridge, or into a tunnel
      if (partner.level !== me.level) return straight(me.dx, me.dy, partner.level > 0 ? 0.3 : 1);
      if (whole) return straight(-whole.dx, -whole.dy, 0.06);
      if (partner.whole === me.road) return straight(me.dx, me.dy, 0.06);
      // Round a real bend goes a piece of a circle (addBend)
      if (me.dx * partner.dx + me.dy * partner.dy > BEND) return straight(me.dx, me.dy, 0.05);
      const [nx, ny] = unit(me.dx - partner.dx, me.dy - partner.dy);
      return straight(nx, ny, 0.06);
    }
    if (!main) return straight(me.dx, me.dy, 0.05);

    // A side road: up to the edges of the main road that it lies between. Only a path stops at a pavement
    const edge = isWay(me.road) ? CYCLE : OUTER;
    // Under the carriageway, but not over a cycle lane or pavement
    const under = (arm, side) => (me.order < arm.order && arm.reach(side, edge) - arm.reach(side, CAR) < 0.01 ? Math.min(0.6, arm.road.width / 4) : 0.1);
    // (The lanes of a road that splits lie beside each other)
    const among = arms.filter((arm) => main.includes(arm) || (arm !== me && arm.whole && !me.whole));
    const [before, next] = [this.neighbour(arms, me, -1, among), this.neighbour(arms, me, 1, among)];
    const a = this.armEdge(before, 1, edge, -under(before, 1));
    const b = this.armEdge(next, -1, edge, -under(next, -1));
    const c = crossing(a, b);
    const stop = c && !c.behind ? [...reversed(a.slice(c.i * 2 + 2)), c.x, c.y, ...b.slice(c.j * 2 + 2)] : [...reversed(a), ...b];
    return { stop, closed: 0 };
  }

  /** Does the map stop here? */
  atBorder({ x, y }) {
    const { minX, minY, maxX, maxY } = this.map.bounds;
    return x < minX + 2 || y < minY + 2 || x > maxX - 2 || y > maxY - 2;
  }

  /** The next of these arms going round the node from an arm (way 1: clockwise on the screen) */
  neighbour(arms, me, way, among) {
    const n = arms.length;
    const at = arms.indexOf(me);
    for (let k = 1; k < n; k++) {
      const arm = arms[(at + way * k + n * k) % n];
      if (among.includes(arm)) return arm;
    }
    return among[0];
  }

  /**
   * The rounded corners between the roads at a node, and the patch in the middle when none of them goes straight on:
   * [{ road: whose surface it has, roads: around it, ink, pavement, kerb, cycle, surface: polygons, or undefined, thin(): a
   * thin line of ink }]
   */
  cornersAt(node) {
    const here = this.nodeAt(node);
    if (here.corners) return here.corners;
    here.corners = [];
    for (const level of new Set(here.arms.map((a) => a.level))) {
      const arms = here.arms.filter((a) => a.level === level);
      const main = this.mainOf(here, level);
      if (arms.length > 1) arms.forEach((a, i) => this.addCorner(here, a, arms[(i + 1) % arms.length], main));
      if (main || arms.length === 2) {
        const [a, b] = main || arms;
        if (level || a.level === level || b.level === level) this.addBend(here, a, b);
      } else {
        const streets = arms.filter((a) => a.street);
        const middle = streets.length ? streets : arms;
        if (middle.length > 1) this.addPatch(here, middle);
      }
      if (main && level === main[0].level && level === main[1].level) {
        this.flatten(here, arms, main);
        this.stopLanes(here, arms, main);
      }
    }
    return here.corners;
  }

  addCorner(here, a, b, main) {
    let turn = b.angle - a.angle;
    if (turn <= 0) turn += Math.PI * 2;
    if (turn > ON) return;
    if (a.whole && a.whole === b.whole && this.addNose(here, a, b)) return;
    const reach = turn < NARROW ? FAR : REACH;
    const side = main && main.includes(a) !== main.includes(b) ? (main.includes(a) ? b : a) : a.order < b.order ? a : b;
    const paths = !isWay(a.road) || !isWay(b.road);
    const small = Math.min(a.road.width, b.road.width) / 2;
    const r = a.street && b.street ? Math.min(5, 1 + small * 0.9) : a.street !== b.street ? 0.7 : 0.5 + small * 0.6;
    // A path comes out on the pavement, a street goes on through it
    const edge = paths ? OUTER : CYCLE;
    const has = (arm, way, to) => this.extra(arm.road, way * arm.step, to) > this.extra(arm.road, way * arm.step, to - 1);
    const walk = has(a, 1, OUTER) || has(b, -1, OUTER);
    const corner = { road: side.road, roads: [a.road, b.road], under: Math.min(a.order, b.order), from: a, to: b };
    const round = (to, radius, upTo) => this.roundCorner(here, a, b, to, radius, reach, upTo);
    const outside = round(OUTER, walk && !paths ? 0.8 : r);
    // (A pavement that stops at a road without one gets narrower all the way to its end)
    const inside = edge === OUTER ? outside : round(edge, r, outside && [!has(a, 1, OUTER) && outside.bow[0], !has(b, -1, OUTER) && outside.bow[outside.bow.length - 1]]);
    corner.touch = inside && [inside.bow[0], inside.bow[inside.bow.length - 1]];
    const lanes = [has(a, 1, CYCLE), has(b, -1, CYCLE)];
    // Pavements and cycle lanes go on up to the next road: all the way from the node. (Not round the end of a street)
    const closed = this.closedAt(here, a.level);
    const beside = (!walk && !lanes.includes(true)) || a === closed || b === closed;
    corner.ink = outside && this.fillet(outside, [inkPad(a.road), inkPad(b.road)], beside);
    corner.thin = () => outside && this.fillet(outside, [KERB, KERB], beside);
    if (walk) {
      corner.pavement = outside && this.fillet(outside, [0, 0], beside);
      if (!paths) corner.kerb = inside && this.fillet(inside, [KERB, KERB], beside);
    }
    if (!paths && lanes.includes(true)) corner.cycle = inside && this.fillet(inside, [0, 0], beside);
    if (!paths && lanes[0] && lanes[1] && (!main || main.includes(a) === main.includes(b))) {
      // The cycle lane goes round the corner
      const carriageway = round(CAR, r);
      corner.surface = carriageway && this.fillet(carriageway, [0, 0], true);
    } else if (paths || !lanes[side === a ? 0 : 1]) {
      // The surface of the side road goes round the corner, up to the cycle lane or pavement of the main road
      corner.surface = inside && this.fillet(inside, [0, 0], true);
    }
    if (corner.surface || corner.ink) here.corners.push(corner);
    if (!beside) for (const [arm, way] of [[a, 1], [b, -1]]) if (has(arm, way, OUTER) || has(arm, way, CYCLE)) this.addStart(here, arm, way);
  }

  /** The round end of what lies between the lanes a and b of a road that splits, when those start apart from each other */
  addNose(here, a, b) {
    const [p, q] = [this.armEdge(a, 1, OUTER), this.armEdge(b, -1, OUTER)];
    const [ax, ay, bx, by] = [p[0], p[1], q[0], q[1]];
    const gap = Math.hypot(bx - ax, by - ay);
    // (b has to be on the right of a)
    if (gap < 0.5 || a.dx * (by - ay) - a.dy * (bx - ax) < 0) return false;
    const r = Math.min(gap / 2, 1.5);
    const [ex, ey] = [(bx - ax) / gap, (by - ay) / gap];
    const from = along(p, { x: ax, y: ay }, 0, r).slice(-2);
    const to = along(q, { x: bx, y: by }, 0, r).slice(-2);
    const line = [...curve(...from, ax, ay, ax + ex * r, ay + ey * r), ...curve(bx - ex * r, by - ey * r, bx, by, ...to)];
    // Ink on the side of what lies between them, and a little over the end of the road, so no gap is seen
    const back = [bx - a.dx * 0.15, by - a.dy * 0.15, ax - a.dx * 0.15, ay - a.dy * 0.15];
    const n = line.length;
    const inked = (pad) => {
      const out = [];
      for (let i = 0; i < n; i += 2) {
        const [i0, i1] = [Math.max(0, i - 2), Math.min(n - 2, i + 2)];
        const [dx, dy] = unit(line[i1] - line[i0], line[i1 + 1] - line[i0 + 1]);
        out.push(line[i] - dy * pad, line[i + 1] + dx * pad);
      }
      const half = n / 2 - ((n / 2) % 2);
      if ((out[half] - ax) * a.dx + (out[half + 1] - ay) * a.dy < 0) for (let i = 0; i < n; i++) out[i] = 2 * line[i] - out[i];
      return [...out, ...back];
    };
    here.corners.push({ road: a.whole, roads: [a.road, b.road], ink: inked(inkPad(a.whole)), surface: [...line, ...back], thin: () => inked(KERB) });
    return true;
  }

  /** The first bit of the pavement and cycle lane on a side of an arm: the road does not always start straight across */
  addStart(here, arm, way) {
    const { dx, dy } = arm;
    const piece = (edge, pad) => {
      const line = this.armEdge(arm, way, edge, pad);
      const far = Math.min(Math.abs(arm.reach(way, edge)) * 0.5 + 0.3, Math.hypot(line[2] - line[0], line[3] - line[1]));
      const [ex, ey] = unit(line[2] - line[0], line[3] - line[1]);
      return [here.x, here.y, line[0], line[1], line[0] + ex * far, line[1] + ey * far, here.x + dx * far, here.y + dy * far];
    };
    const start = { road: arm.road, roads: [arm.road], ink: piece(OUTER, inkPad(arm.road)), pavement: piece(OUTER, 0), kerb: piece(CYCLE, KERB) };
    if (arm.reach(way, CYCLE) > arm.reach(way, CAR)) start.cycle = piece(CYCLE, 0);
    here.corners.push(start);
  }

  /** The arm whose surface the middle of a junction gets: the one that most of them have, or else that of the most important road */
  topOf(streets) {
    const same = (arm) => streets.filter((a) => this.surfaceOf(a.road) === this.surfaceOf(arm.road)).length;
    return streets.reduce((best, a) => ((same(a) - same(best) || a.order - best.order || a.road.width - best.road.width) > 0 ? a : best));
  }

  /** A cycle lane that does not go on in a straight line past a side street stops where the corner with that street starts */
  stopLanes(here, arms, [a, b]) {
    if (!a.end || !b.end || !a.street || !b.street || arms.some((arm) => arm.whole)) return;
    for (const way of [1, -1]) {
      const sides = [[a, way], [b, -way]];
      const lanes = sides.filter(([arm, side]) => arm.reach(side, CYCLE) > arm.reach(side, CAR) + 0.1);
      if (!lanes.length || (lanes.length > 1 && Math.abs(a.reach(way, CYCLE) - b.reach(-way, CYCLE)) < 0.5)) continue;
      for (const [arm, side] of lanes) {
        const corner = here.corners.find((c) => c.touch && (side > 0 ? c.from : c.to) === arm);
        const other = corner && (side > 0 ? corner.to : corner.from);
        if (!other?.street || other === a || other === b) continue;
        const [x, y] = corner.touch[side > 0 ? 0 : 1];
        const far = Math.min((x - here.x) * arm.dx + (y - here.y) * arm.dy, this.lengthOf(arm) * 0.95, 14);
        if (far < 0.5) continue;
        const [inner, outer] = [[CAR, -0.05], [CYCLE, 0.05]].map(([edge, pad]) => this.armEdge(arm, side, edge, pad)).map((line) => [line[0], line[1], ...along(line, { x: line[0], y: line[1] }, 0, far)]);
        here.corners.push({ road: this.topOf(arms.filter((q) => q.street)).road, roads: [arm.road], surface: [...reversed(inner), ...outer], under: 0 });
        // (The line beside it stops there too: roadPaint.js)
        (this.entry(arm.road).stops ||= {})[`${side * arm.step},${arm.i ? 1 : 0}`] = far;
      }
    }
  }

  /**
   * Where the surface changes at a junction: that is straight across a road, where its corners start, and not with points
   * in the middle of the junction. (Where a side road comes out on a straight road, it is along the edge of that one)
   */
  flatten(here, arms, main) {
    const streets = arms.filter((a) => a.street);
    const surface = (arm) => this.surfaceOf(arm.road);
    if (streets.length < 2 || streets.every((a) => surface(a) === surface(streets[0])) || streets.some((a) => a.whole)) return;
    const top = this.topOf(streets);
    if (streets.length === 2) {
      // A bend: from the inside of it straight to the outside
      const [me] = streets.filter((a) => a !== top);
      const straight = -me.dx * top.dx - me.dy * top.dy;
      if (!me.end || !main.includes(me) || straight > -BEND || straight < 0.2) return;
      const sin = Math.sqrt(1 - straight * straight);
      const far = Math.min((me.road.width / 2) * (sin / straight), (top.road.width / 2) * sin, this.lengthOf(me)) + 0.05;
      const [l, r] = [-1, 1].map((side) => this.armEdge(me, side, CAR)).map((line) => [line[0], line[1], ...along(line, { x: line[0], y: line[1] }, 0, far)]);
      here.corners.push({ road: top.road, roads: [me.road, top.road], surface: [...reversed(l), ...r], under: Math.max(me.order, top.order) + 0.01 });
      return;
    }
    for (const me of streets) {
      if (!me.end || surface(me) === surface(top)) continue;
      const corners = here.corners.filter((c) => c.from === me || c.to === me);
      const others = corners.map((c) => (c.from === me ? c.to : c.from));
      if (main.includes(me) && !others.some((a) => a.street && !main.includes(a) && surface(a) === surface(top))) continue;
      const { stop } = this.cutOf(me.road, me.i ? 1 : 0);
      const [l, r] = [-1, 1].map((side) => startAt(this.armEdge(me, side, CAR), stop));
      if (!l || !r) continue;
      const between = pointsBetween(stop, l.at, r.at);
      const ahead = (x, y) => (x - here.x) * me.dx + (y - here.y) * me.dy;
      const depths = [l.d, r.d];
      for (let i = 0; i < between.length; i += 2) depths.push(ahead(between[i], between[i + 1]));
      if (!main.includes(me) && Math.max(...depths) - Math.min(...depths) < SPIKE) continue;
      const touches = corners.filter((c) => c.touch).map((c) => ahead(...c.touch[c.from === me ? 0 : 1]));
      const room = this.lengthOf(me);
      let far = Math.min(Math.max(...depths, ...touches) + 0.1, 12);
      if (far > room - 4) far = room; // no small piece is left
      const edge = ({ pts, d }) => [pts[0], pts[1], ...along(pts, { x: pts[0], y: pts[1] }, 0, Math.max(0.05, far - d))];
      // (With the bend or the middle between them)
      for (const c of here.corners) if (corners.includes(c) || (!c.from && c.ink && c.roads.includes(me.road))) c.road = top.road;
      here.corners.push({ road: top.road, roads: [me.road, top.road], surface: [...reversed(edge(l)), ...between, ...edge(r)], under: me.order + 0.01 });
    }
  }

  /**
   * How to go round the corner between the right edge of arm a and the left edge of arm b with a radius of r metres:
   * { bow: the curve, base: the way back over both roads, by the node, outer: ... by where their edges cross }, points
   * [x, y, nx, ny] with the direction to the outside, or null. upTo: points on those edges that the curve goes up to at least
   */
  roundCorner(here, a, b, edge, r, reach, upTo) {
    const p = this.armEdge(a, 1, edge, 0, reach);
    const q = this.armEdge(b, -1, edge, 0, reach);
    const c = crossing(p, q);
    if (!c) return null;
    const ahead = (line, i) => {
      const [x, y] = along(line, c, i, 1).slice(-2);
      return unit(x - c.x, y - c.y);
    };
    const [ux, uy] = ahead(p, c.i);
    const [vx, vy] = ahead(q, c.j);
    const angle = Math.acos(Math.max(-1, Math.min(1, ux * vx + uy * vy)));
    if (!(angle > 0.03)) return null;
    const room = Math.min(...[a, b].map((arm) => this.lengthOf(arm))) * 0.45;
    const slope = Math.tan(angle / 2);
    const least = Math.max(0.05, Math.min(r / slope, Math.max(7, NOSE / slope), 16, room));
    const [ta, tb] = [0, 1].map((k) => (upTo?.[k] ? Math.max(least, Math.min(room, Math.hypot(upTo[k][0] - c.x, upTo[k][1] - c.y))) : least));
    const side = (line, i, way, other, t) => {
      // (From a bit over the other road, because a road does not always start straight across; not when the curve is all
      // behind the start of this road)
      const [dx, dy] = unit(line[2] - line[0], line[3] - line[1]);
      const behind = !i && (c.x - line[0]) * dx + (c.y - line[1]) * dy + t < 0.1;
      const over = behind ? -0.2 : Math.min(0.5, other.road.width / 3);
      const base = [[line[0] - dx * over, line[1] - dy * over, -dy * way, dx * way]];
      let [x, y] = line;
      let d = [dx, dy];
      const add = (points) => {
        for (let k = 0; k < points.length; k += 2) {
          const l = Math.hypot(points[k] - x, points[k + 1] - y);
          if (l > 1e-6) d = [(points[k] - x) / l, (points[k + 1] - y) / l];
          [x, y] = [points[k], points[k + 1]];
          base.push([x, y, -d[1] * way, d[0] * way]);
        }
      };
      add(line.slice(2, i * 2 + 2));
      [x, y] = [c.x, c.y];
      const from = base.length;
      add(along(line, c, i, t));
      return { x, y, d, base, outer: base.slice(from) };
    };
    const one = side(p, c.i, 1, b, ta);
    const two = side(q, c.j, -1, a, tb);
    const [mx, my] = unit(-ux - vx, -uy - vy);
    return {
      base: [...two.base.reverse(), [here.x, here.y, 0, 0], ...one.base],
      outer: [...two.outer.reverse(), [c.x + mx * 0.2, c.y + my * 0.2, 0, 0], ...one.outer],
      bow: bow(one.x, one.y, -one.d[0], -one.d[1], two.x, two.y, two.d[0], two.d[1])
    };
  }

  /** The corner as a polygon, pads metres further out: that many at its start and its end. outside: only what is beside both roads */
  fillet({ base, outer, bow: points }, [from, to] = [0, 0], outside = false) {
    const n = points.length - 1;
    const back = outside ? outer : base;
    const middle = back.findIndex(([, , nx, ny]) => !nx && !ny);
    return [
      ...back.flatMap(([x, y, nx, ny], i) => {
        // (Outside only a little over the roads, so no gap is seen between them)
        const pad = (i < middle ? to : from) || (outside ? -0.12 : 0);
        return [x + nx * pad, y + ny * pad];
      }),
      ...points.flatMap(([x, y, nx, ny], i) => {
        const pad = from + ((to - from) * i) / n;
        return [x + nx * pad, y + ny * pad];
      })
    ];
  }

  /** Metres of an arm to the next junction */
  lengthOf({ road, i, step }) {
    const { nodes, pts } = road;
    let l = 0;
    for (let k = i + step; k >= 0 && k < nodes.length; k += step) {
      l += Math.hypot(pts[k * 2] - pts[(k - step) * 2], pts[k * 2 + 1] - pts[(k - step) * 2 + 1]);
      if (l > 30 || this.map.roadsAtNode.get(nodes[k]).length > 1) break;
    }
    return l;
  }

  /** The outside of a bend between two arms that go on in each other */
  addBend(here, a, b) {
    if (a.road === b.road && a.end === false) return; // moveSideways does those
    if (a.street !== b.street || a.dx * b.dx + a.dy * b.dy <= BEND) return;
    const [ox, oy] = unit(-a.dx - b.dx, -a.dy - b.dy); // to the outside
    this.addMiddle(here, [a, b], (edge, pad) => {
      const [p, q] = [a, b].map((arm) => {
        const side = -arm.dy * ox + arm.dx * oy > 0 ? 1 : -1;
        return { angle: Math.atan2(arm.dx * side, -arm.dy * side), w: arm.reach(side, edge) + pad, arm };
      });
      const turn = Math.atan2(Math.sin(q.angle - p.angle), Math.cos(q.angle - p.angle));
      const out = [];
      const n = Math.max(2, Math.ceil(Math.abs(turn) / 0.25));
      for (let k = 0; k <= n; k++) {
        const angle = p.angle + (turn * k) / n;
        const w = p.w + ((q.w - p.w) * k) / n;
        out.push(here.x + Math.cos(angle) * w, here.y + Math.sin(angle) * w);
      }
      // A little over both roads, so no gap is seen between them
      const over = ({ angle, w, arm }) => [here.x + Math.cos(angle) * w + arm.dx * 0.15, here.y + Math.sin(angle) * w + arm.dy * 0.15];
      return [...over(p), ...out, ...over(q), here.x - ox * 0.3, here.y - oy * 0.3];
    });
  }

  /** The middle of a junction where no road goes straight on */
  addPatch(here, arms) {
    this.addMiddle(here, arms, (edge, pad) => hull(arms.flatMap((arm) => [1, -1].map((side) => {
      const w = arm.reach(side, edge) + pad;
      return [here.x - arm.dy * side * w, here.y + arm.dx * side * w];
    }))), false);
  }

  /** around(edge, pad): the shape of something between these arms, with the surface of the most important one; lanes: do cycle lanes go on in it? */
  addMiddle(here, arms, around, lanes = true) {
    const top = arms.filter((a) => !a.level || arms.every((b) => b.level)).reduce((a, b) => (b.order > a.order || (b.order === a.order && b.road.width > a.road.width) ? b : a));
    const patch = { road: top.road, roads: arms.map((a) => a.road), ink: around(OUTER, inkPad(top.road)), surface: around(lanes ? CAR : CYCLE, 0), thin: () => around(OUTER, KERB) };
    if (arms.some((arm) => [1, -1].some((side) => arm.reach(side, OUTER) > arm.reach(side, CYCLE)))) {
      patch.pavement = around(OUTER, 0);
      patch.kerb = around(CYCLE, KERB);
    }
    if (lanes && arms.some((arm) => [1, -1].some((side) => arm.reach(side, CYCLE) > arm.reach(side, CAR)))) patch.cycle = around(CYCLE, 0);
    here.corners.push(patch);
  }

  /**
   * The parts of the middle of a road that can be seen, as lines: not under the roads at its ends, or under one that
   * crosses it; margin: metres to stay away from those
   */
  openLines(road, margin = 0) {
    const { nodes } = road;
    const pts = Array.from(road.pts);
    const { exits } = this.band(road, CAR);
    const lines = [];
    let line = [];
    const order = this.orderOf(road);
    const over = (node) => {
      const { arms } = this.nodeAt(node);
      const others = arms.filter((a) => a.road !== road && a.level === road.level && (a.order > order || (a.order === order && arms.length > 2)));
      const end = node === nodes[0] ? 0 : node === nodes[nodes.length - 1] ? 1 : -1;
      const start = end < 0 || !exits[end] ? 0 : Math.max(...exits[end]);
      if (start > 1) return start + margin;
      return others.length ? Math.max(...others.map((a) => a.reach(1, OUTER)), ...others.map((a) => a.reach(-1, OUTER))) + margin : 0;
    };
    for (let i = 0; i < nodes.length; i++) {
      const [x, y] = [pts[i * 2], pts[i * 2 + 1]];
      const gap = over(nodes[i]);
      if (!gap) {
        line.push(x, y);
        continue;
      }
      // Up to the road that lies over it, and on from its other side
      if (i) {
        const before = reversed(this.without(reversed([...line, x, y]), gap));
        if (before.length > 2) lines.push(before);
      }
      if (i === nodes.length - 1) return lines;
      const next = [pts[i * 2 + 2], pts[i * 2 + 3]];
      const l = Math.hypot(next[0] - x, next[1] - y);
      const t = Math.min(0.98, gap / (l || 1));
      line = [x + (next[0] - x) * t, y + (next[1] - y) * t];
    }
    if (line.length > 2) lines.push(line);
    return lines;
  }

  /** The nodes of these roads that are in a box and where something has to be rounded or filled in */
  nodesIn(roads, { minX, minY, maxX, maxY }) {
    const found = new Set();
    for (const { nodes, pts } of roads) {
      for (let i = 0; i < nodes.length; i++) {
        const [x, y] = [pts[i * 2], pts[i * 2 + 1]];
        if (x < minX || x > maxX || y < minY || y > maxY || found.has(nodes[i])) continue;
        if (this.map.roadsAtNode.get(nodes[i]).length > 1 || this.bends(pts, i)) found.add(nodes[i]);
      }
    }
    return found;
  }

  /** Does a road make a sharp bend at a point? */
  bends(pts, i) {
    if (!i || i * 2 >= pts.length - 2) return false;
    const [ax, ay] = unit(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
    const [bx, by] = unit(pts[i * 2 + 2] - pts[i * 2], pts[i * 2 + 3] - pts[i * 2 + 1]);
    return ax * bx + ay * by < 0.9;
  }
}

export const LAYER = { CAR, CYCLE, OUTER };
