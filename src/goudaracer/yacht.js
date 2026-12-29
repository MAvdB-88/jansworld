/**
 * The superyacht from the garage: only for show, and the most expensive thing there is. It lies in the nearest of its
 * harbours (HARBOURS) and sails over all the water of Gouda, because its hull is as soft as a water balloon (yachtHull.js):
 * through narrow canals and under every bridge. Inside it is in yachtInside.js.
 */

import { Boat, JetSki } from './boats.js';
import { Hull } from './yachtHull.js';
import { drawYacht, PAD } from './yachtLook.js';
import { canFloat } from './water.js';

// Wide water in every part of town, all of it connected
const HARBOURS = [[1508, 1017], [-1014, 1498], [1309, -1388], [-2208, -493], [314, 1283], [-1345, 363], [-3340, -2100]];
const BOARD = 11; // metres from its side to get on board again

/** How far the water goes from a point in this direction */
function room(world, x, y, a, max) {
  let d = 2;
  while (d < max && canFloat(world, x + Math.cos(a) * d, y + Math.sin(a) * d)) d += 2;
  return d - 2;
}

/** The harbour nearest to (x, y): the middle of the water there, and the way it goes */
export function harbour(world, x, y) {
  const [hx, hy] = HARBOURS.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - y) < Math.hypot(a[0] - x, a[1] - y) ? b : a));
  let best = null;
  for (let i = -5; i <= 5; i++) {
    for (let j = -5; j <= 5; j++) {
      const px = hx + i * 8;
      const py = hy + j * 8;
      if (!canFloat(world, px, py)) continue;
      const free = Array.from({ length: 12 }, (_, k) => room(world, px, py, (k * Math.PI) / 6, 120));
      const wide = Math.min(...free);
      const long = [0, 1, 2, 3, 4, 5].map((k) => Math.min(free[k], 100) + Math.min(free[k + 6], 100));
      const k = long.indexOf(Math.max(...long));
      const score = Math.min(wide, 14) * 6 + long[k];
      if (!best || score > best.score) best = { score, x: px, y: py, angle: ((free[k] >= free[k + 6] ? k : k + 6) * Math.PI) / 6 };
    }
  }
  return best;
}

/** From the bow back through the water, for the hull to lie along */
function wayBack(world, x, y, angle) {
  const trail = [[x, y]];
  let dir = angle + Math.PI;
  for (let i = 0; i < 100; i++) {
    let best = -1;
    let turn = 0;
    for (let o = -0.6; o <= 0.61; o += 0.15) {
      const score = room(world, x, y, dir + o, 24) - Math.abs(o) * 6;
      if (score > best) [best, turn] = [score, o];
    }
    if (best <= 0) break;
    dir += turn * 0.5;
    const nx = x + Math.cos(dir);
    const ny = y + Math.sin(dir);
    if (!canFloat(world, nx, ny)) break;
    [x, y] = [nx, ny];
    trail.push([x, y]);
  }
  if (trail.length < 2) trail.push([x + Math.cos(dir), y + Math.sin(dir)]);
  return trail;
}

export class Yacht extends Boat {
  constructor(world, x, y, angle) {
    super('yacht', x, y, angle);
    this.world = world;
    this.hull = new Hull(wayBack(world, x, y, angle), world);
    this.jetski = true; // is the jet ski on board
    this.helicopter = true; // and the helicopter
  }

  /** In the harbour nearest to (x, y) */
  static launch(world, x, y) {
    const spot = harbour(world, x, y);
    return new Yacht(world, spot.x, spot.y, spot.angle);
  }

  /** What the camera looks at: not the bow, but the ship */
  get focus() {
    const [x, y] = this.hull.at(20, 0);
    return { x, y };
  }

  update(dt, ctrl, world) {
    super.update(dt, ctrl, world);
    this.settle(dt);
  }

  /** The soft hull goes on wobbling, also when nobody steers */
  settle(dt) {
    this.hull.update(dt, this, this.world);
  }

  distanceTo({ x, y }) {
    return this.hull.distance(x, y);
  }

  inReach(who) {
    return this.distanceTo(who) < BOARD;
  }

  /** The middle of the helipad, and which way the ship points there */
  get pad() {
    const [x, y] = this.hull.at(PAD, 0);
    return { x, y, angle: this.hull.frameAt(PAD).angle };
  }

  /** Along the whole ship, closest to it first */
  landings() {
    const out = [];
    for (const d of [1.2, 2.5, 4, 6, 8]) {
      for (const a of this.hull.slices) {
        for (const [side, w] of [[-1, a.left], [1, a.right]]) out.push([a.x + a.nx * side * (w + d), a.y + a.ny * side * (w + d)]);
      }
    }
    return out;
  }

  /** Puts the jet ski in the water next to the stern; null when there is no room */
  launchJetSki() {
    const { hull, world } = this;
    for (const d of [2.2, 3.2, 4.5, 6]) {
      for (const [s, side] of [[62, 0], [58, 1], [58, -1], [48, 1], [48, -1], [30, 1], [30, -1], [12, 1], [12, -1]]) {
        const { angle } = hull.frameAt(s);
        const a = hull.slices[Math.min(hull.slices.length - 1, Math.round(s / 2))];
        const out = side < 0 ? a.left + d : a.right + d;
        const x = side ? a.x + a.nx * side * out : a.x - Math.cos(angle) * d;
        const y = side ? a.y + a.ny * side * out : a.y - Math.sin(angle) * d;
        const ski = new JetSki(x, y, side ? angle : angle + Math.PI, this);
        if (ski.blocked(world, x, y, ski.angle)) continue;
        this.jetski = false;
        return ski;
      }
    }
    return null;
  }

  draw(ctx, time) {
    drawYacht(ctx, this.hull, { time, speed: this.speed, jetski: this.jetski, helicopter: this.helicopter });
  }
}

/** The yachts of friends who sail along: only where they are is known, the rest of the ship follows here */
export class FriendYachts {
  constructor() {
    this.hulls = new Map(); // player id -> { hull, t }
  }

  draw(ctx, id, pose, time, world) {
    let mine = this.hulls.get(id);
    const [bow] = mine ? mine.hull.trail : [null];
    if (!mine || Math.hypot(bow[0] - pose.x, bow[1] - pose.y) > 30) {
      mine = { hull: new Hull(wayBack(world, pose.x, pose.y, pose.angle), world), t: time };
      this.hulls.set(id, mine);
    }
    const dt = Math.min(0.05, time - mine.t);
    if (dt > 0) mine.hull.update(dt, pose, world);
    mine.t = time;
    drawYacht(ctx, mine.hull, { time, speed: pose.speed, flag: '#2f7bff' });
  }
}
