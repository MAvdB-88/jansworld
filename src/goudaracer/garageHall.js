/**
 * The inside of a garage: every vehicle has a bay of its own, and the ones you own are standing there. Walk up to
 * one and get in to ride out with it. An empty bay shows what that vehicle costs (or the mission that earns it); the mechanic behind the counter
 * sells it (the shop in main.js). All garages on the map look the same inside. The bays follow from the list in
 * garage.js, so a new car gets one by itself.
 *
 * Coordinates are metres from the top left corner, as in interior.js.
 */

import { Interior, text, plate } from './interior.js';
import { drawWalker } from './figures.js';
import { drawVehicle, roundRect, onTwoWheels, SPECS } from './vehicle.js';
import { drawDrone } from './buddy.js';
import { EARNED, CARS, WINGS, ownsCar, hasCar, ownsWings, ownsBuddy } from './garage.js';

const INK = '#2a2230';
const WALL = 0.5;
const BAY_DEPTH = 10;
const AISLE = 8.5; // metres in front of the bays
const REACH = 1.7; // metres from the side of a vehicle to get in
const AT_COUNTER = 1.1;
const DOWN = Math.PI / 2; // the vehicles stand with their nose to the aisle

const between = (v, min, max) => Math.max(min, Math.min(max, v));
const within = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/** Puts the bays next to each other, and everything else around them */
function layOut() {
  let x = WALL;
  const bays = [...EARNED, ...CARS].map((item) => {
    const { length, width } = SPECS[item.type].model || SPECS[item.type];
    const w = Math.max(4, width + 2.6, item.name.length * 0.38 + 0.4); // room for its name too
    const cx = x + w / 2;
    const cy = WALL + 1.6 + (BAY_DEPTH - 1.6) / 2;
    const bay = { item, x, y: WALL, w, h: BAY_DEPTH, cx, cy, body: { x: cx - width / 2, y: cy - length / 2, w: width, h: length } };
    x += w;
    return bay;
  });
  const hall = { x: WALL, y: WALL, w: x - WALL, h: BAY_DEPTH + AISLE };
  const bottom = hall.y + hall.h;
  const counter = { x: hall.x, y: bottom - 3, w: 6, h: 1 };
  return {
    width: hall.w + WALL * 2,
    height: bottom + WALL,
    hall,
    bays,
    counter,
    mechanic: { x: counter.x + counter.w / 2, y: bottom - 1 },
    pad: { x: counter.x + counter.w / 2, y: counter.y - 1.3 }, // where you stand to buy
    drone: { x: hall.x + hall.w - 2.4, y: bottom - 2.4 },
    exit: { x: hall.x + hall.w / 2 - 1.5, y: bottom, w: 3, h: WALL },
    floors: [{ name: 'garage', rooms: [] }]
  };
}

export class GarageHall extends Interior {
  /** events: take(item) when you get into a vehicle, shop(), exit() */
  constructor(progress, events) {
    super(layOut(), events);
    this.progress = progress;
    this.name = 'Garage';
  }

  get label() {
    return `🔧 ${this.name}`;
  }

  enter() {
    super.enter();
    this.near = null; // the bay of the vehicle you can get into
    this.atCounter = false;
  }

  /** Does it stand here? It does when it is yours, unless it is stolen */
  owns(item) {
    return hasCar(this.progress, item.id);
  }

  solid(x, y) {
    const { hall, exit, counter, bays } = this.plan;
    if (within({ ...exit, h: 2 }, x, y)) return false;
    if (!within(hall, x, y)) return true;
    // Behind the counter is for the mechanic
    if (x < counter.x + counter.w && y > counter.y) return true;
    return bays.some((b) => within(b.body, x, y) && this.owns(b.item));
  }

  /** What the button to get in does here, or null; the same as on the street (stepAction in main.js) */
  get action() {
    if (!this.near || this.fade) return null;
    const { item } = this.near;
    return { icon: item.emoji, label: item.water ? 'AAN BOORD' : onTwoWheels(item.type) ? 'OPSTAPPEN' : 'INSTAPPEN', run: () => this.events.take(item) };
  }

