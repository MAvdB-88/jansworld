/**
 * Walking around inside a building with a real floor plan (floor.js): several floors with stairs and lifts, furniture,
 * people, and things to do. What never moves is painted once (stills.js); the rest is drawn every frame.
 *
 * A plan is { emoji, name, floors: [Floor], start: { level, x, y, a }, exit: { level, x, y, w, h }, stairs, lifts, words,
 * treasure: { icon, one, many, draw }, lesson(room) }:
 * - stairs: { x, y, w, h, up: 'n', 'e', 's' or 'w', low: the level it starts from }. You walk up them for real: halfway you
 *   are on the next floor, in the same place.
 * - map: [width, height]: the most pixels the map in the corner may take.
 * - lifts: { x, y (its middle), w, h, levels }: rooms made by addLift().
 * - treasure: small things hidden all over the building (floor.treasures: [x, y]); each is found once, for a dragon. With
 *   draw(ctx, t, time) you draw them yourself; otherwise you see the icon.
 */

import { TERRAIN } from '../render.js';
import { treasureId } from '../tally.js';
import { Person } from '../person.js';
import { drawWalker, drawSwimmer, YOU } from '../figures.js';
import { text, plate } from '../interior.js';
import { roundRect } from '../vehicle.js';
import { FACE } from './floor.js';
import { paintSurface } from './surfaces.js';
import { paintLight, paintFaces, paintTops, paintDoorways, drawDoor } from './walls.js';
import { stills } from './stills.js';

const INK = '#2a2230';
const CELL = 0.5; // metres per cell of the distance field
const SHORT = 18.5; // metres you see along the short side of the screen
const SAFE_TIME = 3; // seconds nobody comes after you, after you were caught
const FADE = 0.28;
const DOOR_REACH = 1.9; // metres from which doors open
const SHOW_SPOT = 7; // metres from which you see that there is something to do
const ALL_FOUND = 10; // dragons for finding everything in a building
const ME = 1.95; // how much larger than life you are

