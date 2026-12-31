// Takes things out of the map (build-map.mjs) that are right in OpenStreetMap, but look untidy in the game:
//
// - Pieces of road of less than a metre. Two junctions can lie a few decimetres apart, or a road can make a tiny jump just
//   before its end: that would be a kink or a hole in the road.
// - Dead ends that hardly come out from the road that they are on: a bump in the edge of that road.
// - The little hook with which a path or street often leaves a junction, before it goes in the direction that it has.
// - A cycle lane or pavement on a few metres of a street only.
// - A street or path that is there twice, such as once for each direction.
// - The line of a canal that has a shape too: that would give it two banks beside each other.
// - Walls, and thin parts that stick out of a building, such as the sails of a windmill: in the game those would be black
//   bars, even across the street.

const SHORT = 10; // decimetres
const STICKS_OUT = 18; // decimetres: dead ends that come out less than this from the road they are on are left out
const HOOK = 60; // decimetres from a junction: there a hook can be ...
const HOOK_OFF = 12; // ... that is no wider than this
const HOOK_TURN = 0.35; // radians: smaller bends can stay
const STUB = 120; // decimetres: a piece of street that is shorter has the same sides as the rest of the street
const INTO = 30; // decimetres that the line of a canal goes on into the shape of a water
const STEP = 10;
const DOUBLE = 0.75; // two lines that stay closer together than this part of their width are the same road
const THIN = 5.5; // decimetres: a wall, not a building
const POINT = 0.07; // radians: ... or a spike
const STICKING_OUT = 10; // decimetres: shorter parts can stay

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

/** Leaves out dead ends that hardly come out from the road that they are on. (For the arguments see tidyPieces) */
export function dropStubs(roads, { at, hasTags, isFixed }) {
  const on = new Map(); // node -> the roads there
  for (const road of roads) for (const id of new Set(road.ids)) (on.get(id) || on.set(id, []).get(id)).push(road);
  const halfWidth = ({ width, sides }) => width / 2 + (sides & 3 ? 16 : 0) + (sides & 12 ? 18 : 0);
  const left = roads.filter((road) => {
    const last = road.ids[road.ids.length - 1];
    const ends = on.get(last).length === 1 ? [last, road.ids[0]] : [road.ids[0], last];
    if (isFixed(road) || on.get(ends[0]).length > 1 || hasTags(ends[0]) || road.ids.slice(1, -1).some((id) => on.get(id).length > 1)) return true;
    const others = on.get(ends[1]).filter((o) => o !== road);
    // (Not the last bit of road behind a bridge)
    const through = others.length > 1 || others.some(({ ids }) => ids.indexOf(ends[1]) > 0 && ids.indexOf(ends[1]) < ids.length - 1);
    if (!through || others.some(isFixed) || (road.name && others.every((o) => o.name !== road.name))) return true;
    const [x, y] = at(ends[0]);
    return !others.some((o) => o.ids.some((id, i) => {
      if (!i) return false;
      const [[ax, ay], [bx, by]] = [at(o.ids[i - 1]), at(id)];
      const [dx, dy] = [bx - ax, by - ay];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(x - ax - dx * t, y - ay - dy * t) < halfWidth(o) + STICKS_OUT;
    }));
  });
  console.log(`Dead ends that hardly come out from a road: ${roads.length - left.length} left out`);
  return left;
}

/** Roads leave a junction straight in the direction that they go on in. (For the arguments see tidyPieces) */
export function unhook(roads, { at, hasTags, isFixed }) {
  const arms = new Map(); // node -> how many roads leave it
  const fixed = new Set();
  for (const road of roads) {
    road.ids.forEach((id, i) => arms.set(id, (arms.get(id) || 0) + (i > 0) + (i < road.ids.length - 1)));
    if (isFixed(road)) road.ids.forEach((id) => fixed.add(id));
  }
  let count = 0;
  for (const road of roads) {
    if (isFixed(road)) continue;
    for (const end of [0, 1]) {
      const ids = end ? [...road.ids].reverse() : road.ids;
      if (arms.get(ids[0]) < 3) continue;
      const [x, y] = at(ids[0]);
      const first = Math.atan2(at(ids[1])[1] - y, at(ids[1])[0] - x);
      let out = 0; // points to leave out
      let walked = 0;
      for (let i = 1; i < ids.length - 1; i++) {
        const [[px, py], [qx, qy]] = [at(ids[i - 1]), at(ids[i])];
        walked += Math.hypot(qx - px, qy - py);
        if (walked > HOOK || arms.get(ids[i]) !== 2 || hasTags(ids[i]) || fixed.has(ids[i])) break;
        if (i === ids.length - 2 && fixed.has(ids[i + 1])) break; // (a bridge starts straight)
        const [dx, dy] = [at(ids[i + 1])[0] - x, at(ids[i + 1])[1] - y];
        const l2 = dx * dx + dy * dy || 1;
        const off = Math.max(...ids.slice(1, i + 1).map((id) => {
          const [wx, wy] = [at(id)[0] - x, at(id)[1] - y];
          const t = Math.max(0, Math.min(1, (wx * dx + wy * dy) / l2));
          return Math.hypot(wx - dx * t, wy - dy * t);
        }));
        const turn = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - first), Math.cos(Math.atan2(dy, dx) - first)));
        if (off <= HOOK_OFF && turn > HOOK_TURN) out = i;
      }
      if (!out) continue;
      road.ids.splice(end ? road.ids.length - 1 - out : 1, out);
      count++;
    }
  }
  console.log(`Hooks at junctions made straight: ${count}`);
}

