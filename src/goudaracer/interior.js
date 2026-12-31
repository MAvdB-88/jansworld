/**
 * Walking around inside a building, seen from above. The floor plan (school.js, spinnerij.js, chocolate.js) has floors with
 * rooms along a corridor, and stairs. In every classroom a lesson is going on: walk in and the teacher gets
 * angry and comes after you, until you are caught, you get away, or you reach your own class. In your own class
 * the teacher is happy to see you, and sitting down on your own chair starts the lesson (quiz.js, drums.js, theatre.js).
 *
 * Teachers find their way with a distance field: how far every bit of floor is from the player.
 */

import { TERRAIN } from './render.js';
import { Person } from './person.js';
import { drawWalker } from './figures.js';
import { roundRect } from './vehicle.js';

const INK = '#2a2230';
const CELL = 0.5; // metres per cell of the distance field
const TEACHER_SPEED = 4.2; // a little slower than you can run (5)
const STARTLED = 0.8; // seconds before the teacher starts running
const GIVE_UP_TIME = 9;
const GIVE_UP_DIST = 17; // metres to walk
const CATCH = 1.15;
const SAFE_TIME = 3; // seconds nobody comes after you, after you were caught
const FADE = 0.28;
const STAIRS_AT = 4.6; // metres up the stairs where you arrive at the other floor

const SHIRTS = ['#e8443a', '#3586e8', '#46b84f', '#f5c22e', '#b05ce8', '#ff8a3d', '#1f8a8a', '#f2f2f2', '#ff6fae'];
const HAIR = ['#3b2414', '#6b4226', '#e8b04a', '#1d1d1d', '#a3522a'];

const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** The desks of a classroom, the children behind them and the teacher in front */
function furnish(room, seed) {
  room.things = []; // { x, y, w, h } you cannot walk through
  room.desks = [];
  if (room.kind === 'library') {
    for (const x of [1.2, 4.2, 7.2]) for (const y of [4.2, 6.9]) room.things.push({ x: room.x + x, y: room.y + y, w: 2.2, h: 0.8, shelf: true });
    if (room.shelf) {
      // A reading table with books on it, and your spot in front of it
      room.down = -1;
      room.table = { x: room.x + 4.35, y: room.y + 0.6, w: 2.8, h: 1.1 };
      room.things.push(room.table);
      room.chair = { x: room.x + 5.75, y: room.y + 2.5 };
    }
    return;
  }
  if (room.kind === 'gym') {
    room.ball = { x: room.x + 5, y: room.y + 5.5, vx: 0, vy: 0, turn: 0 };
    room.things.push({ x: room.x + 0.4, y: room.y + 8.4, w: 2.4, h: 1.2, mat: true });
    return;
  }
  if (room.kind === 'store') {
    for (const x of [1.2, 4.6, 8]) for (const y of [3.6, 6.6]) room.things.push({ x: room.x + x, y: room.y + y, w: 2, h: 1.2 });
    return;
  }
  if (!['class', 'music', 'drums', 'theatre'].includes(room.kind)) return;
  const down = room.side === 'bottom' ? 1 : -1; // the way the children look: at the board, away from the corridor
  const front = down > 0 ? room.y + room.h : room.y;
  room.down = down;
  let n = seed;
  const rows = room.kind === 'class' ? [3.5, 5.3, 7.1] : room.kind === 'music' ? [3.8, 6.4] : [];
  for (const back of rows) {
    for (const x of room.kind === 'class' ? [1.7, 4.3, 6.9, 9.5] : [2, 5.75, 9.5]) {
      n = (n * 1103515245 + 12345) & 0x7fffffff;
      const desk = {
        x: room.x + x, y: front - down * back, shirt: SHIRTS[n % SHIRTS.length], hair: HAIR[(n >> 5) % HAIR.length],
        longHair: !!((n >> 9) & 1), phase: (n >> 3) % 100
      };
      desk.mine = room.own && back === 7.1 && x === 6.9;
      if (room.play) desk.plays = room.play[room.desks.length % room.play.length];
      room.desks.push(desk);
      // The desk, with the child behind it; your own chair is free
      const top = desk.mine ? desk.y - 0.35 : down > 0 ? desk.y - 1.2 : desk.y - 0.35;
      room.things.push({ x: desk.x - 0.75, y: top, w: 1.5, h: desk.mine ? 0.7 : 1.55 });
    }
  }
  const mine = room.desks.find((d) => d.mine);
  if (mine) room.chair = { x: mine.x, y: mine.y - down * 0.95 };
  if (room.kind === 'drums') {
    // Your drum kit in the middle, looking at the board, with the stool behind it
    room.kit = { x: room.x + 5.75, y: front - down * 4.6 };
    room.chair = { x: room.kit.x, y: room.kit.y - down * 1.75 };
    room.things.push({ x: room.kit.x - 1.7, y: room.kit.y - 0.85, w: 3.4, h: 1.7 });
    for (const x of [0.4, 9.9]) room.things.push({ x: room.x + x, y: front - down * 1.4 - 0.6, w: 1.2, h: 1.2, amp: true });
  }
  if (room.kind === 'theatre') {
    // The star in front of the mirror, and a bench for the audience on either side of the door
    room.chair = { x: room.x + room.w / 2, y: front - down * 3.6 };
    room.cast = [];
    for (const x of [1, 7.3]) {
      room.things.push({ x: room.x + x, y: front - down * 6.9 - 0.35, w: 3.2, h: 0.7, bench: true });
      for (const i of [0, 1, 2]) {
        const k = room.cast.length;
        room.cast.push({ x: room.x + x + 0.6 + i, y: front - down * 6.9, shirt: SHIRTS[k], hair: HAIR[k % HAIR.length], longHair: k % 2 === 0, phase: k * 1.7 });
      }
    }
  }
  const home = { x: room.x + room.w / 2, y: front - down * 1.6 };
  room.teacher = { room, home, x: home.x, y: home.y, angle: 0, state: 'teach', time: 0, stride: 0, phase: seed, say: '', sayTime: 0 };
}

