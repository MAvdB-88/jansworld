/**
 * Computer-driven cars. They follow the road graph on the right-hand side of the road, keep to one-way
 * streets, stop for red lights, queue behind each other and stop for the player.
 */

import { F } from './map.js';
import { drawVehicle } from './vehicle.js';

const COLORS = ['#c8352c', '#2d6cc0', '#e8e8e8', '#2b2b2f', '#3f8f4a', '#8a8f96', '#d9822b', '#6b3fa0', '#1f8a8a', '#b8b0a0'];
const TARGET_COUNT = 34;
const SPAWN_MIN = 110;
const SPAWN_MAX = 260;
const DESPAWN = 330;
const LOOKAHEAD = 45;

export class Traffic {
  constructor(map, lights) {
    this.map = map;
    this.lights = lights;
    this.cars = [];
    this.spawnTimer = 0;
  }

  reset() {
    this.cars = [];
  }

  laneOffset(edge) {
    const w = edge.road.width;
    if (edge.road.flags & F.ONEWAY) return w > 6 ? w / 4 : 0;
    return Math.min(w / 4, 1.8);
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

  trySpawn(px, py, minDist, maxDist) {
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
      const type = roll < 0.1 ? 'van' : roll < 0.13 && ['primary', 'secondary'].includes(hit.edge.road.kind) ? 'bus' : 'ai';
      const car = {
        type, color: COLORS[Math.floor(Math.random() * COLORS.length)],
        length: type === 'bus' ? 11 : type === 'van' ? 5.2 : 4.3,
        route: [{ edge: hit.edge, fwd }], s, speed: 0, temper: 0.8 + Math.random() * 0.25,
        x: hit.x, y: hit.y, angle: 0, waiting: 0, ignoreCars: 0, pause: 0
      };
      this.placeCar(car, true);
      this.cars.push(car);
      return true;
    }
    return false;
  }

  placeCar(car, snap) {
    const { edge, fwd } = car.route[0];
    const p = this.map.travelPoint(edge, fwd, car.s);
    const off = this.laneOffset(edge);
    const tx = p.x - p.dy * off;
    const ty = p.y + p.dx * off;
    if (snap) {
      car.x = tx;
      car.y = ty;
      car.angle = Math.atan2(p.dy, p.dx);
      return;
    }
    const k = Math.min(1, car.dt * 8);
    const mx = tx - car.x;
    const my = ty - car.y;
    car.x += mx * k;
    car.y += my * k;
    if (mx * mx + my * my > 1e-4 || car.speed > 0.2) {
      const want = Math.atan2(p.dy, p.dx);
      const diff = Math.atan2(Math.sin(want - car.angle), Math.cos(want - car.angle));
      car.angle += diff * Math.min(1, car.dt * 6);
    }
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
      if (o === car) continue;
      if (o.ai && car.ignoreCars > 0) continue;
      const rx = o.x - car.x;
      const ry = o.y - car.y;
      const along = rx * c + ry * s;
      if (along <= 0 || along > 35) continue;
      const side = Math.abs(-rx * s + ry * c);
      if (side > (o.halfWidth || 1) + 1.0) continue;
      const d = along - (car.length + (o.length || 4.3)) / 2;
      if (d < gap) gap = d;
    }
    return gap;
  }

  update(dt, player, extraObstacles) {
    // Keep enough cars around the player
    this.cars = this.cars.filter((c) => Math.hypot(c.x - player.x, c.y - player.y) < DESPAWN && c.route.length);
    this.spawnTimer -= dt;
    if (this.cars.length < TARGET_COUNT && this.spawnTimer <= 0) {
      this.spawnTimer = 0.15;
      this.trySpawn(player.x, player.y, SPAWN_MIN, SPAWN_MAX);
    }

    const obstacles = [
      ...this.cars.map((c) => ({ x: c.x, y: c.y, length: c.length, halfWidth: 1, ai: true, ref: c })),
      ...extraObstacles
    ];
    obstacles.forEach((o) => {
      if (o.ref) o.ref.obstacle = o;
    });

    for (const car of this.cars) {
      car.dt = dt;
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

      // Don't wait forever behind each other at junctions
      car.ignoreCars = Math.max(0, car.ignoreCars - dt);
      if (car.speed < 0.3 && red === Infinity && car.pause <= 0) {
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
      while (car.route.length && car.s >= car.route[0].edge.len) {
        car.s -= car.route[0].edge.len;
        car.route.shift();
        if (!car.route.length) break;
        if (car.route.length < 2) {
          const last = car.route[0];
          const next = this.chooseNext(last.edge, last.fwd);
          if (next) car.route.push(next);
        }
      }
      if (car.route.length) this.placeCar(car, false);
      if (car.obstacle) {
        car.obstacle.x = car.x;
        car.obstacle.y = car.y;
      }
    }
  }

  draw(ctx, view, time) {
    for (const car of this.cars) {
      if (car.x < view.minX - 12 || car.x > view.maxX + 12 || car.y < view.minY - 12 || car.y > view.maxY + 12) continue;
      drawVehicle(ctx, car.type === 'ai' ? 'ai' : car.type, car.x, car.y, car.angle, { time, color: car.color, speed: car.speed });
    }
  }
}