const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Building {
  /**
   * make(): the plan, made when you come in for the first time. events: see insideEvents in main.js, with besides toast,
   * sound, showDialog, hold (the game waits), play (it goes on), earn(dragons), has(id) and keep(id) for the treasures
   */
  constructor(make, events) {
    this.make = make;
    this.events = events;
    this.time = 0;
    this.level = 0;
  }

  get floor() {
    return this.plan.floors[this.level];
  }

  get words() {
    return this.plan.words;
  }

  /** Where you are, for the top of the screen */
  get label() {
    const { emoji, name } = this.plan;
    return `${emoji} ${this.room?.sign === false ? name : this.room?.name || name} · ${this.floor.name}`;
  }

  /** What the button does now: the nearest thing to do */
  get action() {
    if (this.fade) return null;
    if (this.act) return this.act.action || null;
    if (this.near) return { icon: this.near.spot.icon, label: this.near.spot.label, run: () => this.near?.spot.run(this, this.near) };
    return this.ride?.off ? { icon: this.ride.icon, label: 'AFSTAPPEN', run: () => this.ride.off(this) } : null;
  }

  open() {
    this.plan = this.make();
    const { floors, stairs = [], treasure } = this.plan;
    for (const s of stairs) for (const level of [s.low, s.low + 1]) floors[level].add(stairsThing(s, level > s.low));
    floors.forEach((floor, level) => {
      floor.finish();
      floor.treasures = (floor.treasures || []).map(([x, y], i) => ({ x, y, id: treasureId(this.plan.id, level, i) }));
      floor.moving = floor.things.filter((t) => t.draw || t.over || t.spot);
      floor.busy = floor.things.filter((t) => t.update);
    });
    this.treasures = floors.flatMap((f) => f.treasures);
    if (treasure) for (const t of this.treasures) t.found = this.events.has(t.id);
  }

  /** You come in through the front door */
  enter() {
    if (!this.plan) this.open();
    const { start } = this.plan;
    this.me = new Person(start.x, start.y, start.a ?? -Math.PI / 2);
    this.act = null; // what you are busy with, such as sliding: { update(dt, building, ctrl): true when it is over, draw, action, look: [x, y] for the camera }
    this.ride = null; // what you push or stand on: { speed, draw(ctx) }
    this.treat = null; // in your hand: { icon, left }
    this.outfit = {};
    this.pals = []; // who comes along with you, on the stairs and in the lift too
    this.glad = null; // everybody cheers: { icon, until }
    this.air = null; // a jump: { t, time, high }
    this.puffs = [];
    this.safe = 0;
    this.wet = false;
    this.seated = false;
    this.fade = { t: FADE, act: null };
    this.go(start.level || 0);
    this.near = null;
  }

  /** To another floor, at once */
  go(level, x = this.me.x, y = this.me.y) {
    this.sendHome();
    if (level !== this.level) this.bringPals(this.floor, this.plan.floors[level], x, y);
    this.level = level;
    this.field = null;
    this.me.x = x;
    this.me.y = y;
    this.cam = null;
    this.veil = 1;
    this.room = null;
    this.choices = null;
  }

  /** Those who come along, and what you ride on, to another floor */
  bringPals(from, to, x, y) {
    const { thing } = this.ride || {};
    if (thing) {
      for (const list of ['things', 'moving', 'busy']) {
        from[list] = from[list].filter((t) => t !== thing);
        to[list].push(thing);
      }
    }
    for (const p of this.pals) {
      from.people = from.people.filter((o) => o !== p);
      to.people.push(p);
      Object.assign(p, { x, y });
    }
  }

  /** Everybody on this floor cheers for a while */
  cheer(icon = '🎉', seconds = 5) {
    this.glad = { icon, until: this.time + seconds };
  }

  leave() {
    for (const p of [...this.pals]) p.part(this);
    this.offer(null);
    this.showChoices();
    stills.clear();
    this.events.exit();
  }

  // ---------- Finding the way ----------

  solid(x, y) {
    return this.floor.solid(x, y) || !!this.barred?.(x, y);
  }

  /** For Person.update, which walks through town and in here the same way */
  terrainAt(x, y) {
    return this.solid(x, y) ? TERRAIN.BLOCKED : TERRAIN.ROAD;
  }

  roomAt(x, y) {
    return this.floor.roomAt(x, y);
  }

  /** Which cells people can walk on, worked out once for each floor */
  get walkable() {
    const { floor } = this;
    if (floor.cells) return floor.cells;
    floor.cols = Math.ceil(floor.width / CELL) + 1;
    const cells = new Uint8Array(floor.cols * (Math.ceil(floor.height / CELL) + 1));
    const r = 0.34;
    const around = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]];
    for (let i = 0; i < cells.length; i++) {
      const x = ((i % floor.cols) + 0.5) * CELL;
      const y = (Math.floor(i / floor.cols) + 0.5) * CELL;
      if (floor.roomAt(x, y)?.closed) continue; // people do not go there: a pool, the street
      if (around.every(([dx, dy]) => !floor.solid(x + dx, y + dy))) cells[i] = floor.roomAt(x, y)?.water ? 2 : 1;
    }
    floor.cells = cells;
    return cells;
  }

  cellAt(x, y) {
    return Math.floor(y / CELL) * this.floor.cols + Math.floor(x / CELL);
  }

  /** How fast somebody goes there: slower in the water */
  paceAt(who) {
    return this.floor.roomAt(who.x, who.y)?.water ? 0.62 : 1;
  }

  /** Steps from every cell to the one nearest to (x, y); -1 where you cannot get. dry: not through the water */
  distances(x, y, dry = false) {
    const cells = dry ? this.walkable.map((c) => (c === 1 ? 1 : 0)) : this.walkable;
    const { cols } = this.floor;
    const dist = new Int16Array(cells.length).fill(-1);
    let start = -1;
    let best = Infinity;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const i = this.cellAt(x + dx * CELL, y + dy * CELL);
        if (cells[i] && dx * dx + dy * dy < best) {
          best = dx * dx + dy * dy;
          start = i;
        }
      }
    }
    if (start < 0) return dist;
    dist[start] = 0;
    const queue = [start];
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      for (const n of [i - 1, i + 1, i - cols, i + cols]) {
        if (cells[n] && dist[n] < 0) {
          dist[n] = dist[i] + 1;
          queue.push(n);
        }
      }
    }
    return dist;
  }

  /** How far everything is from you, a few times a second at most */
  wayToMe() {
    if (!this.field || this.time > this.fieldUntil) {
      this.field = this.distances(this.me.x, this.me.y);
      this.fieldUntil = this.time + 0.2;
    }
    return this.field;
  }

  /** Walks somebody downhill through a distance field; returns the steps left */
  follow(who, field, speed, dt) {
    const { cols } = this.floor;
    const here = this.cellAt(who.x, who.y);
    let next = here;
    let left = field[here] < 0 ? 9999 : field[here];
    // Look one cell around, so they cut corners a little instead of walking in steps
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const i = here + dy * cols + dx;
        if (!(field[i] >= 0) || field[i] >= left) continue;
        if (dx && dy && (field[here + dx] < 0 || field[here + dy * cols] < 0)) continue;
        left = field[i];
        next = i;
      }
    }
    who.step(((next % cols) + 0.5) * CELL, (Math.floor(next / cols) + 0.5) * CELL, speed, dt);
    return left;
  }

  /** Can you walk straight from one point to the other? */
  clear(x0, y0, x1, y1) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.25);
    for (let i = 1; i < n; i++) if (this.floor.solid(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false;
    return true;
  }

  // ---------- Every frame ----------

  update(dt, ctrl) {
    this.time += dt;
    this.veil = Math.max(0, this.veil - dt * 3);
    if (this.fade) {
      const f = this.fade;
      f.t += dt;
      if (f.t >= FADE && f.act) {
        f.act();
        f.act = null;
      }
      if (f.t >= FADE * 2) this.fade = null;
      if (f.t < FADE) return;
    }
    this.safe = Math.max(0, this.safe - dt);
    this.offer(null);
    this.moveMe(dt, ctrl);
    if (!this.plan) return;
    const { me, plan, floor } = this;
    if (plan.exit.level === this.level && inRect(plan.exit, me.x, me.y)) {
      this.leave();
      return;
    }
    if (this.climb()) return;
    this.comeIn(floor.roomAt(me.x, me.y));
    this.updateChair();
    this.updateDoors(dt);
    for (const t of floor.busy) t.update(dt, this);
    if (this.floor !== floor) return; // somebody took us to another floor
    for (const p of floor.people) p.update(dt, this);
    this.findTreasure();
    this.findSpot();
    if (this.treat && (this.treat.left -= dt) <= 0) this.treat = null;
    for (const p of this.puffs) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.fall || 0) * dt;
    }
    this.puffs = this.puffs.filter((p) => p.t < p.life);
    this.showChoices();
  }

  moveMe(dt, ctrl) {
    if (this.air && (this.air.t += dt) >= this.air.time) this.air = null;
    if (this.act) {
      this.near = null;
      if (this.act.update(dt, this, ctrl)) this.act = null;
      return;
    }
    const water = this.room?.water && !this.air;
    const pace = water ? 0.6 : this.ride ? this.ride.speed : this.room?.pace || 1;
    this.me.update(dt, { ...ctrl, speedFactor: pace }, this);
    if (!!water !== this.wet) {
      this.wet = !!water;
      if (water) {
        this.events.sound.splash();
        this.burst(this.me.x, this.me.y, { n: 10, color: '#e6f8ff', speed: 3 });
      }
    }
  }

  /** Pushes you along: a current in the water, a conveyor belt */
  push(vx, vy, dt) {
    this.me.tryMove(this, vx * dt, vy * dt, dt);
  }

  /** On the stairs: halfway you are on the other floor */
  climb() {
    const { me } = this;
    for (const s of this.plan.stairs || []) {
      if ((this.level !== s.low && this.level !== s.low + 1) || !inRect(s, me.x, me.y)) continue;
      const p = { n: (s.y + s.h - me.y) / s.h, s: (me.y - s.y) / s.h, e: (me.x - s.x) / s.w, w: (s.x + s.w - me.x) / s.w }[s.up];
      const up = this.level === s.low;
      if (up ? p < 0.6 : p > 0.4) continue;
      this.go(up ? s.low + 1 : s.low);
      this.events.stairs(this.level);
      return true;
    }
    return false;
  }

  /** You walk from one room into another */
  comeIn(room) {
    if (room === this.room) return;
    this.room = room;
    if (!room) return;
    if (room.own) {
      room.teacher?.say(this.words.welcome, 4);
      this.events.welcome(room, !room.seen);
    } else if (room.hello && !room.seen) this.events.toast(room.hello, 4.5);
    room.seen = true;
    room.enter?.(this);
  }

  /** Sitting down on your own chair starts the lesson; get up first for another one */
  updateChair() {
    const chair = this.room?.chair;
    if (!chair) {
      this.seated = false;
      return;
    }
    const d = Math.hypot(this.me.x - chair.x, this.me.y - chair.y);
    if (d > 1.6) this.seated = false;
    if (d < 0.75 && !this.seated && !this.act) {
      this.seated = true;
      Object.assign(this.me, { x: chair.x, y: chair.y, angle: chair.a ?? -Math.PI / 2, speed: 0 });
      this.events.lesson(this.room);
    }
  }

  updateDoors(dt) {
    const { me, floor } = this;
    for (const d of floor.doors) {
      if (d.kind === 'open' || d.locked) continue;
      const close = (p) => Math.abs(p.x - d.x) < DOOR_REACH && Math.abs(p.y - d.y) < DOOR_REACH;
      const want = d.shut?.(this) ? 0 : close(me) || floor.people.some((p) => p.walking > 0 && close(p)) ? 1 : 0;
      d.open = clamp(d.open + Math.sign(want - d.open) * dt * 5, 0, 1);
      if (Math.abs(want - d.open) < dt * 5) d.open = want;
    }
  }

  findSpot() {
    const { me } = this;
    let best = Infinity;
    this.near = null;
    if (this.act) return;
    const look = (t) => {
      const s = t.spot;
      if (!s || (s.when && !s.when(this, t))) return;
      const d = Math.hypot(t.x + (s.dx || 0) - me.x, t.y + (s.dy || 0) - me.y);
      const rank = d + (s.last ? 10 : 0); // whoever comes along with you is always near: other things first
      if (d < (s.r || 1.7) && rank < best) {
        best = rank;
        this.near = t;
      }
    };
    this.floor.moving.forEach(look);
    this.floor.people.forEach(look);
  }

  findTreasure() {
    const { treasure } = this.plan;
    if (!treasure) return;
    for (const t of this.floor.treasures) {
      if (t.found || Math.hypot(t.x - this.me.x, t.y - this.me.y) > 0.95) continue;
      t.found = true;
      this.events.keep(t.id);
      this.events.earn(1);
      this.burst(t.x, t.y, { n: 12, icon: '✨', speed: 2.5 });
      const left = this.treasures.filter((o) => !o.found).length;
      this.events.sound.chime();
      if (left) {
        const here = this.floor.treasures.filter((o) => !o.found).length;
        this.events.toast(`${treasure.icon} ${treasure.one} gevonden! +1 🐉<small>Nog ${left}, ${here ? `waarvan ${here} op deze verdieping` : 'allemaal op een andere verdieping'}.</small>`, 3);
      } else {
        this.events.earn(ALL_FOUND);
        this.events.sound.fanfare();
        this.burst(t.x, t.y, { n: 40, icon: '🎉', speed: 6 });
        this.events.toast(`🏆 Alle ${this.treasures.length} ${treasure.many} gevonden!<small>+${ALL_FOUND} extra draken 🐉</small>`, 6);
      }
    }
  }

  // ---------- Caught ----------

  /** A teacher has you: out of the room, in front of the door */
  caught(teacher) {
    this.safe = SAFE_TIME + FADE;
    teacher.say('Hebbes!', 1.5);
    this.events.caught(teacher.room);
    this.fade = {
      t: 0,
      act: () => {
        const [x, y] = teacher.room.out || this.outside(teacher.room);
        Object.assign(this.me, { x, y, speed: 0 });
        this.sendHome();
        this.cam = null;
      }
    };
  }

  /** In front of the door of a room */
  outside(room) {
    for (const d of this.floor.doors) {
      for (const [dx, dy] of [[0, 1.4], [0, -1.4], [1.4, 0], [-1.4, 0]]) {
        if ((d.dir === 'h') === (dx !== 0)) continue;
        if (this.roomAt(d.x - dx, d.y - dy) === room && this.roomAt(d.x + dx, d.y + dy) !== room && !this.solid(d.x + dx, d.y + dy)) return [d.x + dx, d.y + dy];
      }
    }
    return [this.plan.start.x, this.plan.start.y];
  }

  /** All teachers back to their lesson */
  sendHome() {
    if (this.plan) for (const p of this.floor.people) p.goHome?.();
  }

  // ---------- Fun ----------

  /** Little things that fly around: icon or color; n of them, speed in m/s, life in seconds */
  burst(x, y, { n = 8, icon = null, color = '#ffd23f', speed = 3, life = 0.9, size = 0.5, fall = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.6);
      this.puffs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: life * (0.6 + Math.random() * 0.4), icon, color, size, fall });
    }
    if (this.puffs.length > 160) this.puffs.splice(0, this.puffs.length - 160);
  }

  jump(time = 0.5, high = 1) {
    this.air = { t: 0, time, high };
  }

  eat(icon, name) {
    this.treat = { icon, left: 25 };
    this.events.sound.chomp();
    if (name) this.events.toast(`${icon} Mmm, ${name}!`, 2);
  }

  /** Buttons to choose from, as long as this is called every frame: { icon, label, run, on } */
  offer(list) {
    this.choices = list;
  }

  showChoices() {
    const el = document.getElementById('choices');
    if (!el) return;
    const key = this.choices ? this.choices.map((c) => c.icon + c.label + !!c.on).join() : '';
    if (key === this.shown) return;
    this.shown = key;
    el.classList.toggle('hidden', !key);
    el.replaceChildren(...(this.choices || []).map((c) => {
      const button = document.createElement('button');
      button.className = `round-btn${c.on ? ' on' : ''}`;
      button.append(c.icon);
      const label = document.createElement('span');
      label.textContent = c.label;
      button.append(label);
      button.addEventListener('click', () => c.run());
      return button;
    }));
  }

  // ---------- Drawing ----------

  /** The part of a floor that never changes; box in metres */
  paint(ctx, box, floor = this.floor) {
    const level = this.plan.floors.indexOf(floor);
    if (floor.ground === 'below' && level > 0) this.paintBelow(ctx, box, this.plan.floors[level - 1]);
    else paintSurface(ctx, box, floor.ground, floor.groundColors);
    const seen = (t) => t.x + t.reach > box.x && t.x - t.reach < box.x + box.w && t.y + t.reach > box.y && t.y - t.reach < box.y + box.h;
    const layer = (name) => {
      for (const t of floor.things) {
        if (t.layer !== name || !t.paint || !seen(t)) continue;
        ctx.save();
        ctx.translate(t.x, t.y);
        if (t.a) ctx.rotate(t.a);
        t.paint(ctx, t);
        ctx.restore();
      }
    };
    layer('ground');
    for (const r of floor.rooms) {
      const x = Math.max(r.x, box.x);
      const y = Math.max(r.y, box.y);
      const w = Math.min(r.right, box.x + box.w) - x;
      const h = Math.min(r.bottom, box.y + box.h) - y;
      if (w <= 0 || h <= 0 || r.see) continue;
      if (r.poly) {
        ctx.save();
        ctx.beginPath();
        r.poly.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q)));
        ctx.clip();
        paintSurface(ctx, { x, y, w, h }, r.surface, r.colors);
        ctx.restore();
      } else paintSurface(ctx, { x, y, w, h }, r.surface, r.colors);
      // A soft shadow along the walls
      if (!r.outdoor && !r.water && !r.poly) {
        ctx.strokeStyle = 'rgba(50,25,40,0.10)';
        ctx.lineWidth = 0.9;
        ctx.strokeRect(r.x, r.y, r.w, r.h);
      }
    }
    paintDoorways(ctx, floor, box);
    layer('floor');
    paintLight(ctx, floor, box);
    paintFaces(ctx, floor, box);
    layer('wall');
    layer('stuff');
    paintTops(ctx, floor, box);
    layer('top');
    this.paintSigns(ctx, floor, box);
  }

  /** What you see around a floor upstairs: the storey below, with its yard and trees, and roofs where there are rooms */
  paintBelow(ctx, box, floor) {
    const level = this.plan.floors.indexOf(floor);
    if (floor.ground === 'below' && level > 0) this.paintBelow(ctx, box, this.plan.floors[level - 1]);
    else paintSurface(ctx, box, floor.ground, floor.groundColors);
    const part = (r, more = 0) => {
      const x = Math.max(r.x - more, box.x - 1);
      const y = Math.max(r.y - more, box.y - 1);
      return { x, y, w: Math.min(r.right + more, box.x + box.w + 1) - x, h: Math.min(r.bottom + more, box.y + box.h + 1) - y };
    };
    const here = (r, more) => {
      const p = part(r, more);
      return p.w > 0 && p.h > 0;
    };
    const shape = (r, more = 0) => {
      ctx.beginPath();
      if (r.poly) r.poly.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q)));
      else ctx.rect(r.x - more, r.y - more, r.w + more * 2, r.h + more * 2);
      ctx.closePath();
    };
    for (const r of floor.rooms) {
      if (!r.outdoor || !here(r)) continue;
      ctx.save();
      shape(r);
      ctx.clip();
      paintSurface(ctx, part(r), r.surface, r.colors);
      ctx.restore();
    }
    for (const name of ['ground', 'floor', 'stuff', 'top']) {
      for (const t of floor.things) {
        if (t.layer !== name || !t.paint || t.x + t.reach < box.x || t.x - t.reach > box.x + box.w || t.y + t.reach < box.y || t.y - t.reach > box.y + box.h) continue;
        const r = floor.roomAt(t.x, t.y);
        if (r && !r.outdoor) continue;
        ctx.save();
        ctx.translate(t.x, t.y);
        if (t.a) ctx.rotate(t.a);
        t.paint(ctx, t);
        t.far?.(ctx);
        ctx.restore();
      }
    }
    const roofs = floor.rooms.filter((r) => !r.outdoor && !r.see && here(r, 1));
    ctx.fillStyle = 'rgba(20,20,40,0.22)';
    for (const r of roofs) ctx.fillRect(r.x + 0.5, r.y + 0.7, r.w + 0.7, r.h + 0.7);
    ctx.fillStyle = ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    for (const r of roofs) shape(r, 0.42), ctx.fill(), r.poly && ctx.stroke();
    for (const r of roofs) {
      ctx.save();
      shape(r, 0.34);
      ctx.clip();
      paintSurface(ctx, part(r, 0.34), 'roof', [r.roof || floor.roof || '#8d8f98']);
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(196,222,240,0.42)'; // the air in between
    ctx.fillRect(box.x, box.y, box.w, box.h);
  }

  /** The names of the rooms, next to their doors */
  paintSigns(ctx, floor, box) {
    for (const r of floor.rooms) {
      if (r.sign === false || !(r.sign || r.name)) continue;
      const name = r.own ? `⭐ ${r.name}: ${this.words.sign}` : r.sign || r.name;
      const size = 0.58;
      const wide = plateWidth(ctx, name, size);
      const d = floor.doors.find((o) => (o.dir === 'h' ? (Math.abs(o.y - r.y) < 0.1 || Math.abs(o.y - r.bottom) < 0.1) && o.x > r.x && o.x < r.right
        : (Math.abs(o.x - r.x) < 0.1 || Math.abs(o.x - r.right) < 0.1) && o.y > r.y && o.y < r.bottom) && o.sign !== false);
      if (!d) continue;
      // On the side of the door where most of the room itself is, so it does not hang on the neighbour's wall
      const left = r.signLeft ?? (d.dir === 'h' && d.x + d.w / 2 + wide + 0.5 > r.right && d.x > r.cx);
      let x = d.x + (left ? -1 : 1) * (d.w / 2 + 0.35 + wide / 2);
      let y = d.dir === 'h' ? (Math.abs(d.y - r.bottom) < 0.1 ? d.y + 0.15 + FACE * 0.45 : d.y - 0.62) : d.y - d.w / 2 - 0.55;
      if (d.dir === 'v') x = d.x + (Math.abs(d.x - r.x) < 0.1 ? -1 : 1) * (wide / 2 + 0.35);
      if (r.signAt) [x, y] = [r.x + r.signAt[0], r.y + r.signAt[1]];
      if (x + wide < box.x || x - wide > box.x + box.w || y + 1 < box.y || y - 1 > box.y + box.h) continue;
      plate(ctx, name, x, y, r.own ? '#ffd23f' : '#ffffff', size);
    }
  }

  /** Fills the screen; width and height in CSS pixels */
  draw(ctx, width, height, dpr, dt) {
    const { me, floor } = this;
    const scale = clamp(Math.min(width, height) / (this.zoomOut || SHORT), 19, 70);
    const ppm = stills.fit(scale * dpr);
    const W = Math.round(width * dpr);
    const H = Math.round(height * dpr);
    // The camera follows you, and stays over the building when that is larger than the screen
    const along = (p, size, screen) => {
      const half = screen / ppm / 2;
      const pad = 3;
      return size + pad * 2 <= half * 2 ? size / 2 : clamp(p, half - pad, size + pad - half);
    };
    const [ex, ey] = this.act?.look || [me.x, me.y];
    const want = { x: along(ex, floor.width, W), y: along(ey, floor.height, H) };
    this.cam ||= want;
    const k = Math.min(1, dt * 7);
    this.cam = { x: this.cam.x + (want.x - this.cam.x) * k, y: this.cam.y + (want.y - this.cam.y) * k };
    const shake = this.shake ? Math.sin(this.time * 50) * this.shake * ppm : 0;
    const left = Math.round(this.cam.x * ppm - W / 2);
    const top = Math.round(this.cam.y * ppm - H / 2 + shake);
    stills.draw(ctx, `${this.plan.id}${this.level}`, ppm, left, top, W, H, (c, box) => this.paint(c, box, floor));
    ctx.setTransform(ppm, 0, 0, ppm, -left, -top);
    const view = { x: left / ppm, y: top / ppm, w: W / ppm, h: H / ppm };
    this.view = view;
    this.lens = { ppm, left, top }; // from metres to pixels of the canvas
    this.drawMoving(ctx, view);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawPlan(ctx, width, height, dpr);
    const dark = Math.max(this.fade ? 1 - Math.abs(this.fade.t - FADE) / FADE : 0, this.veil * 0.85);
    if (dark > 0) {
      ctx.fillStyle = `rgba(20,12,24,${clamp(dark, 0, 1)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  drawMoving(ctx, view) {
    const { floor, me } = this;
    const seen = (t, more = 0) => t.x + more > view.x && t.x - more < view.x + view.w && t.y + more > view.y && t.y - more < view.y + view.h;
    for (const r of floor.rooms) if (r.water && r.x < view.x + view.w && r.right > view.x && r.y < view.y + view.h && r.bottom > view.y) this.drawWaves(ctx, r, view);
    const things = floor.moving.filter((t) => seen(t, t.reach));
    const each = (what) => {
      for (const t of things) {
        if (!t[what]) continue;
        ctx.save();
        ctx.translate(t.x, t.y);
        if (t.a) ctx.rotate(t.a);
        t[what](ctx, this, t);
        ctx.restore();
      }
    };
    each('draw');
    for (const d of floor.doors) if (seen(d, 3)) drawDoor(ctx, d);
    for (const t of floor.treasures) if (!t.found && seen(t, 1)) this.drawTreasure(ctx, t);
    const people = floor.people.filter((p) => seen(p, 1.5));
    for (const p of people) if (p.y <= me.y) p.draw(ctx, this);
    this.drawMe(ctx);
    for (const p of people) if (p.y > me.y) p.draw(ctx, this);
    each('over');
    this.drawDark(ctx, view);
    this.drawPuffs(ctx);
    for (const p of people) p.over(ctx, this);
    this.drawSpots(ctx, [...things, ...people]);
    for (const p of people) if (p.talk > 0) this.bubble(ctx, p.words, p, view);
  }

  /** Light that plays on the water */
  drawWaves(ctx, r, view) {
    ctx.save();
    ctx.beginPath();
    if (r.poly) r.poly.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q)));
    else ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.33)';
    ctx.lineWidth = 0.1;
    ctx.beginPath();
    const top = Math.max(r.y, view.y);
    const bottom = Math.min(r.bottom, view.y + view.h);
    const [from, to] = [Math.max(r.x, view.x), Math.min(r.right, view.x + view.w)];
    for (let j = Math.floor(top / 1.3); j * 1.3 < bottom; j++) {
      const y = j * 1.3 + 0.4;
      const drift = Math.sin(this.time * 0.8 + j) * 0.5 + (j % 2) * 1.5;
      for (let i = Math.floor((from - 2) / 3); i * 3 < to; i++) {
        const x = i * 3 + drift;
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 0.4, y - 0.32, x + 0.8, y);
        ctx.quadraticCurveTo(x + 1.2, y + 0.32, x + 1.6, y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  drawMe(ctx) {
    const { me } = this;
    if (this.act?.draw) {
      this.act.draw(ctx, this);
      return;
    }
    if (this.wet) {
      drawSwimmer(ctx, me.x, me.y, me.angle, me.speed > 0.2 ? me.stride * 1.6 : this.time * 2, { cap: YOU.hair, skin: YOU.shirt, size: 1.1 });
      return;
    }
    this.drawYou(ctx, me.x, me.y, me.angle, me.speed > 0.2 ? me.stride : null);
  }

  /** You, on foot; in the air you are larger and your shadow stays behind */
  drawYou(ctx, x, y, a, stride = null) {
    const up = this.air ? Math.sin((this.air.t / this.air.time) * Math.PI) * this.air.high : 0;
    if (up > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(x + 0.2 + up * 0.5, y + 0.3 + up * 0.9, 0.7, 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(x, y - up * 0.5);
    ctx.rotate(a);
    this.ride?.draw?.(ctx, this);
    ctx.scale(ME + up * 0.8, ME + up * 0.8);
    drawWalker(ctx, { ...YOU, ...this.outfit }, this.ride?.stand ? null : stride);
    ctx.restore();
    if (this.outfit.hat) text(ctx, this.outfit.hat, x, y - 0.15 - up * 0.5, 0.9);
    if (this.treat) text(ctx, this.treat.icon, x + Math.cos(a + 0.7) * 0.85, y + Math.sin(a + 0.7) * 0.85, 0.75);
  }

  drawTreasure(ctx, t) {
    const beat = Math.sin(this.time * 3 + t.x);
    ctx.fillStyle = `rgba(255,214,60,${0.3 + beat * 0.12})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 0.62 + beat * 0.08, 0, Math.PI * 2);
    ctx.fill();
    const { icon, draw } = this.plan.treasure;
    if (!draw) {
      text(ctx, icon, t.x, t.y - 0.08 - Math.abs(beat) * 0.1, 0.8);
      return;
    }
    ctx.save();
    ctx.translate(t.x, t.y - 0.05 - Math.abs(beat) * 0.08);
    draw(ctx, t, this.time);
    ctx.restore();
  }

  /**
   * Dark rooms, such as the attic and the theatre. room.dark: from 0 to 1, or a function that gives it; room.lights(building):
   * where there is light, as [x, y, radius, colour]. The dark is painted on a very small canvas, because it is blurred anyway.
   */
  drawDark(ctx, view) {
    const rooms = [];
    for (const r of this.floor.rooms) {
      const dark = typeof r.dark === 'function' ? r.dark(this) : r.dark;
      if (dark && r.x < view.x + view.w && r.right > view.x && r.y < view.y + view.h && r.bottom > view.y) rooms.push([r, dark]);
    }
    if (!rooms.length) return;
    this.shadow ||= document.createElement('canvas');
    const canvas = this.shadow;
    const k = 10; // pixels per metre
    const w = Math.ceil(view.w * k);
    const h = Math.ceil(view.h * k);
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    const c = canvas.getContext('2d');
    c.setTransform(k, 0, 0, k, -view.x * k, -view.y * k);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(view.x, view.y, view.w, view.h);
    const lights = [];
    for (const [r, dark] of rooms) {
      c.fillStyle = `rgba(14,8,34,${dark})`;
      c.fillRect(r.x, r.y, r.w, r.h);
      lights.push(...(r.lights?.(this) || []));
    }
    c.globalCompositeOperation = 'destination-out';
    for (const [x, y, radius] of lights) {
      const g = c.createRadialGradient(x, y, radius * 0.25, x, y, radius);
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    ctx.drawImage(canvas, view.x, view.y, w / k, h / k);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, radius, color] of lights) {
      if (!color) continue;
      const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    ctx.restore();
  }

  drawPuffs(ctx) {
    for (const p of this.puffs) {
      ctx.globalAlpha = 1 - p.t / p.life;
      if (p.icon) text(ctx, p.icon, p.x, p.y, p.size);
      else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Something to do here: its picture floats above it when you are not far away */
  drawSpots(ctx, things) {
    const { me } = this;
    if (this.act) return;
    for (const t of things) {
      const s = t.spot;
      if (!s || s.quiet || (s.when && !s.when(this, t))) continue;
      const x = t.x + (s.ix ?? s.dx ?? 0);
      const y = t.y + (s.iy ?? s.dy ?? 0) - 1.2;
      const d = Math.hypot(x - me.x, y - me.y);
      if (d > SHOW_SPOT) continue;
      const now = t === this.near;
      const r = now ? 0.72 + Math.sin(this.time * 6) * 0.05 : 0.48;
      const lift = Math.abs(Math.sin(this.time * 2.5 + t.x)) * 0.15;
      ctx.globalAlpha = now ? 1 : clamp((SHOW_SPOT - d) / 2, 0, 0.92);
      ctx.beginPath();
      ctx.arc(x, y - lift, r, 0, Math.PI * 2);
      ctx.fillStyle = now ? '#ffd23f' : '#ffffff';
      ctx.fill();
      ctx.lineWidth = 0.08;
      ctx.strokeStyle = INK;
      ctx.stroke();
      text(ctx, s.icon, x, y - lift + 0.03, r * 1.2);
      ctx.globalAlpha = 1;
    }
    const chair = this.room?.chair;
    if (chair && !this.seated) text(ctx, '👇', chair.x, chair.y - 1.5 - Math.abs(Math.sin(this.time * 3)) * 0.4, 1.1);
  }

  /** What somebody says: above their head, or below their feet when you stand there. Always on the screen */
  bubble(ctx, words, who, view) {
    const size = 0.52;
    const half = plateWidth(ctx, words, size) / 2;
    const at = clamp(who.x, view.x + half + 0.3, view.x + view.w - half - 0.3);
    const { me } = this;
    const covers = me.y < who.y - 0.3 && me.y > who.y - 2.9 && Math.abs(me.x - at) < half + 0.7;
    const way = covers ? 1 : -1;
    const y = who.y + way * 1.65;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(who.x - 0.26, y - way * 0.3);
    ctx.lineTo(who.x + 0.26, y - way * 0.3);
    ctx.lineTo(who.x, y - way * 0.8);
    ctx.fill();
    plate(ctx, words, at, y, '#ffffff', size);
  }

  /** The floor plan in the corner, with you in it */
  drawPlan(ctx, width, height, dpr) {
    const { floor, me } = this;
    const u = Math.min(width, height) <= 520 ? 0.62 : 1;
    const [wide, high] = this.plan.map || [210, 150]; // the most room there is for it
    const k = Math.min((wide * u) / floor.width, (high * u) / floor.height);
    const w = floor.width * k;
    const h = floor.height * k;
    if (!floor.chart || floor.chartSize !== k * dpr) {
      floor.chart = this.makeChart(floor, k * dpr);
      floor.chartSize = k * dpr;
    }
    const pad = 9 * u;
    const x = width - w - pad * 2 - 12 * u;
    const y = 12 * u;
    const foot = this.plan.treasure ? 24 * u : 0;
    this.chartAt = { x: x + pad, y: y + pad, k, u };
    roundRect(ctx, x, y, w + pad * 2, h + pad * 2 + foot, 12 * u);
    ctx.fillStyle = 'rgba(255,250,238,0.9)';
    ctx.fill();
    ctx.lineWidth = 2.5 * u;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.drawImage(floor.chart, x + pad, y + pad, w, h);
    const beat = 1 + Math.sin(this.time * 5) * 0.18;
    ctx.beginPath();
    ctx.arc(x + pad + me.x * k, y + pad + me.y * k, 5.5 * u * beat, 0, Math.PI * 2);
    ctx.fillStyle = '#e8252a';
    ctx.fill();
    ctx.lineWidth = 2 * u;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    if (foot) {
      const found = this.treasures.filter((t) => t.found).length;
      text(ctx, `${this.plan.treasure.icon} ${found} / ${this.treasures.length}`, x + pad + w / 2, y + pad * 1.4 + h + foot / 2, 15 * u, INK);
    }
  }

  makeChart(floor, k) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(floor.width * k);
    canvas.height = Math.ceil(floor.height * k);
    const ctx = canvas.getContext('2d');
    ctx.scale(k, k);
    for (const r of floor.rooms) {
      if (r.see) continue;
      const color = r.plan || (r.water ? '#4fb9e8' : r.outdoor ? '#a9cf8a' : r.own ? '#ffd23f' : Array.isArray(r.colors) ? r.colors[0] : r.colors) || '#e6dccb';
      ctx.beginPath();
      if (r.poly) r.poly.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q)));
      else ctx.rect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    for (const w of floor.walls) {
      if (w.look === 'rail' || w.look === 'low') continue;
      ctx.lineWidth = (w.look === 'outer' ? 2.4 : 1.3) / k;
      ctx.beginPath();
      if (w.dir === 'slant') ctx.moveTo(w.x0, w.y0), ctx.lineTo(w.x1, w.y1);
      else if (w.dir === 'h') ctx.moveTo(w.from, w.at), ctx.lineTo(w.to, w.at);
      else ctx.moveTo(w.at, w.from), ctx.lineTo(w.at, w.to);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    for (const s of this.plan.stairs || []) {
      if (floor !== this.plan.floors[s.low] && floor !== this.plan.floors[s.low + 1]) continue;
      text(ctx, '🪜', s.x + s.w / 2, s.y + s.h / 2, 15 / k);
    }
    for (const l of this.plan.lifts || []) if (l.levels.includes(this.plan.floors.indexOf(floor))) text(ctx, '🛗', l.x, l.y, 15 / k);
    return canvas;
  }
}

