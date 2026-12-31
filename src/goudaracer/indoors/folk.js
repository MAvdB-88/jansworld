/**
 * The people in a building: teachers who run after you when you walk into their lesson, visitors who go where they like and
 * talk to you, people who stay where they are, and children behind their desks.
 *
 * Whoever walks finds the way with a distance field (building.js): how many steps every bit of floor is from the goal.
 */

import { drawWalker, drawSwimmer } from '../figures.js';
import { text } from '../interior.js';
import { chance } from './surfaces.js';

const TEACHER_SPEED = 4.2; // a little slower than you can run (5)
const STARTLED = 0.8; // seconds before a teacher starts running
const GIVE_UP_TIME = 9;
const GIVE_UP_STEPS = 36; // of half a metre
const CATCH = 1.15; // metres
export const ADULT = 2.2; // how much larger than life
export const CHILD = 1.65;

export const SHIRTS = ['#e8443a', '#3586e8', '#46b84f', '#f5c22e', '#b05ce8', '#ff8a3d', '#1f8a8a', '#f2f2f2', '#ff6fae'];
export const HAIR = ['#3b2414', '#6b4226', '#e8b04a', '#1d1d1d', '#a3522a', '#c9c2b8'];

const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** How somebody looks; the same number is always the same person */
export const someone = (n, more = {}) => ({
  shirt: SHIRTS[Math.floor(chance(n, 1) * SHIRTS.length)], hair: HAIR[Math.floor(chance(n, 2) * (HAIR.length - 1))],
  longHair: chance(n, 3) > 0.5, ...more
});

/** Somebody who can walk */
export class Walker {
  /** who: { x, y, a, look: { shirt, hair, longHair, bag }, size, says: what they tell you when you come near, icon: above their head } */
  constructor(who) {
    this.a = 0;
    this.size = ADULT;
    this.stride = 0;
    this.walking = 0; // seconds that they still look as if they walk
    this.phase = Math.random() * 10;
    this.talk = 0; // seconds left of what they say
    this.quiet = 0; // seconds before they say something again
    Object.assign(this, who);
    this.look ||= someone(this.x * 7 + this.y);
  }

  /** One step towards a point; true when they are there */
  step(tx, ty, speed, dt) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.02) return true;
    const move = Math.min(d, speed * dt);
    this.x += (dx / d) * move;
    this.y += (dy / d) * move;
    this.stride += move * 2.6;
    this.walking = 0.15;
    this.turn(Math.atan2(dy, dx), dt * 10);
    return d <= move;
  }

  turn(a, share) {
    this.a += Math.atan2(Math.sin(a - this.a), Math.cos(a - this.a)) * Math.min(1, share);
  }

  lookAt(who, dt) {
    this.turn(Math.atan2(who.y - this.y, who.x - this.x), dt * 6);
  }

  say(words, seconds = 3) {
    this.words = words;
    this.talk = seconds;
  }

  update(dt, b) {
    this.walking = Math.max(0, this.walking - dt);
    this.talk = Math.max(0, this.talk - dt);
    this.quiet = Math.max(0, this.quiet - dt);
    this.live?.(dt, b);
  }

  /** Says hello when you come close; true while you are there */
  meet(dt, b, reach = 2.4) {
    const near = Math.hypot(b.me.x - this.x, b.me.y - this.y) < reach && b.floor.roomAt(this.x, this.y) === b.room;
    if (!near) return false;
    this.lookAt(b.me, dt);
    if (this.says && this.quiet <= 0) {
      const list = typeof this.says === 'function' ? this.says(b, this) : this.says;
      this.told = ((this.told ?? Math.floor(Math.random() * list.length) - 1) + 1) % list.length;
      this.say(list[this.told], 3.5);
      this.quiet = 7;
      this.onMeet?.(b, this);
    }
    return true;
  }

  draw(ctx, b) {
    if (b?.floor.roomAt(this.x, this.y)?.water) {
      const { hair, skin = '#f3c9a5' } = this.look;
      drawSwimmer(ctx, this.x, this.y, this.a, this.walking > 0 ? this.stride * 1.6 : b.time * 2 + this.phase, { cap: this.look.cap || hair, skin, size: this.size / 1.9, float: this.float });
      return;
    }
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.a);
    ctx.scale(this.size, this.size);
    drawWalker(ctx, this.look, this.walking > 0 ? this.stride : null);
    ctx.restore();
  }

  /** What floats above their head */
  over(ctx, b) {
    if (b.glad && b.time < b.glad.until) text(ctx, b.glad.icon, this.x, this.y - 1.1 - Math.abs(Math.sin(b.time * 7 + this.phase)) * 0.35, 0.8);
    else if (this.icon && this.talk <= 0) text(ctx, this.icon, this.x, this.y - 1.25 - Math.abs(Math.sin(b.time * 2 + this.phase)) * 0.12, 0.75);
  }
}

