/**
 * Vehicles that drive freely (the player and the police): arcade physics with collisions against the
 * terrain (buildings, water and railway block you), plus the drawings of all vehicles.
 */

import { TERRAIN } from './render.js';
import { SLIM_VEHICLE } from './levels.js';
import { circleRow } from './crash.js';
import { drawWings } from './wings.js';
import { drawWaterBus } from './waterbus.js';
import { drawStep } from './step.js';
import { drawScooter } from './scooter.js';
import { drawFatbike } from './fatbike.js';
import { drawDragonCar } from './dragoncar.js';
import { drawDucati } from './ducati.js';
import { drawLamborghini } from './lamborghini.js';
import { drawGreenwheels } from './greenwheels.js';
import { drawGuitarCar } from './guitarcar.js';
import { drawTransformer } from './transformer.js';
import { drawDragon, drawDragonShadow } from './dragon.js';
import { drawSharkTruck } from './sharktruck.js';
import { drawFireTruck } from './firetruck.js';
import { drawLelievlet } from './lelievletLook.js';
import { drawYachtModel, MODEL } from './yachtLook.js';
import { LENGTH, BEAM } from './yachtHull.js';
import { drawJetSki } from './jetskiLook.js';
import { drawHelicopter } from './helicopterLook.js';
import { drawWalker, YOU } from './figures.js';

export const SPECS = {
  walker: { length: 0.8, width: 0.8, maxSpeed: 5, accel: 20, brake: 20, reverse: 0, turnRate: 14, offroad: 1, drag: 20, radius: 0.45, mass: 70 }, // person.js
  step: { length: 1.4, width: 0.65, maxSpeed: 5, accel: 3.2, brake: 9, reverse: 1.2, turnRate: 3.8, offroad: 0.7, drag: 1.4, radius: 0.5, mass: 80 }, // 18 km/h
  bike: { length: 1.8, width: 0.7, maxSpeed: 8.5, accel: 3.6, brake: 10, reverse: 1.3, turnRate: 3.4, offroad: 0.7, drag: 1.4, radius: 0.55, mass: 100 },
  scooter: { length: 1.9, width: 0.8, maxSpeed: 12.5, accel: 5, brake: 11, reverse: 1.3, turnRate: 3, offroad: 0.55, drag: 1.6, radius: 0.55, mass: 150 }, // 45 km/h
  fatbike: { length: 2, width: 0.8, maxSpeed: 13.9, accel: 4.8, brake: 11, reverse: 1.3, turnRate: 3, offroad: 0.85, drag: 1.5, radius: 0.55, mass: 130 }, // 50 km/h
  car: { length: 4.3, width: 1.85, maxSpeed: 24, accel: 5.5, brake: 13, reverse: 5, turnRate: 2.4, offroad: 0.45, drag: 2.2, radius: 0.95, mass: 1200 },
  greenwheels: { length: 3.7, width: 1.74, maxSpeed: 22, accel: 5, brake: 13, reverse: 5, turnRate: 2.6, offroad: 0.45, drag: 2.2, radius: 0.9, mass: 950 }, // to rent: carShare.js
  // From the garage: fast and nimble, and big, heavy and good off the road
  racecar: { length: 4.6, width: 1.9, maxSpeed: 34, accel: 9, brake: 16, reverse: 5, turnRate: 2.7, offroad: 0.4, drag: 2.2, radius: 0.95, mass: 1000 },
  ducati: { length: 2.1, width: 0.8, maxSpeed: 25, accel: 10, brake: 14, reverse: 1.5, turnRate: 3.2, offroad: 0.45, drag: 2, radius: 0.55, mass: 250 }, // 90 km/h
  monster: { length: 5.2, width: 2.6, maxSpeed: 22, accel: 5.5, brake: 12, reverse: 4.5, turnRate: 2.3, offroad: 0.85, drag: 2.2, radius: 1.3, mass: 6000, crushes: true }, // drives right over cars
  guitarcar: { length: 4.8, width: 2, maxSpeed: 28, accel: 7, brake: 14, reverse: 5, turnRate: 2.5, offroad: 0.5, drag: 2.2, radius: 0.98, mass: 1400 },
  // An animal: it goes where it likes (wild: no traffic rules) and flies a little faster than the others
  dragon: { length: 7, width: 2.3, maxSpeed: 4.17, accel: 9, brake: 12, reverse: 1.5, turnRate: 2.8, offroad: 1, drag: 8, radius: 1.1, mass: 5000, wild: true, flySpeed: 32 }, // 15 km/h
  sharktruck: { length: 8.2, width: 2.6, maxSpeed: 25, accel: 6, brake: 13, reverse: 4.5, turnRate: 2.2, offroad: 0.6, drag: 2.2, radius: 1.3, mass: 15000 }, // sharktruck.js: 90 km/h
  firetruck: { length: 8, width: 2.5, maxSpeed: 25, accel: 6.5, brake: 13, reverse: 4.5, turnRate: 2.3, offroad: 0.6, drag: 2.2, radius: 1.25, mass: 14000 }, // fireDuty.js: 90 km/h
  // Sails too: water is its share of the top speed on the water
  waterbus: { length: 7.6, width: 2.4, maxSpeed: 21, accel: 5, brake: 12, reverse: 4.5, turnRate: 2.2, offroad: 0.5, drag: 2.2, radius: 1.2, mass: 8000, floats: true, water: 0.62 },
  // Only on the water (boat). Of the yacht this is the bow, that you steer: the rest follows (yacht.js). In the garage is a model
  yacht: { length: 5, width: 2.3, maxSpeed: 12.5, accel: 4, brake: 7, reverse: 3, turnRate: 1.5, offroad: 1, drag: 1.2, radius: 1.1, mass: 1e6, floats: true, water: 1, boat: true, pivots: true, model: { length: LENGTH * MODEL, width: BEAM * MODEL } },
  jetski: { length: 3.2, width: 1.25, maxSpeed: 19, accel: 9, brake: 9, reverse: 2, turnRate: 2.8, offroad: 1, drag: 2.5, radius: 0.6, mass: 300, floats: true, water: 1, boat: true }, // 68 km/h
  // From the deck of the yacht; always in the air (hovers): helicopter.js
  helicopter: { length: 7, width: 2.4, maxSpeed: 28, accel: 13, brake: 16, reverse: 6, turnRate: 2.6, offroad: 1, drag: 8, radius: 1.2, mass: 2000, hovers: true }, // 101 km/h
  // The sailing boat of the scouting, only on the water (lelievlet.js)
  lelievlet: { length: 6, width: 2.1, maxSpeed: 9, accel: 3, brake: 6, reverse: 1.8, drag: 1.3, radius: 1, mass: 900 },
  'police-bike': { length: 1.9, width: 0.75, maxSpeed: 9.4, accel: 4.2, brake: 10, reverse: 1.5, turnRate: 3.6, offroad: 0.8, drag: 1.4, radius: 0.55, mass: 110 },
  'police-car': { length: 4.6, width: 1.9, maxSpeed: 25, accel: 6.5, brake: 13, reverse: 5, turnRate: 2.5, offroad: 0.5, drag: 2.2, radius: 0.95, mass: 1300 }
};
// The same as another car in all but looks
SPECS.dragoncar = { ...SPECS.car };
SPECS.lamborghini = { ...SPECS.racecar };
// A monster truck as fast as the race car, and the transformer drives just like it
SPECS.racemonster = { ...SPECS.monster, maxSpeed: SPECS.racecar.maxSpeed, accel: SPECS.racecar.accel, brake: SPECS.racecar.brake };
SPECS.transformer = { ...SPECS.racemonster };

