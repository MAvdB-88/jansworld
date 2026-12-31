// Bridges and tunnels, made to measure for the game. In the game you drive on three levels: in tunnels, on the
// ground and on bridges, and you go from one to the other only at the ends of a bridge or tunnel (src/goudaracer/
// levels.js). So those ends have to be in the right place:
//
// - A bridge in OpenStreetMap often starts at the middle of the road along the water. Here it starts at the edge of
//   that road: the piece before it becomes an ordinary road.
// - A viaduct or tunnel that is too short for what crosses it (the roads in the game are a little wider than the real
//   ones) gets longer.
// - A bridge, tunnel or passage under a building is either wide enough for every vehicle, or narrow: then only
//   bikes and people can use it. Nothing in between, so nothing gets stuck halfway.
// - A bridge that ends in the water beside the bank goes on to the bank. When there is no bank it is a jetty.
// - A "tunnel" with nothing but a building above it (a gate, a car park) is a passage at street level.
//
// Lengths are in metres, nodes are in decimetres (as in build-map.mjs).

export const F_BRIDGE = 2;
export const F_TUNNEL = 128;
export const F_PASSAGE = 1024;
const F_VIADUCT = 2048; // a bridge with something else than water under it

const NARROW = 2.4; // real width below which cars cannot use it
const SLIM = 2; // a narrow one is at least this wide ...
const SLIM_MAX = 2.4; // ... and at most this
const WIDE = 3.2; // the others are at least this wide
const MARGIN = { 1: 1, [-1]: 2 }; // metres of a viaduct or tunnel beyond the edge of what crosses it (over a tunnel there is a wall)
const LONGER = 8; // metres at most that a viaduct or tunnel gets longer
const SHORTEST = 1.5; // metres: when less is left of a bridge, there is no bridge to see
const BANK = 3.5; // metres at most from the end of a bridge to the bank
const PARAPET = 0.45; // metres from the edge of the road to the edge of the deck
const DECK_EXTRA = 4; // metres at most that a deck is wider than its road, on each side
const RAIL_HALF = 2.2;
const CONTINUES = -0.7; // dot product of the directions of two roads that go on in each other

const isStructure = (r) => !!(r.flags & (F_BRIDGE | F_TUNNEL));
const levelOf = (r) => (r.flags & F_BRIDGE ? 1 : r.flags & F_TUNNEL ? -1 : 0);

/** Metres from the middle of a road to the outer edge of its cycle lane and pavement; side: 0 left, 1 right */
export const halfWidth = (r, side) => r.width / 20 + (r.sides & (side ? 2 : 1) ? 1.6 : 0) + (r.sides & (side ? 8 : 4) ? 1.8 : 0);
const widest = (r) => Math.max(halfWidth(r, 0), halfWidth(r, 1));

const lengthOf = (p) => p.reduce((sum, q, i) => (i ? sum + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);

/** Point and direction at distance d along a line */
function pointAt(p, d) {
  for (let i = 1; ; i++) {
    const dx = p[i][0] - p[i - 1][0];
    const dy = p[i][1] - p[i - 1][1];
    const l = Math.hypot(dx, dy) || 1e-6;
    if (d <= l || i === p.length - 1) return { x: p[i - 1][0] + (dx * d) / l, y: p[i - 1][1] + (dy * d) / l, dx: dx / l, dy: dy / l };
    d -= l;
  }
}

function distanceTo(p, x, y) {
  let best = Infinity;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1];
    const dx = p[i][0] - ax;
    const dy = p[i][1] - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return best;
}

/** Where segment ab crosses cd: { t, u } along each and the sine and cosine of the angle, or null */
function crossing(a, b, c, d) {
  const rx = b[0] - a[0];
  const ry = b[1] - a[1];
  const sx = d[0] - c[0];
  const sy = d[1] - c[1];
  const k = rx * sy - ry * sx;
  if (Math.abs(k) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k;
  const u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k;
  if (t <= 0 || t >= 1 || u <= 0 || u >= 1) return null;
  const l = Math.hypot(rx, ry) * Math.hypot(sx, sy);
  return { t, sin: Math.abs(k) / l, cos: Math.abs(rx * sx + ry * sy) / l };
}

const isCrossed = (p, q) => p.some((b, i) => i && q.some((d, j) => j && crossing(p[i - 1], b, q[j - 1], d)));

const boxOf = (p) => [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))];
const apart = (a, b, room = 0) => a[0] > b[2] + room || b[0] > a[2] + room || a[1] > b[3] + room || b[1] > a[3] + room;

