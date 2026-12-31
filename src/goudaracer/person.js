/**
 * You on foot: at the very start of the game, and after getting out of your bike or car. A Person takes the place of the vehicle as the player,
 * so it can be used everywhere a Vehicle can. You walk straight the way you push, and nobody can run you
 * over: a car that touches you makes you hop aside.
 */

import { Vehicle, wrapAngle } from './vehicle.js';

const TURN = 14; // rad/s
const ACCEL = 22;
const HOP = 0.45; // seconds

export class Person extends Vehicle {
  constructor(x, y, angle) {
    super('walker', x, y, angle);
    this.stride = 0;
    this.hop = 0; // seconds left of a hop aside
  }

  knock(dvx, dvy) {
    if (this.hop <= 0 && Math.hypot(dvx, dvy) > 0.5) this.hop = HOP;
  }

  /** ctrl as for a vehicle (from Input.walk): targetAngle is the way to walk, throttle how fast; speedFactor: share of the top speed */
  update(dt, ctrl, world) {
    this.bumped += dt;
    this.hop = Math.max(0, this.hop - dt);
    if (world.settleLevel) this.level = world.settleLevel(this.level, this.x, this.y);
    const go = ctrl.targetAngle !== undefined && ctrl.throttle > 0.05;
    const want = go ? this.spec.maxSpeed * (ctrl.speedFactor ?? 1) * Math.max(0.35, ctrl.throttle) : 0;
    this.speed += Math.max(-ACCEL * dt, Math.min(ACCEL * dt, want - this.speed));
    if (go) {
      this.lastTurn = wrapAngle(ctrl.targetAngle - this.angle);
      this.angle = wrapAngle(this.angle + Math.max(-TURN * dt, Math.min(TURN * dt, this.lastTurn)));
    }
    if (this.blocked(world, this.x, this.y, this.angle)) {
      // Pushed into a wall by a car, say: out the shortest way
      const out = this.findFree(world, this.x, this.y, this.angle, 4);
      if (out) this.shift(world, out.x, out.y);
    }
    const { x, y } = this;
    const dir = go ? ctrl.targetAngle : this.angle;
    this.tryMove(world, Math.cos(dir) * this.speed * dt, Math.sin(dir) * this.speed * dt, dt);
    this.stride += Math.hypot(this.x - x, this.y - y) * 2.6;
  }

  draw(ctx) {
    const { look } = this; // from flight.js, while the drone carries you
    this.look = { ...look, hop: this.hop / HOP, stride: this.speed > 0.2 ? this.stride : null };
    super.draw(ctx, 0);
    this.look = look;
  }
}
