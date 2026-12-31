/**
 * Things in the buildings that you can do something with: lifts, balls, trampolines, slides, a piano on the floor, clothes to
 * dress up in, a soft sofa. They are things for Floor.add() (floor.js), with update, draw and spot.
 */

import { text, plate } from '../interior.js';
import { drawWalker, YOU } from '../figures.js';
import { FACE } from './floor.js';
import { block } from './walls.js';
import { disc, slab, glow, shade, INK } from './furniture.js';
import { Walker, CHILD } from './folk.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- Lifts ----------

const LIFT_TIME = 1.1; // seconds for every floor

/**
 * A lift on all levels of a plan. at: { x, y, w, h } in real metres (the corner), side: where its door is ('n', 's', 'e' or
 * 'w'). Stand in it and choose a floor.
 */
export function addLift(plan, { x, y, w, h, side, levels }) {
  const lift = { levels, travel: null };
  for (const level of levels) {
    const floor = plan.floors[level];
    const room = floor.room('Lift', x, y, x + w, y + h, { surface: 'tiles', colors: ['#c9ced6'], wall: '#dfe4ea', sign: false, windows: false, plan: '#b9c4d4', lift: true });
    const [dx, dy, dir] = { n: [x + w / 2, y, 'h'], s: [x + w / 2, y + h, 'h'], w: [x, y + h / 2, 'v'], e: [x + w, y + h / 2, 'v'] }[side];
    const door = floor.door(dx, dy, dir, Math.min(1.9, (dir === 'h' ? w : h) * floor.scale - 0.5), { kind: 'slide', shut: () => lift.travel });
    Object.assign(lift, { x: room.cx, y: room.cy });
    floor.add({
      x: room.cx, y: room.cy, reach: room.w, layer: 'floor',
      paint: (ctx) => slab(ctx, -room.w / 2 + 0.3, -room.h / 2 + FACE + 0.1, room.w - 0.6, room.h - FACE - 0.4, 0.15, '#8d97a6', 0.05),
      update(dt, b) {
        if (lift.travel) rideLift(dt, b, lift, plan, floor, room);
        else if (b.room === room && !b.act) {
          b.offer(levels.map((l) => ({
            icon: plan.floors[l].short, label: plan.floors[l].name, on: l === level,
            run: () => l !== level && !lift.travel && startLift(b, lift, level, l)
          })).reverse());
        }
      },
      draw(ctx) {
        // The number above the mirror, with an arrow while it goes
        const t = lift.travel;
        slab(ctx, -0.6, -room.h / 2 + 0.24, 1.2, 0.5, 0.08, '#22202c', 0.05);
        text(ctx, t ? `${t.to > t.from ? '▲' : '▼'} ${plan.floors[t.shown].short}` : floor.short, 0, -room.h / 2 + 0.5, 0.36, '#ff6a3d');
      }
    });
    door.sign = false;
  }
  (plan.lifts ||= []).push(lift);
  return lift;
}

function startLift(b, lift, from, to) {
  lift.travel = { from, to, t: 0, shown: from, long: 0.7 + Math.abs(to - from) * LIFT_TIME };
  b.act = {
    update: () => !lift.travel,
    draw: (ctx) => b.drawYou(ctx, b.me.x, b.me.y, b.me.angle)
  };
  b.events.sound.door();
}

function rideLift(dt, b, lift, plan, floor, room) {
  const t = lift.travel;
  t.t += dt;
  const share = clamp((t.t - 0.5) / (t.long - 0.7), 0, 1);
  t.shown = Math.round(t.from + (t.to - t.from) * share);
  b.shake = share > 0 && share < 1 ? 0.02 : 0;
  if (t.t < t.long) return;
  b.shake = 0;
  lift.travel = null;
  const there = plan.floors[t.to].rooms.find((r) => r.lift && Math.abs(r.cx - room.cx) < 0.1 && Math.abs(r.cy - room.cy) < 0.1);
  b.go(t.to, there.cx + b.me.x - room.cx, there.cy + b.me.y - room.cy);
  b.act = null;
  b.events.sound.ding();
}

