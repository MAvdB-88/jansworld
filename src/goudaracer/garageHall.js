/**
 * The inside of a garage (indoors/garagePlan.js): every vehicle has a bay of its own, and the ones you own are standing there. Walk
 * up to one and get in to ride out with it. An empty bay shows what that vehicle costs (or the mission that earns it); the mechanic
 * behind the counter sells it (the shop in main.js). All garages on the map look the same inside.
 */

import { Building } from './indoors/building.js';
import { garagePlan } from './indoors/garagePlan.js';
import { text, plate } from './interior.js';
import { drawVehicle, roundRect, onTwoWheels } from './vehicle.js';
import { drawDrone } from './buddy.js';
import { WINGS, ownsCar, hasCar, ownsWings, ownsBuddy } from './garage.js';

const REACH = 1.7; // metres from the side of a vehicle to get in
const AT_COUNTER = 1.1;

const between = (v, min, max) => Math.max(min, Math.min(max, v));
const within = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export class GarageHall extends Building {
  /** events: those of a building, and take(item) when you get into a vehicle, shop() */
  constructor(progress, events) {
    super(garagePlan, events);
    this.progress = progress;
    this.name = 'Garage';
  }

  get label() {
    return `🔧 ${this.name}`;
  }

  enter() {
    super.enter();
    this.bay = null; // the one with the vehicle you can get into
    this.atCounter = false;
  }

  /** Does it stand here? It does when it is yours, unless it is stolen */
  owns(item) {
    return hasCar(this.progress, item.id);
  }

  /** What stands in the way now and then: your vehicles, and the car on the lift */
  barred(x, y) {
    const { bays, lift } = this.plan;
    return lift.blocks(x, y) || bays.some((b) => within(b.body, x, y) && this.owns(b.item));
  }

  /** What the button to get in does here, or null; the same as on the street (stepAction in main.js) */
  get action() {
    if (!this.bay || this.fade || this.act) return super.action;
    const { item } = this.bay;
    return { icon: item.emoji, label: item.water ? 'AAN BOORD' : onTwoWheels(item.type) ? 'OPSTAPPEN' : 'INSTAPPEN', run: () => this.events.take(item) };
  }

  update(dt, ctrl) {
    super.update(dt, ctrl);
    const { x, y } = this.me;
    let best = REACH;
    this.bay = null;
    for (const bay of this.plan.bays) {
      if (!this.owns(bay.item)) continue;
      const { body } = bay;
      const d = Math.hypot(x - between(x, body.x, body.x + body.w), y - between(y, body.y, body.y + body.h));
      if (d < best) {
        best = d;
        this.bay = bay;
      }
    }
    // Walk away from the counter first before the shop opens again
    const { pad } = this.plan;
    const d = Math.hypot(x - pad.x, y - pad.y);
    if (d > AT_COUNTER * 1.6) this.atCounter = false;
    if (d < AT_COUNTER && !this.atCounter && !this.fade) {
      this.atCounter = true;
      this.me.speed = 0;
      this.events.shop();
    }
  }

  // ---------- Drawing ----------

  drawMoving(ctx, view) {
    for (const bay of this.plan.bays) if (bay.x < view.x + view.w && bay.x + bay.w > view.x && bay.y < view.y + view.h && bay.y + bay.h > view.y) this.drawBay(ctx, bay);
    if (ownsBuddy(this.progress)) this.drawBuddy(ctx);
    super.drawMoving(ctx, view);
  }

  drawBay(ctx, bay) {
    const { item, cx, cy, body, a } = bay;
    const mine = this.owns(item);
    const near = bay === this.bay;
    if (mine) {
      roundRect(ctx, bay.x + 0.22, bay.y + (a > 0 ? 1.27 : 0.17), bay.w - 0.44, bay.h - 1.44, 0.3);
      ctx.fillStyle = near ? `rgba(255,210,63,${0.65 + Math.sin(this.time * 6) * 0.2})` : '#dfe9d8';
      ctx.fill();
      const wings = WINGS.cars.includes(item.id) && ownsWings(this.progress) ? { wings: 0 } : {};
      drawVehicle(ctx, item.type, cx, cy, a, { time: this.time, speed: 0, empty: true, ...wings });
    } else {
      // Not yours yet: only where it would stand
      ctx.setLineDash([0.5, 0.4]);
      roundRect(ctx, body.x, body.y, body.w, body.h, 0.4);
      ctx.lineWidth = 0.14;
      ctx.strokeStyle = '#7d828c';
      ctx.stroke();
      ctx.setLineDash([]);
      const stolen = ownsCar(this.progress, item.id);
      text(ctx, stolen ? '🕵️' : '🔒', cx, cy - 0.6, 1.4);
      text(ctx, stolen ? 'Gestolen!' : item.earn || `${item.price} 🐉`, cx, cy + 1, 0.62);
    }
    plate(ctx, item.name, cx, bay.name, mine ? '#ffffff' : '#d5d8dd', 0.6);
  }

  drawBuddy(ctx) {
    const { x, y } = this.plan.drone;
    ctx.beginPath();
    ctx.arc(x, y, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = '#dfe9d8';
    ctx.fill();
    ctx.lineWidth = 0.14;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.save();
    ctx.translate(x, y + Math.sin(this.time * 2) * 0.12);
    ctx.rotate(-Math.PI / 2);
    drawDrone(ctx, this.time, false);
    ctx.restore();
  }
}
