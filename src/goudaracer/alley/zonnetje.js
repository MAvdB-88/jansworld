/**
 * Walking through café Het Zonnetje (cafe.js) and its garden (garden.js), seen from the side and a little from above. It works as
 * a building for the rest of the game (enter, update, draw, label, action); index.js puts it together with the street behind it.
 */

import { INK, at, clamp, glow, gradient, lerp, letters, poly, rng, smooth } from './brush.js';
import { GOLD } from './parts.js';
import { drawHero } from './hero.js';
import { WOODS } from './wares.js';
import { which } from './goods.js';
import { bubble } from './ui.js';
import { CAFE } from './cafe.js';
import { GARDEN } from './garden.js';

const TALL = 10.95; // units from top to bottom of the screen
const WIDE = 8; // ... and at least from left to right
const PACE = 4.4; // units per second
const FADE = 0.3; // seconds
const FINEST = 125; // pixels in a unit of a picture, at most: more takes too much memory on an iPad
const FORGET = 4000; // ms: the pictures are given back when nobody looked at them for so long
const ROOMS = { cafe: CAFE, garden: GARDEN };

const near = (y) => 0.94 + y * 0.052; // to the front everything is larger

export class Zonnetje {
  /** game: progress, canvas, sound, wear(), playing(), and where the doors go: leave() to town, spell() at the stone sun */
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.me = { x: 0, y: 0, dir: 1, stride: 0, walk: null };
    this.pictures = new Map();
    this.fade = null; // { t, to, from }: on the way to the other room
    this.told = {};
    this.bindTaps(game.canvas);
    this.go('cafe', 'street');
  }

  /** Into a room, at the door from there */
  go(id, from) {
    if (this.room && this.room.id !== id) this.release();
    this.room = ROOMS[id];
    const { me } = this;
    Object.assign(me, this.room.from[from], { walk: null, dir: from === 'garden' ? -1 : 1 });
    this.goal = null;
    this.talk = null;
    this.camera = null;
    this.came = from;
    this.left = false; // you have walked away from the door you came in by
  }

  // ---------- What you can do ----------

  get exit() {
    const { me } = this;
    const e = this.room.exits.find((o) => Math.hypot(me.x - o.x, (me.y - o.y) * 1.3) < o.r) || null;
    return e;
  }

  get label() {
    return this.room.label;
  }

  get action() {
    const e = this.exit;
    if (!e || this.fade) return null;
    return { icon: e.icon, label: e.label, run: () => this.through(e.id) };
  }

  through(id) {
    if (this.fade) return;
    if (id === 'street') this.game.leave();
    else if (id === 'spell') this.game.spell();
    else {
      this.game.sound.door();
      this.fade = { t: 0, to: id, from: this.room.id };
    }
  }

  say(who) {
    const { magic } = this.game.progress;
    const lines = (magic.includes('letter') && who.secret) || who.lines;
    this.told[who.id] = (this.told[who.id] ?? -1) + 1;
    const text = lines[this.told[who.id] % lines.length];
    this.talk = { who, text, t: 0, until: 1.6 + text.length * 0.055 };
    this.game.sound.voice(who.id);
  }

  // ---------- Taps ----------

  bindTaps(canvas) {
    let down = null;
    canvas.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY, t: performance.now() }));
    canvas.addEventListener('pointerup', (e) => {
      if (!down || !this.active || performance.now() - down.t > 350 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14) return;
      this.tap(e.clientX, e.clientY);
    });
  }

  get active() {
    return this.view && performance.now() - this.view.at < 200 && this.game.playing();
  }

  /** On someone: they say something. Elsewhere: you walk there, and through the door */
  tap(px, py) {
    if (this.fade) return;
    const v = this.view;
    const x = v.x + (px - v.width / 2) / v.s;
    const y = (py - v.ground) / v.s;
    const exit = this.room.exits.find((o) => Math.abs(x - o.x) < o.r && y < o.y + 0.5 && y > o.y - (o.y > 3 ? 0.7 : 3.4));
    const who = this.room.folk.filter((o) => {
      const k = o.y < 0 ? 1 : near(o.y);
      return Math.abs(x - o.x) < (o.wide || 0.75) * k && y < o.y + (o.wide || 0.15) && y > o.y - (o.up + 0.1) * k;
    }).pop();
    if (who && !(who.id === 'sun' && this.exit?.id === 'spell')) {
      this.say(who);
      return;
    }
    if (exit) this.goal = { x: exit.x, y: exit.y, exit };
    else if (y > 0) this.goal = { x, y };
  }

  // ---------- Every frame ----------

  update(dt, ctrl) {
    this.time += dt;
    if (this.fade) {
      this.fade.t += dt;
      if (this.fade.t >= FADE && this.fade.to) {
        this.go(this.fade.to, this.fade.from);
        this.fade.to = null;
      }
      if (this.fade.t >= FADE * 2) this.fade = null;
      return;
    }
    if (this.talk && (this.talk.t += dt) > this.talk.until) this.talk = null;
    let [dx, dy] = [0, 0];
    if (ctrl.targetAngle !== undefined && ctrl.throttle > 0.05) {
      const k = Math.max(0.4, ctrl.throttle);
      [dx, dy] = [Math.cos(ctrl.targetAngle) * k, Math.sin(ctrl.targetAngle) * k];
      this.goal = null;
    } else if (this.goal) {
      const [gx, gy] = [this.goal.x - this.me.x, this.goal.y - this.me.y];
      const d = Math.hypot(gx, gy);
      const { exit } = this.goal;
      if (d < 0.14 || (exit && d < exit.r * 0.6) || this.goal.stuck > 0.5) {
        this.goal = null;
        if (exit && this.exit === exit) {
          this.through(exit.id);
          return;
        }
      } else [dx, dy] = [gx / d, gy / d];
    }
    this.move(dt, dx, dy);
  }

  move(dt, dx, dy) {
    const { me, room } = this;
    const go = Math.hypot(dx, dy);
    if (go < 0.05) {
      me.walk = null;
      return;
    }
    const before = { x: me.x, y: me.y };
    me.x += dx * PACE * dt;
    me.y += dy * PACE * 0.72 * dt;
    // Around the furniture: pushed out of it, and a bit along it
    for (const b of room.blocks) {
      const [bx, by] = [(me.x - b.x) / b.rx, (me.y - b.y) / b.ry];
      const d = Math.hypot(bx, by);
      if (d >= 1) continue;
      // Which way round is closest to where you want to go
      const side = by * -dx * b.rx + bx * dy * b.ry < 0 ? -1 : 1;
      const a = Math.atan2(by, bx) + (side * dt * PACE * go * 0.8) / Math.max(b.rx, 0.5);
      me.x = b.x + Math.cos(a) * b.rx;
      me.y = b.y + Math.sin(a) * b.ry;
    }
    me.y = clamp(me.y, 0.32, room.deep - 0.35);
    const wide = (y) => [room.slant(0.4, y), room.slant(room.w - 0.4, y)];
    me.x = clamp(me.x, ...wide(me.y));
    const gone = Math.hypot(me.x - before.x, me.y - before.y);
    if (this.goal) this.goal.stuck = gone < PACE * dt * 0.2 ? (this.goal.stuck || 0) + dt : 0;
    if (Math.abs(dx) > 0.15) me.dir = dx < 0 ? -1 : 1;
    const step = Math.floor(me.stride / Math.PI);
    me.stride += Math.max(gone, PACE * dt * go * 0.5) * 2.7;
    me.walk = me.stride;
    if (Math.floor(me.stride / Math.PI) !== step) this.game.sound.step();
  }

  // ---------- The picture ----------

  /** What does not move is painted once; id and box: { x, y, w, h } around the place where it is drawn */
  picture(id, px, [x, y, w, h], draw) {
    const kept = this.pictures.get(id);
    if (kept?.px === px) return kept;
    if (kept) kept.canvas.width = kept.canvas.height = 0;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w * px);
    canvas.height = Math.ceil(h * px);
    const g = canvas.getContext('2d');
    g.setTransform(px, 0, 0, px, -x * px, -y * px);
    draw(g, rng(id.length * 7 + 3));
    const pic = { canvas, px, x, y, w: canvas.width / px, h: canvas.height / px };
    this.pictures.set(id, pic);
    return pic;
  }

  release() {
    for (const { canvas } of this.pictures.values()) canvas.width = canvas.height = 0;
    this.pictures.clear();
    this.room?.release?.();
  }

  look(width, height, dt) {
    const { me, room } = this;
    // On a wide phone the room is as wide as the screen, and the picture goes up and down with you
    const s = Math.max(Math.min(height / TALL, width / WIDE), width / (room.w + 1.8));
    const more = Math.max(0, TALL * s - height) * (1 - clamp(me.y / room.deep));
    const half = width / s / 2;
    const [low, high] = [half - 0.9, room.w + 0.9 - half];
    const want = low > high ? room.w / 2 : clamp(me.x + me.dir * 0.8, low, high);
    this.up = this.camera === null ? more : lerp(this.up, more, Math.min(1, dt * 3));
    this.camera = this.camera === null ? want : lerp(this.camera, want, Math.min(1, dt * 3));
    clearTimeout(this.forget);
    this.forget = setTimeout(() => this.release(), FORGET);
    this.view = { width, height, s, x: this.camera, half, ground: height - (room.deep + 0.1) * s + this.up, at: performance.now() };
    return this.view;
  }

  draw(ctx, width, height, dpr, dt) {
    const v = this.look(width, height, dt);
    const { room, time, me } = this;
    const px = Math.round(Math.min(v.s * dpr, FINEST));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = room.id === 'garden' ? '#4aaef0' : '#2c1a24';
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2 - v.x * v.s, v.ground);
    ctx.scale(v.s, v.s);
    const now = { talk: this.talk?.who.id, px: v.s * dpr, look: (x) => clamp((me.x - x) / 3, -1, 1), ...this.wake };
    const high = clamp(height / v.s - room.deep, 5.4, 8);
    const back = this.picture('back', px, [-1.6, -high, room.w + 3.2, high + room.deep + 0.25], (g, r) => room.paint(g, r));
    ctx.drawImage(back.canvas, back.x, back.y, back.w, back.h);
    room.low?.(ctx, time, now);
    room.back(ctx, time, now);

    const list = room.things.filter((o) => Math.abs(o.x - v.x) < v.half + 3.2).map((o) => ({ y: o.y, draw: () => at(ctx, o.x, o.y, () => {
      o.before?.(ctx, time, now);
      if (o.still) {
        const pic = this.picture(o.id, px, o.box, o.still);
        ctx.drawImage(pic.canvas, pic.x, pic.y, pic.w, pic.h);
      }
      o.live?.(ctx, time, now);
    }, 0, near(o.y)) }));
    const arrow = room.exits.filter((e) => e.id !== this.came || this.left);
    if (Math.hypot(me.x - room.from[this.came].x, me.y - room.from[this.came].y) > 2) this.left = true;
    list.push({ y: me.y, draw: () => this.drawMe(ctx) });
    list.sort((a, b) => a.y - b.y);
    for (const o of list) o.draw();
    room.front(ctx, time, now);
    for (const e of arrow) this.drawArrow(ctx, e);
    this.drawTalk(ctx, v);
    ctx.restore();
    const edge = gradient(ctx, 0, height * 0.72, 0, height, 'rgba(30,14,40,0)', 'rgba(30,14,40,0.3)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, width, height);
    if (this.fade) {
      ctx.fillStyle = `rgba(255,246,214,${smooth(clamp(1 - Math.abs(this.fade.t - FADE) / FADE))})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  drawMe(ctx) {
    const { me } = this;
    if (this.hidden) return;
    const wood = which(this.game.progress, 'wand')?.split('-')[0];
    const k = near(me.y) * 1.06;
    at(ctx, me.x, me.y, () => drawHero(ctx, { time: this.time, walk: me.walk, robe: this.game.wear().robe, wand: wood ? WOODS[wood].color : null }), 0, me.dir * k, k);
  }

  drawArrow(ctx, e) {
    const y = e.y - e.up - Math.abs(Math.sin(this.time * 3.4)) * 0.2;
    glow(ctx, e.x, y - 0.1, 1.2, '#ffd23f', 0.7);
    // Down at the front door, up at a door in the back
    at(ctx, e.x, y - 0.16, () => poly(ctx, [-0.15, -0.36, 0.15, -0.36, 0.15, -0.03, 0.36, -0.03, 0, 0.38, -0.36, -0.03, -0.15, -0.03], gradient(ctx, 0, -0.36, 0, 0.36, '#fff3b0', GOLD), 0.065));
  }

  drawTalk(ctx, v) {
    if (!this.talk) return;
    const { who, text, t, until } = this.talk;
    const size = Math.max(0.31, 13.5 / v.s);
    const show = smooth(clamp(Math.min(t * 6, (until - t) * 6)));
    const y = who.y - who.up * (who.y < 0 ? 1 : near(who.y));
    const o = { size, width: Math.min(4.8, v.half * 1.3), minX: v.x - v.half + 0.2, maxX: v.x + v.half - 0.2, show };
    const under = y - size * 6.5 < -v.ground / v.s;
    const b = bubble(ctx, text, who.x, under ? y + 0.9 : y, { ...o, under });
    if (show > 0.9) letters(ctx, who.name, b.x + b.w / 2, under ? b.y + b.h + size * 0.65 : b.y - size * 0.55, size * 0.8, { fill: '#ffe9a0', edge: INK, line: 0.24 });
  }
}