// ---------- Balls ----------

/** A ball you kick by walking into it. look: { icon, size, goals: [{ x, y, w, h, team }], home, onGoal(building, goal) } */
export class Ball {
  constructor(x, y, look = {}) {
    Object.assign(this, { x, y, vx: 0, vy: 0, turn: 0, icon: '⚽', size: 0.85, reach: 1, goals: [], wait: 0, home: { x, y } }, look);
  }

  kick(vx, vy) {
    this.vx = vx;
    this.vy = vy;
  }

  update(dt, b) {
    const { me } = b;
    const r = this.size * 0.45;
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) Object.assign(this, this.home, { vx: 0, vy: 0 });
      return;
    }
    const d = Math.hypot(this.x - me.x, this.y - me.y);
    if (d < 0.55 + r && me.speed > 0.4 && !b.act) {
      const v = Math.max(3.5, me.speed * 2.1);
      this.kick(((this.x - me.x) / (d || 1)) * v, ((this.y - me.y) / (d || 1)) * v);
      if (b.time - (this.kicked || 0) > 0.3) b.events.kick();
      this.kicked = b.time;
      this.last = 'me';
    }
    const free = (x, y) => [[r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dy]) => !b.floor.solid(x + dx, y + dy) && (!this.field || inBox(this.field, x + dx, y + dy)));
    // In small steps, so that it never flies through a wall
    const steps = Math.max(1, Math.ceil((Math.hypot(this.vx, this.vy) * dt) / 0.2));
    for (let i = 0; i < steps; i++) {
      const x = this.x + (this.vx * dt) / steps;
      const y = this.y + (this.vy * dt) / steps;
      if (free(x, this.y)) this.x = x;
      else this.vx *= -0.75;
      if (free(this.x, y)) this.y = y;
      else this.vy *= -0.75;
    }
    if (!free(this.x, this.y) && !this.goals.length) Object.assign(this, this.home, { vx: 0, vy: 0 });
    const k = Math.exp(-(this.drag ?? 1.1) * dt);
    this.vx *= k;
    this.vy *= k;
    this.turn += (Math.hypot(this.vx, this.vy) * dt) / r;
    const goal = this.goals.find((g) => inBox(g, this.x, this.y));
    if (goal) {
      this.wait = 1.6;
      this.onGoal?.(b, goal);
    }
  }

  draw(ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0.1, 0.16, this.size * 0.45, this.size * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(this.turn);
    text(ctx, this.icon, 0, 0.04, this.size);
  }
}

const inBox = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/** A child in a football match (or water polo): runs to the ball when it is the nearest of its team, and shoots at the goal */
export class Player extends Walker {
  /** ball; target: the goal it shoots at; mates: its team, itself too; post: where it waits, { x, y } */
  live(dt, b) {
    const { ball, target } = this;
    if (ball.wait > 0) {
      if (ball.cheer === this.team) this.a += dt * 9;
      else this.step(this.post.x, this.post.y, 2, dt);
      return;
    }
    const far = (p) => Math.hypot(p.x - ball.x, p.y - ball.y);
    const chaser = this.mates.every((p) => p === this || far(p) >= far(this));
    const gx = target.x + target.w / 2;
    const gy = target.y + target.h / 2;
    if (!chaser) {
      this.step(this.post.x + (ball.x - this.post.x) * 0.35, this.post.y + (ball.y - this.post.y) * 0.35, 2.2, dt);
      return;
    }
    // Behind the ball, as seen from the goal, and then through it
    const a = Math.atan2(gy - ball.y, gx - ball.x);
    this.step(ball.x - Math.cos(a) * 0.5, ball.y - Math.sin(a) * 0.5, this.speed || 3.1, dt);
    if (far(this) < 0.8 && b.time - (this.shot || 0) > 0.7) {
      this.shot = b.time;
      const v = 5 + Math.random() * 3.5;
      const off = (Math.random() - 0.5) * 0.7;
      ball.kick(Math.cos(a + off) * v, Math.sin(a + off) * v);
      ball.last = this.team;
    }
  }
}