const isMonster = (type) => type === 'monster' || type === 'racemonster';

/** Do you sit on it, instead of in it? The motorbike too, which has the traffic rules of a car, and the dragon */
export const onTwoWheels = (type) => type.endsWith('bike') || ['step', 'scooter', 'ducati', 'dragon', 'jetski'].includes(type);

/** How fast a sideways shove from a crash dies out (m/s per second: the tyres grip) and a spin (per second) */
const SLIDE_GRIP = 9;
const SPIN_DAMP = 4;
/** Only part of a crash's spin reaches a vehicle someone steers, so you keep control */
const SPIN_SHARE = 0.4;
/** On and near bridges and tunnels a big vehicle may stick out over the railing, all but its middle (m): no truck gets stuck there */
const CORE = 4.2;
const TIGHT_CORE = 1.2; // on a narrow one, which often starts right after a sharp bend
const coreWidth = (width) => Math.min(width * 0.9, 0.5 + 0.45 * width);
const ASIDE = [0.12, 0.24, 0.36, 0.48, 0.6]; // metres that the railing pushes one aside in a bend
const HELD = 1; // seconds of trying to go forwards and backwards in one place, after which you are let through
const HELD_LONG = 3; // seconds of only one of those, after which your sides are
const CAUGHT = 4; // metres: running into things both ways, again and again without getting further than this, counts too

