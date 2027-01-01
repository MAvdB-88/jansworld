/**
 * The ride to your vault in the molkar, a scene on the stage: it goes by itself, deep under Gouda, and faster and faster. Tap on the right to jump over a
 * hole in the rails, hold the left to duck under what hangs too low, and take the copper cents along. Nothing can really go
 * wrong: there is always a mole with balloons, though you lose a few cents.
 */

import { INK, SANS, alpha, at, box, clamp, clipped, disc, flame, glow, gradient, lerp, letters, poly, shape, smooth, stroke, trace, twinkle } from './brush.js';
import { CAVE, CAVES, IN_WATER, SIGHTS, THINGS, drawCart, drawRescue, drawSign, paintCave } from './caves.js';
import { Scene } from './scene.js';
import { layTrack } from './track.js';
import { bubble } from './ui.js';
import { coin } from './wares.js';

const FROM_LEFT = 0.22; // where the cart is on the screen
const JUMP = 7.4;
const GRAVITY = 15.5;
const WALLS = 84; // pixels in a unit of the painted walls, at most
const DUCK = 0.75; // seconds a short tap on the left lasts
const START = 2.4; // seconds before it goes
const SPEED = [8.6, 11.4]; // on level rails, at the beginning and at the end
const FASTEST = 13.4;
const LOSE = { bang: 4, fall: 6 }; // cents
const ROLLS = 0.6; // how fast a cheese comes towards you, compared to the cart
const size = (width, height) => (height > width ? Math.min(width / 13.5, height / 10) : Math.min(width / 16, height / 10));

export class Ride extends Scene {
  /** game: see scene.js, and hero(), arrive(cents). fast: you have been here before */
  constructor(game, fast) {
    super(game);
    this.fast = fast;
    this.track = null;
    this.at = 4;
    this.clock = 0; // seconds since you got in
    this.v = 0;
    this.h = 0; // over the rails
    this.vh = 0;
    this.duck = 0;
    this.holds = new Map(); // fingers: 'duck' or 'jump'
    this.found = 0;
    this.dizzy = 0;
    this.fallen = null;
    this.row = 0; // cents one after another, for the sound
    this.cam = null;
    this.walls = new Map();
    this.onKey = (e) => {
      const kind = { ArrowDown: 'duck', KeyS: 'duck', ArrowUp: 'jump', KeyW: 'jump' }[e.code];
      if (!kind) return;
      if (e.type === 'keyup') this.holds.delete(e.code);
      else if (!e.repeat) this.push(e.code, kind);
    };
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
  }

  /** Gives everything back; also when you stop halfway */
  gone() {
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
    for (const c of this.walls.values()) c.width = c.height = 0;
    this.walls.clear();
  }

  close() {
    this.gone();
    this.game.close(this.found);
  }

  // ---------- Fingers ----------

  down(px, py, id = 0) {
    this.push(id, px < (this.W * this.s) / 2 ? 'duck' : 'jump');
  }

  up(px, py, id = 0) {
    this.holds.delete(id);
  }

  key() {
    this.push('key', 'jump');
    this.holds.delete('key');
  }

  push(id, kind) {
    this.holds.set(id, kind);
    if (kind === 'duck') {
      this.duckUntil = this.time + DUCK;
      if (this.h > 0.3) this.vh = Math.min(this.vh, -4); // down again, quickly
    } else this.wants = this.time + 0.18; // a bit too early is fine too
  }

  // ---------- What happens ----------

  step(dt) {
    dt = Math.min(dt, 0.06);
    if (!this.track) return;
    if (!this.cam) this.follow(0, this.track.at(this.at)); // also when the first frame takes no time at all
    const n = Math.ceil(dt / 0.012);
    for (let i = 0; i < n; i++) this.advance(dt / n);
  }

