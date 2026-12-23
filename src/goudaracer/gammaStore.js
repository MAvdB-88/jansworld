/**
 * Walking around inside the Gamma, seen from above: the things you need for your rocket are somewhere on the
 * shelves, each time in another place. With everything on your list you go to the workbench to build it
 * (rocketBuild.js). Made up, not the real shop. main.js uses it like an Interior: enter, update and draw.
 */

import { TERRAIN } from './render.js';
import { Person } from './person.js';
import { drawWalker } from './figures.js';
import { roundRect } from './vehicle.js';
import { text, plate } from './interior.js';
import { MATERIALS, drawMaterial } from './rocketParts.js';

const INK = '#2a2230';
const WIDTH = 34; // metres
const HEIGHT = 24;
const FLOOR = { x: 0.5, y: 0.5, w: WIDTH - 1, h: HEIGHT - 1 };
const EXIT = { x: 16, y: HEIGHT - 0.5, w: 2.4, h: 0.5 };
const BENCH = { x: 3, y: 19.6, w: 6, h: 1.5 };
const TILLS = [23, 26.5, 30].map((x) => ({ x, y: 19, w: 1.2, h: 2.6 }));
const GRAB = 1.75; // metres from the middle of what stands on the shelf
const SPARKLE = 6; // from here you see that it is something for you
const SHELVES = [3.2, 7.2, 11.2, 15.2].flatMap((y) => [2.5, 13, 23.5].map((x) => ({ x, y, w: 8, h: 1.4 })));
const AISLES = ['🎨 Verf', '🚽 Badkamer', '💡 Lampen', '🌻 Tuin', '🔨 Gereedschap', '🧱 Stenen', '🔑 Sloten', '🧹 Schoonmaak', '🔩 Schroeven', '🚪 Deuren', '🔌 Stroom', '🧰 Klussen'];
const OTHER = ['🎨', '🛁', '💡', '🌵', '🔨', '🧱', '🔑', '🧹', '🔩', '🚽', '🔌', '🧰', '🌻', '🚿', '🧽', '🔧'];

