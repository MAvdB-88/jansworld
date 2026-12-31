/**
 * What roads look like where they start, end and meet: the outlines of everything paved, as polygons.
 * - A dead end is closed, with rounded corners and the pavement going round it. So is a street that goes on as a path.
 * - A side road stops at the edge of the road it comes out on, however skew it is, so that road goes on undisturbed.
 * - Corners between two roads are rounded, like kerbs.
 *
 * A road is drawn as bands on top of each other (LAYER): the ink around it, the pavement, the cycle lanes and the
 * carriageway. All of this is worked out when a road is painted for the first time, so it costs nothing at the start.
 */

import { SIDE } from './map.js';

export const CYCLE_WIDTH = 1.6;
export const WALK_WIDTH = 1.8;

const STREETS = new Set(['pedestrian', 'track', 'service', 'busway', 'living_street', 'residential', 'unclassified', 'tertiary_link', 'tertiary',
  'secondary_link', 'secondary', 'primary_link', 'primary', 'trunk_link', 'trunk', 'motorway_link', 'motorway']);
/** A street, or only a path? */
export const isStreet = (road) => STREETS.has(road.kind);

const STRAIGHT = -0.72; // dot product of the directions of two arms that go on in each other
const BEND = -0.92; // ... with a bend that shows
const REACH = 26; // metres of an arm that matter for a corner
/** Metres of ink around a road */
export const inkPad = (road) => (isStreet(road) || road.kind === 'cycleway' ? 0.3 : 0.17);
const INK_PAD = (arm) => inkPad(arm.road);
const MAX_ROADS = 4000; // outlines to remember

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
        const k = Math.min(2.5, 1 / Math.max(0.2, Math.sqrt((1 + dot) / 2)));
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

