/**
 * De Kaarslichtsteeg: the secret street of the wizards of Gouda, behind the garden of café Het Zonnetje (index.js). It is
 * always evening there, and the wizards are animals. You see it from the side and walk past the shops; the way it works for the
 * rest of the game (enter, update, draw, label, action) is that of a building (interior.js).
 *
 * Coordinates are units of about a metre: x to the right along the street, y to the front (0 is at the houses), and high is how
 * far you are above the street, on a broom or after a Zweefwafel.
 */

import { INK, SERIF, alpha, at, clamp, disc, flame, glow, gradient, lerp, letters, measure, oval, pick, poly, shape, smooth, star, twinkle } from './brush.js';
import { GOLD } from './parts.js';
import { HOUSES, STREET, houseOf, paintHouse } from './houses.js';
import { Backdrop } from './sky.js';
import { DEEP, LAMPS, Street, drawBarge, drawPier, drawProps, drawWater } from './street.js';
import { Strollers } from './strollers.js';
import { Fireworks } from './fireworks.js';
import { drawOwl } from './folk.js';
import { drawHero } from './hero.js';
import { goodOf, listDone, listLeft, owns, purse, vaultOpened, which } from './goods.js';
import { WOODS } from './wares.js';
import { bubble, drawList, drawPurse, hit } from './ui.js';
import { cornerSize } from './scene.js';

const TALL = 11.2; // units that fit on the screen from top to bottom
const WIDE = 8; // ... and at least from left to right
const LOW = 2.3; // how much of that is street
const PACE = 4.7; // units per second
const FRONT = [0.5, 1.75]; // how far you can walk to the houses and to the front
const PICTURES = 6; // houses kept painted at the same time
const FORGET = 4000; // ms: the pictures of the street are given back when nobody looked at them for so long
const HIGHEST = 8.6;
const EATEN = { float: 22, frog: 20, rainbow: 45, glow: 35 }; // seconds a sweet works
const FLAMES = ['#7ad8ff', '#ff7ac0', '#a8e85a', '#c6a6ff', '#ff6a4a', '#ffb52e'];
const CATCH = 0.85;
const BARGE = STREET.quay + 5.6;

const NEAR_SCALE = (y) => 0.94 + y * 0.075; // closer by is a bit larger

/** Golden stars over the roofs, for who can fly: [x, high] */
const STARS = [[13, 4.2], [22, 7.2], [31, 5], [40, 7.8], [49, 4.4], [58, 7], [67, 5.4], [76, 8], [85, 5], [94, 7.4]];
export const STAR_PRIZE = 10;

/** What your wand can do in the street. book: only when you have read Toveren voor beginners */
const SPELLS = [
  { say: 'Kaarsje, kaarsje, krijg een kleur!', cast: 'candles' },
  { say: 'Eendjes, eendjes, hup omhoog!', cast: 'ducks' },
  { say: 'Bloemetjes, kom maar naar buiten!', cast: 'flowers' },
  { say: 'Ha… ha… hatsjoe!', cast: 'sneeze' },
  { say: 'Iedereen danst, van kop tot teen!', cast: 'dance', book: true },
  { say: 'Kwik, kwak, kwek, jij bent een kikker!', cast: 'frog', book: true },
  { say: 'Regen, regen, regen… van kaas!', cast: 'cheese', book: true }
];