/** Two teams for a ball with two goals. spots: for each team where the players start; looks: their shirts */
export function match(ball, spots, looks, { size = CHILD, make = (who) => new Player(who) } = {}) {
  const all = [];
  spots.forEach((team, t) => {
    const mates = [];
    team.forEach(([x, y], i) => {
      const p = make({ x, y, size, post: { x, y }, ball, team: t, target: ball.goals[1 - t], mates, look: { shirt: looks[t], hair: ['#3b2414', '#e8b04a', '#1d1d1d', '#a3522a'][(i + t * 2) % 4], longHair: (i + t) % 2 === 0 } });
      mates.push(p);
      all.push(p);
    });
  });
  return all;
}

/** A goal, standing at one end; way: 'e' when you shoot to the right */
export const goal = (g, way = 'e') => ({
  x: g.x + g.w / 2, y: g.y + g.h / 2, reach: Math.max(g.w, g.h), layer: 'floor',
  boxes: way === 'e' || way === 'w' ? [[-g.w / 2, -g.h / 2 - 0.12, g.w, 0.14], [-g.w / 2, g.h / 2, g.w, 0.14], [way === 'e' ? g.w / 2 : -g.w / 2 - 0.12, -g.h / 2, 0.14, g.h]]
    : [[-g.w / 2 - 0.12, -g.h / 2, 0.14, g.h], [g.w / 2, -g.h / 2, 0.14, g.h], [-g.w / 2, way === 's' ? g.h / 2 : -g.h / 2 - 0.12, g.w, 0.14]],
  paint(ctx) {
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(-g.w / 2, -g.h / 2, g.w, g.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    for (let u = -g.w / 2; u <= g.w / 2; u += 0.3) ctx.moveTo(u, -g.h / 2), ctx.lineTo(u, g.h / 2);
    for (let v = -g.h / 2; v <= g.h / 2; v += 0.3) ctx.moveTo(-g.w / 2, v), ctx.lineTo(g.w / 2, v);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.05;
    for (const [x, y, w, h] of this.boxes) ctx.fillRect(x, y, w, h), ctx.strokeRect(x, y, w, h);
  }
});

// ---------- Jumping, sliding and sitting ----------

export const trampoline = (x, y, r = 1.1, color = '#3586e8') => ({
  x, y, reach: r + 0.4, press: 0,
  paint(ctx) {
    ctx.fillStyle = 'rgba(30,15,30,0.22)';
    ctx.beginPath();
    ctx.arc(0.12, 0.18, r + 0.12, 0, Math.PI * 2);
    ctx.fill();
    disc(ctx, 0, 0, r + 0.1, color, 0.08);
  },
  draw(ctx) {
    disc(ctx, 0, 0, r * 0.76 * (1 - this.press * 0.12), '#2d2a3a', 0.04);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.5 * (1 - this.press * 0.2), 0, Math.PI * 2);
    ctx.stroke();
  },
  update(dt, b) {
    this.press = Math.max(0, this.press - dt * 4);
    if (b.act || b.air || Math.hypot(b.me.x - x, b.me.y - y) > r * 0.85) return;
    b.jump(0.75, 1.5);
    b.events.sound.boing();
    this.press = 1;
  }
});

/** The point at share t (0 to 1) of a smooth line through all the points, and its direction */
export function along(points, t) {
  const n = points.length - 1;
  const i = Math.min(n - 1, Math.floor(t * n));
  const k = t * n - i;
  const p = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(n, i + 2)]];
  const at = (j) => 0.5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * k + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * k * k + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * k * k * k);
  return [at(0), at(1)];
}

export function curve(ctx, points, parts = points.length * 8) {
  ctx.beginPath();
  for (let i = 0; i <= parts; i++) ctx.lineTo(...along(points, i / parts));
}

/**
 * A slide through the points, in metres of the floor. look: { time (seconds, or a function that gives them), wide, color, inside, water: true for
 * running water, tube, start: metres around its top where you can step on it, done(building) }
 */
