/**
 * The hull of the superyacht. Where there is room it is stiff, like a real one: straight, and it turns as a whole. Only
 * where that does not fit, and to turn around, it gets as soft as a water balloon: the bow goes where you steer and the rest
 * follows it through the water. Where the water is narrow the hull is squeezed, and what does not fit there makes it longer
 * and thicker everywhere else, with a wobble.
 *
 * It is a row of slices across the ship. A point on the ship is given as (s, side): metres behind the tip of the bow, and
 * metres to starboard on a yacht that is not squeezed. at() says where that point is on the map now.
 */

import { TERRAIN } from './render.js';
import { canFloat } from './water.js';

export const LENGTH = 62; // metres, as long as a real one
export const BEAM = 11;

const SLICE = 2; // metres between the slices
const COUNT = LENGTH / SLICE + 1;
const NOSE = 2.4; // metres from the tip to the middle of the part that is steered
const SPARE = 40; // metres of its way it remembers behind the stern, for backing up
const LOOK = 0.55; // metres per step, looking for the bank
const REACH = BEAM * 0.8; // metres to look to each side
const FREE = 0.3; // metres to stay away from the bank
const STIFF = 1.3; // how fast it gets straight again (per second)
const SPRING = 70;
const SIDEWAYS = 45; // a wobble goes on to the slices next to it
const DAMPING = 4.5;
const PIVOT = 22; // metres behind the bow: the point that a stiff ship turns around
export const DRIFT = 0.5; // how far you can steer away from where a stiff ship points (radians)
const SOFTEN = 5; // how fast it gets soft (per second)
const STIFFEN = 2;
const UNBEND = 2.5; // how fast the bends go out of it when it gets stiff
const PUSH = 6; // how fast a stiff ship is pushed away from the bank
const SQUASH = 3; // metres it may be over the bank before it has to get soft

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Half the width of the yacht, s metres behind the tip, when nothing squeezes it */
export function halfWidth(s) {
  const k = s / LENGTH;
  const bow = k < 0.34 ? Math.sin((k / 0.34) * (Math.PI / 2)) ** 0.75 : 1;
  const stern = k > 0.9 ? 1 - 1.6 * (k - 0.9) : 1;
  return Math.max(0.12, (BEAM / 2) * bow * stern);
}

const DESIGN = Array.from({ length: COUNT }, (_, i) => halfWidth(i * SLICE));
const FULL = DESIGN.reduce((a, w) => a + w, 0);

export class Hull {
  /** trail: the way it came, as points [x, y] about a metre apart, from the bow back; world: where the banks are, or null */
  constructor(trail, world = null) {
    this.trail = trail;
    this.bulge = 1; // thicker where there is room
    this.stretch = 1; // and longer
    this.turn = 0; // which slices look for the bank this time
    this.rigid = true; // does it want to be stiff
    this.stiff = 1; // and how stiff is it now: 0 (soft) to 1
    this.turning = false; // soft to turn around
    this.straight = false; // are all the bends out of it
    this.wait = 0; // seconds until it looks again whether it fits
    this.roomy = 0; // how long there has been room to be stiff
    this.nudge = 0; // radians the bank turns a stiff ship
    this.held = 0; // seconds that the bank has kept it from turning
    this.push = 0; // metres to starboard that the bank pushes the bow
    this.last = null; // where the bow was
    this.slices = DESIGN.map((design) => ({
      x: 0, y: 0, nx: 0, ny: 1, design, left: design, right: design, vl: 0, vr: 0, freeLeft: REACH, freeRight: REACH, under: false
    }));
    let s = 0;
    for (const slice of this.slices) {
      const p = this.trailAt(Math.max(0, s - NOSE));
      slice.x = p[0];
      slice.y = p[1];
      s += SLICE;
    }
    const [a, b] = this.slices;
    const second = this.slices[2];
    const d = Math.hypot(b.x - second.x, b.y - second.y) || 1;
    a.x = b.x + ((b.x - second.x) / d) * SLICE;
    a.y = b.y + ((b.y - second.y) / d) * SLICE;
    this.setNormals();
    if (!world) return;
    const angle = this.heading;
    const [x, y] = trail[0];
    this.rigid = this.fits(world, x, y, angle, 1);
    this.stiff = this.rigid ? 1 : 0;
    if (this.rigid) this.lieStraight(x, y, angle);
    for (let i = 0; i < 3; i++) this.lookAround(world);
    // At rest from the start
    for (const slice of this.slices) {
      slice.left = Math.min(slice.design, slice.freeLeft);
      slice.right = Math.min(slice.design, slice.freeRight);
    }
  }