/**
 * Which tunnels are really tunnels: those with a road, a railway or water above them, and what is connected to those.
 * The others are passages when there is a building above them (road.indoors), or else ordinary roads. above: lines, in dm.
 */
export function sortTunnels(roads, at, above) {
  const tunnels = roads.filter((r) => r.flags & F_TUNNEL);
  const line = (r) => r.ids.map(at);
  const ends = (r) => [r.ids[0], r.ids[r.ids.length - 1]];
  const over = [...above, ...roads.filter((r) => !(r.flags & F_TUNNEL)).map(line)].map((p) => ({ p, box: boxOf(p) }));
  const real = new Set(tunnels.filter((r) => {
    const p = line(r);
    const box = boxOf(p);
    return over.some((o) => !apart(box, o.box) && isCrossed(p, o.p));
  }));
  for (const r of real) for (const o of tunnels) if (ends(r).some((id) => o.ids.includes(id)) || ends(o).some((id) => r.ids.includes(id))) real.add(o);
  for (const r of tunnels) {
    if (real.has(r)) continue;
    r.flags &= ~F_TUNNEL;
    if (r.indoors) r.flags |= F_PASSAGE;
  }
}

/** A bridge under another bridge, such as a path along the bank: in the game that is on the ground, over the water */
function lowerBridges(bridges) {
  const boxes = new Map(bridges.map((r) => [r, boxOf(r.line)]));
  for (const a of bridges) {
    for (const b of bridges) {
      if (a.layer >= b.layer || a.ids.some((id) => b.ids.includes(id)) || apart(boxes.get(a), boxes.get(b)) || !isCrossed(a.line, b.line)) continue;
      a.flags &= ~F_BRIDGE;
      break;
    }
  }
}

/**
 * roads: { width (dm), flags, sides, ids, layer, ... } in drawing order; at(id): [x, y] of a node in dm; addNode(x, y):
 * id of a new node; rails: { level, points in dm }, made longer where needed; outlines: of real bridge decks, in dm;
 * isWater(x, y), in metres.
 * Returns the roads, some of them cut in pieces. A bridge has a deck: { left, right: metres from the middle of the road
 * to the edges, closed: 1 when its start is a jetty, 2 its end, 3 both }.
 */