  update(dt, ctrl) {
    super.update(dt, ctrl);
    const { x, y } = this.me;
    let best = REACH;
    this.near = null;
    for (const bay of this.plan.bays) {
      if (!this.owns(bay.item)) continue;
      const { body } = bay;
      const d = Math.hypot(x - between(x, body.x, body.x + body.w), y - between(y, body.y, body.y + body.h));
      if (d < best) {
        best = d;
        this.near = bay;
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

  drawFloor(ctx) {
    const { hall, bays } = this.plan;
    for (const [pad, color] of [[0.75, INK], [0.55, '#c96a1e']]) {
      ctx.fillStyle = color;
      ctx.fillRect(hall.x - pad, hall.y - pad, hall.w + pad * 2, hall.h + pad * 2);
    }
    ctx.fillStyle = '#c9ccd2';
    ctx.fillRect(hall.x, hall.y, hall.w, hall.h);
    ctx.fillStyle = '#bfc3ca';
    for (let i = 0; i * 2 < hall.w; i++) {
      for (let j = i % 2; j * 2 < hall.h; j += 2) {
        const x = hall.x + i * 2;
        const y = hall.y + j * 2;
        ctx.fillRect(x, y, Math.min(2, hall.x + hall.w - x), Math.min(2, hall.y + hall.h - y));
      }
    }
    for (const bay of bays) this.drawBay(ctx, bay);
    this.drawCounter(ctx);
    if (ownsBuddy(this.progress)) this.drawBuddy(ctx);
  }

  drawBay(ctx, bay) {
    const { item, cx, cy, body } = bay;
    const mine = this.owns(item);
    const near = bay === this.near;
    roundRect(ctx, bay.x + 0.15, bay.y + 0.1, bay.w - 0.3, bay.h - 0.1, 0.3);
    ctx.fillStyle = near ? `rgba(255,210,63,${0.65 + Math.sin(this.time * 6) * 0.2})` : mine ? '#dfe9d8' : '#aeb2ba';
    ctx.fill();
    ctx.lineWidth = 0.14;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    if (mine) {
      const wings = WINGS.cars.includes(item.id) && ownsWings(this.progress) ? { wings: 0 } : {};
      drawVehicle(ctx, item.type, cx, cy, DOWN, { time: this.time, speed: 0, empty: true, ...wings });
    } else {
      // Not yours yet: only where it would stand
      ctx.setLineDash([0.5, 0.4]);
      roundRect(ctx, body.x, body.y, body.w, body.h, 0.4);
      ctx.strokeStyle = '#7d828c';
      ctx.stroke();
      ctx.setLineDash([]);
      const stolen = ownsCar(this.progress, item.id);
      text(ctx, stolen ? '🕵️' : '🔒', cx, cy - 0.6, 1.4);
      text(ctx, stolen ? 'Gestolen!' : item.earn || `${item.price} 🐉`, cx, cy + 1, 0.62);
    }
    plate(ctx, item.name, cx, bay.y + 0.75, mine ? '#ffffff' : '#d5d8dd', 0.6);
  }

  drawCounter(ctx) {
    const { counter, mechanic, pad } = this.plan;
    const glow = 0.45 + Math.sin(this.time * 4) * 0.2;
    ctx.beginPath();
    ctx.arc(pad.x, pad.y, AT_COUNTER, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,196,0,${glow})`;
    ctx.fill();
    ctx.save();
    ctx.translate(mechanic.x, mechanic.y);
    ctx.rotate(this.me ? Math.atan2(this.me.y - mechanic.y, this.me.x - mechanic.x) : -DOWN);
    ctx.scale(2.5, 2.5);
    drawWalker(ctx, { shirt: '#2f6fd0', hair: '#3b2414' });
    ctx.restore();
    roundRect(ctx, counter.x, counter.y, counter.w, counter.h, 0.2);
    ctx.fillStyle = '#8a5a2e';
    ctx.fill();
    ctx.lineWidth = 0.12;
    ctx.strokeStyle = INK;
    ctx.stroke();
    text(ctx, '🔧 WINKEL 🐉', counter.x + counter.w / 2, counter.y + 0.53, 0.6, '#ffffff');
    if (!this.atCounter) text(ctx, '👇', pad.x, pad.y - 1.1 - Math.abs(Math.sin(this.time * 3)) * 0.4, 1.1);
  }

  drawBuddy(ctx) {
    const { x, y } = this.plan.drone;
    ctx.beginPath();
    ctx.arc(x, y, 1.7, 0, Math.PI * 2);
    ctx.fillStyle = '#dfe9d8';
    ctx.fill();
    ctx.lineWidth = 0.14;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.save();
    ctx.translate(x, y + Math.sin(this.time * 2) * 0.12);
    ctx.rotate(-DOWN);
    drawDrone(ctx, this.time, false);
    ctx.restore();
  }
}
