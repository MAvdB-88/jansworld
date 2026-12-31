/**
 * A shop with a real floor plan: a building (building.js) where the things on your list are somewhere on the shelves, each time in
 * another place, but always in the department where you would look for them. With everything on your list you go to the desk (the
 * workbench of the Gamma, the till of the supermarket). The shops are in gammaStore.js and supermarket.js.
 *
 * The plan has besides what building.js needs: desk: { level, x, y, w, h } and places: for the id of every thing for sale, the
 * name of the shelf (shelf() in shopThings.js) it can be on.
 */

import { Building } from './building.js';
import { roundRect } from '../vehicle.js';
import { text } from '../interior.js';

const INK = '#2a2230';
const GRAB = 1.9; // metres from the middle of what stands on the shelf
const SPARKLE = 7; // from here you see that it is something for you

export function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export class Shop extends Building {
  /**
   * goods: your list, [{ id, name, place: where it is, in words }]; have: the ids of what you found already (changed in place);
   * events: those of a building, and found(item, complete). A shop has ready() for when you come to the desk with everything, and
   * drawGood(ctx, item, x, y, size)
   */
  constructor(make, goods, have, events) {
    super(make, events);
    this.goods = goods;
    this.have = have;
  }

  get complete() {
    return this.goods.every((m) => this.have.includes(m.id));
  }

  /** Is there a list to work on? */
  get busy() {
    return this.goods.length > 0;
  }

  enter() {
    super.enter();
    this.atDesk = false;
    this.taken = []; // what flies from the shelf to your list
    this.tips = new Set(); // what somebody told you the place of: it is on your map
    this.stockUp();
  }

  /** Puts what you still need on the shelves */
  stockUp() {
    this.items = [];
    if (!this.busy) return;
    const slots = shuffle(this.plan.floors.flatMap((floor, level) => floor.things.flatMap((t) => (t.slots || []).map((s) => ({ ...s, shelf: t.shelf, level })))));
    const used = new Set();
    for (const good of this.goods) {
      if (this.have.includes(good.id)) continue;
      const slot = slots.find((s) => s.shelf === this.plan.places[good.id] && !used.has(s));
      if (!slot) throw new Error(`No shelf for ${good.id}`);
      used.add(slot);
      this.items.push({ good, x: slot.x, y: slot.y, level: slot.level });
    }
  }

  /** For somebody who works here: where is the next thing on the list? */
  tip() {
    if (!this.busy) return null;
    const item = this.items.find((o) => !this.tips.has(o.good.id)) || this.items[0];
    if (!item) return null;
    this.tips.add(item.good.id);
    return item.good;
  }

  update(dt, ctrl) {
    super.update(dt, ctrl);
    if (!this.me || this.fade || this.act || !this.busy) return;
    const { me } = this;
    const i = this.items.findIndex((o) => o.level === this.level && Math.hypot(o.x - me.x, o.y - me.y) < GRAB);
    if (i >= 0) {
      const [item] = this.items.splice(i, 1);
      this.have.push(item.good.id);
      this.taken.push({ ...item, t: 0 });
      this.burst(item.x, item.y, { n: 10, icon: '✨', speed: 2.5 });
      this.events.found(item.good, this.complete);
    }
    this.updateDesk();
  }

  /** At the desk: you are ready, or hear what is missing. Step back first for another time */
  updateDesk() {
    const { me, plan: { desk } } = this;
    const dx = Math.max(desk.x - desk.w / 2 - me.x, 0, me.x - desk.x - desk.w / 2);
    const dy = Math.max(desk.y - desk.h / 2 - me.y, 0, me.y - desk.y - desk.h / 2);
    const d = desk.level === this.level ? Math.hypot(dx, dy) : Infinity;
    if (d > 1.9) this.atDesk = false;
    if (d > 1.1 || this.atDesk) return;
    this.atDesk = true;
    if (this.complete) {
      me.speed = 0;
      this.ready();
      return;
    }
    const missing = this.goods.filter((m) => !this.have.includes(m.id));
    this.events.toast(missing.length > 2 ? `🔎 Zoek eerst nog ${missing.length} dingen!<small>Vraag maar aan het personeel waar alles ligt.</small>` : `🔎 Je mist nog ${missing.map((m) => m.name).join(' en ')}!`, 3.5);
  }

  // ---------- Drawing ----------

  drawMoving(ctx, view) {
    super.drawMoving(ctx, view);
    if (!this.busy) return;
    for (const o of this.items) if (o.level === this.level) this.drawItem(ctx, o);
    const { desk } = this.plan;
    if (this.complete && desk.level === this.level && !this.act) text(ctx, '👇', desk.x, desk.y - desk.h / 2 - 1.1 - Math.abs(Math.sin(this.time * 3)) * 0.5, 1.4);
  }

  /** Something you need: it sparkles when you come near */
  drawItem(ctx, o) {
    const near = Math.hypot(o.x - this.me.x, o.y - this.me.y) < SPARKLE;
    const glow = 0.45 + Math.sin(this.time * 6) * 0.25;
    ctx.beginPath();
    ctx.arc(o.x, o.y, near ? 0.95 + glow * 0.3 : 0.62, 0, Math.PI * 2);
    ctx.fillStyle = near ? `rgba(255,236,80,${glow + 0.25})` : 'rgba(255,250,230,0.9)';
    ctx.fill();
    this.drawGood(ctx, o.good, o.x, o.y - (near ? Math.abs(Math.sin(this.time * 5)) * 0.25 : 0), near ? 1.5 : 0.95);
  }

  draw(ctx, width, height, dpr, dt) {
    super.draw(ctx, width, height, dpr, dt);
    if (this.busy) this.drawList(ctx, width, height, dpr, dt);
  }

  /** What you asked for, and where to go when you have everything, on the map in the corner */
  drawPlan(ctx, width, height, dpr) {
    super.drawPlan(ctx, width, height, dpr);
    if (!this.busy) return;
    const { x, y, k, u } = this.chartAt;
    for (const o of this.items) if (o.level === this.level && this.tips.has(o.good.id)) this.drawGood(ctx, o.good, x + o.x * k, y + o.y * k, 21 * u);
    const { desk } = this.plan;
    if (this.complete && desk.level === this.level) text(ctx, '⭐', x + desk.x * k, y + desk.y * k, (17 + Math.sin(this.time * 5) * 3) * u);
  }

  /** Your list at the top of the screen, in CSS pixels, to the left of the map */
  drawList(ctx, width, height, dpr, dt) {
    const { goods } = this;
    const small = Math.min(width, height) < 520;
    const size = small ? 36 : 54;
    const long = size * (goods.length + 0.35);
    const x0 = Math.max(long / 2 + 6, Math.min(width / 2, this.chartAt.x - (small ? 14 : 22) - long / 2)) - (size * (goods.length - 1)) / 2;
    const y0 = small ? 68 : 98;
    roundRect(ctx, x0 - size * 0.675, y0 - size * 0.6, long, size * 1.2, size * 0.25);
    ctx.fillStyle = 'rgba(255,248,225,0.94)';
    ctx.fill();
    ctx.lineWidth = small ? 2 : 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    const { ppm, left, top } = this.lens;
    goods.forEach((m, i) => {
      const flying = this.taken.find((o) => o.good === m);
      const got = this.have.includes(m.id) && !flying;
      const x = x0 + i * size;
      ctx.globalAlpha = got ? 1 : 0.4;
      this.drawGood(ctx, m, x, y0, size * 0.72);
      ctx.globalAlpha = 1;
      if (got) text(ctx, '✅', x + size * 0.28, y0 + size * 0.32, size * 0.32);
      if (!flying) return;
      // From the shelf to its place on the list
      flying.t += dt * 1.6;
      const k = Math.min(1, flying.t);
      const sx = (flying.x * ppm - left) / dpr;
      const sy = (flying.y * ppm - top) / dpr;
      this.drawGood(ctx, m, sx + (x - sx) * k * k, sy + (y0 - sy) * k * k - Math.sin(k * Math.PI) * 30, size * (1.5 - 0.78 * k));
      if (k >= 1) this.taken.splice(this.taken.indexOf(flying), 1);
    });
  }
}
