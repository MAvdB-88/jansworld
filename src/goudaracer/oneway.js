/**
 * One-way streets: where the "no entry" signs stand, and whether the player is going the wrong way.
 * Computer traffic and route finding already keep to one-way streets through GoudaMap.canTravel.
 */

import { F, SIDE } from './map.js';

const SIGN = 0.9; // metres from the edge of the road to a sign
const ROOM = 1.3; // ... and to the edge of other roads, at least
const FURTHER = [0, 2, 4, 6]; // metres further from the junction where it could stand too
const APART = 5; // metres between two signs

/**
 * No-entry signs: at the exit end of every one-way edge where traffic could turn in the wrong way, that is
 * where another road brings cars to that end. The sign stands on the side a wrong-way driver would pass, if there is
 * room for it. Returns [{ x, y, dx, dy, level }], with (dx, dy) the allowed direction of travel.
 */
export function noEntrySigns(map) {
  const signs = [];
  for (const edge of map.edges) {
    const road = edge.road;
    if (!(road.flags & F.ONEWAY) || !road.carOK || road.flags & F.ROUNDABOUT || road.kind.startsWith('motorway')) continue;
    if (edge.len < 12 || edge.a === edge.b) continue;
    let crossWidth = 0;
    let entry = false;
    for (const other of map.adj.get(edge.b) || []) {
      if (other.edge === edge) continue;
      crossWidth = Math.max(crossWidth, other.edge.road.width);
      // Can a car arrive at this end over the other edge? (fwd: the other edge starts here)
      const minor = other.edge.road.flags & F.SERVICE_MINOR;
      if (!minor && map.canTravel(other.edge, !other.fwd, 'car')) entry = true;
    }
    if (!entry) continue;
    const back = Math.min(edge.len / 2, crossWidth / 2 + 2.5);
    // Left of the allowed direction = right of a wrong-way driver; on a bridge on the pavement
    let off = road.width / 2 + SIGN;
    if (road.sides & SIDE.CYCLE_LEFT) off += 1.6;
    if (road.sides & SIDE.WALK_LEFT && road.level < 1) off += 1.8;
    for (const further of FURTHER) {
      if (back + further > edge.len * 0.6) break;
      const p = map.travelPoint(edge, true, edge.len - back - further);
      const [x, y] = [p.x + p.dy * off, p.y - p.dx * off];
      if (!isRoom(map, x, y, road)) continue;
      if (!signs.some((s) => Math.hypot(s.x - x, s.y - y) < APART)) signs.push({ x, y, dx: p.dx, dy: p.dy, level: road.level });
      break;
    }
  }
  return signs;
}

/** Is there room for a sign at (x, y), beside every other road and its cycle lanes, and not under a bridge? */
function isRoom(map, x, y, road) {
  let room = true;
  map.forEdgesNear(x, y, 10, ({ road: other, pts }, i) => {
    if (!room || other === road || other.level < road.level) return;
    const [ax, ay] = [pts[i * 2], pts[i * 2 + 1]];
    const [dx, dy] = [pts[i * 2 + 2] - ax, pts[i * 2 + 3] - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    const lanes = other.sides & (SIDE.CYCLE_LEFT | SIDE.CYCLE_RIGHT) ? 1.6 : 0;
    const deck = other.level > road.level && other.deck ? Math.max(other.deck.left, other.deck.right) : 0;
    room = Math.hypot(x - ax - dx * t, y - ay - dy * t) > Math.max(deck, other.width / 2 + lanes) + ROOM;
  });
  return room;
}

/**
 * Is a vehicle at (x, y), moving in direction (dx, dy), going the wrong way? Only when every road under it
 * forbids that direction; crossing a one-way street is fine. level: see levels.js
 */
export function goingWrongWay(map, x, y, dx, dy, mode, level) {
  const usable = (e) => (mode === 'car' ? e.road.carOK : e.road.bikeOK);
  const hits = map.edgeHitsAt(x, y, level).filter((h) => usable(h.edge));
  if (!hits.length) return false;
  return hits.every((h) => {
    const along = dx * h.dx + dy * h.dy;
    return Math.abs(along) > 0.5 && !map.canTravel(h.edge, along > 0, mode);
  });
}
