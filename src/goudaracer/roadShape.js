/**
 * The drawn shape of car roads, worked out once for the whole map:
 * - where two roads meet end to end with different widths (a road widened for turn lanes at traffic lights),
 *   the wider one narrows gradually to the width of the other instead of starting with a step;
 * - where a road splits into two one-way carriageways or lanes, each of those starts flush with the edge of that
 *   road and moves to its own centre line, over as many metres as it takes to get beside the other;
 * - road markings stop at junctions, so edge lines do not run across the junction.
 *
 * A shape holds the road's centre line (with extra points where a taper ends) and per point the half width
 * (hw) and the sideways shift of the centre (sh, positive = right of the road's node order).
 */

import { F } from './map.js';

const CONTINUES = -0.75; // dot product of the outward directions of two road ends that continue each other
const SPLIT_TAPER = 14; // metres at least over which a carriageway leaves the edge of the road it split from ...
const LONGEST_SPLIT = 110; // ... and at most

/** Polyline shifted sideways by off metres (a number, or one per point; positive = right of the direction) */
export function offsetLine(pts, off) {
  const n = pts.length >> 1;
  const out = new Float32Array(pts.length);
  const each = typeof off !== 'number';
  for (let i = 0; i < n; i++) {
    let nx = 0;
    let ny = 0;
    for (const j of [i - 1, i]) {
      if (j < 0 || j >= n - 1) continue;
      const dx = pts[j * 2 + 2] - pts[j * 2];
      const dy = pts[j * 2 + 3] - pts[j * 2 + 1];
      const l = Math.hypot(dx, dy) || 1;
      nx += -dy / l;
      ny += dx / l;
    }
    const l = Math.hypot(nx, ny) || 1;
    // Inner points: the summed normals have length 2cos(a/2); the miter needs 1/cos(a/2), capped at sharp corners
    const inner = i > 0 && i < n - 1;
    const scale = inner ? Math.min(2.5, 2 / l) : 1;
    const o = each ? off[i] : off;
    out[i * 2] = pts[i * 2] + (nx / l) * o * scale;
    out[i * 2 + 1] = pts[i * 2 + 1] + (ny / l) * o * scale;
  }
  return out;
}

function cumulative(pts) {
  const n = pts.length >> 1;
  const cum = new Float32Array(n);
  for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
  return cum;
}

/** Unit direction from a road end into the road, measured over up to 6 metres */
function outward(road, atStart) {
  const pts = road.pts;
  const n = pts.length >> 1;
  const i0 = atStart ? 0 : n - 1;
  const step = atStart ? 1 : -1;
  let dx = 0;
  let dy = 0;
  for (let i = i0 + step; i >= 0 && i < n; i += step) {
    dx = pts[i * 2] - pts[i0 * 2];
    dy = pts[i * 2 + 1] - pts[i0 * 2 + 1];
    if (dx * dx + dy * dy >= 36) break;
  }
  const l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
}

/** Metres from the node where they both start (or end) until two roads are this far apart: { road, atStart } each */
function partAfter(a, b, apart) {
  const STEP = 3;
  const walk = ({ road: { pts }, atStart }) => {
    const n = pts.length >> 1;
    let i = atStart ? 0 : n - 1;
    const step = atStart ? 1 : -1;
    let [x, y] = [pts[i * 2], pts[i * 2 + 1]];
    return () => {
      for (let left = STEP; left > 0;) {
        const j = i + step;
        if (j < 0 || j >= n) return null;
        const l = Math.hypot(pts[j * 2] - x, pts[j * 2 + 1] - y);
        const t = l > left ? left / l : 1;
        x += (pts[j * 2] - x) * t;
        y += (pts[j * 2 + 1] - y) * t;
        left -= l;
        if (t === 1) i = j;
      }
      return [x, y];
    };
  };
  const [one, two] = [walk(a), walk(b)];
  for (let s = STEP; s < LONGEST_SPLIT; s += STEP) {
    const [p, q] = [one(), two()];
    if (!p || !q) return s;
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= apart) return s;
  }
  return LONGEST_SPLIT;
}

/** Inserts points at the given distances along the line (if not already there) */
function withPointsAt(pts, cum, distances) {
  const want = distances.filter((s) => s > 0.05 && s < cum[cum.length - 1] - 0.05).sort((a, b) => a - b);
  if (!want.length) return { pts, cum };
  const out = [pts[0], pts[1]];
  let k = 0;
  for (let i = 1; i < cum.length; i++) {
    while (k < want.length && want[k] < cum[i] - 0.05) {
      if (want[k] > cum[i - 1] + 0.05) {
        const t = (want[k] - cum[i - 1]) / (cum[i] - cum[i - 1]);
        out.push(pts[i * 2 - 2] + (pts[i * 2] - pts[i * 2 - 2]) * t, pts[i * 2 - 1] + (pts[i * 2 + 1] - pts[i * 2 - 1]) * t);
      }
      k++;
    }
    out.push(pts[i * 2], pts[i * 2 + 1]);
  }
  const p = new Float32Array(out);
  return { pts: p, cum: cumulative(p) };
}