export function fitStructures(roads, { at, addNode, rails, outlines, isWater }) {
  const line = (r) => r.ids.map((id) => at(id).map((v) => v / 10));
  const uses = new Map(); // node -> [{ road, i }]
  for (const road of roads) {
    road.line = line(road);
    road.length = lengthOf(road.line);
    road.ids.forEach((id, i) => (uses.get(id) || uses.set(id, []).get(id)).push({ road, i }));
  }
  /** The parts of roads that leave a node, as lines that start there */
  const arms = (id) => uses.get(id).flatMap(({ road, i }) => [
    ...(i < road.ids.length - 1 ? [{ road, p: road.line.slice(i), atStart: i === 0 }] : []),
    ...(i > 0 ? [{ road, p: road.line.slice(0, i + 1).reverse(), atEnd: i === road.ids.length - 1 }] : [])
  ]).map((arm) => ({ ...arm, dir: pointAt(arm.p, Math.min(3, lengthOf(arm.p) / 2)) }));

  lowerBridges(roads.filter((r) => r.flags & F_BRIDGE));
  const structures = roads.filter(isStructure);
  setWidths(roads, structures, uses);
  const decks = deckWidths(structures.filter((r) => r.flags & F_BRIDGE), outlines);

  // Where each structure starts and ends, in metres from the ends of its road: more than 0 is shorter, less is longer
  for (const s of structures) s.cut = [0, 1].map((e) => startAt(s, e, arms, decks));
  let longer = 0;
  const lengthen = (s, e, by) => {
    if (s.cut[e] <= -by) return;
    s.cut[e] = -by;
    longer++;
  };
  const over = new Set(); // bridges with a road or railway under them
  const boxes = new Map(roads.map((r) => [r, boxOf(r.line)]));
  const railLines = rails.map((r) => ({ rail: r, line: r.points.map((q) => q.map((v) => v / 10)), level: r.level }));
  const things = [
    ...roads.map((r) => ({ road: r, line: r.line, level: levelOf(r), half: widest(r), box: boxes.get(r) })),
    ...railLines.map((r) => ({ ...r, half: RAIL_HALF, box: boxOf(r.line) }))
  ];
  for (const s of things) {
    if (!s.level) continue;
    const total = lengthOf(s.line);
    const half = s.road ? (s.level > 0 ? Math.max(decks.get(s.road).left, decks.get(s.road).right) : s.half) : s.half;
    s.longer = [0, 0];
    for (const o of things) {
      if (o === s || (s.level > 0 ? o.level >= s.level : o.level <= s.level) || apart(s.box, o.box)) continue;
      let from = 0;
      for (let i = 1; i < s.line.length; i++) {
        const l = Math.hypot(s.line[i][0] - s.line[i - 1][0], s.line[i][1] - s.line[i - 1][1]);
        for (let j = 1; j < o.line.length; j++) {
          const c = crossing(s.line[i - 1], s.line[i], o.line[j - 1], o.line[j]);
          if (!c) continue;
          if (s.road && s.level > 0) over.add(s.road);
          const mid = from + c.t * l;
          const room = (o.half + MARGIN[Math.sign(s.level)] + half * c.cos) / Math.max(0.3, c.sin);
          [mid, total - mid].forEach((d, e) => {
            const by = Math.min(LONGER, room - d);
            if (!s.road) s.longer[e] = Math.max(s.longer[e], by);
            else if (-by < s.road.cut[e]) lengthen(s.road, e, by);
          });
        }
        from += l;
      }
    }
  }
  for (const { rail, line: p, longer: more } of things) {
    if (!rail || !more) continue;
    [0, 1].forEach((e) => {
      if (more[e] <= 0) return;
      const end = pointAt(e ? [...p].reverse() : p, 0);
      const q = [Math.round((end.x - end.dx * more[e]) * 10), Math.round((end.y - end.dy * more[e]) * 10)];
      if (e) rail.points.push(q);
      else rail.points.unshift(q);
    });
  }

  // All bridges that are one with such a viaduct are viaducts too
  for (const s of over) {
    s.flags |= F_VIADUCT;
    for (const id of [s.ids[0], s.ids[s.ids.length - 1]]) {
      for (const { road } of uses.get(id)) if (road.flags & F_BRIDGE) over.add(road);
    }
  }

  // Cut the roads: parts [from, to] of each road that are a bridge or tunnel
  const parts = new Map();
  for (const s of structures) {
    const from = Math.max(0, s.cut[0]);
    const to = s.length - Math.max(0, s.cut[1]);
    const crosses = s.cut[0] < 0 || s.cut[1] < 0;
    if (to - from < SHORTEST && !crosses && s.flags & F_BRIDGE && (s.cut[0] > 0 || s.cut[1] > 0)) {
      parts.set(s, []);
      continue;
    }
    parts.set(s, [{ from, to, by: s }]);
    [0, 1].forEach((e) => {
      if (s.cut[e] >= 0) return;
      const id = s.ids[e ? s.ids.length - 1 : 0];
      const own = arms(id).find((a) => a.road === s && (e ? a.atEnd : a.atStart));
      const next = arms(id).filter((a) => !isStructure(a.road) && (a.atStart || a.atEnd) && a.dir.dx * own.dir.dx + a.dir.dy * own.dir.dy < CONTINUES)
        .sort((a, b) => (a.dir.dx - b.dir.dx) * own.dir.dx + (a.dir.dy - b.dir.dy) * own.dir.dy)[0];
      if (!next) return;
      // Not past a junction
      const { road } = next;
      let free = 0;
      const ids = next.atStart ? road.ids : [...road.ids].reverse();
      for (let i = 1; i < ids.length; i++) {
        free += Math.hypot(next.p[i][0] - next.p[i - 1][0], next.p[i][1] - next.p[i - 1][1]);
        if (uses.get(ids[i]).length > 1) break;
      }
      const by = Math.min(-s.cut[e], free - 0.5);
      if (by < 0.3) return;
      if (!parts.has(road)) parts.set(road, []);
      parts.get(road).push(next.atStart ? { from: 0, to: by, by: s } : { from: road.length - by, to: road.length, by: s });
    });
  }

  const out = [];
  let shorter = 0;
  let without = 0;
  for (const road of roads) {
    const { line: p, length, cut, ...plain } = road;
    const list = parts.get(road);
    if (!list) {
      out.push(plain);
      continue;
    }
    const flat = plain.flags & ~(F_BRIDGE | F_TUNNEL | F_VIADUCT);
    if (!list.length) {
      without++;
      out.push({ ...plain, flags: flat });
      continue;
    }
    list.sort((a, b) => a.from - b.from);
    let done = 0;
    const cuts = [];
    for (const { from, to, by } of list) {
      if (from > done + 0.3) cuts.push({ to: from, by: null });
      cuts.push({ to: to > length - 0.3 ? length : to, by });
      done = to;
    }
    if (done < length - 0.3) cuts.push({ to: length, by: null });
    if (cuts.length > 1) shorter++;
    for (const piece of cutLine(road, cuts, at, addNode)) {
      const s = piece.by;
      const made = { ...plain, ids: piece.ids, flags: s ? flat | (s.flags & (F_BRIDGE | F_TUNNEL | F_VIADUCT)) : flat };
      if (s && s !== road) made.width = Math.max(made.width, Math.min(s.width, made.width + 10));
      if (s && s.flags & F_BRIDGE) made.deck = { ...decks.get(s), closed: 0 };
      out.push(made);
    }
  }
  const jetties = reachBanks(out, { at, addNode, isWater });
  console.log(`Bridges and tunnels: ${structures.length}, ${shorter} roads cut to fit them, ${longer} ends made longer, ${without} too short to see, ${jetties} jetties`);
  return out;
}