/** The line from where it crosses a cut line ({ x, y, nx, ny }: the side of n stays) on; made longer to reach it. Null when it never comes out */
function startAt(pts, { x, y, nx, ny }) {
  const side = (i) => (pts[i] - x) * nx + (pts[i + 1] - y) * ny;
  const s0 = side(0);
  if (s0 > 0) {
    const [dx, dy] = unit(pts[2] - pts[0], pts[3] - pts[1]);
    const k = dx * nx + dy * ny;
    if (k < 0.15 || s0 / k > 14) return pts;
    return [pts[0] - (dx * s0) / k, pts[1] - (dy * s0) / k, ...pts];
  }
  let before = s0;
  for (let i = 2; i < pts.length; i += 2) {
    const s = side(i);
    if (s > 0) {
      const t = before / (before - s);
      return [pts[i - 2] + (pts[i] - pts[i - 2]) * t, pts[i - 1] + (pts[i + 1] - pts[i - 1]) * t, ...pts.slice(i)];
    }
    before = s;
  }
  return null;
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

/** Where two lines cross first (each from its start): { x, y, i, j: the pieces }, or null. The start of each is made longer, back to where it came from */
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
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return { x: p[i * 2] + rx * t, y: p[i * 2 + 1] + ry * t, i, j };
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
  /** orderOf(road): roads with a higher number are painted over the others */
  constructor(map, orderOf) {
    this.map = map;
    this.orderOf = orderOf;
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
    const { pts, hw, sh } = this.shapeOf(road);
    const more = this.extra(road, side, edge) + pad;
    return moveSideways(pts, Array.from(hw, (w, i) => sh[i] + side * (w + more)));
  }

  /**
   * A band of the road up to an edge on both sides, pad metres wider, as { polygon, line, width }: a polygon, and a
   * line inside it to draw with that width (for bends so sharp that the polygon folds over)
   */
  band(road, edge, pad = 0) {
    const entry = this.entry(road);
    const name = `${edge},${pad}`;
    if (entry[name]) return entry[name];
    const cuts = [this.cutOf(road, 0), this.cutOf(road, 1)];
    let left = this.edgeLine(road, -1, edge, pad);
    let right = this.edgeLine(road, 1, edge, pad);
    const both = edge === OUTER && this.extra(road, -1, OUTER) > this.extra(road, -1, CYCLE) && this.extra(road, 1, OUTER) > this.extra(road, 1, CYCLE);
    const moved = (line, by) => ({ ...line, x: line.x - line.nx * by, y: line.y - line.ny * by });
    for (const end of [0, 1]) {
      const cut = cuts[end];
      const further = cut.closed ? pad + (both ? WALK_WIDTH : 0) : 0;
      // (Seen from the end into the road left and right change places)
      const [forLeft, forRight] = (end ? [cut.right, cut.left] : [cut.left, cut.right]).map((line) => moved(line, further));
      const l = startAt(end ? reversed(left) : left, forLeft);
      const r = startAt(end ? reversed(right) : right, forRight);
      if (!l || !r) continue; // all of it lies on the other road
      left = end ? reversed(l) : l;
      right = end ? reversed(r) : r;
    }
    // Along the left edge to the end, across, back along the right edge, and across again
    const back = reversed(right);
    const [across0, across1] = [[back, left], [left, back]].map(([one, two], end) => {
      const { closed, mid } = cuts[end];
      return closed ? roundEnd(one, two, closed + pad + (both ? WALK_WIDTH : 0)) : mid || [];
    });
    const [round0, round1] = cuts.map((cut) => (cut.closed ? 2 : 0));
    const polygon = [...left.slice(round0, left.length - round1), ...across1, ...back.slice(round1, back.length - round0), ...across0];
    return (entry[name] = { polygon, ...this.inner(road, polygon, cuts, left, right, pad) });
  }

  /** The line to draw inside a band */
  inner(road, polygon, cuts, left, right, pad) {
    const { pts, hw } = this.shapeOf(road);
    let line = Array.from(pts);
    for (const end of [0, 1]) {
      if (end) line = reversed(line);
      const [x, y] = line;
      const [dx, dy] = unit(line[2] - x, line[3] - y);
      const corner = (edge) => (end ? edge.slice(-2) : edge.slice(0, 2));
      const into = Math.max(cuts[end].closed, ...[left, right].map((edge) => (corner(edge)[0] - x) * dx + (corner(edge)[1] - y) * dy));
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

  /** The roads that leave a node, in the order in which they go round it */
  armsAt(node) {
    return this.nodeAt(node).arms;
  }

  nodeAt(node) {
    const known = this.nodes.get(node);
    if (known) return known;
    const arms = [];
    const here = { node, x: this.map.nx[node], y: this.map.ny[node], arms, main: null, corners: null };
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
    // Where streets meet, the paths there do not count
    const streets = arms.filter((a) => a.street);
    const pool = streets.length > 1 ? streets : arms;
    let best = -Infinity;
    pool.forEach((a, i) => pool.slice(i + 1).forEach((b) => {
      const dot = a.dx * b.dx + a.dy * b.dy;
      if (dot > STRAIGHT) return;
      const score = Math.min(a.order, b.order) + (a.road === b.road ? 2.5 : 0) + (a.road.name && a.road.name === b.road.name ? 1 : 0) - dot * 2 + Math.min(a.road.width, b.road.width) / 5;
      if (score > best) {
        best = score;
        here.main = [a, b];
      }
    }));
    return here;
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
    const reach = (side, edge) => shape.hw[at] + side * step * shape.sh[at] + this.extra(road, side * step, edge);
    return { road, i, step, end, at, x, y, dx, dy, angle: Math.atan2(dy, dx), street: isStreet(road), order: this.orderOf(road), level: road.level, reach };
  }

  /** Part of the edge of an arm, from the node on: side 1 is right as you leave the node */
  armEdge(arm, side, edge, pad = 0) {
    const { road, at, step } = arm;
    const { pts, hw, sh } = this.shapeOf(road);
    const more = this.extra(road, side * step, edge) + pad;
    const line = [];
    const off = [];
    let left = REACH;
    for (let k = at; k >= 0 && k < hw.length && left > 0; k += step) {
      if (line.length) left -= Math.hypot(pts[k * 2] - line[line.length - 2], pts[k * 2 + 1] - line[line.length - 1]);
      line.push(pts[k * 2], pts[k * 2 + 1]);
      off.push(side * (hw[k] + more) + step * sh[k]);
    }
    return moveSideways(line, off);
  }

  /**
   * How a road ends: { left, right: lines ({ x, y, nx, ny }: the road is on the side of n) at which its edges stop,
   * mid: a point between them, closed: the radius of its corners, or 0 when it is open, skew }, as seen from the end into the road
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

  cut({ x, y, arms, main }, me) {
    const straight = (nx, ny, back = 0, more = {}) => {
      const line = { x: x - nx * back, y: y - ny * back, nx, ny };
      return { left: line, right: line, closed: 0, ...more };
    };
    const others = arms.filter((a) => a !== me);
    const radius = Math.min(me.street ? 1.3 : 0.9, me.road.width / 2);
    if (!others.length) return straight(me.dx, me.dy, 0, { closed: me.road.kind === 'steps' ? 0.1 : radius });
    // A street that goes on as a path only. (Or a path that ends at the end of a street: that goes on under it)
    const streets = others.filter((a) => a.street);
    const inMain = main?.includes(me);
    if (me.street && !streets.length && (!main || inMain)) return straight(me.dx, me.dy, 0, { closed: radius });
    const partner = inMain ? main.find((a) => a !== me) : others.length === 1 ? others[0] : null;
    if (partner && !me.street && partner.street) return straight(me.dx, me.dy, 0.4);
    if (partner) {
      // Round a real bend goes a piece of a circle (addBend)
      if (me.dx * partner.dx + me.dy * partner.dy > BEND) return straight(me.dx, me.dy, 0.05);
      const [nx, ny] = unit(me.dx - partner.dx, me.dy - partner.dy);
      return straight(nx, ny, 0.06);
    }
    if (!main) return straight(me.dx, me.dy, 0.05);

    // A side road: up to the edges of the main road that it lies between
    const [a, b] = main;
    const next = this.neighbour(arms, me, 1, main);
    const before = this.neighbour(arms, me, -1, main);
    const edge = me.street ? CYCLE : OUTER;
    const under = me.order < Math.min(a.order, b.order);
    const line = (arm, side) => {
      // side: the side of the main arm where this road is
      const w = arm.reach(side, edge);
      const [nx, ny] = [-arm.dy * side, arm.dx * side];
      const d = Math.max(0, w - (under ? Math.min(0.6, w / 2) : 0.1));
      return { x: x + nx * d, y: y + ny * d, nx, ny };
    };
    const right = line(next, -1);
    const left = line(before, 1);
    // Hardly at an angle with it: that never comes out neatly
    if (me.dx * right.nx + me.dy * right.ny < 0.1 || me.dx * left.nx + me.dy * left.ny < 0.1) return straight(me.dx, me.dy);
    const k = left.nx * right.ny - left.ny * right.nx;
    let mid = null;
    if (Math.abs(k) > 0.02) {
      // The main road bends here
      const cl = left.x * left.nx + left.y * left.ny;
      const cr = right.x * right.nx + right.y * right.ny;
      mid = [(cl * right.ny - cr * left.ny) / k, (cr * left.nx - cl * right.nx) / k];
      if (Math.hypot(mid[0] - x, mid[1] - y) > 12) mid = null;
    }
    return { left, right, mid, closed: 0, skew: true };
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
   * [{ road: whose surface it has, ink, pavement, kerb, cycle, surface: polygons, or undefined }]
   */
  cornersAt(node) {
    const here = this.nodeAt(node);
    if (here.corners) return here.corners;
    const { arms, main } = here;
    here.corners = [];
    if (arms.length > 1) {
      arms.forEach((a, i) => {
        const b = arms[(i + 1) % arms.length];
        if (a !== b && a.level === b.level) this.addCorner(here, a, b);
      });
      const streets = arms.filter((a) => a.street);
      const middle = streets.length ? streets : arms;
      if (main || middle.length === 2) this.addBend(here, ...(main || middle));
      else if (middle.length > 2) this.addPatch(here, middle);
    }
    return here.corners;
  }

  addCorner(here, a, b) {
    let turn = b.angle - a.angle;
    if (turn <= 0) turn += Math.PI * 2;
    if (turn > 2.7 || turn < 0.3) return;
    const { main } = here;
    const side = main && main.includes(a) !== main.includes(b) ? (main.includes(a) ? b : a) : a.order < b.order ? a : b;
    const paths = !a.street || !b.street;
    const small = Math.min(a.road.width, b.road.width) / 2;
    const r = paths ? (a.street || b.street ? 0.7 : 0.5 + small * 0.6) : Math.min(5, 1 + small * 0.9);
    // A path comes out on the pavement, a street goes on through it
    const edge = paths ? OUTER : CYCLE;
    const walk = !paths && [a.reach(1, OUTER) - a.reach(1, CYCLE), b.reach(-1, OUTER) - b.reach(-1, CYCLE)].some((w) => w > 0);
    const corner = { road: side.road };
    corner.ink = this.fillet(a, b, OUTER, walk ? 0.8 : r, INK_PAD);
    if (walk) {
      corner.pavement = this.fillet(a, b, OUTER, 0.8, 0);
      corner.kerb = this.fillet(a, b, CYCLE, r, 0.15);
    }
    const lanes = !paths && [a.reach(1, CYCLE) - a.reach(1, CAR), b.reach(-1, CYCLE) - b.reach(-1, CAR)].every((w) => w > 0);
    if (lanes) {
      corner.cycle = this.fillet(a, b, CYCLE, r, 0);
      corner.surface = this.fillet(a, b, CAR, r, 0);
    } else {
      corner.surface = this.fillet(a, b, edge, r, 0);
    }
    if (corner.surface || corner.ink) here.corners.push(corner);
  }

  /** The rounded corner between the right edge of arm a and the left edge of arm b; pad: metres further out, or a function of the arm */
  fillet(a, b, edge, r, pad) {
    const more = typeof pad === 'number' ? () => pad : pad;
    const p = this.armEdge(a, 1, edge, more(a));
    const q = this.armEdge(b, -1, edge, more(b));
    const c = crossing(p, q);
    if (!c) return undefined;
    const [ax, ay] = along(p, c, c.i, 1).slice(-2);
    const [bx, by] = along(q, c, c.j, 1).slice(-2);
    const [ux, uy] = unit(ax - c.x, ay - c.y);
    const [vx, vy] = unit(bx - c.x, by - c.y);
    const angle = Math.acos(Math.max(-1, Math.min(1, ux * vx + uy * vy)));
    if (!(angle > 0.25 && angle < 2.75)) return undefined;
    const room = Math.min(...[a, b].map((arm) => this.lengthOf(arm))) * 0.45;
    const t = Math.min(r / Math.tan(angle / 2), 7, room);
    if (t < 0.15) return undefined;
    const one = along(p, c, c.i, t);
    const two = along(q, c, c.j, t);
    const [x0, y0] = one.slice(-2);
    const [x1, y1] = two.slice(-2);
    // A little over both roads, so no gap is seen between them
    const [mx, my] = unit(-ux - vx, -uy - vy);
    const [px, py] = [-uy * Math.sign(ux * vy - uy * vx) * 0.12, ux * Math.sign(ux * vy - uy * vx) * 0.12];
    const [qx, qy] = [vy * Math.sign(ux * vy - uy * vx) * 0.12, -vx * Math.sign(ux * vy - uy * vx) * 0.12];
    return [c.x + mx * 0.2, c.y + my * 0.2, x0 - px, y0 - py, ...curve(x0, y0, c.x, c.y, x1, y1), x1 - qx, y1 - qy];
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
    }))));
  }

  /** around(edge, pad): the shape of something between these arms, with the surface of the most important one */
  addMiddle(here, arms, around) {
    const top = arms.reduce((a, b) => (b.order > a.order || (b.order === a.order && b.road.width > a.road.width) ? b : a));
    const patch = { road: top.road, ink: around(OUTER, INK_PAD(top)), surface: around(CAR, 0) };
    if (arms.some((arm) => [1, -1].some((side) => arm.reach(side, OUTER) > arm.reach(side, CYCLE)))) {
      patch.pavement = around(OUTER, 0);
      patch.kerb = around(CYCLE, 0.15);
    }
    if (arms.some((arm) => [1, -1].some((side) => arm.reach(side, CYCLE) > arm.reach(side, CAR)))) patch.cycle = around(CYCLE, 0);
    here.corners.push(patch);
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