export function slide(points, look = {}) {
  const { time = 2.2, wide = 1.4, color = '#ff8a3d', inside = '#ffc27a', water, start = 0.9 } = look;
  const [x, y] = points[0];
  const line = points.map(([u, v]) => [u - x, v - y]);
  const reach = Math.max(...line.map(([u, v]) => Math.hypot(u, v))) + wide;
  return {
    x, y, reach,
    draw(ctx, b) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const [w, c, dy] of [[wide + 0.1, 'rgba(20,10,30,0.22)', 0.35], [wide, INK, 0], [wide - 0.18, color, 0], [wide - 0.7, inside, 0]]) {
        ctx.save();
        ctx.translate(dy * 0.6, dy);
        curve(ctx, line);
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.stroke();
        ctx.restore();
      }
      if (water) {
        curve(ctx, line);
        ctx.setLineDash([0.5, 0.9]);
        ctx.lineDashOffset = -b.time * 5;
        ctx.lineWidth = 0.28;
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (!b.act) text(ctx, '👇', 0, -1.1 - Math.abs(Math.sin(b.time * 3)) * 0.4, 0.95);
    },
    update(dt, b) {
      if (b.act || b.air || Math.hypot(b.me.x - x, b.me.y - y) > start) return;
      let t = 0;
      b.events.sound.fall();
      b.act = {
        update: (step) => {
          t = Math.min(1, t + step / (typeof time === 'function' ? time() : time));
          const [u, v] = along(points, t * t * (2 - t)); // faster and faster
          if (Math.hypot(u - b.me.x, v - b.me.y) > 0.001) b.me.angle = Math.atan2(v - b.me.y, u - b.me.x);
          Object.assign(b.me, { x: u, y: v, speed: 0 });
          if (t < 1) return false;
          look.done?.(b);
          return true;
        }
      };
    },
    // You, on top of it
    over(ctx, b) {
      if (!b.act || Math.hypot(b.me.x - x, b.me.y - y) > reach) return;
      ctx.translate(-x, -y);
      if (!b.act.draw) b.drawYou(ctx, b.me.x, b.me.y, b.me.angle);
    }
  };
}

/** A place to sit or lie down until you walk on. more: { label, icon, say, time, each(dt, building) } */
export const seat = (x, y, a = Math.PI / 2, more = {}) => ({
  x, y, reach: 1,
  spot: {
    r: 1.5, icon: more.icon || '🛋️', label: more.label || 'ZITTEN', dy: more.dy || 0,
    run(b) {
      let t = 0;
      Object.assign(b.me, { x, y, angle: a, speed: 0 });
      if (more.say) b.events.toast(more.say, 3);
      more.start?.(b);
      b.act = {
        // Not at once, with the finger still on the button
        update: (dt, _, ctrl) => {
          t += dt;
          more.each?.(dt, b, t);
          if (t < 0.5 || !(ctrl.targetAngle !== undefined && ctrl.throttle > 0.05)) return false;
          const [u, v] = more.out || [x, y + 1.3];
          if (!b.solid(u, v)) Object.assign(b.me, { x: u, y: v });
          more.end?.(b);
          return true;
        },
        draw: (ctx) => {
          b.drawYou(ctx, x, y, a);
          if (more.icon2) text(ctx, more.icon2, x + 0.5, y - 0.9 - ((t * 0.6) % 1) * 0.6, 0.7);
        }
      };
    }
  }
});

/** A chest with clothes: put on a hat, or take it off again */
export const dressUp = (x, y, hats = ['🎩', '👑', '🪖', '👒', '🎓', '🤿'], more = {}) => ({
  x, y, box: [1.8, 1], reach: 1.6,
  paint(ctx) {
    shade(ctx, 1.8, 1);
    block(ctx, -0.9, -0.5, 1.8, 1, '#8a4b2a', 0.5);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(-0.12, -0.05, 0.24, 0.3);
    ctx.fillRect(-0.9, -0.02, 1.8, 0.07);
    text(ctx, '👗', -0.45, -0.26, 0.6);
    text(ctx, '🧣', 0.1, -0.3, 0.55);
    text(ctx, '🎩', 0.55, -0.32, 0.6);
  },
  update(dt, b) {
    if (b.act || Math.hypot(b.me.x - x, b.me.y - y) > 2.1) return;
    b.offer([...hats, '❌'].map((hat) => ({
      icon: hat, label: hat === '❌' ? 'AF' : 'OP', on: b.outfit.hat === hat,
      run: () => {
        b.outfit.hat = hat === '❌' ? null : hat;
        b.events.sound.swish();
        b.burst(b.me.x, b.me.y, { n: 8, icon: '✨', speed: 2 });
      }
    })));
  },
  ...more
});