/** Bridges that no road goes on from: to the bank, or else a jetty */
function reachBanks(roads, { at, addNode, isWater }) {
  const count = new Map();
  for (const r of roads) for (const id of r.ids) count.set(id, (count.get(id) || 0) + 1);
  let jetties = 0;
  for (const r of roads) {
    if (!r.deck) continue;
    [0, 1].forEach((e) => {
      const last = e ? r.ids.length - 1 : 0;
      if (count.get(r.ids[last]) > 1) return;
      const [x, y] = at(r.ids[last]).map((v) => v / 10);
      const [px, py] = at(r.ids[e ? last - 1 : 1]).map((v) => v / 10);
      const l = Math.hypot(x - px, y - py) || 1;
      const point = (d) => [x + ((x - px) / l) * d, y + ((y - py) / l) * d];
      let d = 0.6;
      while (d < BANK && isWater(...point(d))) d += 0.3;
      if (d >= BANK) {
        r.deck.closed |= e + 1;
        jetties++;
      } else if (d > 0.6) {
        r.ids = [...r.ids];
        r.ids[last] = addNode(...point(d).map((v) => Math.round(v * 10)));
      }
    });
  }
  return jetties;
}

/** Wide enough for every vehicle, or narrow. A wide part that only leads to narrow ones is narrow too */
function setWidths(roads, structures, uses) {
  const narrow = new Set(structures.filter((r) => r.flags & 32 && r.width / 10 < NARROW));
  const ends = (r) => [r.ids[0], r.ids[r.ids.length - 1]];
  // Groups of wide ones that are connected, with the number of ways off them
  const seen = new Set();
  for (const first of structures) {
    if (narrow.has(first) || seen.has(first)) continue;
    const group = [];
    const todo = [first];
    seen.add(first);
    let exits = 0;
    let blocked = 0;
    while (todo.length) {
      const r = todo.pop();
      group.push(r);
      for (const id of ends(r)) {
        const others = uses.get(id).filter((u) => u.road !== r).map((u) => u.road);
        if (others.some((o) => !isStructure(o)) || !others.length) exits++;
        for (const o of others) {
          if (!isStructure(o)) continue;
          if (narrow.has(o)) blocked++;
          else if (!seen.has(o)) {
            seen.add(o);
            todo.push(o);
          }
        }
      }
    }
    if (blocked && exits < 2) for (const r of group) if (r.flags & 32) narrow.add(r);
  }
  const fit = (r, slim) => {
    const w = r.width / 10;
    r.width = Math.round((slim ? Math.min(SLIM_MAX, Math.max(SLIM, w)) : Math.max(WIDE, w)) * 10);
  };
  for (const r of structures) fit(r, narrow.has(r));
  for (const r of roads) if (r.flags & F_PASSAGE) fit(r, r.flags & 32 && r.width / 10 < NARROW);
}

