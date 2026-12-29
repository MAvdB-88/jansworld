/**
 * Walking around inside a shop, seen from above: the things on your list are somewhere on the shelves, each time
 * in another place. With everything on your list you go to the desk (the workbench of the Gamma, the till of the
 * supermarket). The shops are in gammaStore.js and supermarket.js. main.js uses them like an Interior: enter,
 * update and draw.
 */

import { TERRAIN } from './render.js';
import { Person } from './person.js';
import { drawWalker } from './figures.js';
import { roundRect } from './vehicle.js';
import { text, plate } from './interior.js';

export const INK = '#2a2230';
const GRAB = 1.75; // metres from the middle of what stands on the shelf
const SPARKLE = 6; // from here you see that it is something for you

const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export class ShopFloor {
  /**
   * plan: { width, height, exit, desk, shelves, aisles (their names), other (emojis of what else is for sale),
   * things (more you cannot walk through), customers, colors }; goods: your list, [{ id, name }]; have: the ids of what
   * you found already (changed in place); events: found(item, complete), exit().
   * A shop has label, ready() for when you come to the desk with everything, drawGood(), drawThings() and drawDesk()
   */
  constructor(plan, goods, have, events) {
    this.plan = plan;
    this.goods = goods;
    this.have = have;
    this.events = events;
    this.time = 0;
    this.floor = { x: 0.5, y: 0.5, w: plan.width - 1, h: plan.height - 1 };
    this.things = [...plan.shelves, plan.desk, ...plan.things];
  }

  get complete() {
    return this.goods.every((m) => this.have.includes(m.id));
  }

  /** You come in through the front door; what you still need is put on the shelves again */
  enter() {
    const { exit, shelves, other } = this.plan;
    this.me = new Person(exit.x + exit.w / 2, exit.y - 1.2, -Math.PI / 2);
    this.cam = null;
    this.atDesk = false;
    this.say = '';
    this.sayTime = 0;
    this.taken = []; // what flies from the shelf to your list
    const slots = shuffle(shelves.flatMap((s) => [1.3, 4, 6.7].map((d) => ({ x: s.x + d, y: s.y + s.h / 2 }))));
    this.items = [];
    // One on a shelf, so you have to walk past more of them
    const used = new Set();
    for (const good of this.goods) {
      if (this.have.includes(good.id)) continue;
      const slot = slots.find((s) => !s.used && !used.has(this.shelfAt(s)));
      slot.used = true;
      used.add(this.shelfAt(slot));
      this.items.push({ good, x: slot.x, y: slot.y });
    }
    this.stock = slots.filter((s) => !s.used).map((s, i) => ({ x: s.x, y: s.y, emoji: other[i % other.length] }));
  }

  shelfAt({ x, y }) {
    return this.plan.shelves.findIndex((s) => inside(s, x, y));
  }

  solid(x, y) {
    const { exit } = this.plan;
    if (inside({ ...exit, y: exit.y - 0.1, h: 2 }, x, y)) return false;
    return !inside(this.floor, x, y) || this.things.some((o) => inside(o, x, y));
  }

  /** For Person.update, as in town */
  terrainAt(x, y) {
    return this.solid(x, y) ? TERRAIN.BLOCKED : TERRAIN.ROAD;
  }

  // ---------- Every frame ----------

  update(dt, ctrl) {
    this.time += dt;
    this.sayTime = Math.max(0, this.sayTime - dt);
    const { me, plan: { exit } } = this;
    me.update(dt, ctrl, this);
    if (me.y > exit.y + exit.h) {
      this.events.exit();
      return;
    }
    const i = this.items.findIndex((o) => Math.hypot(o.x - me.x, o.y - me.y) < GRAB);
    if (i >= 0) {
      const [item] = this.items.splice(i, 1);
      this.have.push(item.good.id);
      this.taken.push({ ...item, t: 0 });
      this.events.found(item.good, this.complete);
    }
    this.updateDesk();
  }

  /** At the desk: you are ready, or hear what is missing. Step back first for another time */
  updateDesk() {
    const { me, plan: { desk } } = this;
    const dx = Math.max(desk.x - me.x, 0, me.x - desk.x - desk.w);
    const dy = Math.max(desk.y - me.y, 0, me.y - desk.y - desk.h);
    const d = Math.hypot(dx, dy);
    if (d > 1.8) this.atDesk = false;
    if (d > 1 || this.atDesk) return;
    this.atDesk = true;
    if (this.complete) {
      me.speed = 0;
      this.ready();
      return;
    }
    const missing = this.goods.filter((m) => !this.have.includes(m.id));
    this.say = missing.length > 2 ? `Zoek eerst nog ${missing.length} dingen!` : `Je mist nog ${missing.map((m) => m.name).join(' en ')}!`;
    this.sayTime = 3.5;
  }

  // ---------- Drawing ----------

  /** Fills the screen; width and height in CSS pixels */
  draw(ctx, width, height, dpr, dt) {
    const { me, plan: { desk, shelves, aisles, customers } } = this;
    const scale = Math.max(18, Math.min(48, Math.min(width, height) / 18));
    const along = (p, size, screen) => {
      const half = screen / scale / 2;
      const pad = 3;
      return size + pad * 2 <= half * 2 ? size / 2 : Math.max(half - pad, Math.min(size + pad - half, p));
    };
    const want = { x: along(me.x, this.plan.width, width), y: along(me.y, this.plan.height, height) };
    this.cam ||= want;
    const k = Math.min(1, dt * 6);
    this.cam = { x: this.cam.x + (want.x - this.cam.x) * k, y: this.cam.y + (want.y - this.cam.y) * k };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#8f959c'; // the car park
    ctx.fillRect(0, 0, width, height);
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-this.cam.x, -this.cam.y);
    this.drawFloor(ctx);
    shelves.forEach((s, i) => this.drawShelf(ctx, s, aisles[i]));
    for (const o of this.stock) text(ctx, o.emoji, o.x, o.y + 0.05, 1.05);
    for (const o of this.items) this.drawItem(ctx, o);
    this.drawThings(ctx);
    if (this.complete) this.drawGlow(ctx);
    this.drawDesk(ctx);
    if (this.complete) text(ctx, '👇', desk.x + desk.w / 2, desk.y - 1.1 - Math.abs(Math.sin(this.time * 3)) * 0.5, 1.4);
    for (const c of customers) this.drawCustomer(ctx, c);
    me.draw(ctx);
    if (this.sayTime > 0) plate(ctx, this.say, Math.max(desk.x + desk.w / 2, 6.5), desk.y - 1.2, '#ffffff', 0.75);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawList(ctx, width, height, scale, dt);
  }

  drawFloor(ctx) {
    const { floor, plan: { exit, colors } } = this;
    for (const [pad, color] of [[0.75, INK], [0.55, colors.wall]]) {
      ctx.fillStyle = color;
      ctx.fillRect(floor.x - pad, floor.y - pad, floor.w + pad * 2, floor.h + pad * 2);
    }
    ctx.fillStyle = '#e4e6ea';
    ctx.fillRect(floor.x, floor.y, floor.w, floor.h);
    ctx.fillStyle = '#d8dbe1';
    for (let i = 0; i < floor.w; i += 1.5) {
      for (let j = (i / 1.5) % 2 ? 1.5 : 0; j < floor.h; j += 3) {
        ctx.fillRect(floor.x + i, floor.y + j, 1.5, Math.min(1.5, floor.h - j));
      }
    }
    ctx.fillStyle = '#e4e6ea';
    ctx.fillRect(exit.x, exit.y - 0.1, exit.w, exit.h + 0.5);
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(exit.x + 0.1, exit.y - 0.95, exit.w - 0.2, 0.8);
    text(ctx, '🚪 naar buiten', exit.x + exit.w / 2, exit.y + 1.5, 0.75, '#ffffff', INK);
  }

  drawShelf(ctx, s, name) {
    const { colors } = this.plan;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(s.x + 0.15, s.y + 0.2, s.w, s.h);
    roundRect(ctx, s.x, s.y, s.w, s.h, 0.12);
    ctx.fillStyle = colors.shelf;
    ctx.fill();
    ctx.lineWidth = 0.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = colors.boards;
    for (const d of [0.15, 2.8, 5.45]) ctx.fillRect(s.x + d, s.y + 0.15, 2.4, s.h - 0.3);
    plate(ctx, name, s.x + s.w / 2, s.y - 0.42, '#ffffff', 0.52);
  }

  /** Something you need: it sparkles when you come near */
  drawItem(ctx, o) {
    const near = Math.hypot(o.x - this.me.x, o.y - this.me.y) < SPARKLE;
    if (near) {
      const glow = 0.45 + Math.sin(this.time * 6) * 0.25;
      ctx.beginPath();
      ctx.arc(o.x, o.y, 1.05 + glow * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,236,80,${glow + 0.2})`;
      ctx.fill();
    }
    this.drawGood(ctx, o.good, o.x, o.y - (near ? Math.abs(Math.sin(this.time * 5)) * 0.25 : 0), near ? 1.6 : 1.2);
  }

  /** Around the desk, when you can go there */
  drawGlow(ctx) {
    const { x, y, w, h } = this.plan.desk;
    roundRect(ctx, x - 0.6, y - 0.6, w + 1.2, h + 1.2, 0.5);
    ctx.fillStyle = `rgba(255,196,0,${0.5 + Math.sin(this.time * 5) * 0.3})`;
    ctx.fill();
  }

  /** Customers walk up and down an aisle */
  drawCustomer(ctx, c) {
    const length = Math.abs(c.to - c.from);
    const d = (this.time * c.speed) % (length * 2);
    const back = d > length;
    const k = back ? 2 - d / length : d / length;
    const right = c.to > c.from !== back;
    ctx.save();
    ctx.translate(c.from + (c.to - c.from) * k, c.y);
    ctx.rotate(right ? 0 : Math.PI);
    // The trolley
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(0.75, -0.38, 1.1, 0.76);
    ctx.lineWidth = 0.08;
    ctx.strokeStyle = '#6b7280';
    ctx.strokeRect(0.75, -0.38, 1.1, 0.76);
    ctx.scale(2.3, 2.3);
    drawWalker(ctx, c, this.time * c.speed * 2.6);
    ctx.restore();
  }

  /** Your list, in CSS pixels: along the right side of the screen, or at the top when it is upright */
  drawList(ctx, width, height, scale, dt) {
    const { goods } = this;
    const small = Math.min(width, height) < 520;
    const size = small ? 38 : 58;
    const wide = width > height;
    const half = (size * (goods.length - 1)) / 2;
    const x0 = wide ? width - size * 0.6 - (small ? 26 : 12) : width / 2 - half;
    const y0 = wide ? height / 2 - half : small ? 88 : 108;
    const long = size * (goods.length + 0.3);
    if (wide) roundRect(ctx, x0 - size * 0.6, y0 - size * 0.65, size * 1.2, long, size * 0.25);
    else roundRect(ctx, x0 - size * 0.65, y0 - size * 0.6, long, size * 1.2, size * 0.25);
    ctx.fillStyle = 'rgba(255,248,225,0.94)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    goods.forEach((m, i) => {
      const flying = this.taken.find((o) => o.good === m);
      const got = this.have.includes(m.id) && !flying;
      const x = wide ? x0 : x0 + i * size;
      const y = wide ? y0 + i * size : y0;
      ctx.globalAlpha = got ? 1 : 0.35;
      this.drawGood(ctx, m, x, y, size * 0.72);
      ctx.globalAlpha = 1;
      if (got) text(ctx, '✅', x + size * 0.28, y + size * 0.32, size * 0.32);
      if (!flying) return;
      // From the shelf to its place on the list
      flying.t += dt * 1.6;
      const k = Math.min(1, flying.t);
      const sx = (flying.x - this.cam.x) * scale + width / 2;
      const sy = (flying.y - this.cam.y) * scale + height / 2;
      this.drawGood(ctx, m, sx + (x - sx) * k * k, sy + (y - sy) * k * k - Math.sin(k * Math.PI) * 30, size * (1.5 - 0.78 * k));
      if (k >= 1) this.taken.splice(this.taken.indexOf(flying), 1);
    });
  }
}