/** One road where there are two on top of each other, for both directions when each has its own. oneWay: that flag. (For the arguments see tidyPieces) */
export function joinDoubles(roads, { at, hasTags, isFixed }, oneWay) {
  const seen = new Map(); // the nodes where it starts and ends -> road
  const uses = new Map(); // node -> how many roads are there
  for (const road of roads) for (const id of new Set(road.ids)) uses.set(id, (uses.get(id) || 0) + 1);
  const isPlain = ({ ids }) => ids.slice(1, -1).every((id) => uses.get(id) === 1 && !hasTags(id));
  const distance = ([x, y], ids) => Math.min(...ids.slice(1).map((id, i) => {
    const [[ax, ay], [bx, by]] = [at(ids[i]), at(id)];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - ax - dx * t, y - ay - dy * t);
  }));
  const gone = new Set();
  for (const road of roads) {
    const { ids, kind, width, flags } = road;
    if (isFixed(road)) continue;
    const [from, to] = [ids[0], ids[ids.length - 1]];
    const [same, back] = [seen.get(`${from},${to}`), seen.get(`${to},${from}`)];
    const other = same || back;
    if (!other) seen.set(`${from},${to}`, road);
    if (!other || from === to || other.kind !== kind || other.flags !== flags) continue;
    const most = DOUBLE * Math.min(width, other.width);
    if (ids.some((id) => distance(at(id), other.ids) > most) || other.ids.some((id) => distance(at(id), ids) > most)) continue;
    const drop = isPlain(road) ? road : isPlain(other) ? other : null;
    if (!drop) continue;
    gone.add(drop);
    const stays = drop === road ? other : road;
    if (!same) stays.flags &= ~oneWay;
    // Both went around the same middle: straight on
    if (isPlain(stays) && stays.ids.every((id) => distance(at(id), [from, to]) < most)) stays.ids.splice(1, stays.ids.length - 2);
  }
  console.log(`Roads that were there twice: ${gone.size} joined`);
  return roads.filter((road) => !gone.has(road));
}

/** The outline of a building (closed list of points) without thin parts that stick out; null when all of it is thin */
export function withoutThinParts(ring) {
  let pts = ring.slice(0, -1);
  const apart = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  for (let i = 0; i < pts.length && pts.length > 3; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => pts[(i + k + pts.length) % pts.length]);
    const angle = (p, q, r, s) => Math.PI - Math.abs(Math.atan2((q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]), (q[0] - p[0]) * (s[0] - r[0]) + (q[1] - p[1]) * (s[1] - r[1])));
    // Out along ab and back along bc (a spike), or out along ab and back along cd (a bar)
    const spike = Math.min(apart(a, b), apart(b, c)) > STICKING_OUT && angle(a, b, b, c) < POINT;
    const bar = apart(b, c) < THIN && Math.min(apart(a, b), apart(c, d)) > STICKING_OUT && angle(a, b, c, d) < 0.3;
    if (!spike && !bar) continue;
    // Back to where the shortest of both sides starts
    const [back, from] = spike ? [c, b] : [d, c];
    const l = Math.min(apart(a, b), apart(back, from));
    const cut = (p, q) => {
      const k = 1 - l / apart(p, q);
      return [Math.round(p[0] + (q[0] - p[0]) * k), Math.round(p[1] + (q[1] - p[1]) * k)];
    };
    const ends = [cut(a, b), cut(back, from)].filter((p) => ![a, back].some((q) => apart(p, q) < 2));
    const gone = new Set(spike ? [b] : [b, c]);
    pts = pts.flatMap((p) => (p === b ? ends : gone.has(p) ? [] : [p]));
    i = -1;
  }
  let area = 0;
  let around = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    area += (p[0] * q[1] - q[0] * p[1]) / 2;
    around += apart(p, q);
  });
  return pts.length < 3 || (2 * Math.abs(area)) / around < THIN ? null : [...pts, pts[0]];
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