/** How far the edges of each deck are from the middle of the road: as in OpenStreetMap when that has its outline */
function deckWidths(bridges, outlines) {
  const rings = outlines.map((ring) => {
    const p = ring.map(([x, y]) => [x / 10, y / 10]);
    return { p, box: boxOf(p) };
  });
  const far = 30;
  const median = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
  const result = new Map();
  const boxes = new Map(bridges.map((r) => [r, boxOf(r.line)]));
  for (const r of bridges) {
    const samples = [[], []];
    const ring = rings.filter((o) => !apart(boxes.get(r), o.box));
    const near = ring.length ? bridges.filter((o) => o !== r && !apart(boxes.get(r), boxes.get(o), far)) : [];
    for (let d = Math.min(1, r.length / 3); ring.length && d < r.length; d += 1) {
      const c = pointAt(r.line, d);
      const on = ring.find((o) => insideRing(o.p, c.x, c.y));
      if (!on) continue;
      [1, -1].forEach((k, side) => {
        const a = [c.x, c.y];
        const b = [c.x + c.dy * k * far, c.y - c.dx * k * far];
        let reach = far;
        for (let i = 0, j = on.p.length - 1; i < on.p.length; j = i++) {
          const hit = crossing(a, b, on.p[j], on.p[i]);
          if (hit) reach = Math.min(reach, hit.t * far);
        }
        // Another road on the same bridge: the deck goes on halfway to it
        for (const o of near) {
          for (let i = 1; i < o.line.length; i++) {
            const hit = crossing(a, b, o.line[i - 1], o.line[i]);
            if (hit) reach = Math.min(reach, (halfWidth(r, side) + hit.t * far - widest(o)) / 2 + 0.3);
          }
        }
        samples[side].push(reach);
      });
    }
    const [left, right] = samples.map((list, side) => {
      const least = halfWidth(r, side) + PARAPET;
      const most = least + (r.width / 10 <= SLIM_MAX ? PARAPET : DECK_EXTRA); // a narrow bridge has to look narrow
      return list.length ? Math.max(least, Math.min(most, median(list))) : least;
    });
    result.set(r, { left, right });
  }
  return result;
}

/** Where the water is: near(box, room) gives a function (x, y) => is it water there, for points in and near a box (m) */
export function waterMap(water, streams) {
  const areas = water.map((rings) => ({ rings: rings.map((ring) => ring.map(([x, y]) => [x / 10, y / 10])), box: boxOf(rings[0].map(([x, y]) => [x / 10, y / 10])) }));
  const lines = streams.map(({ points, width }) => {
    const p = points.map(([x, y]) => [x / 10, y / 10]);
    return { p, half: width / 2, box: boxOf(p) };
  });
  return (box, room = 0) => {
    const nearAreas = areas.filter((a) => !apart(box, a.box, room));
    const nearLines = lines.filter((l) => !apart(box, l.box, room + l.half));
    return (x, y) => nearAreas.some((a) => a.rings.filter((ring) => insideRing(ring, x, y)).length % 2 === 1) || nearLines.some((l) => distanceTo(l.p, x, y) < l.half);
  };
}

