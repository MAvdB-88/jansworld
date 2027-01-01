/**
 * The share car: when you are on foot without a vehicle (the Lamborghini was stolen, say), a red Greenwheels car
 * stands along the street a short walk away, to rent for a few dragons. It is only there while you need it, and it
 * comes along: walk away from it and another one stands near you. When that is, is decided by stranded() in main.js.
 */

import { F } from './map.js';
import { TERRAIN } from './render.js';
import { Vehicle } from './vehicle.js';

export const RENT = 5; // dragons
const TYPE = 'greenwheels';
const STEP = 1.5; // metres between the points where we look
const NEAR = 10; // metres from you: not right on top of you
const MAX_WALK = 75; // metres on foot to a street; without one so close, the car stands on a field or beside a path
const FAR = 60; // metres: further away than this, there is one closer by
const LOOK_AGAIN = 10; // metres you walk before we look again, when there was no spot
const NO_PARKING = ['motorway', 'motorway_link', 'trunk', 'trunk_link'];

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class CarShare {
  constructor(map, world, traffic) {
    this.map = map;
    this.world = world;
    this.traffic = traffic;
    this.reset();
  }

  reset() {
    this.car = null; // the one you can rent now
    this.shown = 0; // 0 to 1: it fades in
    this.leash = FAR; // metres you can walk away from it
    this.nothingAt = null; // where you were when there was no spot
    this.told = false;
  }

  /** stranded: are you on foot, with nothing to drive? */
  update(dt, player, stranded) {
    if (!stranded) {
      if (this.car || this.nothingAt || this.told) this.reset();
      return;
    }
    if (this.car && distance(this.car, player) > this.leash) this.car = null;
    if (this.car) {
      this.shown = Math.min(1, this.shown + dt * 2);
      return;
    }
    if (this.nothingAt && distance(this.nothingAt, player) < LOOK_AGAIN) return;
    this.car = this.findSpot(player);
    this.shown = 0;
    if (this.car) this.leash = Math.max(FAR, distance(this.car, player) + 20);
    this.nothingAt = this.car ? null : { x: player.x, y: player.y };
  }

  /** The nearest place to park on foot: found by walking in all directions, so never across a canal or off a bridge */
  findSpot({ x, y, level: start = 0 }) {
    const { world } = this;
    const open = (level, px, py) => {
      const t = world.terrainOn(level, px, py);
      return t !== TERRAIN.BLOCKED && t !== TERRAIN.WATER;
    };
    const seen = new Set([`0,0,${start}`]);
    let ring = [[0, 0, start]];
    let field = null; // for when there is no street
    for (let walked = 0; walked <= MAX_WALK && ring.length; walked += STEP) {
      const next = [];
      for (const [i, j, level] of ring) {
        const cx = x + i * STEP;
        const cy = y + j * STEP;
        // One in three points is close enough together to look for a street
        if (!level && (i + j * 2) % 3 === 0 && Math.hypot(cx - x, cy - y) >= NEAR) {
          const car = this.parkAt(cx, cy);
          if (car && distance(car, { x, y }) >= NEAR) return car;
          field ||= this.standAt(cx, cy);
        }
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [tx, ty] = [cx + di * STEP, cy + dj * STEP];
          const to = world.levelAfter(level, cx, cy, tx, ty);
          const key = `${i + di},${j + dj},${to}`;
          if (seen.has(key)) continue;
          if (!open(level, (cx + tx) / 2, (cy + ty) / 2) || !open(to, tx, ty)) continue;
          seen.add(key);
          next.push([i + di, j + dj, to]);
        }
      }
      ring = next;
    }
    return field;
  }

  /** A car on open ground at this point, whichever way it fits, or null */
  standAt(x, y) {
    const car = new Vehicle(TYPE, x, y, 0);
    for (let k = 0; k < 4; k++) {
      const angle = (k * Math.PI) / 4;
      if (car.blocked(this.world, x, y, angle) || this.world.isUnder(0, x, y)) continue;
      if (this.map.edgesAt(x, y).some((e) => e.road.carOK)) return null;
      return Object.assign(car, { angle, empty: true });
    }
    return null;
  }

  /** A car along the street at this point, or null: beside the road if there is room, else at its edge */
  parkAt(x, y) {
    const { map, world } = this;
    const hit = map.nearestEdge(x, y, 7, ({ road }) => road.carOK && !road.level && !(road.flags & F.PASSAGE) && !NO_PARKING.includes(road.kind));
    if (!hit) return null;
    const { road } = hit.edge;
    const { dx, dy } = hit;
    // Right (1) or left (-1) of the street, where this point is; facing the way the traffic goes there
    const side = (y - hit.y) * dx - (x - hit.x) * dy >= 0 ? 1 : -1;
    const way = side > 0 || road.flags & F.ONEWAY ? 1 : -1;
    const angle = Math.atan2(dy * way, dx * way);
    for (const out of [1.1, -0.9]) {
      const off = side * (road.width / 2 + out);
      const car = new Vehicle(TYPE, hit.x - dy * off, hit.y + dx * off, angle);
      if (car.blocked(world, car.x, car.y, angle) || world.isUnder(0, car.x, car.y)) continue;
      if (this.traffic.cars.some((c) => distance(c, car) < 7)) continue;
      // Not on another street, such as at a junction
      const onOther = [-2.5, 0, 2.5].some((u) => map.edgesAt(car.x + dx * u, car.y + dy * u)
        .some((e) => e.road.carOK && (out > 0 || e.road !== road)));
      if (onOther) continue;
      car.empty = true;
      return car;
    }
    return null;
  }

  /** You rent it: it is yours to drive now */
  take() {
    const { car } = this;
    this.reset();
    return car;
  }

  /** angle: how far the map is turned */
  draw(ctx, time, angle) {
    if (!this.car) return;
    ctx.save();
    ctx.globalAlpha = this.shown;
    this.car.draw(ctx, time);
    ctx.translate(this.car.x, this.car.y);
    ctx.rotate(-angle);
    ctx.translate(0, -3.2 - Math.abs(Math.sin(time * 3)) * 0.4);
    ctx.font = 'bold 1.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 0.4;
    ctx.strokeStyle = '#fff';
    ctx.strokeText(`${RENT} 🐉`, 0, 0);
    ctx.fillStyle = '#c40f24';
    ctx.fillText(`${RENT} 🐉`, 0, 0);
    ctx.restore();
  }

  drawOnMinimap(ctx, toMini, time) {
    if (!this.car) return;
    const [x, y] = toMini(this.car.x, this.car.y);
    ctx.beginPath();
    ctx.arc(x, y, 10 + Math.sin(time * 5), 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#3fae49';
    ctx.stroke();
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000';
    ctx.fillText('🚗', x, y);
  }
}