  /** dt: seconds. Not called move: that is what the stage calls when a finger moves (stage.js) */
  advance(dt) {
    const { track } = this;
    this.clock += dt;
    const here = track.at(this.at);
    const round = track.loops.some((l) => this.at > l.s - 0.5 && this.at < l.end + 0.5);
    // How fast: down is fast, up is slow, and it stops at the vault
    let want = Math.min(FASTEST, lerp(...SPEED, clamp(this.at / track.stop)) + (this.fast ? 0.8 : 0) + Math.sin(here.a) * (Math.sin(here.a) > 0 ? 5 : 2.6));
    if (round) want = Math.max(want, 10);
    if (this.dizzy > 0.9) want *= 0.5;
    const left = track.stop - this.at;
    want = Math.min(want, Math.sqrt(Math.max(0, 2 * 4.6 * left)) + 0.12);
    if (this.clock < START) want = 0;
    this.v += clamp(want - this.v, -14 * dt, 7 * dt);
    if (this.fallen) this.v = this.fallen.v;
    this.at = Math.min(track.stop, this.at + this.v * dt);
    if (left < 0.05 && !this.over) {
      this.over = true;
      this.sound.brake();
      this.later(1.1, () => {
        this.gone();
        this.game.arrive(this.found);
      });
    }
    this.dizzy = Math.max(0, this.dizzy - dt);

    // Down on the bottom of the cart
    const low = [...this.holds.values()].includes('duck') || this.time < (this.duckUntil || 0);
    this.duck = clamp(this.duck + (low ? dt * 9 : -dt * 7));

    if (this.fallen) this.lift(dt);
    else if (this.h > 0 || this.vh > 0) {
      this.vh -= GRAVITY * dt;
      this.h += this.vh * dt;
      if (this.h <= 0) {
        this.h = 0;
        this.vh = 0;
        this.sound.clack(1);
        this.landed = this.clock;
      }
    } else if (this.wants > this.time && !round && this.clock > START && !this.over) {
      this.wants = 0;
      this.vh = JUMP;
      this.h = 0.01;
      this.sound.jump();
    }
    const beat = Math.floor(this.at / 2.4);
    if (beat !== this.beat && this.h === 0 && !this.fallen) this.sound.clack(clamp(this.v / 14));
    this.beat = beat;
    this.meet();
    this.take();

    const talk = track.talks.find((o) => !o.done && this.at > o.s);
    if (talk) {
      talk.done = true;
      this.talk = { text: talk.text, t: 0 };
    }
    if (this.talk && (this.talk.t += dt) > 3) this.talk = null;
    const down = here.a > 0.35 || round;
    if (down && !this.whee) this.sound.whee();
    this.whee = down;
    this.follow(dt, here);
  }

  /** The camera goes along, smoothly, and stays calm in a loop */
  follow(dt, here) {
    const { track } = this;
    const round = track.loops.find((l) => this.at > l.s && this.at < l.end);
    const first = round && track.at(round.s);
    const y = round ? first.y - 1.6 : lerp(here.y, track.at(this.at + 4).y, 0.55);
    // In a loop the cart goes back for a moment; the camera does not
    const x = round ? lerp(first.x, track.at(round.end).x, smooth((this.at - round.s) / (round.end - round.s))) : here.x;
    this.cam ||= { x, y };
    this.cam.x = lerp(this.cam.x, x, Math.min(1, dt * 14));
    this.cam.y = lerp(this.cam.y, y, Math.min(1, dt * 3.4));
  }

  /** Things on the rails and over them */
  meet() {
    if (this.fallen) return;
    for (const o of this.track.things) {
      if (o.done) continue;
      const mid = (o.s + o.end) / 2;
      if (this.at > o.end + 1.3) {
        o.done = true;
        if (!o.hit) {
          this.good = (this.good || 0) + 1;
          this.sound.nice(this.good);
        }
        continue;
      }
      if (o.hit || this.dizzy > 0) continue;
      if (o.hole) {
        if (this.at > o.s + 0.25 && this.at < o.end - 0.25 && this.h < 0.1) this.fall(o);
      } else if (o.kind === 'jump') {
        if (Math.abs(this.at - mid) * (o.rolls ? 1 + ROLLS : 1) < 1.1 && this.h < 0.7) this.bang(o);
      } else if (this.at > o.s - 0.35 && this.at < o.end + 0.35 && (o.kind === 'bats' ? this.h > 0.8 : this.duck < 0.5 || this.h > 0.4)) this.bang(o);
    }
  }

  /** Cents fall out of the cart */
  spill(n) {
    const lost = Math.min(n, this.found);
    this.found -= lost;
    for (let i = 0; i < lost; i++) this.lost = [...(this.lost || []), { x: 0, y: 0, vx: -2 - Math.random() * 3, vy: -5 - Math.random() * 3, t: 0 }];
  }

  bang(o) {
    o.hit = this.clock;
    this.dizzy = 1.5;
    this.v *= 0.5;
    this.shaking = 1;
    this.row = 0;
    this.spill(LOSE.bang);
    this.sound.bonk();
    this.talk = { text: { crate: 'Au! Sokken! Overal sokken!', cheese: 'Boink! Rechts ziet u een kaas.', bat: 'Au! Dat was tante Fladder!' }[o.look] || 'BUKKEN, zei ik! Of dacht ik dat alleen?', t: 0 };
  }