/** Somebody who stays in one place, turned the way they work, until you come and talk */
export class Stander extends Walker {
  live(dt, b) {
    this.facing ??= this.a;
    if (!this.meet(dt, b)) this.turn(this.facing + Math.sin(b.time * 0.7 + this.phase) * (this.sway ?? 0.2), dt * 3);
    if (this.dances) this.a = this.facing + Math.sin(b.time * 5 + this.phase) * 0.7;
  }
}

/** Somebody who walks from one place to another: places are { x, y, icon: what they do there, a: which way they look, wait } */
export class Wanderer extends Walker {
  live(dt, b) {
    this.speed ||= 1.5 + chance(this.phase) * 0.7;
    if (this.meet(dt, b, 1.7)) return; // polite: they stand still for you
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.goal?.a !== undefined) this.turn(this.goal.a, dt * 5);
      this.icon = this.goal?.icon;
      return;
    }
    if (!this.goal || this.arrived) {
      this.goal = pick(this.places.filter((p) => p !== this.goal)) || this.places[0];
      this.arrived = false;
      this.icon = null;
    }
    this.goal.way ||= b.distances(this.goal.x, this.goal.y, true);
    if (b.follow(this, this.goal.way, this.speed, dt) <= 0) {
      this.arrived = true;
      this.wait = (this.goal.wait ?? 3) + Math.random() * 3;
    }
  }
}

/**
 * Somebody or something that comes along with you once you have met: a robot, a cat. They have a home, where they are again
 * when you leave the building.
 */
export class Pal extends Walker {
  constructor(who) {
    super(who);
    this.home = { x: this.x, y: this.y };
    this.state = 'wait';
  }

  live(dt, b) {
    if (this.state !== 'along') {
      this.idle?.(dt, b);
      return;
    }
    const d = Math.hypot(b.me.x - this.x, b.me.y - this.y);
    if (d < 1.9) this.lookAt(b.me, dt);
    else if (d < 4 && b.clear(this.x, this.y, b.me.x, b.me.y)) this.step(b.me.x, b.me.y, Math.min(5.2, d * 1.9), dt);
    else b.follow(this, b.wayToMe(), 5.4, dt);
  }

  /** Come along! */
  join(b) {
    this.state = 'along';
    this.floor = b.floor;
    b.pals.push(this);
  }

  part(b) {
    this.state = 'wait';
    b.pals = b.pals.filter((p) => p !== this);
    b.floor.people = b.floor.people.filter((p) => p !== this);
    this.floor.people.push(this);
    Object.assign(this, this.home);
  }
}

/** Somebody who hops from one place to the next and never touches the floor: places are [x, y] in a circle */
export class Hopper extends Walker {
  live(dt, b) {
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    const [x, y] = this.places[this.next || 0];
    this.from ||= { x: this.x, y: this.y, t: 0 };
    const f = this.from;
    const far = Math.hypot(x - f.x, y - f.y);
    f.t = Math.min(1, f.t + (dt * 4.2) / Math.max(1, far));
    this.x = f.x + (x - f.x) * f.t;
    this.y = f.y + (y - f.y) * f.t;
    this.up = Math.sin(f.t * Math.PI);
    this.turn(Math.atan2(y - f.y, x - f.x), dt * 12);
    if (f.t < 1) return;
    this.from = null;
    this.next = ((this.next || 0) + 1) % this.places.length;
    this.wait = 0.25 + chance(this.phase, Math.floor(b.time)) * 0.7;
  }

  draw(ctx) {
    const up = this.up || 0;
    ctx.save();
    ctx.translate(this.x, this.y - up * 0.5);
    ctx.rotate(this.a);
    ctx.scale(this.size * (1 + up * 0.25), this.size * (1 + up * 0.25));
    drawWalker(ctx, this.look, up > 0.05 ? 1.5 : null);
    ctx.restore();
  }
}

