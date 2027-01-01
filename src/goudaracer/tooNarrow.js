/** Tells why you cannot go on: a bridge, tunnel or gate that is only for bikes and people (levels.js) is too narrow for a car. */

import { CELL, isSlim } from './levels.js';
import { TERRAIN } from './render.js';

const TRYING = 0.5; // seconds that you try to go on
const NEAR = 4; // metres from the front of your vehicle to the bridge
const AGAIN = 60; // seconds until the same thing is told again

export class TooNarrow {
  constructor(renderer) {
    this.renderer = renderer;
    this.last = null;
    this.wait = 0;
  }

  /** What stops you now, told once: { name, over: which way you go there on foot }, or null */
  update(dt, player) {
    this.wait -= dt;
    if (!player.broad || player.level || player.afloat || !(player.held?.front > TRYING)) return null;
    const [cos, sin] = [Math.cos(player.angle), Math.sin(player.angle)];
    const front = player.spec.length / 2;
    const [x, y] = [player.x + cos * front, player.y + sin * front];
    const what = this.bridgeAt(x, y, cos, sin) || this.wayAt(x + cos, y + sin);
    if (!what || (what.key === this.last && this.wait > 0)) return null;
    this.last = what.key;
    this.wait = AGAIN;
    return what;
  }

  /** The narrow bridge that starts here, for someone who looks that way */
  bridgeAt(x, y, cos, sin) {
    const mouth = this.renderer.bucketAt(x, y)?.mouths.find((m) => m.level > 0 && isSlim(m.road) && Math.hypot(m.x - x, m.y - y) < NEAR && m.dx * cos + m.dy * sin > 0.6);
    return mouth && { key: mouth.road, name: 'Deze brug', over: 'overheen' };
  }

  /** The narrow way on the ground here: down to a tunnel, or through a building */
  wayAt(x, y) {
    const cell = this.renderer.cellAt(x, y);
    if (cell < 0 || !(cell & CELL.SLIM) || cell & CELL.DECK || (cell & CELL.GROUND) === TERRAIN.BLOCKED) return null;
    return cell & CELL.ROOF ? { key: 'gate', name: 'Dit poortje', over: 'doorheen' } : { key: 'tunnel', name: 'Deze tunnel', over: 'doorheen' };
  }
}