  fall(o) {
    o.hit = this.clock;
    this.row = 0;
    this.fallen = { t: 0, long: 1.7, v: (o.end + 1.8 - this.at) / 1.7 };
    this.spill(LOSE.fall);
    this.sound.fall();
  }

  /** A mole with balloons brings the cart back on the rails */
  lift(dt) {
    const f = this.fallen;
    f.t += dt;
    const k = f.t / f.long;
    this.h = k < 0.3 ? -2.4 * (k / 0.3) ** 2 : k < 0.8 ? lerp(-2.4, 0.7, smooth((k - 0.3) / 0.5)) : lerp(0.7, 0, (k - 0.8) / 0.2);
    if (k > 0.35 && !f.said) {
      f.said = true;
      this.talk = { text: 'Hebbes! De Mollenwacht staat altijd klaar.', t: 0 };
      this.sound.pop();
    }
    if (k < 1) return;
    this.fallen = null;
    this.h = 0;
    this.vh = 0;
    this.dizzy = 0.8;
    this.v = 5;
  }

  take() {
    for (const c of this.track.coins) {
      if (c.got || c.s > this.at + 1.4 || c.s < this.at - 1.2) continue;
      const tall = 0.75 - this.duck * 0.3;
      if (Math.abs(c.s - this.at) > 1.1 || Math.abs(this.h + tall - c.h) > 0.95 || this.fallen) continue;
      c.got = this.clock;
      this.found++;
      this.bumped = 1;
      this.row = this.clock - (this.lastTake || 0) < 1.6 ? this.row + 1 : 0;
      this.lastTake = this.clock;
      this.sound.coin(this.row);
    }
  }

  // ---------- The picture ----------

  draw(ctx, width, height, dt) {
    const s = size(width, height);
    this.track ||= layTrack(width / s);
    this.step(dt);
    this.begin(ctx, width, height, dt, s);
    const { track, W, H } = this;
    this.shaking = Math.max(0, (this.shaking || 0) - dt * 2.2);
    this.bumped = Math.max(0, (this.bumped || 0) - dt * 4);
    const here = track.at(this.at);
    const left = this.cam.x - W * FROM_LEFT;
    const top = this.cam.y - H * (H > W ? 0.5 : 0.6) + Math.sin(this.clock * 40) * 0.12 * this.shaking;
    const v = { left, right: left + W, top, bottom: top + H };

    this.drawWall(ctx, v);
    ctx.save();
    ctx.translate(-left, -top);
    const from = Math.max(0, this.at - W * 0.55);
    const to = this.at + W * 1.05;
    this.drawTubes(ctx, v);
    this.drawSights(ctx, from, to, false);
    this.drawRails(ctx, from, to);
    ctx.fillStyle = gradient(ctx, 0, top + H * 0.68, 0, top + H, alpha(this.cave.deep, 0), alpha(this.cave.deep, 0.95));
    ctx.fillRect(left, top + H * 0.68, W, H * 0.33);
    this.drawSights(ctx, from, to, true);
    for (const o of track.signs) if (o.s > from && o.s < to) {
      const p = track.at(o.s);
      at(ctx, p.x, p.y - 0.15, () => drawSign(ctx, o.up, this.time));
    }
    for (const o of track.things) if (!o.hole && o.s > from - 9 && o.s < to + 3) this.drawThing(ctx, o);
    this.drawCoins(ctx, from, to);
    this.drawCart(ctx, here);
    this.drawRock(ctx, v);
    this.drawStation(ctx, v);
    ctx.restore();
    this.drawFront(ctx, v);
    this.drawHud(ctx, v, here);
    this.end(ctx, { hud: false });
  }

  /** The cave you are in: it changes in the middle of a tunnel, when you see nothing of it */
  get cave() {
    let now = this.track.zones[0];
    for (const z of this.track.zones) if (this.at > z.s - this.W * (1 - FROM_LEFT) - 1.5) now = z;
    this.zone = now;
    return CAVES[now.id];
  }