export function plateWidth(ctx, s, size) {
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  return ctx.measureText(s).width + size;
}

/** A flight of stairs, on the floor where it starts (from above: false) and on the one where it ends */
function stairsThing(s, above) {
  const flat = s.up === 'e' || s.up === 'w';
  const wall = 0.16;
  // Rails along both sides, and a wall at the end where there is no floor on this storey
  const boxes = flat ? [[-s.w / 2, -s.h / 2, s.w, wall], [-s.w / 2, s.h / 2 - wall, s.w, wall]] : [[-s.w / 2, -s.h / 2, wall, s.h], [s.w / 2 - wall, -s.h / 2, wall, s.h]];
  const closed = above ? { e: 'w', w: 'e', n: 's', s: 'n' }[s.up] : s.up;
  boxes.push({
    n: [-s.w / 2, -s.h / 2, s.w, wall], s: [-s.w / 2, s.h / 2 - wall, s.w, wall],
    w: [-s.w / 2, -s.h / 2, wall, s.h], e: [s.w / 2 - wall, -s.h / 2, wall, s.h]
  }[closed]);
  const paint = (ctx) => {
    const long = flat ? s.w : s.h;
    const n = Math.round(long / 0.52);
    ctx.fillStyle = INK;
    ctx.fillRect(-s.w / 2 - 0.08, -s.h / 2 - 0.08, s.w + 0.16, s.h + 0.16);
    const [r, g, b] = s.color || [222, 200, 164];
    for (let i = 0; i < n; i++) {
      const p = (i + 0.5) / n; // the share of the way up
      const light = above ? 0.25 + 0.75 * p ** 1.3 : 0.72 + 0.28 * p;
      ctx.fillStyle = `rgb(${r * light},${g * light},${b * light})`;
      const at = s.up === 'e' || s.up === 's' ? i / n : 1 - (i + 1) / n;
      const edge = s.up === 'e' || s.up === 's' ? at : at + 1 / n;
      if (flat) ctx.fillRect(-s.w / 2 + at * s.w, -s.h / 2, s.w / n + 0.01, s.h);
      else ctx.fillRect(-s.w / 2, -s.h / 2 + at * s.h, s.w, s.h / n + 0.01);
      ctx.fillStyle = s.strip && i % 2 === 0 ? s.strip : 'rgba(42,34,48,0.5)';
      const wide = s.strip && i % 2 === 0 ? 0.12 : 0.06;
      if (flat) ctx.fillRect(-s.w / 2 + edge * s.w - wide / 2, -s.h / 2, wide, s.h);
      else ctx.fillRect(-s.w / 2, -s.h / 2 + edge * s.h - wide / 2, s.w, wide);
    }
    for (const [x, y, w, h] of boxes) {
      ctx.fillStyle = s.rail || '#7a4a2a';
      ctx.fillRect(x, y, w, h);
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = INK;
      ctx.strokeRect(x, y, w, h);
    }
    // An arrow in the direction you walk
    ctx.save();
    ctx.rotate({ e: 0, s: Math.PI / 2, w: Math.PI, n: -Math.PI / 2 }[above ? closed : s.up]);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    [[-0.8, -0.2], [0.1, -0.2], [0.1, -0.55], [0.85, 0], [0.1, 0.55], [0.1, 0.2], [-0.8, 0.2]].forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  return { x: s.x + s.w / 2, y: s.y + s.h / 2, boxes, reach: Math.hypot(s.w, s.h) / 2 + 0.3, layer: 'floor', paint };
}