/** Works out road.shape for every road where isCar(road) */
export function buildRoadShapes(map, isCar) {
  const ends = new Map(); // node -> road ends there
  for (const road of map.roads) {
    if (!isCar(road) || road.nodes.length < 2) continue;
    for (const atStart of [true, false]) {
      const node = road.nodes[atStart ? 0 : road.nodes.length - 1];
      if (!ends.has(node)) ends.set(node, []);
      ends.get(node).push({ road, atStart, node, dir: outward(road, atStart), conts: [], hw: road.width / 2, sh: 0, taper: 0, trim: 0 });
    }
  }
  const counts = (road) => isCar(road) && !(road.flags & F.SERVICE_MINOR);
  for (const list of ends.values()) {
    for (const e of list) {
      e.conts = list.filter((o) => o.road !== e.road && e.dir[0] * o.dir[0] + e.dir[1] * o.dir[1] < CONTINUES);
    }
  }

  for (const list of ends.values()) {
    for (const e of list) {
      const road = e.road;
      // A two-way road that splits into two one-way carriageways: one leaving this node, one arriving
      if (!(road.flags & F.ONEWAY) && e.conts.length === 2 && e.conts.every((o) => o.road.flags & F.ONEWAY && o.conts.length === 1)
        && e.conts[0].atStart !== e.conts[1].atStart) {
        e.split = true;
        const part = partAfter(...e.conts, (e.conts[0].road.width + e.conts[1].road.width) / 2);
        for (const b of e.conts) {
          b.split = true;
          // Traffic keeps right, so each carriageway starts in the half of the two-way road on the right of
          // its own direction of travel, flush with its edge; a carriageway wider than that half starts
          // narrower and widens further on
          const half = road.width / 2;
          const start = b.road.width > half + 0.3 ? half : b.road.width;
          const shift = half - start / 2;
          if (shift > 0.2) {
            b.sh = shift;
            b.hw = start / 2;
            b.taper = Math.max(SPLIT_TAPER, part, Math.min(25, (b.road.width - start) * 3));
          }
        }
      }
      if (!e.split) splitLanes(e);
    }
  }
  for (const [node, list] of ends) {
    for (const e of list) {
      if (e.split || e.conts.length !== 1) continue;
      const o = e.conts[0];
      if (o.split || o.conts.length !== 1) continue;
      const diff = e.road.width - o.road.width;
      // The wider road narrows to the width of the narrower one
      if (diff > 0.25) {
        e.hw = o.road.width / 2;
        e.taper = Math.max(8, Math.min(25, diff * 3));
      }
    }
    // Markings stop short of other roads that meet here
    for (const e of list) {
      const skip = new Set([e.road, ...e.conts.map((o) => o.road)]);
      for (const other of map.roadsAtNode.get(node) || []) {
        if (!skip.has(other) && counts(other)) e.trim = Math.max(e.trim, other.width / 2 + 0.8);
      }
    }
  }

  const endOf = new Map();
  for (const list of ends.values()) for (const e of list) endOf.set(e.road.id * 2 + (e.atStart ? 0 : 1), e);

  for (const road of map.roads) {
    if (!isCar(road) || road.nodes.length < 2) continue;
    const start = endOf.get(road.id * 2);
    const end = endOf.get(road.id * 2 + 1);
    const roadCum = cumulative(road.pts);
    let cum = roadCum;
    const len = cum[cum.length - 1];
    // Tapers take at most 45% of the road each
    const most = len * (start.taper && end.taper ? 0.45 : 0.9);
    const taper0 = start.taper ? Math.min(start.taper, most) : 0;
    const taper1 = end.taper ? Math.min(end.taper, most) : 0;
    let pts = road.pts;
    if (taper0 || taper1) ({ pts, cum } = withPointsAt(pts, cum, [taper0, len - taper1].filter((s, i) => (i ? taper1 : taper0))));
    const n = pts.length >> 1;
    const base = road.width / 2;
    const hw = new Float32Array(n).fill(base);
    const sh = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      if (taper0 && cum[i] < taper0) {
        const t = 1 - cum[i] / taper0;
        hw[i] += (start.hw - base) * t;
        sh[i] += start.sh * t;
      }
      if (taper1 && len - cum[i] < taper1) {
        const t = 1 - (len - cum[i]) / taper1;
        hw[i] += (end.hw - base) * t;
        sh[i] += end.sh * t;
      }
    }
    // Gaps in edge and lane lines where other roads join along the way
    const gaps = [];
    for (let i = 1; i < road.nodes.length - 1; i++) {
      let g = 0;
      for (const other of map.roadsAtNode.get(road.nodes[i]) || []) {
        if (other !== road && counts(other)) g = Math.max(g, other.width / 2 + 0.8);
      }
      if (!g) continue;
      gaps.push([roadCum[i] - g, roadCum[i] + g]);
    }
    road.shape = {
      pts, cum, len, hw, sh, tapered: !!(taper0 || taper1), taper0, taper1,
      trim0: Math.min(start.trim, len / 2), trim1: Math.min(end.trim, len / 2), gaps
    };
  }
}

