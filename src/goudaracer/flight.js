/**
 * Flying with a monster truck with wings, the guitar car, the transformer or the dragon: take off anywhere, land anywhere. Bought flight distance runs down while
 * you are in the air. Where the truck is decides how it moves:
 *
 * - street: normal driving (every other vehicle is always here)
 * - hover:  the helicopter of the yacht, always (helicopter.js); it costs no flight distance
 * - air:    over everything, never standing still
 * - landing: going down to whatever is below: street, roof or water
 * - roof:   driving on top of buildings; over the edge you fall
 * - fall:   tumbling down from a roof; the next roof catches you when it comes in time
 * - lift:   hanging under the drone buddy (buddy.js), any vehicle: over water and the railway, not over houses
 * - rescue: the drone brings it to the nearest place where it can stand
 * - lower:  the drone puts it down
 * - loose:  landed on water (the big tyres float) or on the railway: drive on until you are on dry land
 */

import { TERRAIN, CHUNK } from './render.js';
import { ROOF_DECK, pointInRings, INK } from './style.js';
import { wrapAngle } from './vehicle.js';

export const ROOF = 8; // metres: every roof is this high, so you can drive on over a row of houses
const CRUISE = 22; // metres above the street
const CATCH = 2.5; // metres below a roof's edge at which the truck still gets on it
const MAX_SPEED = 28; // m/s in the air, unless the vehicle has a flySpeed of its own
const GLIDE = 15; // without gas
const MIN_SPEED = 9;
const TURN_RATE = 1.9;
const SINK = 11; // m/s down while landing
const GRAVITY = 13;
const FALL_SPEED = 5; // m/s forward at least when falling, to get clear of the wall
const LOW = 150; // metres left at which you get a warning