  /** Which way the ship points as a whole */
  get heading() {
    const a = this.slices[0];
    const b = this.slices[COUNT - 1];
    return Math.atan2(a.y - b.y, a.x - b.x);
  }

  lieStraight(x, y, angle) {
    this.slices.forEach((slice, i) => {
      slice.x = x + Math.cos(angle) * (NOSE - i * SLICE);
      slice.y = y + Math.sin(angle) * (NOSE - i * SLICE);
    });
    this.straight = true;
    this.setNormals();
  }

  /** Is there room for the whole ship when it is straight, with the bow at (x, y)? spare: metres of water to have left */
  fits(world, x, y, angle, spare) {
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    for (let i = 0; i < COUNT; i++) {
      const at = { x: x + ny * (NOSE - i * SLICE), y: y - nx * (NOSE - i * SLICE), nx, ny };
      // The tip itself may touch the bank
      if (i && !canFloat(world, at.x, at.y)) return false;
      if (i < 2 || i % 2) continue;
      const left = this.look(world, at, -1);
      const right = this.look(world, at, 1);
      const w = DESIGN[i];
      if (left + right < 2 * w + spare || Math.min(left, right) < w - SQUASH + spare) return false;
    }
    return true;
  }

  /** Stiff or soft? around: does the one who steers want to turn around */
  choose(dt, bow, world, around) {
    const off = wrap(bow.angle - this.heading);
    const drift = Math.abs(off);
    this.held = this.rigid && drift > 0.4 && this.nudge * off < 0 ? this.held + dt : 0;
    if (around || drift > DRIFT + 0.15 || this.held > 0.6) this.turning = true;
    else if (drift < 0.35) this.turning = false;
    this.wait -= dt;
    if (this.turning) {
      this.roomy = 0;
      this.soften(bow, world);
    } else if (this.wait <= 0) {
      this.wait = 0.1;
      if (!this.fits(world, bow.x, bow.y, this.heading, this.rigid ? 0 : 1)) {
        this.roomy = 0;
        this.soften(bow, world);
      } else if (!this.rigid && (this.roomy += 0.1) > 0.35) {
        this.rigid = true;
      }
    }
    this.stiff = clamp(this.stiff + (this.rigid ? STIFFEN : -SOFTEN) * dt, 0, 1);
  }

  /** From now on it follows the bow. A stiff ship did not lie along the way the bow went, so that way starts again here */
  soften(bow, world) {
    if (!this.rigid) return;
    this.rigid = false;
    if (!this.straight) return;
    this.straight = false;
    const trail = [[bow.x, bow.y]];
    const c = Math.cos(this.heading);
    const s = Math.sin(this.heading);
    for (let d = 1; d < LENGTH + SPARE; d++) {
      const x = bow.x - c * d;
      const y = bow.y - s * d;
      if (canFloat(world, x, y)) trail.push([x, y]);
      else if (d > LENGTH) break;
    }
    if (trail.length > 1) this.trail = trail;
  }

  /** The point this many metres back along the way it came */
  trailAt(metres) {
    const { trail } = this;
    for (let i = 1; i < trail.length; i++) {
      const [ax, ay] = trail[i - 1];
      const [bx, by] = trail[i];
      const d = Math.hypot(bx - ax, by - ay);
      if (metres <= d && d) return [mix(ax, bx, metres / d), mix(ay, by, metres / d)];
      metres -= d;
    }
    return trail[trail.length - 1];
  }

  /** bow: { x, y, angle } of the part that is steered; around: is it turning around */
  update(dt, bow, world, around = false) {
    this.remember(bow);
    this.choose(dt, bow, world, around);
    this.follow(dt, bow, world);
    this.setNormals();
    this.lookAround(world);
    this.squeeze(dt, world);
    this.keepOff(dt);
  }

