/**
 * One-way streets: where the "no entry" signs stand, and whether the player is going the wrong way.
 * Computer traffic and route finding already keep to one-way streets through GoudaMap.canTravel.
 */

import { F, SIDE } from './map.js';

/**
 * No-entry signs: at the exit end of every one-way edge where traffic could turn in the wrong way, that is
 * where another road brings cars to that end. The sign stands on the side a wrong-way driver would pass.
 * Returns [{ x, y, dx, dy }], with (dx, dy) the allowed direction of travel.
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
    const p = map.travelPoint(edge, true, edge.len - back);
    // Left of the allowed direction = right of a wrong-way driver
    let off = road.width / 2 + 0.9;
    if (road.sides & SIDE.CYCLE_LEFT) off += 1.6;
    if (road.sides & SIDE.WALK_LEFT) off += 1.8;
    signs.push({ x: p.x + p.dy * off, y: p.y - p.dx * off, dx: p.dx, dy: p.dy });
  }
  return signs;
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