const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export class GammaStore {
  /** have: the ids of what you found already (changed in place); events: found(material, complete), build(), exit() */
  constructor(have, events) {
    this.have = have;
    this.events = events;
    this.time = 0;
    this.things = [...SHELVES, BENCH, ...TILLS];
    this.customers = [
      { y: 6, from: 2, to: 31, speed: 1.1, shirt: '#3586e8', hair: '#1d1d1d' },
      { y: 14, from: 31, to: 2, speed: 0.8, shirt: '#b05ce8', hair: '#e8b04a', longHair: true },
      { y: 18, from: 11, to: 21, speed: 1, shirt: '#46b84f', hair: '#a3522a' }
    ];
  }

  get complete() {
    return MATERIALS.every((m) => this.have.includes(m.id));
  }

  /** For the bar at the top of the screen */
  get label() {
    return this.complete ? '🔨 Naar de werkbank!' : `🔨 Gamma · ${this.have.length} van ${MATERIALS.length}`;
  }

  /** You come in through the front door; what you still need is put on the shelves again */
  enter() {
    this.me = new Person(EXIT.x + EXIT.w / 2, EXIT.y - 1.2, -Math.PI / 2);
    this.cam = null;
    this.atBench = false;
    this.say = '';
    this.sayTime = 0;
    this.taken = []; // what flies from the shelf to your list
    const slots = shuffle(SHELVES.flatMap((s) => [1.3, 4, 6.7].map((d) => ({ x: s.x + d, y: s.y + s.h / 2 }))));
    this.items = [];
    // One on a shelf, so you have to walk past more of them
    const used = new Set();
    for (const material of MATERIALS) {
      if (this.have.includes(material.id)) continue;
      const slot = slots.find((s) => !s.used && !used.has(this.shelfAt(s)));
      slot.used = true;
      used.add(this.shelfAt(slot));
      this.items.push({ material, x: slot.x, y: slot.y });
    }
    this.stock = slots.filter((s) => !s.used).map((s, i) => ({ x: s.x, y: s.y, emoji: OTHER[i % OTHER.length] }));
  }

  shelfAt({ x, y }) {
    return SHELVES.findIndex((s) => inside(s, x, y));
  }

  solid(x, y) {
    if (inside({ ...EXIT, y: EXIT.y - 0.1, h: 2 }, x, y)) return false;
    return !inside(FLOOR, x, y) || this.things.some((o) => inside(o, x, y));
  }

  /** For Person.update, as in town */
  terrainAt(x, y) {
    return this.solid(x, y) ? TERRAIN.BLOCKED : TERRAIN.ROAD;
  }

  // ---------- Every frame ----------

  update(dt, ctrl) {
    this.time += dt;
    this.sayTime = Math.max(0, this.sayTime - dt);
    const { me } = this;
    me.update(dt, ctrl, this);
    if (me.y > EXIT.y + EXIT.h) {
      this.events.exit();
      return;
    }
    const i = this.items.findIndex((o) => Math.hypot(o.x - me.x, o.y - me.y) < GRAB);
    if (i >= 0) {
      const [item] = this.items.splice(i, 1);
      this.have.push(item.material.id);
      this.taken.push({ ...item, t: 0 });
      this.events.found(item.material, this.complete);
    }
    this.updateBench();
  }

  /** At the workbench: start building, or hear what is missing. Step back first for another time */
  updateBench() {
    const { me } = this;
    const dx = Math.max(BENCH.x - me.x, 0, me.x - BENCH.x - BENCH.w);
    const dy = Math.max(BENCH.y - me.y, 0, me.y - BENCH.y - BENCH.h);
    const d = Math.hypot(dx, dy);
    if (d > 1.8) this.atBench = false;
    if (d > 1 || this.atBench) return;
    this.atBench = true;
    if (this.complete) {
      me.speed = 0;
      this.events.build();
      return;
    }
    const missing = MATERIALS.filter((m) => !this.have.includes(m.id));
    this.say = missing.length > 2 ? `Zoek eerst nog ${missing.length} dingen!` : `Je mist nog ${missing.map((m) => m.name).join(' en ')}!`;
    this.sayTime = 3.5;
  }

  // ---------- Drawing ----------

  /** Fills the screen; width and height in CSS pixels */
  draw(ctx, width, height, dpr, dt) {
    const { me } = this;
    const scale = Math.max(18, Math.min(48, Math.min(width, height) / 18));
    const along = (p, size, screen) => {
      const half = screen / scale / 2;
      const pad = 3;
      return size + pad * 2 <= half * 2 ? size / 2 : Math.max(half - pad, Math.min(size + pad - half, p));
    };
    const want = { x: along(me.x, WIDTH, width), y: along(me.y, HEIGHT, height) };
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
    SHELVES.forEach((s, i) => this.drawShelf(ctx, s, AISLES[i]));
    for (const o of this.stock) text(ctx, o.emoji, o.x, o.y + 0.05, 1.05);
    for (const o of this.items) this.drawItem(ctx, o);
    this.drawTills(ctx);
    this.drawBench(ctx);
    for (const c of this.customers) this.drawCustomer(ctx, c);
    me.draw(ctx);
    if (this.sayTime > 0) plate(ctx, this.say, Math.max(BENCH.x + BENCH.w / 2, 6.5), BENCH.y - 1.2, '#ffffff', 0.75);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawList(ctx, width, height, scale, dt);
  }

  drawFloor(ctx) {
    for (const [pad, color] of [[0.75, INK], [0.55, '#2b5fa8']]) {
      ctx.fillStyle = color;
      ctx.fillRect(FLOOR.x - pad, FLOOR.y - pad, FLOOR.w + pad * 2, FLOOR.h + pad * 2);
    }
    ctx.fillStyle = '#e4e6ea';
    ctx.fillRect(FLOOR.x, FLOOR.y, FLOOR.w, FLOOR.h);
    ctx.fillStyle = '#d8dbe1';
    for (let i = 0; i < FLOOR.w; i += 1.5) {
      for (let j = (i / 1.5) % 2 ? 1.5 : 0; j < FLOOR.h; j += 3) {
        ctx.fillRect(FLOOR.x + i, FLOOR.y + j, 1.5, Math.min(1.5, FLOOR.h - j));
      }
    }
    ctx.fillStyle = '#e4e6ea';
    ctx.fillRect(EXIT.x, EXIT.y - 0.1, EXIT.w, EXIT.h + 0.5);
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(EXIT.x + 0.1, EXIT.y - 0.95, EXIT.w - 0.2, 0.8);
    text(ctx, '🚪 naar buiten', EXIT.x + EXIT.w / 2, EXIT.y + 1.5, 0.75, '#ffffff', INK);
  }

  drawShelf(ctx, s, name) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(s.x + 0.15, s.y + 0.2, s.w, s.h);
    roundRect(ctx, s.x, s.y, s.w, s.h, 0.12);
    ctx.fillStyle = '#ff9d3b';
    ctx.fill();
    ctx.lineWidth = 0.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = '#ffd9ae';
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
    drawMaterial(ctx, o.material, o.x, o.y - (near ? Math.abs(Math.sin(this.time * 5)) * 0.25 : 0), near ? 1.6 : 1.2);
  }

  drawTills(ctx) {
    for (const o of TILLS) {
      roundRect(ctx, o.x, o.y, o.w, o.h, 0.15);
      ctx.fillStyle = '#5b6472';
      ctx.fill();
      ctx.lineWidth = 0.1;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = '#2f353f';
      ctx.fillRect(o.x + 0.2, o.y + 0.9, o.w - 0.4, o.h - 1.1);
      ctx.fillStyle = '#7fd4ff';
      ctx.fillRect(o.x + 0.3, o.y + 0.25, o.w - 0.6, 0.45);
    }
    plate(ctx, 'Kassa', TILLS[1].x + 0.6, 22.4, '#ffffff', 0.6);
  }

  drawBench(ctx) {
    const { x, y, w, h } = BENCH;
    if (this.complete) {
      const glow = 0.5 + Math.sin(this.time * 5) * 0.3;
      roundRect(ctx, x - 0.6, y - 0.6, w + 1.2, h + 1.2, 0.5);
      ctx.fillStyle = `rgba(255,196,0,${glow})`;
      ctx.fill();
    }
    // Someone from the shop behind it
    ctx.save();
    ctx.translate(x + w / 2, y + h + 0.8);
    ctx.rotate(-Math.PI / 2 + Math.sin(this.time) * 0.2);
    ctx.scale(2.3, 2.3);
    drawWalker(ctx, { shirt: '#2b5fa8', hair: '#6b4226' });
    ctx.restore();
    roundRect(ctx, x, y, w, h, 0.15);
    ctx.fillStyle = '#b98650';
    ctx.fill();
    ctx.lineWidth = 0.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // A blueprint with the tools beside it
    ctx.fillStyle = '#2f6fd0';
    ctx.fillRect(x + 2, y + 0.25, 2, 1);
    text(ctx, '🚀', x + 3, y + 0.78, 0.75);
    text(ctx, '🔨', x + 1, y + 0.78, 0.85);
    text(ctx, '🔧', x + 5, y + 0.78, 0.85);
    plate(ctx, '🚀 Werkbank', x + w / 2, y + h + 2, '#ffd23f', 0.62);
    if (this.complete) text(ctx, '👇', x + w / 2, y - 1.1 - Math.abs(Math.sin(this.time * 3)) * 0.5, 1.4);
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
    const small = Math.min(width, height) < 520;
    const size = small ? 38 : 58;
    const wide = width > height;
    const half = (size * (MATERIALS.length - 1)) / 2;
    const x0 = wide ? width - size * 0.6 - (small ? 26 : 12) : width / 2 - half;
    const y0 = wide ? height / 2 - half : small ? 88 : 108;
    const long = size * (MATERIALS.length + 0.3);
    if (wide) roundRect(ctx, x0 - size * 0.6, y0 - size * 0.65, size * 1.2, long, size * 0.25);
    else roundRect(ctx, x0 - size * 0.65, y0 - size * 0.6, long, size * 1.2, size * 0.25);
    ctx.fillStyle = 'rgba(255,248,225,0.94)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    MATERIALS.forEach((m, i) => {
      const flying = this.taken.find((o) => o.material === m);
      const got = this.have.includes(m.id) && !flying;
      const x = wide ? x0 : x0 + i * size;
      const y = wide ? y0 + i * size : y0;
      ctx.globalAlpha = got ? 1 : 0.35;
      drawMaterial(ctx, m, x, y, size * 0.72);
      ctx.globalAlpha = 1;
      if (got) text(ctx, '✅', x + size * 0.28, y + size * 0.32, size * 0.32);
      if (!flying) return;
      // From the shelf to its place on the list
      flying.t += dt * 1.6;
      const k = Math.min(1, flying.t);
      const sx = (flying.x - this.cam.x) * scale + width / 2;
      const sy = (flying.y - this.cam.y) * scale + height / 2;
      drawMaterial(ctx, m, sx + (x - sx) * k * k, sy + (y - sy) * k * k - Math.sin(k * Math.PI) * 30, size * (1.5 - 0.78 * k));
      if (k >= 1) this.taken.splice(this.taken.indexOf(flying), 1);
    });
  }
}