/** The end of a one-way road that is wider than both of the one-way roads it splits into (or comes from) */
function splitLanes(e) {
  const { road, conts } = e;
  if (!(road.flags & F.ONEWAY) || conts.length !== 2) return;
  if (!conts.every((o) => o.road.flags & F.ONEWAY && o.atStart !== e.atStart && o.conts.length === 1 && !o.split && o.road.width < road.width - 0.25)) return;
  const [a, b] = conts;
  // Seen from the node, e lies behind us: which one leaves on the left?
  const [left, right] = a.dir[0] * b.dir[1] - a.dir[1] * b.dir[0] > 0 ? [a, b] : [b, a];
  const total = left.road.width + right.road.width;
  const part = partAfter(left, right, total / 2);
  e.split = true;
  for (const o of [left, right]) {
    o.split = true;
    const width = (road.width * o.road.width) / total;
    // To the right of the node order of that road is positive
    o.sh = ((road.width - width) / 2) * (o === right ? 1 : -1) * (o.atStart ? 1 : -1);
    o.hw = width / 2;
    o.taper = Math.max(SPLIT_TAPER, part);
  }
}

/** Point, direction and half width / shift at distance s along a shape */
export function shapeAt(shape, s) {
  const { pts, cum, hw, sh } = shape;
  let i = 1;
  while (i < cum.length - 1 && cum[i] < s) i++;
  const seg = cum[i] - cum[i - 1] || 1;
  const t = Math.max(0, Math.min(1, (s - cum[i - 1]) / seg));
  const dx = pts[i * 2] - pts[i * 2 - 2];
  const dy = pts[i * 2 + 1] - pts[i * 2 - 1];
  const l = Math.hypot(dx, dy) || 1;
  return {
    x: pts[i * 2 - 2] + dx * t, y: pts[i * 2 - 1] + dy * t, dx: dx / l, dy: dy / l,
    hw: hw[i - 1] + (hw[i] - hw[i - 1]) * t, sh: sh[i - 1] + (sh[i] - sh[i - 1]) * t
  };
}

/** The parts of a shape between distances s0 and s1, leaving out the gaps; each { pts, hw, sh } */
export function shapePieces(shape, s0, s1, gaps = []) {
  let ranges = [[Math.max(0, s0), Math.min(shape.len, s1)]];
  for (const [g0, g1] of gaps) {
    ranges = ranges.flatMap(([a, b]) => (g1 <= a || g0 >= b ? [[a, b]] : [[a, g0], [g1, b]]));
  }
  const pieces = [];
  for (const [a, b] of ranges) {
    if (b - a < 0.5) continue;
    const pts = [];
    const hw = [];
    const sh = [];
    const add = (p) => {
      pts.push(p.x, p.y);
      hw.push(p.hw);
      sh.push(p.sh);
    };
    add(shapeAt(shape, a));
    for (let i = 0; i < shape.cum.length; i++) {
      if (shape.cum[i] > a + 0.01 && shape.cum[i] < b - 0.01) {
        pts.push(shape.pts[i * 2], shape.pts[i * 2 + 1]);
        hw.push(shape.hw[i]);
        sh.push(shape.sh[i]);
      }
    }
    add(shapeAt(shape, b));
    pieces.push({ pts: new Float32Array(pts), hw, sh });
  }
  return pieces;
}

/** Line across a shape (or piece) at f half widths from its centre (-1 left edge, 1 right edge), plus extra metres */
export function shapeLine(shape, f, extra = 0) {
  const offs = new Float32Array(shape.hw.length);
  for (let i = 0; i < offs.length; i++) offs[i] = shape.sh[i] + f * shape.hw[i] + extra;
  return offsetLine(shape.pts, offs);
}

/** Traces the outline of the carriageway, widened by pad metres on each side */
export function traceBand(ctx, shape, pad) {
  const left = shapeLine(shape, -1, -pad);
  const right = shapeLine(shape, 1, pad);
  const n = left.length >> 1;
  ctx.moveTo(left[0], left[1]);
  for (let i = 1; i < n; i++) ctx.lineTo(left[i * 2], left[i * 2 + 1]);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(right[i * 2], right[i * 2 + 1]);
  ctx.closePath();
}
