/**
 * Walking around inside the Gamma (indoors/gammaPlan.js): find the things you need for your rocket on the shelves, and build it at
 * the workbench (rocketBuild.js).
 */

import { Shop } from './indoors/shop.js';
import { gammaPlan, GAMMA_PLACES } from './indoors/gammaPlan.js';
import { MATERIALS, drawMaterial } from './rocketParts.js';

const PARTS = MATERIALS.map((m) => ({ ...m, place: GAMMA_PLACES[m.id][1] }));

export class GammaStore extends Shop {
  /** have: the ids of what you found already (changed in place); events: those of a building, and found(material, complete), build() and waiting(): is there a rocket outside already? */
  constructor(have, events) {
    super(gammaPlan, PARTS, have, events);
  }

  /** One rocket at a time */
  get busy() {
    return !this.events.waiting();
  }

  /** For the bar at the top of the screen */
  get label() {
    if (!this.busy) return super.label;
    return this.complete ? '🔨 Naar de werkbank!' : `🔨 Gamma · ${this.have.length} van ${this.goods.length}`;
  }

  ready() {
    this.events.build();
  }

  drawGood(ctx, material, x, y, size) {
    drawMaterial(ctx, material, x, y, size);
  }
}