  drawWall(ctx, v) {
    const { W, H } = this;
    const { id } = this.cave && this.zone;
    if (!this.walls.has(id)) this.walls.set(id, paintCave(id, Math.min(WALLS, this.s * this.dpr)));
    else if (this.clock > 0.3) {
      // The others one by one before it goes, so it never stops for them
      const next = ['rock', ...this.track.zones.map((z) => z.id)].find((o) => !this.walls.has(o));
      if (next) this.walls.set(next, paintCave(next, Math.min(next === 'rock' ? 60 : WALLS, this.s * this.dpr)));
    }
    const k = Math.max(1.03, (H + 1.6) / CAVE.h);
    const w = CAVE.w * k;
    const h = CAVE.h * k;
    const x = -(((v.left * 0.38) % w) + w) % w;
    const y = -(0.5 + 0.5 * Math.sin(v.top * 0.07)) * (h - H);
    for (let d = x; d < W; d += w) ctx.drawImage(this.walls.get(id), d, y, w + 0.03, h);
  }

  drawSights(ctx, from, to, front) {
    for (const o of this.track.sights) {
      if (o.s < from - 4 || o.s > to + 3 || IN_WATER.includes(o.look) !== front) continue;
      const p = this.track.at(o.s);
      at(ctx, p.x, p.y + (front ? 1.7 : -1.8) + o.y * 0.6, () => SIGHTS[o.look](ctx, this.time + o.s));
    }
  }

  /** The dark of the tunnels, with their beams and lamps */
  drawTubes(ctx, v) {
    const { track } = this;
    for (const t of track.tunnels) {
      const a = track.at(t.s);
      const b = track.at(t.end);
      if (b.x < v.left || a.x > v.right) continue;
      ctx.fillStyle = '#1a0f20';
      ctx.fillRect(a.x, v.top - 1, b.x - a.x, v.bottom - v.top + 2);
      for (let s = t.s + 2; s < t.end - 1; s += 5) {
        const p = track.at(s);
        if (p.x < v.left - 3 || p.x > v.right + 3) continue;
        at(ctx, p.x, p.y, () => {
          for (const x of [-0.85, 0.85]) {
            stroke(ctx, [x, 1, x * 0.92, -3.3], INK, 0.36);
            stroke(ctx, [x, 1, x * 0.92, -3.3], '#6b4530', 0.25);
          }
          stroke(ctx, [-1.3, -3.05, 1.3, -3.05], INK, 0.42);
          stroke(ctx, [-1.3, -3.05, 1.3, -3.05], '#7a5038', 0.3);
          stroke(ctx, [0, -3, 0, -2.65], INK, 0.05);
          flame(ctx, 0, -2.25, 0.34, this.time, s);
          glow(ctx, 0, -2.4, 3.4, '#ffa04a', 0.5);
        });
      }
    }
  }

  /** The rock over the tunnels and under them */
  drawRock(ctx, v) {
    const { track } = this;
    for (const t of track.tunnels) {
      const a = track.at(t.s);
      const b = track.at(t.end);
      if (b.x < v.left - 1 || a.x > v.right + 1) continue;
      const line = (dy, rough) => {
        const pts = [];
        for (let s = t.s; s <= t.end + 0.01; s += 0.8) {
          const p = track.at(s);
          pts.push(p.x, p.y + dy + Math.sin(s * 1.7) * rough + Math.sin(s * 4.1) * rough * 0.5);
        }
        return pts;
      };
      const over = line(-3.35, 0.16);
      const under = line(1.15, 0.14);
      const rock = this.walls.get('rock');
      for (const pts of [[...over, b.x + 0.3, v.top - 2, a.x - 0.3, v.top - 2], [...under, b.x + 0.4, v.bottom + 2, a.x - 0.4, v.bottom + 2]]) {
        clipped(ctx, () => trace(ctx, pts), () => {
          ctx.fillStyle = '#4a3448';
          ctx.fillRect(v.left, v.top, v.right - v.left, v.bottom - v.top);
          if (rock) for (let x = Math.floor(v.left / CAVE.w) * CAVE.w; x < v.right; x += CAVE.w) for (let y = Math.floor(v.top / CAVE.h) * CAVE.h; y < v.bottom; y += CAVE.h) ctx.drawImage(rock, x, y, CAVE.w + 0.03, CAVE.h + 0.03);
        });
        poly(ctx, pts, null, 0.14);
      }
      // Light of the lamps on the edge
      ctx.beginPath();
      trace(ctx, over, false);
      ctx.lineWidth = 0.12;
      ctx.strokeStyle = 'rgba(255,176,96,0.35)';
      ctx.stroke();
      // A frame of beams around both mouths
      for (const p of [a, b]) for (const [w, c] of [[0.5, INK], [0.36, '#8a5a3a']]) stroke(ctx, [p.x, p.y + 1.2, p.x, p.y - 3.4, p.x, p.y - 3.4], c, w);
    }
  }

