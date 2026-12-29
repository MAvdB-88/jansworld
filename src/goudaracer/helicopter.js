/**
 * The helicopter on the deck of the superyacht: the quick way back to a garage. You fly it where you push, over everything,
 * and it hangs still when you let go. It only lands at a garage or on its own yacht (land()).
 */

import { Vehicle, wrapAngle } from './vehicle.js';

const HEIGHT = 22; // metres
const CLIMB = 11; // m/s
const EDGE = 12; // metres to stay away from the edge of the map

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Helicopter extends Vehicle {
  constructor(x, y, angle) {
    super('helicopter', x, y, angle);
    this.z = 0.1;
    this.landing = null; // { x, y, done }
  }

  /** Goes down at this point, and then done() */
  land(x, y, done) {
    if (!this.landing) this.landing = { x, y, done };
  }

  update(dt, ctrl, world) {
    this.bumped += dt;
    if (this.landing) {
      this.descend(dt);
      return;
    }
    const { spec } = this;
    this.z = Math.min(HEIGHT, this.z + CLIMB * dt);
    const touch = ctrl.targetAngle !== undefined && ctrl.throttle > 0.05;
    const diff = touch ? wrapAngle(ctrl.targetAngle - this.angle) : 0;
    let want = touch ? spec.maxSpeed * ctrl.throttle * (Math.abs(diff) > 1.6 ? 0.25 : 1) : ctrl.gas ? spec.maxSpeed : 0;
    if (ctrl.reverse || ctrl.back) want = -spec.reverse;
    // Straight up first, off the deck
    if (ctrl.brake || this.z < 5) want = 0;
    this.speed += clamp(want - this.speed, -spec.brake * dt, spec.accel * dt);
    const steer = touch ? clamp(diff * 2.4, -1, 1) : ctrl.steer || 0;
    this.lastTurn = steer * spec.turnRate * dt;
    this.angle = wrapAngle(this.angle + this.lastTurn);
    const b = world.map.bounds;
    this.x = clamp(this.x + Math.cos(this.angle) * this.speed * dt, b.minX + EDGE, b.maxX - EDGE);
    this.y = clamp(this.y + Math.sin(this.angle) * this.speed * dt, b.minY + EDGE, b.maxY - EDGE);
  }

  /** Down, and to the middle of the landing place on the way */
  descend(dt) {
    const { x, y, done } = this.landing;
    const k = Math.min(1, dt * 4);
    this.x += (x - this.x) * k;
    this.y += (y - this.y) * k;
    this.speed *= 1 - k;
    this.z -= CLIMB * dt * (this.z > 4 ? 1 : 0.5);
    if (this.z > 0) return;
    this.z = 0;
    done();
  }
}

/** The empty helicopter on its way back to the yacht, after it brought you somewhere */
export class FlyHome {
  constructor(helicopter, to, world) {
    this.v = helicopter;
    this.v.landing = null;
    this.v.z = 0.1;
    this.to = to;
    this.world = world;
    this.left = 25; // seconds; it is long out of sight by then
  }

  /** Returns false when it is gone */
  update(dt) {
    const { v, to } = this;
    this.left -= dt;
    v.update(dt, { targetAngle: Math.atan2(to.y - v.y, to.x - v.x), throttle: 1 }, this.world);
    return this.left > 0 && Math.hypot(to.x - v.x, to.y - v.y) > 25;
  }

  draw(ctx, time, lift) {
    this.v.look = { z: this.v.z, lift };
    this.v.draw(ctx, time);
  }
}
