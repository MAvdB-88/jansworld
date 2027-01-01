/**
 * People walking on the pavements and footpaths, and cyclists on the cycle paths, cycle lanes and quiet
 * streets. Nobody can ever be hit: when a vehicle comes at them they jump out of the way (a quick hop
 * sideways with a surprised face) and carry on once it has passed. Ringing your bell makes people ahead
 * step aside too.
 *
 * Movers are anything that drives: { x, y, level, vx, vy, length, halfWidth } (the player, police, computer cars,
 * a rival racer...).
 */

import { F, SIDE } from './map.js';
import { drawVehicle } from './vehicle.js';
import { TERRAIN } from './render.js';
import { drawWalker } from './figures.js';

const WALKERS = 22;
const CYCLISTS = 14;
const SPAWN_MIN = 90;
const SPAWN_MAX = 220;
const DESPAWN = 280;
const HOP_TIME = 0.35; // seconds in the air
const LOOK_AHEAD = 0.9; // seconds: how early people see a vehicle coming
const MARGIN = 1.3; // metres to keep clear of a vehicle's side
const RETURN_SPEED = 0.8; // metres per second back to the path after a jump

const FOOT_KINDS = new Set(['footway', 'pedestrian', 'path', 'living_street', 'track', 'bridleway', 'steps']);
const STREET_KINDS = new Set(['residential', 'service', 'living_street', 'unclassified']);
const SHIRTS = ['#e8443a', '#3586e8', '#46b84f', '#f5c22e', '#b05ce8', '#ff8a3d', '#1f8a8a', '#f2f2f2', '#2b2b2f', '#ff6fae'];
const HAIR = ['#3b2414', '#6b4226', '#e8b04a', '#1d1d1d', '#a3522a', '#d9d0c0'];
const SCARED = ['😱', '😮', '❗', '😲'];
const GREETING = ['👋', '😊', '😃', '🙂'];

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Offsets from the middle of the edge (positive: right of the edge's own direction) where a walker can walk */
function walkLanes(edge) {
  const r = edge.road;
  const half = r.width / 2;
  const lanes = [];
  if (FOOT_KINDS.has(r.kind)) {
    if (r.width < 2) lanes.push(0);
    else lanes.push(-r.width / 4, r.width / 4);
  }
  const cycle = (side) => (r.sides & side ? 1.6 : 0);
  if (r.sides & SIDE.WALK_LEFT) lanes.push(-(half + cycle(SIDE.CYCLE_LEFT) + 0.9));
  if (r.sides & SIDE.WALK_RIGHT) lanes.push(half + cycle(SIDE.CYCLE_RIGHT) + 0.9);
  // Quiet streets without pavements: along the edge of the street
  if (!lanes.length && STREET_KINDS.has(r.kind) && r.carOK && !(r.flags & F.SERVICE_MINOR)) lanes.push(-(half - 0.5), half - 0.5);
  return lanes;
}

/** Offset (as in walkLanes) where a cyclist rides along this edge in this direction, or null */
function cycleLane(map, edge, fwd) {
  if (!map.canTravel(edge, fwd, 'bike')) return null;
  const r = edge.road;
  const half = r.width / 2;
  const side = fwd ? 1 : -1; // keep right: right of the travel direction
  if (r.sides & (fwd ? SIDE.CYCLE_RIGHT : SIDE.CYCLE_LEFT)) return side * (half + 0.8);
  if (r.kind === 'cycleway') return r.flags & F.ONEWAY ? 0 : side * r.width / 4;
  if (r.kind === 'motorway' || r.kind === 'motorway_link' || r.kind === 'trunk' || r.kind === 'steps') return null;
  if (FOOT_KINDS.has(r.kind) && r.kind !== 'living_street' && r.kind !== 'path') return null;
  return side * Math.max(0, half - 0.9);
}

export class People {
  constructor(map, world) {
    this.map = map;
    this.world = world; // the MapRenderer: nobody jumps into a building or the water, or off a bridge
    this.list = [];
    this.spawnTimer = 0;
  }

  reset() {
    this.list = [];
  }

  /** Fills the streets around (x, y) at once, e.g. at the start of a ride */
  fill(x, y) {
    for (let i = 0; i < 40; i++) this.trySpawn(x, y, 25, SPAWN_MAX, Math.random() < 0.6 ? 'walker' : 'cyclist');
  }

  count(kind) {
    let n = 0;
    for (const p of this.list) if (p.kind === kind) n++;
    return n;
  }

  trySpawn(px, py, minDist, maxDist, kind) {
    const map = this.map;
    for (let attempt = 0; attempt < 10; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const d = minDist + Math.random() * (maxDist - minDist);
      const hit = map.nearestEdge(px + Math.cos(a) * d, py + Math.sin(a) * d, 30, (e) => e.len > 6 &&
        (kind === 'walker' ? walkLanes(e).length > 0 : cycleLane(map, e, true) !== null || cycleLane(map, e, false) !== null));
      if (!hit || Math.hypot(hit.x - px, hit.y - py) < minDist * 0.8) continue;
      let fwd = Math.random() < 0.5;
      if (kind === 'cyclist' && cycleLane(map, hit.edge, fwd) === null) fwd = !fwd;
      const lane = kind === 'walker' ? pick(walkLanes(hit.edge)) : cycleLane(map, hit.edge, fwd);
      const p = {
        kind, edge: hit.edge, fwd, lane, s: fwd ? hit.along : hit.edge.len - hit.along,
        speed: kind === 'walker' ? rand(1.0, 1.6) : rand(3.8, 5.2),
        shirt: pick(SHIRTS), hair: pick(HAIR), helmet: pick(SHIRTS), frame: pick(SHIRTS),
        x: 0, y: 0, level: 0, angle: 0, lx: 0, ly: 0, ox: 0, oy: 0, // place on the path, and pushed off it by a jump
        hop: null, wait: 0, scared: 0, face: '', phase: Math.random() * 10
      };
      this.place(p);
      if (this.blocked(p, p.x, p.y)) continue;
      this.list.push(p);
      return true;
    }
    return false;
  }

  /** Can this person not get to (x, y) from where they are? */
  blocked(p, x, y) {
    const { world } = this;
    const t = world.terrainOn(world.levelAfter(p.level, p.x, p.y, x, y), x, y);
    return t === TERRAIN.BLOCKED || t === TERRAIN.WATER;
  }

  /** How far this person can go aside in direction (nx, ny), up to far metres */
  room(p, nx, ny, far) {
    let d = 0;
    while (d < far && !this.blocked(p, p.x + nx * Math.min(far, d + 0.25), p.y + ny * Math.min(far, d + 0.25))) d += 0.25;
    return Math.min(d, far);
  }

  /** Position on the path from edge, direction, lane and distance travelled */
  place(p) {
    const q = this.map.travelPoint(p.edge, p.fwd, p.s);
    // lane is measured to the right of the edge's own direction; travelPoint's direction follows travel
    const k = p.fwd ? p.lane : -p.lane;
    p.level = p.edge.road.level;
    p.lx = q.x - q.dy * k;
    p.ly = q.y + q.dx * k;
    p.x = p.lx + p.ox;
    p.y = p.ly + p.oy;
    if (!p.hop) p.angle = Math.atan2(q.dy, q.dx);
  }

  /** At the end of an edge: on to a connected one (or turn around at a dead end); false if stuck */
  next(p) {
    const map = this.map;
    const node = p.fwd ? p.edge.b : p.edge.a;
    const options = [];
    for (const n of map.adj.get(node) || []) {
      if (n.edge === p.edge) continue;
      if (p.kind === 'walker' ? walkLanes(n.edge).length : cycleLane(map, n.edge, n.fwd) !== null) options.push(n);
    }
    const choice = options.length ? pick(options) : { edge: p.edge, fwd: !p.fwd };
    // Keep to the lane closest to where you are now
    let lane;
    if (p.kind === 'walker') {
      let best = Infinity;
      for (const l of walkLanes(choice.edge)) {
        const q = map.travelPoint(choice.edge, choice.fwd, 0);
        const k = choice.fwd ? l : -l;
        const d = Math.hypot(q.x - q.dy * k - p.lx, q.y + q.dx * k - p.ly);
        if (d < best) {
          best = d;
          lane = l;
        }
      }
    } else {
      // (At a dead end, turn around even in a one-way street)
      lane = cycleLane(map, choice.edge, choice.fwd) ?? (choice.fwd ? 1 : -1) * choice.edge.road.width / 4;
    }
    p.edge = choice.edge;
    p.fwd = choice.fwd;
    p.lane = lane;
    return true;
  }

  /** Jump away from a line through (x, y) in direction (ux, uy), to at least clear metres from it */
  jump(p, x, y, ux, uy, clear) {
    const nx = -uy;
    const ny = ux;
    const side = (p.x - x) * nx + (p.y - y) * ny;
    let sign = side >= 0 ? 1 : -1;
    let dist = Math.max(1.2, clear - Math.abs(side));
    const here = this.room(p, nx * sign, ny * sign, dist);
    if (here < dist) {
      // The other way, right across the vehicle's path
      const other = clear + Math.abs(side);
      const there = this.room(p, -nx * sign, -ny * sign, other);
      // No room on either side, as on a narrow bridge: against the railing where there is most
      if (there === other || there - Math.abs(side) > here + Math.abs(side)) {
        sign = -sign;
        dist = there;
      } else {
        dist = here;
      }
    }
    p.hop = { t: 0, fromX: p.ox, fromY: p.oy, toX: p.ox + nx * sign * dist, toY: p.oy + ny * sign * dist };
    p.scared = 1.4;
    p.face = pick(SCARED);
    p.wait = HOP_TIME + 0.6;
  }

  /** Is the mover coming at this person? Returns the room to keep from its path, or 0 */
  danger(p, m) {
    const v = Math.hypot(m.vx, m.vy);
    const rx = p.x - m.x;
    const ry = p.y - m.y;
    if (v < 0.8) return 0;
    const ux = m.vx / v;
    const uy = m.vy / v;
    const along = rx * ux + ry * uy;
    const side = Math.abs(-rx * uy + ry * ux);
    const clear = m.halfWidth + MARGIN;
    if (along < -m.length / 2 || along > v * LOOK_AHEAD + m.length / 2 + 1.5 || side >= clear) return 0;
    return clear + 0.6;
  }

  /** Never under a vehicle: when one overlaps someone anyway (sliding sideways after a crash), they are out at once */
  pushOut(p, m) {
    const v = Math.hypot(m.vx, m.vy);
    const ux = v > 0.1 ? m.vx / v : 1;
    const uy = v > 0.1 ? m.vy / v : 0;
    const rx = p.x - m.x;
    const ry = p.y - m.y;
    const along = rx * ux + ry * uy;
    const side = -rx * uy + ry * ux;
    if (Math.abs(along) > m.length / 2 + 0.4 || Math.abs(side) > m.halfWidth + 0.4) return;
    const sign = side >= 0 ? 1 : -1;
    // (On a bridge no further than the railing)
    const far = m.halfWidth + 0.6 - Math.abs(side);
    const shift = p.level > 0 ? this.room(p, -uy * sign, ux * sign, far) : far;
    p.ox += -uy * sign * shift;
    p.oy += ux * sign * shift;
    p.x = p.lx + p.ox;
    p.y = p.ly + p.oy;
    if (!p.scared) {
      p.scared = 1.4;
      p.face = pick(SCARED);
    }
    p.wait = Math.max(p.wait, 0.6);
  }

  /** The bell or horn: people in front of the vehicle step aside */
  ring(v) {
    const c = Math.cos(v.angle);
    const s = Math.sin(v.angle);
    for (const p of this.list) {
      if (p.hop) continue;
      const rx = p.x - v.x;
      const ry = p.y - v.y;
      const along = rx * c + ry * s;
      if (along < 0 || along > 18 || Math.abs(-rx * s + ry * c) > 3.5 || !this.world.meets(v, p)) continue;
      this.jump(p, v.x, v.y, c, s, v.spec.width / 2 + MARGIN + 0.8);
    }
  }

  /** You wave on foot: everyone close by stops for a moment and says hello; returns how many */
  greet(v) {
    let n = 0;
    for (const p of this.list) {
      if (p.hop || Math.hypot(p.x - v.x, p.y - v.y) > 9 || !this.world.meets(v, p)) continue;
      p.wait = 1.5;
      p.scared = 1.6;
      p.face = pick(GREETING);
      n++;
    }
    return n;
  }

  update(dt, centre, movers) {
    // Keep enough people around
    this.list = this.list.filter((p) => Math.abs(p.x - centre.x) < DESPAWN && Math.abs(p.y - centre.y) < DESPAWN);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.2;
      if (this.count('walker') < WALKERS) this.trySpawn(centre.x, centre.y, SPAWN_MIN, SPAWN_MAX, 'walker');
      else if (this.count('cyclist') < CYCLISTS) this.trySpawn(centre.x, centre.y, SPAWN_MIN, SPAWN_MAX, 'cyclist');
    }

    for (const p of this.list) {
      p.phase += dt;
      if (p.scared > 0) p.scared = Math.max(0, p.scared - dt);

      // Look out for vehicles
      let near = false;
      for (const m of movers) {
        if (Math.abs(m.x - p.x) > 30 || Math.abs(m.y - p.y) > 30) continue;
        near = near || Math.hypot(m.x - p.x, m.y - p.y) < m.length / 2 + 6;
        if (p.hop) continue;
        const clear = this.danger(p, m);
        if (clear && this.world.meets(m, p)) {
          const v = Math.hypot(m.vx, m.vy);
          this.jump(p, m.x, m.y, m.vx / v, m.vy / v, clear);
        }
      }

      if (p.hop) {
        // In the air: from where they stood to the landing spot
        const h = p.hop;
        h.t += dt / HOP_TIME;
        const k = Math.min(1, h.t);
        const e = k * (2 - k);
        p.ox = h.fromX + (h.toX - h.fromX) * e;
        p.oy = h.fromY + (h.toY - h.fromY) * e;
        if (h.t >= 1) p.hop = null;
      } else if (p.wait > 0) {
        p.wait -= dt;
      } else {
        // Walk or ride on, and drift back to the path once no vehicle is close
        p.s += p.speed * dt;
        while (p.s >= p.edge.len) {
          p.s -= p.edge.len;
          if (!this.next(p)) {
            p.s = p.edge.len;
            p.dead = true;
            break;
          }
        }
        const d = Math.hypot(p.ox, p.oy);
        if (d > 0 && !near) {
          const step = Math.min(d, RETURN_SPEED * dt);
          p.ox -= (p.ox / d) * step;
          p.oy -= (p.oy / d) * step;
        }
      }
      this.place(p);
      for (const m of movers) {
        if (Math.abs(m.x - p.x) < 9 && Math.abs(m.y - p.y) < 9 && this.world.meets(m, p)) this.pushOut(p, m);
      }
    }
    if (this.list.some((p) => p.dead)) this.list = this.list.filter((p) => !p.dead);
  }

  /** angle: how far the map is turned, to keep the surprised faces upright; shown: as in traffic.js */
  draw(ctx, view, time, angle, shown = () => true) {
    for (const p of this.list) {
      if (p.x < view.minX - 3 || p.x > view.maxX + 3 || p.y < view.minY - 3 || p.y > view.maxY + 3 || !shown(p)) continue;
      const air = p.hop ? Math.sin(Math.min(1, p.hop.t) * Math.PI) : 0;
      ctx.save();
      ctx.translate(p.x, p.y);
      if (air) {
        // Shadow stays on the ground while they are in the air
        ctx.beginPath();
        ctx.ellipse(0.4 * air, 0.4 * air, 0.5, 0.35, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fill();
        ctx.scale(1 + 0.45 * air, 1 + 0.45 * air);
      }
      if (p.kind === 'cyclist') {
        const moving = p.wait > 0 || p.hop ? 0 : p.speed;
        drawVehicle(ctx, 'bike', 0, 0, p.angle, { time: p.phase, speed: moving, shirt: p.shirt, helmet: p.helmet, frame: p.frame });
      } else {
        ctx.rotate(p.angle);
        ctx.scale(1.9, 1.9); // larger than life, so they are easy to spot
        drawWalker(ctx, p, p.wait > 0 || p.hop ? null : p.phase * p.speed * 5);
      }
      ctx.restore();
      if (p.scared > 0 && p.face) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(-angle);
        ctx.globalAlpha = Math.min(1, p.scared * 2);
        ctx.font = '2.4px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.face, 0, -2.4 - air * 0.8);
        ctx.restore();
      }
    }
  }
}