  drawRails(ctx, from, to) {
    const { track, time } = this;
    const { rail } = this.cave;
    // Posts down into the dark
    for (let s = Math.ceil(from / 2.8) * 2.8; s < to; s += 2.8) {
      if (track.gapAt(s) || track.loops.some((l) => s > l.s - 0.4 && s < l.end + 0.4)) continue;
      const p = track.at(s);
      const q = track.at(s + 2.8);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 0.3);
      ctx.lineTo(p.x, p.y + 13);
      if (!track.gapAt(s + 2.8) && !track.gapAt(s + 1.4) && q.x > p.x + 1) for (let i = 0; i < 3; i++) {
        ctx.moveTo(p.x, p.y + 0.5 + i * 2.6);
        ctx.lineTo(q.x, q.y + 3.1 + i * 2.6);
        ctx.moveTo(q.x, q.y + 0.5 + i * 2.6);
        ctx.lineTo(p.x, p.y + 3.1 + i * 2.6);
      }
      ctx.lineCap = 'butt';
      ctx.lineWidth = 0.24;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 0.13;
      ctx.strokeStyle = '#7a5038';
      ctx.stroke();
    }
    // Pieces of rail between the holes
    const holes = track.things.filter((o) => o.hole && o.end > from && o.s < to);
    let s0 = from;
    const pieces = [];
    for (const o of holes) {
      pieces.push([s0, o.s]);
      s0 = o.end;
    }
    pieces.push([s0, to]);
    for (const [a, b] of pieces) {
      if (b <= a) continue;
      const path = (off) => {
        ctx.beginPath();
        for (let s = a; ; s = Math.min(b, s + 0.3)) {
          const p = track.at(s);
          ctx.lineTo(p.x - Math.sin(p.a) * off, p.y + Math.cos(p.a) * off);
          if (s >= b) break;
        }
      };
      ctx.lineCap = 'butt';
      ctx.beginPath();
      for (let s = Math.ceil(a / 0.62) * 0.62; s < b; s += 0.62) {
        const p = track.at(s);
        ctx.moveTo(p.x + Math.sin(p.a) * 0.02, p.y - Math.cos(p.a) * 0.02);
        ctx.lineTo(p.x - Math.sin(p.a) * 0.46, p.y + Math.cos(p.a) * 0.46);
      }
      ctx.lineWidth = 0.27;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 0.17;
      ctx.strokeStyle = '#9a6a48';
      ctx.stroke();
      ctx.lineCap = 'round';
      for (const [off, w, c] of [[0.42, 0.21, INK], [0.42, 0.11, '#8a5a3a'], [0.04, 0.24, INK], [0.04, 0.13, rail], [0, 0.04, 'rgba(255,255,255,0.7)']]) {
        path(off);
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.stroke();
      }
    }
    for (const o of holes) for (const [s, d] of [[o.s, 1], [o.end, -1]]) {
      const p = track.at(s);
      stroke(ctx, [p.x, p.y + 0.3, p.x + d * 0.42, p.y + 0.75], INK, 0.2);
      stroke(ctx, [p.x, p.y + 0.3, p.x + d * 0.42, p.y + 0.75], '#9a6a48', 0.11);
      glow(ctx, p.x + d * 0.4, p.y + 0.3, 1.5, '#ff6a4a', 0.35 + Math.sin(time * 8) * 0.12);
    }
    // Loops hang on a ring
    for (const l of track.loops) if (l.s < to && l.end > from) for (let i = 1; i < 12; i++) {
      const p = track.at(lerp(l.s, l.end, i / 12));
      disc(ctx, p.x - Math.sin(p.a) * 0.42, p.y + Math.cos(p.a) * 0.42, 0.12, '#ffe9a0', 0.03);
      glow(ctx, p.x - Math.sin(p.a) * 0.42, p.y + Math.cos(p.a) * 0.42, 0.7, i % 2 ? '#ffd23f' : '#ff7ac0', 0.5 + Math.sin(time * 6 + i) * 0.3);
    }
  }

  drawThing(ctx, o) {
    const mid = (o.s + o.end) / 2;
    if (o.kind !== 'jump') {
      // A long one is several in a row
      const n = Math.max(1, Math.round((o.end - o.s) / 2.3));
      for (let i = 0; i < n; i++) {
        const q = this.track.at(lerp(o.s, o.end, (i + 0.5) / n));
        at(ctx, q.x, q.y, () => THINGS[o.look](ctx, this.time + i * 0.4));
      }
      return;
    }
    const p = this.track.at(mid + (o.rolls && !o.hit ? (mid - this.at) * ROLLS : 0));
    const t = o.hit ? this.clock - o.hit : 0;
    if (o.hit) {
      // Off it goes
      if (t < 1.6) at(ctx, p.x + t * 7, p.y - t * 7 + t * t * 9, () => THINGS[o.look](ctx, this.time), t * 9);
      return;
    }
    at(ctx, p.x, p.y, () => THINGS[o.look](ctx, this.time), 0);
  }

  drawCoins(ctx, from, to) {
    const { track, time } = this;
    for (const c of track.coins) {
      if (c.s < from || c.s > to) continue;
      const p = track.at(c.s);
      const x = p.x + Math.sin(p.a) * c.h;
      const y = p.y - Math.cos(p.a) * c.h;
      if (c.got) {
        const k = (this.clock - c.got) * 3;
        if (k < 1) for (let i = 0; i < 6; i++) twinkle(ctx, x + Math.cos(i * 1.047) * k, y + Math.sin(i * 1.047) * k, 0.25 * (1 - k), '#ffe27a');
        continue;
      }
      glow(ctx, x, y, 0.8, '#ffb060', 0.5);
      coin(ctx, x, y, 0.3, time * 3 + c.s, true);
    }
  }

  drawCart(ctx, here) {
    const { a } = here;
    const x = here.x + Math.sin(a) * this.h;
    const y = here.y - Math.cos(a) * this.h;
    this.cartAt = { x, y };
    const tilt = this.fallen ? Math.sin(this.fallen.t * 4) * 0.3 : this.h > 0 ? clamp(-this.vh * 0.045, -0.3, 0.3) : 0;
    const squash = this.landed && this.clock - this.landed < 0.18 ? 1 - Math.sin(((this.clock - this.landed) / 0.18) * Math.PI) * 0.12 : 1;
    // Sparks from the wheels when it goes fast
    if (this.v > 10.5 && this.h === 0) for (let i = 0; i < 3; i++) {
      const k = (this.clock * 5 + i / 3) % 1;
      twinkle(ctx, x - 0.8 - k * 1.7, y - 0.1 - k * 0.7 + i * 0.1, 0.2 * (1 - k), i % 2 ? '#fff3b0' : '#ffb52e');
    }
    if (this.fallen && this.fallen.t / this.fallen.long > 0.28) at(ctx, x, y - 1.9, () => drawRescue(ctx, this.time), Math.sin(this.time * 3) * 0.05);
    const jolt = this.h === 0 && !this.fallen ? Math.abs(Math.sin(this.at * 2.6)) * 0.035 : 0;
    at(ctx, x, y - jolt, () => drawCart(ctx, { time: this.time, roll: this.at, duck: this.duck, hero: this.game.hero(), wow: this.whee || this.h > 0.6 || !!this.fallen, dizzy: this.dizzy > 0.1, talk: !!this.talk && this.talk.t < 2 }), a + tilt, 1, squash);
    for (const c of this.lost || []) {
      c.t += 1 / 60;
      c.x += c.vx / 60;
      c.y += c.vy / 60;
      c.vy += 14 / 60;
      coin(ctx, x + c.x, y - 1 + c.y, 0.25, c.t * 12, true);
    }
    this.lost = (this.lost || []).filter((c) => c.t < 1.3);
  }

  /** The end of the line: a platform, and the door of vault 1272 */
  drawStation(ctx, v) {
    const { track } = this;
    const p = track.at(track.stop);
    if (p.x - 8 > v.right) return;
    at(ctx, p.x + 5.4, p.y, () => {
      glow(ctx, 0, -2.6, 6, '#ffd98a', 0.55);
      disc(ctx, 0, -2.5, 2.9, gradient(ctx, -2, -5, 2, 0, '#8a7a9c', '#5a4a70', '#33284f'), 0.12);
      disc(ctx, 0, -2.5, 2.35, gradient(ctx, -2, -4.5, 2, -0.5, '#ffe9a0', '#d9a03a', '#8a5418'), 0.09);
      disc(ctx, 0, -2.5, 1.85, gradient(ctx, -1.5, -4, 1.5, -1, '#f2bd4a', '#b5761c'), 0.05);
      for (let i = 0; i < 12; i++) disc(ctx, Math.cos(i * 0.5236) * 2.1, -2.5 + Math.sin(i * 0.5236) * 2.1, 0.11, '#fff3b0', 0.035);
      box(ctx, -1.25, -3.05, 2.5, 1.05, 0.14, '#3b2a5c', 0.06, INK);
      letters(ctx, '1272', 0, -2.5, 0.9, { fill: '#ffe27a' });
      box(ctx, -3.4, 0.05, 9, 0.5, 0.05, '#a87a52', 0.07);
    });
    at(ctx, p.x + 2.1, p.y - 3.9, () => {
      stroke(ctx, [0, -4, 0, -0.3], INK, 0.05);
      box(ctx, -1.05, -0.35, 2.1, 0.75, 0.1, '#2f6fc0', 0.06);
      letters(ctx, 'KLUIZEN', 0, 0.04, 0.38, { font: SANS, fill: '#ffffff' });
    }, Math.sin(this.time * 1.4) * 0.03);
  }

  /** Close by and dark: it flies past, so you see how fast you go */
  drawFront(ctx, v) {
    const { W, H } = this;
    const gap = 17;
    const off = v.left * 1.75;
    ctx.fillStyle = 'rgba(12,6,22,0.82)';
    for (let i = Math.floor(off / gap); i * gap < off + W + 3; i++) {
      const x = i * gap - off + ((i * 7.3) % 5);
      const w = 0.7 + ((i * 3.1) % 1) * 0.8;
      if (x < -3 || x > W + 3 || this.at < 16) continue;
      ctx.beginPath();
      ctx.moveTo(x - w, -0.2);
      ctx.quadraticCurveTo(x - w * 0.2, H * 0.12, x + 0.05, H * (0.2 + ((i * 1.7) % 1) * 0.12));
      ctx.quadraticCurveTo(x + w * 0.3, H * 0.12, x + w, -0.2);
      ctx.moveTo(x + 4 - w, H + 0.2);
      ctx.quadraticCurveTo(x + 4 - w * 0.2, H * 0.94, x + 4, H * (0.88 - ((i * 1.7) % 1) * 0.05));
      ctx.quadraticCurveTo(x + 4 + w * 0.3, H * 0.94, x + 4 + w, H + 0.2);
      ctx.fill();
    }
    if (this.v < 10) return;
    const a = clamp((this.v - 10) / 4) * 0.5;
    for (let i = 0; i < 9; i++) {
      const k = (this.clock * (1.6 + (i % 3) * 0.4) + i * 0.31) % 1;
      const y = H * (0.08 + ((i * 0.37) % 0.85));
      stroke(ctx, [W * (1.1 - k * 1.3), y, W * (1.1 - k * 1.3) + 1.6, y], `rgba(255,255,255,${a})`, 0.035);
    }
  }

  // ---------- Buttons and numbers ----------

  drawHud(ctx, v, here) {
    const { W, H, time, track } = this;
    const right = (this.game.inset?.() || 0) / this.s;
    const r = Math.max(0.98, 48 / this.s);
    const next = track.things.find((o) => !o.done && o.s > this.at - 0.2);
    // Only in the first cave the buttons tell you when
    const far = next && next.s < track.zones[1].s ? (next.s - this.at) / Math.max(this.v, 5) : 9;
    this.knob(ctx, r + 0.35, H - r - 0.35, r, 'duck', next?.kind === 'duck' && far < 1 ? 1 - far : 0);
    this.knob(ctx, W - r - 0.35 - right, H - r - 0.35, r, 'jump', next?.kind === 'jump' && far < 1 ? 1 - far : 0);
    // How far it still is
    const w = Math.min(W * 0.42, 7);
    const x0 = W / 2 - w / 2;
    const k = clamp((this.at - 4) / (track.stop - 4));
    box(ctx, x0 - 0.12, 0.42, w + 0.24, 0.3, 0.15, 'rgba(24,12,44,0.75)', 0.035);
    if (k > 0.01) box(ctx, x0, 0.5, Math.max(0.14, w * k), 0.14, 0.07, '#ffd23f', 0);
    at(ctx, x0 + w * k, 0.78, () => drawCart(ctx, { empty: true, time }), 0, 0.36);
    disc(ctx, x0 + w + 0.36, 0.57, 0.33, '#d9a03a', 0.05);
    letters(ctx, '1272', x0 + w + 0.36, 0.58, 0.22, { fill: '#4a2a14' });
    // Cents so far
    const u = this.corner;
    at(ctx, W - u * 0.25 - right, u * 0.2, () => {
      const label = String(this.found);
      const bw = 1.2 + label.length * 0.3;
      box(ctx, -bw, 0, bw, 0.78, 0.39, 'rgba(24,12,44,0.78)', 0.03, '#e8b23a');
      coin(ctx, -bw + 0.42, 0.39, 0.29 * (1 + this.bumped * 0.35), 0, true);
      letters(ctx, label, -0.26, 0.42, 0.5, { font: SANS, align: 'right', fill: '#ffe9a0', edge: INK, line: 0.14 });
    }, 0, u);
    if (this.talk) {
      const mx = this.cartAt.x - v.left + 1.1 * Math.cos(here.a);
      const my = this.cartAt.y - v.top - 2.35 + this.duck * 0.5;
      bubble(ctx, this.talk.text, mx, Math.max(my, 2.4), { size: Math.max(0.34, 14 / this.s), width: Math.min(5.4, W * 0.5), minX: 0.3, maxX: W - 0.3, show: smooth(clamp(this.talk.t * 6, 0, 1)) * clamp((3 - this.talk.t) * 6) });
    }
    this.drawZone(ctx);
    if (this.clock < START + 1.4 && this.clock > 0.2) this.drawHelp(ctx, r, right);
  }

  /** A round button; now: 0 to 1, it is time to press it */
  knob(ctx, x, y, r, kind, now) {
    const on = [...this.holds.values()].includes(kind) || (kind === 'duck' && this.duck > 0.5);
    const color = kind === 'jump' ? '#3fae5a' : '#e8803a';
    const beat = now > 0 ? 1 + Math.sin(this.time * 18) * 0.06 : 1;
    if (now > 0) {
      glow(ctx, x, y, r * 2.4, '#ffffff', now * 0.8);
      disc(ctx, x, y, r * (1.05 + (1 - now) * 1.1), null, 0.1, 'rgba(255,255,255,0.9)');
    }
    at(ctx, x, y, () => {
      ctx.globalAlpha *= now > 0 || on ? 1 : 0.72;
      disc(ctx, 0, 0.08, r, INK, 0);
      disc(ctx, 0, on ? 0.06 : 0, r, gradient(ctx, 0, -r, 0, r, '#ffffff', color, color), 0.07);
      at(ctx, 0, -r * 0.14 + (on ? 0.06 : 0), () => shape(ctx, () => {
        ctx.moveTo(0, -0.5);
        ctx.lineTo(0.5, 0.06);
        ctx.lineTo(0.2, 0.06);
        ctx.lineTo(0.2, 0.44);
        ctx.lineTo(-0.2, 0.44);
        ctx.lineTo(-0.2, 0.06);
        ctx.lineTo(-0.5, 0.06);
        ctx.closePath();
      }, '#ffffff', 0.07), kind === 'jump' ? 0 : Math.PI, r * 0.82);
      letters(ctx, kind === 'jump' ? 'SPRING' : 'BUK', 0, r * 0.62 + (on ? 0.06 : 0), r * 0.27, { font: SANS, fill: '#ffffff', edge: INK, line: 0.24 });
    }, 0, beat);
  }

  drawHelp(ctx, r, right) {
    const { W, H } = this;
    const a = clamp(Math.min(this.clock * 3, (START + 1.4 - this.clock) * 2));
    ctx.save();
    ctx.globalAlpha = a;
    const t = Math.max(0.42, 17 / this.s);
    const o = { size: t, width: W * 0.32 };
    bubble(ctx, 'Hou links vast: bukken!', r + 0.6, H - r * 2.2, { ...o, minX: 0.3 });
    bubble(ctx, 'Tik rechts: springen!', W - r - 0.6 - right, H - r * 2.2, { ...o, maxX: W - 0.3 });
    ctx.restore();
    if (this.clock < START - 0.2) this.title(ctx, this.clock < 1 ? 'Zit je goed?' : 'Hou je vast…', W / 2, H * 0.24, 0.95, W * 0.8);
  }

  /** The name of the cave you come into */
  drawZone(ctx) {
    const { zones } = this.track;
    const z = [...zones].reverse().find((q) => this.at > q.s - 1);
    if (!z || z === zones[0] && this.clock < START) return;
    if (this.named !== z) {
      this.named = z;
      this.namedAt = this.clock;
    }
    const t = this.clock - this.namedAt;
    if (t > 2.6) return;
    ctx.save();
    ctx.globalAlpha = clamp(Math.min(t * 4, (2.6 - t) * 2));
    this.title(ctx, z.name, this.W / 2, this.H * 0.2 - (1 - smooth(clamp(t * 3))) * 0.5, 0.85, this.W * 0.8);
    ctx.restore();
  }
}
