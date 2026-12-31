/**
 * The bits of ground that are left over between roads and that are too small for grass:
 * - the narrow strip between two roads right beside each other, such as a cycle path along a carriageway, is paved;
 * - so is a small island between roads that meet, and a hole that is even smaller gets the surface of those roads.
 * Worked out when a road is painted for the first time, with the shapes of roadLook.js; roadPaint.js paints them.
 */

import { F } from './map.js';
import { LAYER, isStreet } from './roadLook.js';

// Strips, in metres
const STRIP = 1.2; // narrower than this it is paved
const STRIP_ON = 2.2; // ... also where it is a bit wider for a while:
const WIDER = 12;
const SHORTEST = 2;
const SHORTEST_IN_GRASS = 4;
const PARALLEL = 0.87; // dot product of the directions of the two roads
const STEP = 1; // metres between the points where we look
const LOOK = 10; // ... for roads that could be beside this one
const NEAR = 14;
const KEPT = 0.3; // narrower than this it is only a line
const SEEN = 0.5; // the end of a strip that is wider than this has an edge

// Islands
const AROUND = 90; // metres around them, at most
const MOST_ARMS = 8;
const BIGGEST = 260; // square metres, up to the middle of the roads
const ISLAND = 5; // square metres between the edges of the roads around an island that is paved
const HOLE = 2.5; // ... around a hole between streets, that gets their surface
const TINY = 1.5; // ... around a hole between other roads
const GRID = 0.35; // metres between the points to measure that with

const bounds = (pts, more) => {
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (let i = 0; i < pts.length; i += 2) {
    box.minX = Math.min(box.minX, pts[i] - more);
    box.maxX = Math.max(box.maxX, pts[i] + more);
    box.minY = Math.min(box.minY, pts[i + 1] - more);
    box.maxY = Math.max(box.maxY, pts[i + 1] + more);
  }
  return box;
};
const isIn = (box, x, y) => x > box.minX && x < box.maxX && y > box.minY && y < box.maxY;

/** The area of a polygon; positive when it goes round clockwise on the screen */
function areaOf(pts) {
  let sum = 0;
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) sum += pts[j] * pts[i + 1] - pts[i] * pts[j + 1];
  return sum / 2;
}

function isInside(pts, x, y) {
  let inside = false;
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    if (pts[i + 1] > y !== pts[j + 1] > y && x < ((pts[j] - pts[i]) * (y - pts[i + 1])) / (pts[j + 1] - pts[i + 1]) + pts[i]) inside = !inside;
  }
  return inside;
}

// ---------- Strips ----------

/**
 * The narrow strips beside a road: [{ polygon, roads: along it, ends: lines [x0, y0, x1, y1] where grass starts }].
 * plain(road): has this road no edges, as in a car park?
 */
export function stripsOf(look, road, plain) {
  const entry = look.entry(road);
  if (entry.strips) return entry.strips;
  entry.strips = [];
  if (plain(road)) return entry.strips;
  const near = [...roadsBeside(look, road)].map((other) => {
    const { polygon } = look.band(other, LAYER.OUTER);
    return { road: other, polygon, box: bounds(polygon, STRIP_ON), way: Math.sign(areaOf(polygon)) };
  });
  if (!near.length) return entry.strips;
  const { left, right } = look.band(road, LAYER.OUTER);
  for (const [line, side] of [[left, -1], [right, 1]]) {
    for (const run of runsAlong(line, side, near)) entry.strips.push(stripFrom(run, road));
  }
  return entry.strips;
}

/** Other roads on the same level near a road */
function roadsBeside({ map }, road) {
  const found = new Set();
  const { pts } = road;
  for (let i = 0; i < pts.length - 2; i += 2) {
    const [dx, dy] = [pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]];
    const n = Math.ceil(Math.hypot(dx, dy) / LOOK) || 1;
    for (let k = i ? 1 : 0; k <= n; k++) {
      map.forEdgesNear(pts[i] + (dx * k) / n, pts[i + 1] + (dy * k) / n, NEAR, (edge) => {
        if (edge.road !== road && edge.road.level === road.level) found.add(edge.road);
      });
    }
  }
  return found;
}

