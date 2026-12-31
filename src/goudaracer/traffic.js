/**
 * Computer-driven cars. They follow the road graph on the right-hand side of the road, keep to one-way
 * streets, stop for red lights, queue behind each other and stop for the player. They never drive into each
 * other: a step that would end inside another car is not taken. A crash knocks a car out of its lane (see
 * crash.js); it skids to a stop, then drives back into its lane.
 */

import { F } from './map.js';
import { drawVehicle, wrapAngle } from './vehicle.js';
import { TERRAIN } from './render.js';
import { collide, circleRow, overlap } from './crash.js';

const COLORS = ['#c8352c', '#2d6cc0', '#e8e8e8', '#2b2b2f', '#3f8f4a', '#8a8f96', '#d9822b', '#6b3fa0', '#1f8a8a', '#b8b0a0'];
const TARGET_COUNT = 34;
const SPAWN_MIN = 110;
const SPAWN_MAX = 260;
const DESPAWN = 330;
const LOOKAHEAD = 45;
const SIZES = {
  ai: { length: 4.3, width: 1.85, mass: 1200 },
  van: { length: 5.2, width: 2.0, mass: 2000 },
  bus: { length: 11, width: 2.5, mass: 12000 },
  lamborghini: { length: 4.6, width: 1.9, mass: 1000 } // stolen, with the thief in it (theft.js)
};
for (const size of Object.values(SIZES)) size.centres = circleRow(size.length, size.width / 2);
/** Braking of a skidding car (m/s per second), how fast a spin dies out, and driving back into the lane */
const SKID = 7;
const SPIN_DAMP = 1.5;
const RETURN_SPEED = 1.6;
const RETURN_TURN = 1.2;
/** How fast cars that still touch after a crash move apart (m/s) */
const EASE = 1;
/** Room kept in front and behind when cars creep up to each other, and how much their sides may graze (m) */
const NOSE_ROOM = 0.35;
const GRAZE = 0.05;
/** Over this many metres a car moves over to the right at the end of a one-way street */
const KEEP_RIGHT = 14;
/** Cars in each other's way at a junction: one backs up (m, m/s) and lets the other go first (s) */
const BACK_UP = 3.5;
const BACK_SPEED = 1.8;
const YIELD = 2.5;
/** Still stuck after this long (s): the car fades away (s), or is gone at once when out of sight (m from the player) */
const JAM_TIME = 14;
const FADE = 1;
const OUT_OF_SIGHT = 85;

export class Traffic {
  constructor(map, lights, world) {
    this.map = map;
    this.lights = lights;
    this.world = world; // the MapRenderer: a knocked car does not slide into buildings or water, nor off a bridge
    this.cars = [];
    this.spawnTimer = 0;
  }

  reset() {
    this.cars = [];
  }

  laneOffset(edge) {
    const w = edge.road.width;
    if (edge.road.flags & F.ONEWAY) return w > 6 ? w / 4 : 0;
    return Math.max(1, Math.min(w / 4, 1.8)); // at least enough for two cars to pass each other
  }

  /**
   * How far right of the middle of the road a car drives now. Where a one-way street meets a two-way road it
   * keeps right in good time, so it does not meet the oncoming cars head-on
   */
  offsetFor(car) {
    const { edge } = car.route[0];
    const off = this.laneOffset(edge);
    if (!(edge.road.flags & F.ONEWAY)) return off;
    const twoWay = (step) => step && !(step.edge.road.flags & F.ONEWAY);
    const near = (d) => Math.max(0, Math.min(1, 1 - d / KEEP_RIGHT));
    let result = off;
    if (twoWay(car.from)) result += (this.laneOffset(car.from.edge) - off) * near(car.s);
    if (twoWay(car.route[1])) result += (this.laneOffset(car.route[1].edge) - result) * near(edge.len - car.s);
    return result;
  }

  speedFor(edge, car) {
    return Math.min(22, (edge.road.limit / 3.6) * car.temper);
  }