/** Somebody on a chair: behind a desk, in the audience */
export class Sitter extends Walker {
  constructor(who) {
    super({ size: CHILD, ...who });
    this.facing = this.a;
  }

  live(dt, b) {
    this.a = this.facing + Math.sin(b.time * 1.3 + this.phase) * 0.12;
  }

  /** plays: the instrument in their hands */
  draw(ctx, b) {
    super.draw(ctx, b);
    if (this.plays) text(ctx, this.plays, this.x + Math.cos(this.a) * 0.5, this.y + Math.sin(this.a) * 0.5 + Math.sin(b.time * 5 + this.phase) * 0.05, 0.62);
  }

  over(ctx, b) {
    const upset = this.teacher?.angry;
    const beat = (b.time * 0.22 + this.phase * 0.61) % 6;
    const above = this.y - 0.95;
    if (upset) {
      if (this.phase > 5) text(ctx, this.phase > 7.5 ? '😂' : '😮', this.x, above, 0.8);
    } else if (this.icon || (b.glad && b.time < b.glad.until)) super.over(ctx, b);
    else if (this.plays) {
      if (beat < 2) text(ctx, '🎵', this.x + Math.sin(beat * 4) * 0.2, above - beat * 0.4, 0.5);
    } else if (this.teacher && beat < 0.5) text(ctx, '✋', this.x + 0.5, this.y - 0.45, 0.65);
  }
}

/**
 * Somebody who gives a lesson. In a room that is not yours they get angry when you come in and run after you, until they have
 * you, you get away, or you reach your own room. In your own room (room.own) they are happy to see you.
 */
export class Teacher extends Walker {
  /** room: of the lesson; stroll: how many metres they walk up and down */
  constructor(room, who) {
    super(who);
    this.room = room;
    this.home = { x: this.x, y: this.y };
    this.stroll ??= 1.6;
    this.state = 'teach';
    this.since = 0;
    room.teacher = this;
  }

  get angry() {
    return this.state === 'startled' || this.state === 'chase';
  }

  live(dt, b) {
    const { me, events, words } = b;
    const { room } = this;
    this.since += dt;
    const intruder = b.room === room && !room.own && b.safe <= 0 && !b.act;
    if (this.state === 'teach' || this.state === 'home') {
      if (intruder) {
        this.state = 'startled';
        this.since = 0;
        this.say(pick(room.shouts || words.shouts), 2.5);
        events.chased(room);
      } else if (this.state === 'home') {
        this.way ||= b.distances(this.home.x, this.home.y);
        if (b.follow(this, this.way, 3, dt) <= 0) {
          this.way = null;
          this.state = 'teach';
        }
      } else {
        this.step(this.home.x + Math.sin(b.time * 0.5 + this.phase) * this.stroll, this.home.y, 1.6, dt);
        if (b.room === room) this.lookAt(me, dt);
      }
      return;
    }
    if (this.state === 'startled') {
      this.lookAt(me, dt * 3);
      if (this.since < STARTLED) return;
      this.state = 'chase';
      this.since = 0;
    }
    const near = Math.hypot(me.x - this.x, me.y - this.y);
    const speed = (room.chase || TEACHER_SPEED) * (b.paceAt?.(this) ?? 1);
    let left = near * 2;
    if (near < 3 && b.clear(this.x, this.y, me.x, me.y)) this.step(me.x, me.y, speed, dt);
    else left = b.follow(this, b.wayToMe(), speed, dt);
    if (near < CATCH && b.safe <= 0) b.caught(this);
    else if (b.room?.own || b.act || this.since > GIVE_UP_TIME || left > GIVE_UP_STEPS) {
      this.state = 'home';
      this.say(b.room?.own ? words.safe : words.giveUp, 2);
      events.escaped();
    }
  }

  /** Back to the lesson, at once: for when nobody sees it */
  goHome() {
    this.way = null;
    this.state = 'teach';
    Object.assign(this, this.home);
  }

  over(ctx, b) {
    if (this.angry) text(ctx, '😡', this.x + Math.sin(b.time * 40) * 0.08, this.y - 1.6, 1.5 + Math.sin(b.time * 12) * 0.12);
    else if (this.room.own) text(ctx, '😊', this.x, this.y - 1.45, 1.05);
    else super.over(ctx, b);
  }
}