/** The parts of an edge of a road that have another road close beside them, as lists of points */
function runsAlong(line, side, near) {
  const runs = [];
  let run = [];
  let open = false; // was there grass before this run?
  const end = (openAfter) => {
    runs.push(...narrowIn(run, open, openAfter));
    run = [];
    open = openAfter;
  };
  for (let i = 0; i < line.length - 2; i += 2) {
    const l = Math.hypot(line[i + 2] - line[i], line[i + 3] - line[i + 1]);
    if (l < 0.01) continue;
    const [dx, dy] = [(line[i + 2] - line[i]) / l, (line[i + 3] - line[i + 1]) / l];
    const n = Math.ceil(l / STEP);
    for (let k = 0; k < n; k++) {
      const at = ((k + 0.5) * l) / n;
      const p = { x: line[i] + dx * at, y: line[i + 1] + dy * at, dx, dy, nx: -dy * side, ny: dx * side, step: l / n, gap: Infinity, road: null };
      beside(p, near);
      if (p.gap > 0 && p.gap < STRIP_ON) run.push(p);
      else end(p.gap > 0);
    }
  }
  end(false);
  return runs;
}

/** The strips in a run of points: without the parts that are too wide for too long, or that go on as grass */
function narrowIn(run, openBefore, openAfter) {
  const parts = []; // [from, to, is it wide?, metres]
  run.forEach((p, i) => {
    const wide = p.gap > STRIP;
    const part = parts[parts.length - 1];
    if (part && part.wide === wide) {
      part.to = i + 1;
      part.length += p.step;
    } else {
      parts.push({ from: i, to: i + 1, wide, length: p.step });
    }
  });
  const found = [];
  let strip = [];
  const end = (inGrass) => {
    const length = strip.reduce((sum, p) => sum + p.step, 0);
    if (length >= (inGrass ? SHORTEST_IN_GRASS : SHORTEST) && strip.some((p) => p.gap > KEPT)) found.push(strip);
    strip = [];
  };
  let grassBefore = openBefore;
  parts.forEach(({ from, to, wide, length }, i) => {
    const grass = (!i && openBefore) || (i === parts.length - 1 && openAfter);
    if (wide && (length > WIDER || grass || parts.length === 1)) {
      end(true);
      grassBefore = true;
    } else {
      strip.push(...run.slice(from, to));
    }
  });
  end(grassBefore || openAfter);
  return found;
}

/** Looks from a point on the edge of a road for the next road: how far it is (gap). 0 when a road lies over that point */
function beside(p, near) {
  let covered = false;
  for (const { road, polygon, box, way } of near) {
    if (!isIn(box, p.x, p.y)) continue;
    for (let i = 0, j = polygon.length - 2; i < polygon.length; j = i, i += 2) {
      const [ex, ey] = [polygon[i] - polygon[j], polygon[i + 1] - polygon[j + 1]];
      const k = p.nx * ey - p.ny * ex;
      if (Math.abs(k) < 1e-9) continue;
      const [wx, wy] = [polygon[j] - p.x, polygon[j + 1] - p.y];
      const gap = (wx * ey - wy * ex) / k;
      if (gap < 0 || gap >= p.gap) continue;
      const u = (wx * p.ny - wy * p.nx) / k;
      if (u < 0 || u > 1) continue;
      // Leaving that road again: it lies over this point
      covered = k * way > 0;
      p.gap = gap;
      p.road = Math.abs(ex * p.dx + ey * p.dy) > PARALLEL * Math.hypot(ex, ey) ? road : null;
    }
  }
  if (covered) p.gap = 0;
  else if (!p.road) p.gap = Infinity;
}