// ---------- Music and animals ----------

const SCALE = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84];
const KEYS = ['#ff6b6b', '#ff9f43', '#feca57', '#1dd1a1', '#48dbfb', '#54a0ff', '#a55eea'];

/** A piano on the floor: every key you step on sounds */
export const floorPiano = (x, y, keys = 10, wide = 1.1, long = 2.6) => ({
  x, y, reach: (keys * wide) / 2 + 1, lit: new Array(keys).fill(0), layer: 'floor',
  paint(ctx) {
    slab(ctx, (-keys * wide) / 2 - 0.2, -long / 2 - 0.2, keys * wide + 0.4, long + 0.4, 0.2, INK, 0);
  },
  update(dt, b) {
    this.lit = this.lit.map((v) => Math.max(0, v - dt * 2.4));
    const press = (px, py) => (Math.abs(py - y) < long / 2 ? Math.floor((px - x + (keys * wide) / 2) / wide) : -1);
    for (const p of [b.me, ...(this.players || [])]) {
      const key = b.act && p === b.me ? -1 : press(p.x, p.y);
      if (key === p.key) continue;
      p.key = key;
      if (key < 0 || key >= keys) continue;
      this.lit[key] = 1;
      if (p === b.me || Math.hypot(b.me.x - x, b.me.y - y) < 9) b.events.sound.note(SCALE[key], 0, 0.7, p === b.me ? 0.22 : 0.1);
      if (p === b.me) b.burst(p.x, p.y, { n: 2, icon: '🎵', speed: 2, size: 0.6 });
    }
  },
  draw(ctx) {
    for (let i = 0; i < keys; i++) {
      const u = (-keys * wide) / 2 + i * wide;
      slab(ctx, u + 0.04, -long / 2, wide - 0.08, long, 0.1, '#ffffff', 0);
      if (this.lit[i] > 0) {
        ctx.globalAlpha = this.lit[i];
        slab(ctx, u + 0.04, -long / 2, wide - 0.08, long, 0.1, KEYS[i % 7], 0);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = KEYS[i % 7];
      ctx.fillRect(u + 0.2, long / 2 - 0.4, wide - 0.4, 0.2);
      if (i % 7 !== 2 && i % 7 !== 6 && i < keys - 1) slab(ctx, u + wide * 0.72, -long / 2, wide * 0.56, long * 0.45, 0.06, INK, 0);
    }
  }
});

/** Fish that swim up and down */
export const aquarium = (x, y, w = 2.4, h = 1, fish = ['🐠', '🐟', '🐡', '🦀']) => ({
  x, y, box: [w, h], reach: w, fed: 0,
  paint(ctx) {
    shade(ctx, w, h);
    block(ctx, -w / 2, -h / 2, w, h, '#4a3a2e', 0.18);
  },
  update(dt) {
    this.fed = Math.max(0, this.fed - dt);
  },
  draw(ctx, b) {
    slab(ctx, -w / 2 + 0.1, -h / 2 + 0.08, w - 0.2, h - 0.36, 0.06, '#59c7ea', 0.04);
    text(ctx, '🌿', -w / 2 + 0.35, 0, 0.4);
    text(ctx, '🪸', w / 2 - 0.35, 0.02, 0.36);
    fish.forEach((f, i) => {
      const p = b.time * (0.25 + i * 0.07) * (this.fed ? 3 : 1) + i * 1.7;
      const u = Math.sin(p) * (w / 2 - 0.4);
      ctx.save();
      ctx.translate(u, -0.14 + Math.sin(p * 2.3 + i) * h * 0.16);
      if (Math.cos(p) > 0) ctx.scale(-1, 1);
      text(ctx, f, 0, 0, 0.36);
      ctx.restore();
    });
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 4; i++) {
      const t = (b.time * 0.6 + i * 0.27) % 1;
      ctx.beginPath();
      ctx.arc(w / 2 - 0.5 + Math.sin(t * 9 + i) * 0.05, h * 0.12 - t * h * 0.5, 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  spot: {
    r: 1.9, icon: '🐟', label: 'VOEREN',
    run(b, t) {
      t.fed = 4;
      b.events.sound.pop();
      b.burst(t.x, t.y - 0.2, { n: 10, color: '#d9822b', speed: 0.8, size: 0.16 });
    }
  }
});

/** A hamster in its wheel; it runs as fast as you like */
export const hamster = (x, y) => ({
  x, y, box: [1.7, 1.1], reach: 1.5, speed: 1, spin: 0,
  paint(ctx) {
    shade(ctx, 1.7, 1.1);
    slab(ctx, -0.85, -0.55, 1.7, 1.1, 0.1, '#f3dca8');
    ctx.fillStyle = 'rgba(150,100,40,0.4)';
    for (let i = 0; i < 24; i++) ctx.fillRect(-0.8 + ((i * 0.37) % 1.55), -0.48 + ((i * 0.23) % 0.95), 0.1, 0.03);
    slab(ctx, 0.35, 0.1, 0.36, 0.3, 0.1, '#e8443a', 0.04);
  },
  update(dt) {
    this.speed += (1 - this.speed) * dt * 0.4;
    this.spin += dt * this.speed * 4;
  },
  draw(ctx, b) {
    disc(ctx, -0.3, -0.05, 0.42, 'rgba(120,190,240,0.5)', 0.05);
    ctx.save();
    ctx.translate(-0.3, -0.05);
    ctx.rotate(this.spin);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) ctx.moveTo(-Math.cos(i * 0.785) * 0.4, -Math.sin(i * 0.785) * 0.4), ctx.lineTo(Math.cos(i * 0.785) * 0.4, Math.sin(i * 0.785) * 0.4);
    ctx.stroke();
    ctx.restore();
    text(ctx, '🐹', -0.3 + Math.sin(b.time * 20) * 0.02 * this.speed, 0.08, 0.42);
    ctx.strokeStyle = 'rgba(80,80,90,0.6)';
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    for (let u = -0.75; u < 0.85; u += 0.2) ctx.moveTo(u, -0.55), ctx.lineTo(u, 0.55);
    ctx.stroke();
  },
  spot: {
    r: 1.8, icon: '🥜', label: 'NOOTJE',
    run(b, t) {
      t.speed = 7;
      b.events.sound.chomp();
      b.burst(t.x, t.y, { n: 6, icon: '💨', speed: 2 });
    }
  }
});

/** Somebody else who looks just like you: in a mirror */
export function drawMirrored(ctx, b, wallY, room) {
  const { me } = b;
  const deep = me.y - wallY;
  if (deep < 0 || deep > 7 || b.room !== room) return;
  ctx.save();
  ctx.translate(me.x, wallY - Math.min(0.5, deep * 0.12) + FACE * 0.75);
  ctx.globalAlpha = clamp(1 - deep / 7, 0.15, 0.85);
  ctx.scale(1, -0.62);
  ctx.rotate(me.angle);
  ctx.scale(1.5, 1.5);
  drawWalker(ctx, { ...YOU, ...b.outfit }, me.speed > 0.2 ? me.stride : null);
  ctx.restore();
}

/** Points on a scoreboard; say(thing) gives the words */
export const scoreboard = (x, y, say, color = '#22202c') => ({
  x, y, reach: 3,
  draw(ctx) {
    plate(ctx, say(this), 0, 0, '#ffd23f', 0.6);
  },
  color
});

export { glow };