export class Interior {
  /**
   * plan: the floor plan; events: caught(room), chased(room), escaped(), welcome(room), lesson(room), exit(),
   * stairs(floor), kick()
   */
  constructor(plan, events) {
    this.plan = plan;
    this.events = events;
    this.words = plan.words; // what the teachers say
    this.floors = plan.floors.map((floor, f) => {
      const rooms = floor.rooms.map((r) => ({ ...r }));
      rooms.forEach((r, i) => furnish(r, f * 100 + i * 17 + 7));
      return { ...floor, rooms };
    });
    this.floor = 0;
    this.time = 0;
    this.fade = null; // { t, act }: dark for a moment, and act() when it is darkest
    this.safe = 0;
    this.field = null;
    this.fieldTimer = 0;
    this.cols = Math.ceil((plan.width + 1) / CELL);
    this.rows = Math.ceil((plan.height + 1) / CELL);
    this.cam = { x: 0, y: 0 };
  }

  get rooms() {
    return this.floors[this.floor].rooms;
  }

  get floorName() {
    return this.floors[this.floor].name;
  }

  /** Where you are, for the top of the screen */
  get label() {
    return `${this.plan.emoji} ${this.room && this.room.kind !== 'hall' ? this.room.name : this.plan.name} · ${this.floorName}`;
  }

  /** You come in through the front door */
  enter() {
    const { exit } = this.plan;
    this.floor = 0;
    this.me = new Person(exit.x + exit.w / 2, exit.y - 1.2, -Math.PI / 2);
    this.seated = false;
    this.safe = 0;
    this.fade = { t: FADE, act: null };
    this.sendHome(true);
    this.cam = null; // starts at once where you are
  }

  // ---------- The floor plan ----------

  /** Every bit of floor on this storey */
  solid(x, y) {
    const { corridor, stairs, exit } = this.plan;
    if (inside(corridor, x, y) || inside(stairs, x, y)) return false;
    if (this.floor === 0 && inside({ ...exit, h: 2 }, x, y)) return false;
    for (const r of this.rooms) {
      if (inside(r.door, x, y)) return false;
      if (inside(r, x, y)) return r.things.some((o) => inside(o, x, y));
    }
    return true;
  }

  /** For Person.update, which walks through town and in here the same way */
  terrainAt(x, y) {
    return this.solid(x, y) ? TERRAIN.BLOCKED : TERRAIN.ROAD;
  }

  roomAt(x, y) {
    return this.rooms.find((r) => inside(r, x, y)) || null;
  }