// Lifted by the drone
export const LIFT_METRES = 100;
const LIFT_HEIGHT = 5; // lower than the roofs
const LIFT_OVER = 12; // above the roofs, when the drone has to bring you somewhere
const LIFT_SPEED = 9;
const LIFT_BACK = 4;
const LIFT_TURN = 2.2;
const LIFT_LOW = 25; // metres left at which you get a warning
const RECHARGE = 20; // seconds before the drone can lift again

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Flight {
  /**
   * world: the MapRenderer; fuel: { left(), use(metres) }; onEvent(name) is called for takeoff, land, roof,
   * jump (from roof to roof), splash, fall, low and empty
   */
  constructor(world, fuel, onEvent) {
    this.ground = world;
    this.fuel = fuel;
    this.onEvent = onEvent;
    const b = world.map.bounds;
    const inside = (x, y) => x > b.minX && x < b.maxX && y > b.minY && y < b.maxY;
    // The same town as seen by a truck on a roof, and by one on the water or the railway
    this.roofWorld = { terrainAt: (x, y) => (inside(x, y) ? TERRAIN.ROAD : TERRAIN.BLOCKED) };
    this.looseWorld = {
      terrainAt: (x, y) => {
        const t = world.terrainAt(x, y);
        if (t === TERRAIN.WATER) return TERRAIN.GROUND;
        return t === TERRAIN.BLOCKED && inside(x, y) && !this.roofAt(x, y) ? TERRAIN.GROUND : t;
      }
    };
    // For a vehicle under the drone only houses are in the way
    this.liftWorld = { terrainAt: (x, y) => (inside(x, y) && !this.roofAt(x, y) ? TERRAIN.ROAD : TERRAIN.BLOCKED) };
    this.state = 'street';
    this.v = null;
    this.effects = []; // dust, splashes and cries: { kind, x, y, t, life }
  }

  /** A new ride: vehicle starts on the street; winged: does it have wings? */
  reset(vehicle, winged) {
    this.v = vehicle;
    this.winged = winged;
    this.state = vehicle.spec.hovers ? 'hover' : 'street';
    this.vz = 0;
    this.spread = 0;
    this.bank = 0;
    this.pitch = 0;
    this.effects = [];
    this.calling = false; // waiting for the drone to pick the vehicle up
    this.recharge = 0; // seconds until the drone can lift again
    this.liftLeft = 0;
    this.setLook();
  }

  /** After reset(): goes on in the state it was in before the page was loaded again, at this height */
  resume(state, z) {
    // The drone had put it down where it picked it up (kept): see snapshot() in main.js
    if (!['air', 'landing', 'fall', 'roof', 'loose'].includes(state)) return;
    this.state = state === 'air' && !this.canTakeOff ? 'landing' : state;
    this.v.z = state === 'roof' ? ROOF : state === 'loose' ? 0 : Math.max(0, z || 0);
    this.warned = this.fuel.left() <= LOW;
    this.spread = this.winged && (state === 'air' || state === 'landing') ? 1 : 0;
    this.setLook();
  }

  get flying() {
    return this.state === 'air' || this.state === 'hover' || this.state === 'landing' || this.state === 'fall' || this.lifted;
  }

  /** Hanging under the drone? */
  get lifted() {
    return this.state === 'lift' || this.state === 'rescue' || this.state === 'lower';
  }

  get canTakeOff() {
    return this.winged && this.fuel.left() > 0;
  }

  /** The take-off and landing button; returns false when there is no flight distance left to take off */
  toggle() {
    if (!this.winged || this.lifted) return true;
    if (this.state === 'air') {
      this.state = 'landing';
      return true;
    }
    if (!this.canTakeOff) return this.state === 'landing' || this.state === 'fall';
    if (this.covered) {
      this.onEvent('nosky');
      return true;
    }
    if (this.state !== 'landing') this.puff('dust', 7);
    this.state = 'air';
    this.calling = false;
    this.warned = this.fuel.left() <= LOW;
    this.v.slideX = this.v.slideY = this.v.spin = 0;
    this.v.reversing = false;
    this.onEvent('takeoff');
    return true;
  }

  /** The building with a roof at (x, y), or null; car parks you can drive on count as street */
  roofAt(x, y) {
    const { map: { bounds: b }, cols, buckets } = this.ground;
    const bucket = buckets.get(Math.floor((y - b.minY) / CHUNK) * cols + Math.floor((x - b.minX) / CHUNK));
    if (!bucket) return null;
    for (const bld of bucket.buildings) {
      const bb = bld.bbox;
      if (bld.style === ROOF_DECK || x < bb.minX || x > bb.maxX || y < bb.minY || y > bb.maxY) continue;
      if (pointInRings(bld.rings, x, y)) return bld;
    }
    return null;
  }

  /** How far something at height z is above what is below it, for its shadow */
  lift(x, y, z) {
    return z > 0 ? Math.max(0, z - (z >= ROOF - CATCH && this.roofAt(x, y) ? ROOF : 0)) : 0;
  }

  /** Is the truck still held up by a roof? Narrow gaps between houses don't count */
  onRoof() {
    const { x, y, angle } = this.v;
    return [0, 1.2, -1.2].some((d) => this.roofAt(x + Math.cos(angle) * d, y + Math.sin(angle) * d));
  }

  update(dt, ctrl) {
    const v = this.v;
    if (!this.lifted) this.recharge = Math.max(0, this.recharge - dt);
    if (this.calling) ctrl = { brake: true };
    // Down from the air you get on what is on top there: a bridge, not the water under it
    if (this.state !== 'street') v.level = this.ground.levelAt(v.x, v.y);
    if (this.state === 'street' || this.state === 'hover') v.update(dt, ctrl, this.ground);
    else if (this.lifted) this.updateLift(dt, ctrl);
    else if (this.state === 'loose') this.updateLoose(dt, ctrl);
    else if (this.state === 'roof') this.updateRoof(dt, ctrl);
    else {
      v.bumped += dt;
      if (this.state !== 'fall') this.steer(dt, ctrl);
      if (this.state === 'air') {
        this.move(dt);
        v.z = Math.min(CRUISE, v.z + Math.max(3, (CRUISE - v.z) * 1.8) * dt);
      } else {
        this.descend(dt);
      }
    }
    const spread = this.state === 'air' || this.state === 'landing' ? 1 : this.state === 'fall' ? 0.5 : 0;
    this.spread += clamp(spread - this.spread, -dt * 3, dt * 3);
    if (!this.flying) this.bank = 0;
    const pitch = this.state === 'fall' ? 1 : 0;
    this.pitch += clamp(pitch - this.pitch, -dt * 6, dt * 2.5);
    for (const e of this.effects) e.t += dt;
    if (this.effects.length) this.effects = this.effects.filter((e) => e.t < e.life);
    this.setLook();
  }

  /** What Vehicle.draw needs to know */
  setLook() {
    const v = this.v;
    v.look = this.winged
      ? { wings: this.spread, z: v.z, lift: this.lift(v.x, v.y, v.z), bank: this.bank, pitch: this.pitch }
      : v.z > 0 ? { z: v.z, lift: this.lift(v.x, v.y, v.z) } : null;
  }

  // ---------- In the air ----------

  steer(dt, ctrl) {
    const v = this.v;
    const touch = ctrl.targetAngle !== undefined && ctrl.throttle > 0.05;
    const steer = touch ? clamp(wrapAngle(ctrl.targetAngle - v.angle) * 2.2, -1, 1) : ctrl.steer || 0;
    const top = v.spec.flySpeed || MAX_SPEED;
    let want = touch ? MIN_SPEED + (top - MIN_SPEED) * ctrl.throttle : ctrl.gas ? top : GLIDE;
    if (ctrl.brake || ctrl.reverse || ctrl.back) want = MIN_SPEED;
    if (this.state === 'landing') want = Math.min(want, MIN_SPEED + 2);
    v.speed += clamp(want - v.speed, -14 * dt, 12 * dt);
    v.lastTurn = steer * TURN_RATE * dt;
    v.angle = wrapAngle(v.angle + v.lastTurn);
    this.bank += (steer - this.bank) * Math.min(1, dt * 5);
  }

  /** Straight on over everything, up to the edge of the map */
  move(dt) {
    const v = this.v;
    const b = this.ground.map.bounds;
    const x = clamp(v.x + Math.cos(v.angle) * v.speed * dt, b.minX + 12, b.maxX - 12);
    const y = clamp(v.y + Math.sin(v.angle) * v.speed * dt, b.minY + 12, b.maxY - 12);
    this.spend(Math.hypot(x - v.x, y - v.y));
    v.x = x;
    v.y = y;
  }

  /** Only flying costs flight distance, falling off a roof does not */
  spend(metres) {
    if (this.state === 'fall') return;
    this.fuel.use(metres);
    const left = this.fuel.left();
    if (this.state !== 'air') return;
    if (left <= 0) {
      this.state = 'landing';
      this.onEvent('empty');
    } else if (left <= LOW && !this.warned) {
      this.warned = true;
      this.onEvent('low');
    }
  }

  /** Landing and falling: down to the first roof, or past it to the street, between the walls */
  descend(dt) {
    const v = this.v;
    if (this.state === 'fall') {
      this.vz -= GRAVITY * dt;
      v.z += this.vz * dt;
    } else {
      v.z -= SINK * dt;
    }
    if (v.z > ROOF - CATCH) {
      this.move(dt);
      if (v.z <= ROOF && this.roofAt(v.x, v.y)) this.touchRoof();
      return;
    }
    this.moveBetweenWalls(dt);
    if (v.z <= 0) this.touchDown();
  }

  /** Below the roofs: slide along walls, and away from a wall the truck is still partly in */
  moveBetweenWalls(dt) {
    const v = this.v;
    const step = v.speed * dt;
    const { x, y } = v;
    if (v.blocked(this.looseWorld, x, y, v.angle)) {
      const out = v.findFree(this.looseWorld, x, y, v.angle, 4.5);
      if (out) {
        const d = Math.hypot(out.x, out.y);
        const k = Math.min(1, (8 * dt) / d);
        v.x += out.x * k;
        v.y += out.y * k;
      }
    } else if (!v.tryMove(this.looseWorld, Math.cos(v.angle) * step, Math.sin(v.angle) * step, dt)) {
      v.speed = 0;
    }
    this.spend(Math.hypot(v.x - x, v.y - y));
  }

  touchRoof() {
    const jumped = this.state === 'fall';
    this.settle('roof', ROOF);
    this.onEvent(jumped ? 'jump' : 'roof');
  }

  touchDown() {
    const v = this.v;
    const fell = this.state === 'fall';
    if (this.floating) {
      this.settle('loose', 0);
      this.puff('splash', 1);
      this.onEvent('splash');
      return;
    }
    v.level = this.ground.levelAt(v.x, v.y);
    const stuck = v.blocked(this.ground, v.x, v.y, v.angle);
    this.settle(stuck && !v.blocked(this.looseWorld, v.x, v.y, v.angle) ? 'loose' : 'street', 0);
    if (fell) this.puff('stars', 1);
    this.onEvent(fell ? 'fell' : 'land');
  }

  settle(state, z) {
    this.state = state;
    this.v.z = z;
    this.vz = 0;
    this.v.bounce = 0.5;
    if (!this.floating || state === 'roof') this.puff('dust', 8);
  }

  // ---------- Under the drone ----------

  /** The lift button: call the drone to pick you up, or have it put you down */
  toggleLift() {
    if (this.calling) this.calling = false;
    else if (this.state === 'lift') this.putDown();
    else if ((this.state === 'street' || this.state === 'loose') && this.recharge <= 0) {
      if (this.hasRoom) this.calling = true;
      else this.onEvent('noroom');
    }
  }

  /** Nothing overhead that the vehicle would be lifted into? */
  get hasRoom() {
    const v = this.v;
    return !this.covered && !v.blocked(this.liftWorld, v.x, v.y, v.angle);
  }

  /** In a tunnel, or under a bridge or a house? */
  get covered() {
    return this.state === 'street' && this.ground.isUnder(this.v.level, this.v.x, this.v.y);
  }

  /** The drone has arrived and holds the vehicle */
  hook() {
    if (!this.calling) return;
    this.calling = false;
    if (!this.hasRoom) {
      this.onEvent('noroom');
      return;
    }
    const v = this.v;
    v.slideX = v.slideY = v.spin = 0;
    v.reversing = false;
    this.state = 'lift';
    this.liftLeft = LIFT_METRES;
    this.liftWarned = false;
    this.start = { x: v.x, y: v.y, level: v.level };
    this.onEvent('lift');
  }

  updateLift(dt, ctrl) {
    const v = this.v;
    v.bumped += dt;
    if (this.state === 'lower') {
      v.speed = 0;
      v.z -= 5 * dt;
      if (v.z > 0) return;
      this.settle('street', 0);
      this.recharge = RECHARGE;
      this.onEvent('putdown');
      return;
    }
    if (this.state === 'rescue') {
      this.bringTo(dt, this.spot);
      return;
    }
    v.z = Math.min(LIFT_HEIGHT, v.z + 5 * dt);
    const touch = ctrl.targetAngle !== undefined && ctrl.throttle > 0.05;
    const off = touch ? wrapAngle(ctrl.targetAngle - v.angle) : 0;
    const steer = touch ? clamp(off * 2.5, -1, 1) : ctrl.steer || 0;
    let want = touch ? LIFT_SPEED * ctrl.throttle * (Math.abs(off) > 1.2 ? 0.2 : 1) : ctrl.gas ? LIFT_SPEED : 0;
    if (ctrl.back || ctrl.reverse) want = -LIFT_BACK;
    if (ctrl.brake || v.z < 1.5) want = 0;
    v.speed += clamp(want - v.speed, -14 * dt, 8 * dt);
    v.lastTurn = steer * LIFT_TURN * dt;
    if (v.lastTurn) v.tryTurn(this.liftWorld, v.lastTurn);
    const { x, y } = v;
    if (!v.tryMove(this.liftWorld, Math.cos(v.angle) * v.speed * dt, Math.sin(v.angle) * v.speed * dt, dt)) v.speed = 0;
    this.liftLeft = Math.max(0, this.liftLeft - Math.hypot(v.x - x, v.y - y));
    if (this.liftLeft <= 0) {
      this.onEvent('liftempty');
      this.bring(this.findSpot(12) || this.findSpot(60, true) || this.findSpot(LIFT_METRES + 10) || this.start);
    } else if (this.liftLeft <= LIFT_LOW && !this.liftWarned) {
      this.liftWarned = true;
      this.onEvent('liftlow');
    }
  }

  /** Down here, or at most a few steps aside; not in the water or on the railway */
  putDown() {
    const spot = this.findSpot(4);
    if (spot) this.bring(spot);
    else this.onEvent('nospot');
  }

  /** The nearest place within maxDist metres where the vehicle can stand as it is turned now, or null */
  findSpot(maxDist, onRoad = false) {
    const v = this.v;
    for (let r = 0; r <= maxDist; r += r < 6 ? 0.5 : 1) {
      const steps = r ? Math.max(8, Math.ceil(r * 3)) : 1;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const x = v.x + Math.cos(a) * r;
        const y = v.y + Math.sin(a) * r;
        if (onRoad && this.ground.terrainAt(x, y) !== TERRAIN.ROAD) continue;
        if (!v.blocked(this.ground, x, y, v.angle, this.ground.levelAt(x, y))) return { x, y };
      }
    }
    return null;
  }

  bring(spot) {
    this.state = 'rescue';
    this.spot = spot;
    // Over the houses when they are in between
    const v = this.v;
    const n = Math.ceil(Math.hypot(spot.x - v.x, spot.y - v.y));
    spot.height = 0;
    for (let i = 0; i <= n; i++) {
      const k = n ? i / n : 0;
      if (v.blocked(this.liftWorld, v.x + (spot.x - v.x) * k, v.y + (spot.y - v.y) * k, v.angle)) spot.height = LIFT_OVER;
    }
  }

  bringTo(dt, spot) {
    const v = this.v;
    v.speed = 0;
    if (v.z < spot.height) {
      v.z = Math.min(spot.height, v.z + 7 * dt);
      return;
    }
    const d = Math.hypot(spot.x - v.x, spot.y - v.y);
    const k = d > 0 ? Math.min(1, (10 * dt) / d) : 1;
    v.x += (spot.x - v.x) * k;
    v.y += (spot.y - v.y) * k;
    if (k === 1) this.state = 'lower';
  }

  // ---------- On roofs and water ----------

  get floating() {
    return this.v.z <= 0 && this.ground.terrainAt(this.v.x, this.v.y) === TERRAIN.WATER;
  }

  updateRoof(dt, ctrl) {
    const v = this.v;
    v.update(dt, { ...ctrl, speedFactor: 0.75 }, this.roofWorld);
    if (this.onRoof()) return;
    // Over the edge!
    this.state = 'fall';
    this.vz = 1.5; // the front wheels tip it up a little first
    v.speed = (v.speed < 0 ? -1 : 1) * Math.max(Math.abs(v.speed), FALL_SPEED);
    this.puff('cry', 1);
    this.onEvent('fall');
  }

  updateLoose(dt, ctrl) {
    const v = this.v;
    const wet = this.floating;
    v.update(dt, wet ? { ...ctrl, speedFactor: 0.4 } : ctrl, this.looseWorld);
    if (wet && Math.random() < dt * 5) this.puff('ripple', 1);
    v.level = this.ground.levelAt(v.x, v.y);
    if (!v.blocked(this.ground, v.x, v.y, v.angle)) this.state = 'street';
  }

  // ---------- Drawing ----------

  puff(kind, n) {
    const { x, y } = this.v;
    const life = { dust: 0.7, splash: 0.9, ripple: 1.4, stars: 1.1, cry: 1.3 }[kind];
    for (let i = 0; i < n; i++) this.effects.push({ kind, x, y, t: 0, life, a: (i / n) * Math.PI * 2 + Math.random() * 0.6 });
  }

  /** Dust, splashes and ripples, below the truck; ctx is in world metres */
  drawUnder(ctx) {
    for (const e of this.effects) {
      const k = e.t / e.life;
      ctx.globalAlpha = 1 - k;
      if (e.kind === 'dust') {
        const d = 1.8 + 3.5 * k * (2 - k);
        ctx.beginPath();
        ctx.arc(e.x + Math.cos(e.a) * d, e.y + Math.sin(e.a) * d, 0.7 + k * 1.1, 0, Math.PI * 2);
        ctx.fillStyle = '#efe4cd';
        ctx.fill();
      } else if (e.kind === 'splash' || e.kind === 'ripple') {
        const big = e.kind === 'splash';
        ctx.beginPath();
        ctx.arc(e.x, e.y, 2 + k * (big ? 7 : 3), 0, Math.PI * 2);
        ctx.lineWidth = big ? 0.8 * (1 - k) + 0.15 : 0.25;
        ctx.strokeStyle = '#e8f8ff';
        ctx.stroke();
        if (big) {
          ctx.fillStyle = '#bfe9ff';
          for (let i = 0; i < 12; i++) {
            const a = e.a + (i * Math.PI) / 6;
            const d = 2 + k * (4 + (i % 3) * 1.5);
            ctx.beginPath();
            ctx.arc(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 0.55 * (1 - k) + 0.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Stars and the cry of a falling driver, on top; angle is the map's turn, to keep the text upright */
  drawOver(ctx, angle) {
    for (const e of this.effects) {
      if (e.kind !== 'cry' && e.kind !== 'stars') continue;
      const k = e.t / e.life;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - k) * 3);
      ctx.translate(this.v.x, this.v.y);
      ctx.rotate(-angle);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (e.kind === 'cry') {
        ctx.translate(0, -5 - k * 2);
        ctx.rotate(Math.sin(e.t * 22) * 0.08);
        ctx.font = `900 ${2 + Math.min(1, k * 4) * 0.8}px system-ui, sans-serif`;
        ctx.lineWidth = 0.6;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = INK;
        ctx.strokeText('WIEEE!', 0, 0);
        ctx.fillStyle = '#ffd23f';
        ctx.fillText('WIEEE!', 0, 0);
      } else {
        ctx.font = '1.6px system-ui, sans-serif';
        for (let i = 0; i < 5; i++) {
          const a = e.a + e.t * 5 + (i * Math.PI * 2) / 5;
          ctx.fillText('⭐', Math.cos(a) * 3.6, Math.sin(a) * 2.4 - 1);
        }
      }
      ctx.restore();
    }
  }
}