export class Alley {
  /**
   * game: progress, canvas, sound (tunes.js), wear() what you have on: { robe }, save(); and what a door does: enter(house),
   * leave() back to the garden, letter() to read it again, sail() in the barge, stars() when you caught them all
   */
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.sky = new Backdrop();
    this.street = new Street();
    this.strollers = new Strollers(game.progress);
    this.fireworks = new Fireworks({ whoosh: () => game.sound.whoosh(), bang: (kind) => game.sound.bang(kind) });
    this.pictures = new Map(); // house id -> { pic, seen }
    this.caught = new Set();
    this.cam = { x: 0, up: 0 };
    this.fx = { float: 0, frog: 0, rainbow: 0, glow: 0, green: 0 };
    this.parts = []; // what falls from the sky
    this.sparks = []; // around you
    this.fresh = null; // { id, t }: what was just bought, for the list
    this.bump = 0; // the purse jumps
    this.me = { x: houseOf('gate').door, y: 0.6, dir: 1, stride: 0, walk: null, high: 0, still: 0 };
    this.owl = { x: 0, y: -3, dir: 1, sits: false };
    this.view = null;
    this.bindTaps(game.canvas);
  }

  get p() {
    return this.game.progress;
  }

  // ---------- Coming in ----------

  /** Through the round gate, or out of the door of a shop */
  enter(from = 'gate') {
    const { me } = this;
    const h = houseOf(from);
    me.x = h.x + h.door;
    me.y = from === 'gate' ? 0.5 : 0.62;
    me.dir = 1;
    me.walk = null;
    me.high = 0;
    me.broom = null;
    me.still = 0;
    this.goal = null;
    this.say = null;
    this.owl.x = me.x - 1;
    this.owl.y = -3;
    this.arrive = from === 'gate' ? 1.4 : 0;
    this.cam.up = 0;
    this.cam.x = null; // starts at once where you are
    if (from === 'gate') this.title = { t: -0.5, text: 'De Kaarslichtsteeg', sub: 'waar het altijd avond is' };
  }

  /** Big letters over the street for a few seconds */
  announce(text, sub) {
    this.title = { t: 0, text, sub };
  }

  /** You say something */
  speak(text, seconds = 2.8) {
    this.say = { text, left: seconds, full: seconds };
  }

  /** A sweet from De Zwevende Stroopwafel */
  eat(kind) {
    this.fx[kind] = EATEN[kind];
    this.speak({ float: 'Oeps… ik zweef!', frog: 'Lekk… kwaak!', rainbow: 'Mijn haar kriebelt!', glow: 'Ik ben een lamp!' }[kind]);
    this.burst(18, '#ffe27a');
  }

  /** From Het Knalkantoor: goes up as soon as you are outside */
  light(kind) {
    this.fireworks.launch(kind, this.me.x + 1.6, { after: 0.9 });
  }

  /** You have everything for school */
  party() {
    this.announce('Je bent er klaar voor!', 'De schuit naar Toverschool Goudvonk ligt bij de steiger');
    ['burst', 'cheese', 'burst', 'stars', 'burst', 'burst', 'dragon'].forEach((k, i) => this.fireworks.launch(k, this.me.x - 3.5 + ((i * 2.9) % 8), { after: 0.4 + i * 0.8, high: 6.2 + (i % 3) * 0.9 }));
    for (const s of this.strollers.list) s.dance = 9;
    this.burst(40, '#ffd23f');
  }

  bought(id) {
    this.fresh = { id, t: 0 };
  }

  // ---------- What you can do ----------

  /** The house whose door you stand at */
  get door() {
    const { me } = this;
    if (me.high > 0.9 && !this.fx.float) return null;
    return HOUSES.find((h) => Math.abs(me.x - h.x - h.door) < (h.reach || 0.95)) || null;
  }

  get label() {
    const h = this.door;
    if (h) return `${h.icon} ${h.name}`;
    const way = (house) => (house.x + house.door > this.me.x ? '➜' : '⬅');
    if (!vaultOpened(this.p)) {
      const bank = houseOf('bank');
      return way(bank) === '➜' ? '🏦 De Mollenbank ➜' : '⬅ 🏦 De Mollenbank';
    }
    const left = listLeft(this.p).length;
    if (left) return `🎒 Nog ${left} ${left === 1 ? 'ding' : 'dingen'} voor school`;
    return '🕯️ De Kaarslichtsteeg';
  }

  get action() {
    const h = this.door;
    if (!h || this.arrive > 0) return null;
    if (h.id === 'gate') return { icon: '☀️', label: 'NAAR DE TUIN', run: () => this.game.leave() };
    if (h.id === 'jetty') {
      return { icon: '⛵', label: 'INSTAPPEN', run: () => {
        if (listDone(this.p)) this.game.sail();
        else this.strollers.talk(this.strollers.list.find((s) => s.kind === 'heron'));
      } };
    }
    if (h.closed) return { icon: '✊', label: 'KLOP KLOP', run: () => this.knock(h) };
    return { icon: h.icon, label: h.label || 'NAAR BINNEN', run: () => this.game.enter(h) };
  }

  knock(h) {
    const lines = {
      candles: ['Gesloten! We zijn even door de kaarsen heen.', 'Nee, ook geen kleintje!', 'Kom morgen terug. Of gisteren.'],
      potions: ['Er is niemand thuis. Ik ben namelijk onzichtbaar!', 'Pas op, het is nat! Of nou ja: het is roze.', 'Blub… blub… niet aanbellen, dan schuimt het over!']
    }[h.id];
    h.said = (h.said ?? -1) + 1;
    this.voice = { h, text: lines[h.said % lines.length], left: 3.4 };
    this.game.sound.knock();
  }

  get canCast() {
    return owns(this.p, 'wand') && this.arrive <= 0;
  }

  cast() {
    if (!this.canCast || this.casting > 0) return;
    const spells = SPELLS.filter((s) => (!s.book || owns(this.p, 'book-spells')) && s !== this.lastSpell);
    // The first one shows what a wand is for
    const spell = this.lastSpell ? pick(spells) : SPELLS[0];
    this.lastSpell = spell;
    this.speak(spell.say, 2.6);
    this.casting = 1;
    this.next = spell.cast;
    this.game.sound.cast();
  }

  /** What comes out of the wand, a moment after the words */
  happen(kind) {
    const { me, strollers } = this;
    const seen = (s) => Math.abs(s.x - me.x) < 9;
    if (kind === 'candles') {
      LAMPS.forEach((l, i) => (l.color = FLAMES[(i + Math.floor(this.time)) % FLAMES.length]));
      this.game.sound.sparkle();
    } else if (kind === 'ducks') {
      strollers.ducks.up = 6;
      if (Math.abs(strollers.ducks.x - me.x) > 6) strollers.ducks.x = me.x + me.dir * 2.5;
      this.game.sound.quack();
    } else if (kind === 'dance') {
      strollers.list.filter(seen).forEach((s) => (s.dance = 6));
      this.dance = 6;
      this.game.sound.jig();
    } else if (kind === 'frog') {
      const s = strollers.nearest(me.x, me.y, 9);
      if (s) {
        s.frog = 7;
        strollers.talk(s, 'Kwaak?! Kwaak!');
        this.puff(s.x, s.y - 0.8);
      } else this.fx.frog = 7; // nobody else there
      this.game.sound.croak();
    } else if (kind === 'sneeze') {
      this.fx.green = 12;
      this.puff(me.x, me.y - me.high - 1.1);
      this.game.sound.sneeze();
    } else {
      this.shower(kind);
      this.game.sound.sparkle();
    }
  }

  /** Cheese or flowers from the sky */
  shower(kind) {
    for (let i = 0; i < 46; i++) this.parts.push({ kind, x: this.me.x + (Math.random() - 0.5) * 15, y: 0.4 + Math.random() * 1.7, h: 9 + Math.random() * 7, v: 0, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 7, left: 7, c: Math.floor(Math.random() * 5) });
  }

  burst(n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28;
      this.sparks.push({ x: this.me.x, y: this.me.y - this.me.high - 0.8, vx: Math.cos(a) * (1 + Math.random() * 2.4), vy: Math.sin(a) * 2 - 1.2, left: 0.6 + Math.random() * 0.7, color });
    }
  }

  puff(x, y) {
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * 6.28;
      this.sparks.push({ x, y, vx: Math.cos(a) * 1.8, vy: Math.sin(a) * 1.6, left: 0.5 + Math.random() * 0.5, color: pick(['#a8e85a', '#ffffff', '#ffe27a']) });
    }
  }

  get broom() {
    const kinds = ['wild', 'school'];
    return kinds.find((k) => this.p.magic.includes(`broom-${k}`)) || null;
  }

  /** On the broom, or down again */
  fly() {
    const { me } = this;
    if (me.broom) {
      me.broom = null;
      this.game.sound.land();
      return;
    }
    if (!this.broom || this.arrive > 0) return;
    me.broom = this.broom;
    me.lift = 2.4; // it goes up by itself first
    this.goal = null;
    this.game.sound.whoosh();
    if (!this.flown) this.speak('Joehoe! Daar ga ik!');
    this.flown = true;
  }

  // ---------- Taps ----------

  /** A short tap: on a door to walk there and go in, on an animal to talk, on the letter to read it again */
  bindTaps(canvas) {
    let down = null;
    canvas.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY, t: performance.now() }));
    canvas.addEventListener('pointerup', (e) => {
      if (!down || !this.active || performance.now() - down.t > 350 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14) return;
      this.tap(e.clientX, e.clientY);
    });
  }

  /** Is this the place on the screen now? */
  get active() {
    return this.view && performance.now() - this.view.at < 200 && this.game.playing();
  }

  tap(px, py) {
    const v = this.view;
    if (hit(this.listAt, px, py, 6)) {
      this.game.letter();
      return;
    }
    const x = v.x + (px - v.width / 2) / v.s;
    const y = (py - v.ground) / v.s;
    const someone = this.strollers.list.find((s) => Math.abs(s.x - x) < 0.6 && y < s.y + 0.1 && y > s.y - 1.9);
    if (someone) {
      this.strollers.talk(someone);
      if (Math.abs(someone.x - this.me.x) > 2.4) this.goal = { x: someone.x - Math.sign(someone.x - this.me.x) * 1.3, y: someone.y };
      return;
    }
    const h = HOUSES.find((o) => Math.abs(x - o.x - o.door) < (o.reach || 0.95) + 0.15 && y > -3.2 && y < 0.35);
    if (h && !this.me.broom) this.goal = { x: h.x + h.door, y: 0.55, house: h };
    else if (y > 0.1 && y < DEEP && !this.me.broom) this.goal = { x, y: clamp(y, ...FRONT) };
  }

  // ---------- Every frame ----------

  update(dt, ctrl) {
    this.time += dt;
    const { me, fx } = this;
    if (this.arrive > 0) {
      this.arrive -= dt;
      ctrl = { throttle: 0 };
      if (this.arrive <= 0) this.burst(20, '#ffe27a');
    }
    let dx = 0;
    let dy = 0;
    if (ctrl.targetAngle !== undefined && ctrl.throttle > 0.05) {
      const k = Math.max(0.4, ctrl.throttle);
      dx = Math.cos(ctrl.targetAngle) * k;
      dy = Math.sin(ctrl.targetAngle) * k;
      this.goal = null;
    } else if (this.goal) {
      const gx = this.goal.x - me.x;
      const gy = this.goal.y - me.y;
      const d = Math.hypot(gx, gy);
      if (d < 0.12) {
        const { house } = this.goal;
        this.goal = null;
        if (house && this.door === house) {
          this.action?.run();
          return;
        }
      } else {
        const k = Math.min(1, d * 1.4);
        dx = (gx / d) * k;
        dy = (gy / d) * k;
      }
    }
    this.move(dt, dx, dy);

    for (const k of Object.keys(fx)) fx[k] = Math.max(0, fx[k] - dt);
    this.dance = Math.max(0, (this.dance || 0) - dt);
    if (this.casting > 0) {
      const before = this.casting;
      this.casting = Math.max(0, this.casting - dt * 0.75);
      if (before > 0.45 && this.casting <= 0.45) this.happen(this.next);
    }
    for (const o of ['say', 'voice']) if (this[o] && (this[o].left -= dt) <= 0) this[o] = null;
    if (fx.frog > 0 && !this.say && this.time % 5 < dt) this.speak('Kwaak!', 1.4);
    if (this.title && (this.title.t += dt) > 5) this.title = null;
    if (this.fresh && (this.fresh.t += dt) > 1.2) this.fresh = null;
    this.bump = Math.max(0, this.bump - dt * 1.6);
    this.strollers.update(dt, me, this.arrive > 0 || !!this.voice);
    this.fireworks.update(dt);
    this.updateOwl(dt);
    this.updateBits(dt);
    if (me.broom) this.catchStars();
  }

  move(dt, dx, dy) {
    const { me, fx } = this;
    const speed = me.broom ? 6.6 * (goodOf(`broom-${me.broom}`)?.speed || 1) : PACE;
    const vx = dx * speed;
    me.vx = lerp(me.vx || 0, vx, Math.min(1, dt * (me.broom ? 4 : 14)));
    me.x = clamp(me.x + me.vx * dt, STREET.from, STREET.to);
    if (Math.abs(dx) > 0.12) me.dir = dx < 0 ? -1 : 1;
    if (me.broom) {
      me.lift = Math.max(0, (me.lift || 0) - dt * 2.4);
      const vy = me.lift > 0 ? 2.6 : -dy * 5;
      me.vy = lerp(me.vy || 0, vy, Math.min(1, dt * 5));
      me.high = clamp(me.high + me.vy * dt, 0.75, HIGHEST);
      if (me.broom === 'wild') me.high += Math.sin(this.time * 9) * dt * 0.6;
      me.walk = null;
      me.still = 0;
      return;
    }
    me.y = clamp(me.y + dy * PACE * 0.55 * dt, ...FRONT);
    const go = Math.hypot(dx, dy * 0.55);
    const want = fx.float > 0 ? 1 + Math.sin(this.time * 1.8) * 0.18 : 0;
    me.high = me.high > want + 0.05 ? Math.max(want, me.high - dt * (fx.float > 0 ? 1 : 5)) : lerp(me.high, want, Math.min(1, dt * 3));
    if (go > 0.05 && me.high < 0.5) {
      const before = Math.floor(me.stride / Math.PI);
      me.stride += go * PACE * dt * 2.55;
      me.walk = me.stride;
      me.still = 0;
      if (Math.floor(me.stride / Math.PI) !== before) fx.frog > 0 ? this.game.sound.hop() : this.game.sound.step();
    } else {
      me.walk = null;
      me.still = go > 0.05 ? 0 : me.still + dt;
    }
  }

  /** Your owl flies behind you, and sits on your shoulder when you stand still */
  updateOwl(dt) {
    const { owl, me } = this;
    if (!owns(this.p, 'owl')) return;
    const rest = me.still > 1.8 && me.high < 0.2;
    const tx = me.x - me.dir * (rest ? 0.2 : 0.95);
    const ty = me.y - me.high - (rest ? 1.0 : 2.05 + Math.sin(this.time * 1.3) * 0.2);
    const k = Math.min(1, dt * (rest ? 5 : 2.6));
    const x = owl.x;
    owl.x = lerp(owl.x, tx, k);
    owl.y = lerp(owl.y, ty, k);
    owl.sits = rest && Math.hypot(owl.x - tx, owl.y - ty) < 0.12;
    if (Math.abs(owl.x - x) > 0.4 * dt) owl.dir = owl.x > x ? 1 : -1;
  }

  updateBits(dt) {
    for (const s of this.sparks) {
      s.left -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 3.4 * dt;
    }
    this.sparks = this.sparks.filter((s) => s.left > 0);
    for (const q of this.parts) {
      q.left -= dt;
      q.v += (q.kind === 'flowers' ? 3.5 : 12) * dt;
      if (q.kind === 'flowers') q.v = Math.min(q.v, 1.9);
      q.h -= q.v * dt;
      if (q.h > 0) q.turn += q.spin * dt;
      else {
        q.h = 0;
        q.v = q.kind === 'cheese' && q.v > 2 ? -q.v * 0.42 : 0;
      }
    }
    this.parts = this.parts.filter((q) => q.left > 0);
  }

  catchStars() {
    const { me } = this;
    STARS.forEach(([x, high], i) => {
      if (this.caught.has(i) || Math.hypot(me.x - x, me.high + 0.7 - high) > CATCH) return;
      this.caught.add(i);
      this.burst(16, '#ffd23f');
      this.game.sound.star(this.caught.size);
      if (this.caught.size < STARS.length) this.speak(`${this.caught.size} van de ${STARS.length} sterren!`, 1.8);
      else {
        this.game.stars();
        setTimeout(() => this.caught.clear(), 20000);
      }
    });
  }

  // ---------- The picture ----------

  /** The picture of a house, painted when it comes into view; at most one in a frame */
  picture(h, px, urgent) {
    const kept = this.pictures.get(h.id);
    if (kept && kept.px === px) {
      kept.seen = this.time;
      return kept.pic;
    }
    if (this.painted && !urgent) return null;
    this.painted = true;
    if (kept) kept.pic.canvas.width = kept.pic.canvas.height = 0;
    const pic = paintHouse(h, px);
    this.pictures.set(h.id, { pic, px, seen: this.time });
    if (this.pictures.size > PICTURES) {
      const [id, old] = [...this.pictures].reduce((a, b) => (b[1].seen < a[1].seen ? b : a));
      old.pic.canvas.width = old.pic.canvas.height = 0;
      this.pictures.delete(id);
    }
    return pic;
  }

  /** Gives all pictures back; they are painted again when you return */
  release() {
    for (const { pic } of this.pictures.values()) pic.canvas.width = pic.canvas.height = 0;
    this.pictures.clear();
    this.sky.release();
    this.street.release();
  }

  look(width, height, dpr, dt) {
    const { me, cam } = this;
    const s = Math.min(height / TALL, width / WIDE);
    const half = width / s / 2;
    const want = clamp(me.x + me.dir * 1.1, half - 1, STREET.to + 1.4 - half);
    const up = clamp(me.high - 2.9, 0, 5.4);
    if (cam.x === null) cam.x = want;
    cam.x = clamp(lerp(cam.x, want, Math.min(1, dt * 2.8)), half - 1, STREET.to + 1.4 - half);
    cam.up = lerp(cam.up, up, Math.min(1, dt * 3));
    this.view = { width, height, s, dpr, x: cam.x, up: cam.up, left: cam.x - half, right: cam.x + half, ground: height - LOW * s + cam.up * s, at: performance.now() };
    clearTimeout(this.forget);
    this.forget = setTimeout(() => this.release(), FORGET);
    return this.view;
  }

  draw(ctx, width, height, dpr, dt) {
    const v = this.look(width, height, dpr, dt);
    const { s, left, right } = v;
    const { time, me } = this;
    this.painted = false;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    this.sky.draw(ctx, v, time);
    this.street.prepare(Math.min(s * dpr, 150));
    ctx.save();
    ctx.translate(width / 2 - v.x * s, v.ground);
    ctx.scale(s, s);
    this.street.drawWall(ctx, left, right);
    if (right > STREET.quay - 0.5) {
      drawWater(ctx, STREET.quay - 0.1, right + 0.5, time);
      at(ctx, BARGE, -0.42 + Math.sin(time * 0.9) * 0.09, () => drawBarge(ctx, { time, sail: listDone(this.p) ? 1 : 0.35 }), Math.sin(time * 0.7) * 0.012);
    }
    this.street.drawGround(ctx, left, right);
    if (right > STREET.quay - 0.5) drawPier(ctx, STREET.quay, STREET.to + 0.6);
    this.drawHouses(ctx, v);
    this.street.drawPools(ctx, left, right, time);
    drawProps(ctx, left, right);
    this.street.drawLamps(ctx, left, right, time);
    this.street.drawGarlands(ctx, left, right, time);
    this.drawStars(ctx, left, right);

    const list = this.strollers.drawings(ctx, left, right, time, NEAR_SCALE);
    list.push({ y: me.y, draw: () => this.drawMe(ctx) });
    list.sort((a, b) => a.y - b.y);
    for (const o of list) o.draw();
    this.drawOwl(ctx);
    this.drawBits(ctx);
    this.fireworks.draw(ctx, time);
    this.drawFireflies(ctx, v);
    this.drawTalk(ctx, v);
    ctx.restore();
    this.drawEdge(ctx, v);
    this.drawHud(ctx, v);
  }

  drawHouses(ctx, v) {
    const { me, time } = this;
    const px = Math.round(Math.min(v.s * v.dpr, 150));
    const seen = (h, more) => h.x - 1.2 < v.right + more && h.x + h.w + 1.2 > v.left - more;
    for (const h of HOUSES) {
      if (!seen(h, 0)) continue;
      const pic = this.picture(h, px, true);
      ctx.fillStyle = 'rgba(16,8,36,0.4)';
      if (h.id !== 'jetty') ctx.fillRect(h.x + 0.1, -0.02, h.w - 0.2, 0.12);
      ctx.drawImage(pic.canvas, pic.x, pic.y, pic.w, pic.h);
      at(ctx, h.x, 0, () => h.live(ctx, time, { look: me.x - h.x }));
    }
    // The next one, so it is ready when you get there
    const next = HOUSES.find((h) => !seen(h, 0) && seen(h, 5) && (h.x > v.x) === (me.dir > 0));
    if (next) this.picture(next, px, false);
    const h = this.door;
    if (h && !h.closed && !(this.arrive > 0)) this.drawArrow(ctx, h);
  }

  /** A golden arrow bounces over the door you can go in */
  drawArrow(ctx, h) {
    const y = (h.id === 'gate' ? -4 : h.id === 'bank' ? -2.75 : h.id === 'jetty' ? -1.9 : -2.7) - Math.abs(Math.sin(this.time * 3.4)) * 0.22;
    const x = h.x + h.door;
    glow(ctx, x, y - 0.1, 1.1, '#ffd23f', 0.7);
    poly(ctx, [x - 0.13, y - 0.5, x + 0.13, y - 0.5, x + 0.13, y - 0.2, x + 0.32, y - 0.2, x, y + 0.16, x - 0.32, y - 0.2, x - 0.13, y - 0.2], gradient(ctx, 0, y - 0.5, 0, y + 0.1, '#fff3b0', GOLD), 0.06);
  }

  drawStars(ctx, left, right) {
    if (!this.me.broom) return;
    STARS.forEach(([x, high], i) => {
      if (this.caught.has(i) || x < left - 1 || x > right + 1) return;
      const y = -high + Math.sin(this.time * 2 + i) * 0.12;
      glow(ctx, x, y, 1.3, '#ffd23f', 0.75);
      at(ctx, x, y, () => shape(ctx, () => star(ctx, 0, 0, 0.36, 5, 0.5), gradient(ctx, -0.3, -0.3, 0.3, 0.3, '#fff8c8', '#ffd23f', '#f09a2e'), 0.055), Math.sin(this.time * 1.5 + i) * 0.25);
    });
  }

  drawMe(ctx) {
    const { me, fx, time } = this;
    const scale = NEAR_SCALE(me.y);
    const wood = which(this.p, 'wand')?.split('-')[0];
    const hop = fx.frog > 0 && me.walk !== null ? Math.abs(Math.sin(me.stride)) * 0.5 : 0;
    const born = this.arrive > 0 ? smooth(clamp(1 - this.arrive / 1.2)) : 1;
    const dance = this.dance > 0 && me.walk === null ? Math.abs(Math.sin(time * 7)) * 0.2 : 0;
    const high = me.high + hop + dance;
    if (high > 0.15) oval(ctx, me.x, me.y, 0.42 / (1 + high * 0.16), 0.09 / (1 + high * 0.16), `rgba(20,10,36,${0.32 / (1 + high * 0.3)})`, 0);
    if (fx.glow > 0) at(ctx, me.x, me.y, () => glow(ctx, 0, 0, 3, '#fff0a0', 0.6), 0, 1, 0.35);
    at(ctx, me.x, me.y - high - (1 - born) * 1.6, () => drawHero(ctx, {
      time, walk: hop ? null : me.walk, robe: this.game.wear().robe, wand: wood ? WOODS[wood].color : null,
      spark: this.casting > 0 ? Math.sin(Math.min(1, (1 - this.casting) * 2) * Math.PI * 0.5) : 0,
      casting: this.casting > 0.3, broom: me.broom, wow: this.say?.left > this.say?.full - 0.8 || this.arrive > 0,
      hair: fx.rainbow > 0 ? 'rainbow' : fx.green > 0 || fx.frog > 0 ? '#5fbf4a' : null, shine: fx.glow > 0 ? Math.min(1, fx.glow) * 0.8 : 0, floating: high > 0.15
    }), me.broom ? clamp((me.vy || 0) * -0.07 * me.dir, -0.4, 0.4) : (1 - born) * 5, me.dir * scale * (0.15 + 0.85 * born), scale * (0.15 + 0.85 * born));
    if (this.arrive > 0) for (let i = 0; i < 12; i++) {
      const a = time * 7 + i * 0.52;
      const d = (1.1 - born) * 1.7 + 0.2;
      twinkle(ctx, me.x + Math.cos(a) * d, me.y - 0.9 - (1 - born) * 1.3 + Math.sin(a) * d, 0.16, i % 2 ? '#fff6c8' : '#ffc72e');
    }
  }

  drawOwl(ctx) {
    const kind = which(this.p, 'owl');
    if (!kind || this.arrive > 0) return;
    const { owl, time } = this;
    at(ctx, owl.x, owl.y, () => drawOwl(ctx, kind, { time, fly: !owl.sits, blink: 2 }), 0, owl.dir * 0.5, 0.5);
  }

  drawBits(ctx) {
    for (const q of this.parts) {
      const a = Math.min(1, q.left);
      ctx.save();
      ctx.globalAlpha *= a;
      at(ctx, q.x + (q.kind === 'flowers' && q.h > 0 ? Math.sin(q.h * 1.6 + q.c) * 0.35 : 0), q.y - q.h, () => {
        if (q.kind === 'cheese') {
          poly(ctx, [-0.2, 0.1, 0.2, 0.1, 0.2, -0.05, -0.2, -0.16], '#ffd84a', 0.035);
          disc(ctx, -0.05, 0, 0.035, '#e0a035', 0);
          disc(ctx, 0.1, 0.04, 0.025, '#e0a035', 0);
        } else {
          const c = ['#ff9fc0', '#ffd23f', '#c6a6ff', '#ffffff', '#ff8a5a'][q.c];
          for (let i = 0; i < 5; i++) disc(ctx, Math.cos(i * 1.257) * 0.075, Math.sin(i * 1.257) * 0.075, 0.06, c, 0.012);
          disc(ctx, 0, 0, 0.045, '#ffe27a', 0);
        }
      }, q.turn);
      ctx.restore();
    }
    for (const p of this.sparks) twinkle(ctx, p.x, p.y, 0.14 * Math.min(1, p.left * 2), p.color, Math.min(1, p.left * 2));
    const wood = this.casting > 0 && which(this.p, 'wand');
    if (wood) {
      const { me } = this;
      const k = 1 - this.casting;
      for (let i = 0; i < 9; i++) {
        const d = ((k * 2.4 + i / 9) % 1) * 2.6;
        twinkle(ctx, me.x + me.dir * (0.75 + d), me.y - me.high - 1.25 - d * 0.5 + Math.sin(i * 2 + k * 9) * 0.2, 0.15 * (1 - d / 2.8), ['#fff6c8', '#7ad8ff', '#ff9fc4'][i % 3]);
      }
    }
  }

  /** Small lights in the air, close by: they pass a bit faster */
  drawFireflies(ctx, v) {
    const { time } = this;
    const wide = v.right - v.left + 4;
    for (let i = 0; i < 16; i++) {
      const x = v.left - 2 + ((((i * 5.71 - v.x * 0.25 + Math.sin(time * 0.4 + i) * 0.9) % wide) + wide) % wide);
      const y = 1.6 - ((i * 1.37) % 5.4) + Math.sin(time * 0.7 + i * 2) * 0.35;
      const on = Math.max(0, Math.sin(time * 1.3 + i * 2.4));
      if (on < 0.08) continue;
      glow(ctx, x, y, 0.34, i % 3 ? '#ffe27a' : '#b8ffb0', 0.75 * on);
      disc(ctx, x, y, 0.026, '#ffffff', 0);
    }
  }

  drawTalk(ctx, v) {
    const size = Math.max(0.29, 13.5 / v.s);
    const o = { size, width: Math.min(4.2, (v.right - v.left) * 0.62), minX: v.left + 0.2, maxX: v.right - 0.2 };
    for (const b of this.strollers.bubbles(NEAR_SCALE)) {
      if (b.x < v.left - 0.5 || b.x > v.right + 0.5) continue;
      const box = bubble(ctx, b.text, b.x, b.y, { ...o, show: b.show });
      if (b.name) letters(ctx, b.name, box.x + box.w / 2, box.y - size * 0.55, size * 0.8, { fill: '#ffe9a0', edge: INK, line: 0.24 });
    }
    if (this.voice) bubble(ctx, this.voice.text, this.voice.h.x + this.voice.h.door, -2.1, { ...o, show: Math.min(1, this.voice.left * 5) });
    if (!this.say) return;
    const { me } = this;
    const mouth = me.y - me.high - (this.game.wear().robe ? 2.15 : 1.75);
    // High in the sky there is no room over your head
    const under = mouth - size * 6 < -v.ground / v.s;
    bubble(ctx, this.say.text, me.x + me.dir * 0.2, under ? me.y - me.high + 0.3 : mouth, { ...o, under, show: Math.min(1, this.say.left * 5) });
  }

  /** Darker towards the edges */
  drawEdge(ctx, { width, height }) {
    if (!this.edge) {
      this.edge = document.createElement('canvas');
      this.edge.width = this.edge.height = 96;
      const g = this.edge.getContext('2d');
      const r = g.createRadialGradient(48, 44, 30, 48, 48, 70);
      r.addColorStop(0, 'rgba(14,8,40,0)');
      r.addColorStop(1, 'rgba(14,8,40,0.62)');
      g.fillStyle = r;
      g.fillRect(0, 0, 96, 96);
    }
    ctx.drawImage(this.edge, 0, 0, width, height);
  }

  drawHud(ctx, v) {
    const { width, height } = v;
    const u = cornerSize(width, height);
    const right = width - u * 0.22 - (this.game.inset?.() || 0);
    at(ctx, right, u * 0.2, () => drawPurse(ctx, 0, 0, purse(this.p), { bump: this.bump, time: this.time }), 0, u);
    // The letter from school, small: tap it to read it again
    this.listAt = this.p.magic.includes('letter') ? drawList(ctx, right, u * 1.14, this.p, { time: this.time, fresh: this.fresh, s: u }) : null;
    this.drawTitle(ctx, v);
  }

  drawTitle(ctx, { width, height }) {
    const o = this.title;
    if (!o || o.t < 0) return;
    const show = Math.min(1, o.t * 1.6, (5 - o.t) * 1.4);
    let size = Math.min(height * 0.12, width * 0.1);
    size *= Math.min(1, (width * 0.86) / measure(ctx, o.text, size, { font: SERIF }));
    const y = height * 0.3 - (1 - smooth(clamp(o.t * 1.6))) * size * 0.4;
    ctx.save();
    ctx.globalAlpha = smooth(clamp(show));
    glow(ctx, width / 2, y, size * 5, '#ff9a4a', 0.4);
    letters(ctx, o.text, width / 2, y + size * 0.07, size, { fill: alpha('#140a28', 0.7), edge: alpha('#140a28', 0.7), line: 0.2 });
    letters(ctx, o.text, width / 2, y, size, { fill: gradient(ctx, 0, -20, 0, 18, '#fff8d0', '#ffd23f', '#e88a24'), edge: INK, line: 0.15 });
    const w = measure(ctx, o.text, size) / 2;
    if (w + size * 0.8 < width / 2) for (const d of [-1, 1]) flame(ctx, width / 2 + d * (w + size * 0.5), y + size * 0.32, size * 0.66, this.time, d);
    if (o.sub) {
      let small = size * 0.34;
      small *= Math.min(1, (width * 0.9) / measure(ctx, o.sub, small));
      letters(ctx, o.sub, width / 2, y + size * 0.86, small, { fill: '#ffe9c0', edge: INK, line: 0.2, weight: 700 });
    }
    ctx.restore();
  }
}