  /** Picks the next edge at the end of the current one; prefers going straight and bigger roads */
  chooseNext(edge, fwd) {
    const node = fwd ? edge.b : edge.a;
    const end = this.map.travelPoint(edge, fwd, edge.len);
    const options = [];
    let total = 0;
    for (const next of this.map.adj.get(node) || []) {
      if (next.edge === edge || !this.map.canTravel(next.edge, next.fwd, 'car') || !next.edge.road.trafficWeight) continue;
      const start = this.map.travelPoint(next.edge, next.fwd, 0.5);
      const straight = end.dx * start.dx + end.dy * start.dy;
      const weight = next.edge.road.trafficWeight * (straight + 1.3);
      options.push([weight, next]);
      total += weight;
    }
    if (!options.length) {
      // Dead end: turn around if allowed
      return this.map.canTravel(edge, !fwd, 'car') ? { edge, fwd: !fwd } : null;
    }
    let r = Math.random() * total;
    for (const [w, next] of options) {
      r -= w;
      if (r <= 0) return next;
    }
    return options[options.length - 1][1];
  }

  /** Puts a car somewhere on the road, at this distance from (px, py); type: which kind, or any. Returns it, or false */
  trySpawn(px, py, minDist, maxDist, kind = null) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const d = minDist + Math.random() * (maxDist - minDist);
      const x = px + Math.cos(a) * d;
      const y = py + Math.sin(a) * d;
      const hit = this.map.nearestEdge(x, y, 30, (e) => e.road.trafficWeight > 0 && e.len > 8);
      if (!hit || Math.random() > hit.edge.road.trafficWeight) continue;
      const fwd = (hit.edge.road.flags & F.ONEWAY) ? true : Math.random() < 0.5;
      const s = fwd ? hit.along : hit.edge.len - hit.along;
      const tooClose = this.cars.some((c) => Math.hypot(c.x - hit.x, c.y - hit.y) < 12);
      if (tooClose || Math.hypot(hit.x - px, hit.y - py) < minDist * 0.8) continue;
      const roll = Math.random();
      const type = kind || (roll < 0.1 ? 'van' : roll < 0.13 && ['primary', 'secondary'].includes(hit.edge.road.kind) ? 'bus' : 'ai');
      return this.addCar(type, hit, fwd, s);
    }
    return false;
  }

  addCar(type, hit, fwd, s) {
    const car = {
      type, color: type === 'lamborghini' ? undefined : COLORS[Math.floor(Math.random() * COLORS.length)],
      length: SIZES[type].length, width: SIZES[type].width,
      route: [{ edge: hit.edge, fwd }], s, speed: 0, temper: 0.8 + Math.random() * 0.25,
      x: hit.x, y: hit.y, angle: 0, waiting: 0, ignoreCars: 0, pause: 0,
      jammed: 0, patience: 1 + Math.random() * 3, driven: 0, back: 0, yielding: 0, from: null, fade: 0,
      // Place in the lane (b...) and how far a crash knocked it out of there (k...), with speed and spin
      bx: hit.x, by: hit.y, ba: 0, kx: 0, ky: 0, ka: 0, kvx: 0, kvy: 0, kva: 0, knocked: false
    };
    this.placeCar(car, true);
    this.cars.push(car);
    return car;
  }

  /** A car that stood at (x, y) drives off from there, over the nearest road. Returns it, or null without a road */
  driveOff(type, x, y, angle, level = 0) {
    const hit = this.map.nearestEdge(x, y, 60, (e) => e.road.trafficWeight > 0 && e.len > 8 && e.road.level === level && this.map.canTravel(e, true, 'car'));
    if (!hit) return null;
    const ahead = hit.dx * Math.cos(angle) + hit.dy * Math.sin(angle) >= 0;
    const fwd = !!(hit.edge.road.flags & F.ONEWAY) || ahead;
    this.cars = this.cars.filter((c) => Math.hypot(c.x - hit.x, c.y - hit.y) > 9);
    return this.addCar(type, hit, fwd, fwd ? hit.along : hit.edge.len - hit.along);
  }

  placeCar(car, snap) {
    const { edge, fwd } = car.route[0];
    car.level = edge.road.level;
    const p = this.map.travelPoint(edge, fwd, car.s);
    const off = this.offsetFor(car);
    const tx = p.x - p.dy * off;
    const ty = p.y + p.dx * off;
    if (snap) {
      car.bx = tx;
      car.by = ty;
      car.ba = Math.atan2(p.dy, p.dx);
    } else {
      const k = Math.min(1, car.dt * 8);
      const mx = tx - car.bx;
      const my = ty - car.by;
      car.bx += mx * k;
      car.by += my * k;
      if (mx * mx + my * my > 1e-4 || car.speed > 0.2) {
        const want = Math.atan2(p.dy, p.dx);
        car.ba += wrapAngle(want - car.ba) * Math.min(1, car.dt * 6);
      }
    }
    car.x = car.bx + car.kx;
    car.y = car.by + car.ky;
    car.angle = car.ba + car.ka;
  }

  /** Number of points of the car's outline (and its centre) on buildings or water */
  blockedPoints(car, x, y, a) {
    const { world } = this;
    if (!world) return 0;
    const c = Math.cos(a);
    const s = Math.sin(a);
    let n = 0;
    for (const [u, v] of [[0, 0], [0.45, 0.45], [0.45, -0.45], [-0.45, 0.45], [-0.45, -0.45]]) {
      const lu = u * car.length;
      const lv = v * car.width;
      const px = x + c * lu - s * lv;
      const py = y + s * lu + c * lv;
      const t = world.terrainOn(world.levelAfter(car.level, car.x, car.y, px, py), px, py);
      if (t === TERRAIN.BLOCKED || t === TERRAIN.WATER) n++;
    }
    return n;
  }

  /** Moves a car out of its lane by (dx, dy), unless that pushes it (further) into a building or the water */
  shove(car, dx, dy) {
    if (this.blockedPoints(car, car.x + dx, car.y + dy, car.angle) > this.blockedPoints(car, car.x, car.y, car.angle)) return false;
    car.kx += dx;
    car.ky += dy;
    car.x += dx;
    car.y += dy;
    car.knocked = true;
    return true;
  }

  /** Knocked in a crash: pushed on along the lane, or skidding out of it, and maybe spinning */
  knock(car, dvx, dvy, spin) {
    const c = Math.cos(car.ba);
    const s = Math.sin(car.ba);
    // The car can be pushed on along its lane, but not backwards along it: that part becomes a skid
    const along = Math.max(-car.speed, dvx * c + dvy * s);
    car.speed += along;
    car.kvx += dvx - along * c;
    car.kvy += dvy - along * s;
    car.kva += spin;
    car.pause = Math.max(car.pause, 2);
    car.knocked = true;
  }

  /** Skid and spin after a crash; once stopped, drive back into the lane */
  settle(car, dt) {
    const v = Math.hypot(car.kvx, car.kvy);
    if (v > 0.05) {
      if (!this.shove(car, car.kvx * dt, car.kvy * dt)) {
        // Ran into a wall
        car.kvx = 0;
        car.kvy = 0;
      }
      const k = Math.max(0, v - SKID * dt) / v;
      car.kvx *= k;
      car.kvy *= k;
    } else {
      car.kvx = 0;
      car.kvy = 0;
    }
    if (Math.abs(car.kva) > 0.05) {
      car.ka += car.kva * dt;
      car.kva *= Math.exp(-SPIN_DAMP * dt);
    } else {
      car.kva = 0;
    }
    if (car.kvx || car.kvy || car.kva) return;

    const d = Math.hypot(car.kx, car.ky);
    const step = Math.min(d, RETURN_SPEED * dt);
    if (d > 0) {
      car.kx -= (car.kx / d) * step;
      car.ky -= (car.ky / d) * step;
    }
    car.ka = wrapAngle(car.ka);
    car.ka -= Math.sign(car.ka) * Math.min(Math.abs(car.ka), RETURN_TURN * dt);
    if (d - step < 0.01 && Math.abs(car.ka) < 0.01) {
      car.kx = car.ky = car.ka = 0;
      car.knocked = false;
    } else {
      car.pause = Math.max(car.pause, 0.3); // wait until back in the lane
    }
  }

  /** Driven over by the monster truck: flat for a moment (it pops back up), and it waits a little */
  squash(car) {
    if (car.squash > 0.5) return false;
    car.squash = 1;
    car.pause = Math.max(car.pause, 1.6);
    car.speed = 0;
    return true;
  }

  /** A computer car as a body for crash.collide */
  body(car) {
    const size = SIZES[car.type];
    return {
      x: car.x, y: car.y, angle: car.angle, length: car.length, width: car.width,
      radius: car.width / 2, centres: size.centres, mass: size.mass,
      vx: Math.cos(car.ba) * car.speed + car.kvx,
      vy: Math.sin(car.ba) * car.speed + car.kvy,
      move: (dx, dy) => this.shove(car, dx, dy),
      push: (dvx, dvy, spin) => this.knock(car, dvx, dvy, spin)
    };
  }

  /** Distance to the first red (or still stoppable yellow) light ahead, or Infinity */
  redLightAhead(car) {
    let base = -car.s;
    for (const step of car.route) {
      for (const stop of step.edge.stops) {
        if (stop.fwd !== step.fwd) continue;
        const d = base + stop.along;
        if (d < -0.5 || d > LOOKAHEAD) continue;
        const state = this.lights.state(stop);
        if (state === 'red' || (state === 'yellow' && d > car.speed * 0.9)) return d;
      }
      base += step.edge.len;
      if (base > LOOKAHEAD) break;
    }
    return Infinity;
  }

  /** Gap to the nearest obstacle in front of the car (other cars, police, the player) */
  gapAhead(car, obstacles) {
    const c = Math.cos(car.angle);
    const s = Math.sin(car.angle);
    let gap = Infinity;
    for (const o of obstacles) {
      if (o.ref === car) continue;
      // Tired of waiting at a junction: squeeze past the cars that cross, but keep queueing behind the others
      if (o.ref && car.ignoreCars > 0 && Math.cos(o.angle - car.angle) < 0.7) continue;
      const rx = o.x - car.x;
      const ry = o.y - car.y;
      const along = rx * c + ry * s;
      if (along <= 0 || along > 35) continue;
      const side = Math.abs(-rx * s + ry * c);
      let half = (o.length || 4.3) / 2;
      let wide = o.halfWidth || 1;
      if (o.angle !== undefined) {
        // Standing across the road it is as wide as it is long
        const u = Math.abs(Math.cos(o.angle - car.angle));
        const v = Math.abs(Math.sin(o.angle - car.angle));
        [half, wide] = [half * u + wide * v, half * v + wide * u];
      }
      if (side > wide + car.width / 2 + 0.1) continue;
      const d = along - car.length / 2 - half;
      if (d < gap && this.world.meets(car, o)) gap = d;
    }
    return gap;
  }

  /** Where a car is, to put it back there when it cannot take its next step */
  snapshot(car) {
    const { s, x, y, level, angle, bx, by, ba, kx, ky, ka, knocked, from } = car;
    return { s, x, y, level, angle, bx, by, ba, kx, ky, ka, knocked, from, route: car.route.slice() };
  }

  /** What the step from `before` to where the car is now took it into (or deeper into), or null */
  ranInto(car, before, obstacles) {
    // Both with some room in front, and the car itself: else two cars could eat up each other's room bit by bit
    const deeper = (other, room) => {
      const size = { length: car.length + room, width: car.width - GRAZE };
      const depth = overlap({ x: car.x, y: car.y, angle: car.angle, ...size }, other);
      return depth > 0 && depth > overlap({ x: before.x, y: before.y, angle: before.angle, ...size }, other) + 1e-6;
    };
    for (const o of obstacles) {
      if (o.ref === car || o.angle === undefined) continue;
      const reach = (car.length + o.length) / 2 + 2;
      if (Math.abs(o.x - car.x) > reach || Math.abs(o.y - car.y) > reach || !this.world.meets(car, o)) continue;
      const other = { x: o.x, y: o.y, angle: o.angle, length: o.length, width: o.halfWidth * 2 - GRAZE };
      if (deeper(other, NOSE_ROOM) || deeper(other, 0)) return o;
    }
    return null;
  }

  /** Stuck against another car: after a moment back up a little and let the other one go first */
  solveJam(car, dt, blocker) {
    if (blocker?.ref || car.back > 0 || car.yielding > 0) car.jammed += dt;
    if (blocker) {
      car.driven = 0;
      if (car.back > 0) {
        // Something behind it too
        car.back = 0;
        car.yielding = 0;
      }
    }
    if (car.driven > 8) car.jammed = 0;
    if (car.jammed === 0) {
      car.patience = 1 + Math.random() * 3;
    } else if (car.jammed > car.patience && blocker?.ref) {
      car.back = BACK_UP;
      car.patience = car.jammed + 2 + Math.random() * 4;
    }
    if (car.jammed > JAM_TIME) car.fade += dt;
  }

  /** Backs up along the way it came */
  reverse(car, dt) {
    const step = Math.min(car.back, BACK_SPEED * dt);
    car.back -= step;
    car.s -= step;
    if (car.s < 0 && car.from) {
      car.route.unshift(car.from);
      car.s += car.from.edge.len;
      car.from = null;
    } else if (car.s < 0) {
      car.s = 0;
      car.back = 0;
    }
    if (car.back <= 0) car.yielding = YIELD;
  }

  update(dt, player, extraObstacles) {
    // Keep enough cars around the player
    this.cars = this.cars.filter((c) => {
      const d = Math.hypot(c.x - player.x, c.y - player.y);
      return d < DESPAWN && c.route.length && c.fade < FADE && !(c.jammed > JAM_TIME && d > OUT_OF_SIGHT);
    });
    this.spawnTimer -= dt;
    if (this.cars.length < TARGET_COUNT && this.spawnTimer <= 0) {
      this.spawnTimer = 0.15;
      this.trySpawn(player.x, player.y, SPAWN_MIN, SPAWN_MAX);
    }

    const obstacles = [
      ...this.cars.map((c) => ({ x: c.x, y: c.y, level: c.level, angle: c.angle, length: c.length, halfWidth: c.width / 2, ref: c })),
      ...extraObstacles
    ];
    obstacles.forEach((o) => {
      if (o.ref) o.ref.obstacle = o;
    });

    for (const car of this.cars) {
      car.dt = dt;
      const before = this.snapshot(car);
      if (car.route.length < 2) {
        const last = car.route[car.route.length - 1];
        const next = this.chooseNext(last.edge, last.fwd);
        if (next) car.route.push(next);
      }
      const cur = car.route[0];
      let vmax = this.speedFor(cur.edge, car);

      // Slow down for the turn at the end of the edge
      const remain = cur.edge.len - car.s;
      if (car.route[1]) {
        const a = this.map.travelPoint(cur.edge, cur.fwd, cur.edge.len);
        const b = this.map.travelPoint(car.route[1].edge, car.route[1].fwd, 0.5);
        const straight = a.dx * b.dx + a.dy * b.dy;
        const vTurn = 4 + 7 * Math.max(0, straight);
        vmax = Math.min(vmax, Math.sqrt(vTurn * vTurn + 2 * 2.5 * Math.max(0, remain)));
      } else {
        vmax = Math.min(vmax, Math.sqrt(2 * 3 * Math.max(0, remain - 1)));
      }

      const red = this.redLightAhead(car);
      if (red < Infinity) vmax = Math.min(vmax, Math.sqrt(2 * 3.5 * Math.max(0, red - 1.5)));

      const gap = this.gapAhead(car, obstacles);
      if (gap < Infinity) vmax = Math.min(vmax, Math.sqrt(2 * 4 * Math.max(0, gap - 2.5)));

      if (car.pause > 0) {
        car.pause -= dt;
        vmax = 0;
      }
      if (car.yielding > 0) {
        car.yielding -= dt;
        vmax = 0;
      }
      if (car.back > 0) vmax = 0;

      // Don't wait forever behind each other at junctions
      car.ignoreCars = Math.max(0, car.ignoreCars - dt);
      if (car.speed < 0.3 && red === Infinity && car.pause <= 0 && car.yielding <= 0) {
        car.waiting += dt;
        if (car.waiting > 5) {
          car.waiting = 0;
          car.ignoreCars = 2.5;
        }
      } else {
        car.waiting = 0;
      }

      if (car.speed < vmax) car.speed = Math.min(vmax, car.speed + 2.6 * dt);
      else car.speed = Math.max(vmax, car.speed - 8 * dt);

      car.s += car.speed * dt;
      car.driven += car.speed * dt;
      if (car.back > 0) this.reverse(car, dt);
      while (car.route.length && car.s >= car.route[0].edge.len) {
        car.s -= car.route[0].edge.len;
        car.from = car.route.shift();
        if (!car.route.length) break;
        if (car.route.length < 2) {
          const last = car.route[0];
          const next = this.chooseNext(last.edge, last.fwd);
          if (next) car.route.push(next);
        }
      }
      if (car.knocked) this.settle(car, dt);
      if (car.squash) car.squash = Math.max(0, car.squash - dt / 1.6);
      if (car.route.length) {
        this.placeCar(car, false);
        // Never into another car. (While it skids after a crash it does bump into them, see below)
        const skidding = car.kvx || car.kvy || car.kva;
        const blocker = skidding ? null : this.ranInto(car, before, obstacles);
        if (blocker) {
          Object.assign(car, before);
          car.speed = 0;
        }
        this.solveJam(car, dt, blocker);
      }
      if (car.obstacle) {
        car.obstacle.x = car.x;
        car.obstacle.y = car.y;
        car.obstacle.level = car.level;
        car.obstacle.angle = car.angle;
      }
    }

    // A car that skids after a crash, or is pushed aside, can run into other cars (a pile-up)
    for (const car of this.cars) {
      if (!car.knocked) continue;
      for (const other of this.cars) {
        if (other === car || Math.abs(other.x - car.x) > 12 || Math.abs(other.y - car.y) > 12 || !this.world.meets(car, other)) continue;
        collide(this.body(car), this.body(other));
        // The round shapes in crash.js miss the corners: ease those apart too
        if (overlap(car, other) <= GRAZE) continue;
        const d = Math.hypot(car.x - other.x, car.y - other.y) || 1;
        const nx = ((car.x - other.x) / d) * EASE * dt;
        const ny = ((car.y - other.y) / d) * EASE * dt;
        this.shove(car, nx, ny);
        this.shove(other, -nx, -ny);
      }
    }
  }

  /** shown(car): draw it now, or in another round (below.js)? */
  draw(ctx, view, time, shown = () => true) {
    for (const car of this.cars) {
      if (car.x < view.minX - 12 || car.x > view.maxX + 12 || car.y < view.minY - 12 || car.y > view.maxY + 12 || !shown(car)) continue;
      ctx.globalAlpha = Math.max(0, 1 - car.fade / FADE);
      drawVehicle(ctx, car.type === 'ai' ? 'ai' : car.type, car.x, car.y, car.angle, { time, color: car.color, speed: car.speed, squash: car.squash });
      ctx.globalAlpha = 1;
    }
  }
}
