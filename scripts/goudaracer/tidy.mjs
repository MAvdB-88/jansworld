// Takes things out of the map (build-map.mjs) that are right in OpenStreetMap, but look untidy in the game:
//
// - Pieces of road of less than a metre. Two junctions can lie a few decimetres apart, or a road can make a tiny jump just
//   before its end: that would be a kink or a hole in the road.
// - A cycle lane or pavement on a few metres of a street only.
// - The line of a canal that has a shape too: that would give it two banks beside each other.

const SHORT = 10; // decimetres
const STUB = 120; // decimetres: a piece of street that is shorter has the same sides as the rest of the street
const INTO = 30; // decimetres that the line of a canal goes on into the shape of a water
const STEP = 10;

/**
 * roads: [{ ids, deck, flags }], changed in place; at(id): [x, y] in decimetres; hasTags(id): does the node mean something
 * (a crossing, a traffic light)?; isFixed(road): does this road have to stay as it is? Returns the roads that are left.
 */
export function tidyPieces(roads, { at, hasTags, isFixed }) {
  const uses = new Map(); // node -> how many pieces of road touch it
  const fixed = new Set();
  for (const road of roads) {
    const last = road.ids.length - 1;
    road.ids.forEach((id, i) => uses.set(id, (uses.get(id) || 0) + (i > 0) + (i < last)));
    // (The ends of a road count too: it could stop there)
    for (const id of [road.ids[0], road.ids[last]]) uses.set(id, uses.get(id) + 10);
    if (isFixed(road)) road.ids.forEach((id) => fixed.add(id));
  }
  const plain = (id) => uses.get(id) === 2 && !hasTags(id) && !fixed.has(id);
  const isShort = (a, b) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]) < SHORT;

  let dropped = 0;
  const into = new Map(); // node -> the one it is joined with
  const joined = (id) => {
    while (into.has(id)) id = into.get(id);
    return id;
  };
  for (const road of roads) {
    if (isFixed(road)) continue;
    const { ids } = road;
    for (let i = 1; i < ids.length; i++) {
      if (ids.length < 3 && uses.get(ids[0]) < 12 && uses.get(ids[1]) < 12) break;
      const [a, b] = [ids[i - 1], ids[i]];
      if (!isShort(a, b)) continue;
      const out = plain(b) ? i : plain(a) ? i - 1 : -1;
      if (out >= 0) {
        ids.splice(out, 1);
        dropped++;
        i = Math.max(0, i - 2);
        continue;
      }
      const [p, q] = [joined(a), joined(b)];
      if (p === q || (hasTags(p) && hasTags(q)) || (fixed.has(p) && fixed.has(q))) continue;
      const stays = hasTags(q) || fixed.has(q) ? q : p;
      if (hasTags(stays === p ? q : p) || fixed.has(stays === p ? q : p)) continue;
      into.set(stays === p ? q : p, stays);
    }
  }
  if (into.size) {
    for (const road of roads) road.ids = road.ids.map(joined).filter((id, i, ids) => id !== ids[i - 1]);
  }
  const left = roads.filter((road) => road.ids.length > 1);
  console.log(`Pieces of road under a metre: ${dropped} points left out, ${into.size} junctions joined, ${roads.length - left.length} roads gone`);
  return left;
}

/**
 * Gives short pieces of street the cycle lanes and pavements (sides: bits, see build-map.mjs) of the pieces before and
 * after them, when those agree. isStreet(road): is it for cars?
 */
export function evenSides(roads, { at, isStreet }) {
  const ends = new Map();
  const streets = roads.filter(isStreet);
  for (const road of streets) {
    for (const end of [0, 1]) {
      const id = road.ids[end ? road.ids.length - 1 : 0];
      (ends.get(id) || ends.set(id, []).get(id)).push({ road, end });
    }
  }
  const direction = ({ ids }, end) => {
    const [a, b] = end ? [ids[ids.length - 1], ids[ids.length - 2]] : [ids[0], ids[1]];
    const [dx, dy] = [at(b)[0] - at(a)[0], at(b)[1] - at(a)[1]];
    const l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l];
  };
  const mirror = (sides) => ((sides & 1) << 1) | ((sides & 2) >> 1) | ((sides & 4) << 1) | ((sides & 8) >> 1);
  /** The sides of the street that goes on from an end of a road, seen in the direction of that road; null when there is none */
  const beyond = (road, end) => {
    const [dx, dy] = direction(road, end);
    const [next] = ends.get(road.ids[end ? road.ids.length - 1 : 0]).filter((o) => o.road !== road).map((o) => {
      const [ex, ey] = direction(o.road, o.end);
      return { ...o, dot: dx * ex + dy * ey };
    }).filter((o) => o.dot < -0.8).sort((a, b) => a.dot - b.dot);
    return next ? (next.end === end ? mirror(next.road.sides) : next.road.sides) : null;
  };
  const changes = [];
  for (const road of streets) {
    let length = 0;
    for (let i = 1; i < road.ids.length; i++) length += Math.hypot(at(road.ids[i])[0] - at(road.ids[i - 1])[0], at(road.ids[i])[1] - at(road.ids[i - 1])[1]);
    if (length > STUB) continue;
    const [before, after] = [beyond(road, 0), beyond(road, 1)];
    if (before === null || after === null) continue;
    const agree = ~(before ^ after) & 15;
    const sides = (road.sides & ~agree) | (before & agree);
    if (sides !== road.sides) changes.push([road, sides]);
  }
  for (const [road, sides] of changes) road.sides = sides;
  console.log(`Cycle lanes and pavements on a few metres of street: ${changes.length} made the same as the rest`);
}

/** The parts of the lines of canals and ditches ({ points, width }, in dm) that are not in the shape of a water (lists of rings) */
export function tidyStreams(streams, waters) {
  const shapes = waters.map((rings) => {
    const [xs, ys] = [0, 1].map((k) => rings[0].map((p) => p[k]));
    return { rings, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
  });
  const isInside = (x, y) => shapes.some(({ rings, box }) => {
    if (x < box[0] || y < box[1] || x > box[2] || y > box[3]) return false;
    let inside = false;
    for (const p of rings) {
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
      }
    }
    return inside;
  });
  return streams.flatMap(({ points, width }) => {
    // Along the line: where it is in the open
    const steps = [];
    for (let i = 1; i < points.length; i++) {
      const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / STEP));
      for (let k = i > 1 ? 1 : 0; k <= n; k++) {
        const [x, y] = [x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n];
        steps.push({ p: [Math.round(x), Math.round(y)], open: !isInside(x, y), corner: k === n || (i === 1 && !k) });
      }
    }
    const more = Math.round(INTO / STEP);
    const kept = steps.map((_, i) => steps.slice(Math.max(0, i - more), i + more + 1).some((s) => s.open));
    const parts = [];
    let part = [];
    steps.forEach(({ p, corner }, i) => {
      if (kept[i] && (corner || !kept[i - 1] || !kept[i + 1])) part.push(p);
      if (kept[i] && kept[i + 1]) return;
      if (part.length > 1) parts.push({ points: part, width });
      part = [];
    });
    return parts;
  });
}