/**
 * The water that is missing under bridges: in OpenStreetMap it sometimes stops at a bridge, or gets narrower there.
 * bridges: roads with a deck; at(id): [x, y] of a node in dm; near: from waterMap. Returns rings in dm.
 * Boats can sail on under the bridge, and no bank runs along the edge of the deck.
 */
export function waterUnder(bridges, at, near) {
  const BESIDE = 1; // metres from the deck where the water is looked at
  const out = [];
  for (const { ids, deck } of bridges) {
    const p = ids.map((id) => at(id).map((v) => v / 10));
    const wet = near(boxOf(p), Math.max(deck.left, deck.right) + BESIDE);
    const length = lengthOf(p);
    const across = (c, off) => [c.x - c.dy * off, c.y + c.dx * off]; // off: metres to the right
    let run = [];
    const finish = () => {
      if (run.length > 2 && run.some((c) => c.dry)) {
        const side = (off) => run.map((c) => across(c, off).map((v) => Math.round(v * 10)));
        out.push([...side(-deck.left - BESIDE), ...side(deck.right + BESIDE).reverse()]);
      }
      run = [];
    };
    for (let d = 0; d <= length; d += 0.5) {
      const c = pointAt(p, d);
      if (!wet(...across(c, -deck.left - BESIDE)) || !wet(...across(c, deck.right + BESIDE))) {
        finish();
        continue;
      }
      for (let off = -deck.left; off <= deck.right; off += 0.7) if (!wet(...across(c, off))) c.dry = true;
      run.push(c);
    }
    finish();
  }
  return out;
}

function insideRing(p, x, y) {
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit;
  }
  return hit;
}

/** Where the deck of s is clear of the other roads that meet it at an end (0: start, 1: end), in metres from there */
function startAt(s, end, arms, decks) {
  const id = s.ids[end ? s.ids.length - 1 : 0];
  const p = end ? [...s.line].reverse() : s.line;
  const all = arms(id);
  const own = pointAt(p, Math.min(3, s.length / 2));
  const others = all.filter((a) => !isStructure(a.road) && a.dir.dx * own.dx + a.dir.dy * own.dy > CONTINUES);
  if (!others.length) return 0;
  const deck = decks.get(s) || { left: halfWidth(s, 0) + 0.3, right: halfWidth(s, 1) + 0.3 };
  // (Seen from the end, left and right change places)
  const [left, right] = end ? [deck.right, deck.left] : [deck.left, deck.right];
  const step = 0.25;
  let d = 0;
  for (; d < s.length; d += step) {
    const c = pointAt(p, d);
    const points = [[c.x, c.y], [c.x + c.dy * left, c.y - c.dx * left], [c.x - c.dy * right, c.y + c.dx * right]];
    if (!others.some((o) => points.some(([x, y]) => distanceTo(o.p, x, y) < widest(o.road)))) break;
  }
  return d;
}

/** A road cut in pieces: cuts are { to, by }, with to in metres from its start. Returns [{ ids, by }] */
function cutLine(road, cuts, at, addNode) {
  const cum = [0];
  for (let i = 1; i < road.line.length; i++) cum.push(cum[i - 1] + Math.hypot(road.line[i][0] - road.line[i - 1][0], road.line[i][1] - road.line[i - 1][1]));
  const pieces = [];
  let ids = [road.ids[0]];
  let i = 1;
  for (const { to, by } of cuts) {
    while (i < road.ids.length && cum[i] < to - 0.15) ids.push(road.ids[i++]);
    let last;
    if (i < road.ids.length && cum[i] <= to + 0.15) last = road.ids[i++]; // there is a node here already
    else if (i >= road.ids.length) last = ids.pop();
    else {
      const c = pointAt(road.line, to);
      last = addNode(Math.round(c.x * 10), Math.round(c.y * 10));
    }
    pieces.push({ ids: [...ids, last], by });
    ids = [last];
  }
  return pieces;
}