function stripFrom(run, road) {
  const [first, last] = [run[0], run[run.length - 1]];
  const points = [{ ...first, far: -first.step / 2 }, ...run, { ...last, far: last.step / 2 }];
  const here = ({ x, y, dx, dy, far = 0 }) => [x + dx * far, y + dy * far];
  const there = ({ x, y, dx, dy, nx, ny, gap, far = 0 }) => [x + dx * far + nx * gap, y + dy * far + ny * gap];
  const ends = [points[0], points[points.length - 1]].filter((p) => p.gap > SEEN).map((p) => {
    const out = { ...p, far: p.far + Math.sign(p.far) * 0.15 };
    return [...here(out), ...there(out)];
  });
  return { polygon: [...points.flatMap(here), ...points.reverse().flatMap(there)], roads: [...new Set([road, ...run.map((p) => p.road)])], ends };
}

// ---------- Islands ----------

/**
 * The small pieces of ground between the roads that meet at a node:
 * - an island: { polygon, roads: around it, paved: true };
 * - a hole to fill up, with a pavement: { pavement }, or a surface: { surface, road: whose surface, under: the order to paint it in }.
 */
export function islandsAt(look, node) {
  const here = look.nodeAt(node);
  if (here.islands) return here.islands;
  here.islands = [];
  for (const arm of here.arms) {
    if (arm.level) continue;
    if (arm.island === undefined) goRound(look, arm);
    if (arm.island) here.islands.push(arm.island);
  }
  return here.islands;
}

/** Goes round the ground right of an arm, and sets `island` of all arms along it */
function goRound(look, first) {
  const polygon = [];
  const arms = [];
  let length = 0;
  let arm = first;
  let small = true;
  do {
    arms.push(arm);
    const { road: { nodes, pts }, road, step } = arm;
    let k = arm.i;
    do {
      polygon.push(pts[k * 2], pts[k * 2 + 1]);
      length += Math.hypot(pts[(k + step) * 2] - pts[k * 2], pts[(k + step) * 2 + 1] - pts[k * 2 + 1]);
      k += step;
    } while (length < AROUND && k > 0 && k < nodes.length - 1 && look.map.roadsAtNode.get(nodes[k]).length < 2);
    small = length < AROUND && arms.length < MOST_ARMS;
    if (!small) break;
    const others = look.nodeAt(nodes[k]).arms.filter((a) => !a.level);
    const back = others.findIndex((a) => a.road === road && a.i === k && a.step === -step);
    if (back < 0) return void (first.island = null);
    arm = others[(back - 1 + others.length) % others.length];
  } while (arm !== first);
  const island = small ? islandIn(look, polygon, arms) : null;
  for (const a of small ? arms : [first]) a.island = island;
}

function islandIn(look, polygon, arms) {
  const size = areaOf(polygon);
  if (size <= 0 || size > BIGGEST) return null;
  const roads = [...new Set(arms.map((a) => a.road))];
  if (roads.length < 2 || roads.some((r) => r.flags & (F.ROUNDABOUT | F.PASSAGE))) return null;
  const corners = arms.flatMap((a) => look.cornersAt(a.road.nodes[a.i]));
  const paved = [...roads.map((r) => look.band(r, LAYER.OUTER).polygon), ...corners.flatMap((c) => [c.surface, c.pavement]).filter(Boolean)];
  const box = bounds(polygon, 0);
  let free = 0;
  for (let y = box.minY + GRID / 2; y < box.maxY; y += GRID) {
    for (let x = box.minX + GRID / 2; x < box.maxX; x += GRID) {
      if (isInside(polygon, x, y) && !paved.some((shape) => isInside(shape, x, y))) free += GRID * GRID;
    }
    if (free > ISLAND) return null;
  }
  if (!free) return null;
  const orders = arms.map((a) => a.order);
  const under = Math.min(...orders);
  const streets = roads.every(isStreet);
  if (free > (streets ? HOLE : TINY)) return { polygon, roads, paved: true };
  // (The ground lies right of the arms)
  if (arms.some((a) => a.reach(1, LAYER.OUTER) > a.reach(1, LAYER.CYCLE))) return { pavement: polygon };
  return { surface: polygon, road: arms[orders.indexOf(streets ? Math.max(...orders) : under)].road, under };
}