  /** The bank pushes a stiff ship away as a whole: the front at the bow, the rest by turning it */
  keepOff(dt) {
    let front = 0;
    let rest = 0;
    this.slices.forEach(({ design, freeLeft, freeRight }, i) => {
      const over = Math.max(0, design - freeLeft) - Math.max(0, design - freeRight);
      const s = i * SLICE - NOSE;
      if (s < 18) {
        if (Math.abs(over) > Math.abs(front)) front = over;
      } else if (Math.abs(over / s) > Math.abs(rest)) rest = over / s;
    });
    const k = this.rigid ? this.stiff * Math.min(1, dt * PUSH) : 0;
    this.push = front * k;
    this.nudge = -rest * k;
  }

  remember({ x, y }) {
    const { trail } = this;
    // Backing up: along the same way
    while (trail.length > 2 && Math.hypot(x - trail[1][0], y - trail[1][1]) < Math.hypot(trail[0][0] - trail[1][0], trail[0][1] - trail[1][1])) trail.shift();
    if (Math.hypot(x - trail[0][0], y - trail[0][1]) > 1) trail.unshift([x, y]);
    let left = LENGTH * 1.4 + SPARE;
    for (let i = 1; i < trail.length; i++) {
      left -= Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]);
      if (left < 0) {
        trail.length = i + 1;
        break;
      }
    }
  }

  /**
   * Soft: every slice is drawn along by the one in front of it, straight when there is water, else the way the bow went.
   * Stiff: they all turn together, and the bends that are left go out of it.
   */
  follow(dt, bow, world) {
    const { slices, stiff } = this;
    const before = this.heading;
    const drift = wrap(bow.angle - before);
    const way = this.last ? Math.abs((bow.x - this.last.x) * Math.cos(bow.angle) + (bow.y - this.last.y) * Math.sin(bow.angle)) : 0;
    this.last = { x: bow.x, y: bow.y };
    const heading = before + (Math.min(way, 2) * Math.sin(drift)) / PIVOT + this.nudge;
    const unbend = Math.exp(-dt * UNBEND);
    const bends = slices.map((a, i) => (i ? wrap(Math.atan2(slices[i - 1].y - a.y, slices[i - 1].x - a.x) - before) * unbend : 0));
    if (stiff === 1 && bends.every((b) => Math.abs(b) < 0.02)) {
      this.straight = true;
      bends.fill(0);
    }
    const nose = bow.angle - wrap(bow.angle - heading) * stiff;
    const c = Math.cos(nose);
    const s = Math.sin(nose);
    slices[0].x = bow.x + c * NOSE;
    slices[0].y = bow.y + s * NOSE;
    const step = SLICE * this.stretch;
    const straight = 1 - Math.exp(-dt * STIFF);
    let bx = -c; // the way back from the slice before
    let by = -s;
    for (let i = 1; i < slices.length; i++) {
      const front = slices[i - 1];
      const slice = slices[i];
      let dx = slice.x - front.x;
      let dy = slice.y - front.y;
      let d = Math.hypot(dx, dy) || 1;
      const pull = i === 1 ? 1 : straight;
      dx = mix(dx / d, bx, pull);
      dy = mix(dy / d, by, pull);
      d = Math.hypot(dx, dy);
      if (d < 0.05) [dx, dy, d] = [bx, by, 1];
      if (stiff) {
        dx = mix(dx / d, -Math.cos(heading + bends[i]), stiff);
        dy = mix(dy / d, -Math.sin(heading + bends[i]), stiff);
        d = Math.hypot(dx, dy) || 1;
      }
      let x = front.x + (dx / d) * step;
      let y = front.y + (dy / d) * step;
      if (i > 1 && !this.rigid && !this.clear(world, front, x, y)) {
        const [tx, ty] = this.trailAt(i * step - NOSE);
        const [x0, y0] = [x, y];
        for (const k of [0.04, 0.1, 0.2, 0.4, 0.7, 1]) {
          x = mix(x0, tx, k);
          y = mix(y0, ty, k);
          if (this.clear(world, front, x, y)) break;
        }
      }
      slice.x = x;
      slice.y = y;
      d = Math.hypot(x - front.x, y - front.y) || 1;
      bx = (x - front.x) / d;
      by = (y - front.y) / d;
    }
  }

  clear(world, from, x, y) {
    return canFloat(world, x, y) && canFloat(world, (from.x + x) / 2, (from.y + y) / 2);
  }

  /** Which way is starboard, for every slice */
  setNormals() {
    const { slices } = this;
    for (let i = 0; i < slices.length; i++) {
      const a = slices[Math.max(0, i - 1)];
      const b = slices[Math.min(slices.length - 1, i + 1)];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      slices[i].nx = -(a.y - b.y) / d;
      slices[i].ny = (a.x - b.x) / d;
    }
  }

  /** How far away the banks are; a third of the slices every time, that is enough */
  lookAround(world) {
    this.turn = (this.turn + 1) % 3;
    for (let i = this.turn; i < this.slices.length; i += 3) {
      const slice = this.slices[i];
      slice.freeLeft = this.look(world, slice, -1);
      slice.freeRight = this.look(world, slice, 1);
      slice.under = world.terrainAt(slice.x, slice.y) !== TERRAIN.WATER;
    }
  }

  look(world, { x, y, nx, ny }, side) {
    let d = LOOK;
    while (d < REACH && canFloat(world, x + nx * side * d, y + ny * side * d)) d += LOOK;
    return Math.max(0.15, d - LOOK / 2 - FREE);
  }

  squeeze(dt, world) {
    const { slices, stiff } = this;
    const touch = FREE * stiff; // a stiff ship lies right against the bank before it is squeezed
    // To the middle of narrow water
    for (let i = 2; i < slices.length && !this.rigid; i++) {
      const a = slices[i];
      if (Math.min(a.freeLeft, a.freeRight) >= a.design) continue;
      const shift = clamp((a.freeRight - a.freeLeft) / 2, -2, 2) * Math.min(1, dt * 2);
      if (!canFloat(world, a.x + a.nx * shift, a.y + a.ny * shift)) continue;
      a.x += a.nx * shift;
      a.y += a.ny * shift;
      a.freeLeft += shift;
      a.freeRight -= shift;
    }
    let lost = 0;
    for (const { design, freeLeft, freeRight } of slices) lost += (Math.max(0, design - freeLeft - touch) + Math.max(0, design - freeRight - touch)) / 2;
    lost /= FULL;
    const ease = Math.min(1, dt * 2.5);
    this.bulge += (1 + Math.min(0.4, lost * 0.9) - this.bulge) * ease;
    this.stretch += (1 + Math.min(0.35, lost * 0.5) - this.stretch) * ease;
    for (const [w, v, free] of [['left', 'vl', 'freeLeft'], ['right', 'vr', 'freeRight']]) {
      const before = slices.map((a) => a[w] / a.design);
      slices.forEach((a, i) => {
        const want = Math.min(this.bulge, (a[free] + touch) / a.design);
        const beside = (before[i - 1] ?? before[i]) + (before[i + 1] ?? before[i]) - 2 * before[i];
        a[v] += (SPRING * (want - before[i]) + SIDEWAYS * beside - (DAMPING + 10 * stiff) * a[v]) * dt;
        a[v] = clamp(a[v], -6, 6);
        // It may wobble over the edge a little, no more
        a[w] = clamp(before[i] + a[v] * dt, 0.03, Math.min(1.6, (a[free] + FREE) / a.design)) * a.design;
      });
    }
  }

  /** Where the point (s, side) of the ship is now: [x, y] */
  at(s, side) {
    const t = clamp(s / SLICE, 0, COUNT - 1.0001);
    const i = Math.floor(t);
    const k = t - i;
    const a = this.slices[i];
    const b = this.slices[i + 1];
    const w = side < 0 ? 'left' : 'right';
    const out = side * mix(a[w] / a.design, b[w] / b.design, k);
    return [mix(a.x, b.x, k) + mix(a.nx, b.nx, k) * out, mix(a.y, b.y, k) + mix(a.ny, b.ny, k) * out];
  }

  /** ... and which way the ship points there, and how much it is squeezed or swollen */
  frameAt(s) {
    const a = this.slices[clamp(Math.round(s / SLICE), 0, COUNT - 1)];
    return { angle: Math.atan2(-a.nx, a.ny), size: clamp((a.left + a.right) / (2 * a.design), 0.25, 1.3) };
  }

  /** Metres from a point to the side of the ship; 0 or less when it is on it */
  distance(x, y) {
    let best = Infinity;
    for (const a of this.slices) best = Math.min(best, Math.hypot(a.x - x, a.y - y) - Math.max(a.left, a.right, 1));
    return best;
  }
}

/** A yacht that lies still in a straight line, with its tip at (0, 0) and pointing to +x: for the model in the garage */
export function straightHull() {
  const trail = [];
  for (let i = 0; i <= LENGTH; i++) trail.push([-NOSE - i, 0]);
  return new Hull(trail);
}
