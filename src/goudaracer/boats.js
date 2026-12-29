/**
 * What the superyacht (yacht.js) and its jet ski share: the arcade physics of vehicle.js, but only water is free for them,
 * and what is under a bridge. (The lelievlet has physics of its own, for the wind: lelievlet.js.)
 */

import { Vehicle } from './vehicle.js';
import { TERRAIN } from './render.js';
import { canFloat } from './water.js';

export class Boat extends Vehicle {
  constructor(type, x, y, angle) {
    super(type, x, y, angle);
    this.afloat = true;
  }

  sail(world) {
    this.under = world.terrainAt(this.x, this.y) !== TERRAIN.WATER;
  }

  blocked(world, x, y, a) {
    const pts = this.outline(x, y, a);
    for (let i = 0; i < pts.length; i += 2) if (!canFloat(world, pts[i], pts[i + 1])) return true;
    return false;
  }

  /** Where you could step ashore, best place first: [x, y] */
  landings() {
    const out = [];
    for (const d of [1.5, 2.5, 3.5, 4.5]) for (let i = 0; i < 12; i++) out.push([this.x + Math.cos((i * Math.PI) / 6) * d, this.y + Math.sin((i * Math.PI) / 6) * d]);
    return out;
  }
}

/** The jet ski that comes with the superyacht */
export class JetSki extends Boat {
  constructor(x, y, angle, yacht) {
    super('jetski', x, y, angle);
    this.yacht = yacht;
  }

  /** It cannot go through its own yacht either */
  blocked(world, x, y, a) {
    return super.blocked(world, x, y, a) || this.yacht.hull.distance(x, y) < 0.6;
  }
}