export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Vehicle {
  constructor(type, x, y, angle) {
    this.type = type;
    this.spec = SPECS[type];
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.speed = 0;
    this.reversing = false;
    this.bumped = 0; // seconds since the last bump into something
    this.pressing = 0; // seconds spent pushing against something without getting anywhere
    this.backUp = 0; // seconds left of backing up on its own, to get away from a wall
    this.goOn = 0; // ... and of driving on, when it cannot go further back
    this.slideX = 0; // sideways speed from being knocked in a crash (m/s)
    this.slideY = 0;
    this.spin = 0; // turning speed from a crash (rad/s)
    this.lean = 0; // motorbike: leaning into a bend, -1 (left) to 1 (right)
    this.bounce = 0; // monster truck: bouncing up after driving over a car (seconds left)
    this.z = 0; // height above the street in metres (flight.js)
    this.level = 0; // in a tunnel (-1), on the ground (0) or on a bridge (1): levels.js
    this.held = { x, y, front: 0, back: 0 }; // seconds of trying to get away from this place
    this.caught = { x, y, front: 0, back: 0 }; // seconds of running into things around this place
    this.squeezing = 0; // ... which did not work: 1: its sides now go through things, 2: its front and back too
    this.afloat = false; // water bus: on the water
    this.under = false; // ... and under a bridge there
    this.empty = false; // parked: nobody on the bike (main.js)
    this.robot = false; // transformer: a robot now, and how far it has changed (transformer.js)
    this.morph = 0;
    this.jaw = 0; // dragon and shark truck: how far the mouth is open
    this.gulp = 0; // shark truck: a car sliding down inside, 0 to 1
    this.look = null; // extra drawing options of a truck with wings, or of a vehicle up in the air (flight.js)
  }

  /** This vehicle as a body for crash.collide; world is used to keep it out of buildings and water */
  body(world) {
    const { length, width, radius, mass } = this.spec;
    return {
      x: this.x, y: this.y, angle: this.angle, length, width, radius, mass,
      centres: this.isBike ? [0] : circleRow(length, radius),
      vx: Math.cos(this.angle) * this.speed + this.slideX,
      vy: Math.sin(this.angle) * this.speed + this.slideY,
      move: (dx, dy) => {
        if (this.blocked(world, this.x + dx, this.y + dy, this.angle)) return false;
        this.shift(world, dx, dy);
        return true;
      },
      push: (dvx, dvy, spin) => this.knock(dvx, dvy, spin)
    };
  }

  /** Knocked in a crash: the part along the vehicle changes its speed, the rest makes it slide sideways */
  knock(dvx, dvy, spin) {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const along = dvx * c + dvy * s;
    this.speed += along;
    this.slideX += dvx - along * c;
    this.slideY += dvy - along * s;
    this.spin += spin * SPIN_SHARE;
  }

  /** Slide and spin left over from a crash, dying out as the tyres grip */
  settleKnock(dt, world) {
    const v = Math.hypot(this.slideX, this.slideY);
    if (v > 0.05) {
      const dx = this.slideX * dt;
      const dy = this.slideY * dt;
      if (this.blocked(world, this.x + dx, this.y + dy, this.angle)) {
        this.slideX = 0;
        this.slideY = 0;
      } else {
        this.shift(world, dx, dy);
        const k = Math.max(0, v - SLIDE_GRIP * dt) / v;
        this.slideX *= k;
        this.slideY *= k;
      }
    } else {
      this.slideX = 0;
      this.slideY = 0;
    }
    if (Math.abs(this.spin) > 0.02) {
      this.tryTurn(world, this.spin * dt);
      this.spin *= Math.exp(-SPIN_DAMP * dt);
    } else {
      this.spin = 0;
    }
  }

  /** Steers like a bike and has its traffic rules: the kick scooter and the motor scooter too */
  get isBike() {
    return !['ducati', 'dragon', 'jetski'].includes(this.type) && this.twoWheeled;
  }

  get twoWheeled() {
    return onTwoWheels(this.type);
  }

  /** Can it turn almost on the spot? Then it never backs up by itself */
  get pivots() {
    return this.twoWheeled || this.robot || !!this.spec.pivots;
  }

  /** What the camera looks at */
  get focus() {
    return this;
  }

  /** Is this someone walking (person.js) and not a vehicle? */
  get onFoot() {
    return this.type === 'walker';
  }

  /** Points around the outline, used for collision tests */
  outline(x, y, a, length = this.spec.length * 0.95, width = this.spec.width * 0.9) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const pts = [];
    for (const [u, v] of [[0.5, 0], [0.5, 0.5], [0.5, -0.5], [-0.5, 0.5], [-0.5, -0.5], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
      const lu = u * length;
      const lv = v * width;
      pts.push(x + c * lu - s * lv, y + s * lu + c * lv);
    }
    return pts;
  }

  /** Is it too wide for a footbridge? */
  get broad() {
    return this.spec.width >= SLIM_VEHICLE;
  }

  /** Is something in the way there? on: the level it is on there, when it does not go there from here */
  blocked(world, x, y, a, on = null) {
    const pts = this.outline(x, y, a);
    if (!world.levelAfter) {
      // On a roof or in the air (flight.js)
      for (let i = 0; i < pts.length; i += 2) if (!this.canBeOn(world.terrainAt(pts[i], pts[i + 1]))) return true;
      return false;
    }
    // Every point is on the level where you get when you go there from here
    const near = Math.abs(x - this.x) < 5 && Math.abs(y - this.y) < 5;
    const level = on ?? (near ? world.levelAfter(this.level, this.x, this.y, x, y, !this.broad) : world.levelAt(x, y));
    const hit = this.hits(world, level, x, y, pts);
    if (!hit || !(this.squeezing || (hit === 'railing' && this.broad))) return !!hit;
    const most = this.squeezing > 1 ? TIGHT_CORE : hit === 'wall' ? Infinity : world.isTight(x, y) ? TIGHT_CORE : CORE;
    const core = Math.min(most, this.spec.length * 0.95);
    return !!this.hits(world, level, x, y, this.outline(x, y, a, core, coreWidth(this.spec.width)));
  }

  canBeOn(terrain) {
    return terrain !== TERRAIN.BLOCKED && (terrain !== TERRAIN.WATER || !!this.spec.floats);
  }

  /** What these points run into: 'wall', 'railing' (of a bridge or tunnel, or the water beside it) or null */
  hits(world, level, x, y, pts) {
    let hit = null;
    for (let i = 0; i < pts.length; i += 2) {
      const l = world.levelAfter(level, x, y, pts[i], pts[i + 1], !this.broad);
      if (this.canBeOn(world.terrainOn(l, pts[i], pts[i + 1], !this.broad))) continue;
      if (!world.isRailing(l, pts[i], pts[i + 1], x, y)) return 'wall';
      hit = 'railing';
    }
    return hit;
  }

  /** Nobody stays stuck between things: after trying for a while it goes through them with all but its middle, until it is free again */
  checkHeld(dt, wantSpeed, world) {
    const { held, caught } = this;
    if (Math.hypot(this.x - held.x, this.y - held.y) > 1) {
      this.held = { x: this.x, y: this.y, front: 0, back: 0 };
      const before = this.squeezing;
      this.squeezing = 0;
      if (before && this.blocked(world, this.x, this.y, this.angle)) this.squeezing = before;
    } else if (wantSpeed > 0) held.front += dt;
    else if (wantSpeed < 0) held.back += dt;
    if (held.front > HELD && held.back > HELD) this.squeezing = 2;
    else if (held.front > HELD_LONG || held.back > HELD_LONG) this.squeezing ||= 1;
    if (Math.hypot(this.x - caught.x, this.y - caught.y) > CAUGHT) this.caught = { x: this.x, y: this.y, front: 0, back: 0 };
    else if (caught.front > HELD && caught.back > HELD) this.squeezing = 2;
  }

  /** Moves by (dx, dy), onto a bridge or into a tunnel when it starts there */
  shift(world, dx, dy) {
    if (world.levelAfter) this.level = world.levelAfter(this.level, this.x, this.y, this.x + dx, this.y + dy, !this.broad);
    this.x += dx;
    this.y += dy;
  }

  /** Water bus: on the water; under: under a bridge there */
  sail(world) {
    if (!world.terrainOn) return;
    this.afloat = this.level === 0 && world.terrainOn(0, this.x, this.y) === TERRAIN.WATER;
    this.under = this.afloat && world.isUnder(0, this.x, this.y);
  }

  /** Smallest nudge (up to maxDist metres) that puts the vehicle at angle a somewhere free, or null */
  findFree(world, x, y, a, maxDist) {
    for (let r = 0.12; r <= maxDist + 1e-6; r += 0.12) {
      const steps = Math.max(8, Math.round(r * 16));
      for (let i = 0; i < steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const ox = Math.cos(t) * r;
        const oy = Math.sin(t) * r;
        if (!this.blocked(world, x + ox, y + oy, a)) return { x: ox, y: oy };
      }
    }
    return null;
  }

  /** Turn by `turn` radians; when a corner would hit a wall, shift a little away from it so you can pivot */
  tryTurn(world, turn) {
    const a = wrapAngle(this.angle + turn);
    if (!this.blocked(world, this.x, this.y, a)) {
      this.angle = a;
      return;
    }
    const nudge = this.findFree(world, this.x, this.y, a, 0.36);
    if (nudge) {
      this.shift(world, nudge.x, nudge.y);
      this.angle = a;
    }
  }

  /**
   * Move by (dx, dy). When something is in the way, slide along it at whatever angle it has, and turn the
   * vehicle a little to follow the wall. Returns 'free', 'slid', or false when it could not move at all.
   */
  tryMove(world, dx, dy, dt) {
    const len = Math.hypot(dx, dy);
    if (!this.blocked(world, this.x + dx, this.y + dy, this.angle)) {
      this.shift(world, dx, dy);
      return 'free';
    }
    if (len < 1e-4) return false;
    const dir = Math.atan2(dy, dx);
    // Try the side the vehicle is already turning to first
    const first = this.lastTurn < 0 ? -1 : 1;
    for (let deg = 15; deg <= 80; deg += 13) {
      for (const side of [first, -first]) {
        const off = side * deg * Math.PI / 180;
        const step = len * Math.cos(off);
        const mx = Math.cos(dir + off) * step;
        const my = Math.sin(dir + off) * step;
        if (this.blocked(world, this.x + mx, this.y + my, this.angle)) continue;
        this.shift(world, mx, my);
        // Slow down the more head-on the hit, and swing round to run along the wall
        this.speed *= 1 - Math.min(0.9, (deg / 90) * 3 * dt);
        // (backwards too: the heading turns by the same angle as the direction of travel)
        const swing = off * Math.min(1, 4 * dt);
        if (!this.blocked(world, this.x, this.y, this.angle + swing)) this.angle = wrapAngle(this.angle + swing);
        return 'slid';
      }
    }
    // In a bend of a narrow bridge the railing pushes a big vehicle aside
    if (this.broad && world.isTight?.(this.x, this.y)) {
      for (const aside of ASIDE) {
        for (const side of [first, -first]) {
          const mx = dx - (side * aside * dy) / len;
          const my = dy + (side * aside * dx) / len;
          if (this.blocked(world, this.x + mx, this.y + my, this.angle)) continue;
          this.shift(world, mx, my);
          return 'slid';
        }
      }
    }
    return false;
  }

  /**
   * ctrl: { targetAngle (radians) and throttle 0..1 for touch steering, or steer -1..1, gas and back for
   * keys; brake: boolean; reverse: boolean (the reverse button: back up, turning the front towards
   * targetAngle when given) }
   */
  update(dt, ctrl, world) {
    const spec = this.spec;
    this.bumped += dt;
    if (this.bounce > 0) this.bounce = Math.max(0, this.bounce - dt);
    if (this.slideX || this.slideY || this.spin) this.settleKnock(dt, world);
    if (world.settleLevel) this.level = world.settleLevel(this.level, this.x, this.y, spec.floats || this.afloat, !this.broad);
    if (spec.floats) this.sail(world);
    const onRoad = (world.terrainOn ? world.terrainOn(this.level, this.x, this.y) : world.terrainAt(this.x, this.y)) === TERRAIN.ROAD;
    const top = spec.maxSpeed * (this.afloat ? spec.water : onRoad ? 1 : spec.offroad) * (ctrl.speedFactor ?? 1);
    if (this.backUp > 0) this.backUp -= dt;
    if (this.goOn > 0) this.goOn -= dt;

    let steer = 0;
    let wantSpeed = 0;
    const touch = ctrl.targetAngle !== undefined && ctrl.throttle > 0.05;
    if (this.reverseButton && !ctrl.reverse) this.reversing = false; // let go of the reverse button: drive on
    this.reverseButton = !!ctrl.reverse;
    if (ctrl.reverse) {
      // Reverse button: back up; with a finger on the map, swing the front round towards it
      this.reversing = true;
      this.backUp = 0;
      steer = touch ? -Math.max(-1, Math.min(1, wrapAngle(ctrl.targetAngle - this.angle) * 2.2)) : -(ctrl.steer || 0);
      wantSpeed = -spec.reverse;
    } else if (this.backUp > 0 && (touch || ctrl.gas)) {
      // Pushed into a wall while steering away from it: back up on your own for a moment, turning the front
      // the way you want to go (like a three-point turn)
      steer = touch ? -Math.sign(wrapAngle(ctrl.targetAngle - this.angle)) : -(ctrl.steer || 0);
      wantSpeed = -spec.reverse * (touch ? Math.max(0.6, ctrl.throttle) : 1);
    } else if (touch) {
      const diff = wrapAngle(ctrl.targetAngle - this.angle);
      if (!this.pivots) {
        // Back up when the target is behind you and you are (nearly) standing still
        if (!this.reversing && Math.abs(diff) > 2.1 && this.speed < 1) this.reversing = true;
        if (this.reversing && Math.abs(diff) < 1.3) this.reversing = false;
      }
      if (this.reversing && this.goOn > 0) {
        // Something is in the way behind it: turn round with a few turns forwards and backwards
        steer = Math.sign(diff);
        wantSpeed = spec.reverse * Math.max(0.6, ctrl.throttle);
      } else if (this.reversing) {
        steer = -Math.sign(diff);
        wantSpeed = -spec.reverse * ctrl.throttle;
      } else {
        steer = Math.max(-1, Math.min(1, diff * 2.2));
        wantSpeed = top * ctrl.throttle * (Math.abs(diff) > 1.6 ? 0.45 : 1);
      }
    } else {
      this.reversing = false;
      steer = ctrl.steer || 0;
      if (ctrl.gas) wantSpeed = top;
      else if (ctrl.back) wantSpeed = this.speed > 0.5 ? 0 : -spec.reverse;
      else wantSpeed = null; // coast
    }
    this.checkHeld(dt, wantSpeed, world);

    // Speed
    if (ctrl.brake || (wantSpeed === 0 && ctrl.back)) {
      this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), spec.brake * dt);
    } else if (wantSpeed === null) {
      this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), spec.drag * dt);
    } else if (this.speed < wantSpeed) {
      this.speed = Math.min(wantSpeed, this.speed + (this.speed < 0 ? spec.brake : spec.accel) * dt);
    } else {
      this.speed = Math.max(wantSpeed, this.speed - (this.speed > 0 ? Math.max(spec.drag * 2, (this.speed - wantSpeed)) : spec.accel) * dt);
    }
    if (this.speed > top) this.speed = Math.max(top, this.speed - spec.brake * dt);

    // Turning: a car needs to roll to turn, a bike (or a robot) can turn almost on the spot
    const grip = this.pivots ? Math.max(0.55, Math.min(1, Math.abs(this.speed) / 3)) : Math.min(1, Math.abs(this.speed) / 4);
    const highSpeed = this.isBike ? 1 : 1 - 0.45 * Math.min(1, Math.max(0, (Math.abs(this.speed) - 10) / 14));
    const turn = steer * spec.turnRate * grip * highSpeed * dt * (this.speed < -0.05 ? -1 : 1);
    this.lastTurn = turn;
    this.lean += (steer * Math.min(1, Math.abs(this.speed) / 9) - this.lean) * Math.min(1, dt * 7);
    if (this.blocked(world, this.x, this.y, this.angle)) {
      // Somehow inside a wall (it should not happen, but never leave anyone stuck): get out the shortest way
      const out = this.findFree(world, this.x, this.y, this.angle, 3);
      if (out) {
        this.shift(world, out.x, out.y);
      } else {
        // Nothing free nearby: let it drive through until it is out
        this.angle = wrapAngle(this.angle + turn);
        this.shift(world, Math.cos(this.angle) * this.speed * dt, Math.sin(this.angle) * this.speed * dt);
        return;
      }
    }
    if (turn) this.tryTurn(world, turn);

    // Moving, sliding along walls when hitting something at an angle
    const dx = Math.cos(this.angle) * this.speed * dt;
    const dy = Math.sin(this.angle) * this.speed * dt;
    const moved = this.tryMove(world, dx, dy, dt);
    if (!moved) {
      if (Math.abs(this.speed) > 3) this.bumped = 0;
      this.speed = -this.speed * 0.25;
    }

    // Pressing on against a wall while steering away from it: start backing up for a moment
    const wantsAway = (touch && Math.abs(wrapAngle(ctrl.targetAngle - this.angle)) > 0.35) || (!touch && ctrl.gas && ctrl.steer);
    const pushing = !moved || (moved === 'slid' && Math.abs(this.speed) < 1.5);
    if (pushing && wantSpeed) this.caught[wantSpeed > 0 ? 'front' : 'back'] += dt;
    if (wantSpeed > 0 && !ctrl.reverse && this.backUp <= 0 && this.goOn <= 0 && pushing && wantsAway) {
      this.pressing += dt;
      if (this.pressing > 0.35) {
        this.backUp = this.pivots ? 0.6 : 0.9;
        this.pressing = 0;
      }
    } else if (wantSpeed < 0 && touch && !ctrl.reverse && this.backUp <= 0 && pushing) {
      this.pressing += dt;
      if (this.pressing > 0.35) {
        this.goOn = 0.9;
        this.pressing = 0;
      }
    } else if (moved === 'free' && Math.abs(this.speed) > 1) {
      this.pressing = 0;
    }
  }

  /** Draws this vehicle with another look, e.g. the rival in its own colour */
  drawAs(ctx, type, opts) {
    drawVehicle(ctx, type, this.x, this.y, this.angle, { ...opts, speed: this.speed, lean: this.lean, bounce: this.bounce, afloat: this.afloat, under: this.under });
  }

  draw(ctx, time) {
    drawVehicle(ctx, this.type, this.x, this.y, this.angle, { time, speed: this.speed, color: this.color, passenger: this.passenger, lean: this.lean, bounce: this.bounce, empty: this.empty, afloat: this.afloat, under: this.under, robot: this.morph, jaw: this.jaw, gulp: this.gulp, ...this.look });
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draws a vehicle centred at (x, y) facing angle; ctx is in world metres */
export function drawVehicle(ctx, type, x, y, angle, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (opts.z > 0 && !isMonster(type)) {
    // Lifted by the drone, or flying: a shadow on the ground to the south-east, and the vehicle closer to you
    ctx.save();
    ctx.translate((opts.lift || 0) * 0.3, (opts.lift || 0) * 0.3);
    ctx.rotate(angle);
    const { length, width } = SPECS[type] || SPECS.car;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    if (type === 'dragon') drawDragonShadow(ctx, opts);
    else {
      roundRect(ctx, -length / 2, -width / 2, length, width, width * 0.3);
      ctx.fill();
      if (opts.wings > 0.05) drawWings(ctx, opts, true);
    }
    ctx.restore();
    ctx.scale(1 + opts.z * 0.018, 1 + opts.z * 0.018);
  }
  ctx.rotate(angle);
  if (type === 'walker') {
    const { hop = 0, time = 0, speed = 0, stride = speed > 0.3 ? time * 11 : null } = opts;
    const up = Math.sin(hop * Math.PI);
    ctx.scale(2.1 + up * 0.7, 2.1 + up * 0.7); // larger than life
    drawWalker(ctx, { ...YOU, ...(opts.shirt && { shirt: opts.shirt, bag: opts.frame }) }, stride);
  } else if (type === 'bike' || type === 'police-bike') {
    ctx.scale(1.3, 1.3); // a little larger than life, so it is easy to spot
    drawBike(ctx, type === 'police-bike', opts);
  } else if (type === 'step') {
    ctx.scale(1.4, 1.4); // larger than life too
    drawStep(ctx, opts);
  } else if (type === 'scooter') {
    ctx.scale(1.3, 1.3);
    drawScooter(ctx, opts);
  } else if (type === 'fatbike') {
    ctx.scale(1.35, 1.35);
    drawFatbike(ctx, opts);
  } else if (type === 'ducati') {
    ctx.scale(1.35, 1.35);
    drawDucati(ctx, opts);
  } else if (type === 'racecar') drawRaceCar(ctx, opts);
  else if (type === 'dragoncar') drawDragonCar(ctx, opts);
  else if (type === 'greenwheels') drawGreenwheels(ctx, opts);
  else if (type === 'waterbus') drawWaterBus(ctx, opts);
  else if (type === 'lelievlet') drawLelievlet(ctx, { ...opts, angle });
  else if (type === 'guitarcar') drawGuitarCar(ctx, opts);
  else if (type === 'transformer') drawTransformer(ctx, opts);
  else if (type === 'dragon') drawDragon(ctx, opts);
  else if (type === 'sharktruck') drawSharkTruck(ctx, opts);
  else if (type === 'firetruck') drawFireTruck(ctx, opts);
  else if (type === 'yacht') drawYachtModel(ctx, opts);
  else if (type === 'helicopter') drawHelicopter(ctx, { time: opts.time, flying: true });
  else if (type === 'jetski') {
    ctx.scale(1.25, 1.25); // larger than life, to go with you
    drawJetSki(ctx, opts);
  }
  else if (isMonster(type)) drawMonster(ctx, { ...opts, angle, race: type === 'racemonster' });
  else {
    if (opts.squash) {
      // Driven over by the monster truck: flat as a pancake for a moment, then it pops back up
      ctx.scale(1 + 0.12 * opts.squash, 1 + 0.35 * opts.squash);
    }
    if (type === 'lamborghini') drawLamborghini(ctx, opts);
    else drawCar(ctx, type, opts);
    if (opts.squash) drawDizzy(ctx, opts.time || 0, opts.squash);
  }
  ctx.restore();
}

function drawBike(ctx, police, { time = 0, speed = 0, shirt = '#f28c28', helmet = '#ffd23f', frame = '#d23c2c', empty = false }) {
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0.15, 0.15, 1.0, 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (police) {
    // Police scooter: white with blue and orange stripes
    roundRect(ctx, -0.95, -0.36, 1.9, 0.72, 0.3);
    ctx.fillStyle = '#f4f6f8';
    ctx.fill();
    ctx.fillStyle = '#1f4fa8';
    ctx.fillRect(-0.6, -0.36, 0.25, 0.72);
    ctx.fillStyle = '#f08a24';
    ctx.fillRect(-0.3, -0.36, 0.12, 0.72);
  } else {
    // Wheels and frame
    ctx.fillStyle = '#222';
    ctx.fillRect(0.45, -0.06, 0.5, 0.12);
    ctx.fillRect(-0.95, -0.06, 0.5, 0.12);
    ctx.fillStyle = frame;
    ctx.fillRect(-0.5, -0.05, 1.0, 0.1);
    ctx.fillStyle = '#333';
    ctx.fillRect(0.5, -0.32, 0.08, 0.64); // handlebar
  }
  if (empty) {
    ctx.fillRect(-0.5, -0.12, 0.3, 0.24); // saddle
    return;
  }
  // Rider: pedalling legs, body and helmet
  const pedal = Math.sin(time * Math.max(2, Math.abs(speed) * 2.2)) * 0.15;
  ctx.fillStyle = police ? '#1d2c4c' : '#2d5fa8';
  ctx.fillRect(0.05 + pedal, 0.12, 0.35, 0.1);
  ctx.fillRect(0.05 - pedal, -0.22, 0.35, 0.1);
  ctx.beginPath();
  ctx.ellipse(-0.05, 0, 0.28, 0.36, 0, 0, Math.PI * 2);
  ctx.fillStyle = police ? '#f2d43a' : shirt;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0.1, 0, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = police ? '#ffffff' : helmet;
  ctx.fill();
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 0.04;
  ctx.stroke();
  if (police) {
    const on = Math.floor(time * 6) % 2 === 0;
    ctx.fillStyle = on ? '#2f7bff' : '#9cc2ff';
    ctx.beginPath();
    ctx.arc(-0.75, 0, 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Little stars circling over a car that was just driven over */
function drawDizzy(ctx, time, k) {
  ctx.globalAlpha = Math.min(1, k * 2);
  ctx.fillStyle = '#ffe14a';
  ctx.strokeStyle = '#2a2230';
  ctx.lineWidth = 0.08;
  for (let i = 0; i < 3; i++) {
    const a = time * 5 + (i * Math.PI * 2) / 3;
    const x = Math.cos(a) * 1.3;
    const y = Math.sin(a) * 0.8;
    ctx.beginPath();
    for (let j = 0; j < 10; j++) {
      const r = j % 2 ? 0.16 : 0.38;
      const t = (j * Math.PI) / 5 - Math.PI / 2;
      ctx.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Race car from the garage: low and pointy, with wings front and back */
function drawRaceCar(ctx, { speed = 0, color = '#e2231a' }) {
  const ink = '#2a2230';
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, -2.05, -0.75, 4.6, 1.75, 0.5);
  ctx.fill();
  // Wheels, wide and sticking out
  ctx.fillStyle = '#1a1a1a';
  for (const [u, w] of [[1.35, 0.75], [-1.35, 0.9]]) {
    ctx.fillRect(u - w / 2, -1.02, w, 0.34);
    ctx.fillRect(u - w / 2, 0.68, w, 0.34);
  }
  // Rear wing and front wing
  ctx.fillStyle = '#1d1d24';
  roundRect(ctx, -2.3, -1.0, 0.45, 2.0, 0.12);
  ctx.fill();
  roundRect(ctx, 1.95, -0.95, 0.35, 1.9, 0.12);
  ctx.fill();
  // Body: wide at the back, pointy nose
  ctx.beginPath();
  ctx.moveTo(-2.0, -0.75);
  ctx.lineTo(0.4, -0.72);
  ctx.quadraticCurveTo(1.6, -0.55, 2.3, -0.18);
  ctx.lineTo(2.3, 0.18);
  ctx.quadraticCurveTo(1.6, 0.55, 0.4, 0.72);
  ctx.lineTo(-2.0, 0.75);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 0.14;
  ctx.stroke();
  // White racing stripes
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-2.0, -0.28, 4.1, 0.16);
  ctx.fillRect(-2.0, 0.12, 4.1, 0.16);
  // Cockpit with the driver's helmet
  roundRect(ctx, -0.75, -0.42, 1.05, 0.84, 0.3);
  ctx.fillStyle = 'rgba(25,40,60,0.9)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-0.3, 0, 0.3, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
  ctx.lineWidth = 0.06;
  ctx.stroke();
  // Number on the back
  ctx.beginPath();
  ctx.arc(-1.45, 0, 0.36, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.save();
  ctx.translate(-1.45, 0);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = ink;
  ctx.font = 'bold 0.55px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('1', 0, 0.03);
  ctx.restore();
  // Brake lights
  ctx.fillStyle = speed < 0.3 ? '#ff3020' : '#8a1a14';
  ctx.fillRect(-2.3, -0.3, 0.12, 0.6);
}

/**
 * Monster truck from the garage: huge wheels and a body up high, bouncing after driving over a car.
 * With wings (0 folded to 1 spread; undefined: none) it can be at height z, lift metres above what is below
 * it; bank and pitch (0 to 1) tilt it in a bend and in a fall.
 */
function drawMonster(ctx, opts) {
  const { time = 0, speed = 0, bounce = 0, race = false, color = race ? '#e2231a' : '#7b3fe4', wings, z = 0, lift = 0, pitch = 0, angle = 0 } = opts;
  const ink = '#2a2230';
  const hop = bounce > 0 ? Math.sin((bounce / 0.5) * Math.PI) : 0;
  ctx.save();
  if (lift > 0) {
    // High up: the shadow falls to the south-east, however the truck is turned
    ctx.rotate(-angle);
    ctx.translate(lift * 0.3, lift * 0.3);
    ctx.rotate(angle);
  }
  ctx.fillStyle = `rgba(0,0,0,${0.3 - Math.min(0.1, lift * 0.005)})`;
  roundRect(ctx, -2.5 + 0.4 + hop * 0.5, -1.45 + 0.4 + hop * 0.5, 5.2, 2.9, 0.7);
  ctx.fill();
  if (wings > 0.05) drawWings(ctx, opts, true);
  ctx.restore();
  // Closer to you when it is higher; nose down and wobbling in a fall
  const size = 1 + z * 0.018;
  ctx.scale(size * (1 - 0.28 * pitch), size);
  if (pitch > 0) ctx.rotate(Math.sin(time * 16) * 0.12 * pitch);
  // Big knobbly tyres, turning as it drives
  const roll = (time * speed * 0.8) % 0.5;
  for (const u of [1.65, -1.65]) {
    for (const v of [-1.05, 1.05]) {
      roundRect(ctx, u - 0.75, v - 0.42, 1.5, 0.84, 0.25);
      ctx.fillStyle = '#1a1a1a';
      ctx.fill();
      ctx.fillStyle = '#444';
      for (let t = -0.75 + roll; t < 0.75; t += 0.5) ctx.fillRect(u + t, v - 0.42, 0.14, 0.84);
    }
  }
  ctx.save();
  ctx.scale(1 + hop * 0.12, 1 + hop * 0.12);
  if (wings !== undefined) drawWings(ctx, opts);
  // Body
  roundRect(ctx, -2.3, -0.95, 4.6, 1.9, 0.45);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 0.16;
  ctx.stroke();
  if (race) {
    // Racing stripes, a pointed nose with a wing, and a big spoiler
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-2.2, -0.34, 4.4, 0.2);
    ctx.fillRect(-2.2, 0.14, 4.4, 0.2);
    ctx.fillStyle = '#1d1d24';
    roundRect(ctx, 2.15, -1.05, 0.42, 2.1, 0.14);
    ctx.fill();
    roundRect(ctx, -2.75, -1.25, 0.55, 2.5, 0.14);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 10; i++) ctx.fillRect(-2.72 + (i % 2) * 0.24, -1.2 + i * 0.24, 0.24, 0.24);
  }
  // Yellow lightning flash along each side
  ctx.fillStyle = '#ffd23f';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-1.9, side * 0.85);
    ctx.lineTo(-0.2, side * 0.55);
    ctx.lineTo(-0.4, side * 0.75);
    ctx.lineTo(1.6, side * 0.5);
    ctx.lineTo(0.1, side * 0.8);
    ctx.lineTo(0.3, side * 0.62);
    ctx.closePath();
    ctx.fill();
  }
  // Cab roof with windscreen, roll bar and lights on top
  roundRect(ctx, -0.6, -0.72, 1.7, 1.44, 0.3);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(25,40,60,0.85)';
  roundRect(ctx, 0.75, -0.6, 0.3, 1.2, 0.1);
  ctx.fill();
  ctx.fillStyle = '#333';
  ctx.fillRect(-1.0, -0.85, 0.18, 1.7);
  ctx.fillStyle = '#fff6c0';
  for (const v of [-0.6, -0.2, 0.2, 0.6]) {
    ctx.beginPath();
    ctx.arc(-0.91, v, 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  // Headlights and brake lights
  ctx.fillStyle = '#fff6c0';
  ctx.fillRect(2.15, -0.8, 0.15, 0.4);
  ctx.fillRect(2.15, 0.4, 0.15, 0.4);
  ctx.fillStyle = speed < 0.3 ? '#ff3020' : '#8a1a14';
  ctx.fillRect(-2.3, -0.8, 0.12, 0.4);
  ctx.fillRect(-2.3, 0.4, 0.12, 0.4);
  ctx.restore();
}

/** Open sunroof: you on the left, your sister (with pigtails) on the right */
export function drawFamily(ctx) {
  ctx.fillStyle = 'rgba(25,40,60,0.85)';
  roundRect(ctx, -0.75, -0.72, 1.3, 1.44, 0.2);
  ctx.fill();
  const head = (v, hair, skin) => {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(-0.1, v, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0.02, v, 0.2, 0, Math.PI * 2);
    ctx.fill();
  };
  head(-0.36, '#6b4226', '#f2c79b');
  ctx.fillStyle = '#e8b04a';
  for (const dv of [-0.3, 0.3]) {
    ctx.beginPath();
    ctx.arc(-0.2, 0.36 + dv, 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  head(0.36, '#e8b04a', '#f6d2ad');
}

function drawCar(ctx, type, { time = 0, color = '#c33', speed = 0, passenger = false }) {
  const police = type === 'police-car';
  const player = type === 'car';
  const van = type === 'van';
  const bus = type === 'bus';
  const L = bus ? 11 : van ? 5.2 : police ? 4.6 : 4.3;
  const W = bus ? 2.5 : van ? 2.0 : 1.85;
  const body = player ? '#f7c948' : police ? '#f4f6f8' : color;

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, -L / 2 + 0.25, -W / 2 + 0.25, L, W, 0.5);
  ctx.fill();
  // Wheels
  ctx.fillStyle = '#1a1a1a';
  for (const u of [L * 0.3, -L * 0.3]) {
    ctx.fillRect(u - 0.35, -W / 2 - 0.08, 0.7, 0.2);
    ctx.fillRect(u - 0.35, W / 2 - 0.12, 0.7, 0.2);
  }
  roundRect(ctx, -L / 2, -W / 2, L, W, bus ? 0.4 : 0.55);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = '#2a2230'; // cartoon ink, like the map
  ctx.lineWidth = 0.16;
  ctx.stroke();

  if (player) {
    // Cheese holes on the Gouda car
    ctx.fillStyle = '#d9a62e';
    for (const [hx, hy, hr] of [[-1.3, -0.4, 0.22], [-0.6, 0.45, 0.16], [1.3, 0.35, 0.15], [-1.7, 0.4, 0.12]]) {
      ctx.beginPath();
      ctx.arc(hx, hy, hr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (police) {
    // Dutch police livery: blue and orange bands
    ctx.fillStyle = '#1f4fa8';
    ctx.fillRect(-0.6, -W / 2, 0.55, W);
    ctx.fillStyle = '#f08a24';
    ctx.fillRect(-0.05, -W / 2, 0.22, W);
  }
  if (bus) {
    ctx.fillStyle = 'rgba(25,40,60,0.75)';
    ctx.fillRect(L / 2 - 1.0, -W / 2 + 0.2, 0.7, W - 0.4);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-L / 2 + 0.6, -0.5, L - 2, 1);
  } else {
    // Windscreen and rear window
    ctx.fillStyle = 'rgba(25,40,60,0.8)';
    roundRect(ctx, L * 0.12, -W / 2 + 0.18, L * 0.18, W - 0.36, 0.15);
    ctx.fill();
    roundRect(ctx, -L * 0.36, -W / 2 + 0.22, L * 0.12, W - 0.44, 0.12);
    ctx.fill();
    if (van) {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(-L / 2 + 0.2, -W / 2 + 0.2, L * 0.5, W - 0.4);
    }
  }
  if (player && passenger) drawFamily(ctx);
  // Headlights and brake lights
  ctx.fillStyle = '#fff6c0';
  ctx.fillRect(L / 2 - 0.15, -W / 2 + 0.2, 0.15, 0.35);
  ctx.fillRect(L / 2 - 0.15, W / 2 - 0.55, 0.15, 0.35);
  ctx.fillStyle = speed < 0.3 ? '#ff3020' : '#8a1a14';
  ctx.fillRect(-L / 2, -W / 2 + 0.2, 0.12, 0.35);
  ctx.fillRect(-L / 2, W / 2 - 0.55, 0.12, 0.35);
  if (police) {
    const on = Math.floor(time * 6) % 2 === 0;
    ctx.fillStyle = on ? '#2f7bff' : '#123a8a';
    ctx.fillRect(-0.3, -0.75, 0.45, 0.6);
    ctx.fillStyle = on ? '#123a8a' : '#2f7bff';
    ctx.fillRect(-0.3, 0.15, 0.45, 0.6);
    if (on) {
      ctx.fillStyle = 'rgba(80,140,255,0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