  /** Which cells a teacher can walk on, worked out once for each floor */
  get walkable() {
    const floor = this.floors[this.floor];
    if (floor.cells) return floor.cells;
    const cells = new Uint8Array(this.cols * this.rows);
    const r = 0.36;
    for (let i = 0; i < cells.length; i++) {
      const x = ((i % this.cols) + 0.5) * CELL;
      const y = (Math.floor(i / this.cols) + 0.5) * CELL;
      if (y > this.plan.height - 0.6) continue; // teachers stay inside
      cells[i] = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dy]) => !this.solid(x + dx, y + dy)) ? 1 : 0;
    }
    floor.cells = cells;
    return cells;
  }

  cellAt(x, y) {
    return Math.floor(y / CELL) * this.cols + Math.floor(x / CELL);
  }

  /** Steps from every cell to the one nearest to (x, y); -1 where you cannot get */
  distances(x, y) {
    const { cols } = this;
    const cells = this.walkable;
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

  /** Walks someone downhill through a distance field; returns the steps left */
  follow(who, field, speed, dt) {
    const { cols } = this;
    const here = this.cellAt(who.x, who.y);
    let next = here;
    let left = field[here] < 0 ? 9999 : field[here];
    // Look two cells around, so they cut corners a little instead of walking in steps
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const i = here + dy * cols + dx;
        if (field[i] < 0 || field[i] >= left) continue;
        if (dx && dy && (field[here + dx] < 0 || field[here + dy * cols] < 0)) continue;
        left = field[i];
        next = i;
      }
    }
    const tx = ((next % cols) + 0.5) * CELL;
    const ty = (Math.floor(next / cols) + 0.5) * CELL;
    this.step(who, tx, ty, speed, dt);
    return left;
  }

  step(who, tx, ty, speed, dt) {
    const dx = tx - who.x;
    const dy = ty - who.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.02) return true;
    const move = Math.min(d, speed * dt);
    who.x += (dx / d) * move;
    who.y += (dy / d) * move;
    who.stride += move * 2.6;
    who.walking = 0.15;
    const turn = Math.atan2(Math.sin(Math.atan2(dy, dx) - who.angle), Math.cos(Math.atan2(dy, dx) - who.angle));
    who.angle += turn * Math.min(1, dt * 10);
    return d <= move;
  }

  // ---------- Every frame ----------

  update(dt, ctrl) {
    this.time += dt;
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
    const me = this.me;
    me.update(dt, ctrl, this);
    this.safe = Math.max(0, this.safe - dt);

    const { stairs, exit } = this.plan;
    if (this.floor === 0 && me.y > exit.y + exit.h) {
      this.events.exit();
      return;
    }
    if (stairs && inside(stairs, me.x, me.y) && me.x > stairs.x + STAIRS_AT && !this.fade) {
      this.fade = { t: 0, act: () => this.takeStairs() };
      return;
    }
    const room = this.roomAt(me.x, me.y);
    if (room !== this.room) {
      this.room = room;
      if (room?.own) this.welcome(room);
    }
    this.updateChair(room);
    this.fieldTimer -= dt;
    if (this.fieldTimer <= 0) this.field = null;
    for (const r of this.rooms) {
      if (r.teacher) this.updateTeacher(dt, r.teacher, room);
      if (r.ball) this.updateBall(dt, r);
    }
  }

  /** You come into your own room; first: for the first time this visit */
  welcome(room, first = true) {
    this.say(room.teacher, this.words.welcome, 4);
    this.events.welcome(room, first);
  }

  takeStairs() {
    this.sendHome(true);
    this.floor = 1 - this.floor;
    this.field = null;
    this.me.x = this.plan.stairs.x + 2.6;
    this.me.y = this.plan.stairs.y + this.plan.stairs.h / 2;
    this.me.angle = Math.PI;
    this.me.speed = 0;
    this.cam = null;
    this.events.stairs(this.floor);
  }

  /** Sitting down on your own chair starts the lesson; get up first for another one */
  updateChair(room) {
    if (!room?.chair) {
      this.seated = false;
      return;
    }
    const d = Math.hypot(this.me.x - room.chair.x, this.me.y - room.chair.y);
    if (d > 1.6) this.seated = false;
    if (d < 0.75 && !this.seated) {
      this.seated = true;
      this.me.x = room.chair.x;
      this.me.y = room.chair.y;
      this.me.angle = (room.down * Math.PI) / 2;
      this.me.speed = 0;
      this.events.lesson(room);
    }
  }

  say(teacher, text, seconds) {
    teacher.say = text;
    teacher.sayTime = seconds;
  }

  updateTeacher(dt, t, room) {
    const me = this.me;
    t.time += dt;
    t.walking = Math.max(0, (t.walking || 0) - dt);
    t.sayTime = Math.max(0, t.sayTime - dt);
    const intruder = room === t.room && !room.own && this.safe <= 0;
    if (t.state === 'teach' || t.state === 'home') {
      if (intruder) {
        t.state = 'startled';
        t.time = 0;
        this.say(t, pick(this.words.shouts), 2.5);
        this.events.chased(t.room);
      } else if (t.state === 'teach') {
        // Up and down in front of the board; in your own class she looks at you
        const x = t.home.x + Math.sin(this.time * 0.5 + t.phase) * 3;
        this.step(t, x, t.home.y, 1.6, dt);
        if (room === t.room) t.angle = Math.atan2(me.y - t.y, me.x - t.x);
      } else {
        t.way ||= this.distances(t.home.x, t.home.y);
        if (this.follow(t, t.way, 3, dt) <= 0) {
          t.way = null;
          t.state = 'teach';
        }
      }
      return;
    }
    if (t.state === 'startled') {
      t.angle = Math.atan2(me.y - t.y, me.x - t.x);
      if (t.time < STARTLED) return;
      t.state = 'chase';
      t.time = 0;
    }
    // Running after you
    if (!this.field) {
      this.field = this.distances(me.x, me.y);
      this.fieldTimer = 0.2;
    }
    const dx = me.x - t.x;
    const dy = me.y - t.y;
    const near = Math.hypot(dx, dy);
    const speed = this.chaseSpeed(t);
    let left = near;
    if (near < 3 && this.clear(t.x, t.y, me.x, me.y)) this.step(t, me.x, me.y, speed, dt);
    else left = this.follow(t, this.field, speed, dt) * CELL;
    if (near < CATCH && this.safe <= 0) {
      this.catchMe(t);
    } else if (room?.own || t.time > GIVE_UP_TIME || left > GIVE_UP_DIST) {
      t.state = 'home';
      this.say(t, room?.own ? this.words.safe : this.words.giveUp, 2);
      this.events.escaped();
    }
  }

  /** Can you walk straight from one point to the other? */
  clear(x0, y0, x1, y1) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.25);
    for (let i = 1; i < n; i++) if (this.solid(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false;
    return true;
  }

  chaseSpeed() {
    return TEACHER_SPEED;
  }

  /** Where you are put when you are caught: in the corridor, in front of her classroom */
  putOut({ door, side }) {
    return { x: door.x + door.w / 2, y: side === 'top' ? door.y + 2.4 : door.y - 1.9 };
  }

  /** Got you! */
  catchMe(t) {
    this.safe = SAFE_TIME + FADE;
    this.say(t, 'Hebbes!', 1.5);
    this.events.caught(t.room);
    this.fade = {
      t: 0,
      act: () => {
        Object.assign(this.me, this.putOut(t.room));
        this.me.speed = 0;
        this.sendHome(true);
        this.cam = null;
      }
    };
  }

  /** All teachers back to their lesson, at once when nobody sees it */
  sendHome(atOnce) {
    for (const { teacher: t } of this.rooms) {
      if (!t || t.state === 'teach') continue;
      t.way = null;
      t.state = atOnce ? 'teach' : 'home';
      if (atOnce) Object.assign(t, t.home);
    }
  }

  /** The ball in the gym: walk into it to kick it */
  updateBall(dt, room) {
    const b = room.ball;
    const me = this.me;
    const dx = b.x - me.x;
    const dy = b.y - me.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.95 && me.speed > 0.5) {
      const v = me.speed * 1.9;
      b.vx = (dx / (d || 1)) * v;
      b.vy = (dy / (d || 1)) * v;
      this.events.kick();
    }
    const inRoom = (x, y) => inside({ x: room.x + 0.4, y: room.y + 0.4, w: room.w - 0.8, h: room.h - 0.8 }, x, y);
    if (inRoom(b.x + b.vx * dt, b.y)) b.x += b.vx * dt;
    else b.vx *= -0.8;
    if (inRoom(b.x, b.y + b.vy * dt)) b.y += b.vy * dt;
    else b.vy *= -0.8;
    const k = Math.exp(-1.1 * dt);
    b.vx *= k;
    b.vy *= k;
    b.turn += Math.hypot(b.vx, b.vy) * dt * 2;
  }

  // ---------- Drawing ----------

  /** Fills the screen; width and height in CSS pixels */
  draw(ctx, width, height, dpr, dt) {
    const { plan, me } = this;
    const scale = Math.max(18, Math.min(48, Math.min(width, height) / 20));
    // The camera follows you, and stays over the building when that is larger than the screen
    const along = (p, size, screen) => {
      const half = screen / scale / 2;
      const pad = 4;
      return size + pad * 2 <= half * 2 ? size / 2 : Math.max(half - pad, Math.min(size + pad - half, p));
    };
    const want = { x: along(me.x, plan.width, width), y: along(me.y, plan.height, height) };
    this.cam ||= want;
    const k = Math.min(1, dt * 6);
    this.cam = { x: this.cam.x + (want.x - this.cam.x) * k, y: this.cam.y + (want.y - this.cam.y) * k };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = plan.outside || '#6fae52';
    ctx.fillRect(0, 0, width, height);
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-this.cam.x, -this.cam.y);
    this.drawFloor(ctx);
    for (const r of this.rooms) this.drawRoom(ctx, r);
    for (const r of this.rooms) this.drawSign(ctx, r);
    if (this.floor === 0) this.drawExit(ctx);
    const teachers = this.rooms.map((r) => r.teacher).filter(Boolean);
    for (const t of teachers) this.drawTeacher(ctx, t);
    this.drawMe(ctx);
    for (const t of teachers) this.drawMood(ctx, t);
    if (this.fade) {
      const dark = 1 - Math.abs(this.fade.t - FADE) / FADE;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = `rgba(20,12,24,${Math.max(0, Math.min(1, dark))})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  drawMe(ctx) {
    this.me.draw(ctx);
  }

  drawFloor(ctx) {
    const { corridor, stairs, colors } = this.plan;
    const all = [corridor, stairs, ...this.rooms];
    // Walls: everything a bit larger in the wall's colour, with the floors on top
    for (const [pad, color] of [[0.75, INK], [0.55, colors.wall]]) {
      ctx.fillStyle = color;
      for (const r of all) ctx.fillRect(r.x - pad, r.y - pad, r.w + pad * 2, r.h + pad * 2);
    }
    ctx.fillStyle = colors.floor;
    ctx.fillRect(corridor.x, corridor.y, corridor.w, corridor.h);
    ctx.fillStyle = colors.tiles;
    for (let i = 0; i < corridor.w; i++) {
      for (let j = 0; j < corridor.h; j++) if ((i + j) % 2) ctx.fillRect(corridor.x + i, corridor.y + j, 1, 1);
    }
    // Stairs: every step a bit lighter on the way up, darker on the way down
    const n = 12;
    const up = this.floor === 0;
    for (let i = 0; i < n; i++) {
      const c = up ? 170 + i * 7 : 215 - i * 11;
      ctx.fillStyle = `rgb(${c},${c - 12},${c - 32})`;
      ctx.fillRect(stairs.x + (i * stairs.w) / n, stairs.y, stairs.w / n + 0.02, stairs.h);
      ctx.fillStyle = 'rgba(42,34,48,0.45)';
      ctx.fillRect(stairs.x + (i * stairs.w) / n, stairs.y, 0.07, stairs.h);
    }
    ctx.fillStyle = INK;
    for (const y of [stairs.y, stairs.y + stairs.h - 0.18]) ctx.fillRect(stairs.x, y, stairs.w, 0.18);
    plate(ctx, up ? '➡️ Trap naar boven' : '➡️ Trap naar beneden', corridor.x + corridor.w - 3.6, corridor.y + corridor.h / 2, '#ffffff', 0.62);
  }

  drawRoom(ctx, r) {
    ctx.fillStyle = r.floor;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillRect(r.door.x, r.door.y - 0.3, r.door.w, r.door.h + 0.6);
    ctx.fillStyle = 'rgba(42,34,48,0.12)';
    ctx.fillRect(r.x, r.y, r.w, 0.3);
    if (r.kind === 'class') this.drawClass(ctx, r);
    else if (r.kind === 'music') this.drawMusic(ctx, r);
    else if (r.kind === 'drums') this.drawDrums(ctx, r);
    else if (r.kind === 'theatre') this.drawTheatre(ctx, r);
    else if (r.kind === 'store') this.drawStore(ctx, r);
    else if (r.kind === 'library') this.drawLibrary(ctx, r);
    else if (r.kind === 'gym') this.drawGym(ctx, r);
    else this.drawHall(ctx, r);
  }

  /** The board, on the wall away from the corridor */
  drawBoard(ctx, r) {
    const by = r.down > 0 ? r.y + r.h - 0.95 : r.y + 0.05;
    roundRect(ctx, r.x + 1.6, by, r.w - 3.2, 0.9, 0.1);
    ctx.fillStyle = r.own ? '#2b5fa8' : '#22543d';
    ctx.fill();
    ctx.lineWidth = 0.12;
    ctx.strokeStyle = '#d9a86a';
    ctx.stroke();
    text(ctx, r.board, r.x + r.w / 2, by + 0.48, 0.66, '#ffffff');
  }

  drawClass(ctx, r) {
    this.drawBoard(ctx, r);
    const upset = r.teacher.state === 'startled' || r.teacher.state === 'chase';
    for (const d of r.desks) {
      ctx.save();
      ctx.translate(d.x, d.y);
      if (d.mine) {
        const glow = 0.5 + Math.sin(this.time * 4) * 0.25;
        ctx.beginPath();
        ctx.arc(0, -r.down * 0.95, 0.95 + glow * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,196,0,${glow})`;
        ctx.fill();
        roundRect(ctx, -0.42, -r.down * 0.95 - 0.42, 0.84, 0.84, 0.2);
        ctx.fillStyle = '#ffd23f';
        ctx.fill();
        ctx.lineWidth = 0.09;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
      // The desk with a notebook
      roundRect(ctx, -0.75, -0.35, 1.5, 0.7, 0.12);
      ctx.fillStyle = d.mine ? '#ffb52e' : '#d99a5b';
      ctx.fill();
      ctx.lineWidth = 0.08;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-0.22, -0.2, 0.44, 0.36);
      if (!d.mine) {
        // The child: now and then one of them puts up a hand
        const beat = (this.time * 0.22 + d.phase * 0.37) % 6;
        ctx.save();
        ctx.translate(0, -r.down * 0.8);
        ctx.rotate((r.down * Math.PI) / 2 + Math.sin(this.time * 1.3 + d.phase) * 0.12);
        ctx.scale(1.7, 1.7);
        drawWalker(ctx, d);
        ctx.restore();
        if (upset && d.phase % 3 === 0) text(ctx, d.phase % 2 ? '😂' : '😮', 0.1, -r.down * 0.8 - 0.95, 0.85);
        else if (!upset && beat < 0.5) text(ctx, '✋', 0.6, -r.down * 0.8 - 0.4, 0.7);
      }
      ctx.restore();
    }
    this.drawArrow(ctx, r);
  }

  /** Points at your own chair */
  drawArrow(ctx, r) {
    if (r.chair && !this.seated) text(ctx, '👇', r.chair.x, r.chair.y - 1.5 - Math.abs(Math.sin(this.time * 3)) * 0.4, 1.1);
  }

  /** A music lesson: children with their instruments behind a music stand */
  drawMusic(ctx, r) {
    this.drawBoard(ctx, r);
    const upset = r.teacher.state === 'startled' || r.teacher.state === 'chase';
    for (const d of r.desks) {
      const beat = this.time * 3 + d.phase;
      ctx.save();
      ctx.translate(d.x, d.y);
      roundRect(ctx, -0.5, -0.22, 1, 0.44, 0.08);
      ctx.fillStyle = '#4a4552';
      ctx.fill();
      ctx.lineWidth = 0.07;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-0.36, -0.15, 0.33, 0.3);
      ctx.fillRect(0.03, -0.15, 0.33, 0.3);
      ctx.save();
      ctx.translate(0, -r.down * 0.8);
      ctx.save();
      ctx.rotate((r.down * Math.PI) / 2 + (upset ? 0 : Math.sin(beat) * 0.15));
      ctx.scale(1.7, 1.7);
      drawWalker(ctx, d);
      ctx.restore();
      ctx.translate(0.5, 0.1);
      if (!upset) ctx.rotate(Math.sin(beat) * 0.15);
      text(ctx, d.plays, 0, 0, 0.95);
      ctx.restore();
      if (upset && d.phase % 3 === 0) text(ctx, d.phase % 2 ? '😂' : '😮', 0.1, -r.down * 0.8 - 0.95, 0.85);
      else if (!upset) {
        // Notes that float up out of the instrument
        const t = (this.time * 0.5 + d.phase * 0.13) % 1;
        ctx.globalAlpha = 1 - t;
        text(ctx, d.phase % 2 ? '♪' : '♫', -0.6 + Math.sin(t * 6) * 0.2, -r.down * 0.8 - 0.3 - t * 1.4, 0.8, '#7a2fb0');
      }
      ctx.restore();
    }
  }

  /** The drum room, with your own kit */
  drawDrums(ctx, r) {
    this.drawBoard(ctx, r);
    const { kit, chair, down } = r;
    ctx.fillStyle = '#b0362a';
    roundRect(ctx, kit.x - 2.7, kit.y - down * 0.65 - 2.3, 5.4, 4.6, 0.4);
    ctx.fill();
    ctx.lineWidth = 0.12;
    ctx.strokeStyle = '#ffd23f';
    ctx.stroke();
    for (const o of r.things) {
      if (!o.amp) continue;
      roundRect(ctx, o.x, o.y, o.w, o.h, 0.15);
      ctx.fillStyle = '#3a3542';
      ctx.fill();
      ctx.lineWidth = 0.1;
      ctx.strokeStyle = INK;
      ctx.stroke();
      disc(ctx, o.x + o.w / 2, o.y + o.h / 2, 0.42, '#6b6478');
    }
    // The kit from above: x to the side, y towards the board
    const at = (x, y, radius, color, middle) => {
      disc(ctx, kit.x + x, kit.y + down * y, radius, color);
      if (middle) disc(ctx, kit.x + x, kit.y + down * y, radius * middle, '#fff6d8');
    };
    at(0, 0.35, 0.8, '#e8443a', 0.7); // bass drum
    at(-0.55, 0.2, 0.42, '#e8443a', 0.8); // toms
    at(0.55, 0.2, 0.42, '#e8443a', 0.8);
    at(-0.8, -0.55, 0.5, '#d0d4dc', 0.8); // snare
    at(1.15, -0.5, 0.58, '#e8443a', 0.8); // floor tom
    at(-1.5, -0.35, 0.45, '#ffd23f', 0); // cymbals
    at(-1.3, 0.7, 0.55, '#ffc72e', 0);
    at(1.35, 0.7, 0.6, '#ffc72e', 0);
    const glow = 0.5 + Math.sin(this.time * 4) * 0.25;
    ctx.beginPath();
    ctx.arc(chair.x, chair.y, 0.75 + glow * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,196,0,${glow})`;
    ctx.fill();
    disc(ctx, chair.x, chair.y, 0.45, '#ffd23f');
    this.drawArrow(ctx, r);
  }

  /** The drama club: a stage with a magic mirror, and the others on benches trying out faces */
  drawTheatre(ctx, r) {
    const { chair, down } = r;
    const front = down > 0 ? r.y + r.h : r.y;
    const y0 = down > 0 ? front - 5 : front;
    ctx.fillStyle = '#8a4b2a'; // the stage
    ctx.fillRect(r.x + 0.6, y0, r.w - 1.2, 5);
    ctx.fillStyle = 'rgba(42,34,48,0.18)';
    for (let i = 1; i < 5; i++) ctx.fillRect(r.x + 0.6, y0 + i, r.w - 1.2, 0.06);
    for (const side of [0, 1]) { // curtains
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i % 2 ? '#a81f35' : '#c92c46';
        ctx.fillRect(side ? r.x + r.w - 0.4 - i * 0.35 : r.x + 0.05 + i * 0.35, y0, 0.36, 5);
      }
    }
    this.drawBoard(ctx, r);
    // Lamps along the mirror
    for (let i = 0; i < 9; i++) disc(ctx, r.x + 1.75 + i, front - down * 1.15, 0.16, Math.floor(this.time * 2 + i) % 2 ? '#ffd23f' : '#fff6d8');
    const glow = 0.5 + Math.sin(this.time * 4) * 0.25;
    ctx.beginPath();
    ctx.arc(chair.x, chair.y, 0.95 + glow * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,226,90,${glow})`;
    ctx.fill();
    text(ctx, '⭐', chair.x, chair.y, 1.5);
    for (const o of r.things) {
      roundRect(ctx, o.x, o.y, o.w, o.h, 0.15);
      ctx.fillStyle = '#d99a5b';
      ctx.fill();
      ctx.lineWidth = 0.08;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    const moods = ['😄', '😲', '😢', '😠', '😱', '🥱', '😉'];
    r.cast.forEach((c, i) => {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.save();
      ctx.rotate((down * Math.PI) / 2 + Math.sin(this.time * 1.4 + c.phase) * 0.12);
      ctx.scale(1.7, 1.7);
      drawWalker(ctx, c);
      ctx.restore();
      text(ctx, moods[Math.floor(this.time * 0.4 + i * 1.6) % moods.length], 0, -0.95, 0.75);
      ctx.restore();
    });
    this.drawArrow(ctx, r);
  }

  /** Where the instruments are kept: nobody there to chase you */
  drawStore(ctx, r) {
    const stock = ['🎸', '🎻', '🎺', '🎷', '🥁', '🎹'];
    r.things.forEach((o, i) => {
      roundRect(ctx, o.x, o.y, o.w, o.h, 0.15);
      ctx.fillStyle = '#b98650';
      ctx.fill();
      ctx.lineWidth = 0.1;
      ctx.strokeStyle = INK;
      ctx.stroke();
      text(ctx, stock[i], o.x + 0.55, o.y + 0.62, 0.85);
      text(ctx, stock[i], o.x + 1.45, o.y + 0.62, 0.85);
    });
    text(ctx, '🎶 Kies je favoriet!', r.x + r.w / 2, r.y + r.h - 0.9, 0.75, INK);
  }

  drawLibrary(ctx, r) {
    const shelf = (x, y, w, h) => {
      ctx.fillStyle = '#8a5a2e';
      ctx.fillRect(x, y, w, h);
      for (let i = 0; i < Math.floor(w / 0.22) - 1; i++) {
        ctx.fillStyle = SHIRTS[(i * 5 + Math.floor(y * 3)) % SHIRTS.length];
        ctx.fillRect(x + 0.12 + i * 0.22, y + 0.12, 0.17, h - 0.24);
      }
      ctx.lineWidth = 0.1;
      ctx.strokeStyle = INK;
      ctx.strokeRect(x, y, w, h);
    };
    for (const o of r.things) if (o.shelf) shelf(o.x, o.y, o.w, o.h);
    if (r.table) {
      const { table: t, chair } = r;
      const glow = 0.5 + Math.sin(this.time * 4) * 0.25;
      ctx.beginPath();
      ctx.arc(chair.x, chair.y, 0.6 + glow * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,196,0,${glow})`;
      ctx.fill();
      roundRect(ctx, t.x, t.y, t.w, t.h, 0.2);
      ctx.fillStyle = '#b98650';
      ctx.fill();
      ctx.lineWidth = 0.1;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ['📕', '📖', '📗'].forEach((book, i) => text(ctx, book, t.x + 0.55 + i * 0.85, t.y + 0.58, 0.8));
      this.drawArrow(ctx, r);
    }
    text(ctx, r.motto || '📚 Lezen is leuk!', r.x + r.w / 2, r.y + r.h - 0.9, 0.75, INK);
  }

  drawGym(ctx, r) {
    ctx.lineWidth = 0.12;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeRect(r.x + 0.8, r.y + 0.8, r.w - 1.6, r.h - 1.6);
    ctx.beginPath();
    ctx.arc(r.x + r.w / 2, r.y + r.h / 2, 1.8, 0, Math.PI * 2);
    ctx.stroke();
    for (const o of r.things) {
      roundRect(ctx, o.x, o.y, o.w, o.h, 0.2);
      ctx.fillStyle = '#3586e8';
      ctx.fill();
      ctx.lineWidth = 0.1;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    const b = r.ball;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(b.x + 0.12, b.y + 0.14, 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.turn);
    text(ctx, '⚽', 0, 0.04, 0.9);
    ctx.restore();
  }

  drawHall(ctx, r) {
    // Coat pegs with bags along the walls
    for (let i = 0; i < 8; i++) {
      for (const x of [r.x + 0.35, r.x + r.w - 0.35]) {
        ctx.fillStyle = SHIRTS[(i * 3 + (x > r.x + 2 ? 4 : 0)) % SHIRTS.length];
        roundRect(ctx, x - 0.28, r.y + 1.2 + i * 1.05, 0.56, 0.75, 0.18);
        ctx.fill();
        ctx.lineWidth = 0.07;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
    }
    text(ctx, 'Welkom!', r.x + r.w / 2 + 0.05, r.y + 5.6, 1.3, '#c9762b');
  }

  drawExit(ctx) {
    const { exit } = this.plan;
    ctx.fillStyle = '#efe3cc';
    ctx.fillRect(exit.x, exit.y - 0.1, exit.w, exit.h + 0.5);
    ctx.fillStyle = '#7a4a2a';
    ctx.fillRect(exit.x + 0.1, exit.y - 0.95, exit.w - 0.2, 0.8);
    text(ctx, '🚪 naar buiten', exit.x + exit.w / 2, exit.y + 1.7, 0.75, '#ffffff', INK);
  }

  drawSign(ctx, r) {
    const y = r.side === 'top' ? 10.75 : 15.25;
    const words = r.own ? `⭐ ${r.name}: ${this.words.sign}` : r.name;
    // Beside the door, never over it: a long sign moves away from the opening
    const x = Math.min(r.door.x + (r.own ? -3.9 : -2.4), r.door.x - 0.3 - plateWidth(ctx, words, 0.72) / 2);
    plate(ctx, words, x, y, r.own ? '#ffd23f' : '#ffffff', 0.72);
  }

  drawTeacher(ctx, t) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle);
    ctx.scale(2.5, 2.5);
    drawWalker(ctx, { shirt: t.room.dress, hair: t.room.hair, longHair: t.room.longHair }, t.walking > 0 ? t.stride : null);
    ctx.restore();
  }

  /** The smiley above a teacher, and what she says */
  drawMood(ctx, t) {
    const angry = t.state === 'startled' || t.state === 'chase';
    if (angry) {
      const shake = Math.sin(this.time * 40) * 0.08;
      text(ctx, '😡', t.x + shake, t.y - 1.75, 1.7 + Math.sin(this.time * 12) * 0.12);
    } else if (t.room.own) {
      text(ctx, '😊', t.x, t.y - 1.5, 1.2);
    }
    if (t.sayTime > 0) plate(ctx, t.say, t.x, t.y + 1.7, '#ffffff', 0.72);
  }
}

export function text(ctx, s, x, y, size, color = INK, edge = null) {
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (edge) {
    ctx.lineWidth = size * 0.22;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = edge;
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

/** A round thing with an edge */
function disc(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.08;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function plateWidth(ctx, s, size) {
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  return ctx.measureText(s).width + size;
}

/** Words on a small sign */
export function plate(ctx, s, x, y, color, size) {
  const w = plateWidth(ctx, s, size);
  roundRect(ctx, x - w / 2, y - size * 0.75, w, size * 1.5, size * 0.4);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.09;
  ctx.strokeStyle = INK;
  ctx.stroke();
  text(ctx, s, x, y + size * 0.05, size);
}
