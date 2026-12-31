/**
 * Things to play on: the school playground, the gym and the after-school club. They are things for Floor.add() (floor.js).
 */

import { drawWalker } from '../figures.js';
import { text, plate } from '../interior.js';
import { FACE } from './floor.js';
import { block } from './walls.js';
import { disc, slab, shade, INK } from './furniture.js';
import { Walker, Hopper, someone, CHILD, SHIRTS } from './folk.js';
import { slide } from './gadgets.js';

const flat = (x, y, reach, paint, more) => ({ x, y, reach, layer: 'floor', paint, ...more });
const line = (ctx, color, width, ...points) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  ctx.stroke();
};

// ---------- Lines on the floor ----------

/** kind: 'football', 'basket', 'volley' or 'plain'; w by h metres */
export const court = (x, y, w, h, { kind = 'plain', color = 'rgba(255,255,255,0.9)', fill = null, width = 0.1 } = {}) => flat(x, y, Math.hypot(w, h) / 2 + 0.2, (ctx) => {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(-w / 2, -h / 2, w, h);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  const ring = (u, v, r, from = 0, to = Math.PI * 2) => {
    ctx.beginPath();
    ctx.arc(u, v, r, from, to);
    ctx.stroke();
  };
  if (kind === 'plain') return;
  line(ctx, color, width, [0, -h / 2], [0, h / 2]);
  if (kind === 'volley') {
    for (const u of [-w / 6, w / 6]) line(ctx, color, width, [u, -h / 2], [u, h / 2]);
    return;
  }
  ring(0, 0, Math.min(w, h) * 0.14);
  const deep = w * 0.16;
  const half = h * (kind === 'basket' ? 0.16 : 0.27);
  for (const s of [-1, 1]) {
    ctx.strokeRect(s < 0 ? -w / 2 : w / 2 - deep, -half, deep, half * 2);
    if (kind === 'basket') ring(s * (w / 2 - deep), 0, half, s < 0 ? -Math.PI / 2 : Math.PI / 2, s < 0 ? Math.PI / 2 : Math.PI * 1.5);
  }
});

/** A row of squares to hop along; every square has its own note */
export const hopscotch = (x, y, color = '#ffffff') => {
  // From the bottom to the top: one square, or two next to each other
  const squares = [];
  let n = 1;
  [1, 1, 2, 1, 2, 1, 2].forEach((many, row) => {
    for (let i = 0; i < many; i++) squares.push({ u: many === 1 ? 0 : i ? 0.55 : -0.55, v: -row * 1.1, n: n++ });
  });
  return {
    x, y, reach: 9, layer: 'floor', on: -1, lit: 0, row: 0,
    paint(ctx) {
      for (const s of squares) {
        slab(ctx, s.u - 0.52, s.v - 0.52, 1.04, 1.04, 0.04, SHIRTS[(s.n * 2) % SHIRTS.length], 0);
        ctx.strokeStyle = color;
        ctx.lineWidth = 0.08;
        ctx.stroke();
        text(ctx, String(s.n), s.u, s.v + 0.03, 0.62, '#ffffff');
      }
      text(ctx, '⭐', 0, -8, 0.9);
    },
    update(dt, b) {
      this.lit = Math.max(0, this.lit - dt * 3);
      const at = b.act ? -1 : squares.findIndex((s) => Math.abs(b.me.x - x - s.u) < 0.52 && Math.abs(b.me.y - y - s.v) < 0.52);
      if (at === this.on) return;
      this.on = at;
      if (at < 0) return;
      this.lit = 1;
      b.events.sound.note(60 + [0, 2, 4, 5, 7, 9, 11, 12, 14, 16][at], 0, 0.4, 0.16);
      if (at === 0) this.row = 1;
      else if (at === this.row) this.row++;
      if (this.row === squares.length) {
        this.row = 0;
        b.events.sound.correct();
        b.burst(b.me.x, b.me.y, { n: 14, icon: '⭐', speed: 4 });
      }
    },
    draw(ctx) {
      if (this.lit <= 0 || this.on < 0) return;
      const s = squares[this.on];
      ctx.fillStyle = `rgba(255,255,255,${this.lit * 0.6})`;
      ctx.fillRect(s.u - 0.52, s.v - 0.52, 1.04, 1.04);
    }
  };
};

// ---------- The playground ----------

/** Swings: seats next to each other; on the last one there is room for you */
export const swings = (x, y, n = 3) => ({
  x, y, reach: n * 1.4 + 2, boxes: [[-n * 0.85 - 0.1, -0.1, 0.2, 0.2], [n * 0.85 - 0.1, -0.1, 0.2, 0.2]],
  kids: Array.from({ length: n - 1 }, (_, i) => someone(i * 31 + x)),
  paint(ctx) {
    ctx.fillStyle = 'rgba(120,80,40,0.35)';
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.ellipse(-n * 0.85 + (i + 0.5) * 1.7, 0.3, 0.5, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  seat: (i) => -n * 0.85 + (i + 0.5) * 1.7,
  swing: (b, i, high = 1.5) => Math.sin(b.time * 2.4 + i * 1.3) * high,
  sit(ctx, i, v) {
    const u = this.seat(i);
    line(ctx, '#5b5470', 0.05, [u - 0.25, 0], [u - 0.25, v]);
    line(ctx, '#5b5470', 0.05, [u + 0.25, 0], [u + 0.25, v]);
    slab(ctx, u - 0.36, v - 0.14, 0.72, 0.28, 0.06, '#e8443a', 0.05);
  },
  draw(ctx, b) {
    for (let i = 0; i < n; i++) {
      const v = i < n - 1 ? this.swing(b, i, 1.3) : b.act?.swing === this ? b.act.at : 0.15;
      this.sit(ctx, i, v);
      if (i === n - 1) continue;
      ctx.save();
      ctx.translate(this.seat(i), v);
      ctx.rotate(Math.PI / 2);
      ctx.scale(CHILD, CHILD);
      drawWalker(ctx, this.kids[i]);
      ctx.restore();
    }
  },
  over(ctx) {
    slab(ctx, -n * 0.85 - 0.2, -0.13, n * 1.7 + 0.4, 0.26, 0.1, '#c98f52', 0.06);
  },
  spot: {
    r: 1.7, dx: (n - 1) * 0.85, icon: '🎠', label: 'SCHOMMEL',
    run(b, t) {
      const u = x + t.seat(n - 1);
      let time = 0;
      let high = 0.6;
      let push = 0;
      b.act = {
        swing: t, at: 0,
        action: { icon: '💨', label: 'HARDER!', run: () => {
          push = Math.min(5, push + 1);
          b.events.sound.swish();
        } },
        update(dt, _, ctrl) {
          time += dt;
          high += ((1 + push * 0.45) - high) * dt;
          this.at = Math.sin(time * 2.4) * high;
          if (time < 0.8 || !(ctrl.throttle > 0.3)) return false;
          // Jump off: the higher, the further
          Object.assign(b.me, { x: u, y: y + 1.6 });
          b.jump(0.5 + high * 0.1, high * 0.6);
          b.events.sound.boing();
          return true;
        },
        draw: (ctx) => b.drawYou(ctx, u, y + b.act.at, Math.PI / 2)
      };
      b.events.toast('🎠 Hoger! Druk op HARDER.<small>Loop weg om eraf te springen.</small>', 3);
    }
  }
});

/** A wooden climbing frame with a tower, a bridge and a slide down; you can walk all over it */
export function climbingFrame(x, y) {
  const plank = (ctx, u, v, w, h) => {
    block(ctx, u, v, w, h, '#d8a05c', 0.16);
    ctx.fillStyle = 'rgba(90,50,20,0.4)';
    for (let k = v + 0.3; k < v + h - 0.2; k += 0.34) ctx.fillRect(u + 0.06, k, w - 0.12, 0.04);
  };
  const frame = flat(x, y, 6.5, (ctx) => {
    slab(ctx, -4.6, -2.4, 9.6, 6.6, 0.5, '#e6c88a', 0.06); // soft bark
    ctx.fillStyle = 'rgba(130,80,30,0.35)';
    for (let i = 0; i < 90; i++) ctx.fillRect(-4.4 + ((i * 1.37) % 9.2), -2.2 + ((i * 0.83) % 6.2), 0.16, 0.06);
    ctx.fillStyle = 'rgba(30,15,30,0.22)';
    ctx.fillRect(-3.8, -1.2, 7.4, 2.4);
    plank(ctx, -4, -1.6, 2.4, 2.4);
    plank(ctx, 1.3, -1.6, 2.4, 2.4);
    // A bridge of loose boards on ropes
    for (let u = -1.55; u < 1.25; u += 0.36) block(ctx, u, -1.1, 0.28, 1.3, '#b9763a', 0.08);
    line(ctx, '#e9e2d0', 0.09, [-1.6, -1.15], [1.3, -1.15]);
    line(ctx, '#e9e2d0', 0.09, [-1.6, 0.25], [1.3, 0.25]);
    // A net to climb up
    for (let i = 0; i < 6; i++) line(ctx, '#e8443a', 0.07, [-4 + i * 0.45, 0.85], [-4.2 + i * 0.5, 2.7]);
    for (let i = 0; i < 4; i++) line(ctx, '#e8443a', 0.07, [-4.05, 1.1 + i * 0.45], [-1.6, 1.1 + i * 0.45]);
    for (const [u, v] of [[-4, -1.6], [-1.6, -1.6], [1.3, -1.6], [3.7, -1.6]]) disc(ctx, u, v, 0.16, '#8a5a2e');
  });
  const roof = {
    x: x - 2.8, y: y - 0.5, reach: 2.4,
    over(ctx, b) {
      ctx.globalAlpha = Math.hypot(b.me.x - this.x, b.me.y - this.y) < 2.2 ? 0.25 : 0.95;
      ctx.beginPath();
      [[-1.5, -1.4], [1.5, -1.4], [1.5, 1.2], [-1.5, 1.2]].forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
      ctx.closePath();
      ctx.fillStyle = '#46b84f';
      ctx.fill();
      ctx.lineWidth = 0.08;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(-1.5, -0.1, 3, 1.3);
      line(ctx, INK, 0.06, [-1.5, -0.1], [1.5, -0.1]);
      ctx.globalAlpha = 1;
    }
  };
  return [frame, slide([[x + 2.6, y + 0.3], [x + 2.7, y + 1.8], [x + 3.3, y + 3.4], [x + 3.2, y + 5]], {
    time: 1.3, wide: 1.2, color: '#ffd23f', inside: '#fff0a8', start: 0.7, done: (b) => b.events.tally?.count('slides')
  }), roof];
}

export const sandpit = (x, y, w, h) => flat(x, y, Math.hypot(w, h) / 2 + 0.3, (ctx) => {
  block(ctx, -w / 2, -h / 2, w, h, '#a5713d', 0);
  slab(ctx, -w / 2 + 0.22, -h / 2 + 0.22, w - 0.44, h - 0.44, 0.1, '#f0d998', 0.04);
  ctx.fillStyle = 'rgba(170,120,50,0.35)';
  for (let i = 0; i < 70; i++) ctx.fillRect(-w / 2 + 0.3 + ((i * 1.93) % (w - 0.7)), -h / 2 + 0.3 + ((i * 1.21) % (h - 0.7)), 0.08, 0.06);
  for (const [icon, u, v, s] of [['🏰', -w * 0.22, -h * 0.12, 1.3], ['🪣', w * 0.18, h * 0.2, 0.6], ['🐚', w * 0.3, -h * 0.2, 0.45], ['⭐', -w * 0.3, h * 0.28, 0.4]]) text(ctx, icon, u, v, s);
});

/** Table tennis: two children play. Take over from one of them and hit the ball at the right moment */
export const tableTennis = (x, y) => ({
  x, y, box: [2.9, 1.7], reach: 3.4, phase: 0, last: 1, looks: [someone(x), someone(y + 5)],
  paint(ctx) {
    shade(ctx, 2.9, 1.7);
    block(ctx, -1.45, -0.85, 2.9, 1.7, '#2f8f5a', 0.18);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1.38, -0.06, 2.76, 0.04);
    ctx.lineWidth = 0.05;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeRect(-1.38, -0.78, 2.76, 1.4);
    slab(ctx, -0.05, -0.95, 0.1, 1.8, 0.02, '#f2f2f2', 0.04);
  },
  update(dt, b) {
    const mine = b.act?.table === this;
    this.phase += dt * (mine ? b.act.speed : 1.15);
    const side = Math.floor(this.phase) % 2 ? -1 : 1; // towards which side the ball flies
    if (side !== this.last) {
      this.last = side;
      if (mine && side === 1 && !b.act.hit) b.act.missed = true;
      else if (mine || Math.hypot(b.me.x - x, b.me.y - y) < 6) b.events.sound.stick(0);
      if (mine) b.act.hit = false;
      this.aim = Math.random() * 0.9 - 0.45;
    }
  },
  draw(ctx, b) {
    const mine = b.act?.table === this;
    [-1, 1].forEach((s, i) => {
      if (mine && s < 0) return;
      const v = Math.sin(b.time * 2 + i * 2) * 0.25;
      ctx.save();
      ctx.translate(s * 2.15, v);
      ctx.save();
      ctx.rotate(s < 0 ? 0 : Math.PI);
      ctx.scale(CHILD, CHILD);
      drawWalker(ctx, this.looks[i]);
      ctx.restore();
      text(ctx, '🏓', -s * 0.55, 0.3, 0.55);
      ctx.restore();
    });
    const t = this.phase % 1;
    const from = Math.floor(this.phase) % 2 ? 1 : -1;
    const u = from * 1.5 * (1 - t * 2);
    disc(ctx, u, (this.aim || 0) * t - Math.sin(t * Math.PI) * 0.7, 0.13, '#ff8a3d', 0.04);
    if (mine && from === 1) {
      // The ball comes to you: hit when the ring is small
      ctx.beginPath();
      ctx.arc(-1.75, 0, 0.35 + (1 - t) * 1.3, 0, Math.PI * 2);
      ctx.lineWidth = 0.12;
      ctx.strokeStyle = t > 0.62 ? '#5dff6a' : 'rgba(255,255,255,0.9)';
      ctx.stroke();
    }
  },
  over(ctx, b) {
    if (b.act?.table === this) plate(ctx, `${b.act.score} keer heen en weer`, 0, -2.2, '#ffffff', 0.6);
  },
  spot: {
    r: 2.6, dx: -1.6, ix: 0, icon: '🏓', label: 'MEEDOEN',
    run(b, t) {
      t.phase = 0;
      t.last = 1;
      const act = {
        table: t, score: 0, speed: 0.95, hit: false, time: 0,
        action: { icon: '🏓', label: 'SLA!', run: () => {
          const coming = Math.floor(t.phase) % 2 === 1;
          if (!coming || t.phase % 1 < 0.55) return;
          act.hit = true;
          act.score++;
          act.speed = Math.min(2.2, act.speed + 0.06);
          t.phase = Math.ceil(t.phase);
          b.burst(x - 1.7, y, { n: 4, color: '#ffffff', speed: 2, size: 0.25 });
        } },
        update(dt, _, ctrl) {
          act.time += dt;
          if (act.missed || (act.time > 1 && ctrl.throttle > 0.4)) {
            Object.assign(b.me, { x: x - 2.4, y, speed: 0 });
            b.events.tally?.best('pingpong', act.score);
            b.events.toast(act.missed ? `🏓 Mis! Je sloeg de bal ${act.score} keer terug.` : `🏓 ${act.score} keer teruggeslagen!`, 2.5);
            b.events.sound[act.score > 9 ? 'cheer' : 'bump']();
            return true;
          }
          return false;
        },
        draw(ctx) {
          b.drawYou(ctx, x - 2.15, y, 0);
          text(ctx, '🏓', x - 1.5, y + 0.3 - (act.hit ? 0.3 : 0), 0.6);
        }
      };
      b.act = act;
      b.events.toast('🏓 Druk op SLA! als de ring groen wordt.', 2.5);
    }
  }
});

/** Something to ride on through the building: a skelter, a space hopper, a cart. look: { icon, name, speed, stand, draw(ctx, b), hop: it bounces } */
export const rideable = (x, y, look) => ({
  x, y, reach: 1.2, a: look.a || 0,
  draw(ctx, b) {
    if (b.ride?.thing !== this) look.draw(ctx, b);
  },
  update(dt, b) {
    if (b.ride?.thing !== this) return;
    this.beat = (this.beat || 0) + dt * (b.me.speed > 0.5 ? 1 : 0);
    if (look.hop && this.beat > 0.55 && !b.air) {
      this.beat = 0;
      b.jump(0.4, 0.7);
      if (b.time - (this.sound || 0) > 0.5) b.events.sound.boing();
      this.sound = b.time;
    }
  },
  spot: {
    r: 1.6, icon: look.icon, label: look.label || 'OPSTAPPEN', when: (b) => !b.ride && !b.wet,
    run(b, t) {
      b.ride = {
        thing: t, icon: look.icon, speed: look.speed || 1.35, stand: true, draw: (ctx) => look.draw(ctx, b),
        off(c) {
          Object.assign(t, { x: c.me.x - Math.cos(c.me.angle) * 0.2, y: c.me.y - Math.sin(c.me.angle) * 0.2, a: c.me.angle });
          c.ride = null;
        }
      };
      b.events.sound[look.hop ? 'boing' : 'snap']();
      b.events.toast(`${look.icon} ${look.say || 'Hup, rijden maar!'}`, 2);
    }
  }
});

export const skelter = (x, y, color = '#e8443a') => rideable(x, y, {
  icon: '🏎️', speed: 1.6, say: 'Een skelter! Trappen maar!',
  draw(ctx, b) {
    ctx.fillStyle = 'rgba(30,15,30,0.2)';
    ctx.fillRect(-0.95, -0.6, 2.1, 1.4);
    ctx.fillStyle = INK;
    for (const [u, v] of [[-0.7, -0.66], [-0.7, 0.44], [0.62, -0.62], [0.62, 0.42]]) ctx.fillRect(u - 0.25, v, 0.5, 0.22);
    slab(ctx, -0.95, -0.34, 1.9, 0.68, 0.2, color, 0.07);
    slab(ctx, -0.8, -0.3, 0.3, 0.6, 0.1, '#ffd23f', 0.05);
    slab(ctx, 0.55, -0.42, 0.36, 0.84, 0.12, '#ffd23f', 0.05);
    disc(ctx, 0.36, 0, 0.2, INK, 0);
    disc(ctx, 0.36, 0, 0.12, color, 0);
    if (b.ride && b.me.speed > 4) text(ctx, '💨', -1.5, 0, 0.6);
  }
});

export const spaceHopper = (x, y, color = '#ff8a3d') => rideable(x, y, {
  icon: '🟠', speed: 1.3, hop: true, say: 'Een skippybal! Boing, boing!', label: 'SPRING!',
  draw(ctx) {
    ctx.fillStyle = 'rgba(30,15,30,0.22)';
    ctx.beginPath();
    ctx.arc(0.1, 0.14, 0.72, 0, Math.PI * 2);
    ctx.fill();
    disc(ctx, 0, 0, 0.7, color, 0.07);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(-0.24, -0.28, 0.2, 0.13, -0.6, 0, Math.PI * 2);
    ctx.fill();
    for (const s of [-1, 1]) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.08;
      ctx.beginPath();
      ctx.arc(0.5, s * 0.22, 0.13, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
});

// ---------- The gym ----------

const SAFE = 0.28; // metres around a mat that count as well
const inZone = (z, x, y) => (z.round ? Math.hypot(x - z.x, y - z.y) < z.round + SAFE : Math.abs(x - z.x) < z.w / 2 + SAFE && Math.abs(y - z.y) < z.h / 2 + SAFE);

/** The equipment: every kind paints itself around (0, 0), z.w by z.h metres */
const GEAR = {
  mat(ctx, z) {
    ctx.fillStyle = 'rgba(30,15,30,0.22)';
    ctx.fillRect(-z.w / 2 + 0.1, -z.h / 2 + 0.14, z.w, z.h);
    block(ctx, -z.w / 2, -z.h / 2, z.w, z.h, z.color || '#3586e8', 0.16);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 0.05;
    ctx.strokeRect(-z.w / 2 + 0.18, -z.h / 2 + 0.16, z.w - 0.36, z.h - 0.5);
  },
  /** A vaulting box: wooden, with a leather top */
  box(ctx, z) {
    ctx.fillStyle = 'rgba(30,15,30,0.25)';
    ctx.fillRect(-z.w / 2 + 0.12, -z.h / 2 + 0.2, z.w, z.h);
    block(ctx, -z.w / 2, -z.h / 2, z.w, z.h, '#e9d9b8', 0.42, '#c98f52');
    ctx.fillStyle = 'rgba(80,40,10,0.5)';
    ctx.fillRect(-z.w / 2 + 0.05, z.h / 2 - 0.24, z.w - 0.1, 0.05);
  },
  /** A long bench, upside down to balance on */
  bench(ctx, z) {
    ctx.fillStyle = 'rgba(30,15,30,0.22)';
    ctx.fillRect(-z.w / 2 + 0.08, -z.h / 2 + 0.14, z.w, z.h);
    block(ctx, -z.w / 2, -z.h / 2, z.w, z.h, '#d8a05c', z.w > z.h ? 0.14 : 0.08);
    ctx.fillStyle = 'rgba(255,240,200,0.55)';
    if (z.w > z.h) ctx.fillRect(-z.w / 2 + 0.1, -0.12, z.w - 0.2, 0.1);
    else ctx.fillRect(-0.05, -z.h / 2 + 0.1, 0.1, z.h - 0.24);
  },
  hoop(ctx, z) {
    ctx.beginPath();
    ctx.arc(0, 0, z.round, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
    ctx.lineWidth = 0.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 0.12;
    ctx.strokeStyle = z.color || '#46b84f';
    ctx.stroke();
  },
  trampoline(ctx, z) {
    ctx.fillStyle = 'rgba(30,15,30,0.25)';
    ctx.fillRect(-z.w / 2 + 0.1, -z.h / 2 + 0.16, z.w, z.h);
    block(ctx, -z.w / 2, -z.h / 2, z.w, z.h, '#ffd23f', 0.14);
    slab(ctx, -z.w / 2 + 0.24, -z.h / 2 + 0.2, z.w - 0.48, z.h - 0.54, 0.12, '#2d2a3a', 0.04);
    text(ctx, '⬆️', 0, -0.05, 0.5);
  }
};

/**
 * "De vloer is lava": get all the bananas without touching the floor. zones: { kind (GEAR), x, y, w and h or round, color, banana },
 * in metres from the corner of the room; the first one is where you start. When you step off the edge you jump by yourself.
 */
export function lavaGame(room, zones, { seconds = 45, dragons = 5 } = {}) {
  const all = zones.map((z) => ({ ...z, x: room.x + z.x, y: room.y + z.y }));
  const things = all.map((z) => flat(z.x, z.y, z.round ? z.round + 0.3 : Math.hypot(z.w, z.h) / 2 + 0.3, (ctx) => GEAR[z.kind](ctx, z)));
  const bananas = all.filter((z) => z.banana);
  const game = {
    x: all[0].x, y: all[0].y, reach: Math.hypot(room.w, room.h), on: null,
    /** Bouncing works without the game too */
    bounce(b) {
      if (b.air || b.act) return;
      const z = all.find((o) => o.kind === 'trampoline' && inZone(o, b.me.x, b.me.y));
      if (!z) return;
      b.jump(0.72, 1.4);
      b.events.sound.boing();
    },
    update(dt, b) {
      if (b.room === room) this.bounce(b);
      const g = this.on;
      if (!g) return;
      if (b.room !== room) {
        this.on = null;
        b.events.toast('🌋 Je liep weg uit de gymzaal. Het spel is afgelopen.', 2.5);
        return;
      }
      g.t += dt;
      const { me } = b;
      const safe = all.find((z) => inZone(z, me.x, me.y));
      if (safe) {
        g.last = safe;
        const z = bananas.find((o) => !g.got.has(o) && inZone(o, me.x, me.y) && Math.hypot(o.x - me.x, o.y - me.y) < 1.1);
        if (z) {
          g.got.add(z);
          b.events.sound.chomp();
          b.burst(z.x, z.y, { n: 6, icon: '🍌', speed: 3 });
          if (g.got.size === bananas.length) this.win(b);
        }
      } else if (!b.air) {
        if (g.jumped) this.burn(b);
        else if (me.speed > 1.5) {
          b.jump(0.42, 0.7);
          b.events.sound.swish();
          g.jumped = true;
        } else this.burn(b);
      }
      if (safe) g.jumped = false;
      if (g.t > seconds && this.on) {
        this.on = null;
        b.events.sound.sad();
        b.events.toast(`⏱️ De tijd is om! Je had ${g.got.size} van de ${bananas.length} bananen.<small>Probeer het nog eens bij de startmat.</small>`, 3.5);
      }
    },
    burn(b) {
      const { last } = this.on;
      b.events.sound.bump();
      b.burst(b.me.x, b.me.y, { n: 14, icon: '🔥', speed: 3.5 });
      Object.assign(b.me, { x: last.x, y: last.y, speed: 0 });
      this.on.t += 2;
      this.on.jumped = false;
      b.events.toast('🔥 Au, heet! De vloer is lava.<small>+2 seconden</small>', 1.4);
    },
    win(b) {
      const { t } = this.on;
      this.on = null;
      const n = t < seconds * 0.55 ? dragons : t < seconds * 0.8 ? dragons - 1 : dragons - 2;
      b.events.earn(n);
      b.events.tally?.time('apenkooi', t);
      b.events.tally?.count('apenkooi');
      b.events.sound.fanfare();
      b.cheer('🐒', 5);
      b.burst(b.me.x, b.me.y, { n: 30, icon: '🎉', speed: 6 });
      b.events.toast(`🏆 Alle bananen in ${t.toFixed(1).replace('.', ',')} seconden!<small>+${n} draken 🐉</small>`, 4);
    },
    draw(ctx, b) {
      const g = this.on;
      if (!g) return;
      // Lava all over the floor, with the equipment on top of it again
      ctx.translate(-this.x, -this.y);
      ctx.save();
      ctx.beginPath();
      ctx.rect(room.x + 0.15, room.y + FACE + 0.15, room.w - 0.3, room.h - FACE - 0.3);
      for (const z of all) {
        if (z.round) {
          ctx.moveTo(z.x + z.round, z.y);
          ctx.arc(z.x, z.y, z.round, 0, Math.PI * 2, true);
        } else {
          ctx.moveTo(z.x - z.w / 2, z.y - z.h / 2);
          ctx.lineTo(z.x - z.w / 2, z.y + z.h / 2);
          ctx.lineTo(z.x + z.w / 2, z.y + z.h / 2);
          ctx.lineTo(z.x + z.w / 2, z.y - z.h / 2);
          ctx.closePath();
        }
      }
      ctx.clip('evenodd');
      ctx.fillStyle = 'rgba(226,58,16,0.88)';
      ctx.fillRect(room.x, room.y, room.w, room.h);
      const v = b.view;
      for (let i = Math.floor((Math.max(v.x, room.x) - 2) / 2.2); i * 2.2 < Math.min(v.x + v.w, room.right) + 2; i++) {
        for (let j = Math.floor((Math.max(v.y, room.y) - 2) / 1.8); j * 1.8 < Math.min(v.y + v.h, room.bottom) + 2; j++) {
          const p = b.time * 1.2 + i * 1.9 + j * 2.7;
          ctx.fillStyle = (i + j) % 2 ? 'rgba(255,170,40,0.75)' : 'rgba(255,220,90,0.6)';
          ctx.beginPath();
          ctx.ellipse(i * 2.2 + Math.sin(p) * 0.4, j * 1.8 + Math.cos(p * 0.8) * 0.3, 0.75 + Math.sin(p * 1.3) * 0.25, 0.32, 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      for (const z of bananas) {
        if (g.got.has(z)) continue;
        disc(ctx, z.x, z.y, 0.6 + Math.sin(b.time * 5) * 0.06, 'rgba(255,240,120,0.6)', 0);
        text(ctx, '🍌', z.x, z.y - 0.1 - Math.abs(Math.sin(b.time * 3 + z.x)) * 0.15, 1);
      }
    },
    over(ctx, b) {
      if (!this.on || !b.view) return;
      const { view: v } = b;
      plate(ctx, `🍌 ${this.on.got.size} / ${bananas.length}    ⏱️ ${Math.max(0, Math.ceil(seconds - this.on.t))}`, v.x + v.w / 2 - this.x, v.y + 2.9 - this.y, '#ffd23f', 0.8);
    },
    spot: {
      r: 2, icon: '🌋', label: 'START', when: (b, t) => !t.on,
      run(b, t) {
        t.on = { t: 0, got: new Set(), last: all[0] };
        Object.assign(b.me, { x: all[0].x, y: all[0].y, speed: 0 });
        b.ride?.off(b);
        b.events.sound.rumble();
        b.events.sound.whistle();
        b.events.toast(`🌋 De vloer is lava!<small>Pak alle ${bananas.length} bananen. Spring van mat naar mat: dat gaat vanzelf als je over de rand loopt.</small>`, 4);
      }
    }
  };
  // Three children who do it all day long
  const monkeys = [0, 1, 2].map((k) => {
    const start = Math.floor((k * all.length) / 3);
    const places = all.map((_, i) => all[(start + i) % all.length]).filter((z) => !z.lonely).map((z) => [z.x + 0.35, z.y + 0.25]);
    return new Hopper({ x: places[0][0], y: places[0][1], size: CHILD, places, look: someone(k * 17 + 3), icon: k ? null : '🐒' });
  });
  return { things: [...things, game], monkeys, game };
}

/** Ropes to swing on: from one side to the other, over whatever is on the floor */
export const ropeSwing = (x0, x1, y) => {
  const x = (x0 + x1) / 2;
  const long = x1 - x0;
  return {
    x, y, reach: long / 2 + 1.2, side: -1,
    paint(ctx) {
      for (const u of [-long / 2 - 0.2, long / 2 + 0.2]) disc(ctx, u, 0, 0.5, 'rgba(255,255,255,0.35)', 0.04);
    },
    over(ctx, b) {
      const mine = b.act?.rope === this;
      const u = mine ? b.act.u : this.side * (long / 2 - 0.2) + Math.sin(b.time * 1.3) * 0.12;
      line(ctx, 'rgba(30,15,30,0.25)', 0.14, [0.3, 0.5], [u + 0.3, 0.6]);
      line(ctx, '#e9d5a8', 0.16, [0, -1.6], [u, 0]);
      line(ctx, 'rgba(110,70,30,0.6)', 0.04, [0, -1.6], [u, 0]);
      disc(ctx, u, 0, 0.2, '#c98f52', 0.05);
    },
    spot: {
      r: 1.5, icon: '🪢', label: 'SLINGER',
      get dx() {
        return this.of.side * (long / 2);
      },
      run(b, t) {
        const from = t.side;
        let time = 0;
        b.events.sound.swish();
        const act = {
          rope: t, u: from * (long / 2),
          update(dt) {
            time += dt;
            const k = Math.min(1, time / 1.15);
            act.u = (from * long * Math.cos(k * Math.PI)) / 2;
            Object.assign(b.me, { x: x + act.u, y, speed: 0, angle: from < 0 ? 0 : Math.PI });
            if (k < 1) return false;
            t.side = -from;
            b.me.x += -from * 0.3;
            return true;
          }
        };
        b.act = act;
      }
    }
  };
};

/** The spot of a rope moves along with it, so it needs to know its rope */
export function rope(x0, x1, y) {
  const t = ropeSwing(x0, x1, y);
  t.spot.of = t;
  return t;
}

/** Bars along the wall to climb on */
export const wallBars = (w) => (ctx) => {
  slab(ctx, -w / 2, 0.02, w, FACE - 0.12, 0.03, 'rgba(240,215,170,0.5)', 0.04);
  ctx.fillStyle = '#b9763a';
  for (let v = 0.1; v < FACE - 0.16; v += 0.13) ctx.fillRect(-w / 2, v, w, 0.055);
  ctx.fillStyle = '#8a5a2e';
  for (let u = -w / 2; u <= w / 2 + 0.01; u += w / Math.max(1, Math.round(w / 0.9))) ctx.fillRect(u - 0.04, 0.02, 0.08, FACE - 0.12);
};

/** A basket on the wall in the west or east; walk under it with speed to throw */
export const basket = (x, y, way) => ({
  x, y, reach: 2.2, ball: null,
  paint(ctx) {
    ctx.scale(way, 1);
    slab(ctx, -0.1, -0.85, 0.16, 1.7, 0.03, '#ffffff', 0.06);
    ctx.lineWidth = 0.1;
    ctx.strokeStyle = '#e8541c';
    ctx.beginPath();
    ctx.arc(0.55, 0, 0.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
  },
  update(dt, b) {
    const k = this.ball;
    if (!k) return;
    k.t += dt / 0.8;
    if (k.t < 1 || k.done) {
      if (k.t > 1.5) this.ball = null;
      return;
    }
    k.done = true;
    if (k.hit) {
      b.events.sound.correct();
      b.events.tally?.count('baskets');
      b.burst(x + way * 0.55, y, { n: 10, icon: '⭐', speed: 3 });
    } else b.events.sound.bump();
  },
  draw(ctx) {
    const k = this.ball;
    if (!k) return;
    const t = Math.min(1, k.t);
    const u = k.x - x + (way * 0.55 + (k.hit ? 0 : k.off) - (k.x - x)) * t;
    const v = k.y - y + (0 - (k.y - y)) * t;
    const up = Math.sin(t * Math.PI);
    ctx.globalAlpha = k.t > 1 ? 1 - (k.t - 1) * 2 : 1;
    text(ctx, '🏀', u, v - up * 1.6, 0.7 + up * 0.35);
    ctx.globalAlpha = 1;
  },
  spot: {
    r: 5, dx: way * 3.4, ix: way * 1.6, icon: '🏀', label: 'GOOI!', when: (b, t) => !t.ball && b.room?.kind === 'gym',
    run(b, t) {
      const d = Math.hypot(b.me.x - x, b.me.y - y);
      t.ball = { x: b.me.x, y: b.me.y, t: 0, hit: Math.random() < 1.15 - d / 9, off: (Math.random() < 0.5 ? -1 : 1) * 0.7 };
      b.me.angle = Math.atan2(y - b.me.y, x - b.me.x);
      b.events.sound.swish();
    }
  }
});

// ---------- The after-school club ----------

/** Blocks: pile them up, but not too high */
export const blockTower = (x, y) => ({
  x, y, r: 0.55, reach: 2.2, high: 3, fall: 0,
  update(dt, b) {
    if (this.fall > 0 && (this.fall -= dt) <= 0) this.high = 0;
    if (!this.fall && this.high > 2 && b.me.speed > 4.4 && Math.hypot(b.me.x - x, b.me.y - y) < 1.05) this.topple(b);
  },
  topple(b) {
    this.fall = 0.05;
    b.events.sound.bump();
    for (let i = 0; i < this.high; i++) b.burst(x, y - i * 0.35, { n: 2, color: SHIRTS[(i * 4) % SHIRTS.length], speed: 5, size: 1.1, life: 1.2 });
  },
  draw(ctx, b) {
    ctx.fillStyle = 'rgba(30,15,30,0.2)';
    ctx.fillRect(-0.5, -0.4, 1.2, 1.1);
    for (let i = 0; i < this.high; i++) {
      const sway = Math.sin(b.time * 2 + i * 0.4) * i * i * 0.0035;
      block(ctx, -0.45 + sway + ((i * 7) % 3) * 0.04, -0.3 - i * 0.34, 0.9, 0.72, SHIRTS[(i * 4) % SHIRTS.length], 0.34);
    }
    if (!this.high) disc(ctx, 0, 0.1, 0.5, 'rgba(255,255,255,0.3)', 0.03);
  },
  over(ctx) {
    if (this.high > 5) plate(ctx, `${this.high} hoog!`, 0, -this.high * 0.34 - 0.9, '#ffffff', 0.5);
  },
  spot: {
    r: 1.9, dy: 0.5, iy: 1.2, icon: '🧱', label: 'STAPEL',
    run(b, t) {
      if (t.fall > 0) return;
      t.high++;
      b.events.sound.stick(0);
      b.events.tally?.best('blocks', t.high);
      if (t.high > 6 && Math.random() < (t.high - 6) * 0.09) {
        b.events.toast(`😱 Boem! De toren was ${t.high} hoog.`, 2);
        t.topple(b);
      }
    }
  }
});

/** A wooden train that goes round */
export const trainSet = (x, y, w = 4.4, h = 2.8) => {
  const at = (t) => {
    // Along an oval: two straight pieces and two half circles
    const r = h / 2;
    const long = w - h;
    const all = 2 * long + 2 * Math.PI * r;
    let d = (((t % 1) + 1) % 1) * all;
    if (d < long) return [-long / 2 + d, -r, 0];
    d -= long;
    if (d < Math.PI * r) return [long / 2 + Math.sin(d / r) * r, -Math.cos(d / r) * r, d / r];
    d -= Math.PI * r;
    if (d < long) return [long / 2 - d, r, Math.PI];
    d -= long;
    return [-long / 2 - Math.sin(d / r) * r, Math.cos(d / r) * r, Math.PI + d / r];
  };
  return {
    x, y, reach: w / 2 + 1, layer: 'floor', t: 0, speed: 0.12,
    paint(ctx) {
      for (const [wide, color, dash] of [[0.52, '#a5713d', [0.12, 0.16]], [0.34, '#e9d5a8', []], [0.22, '#a5713d', []]]) {
        ctx.lineWidth = wide;
        ctx.strokeStyle = color;
        ctx.setLineDash(dash);
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) ctx.lineTo(at(i / 60)[0], at(i / 60)[1]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      text(ctx, '🌳', -0.8, 0.1, 0.8);
      text(ctx, '🏠', 0.4, -0.1, 0.7);
      text(ctx, '🐄', 0.95, 0.35, 0.4);
    },
    update(dt) {
      this.speed += (0.12 - this.speed) * dt * 0.5;
      this.t += dt * this.speed;
    },
    draw(ctx) {
      for (let i = 3; i >= 0; i--) {
        const [u, v, a] = at(this.t - i * 0.062);
        ctx.save();
        ctx.translate(u, v);
        ctx.rotate(a);
        slab(ctx, -0.27, -0.19, 0.54, 0.38, 0.08, ['#e8443a', '#ffd23f', '#3586e8', '#46b84f'][i], 0.05);
        if (!i) disc(ctx, 0.12, 0, 0.1, INK, 0);
        ctx.restore();
      }
    },
    spot: {
      r: 2.9, icon: '🚂', label: 'TJOEK!',
      run(b, t) {
        t.speed = Math.min(0.9, t.speed + 0.3);
        b.events.sound.shipHorn();
        const [u, v] = at(t.t);
        b.burst(x + u, y + v, { n: 6, icon: '💨', speed: 1.4 });
      }
    }
  };
};

/** A painting you make yourself, one dab at a time; it stays as long as you play */
export const easel = (x, y, seed = 1) => ({
  x, y, r: 0.4, reach: 1.7, dabs: [],
  paint(ctx) {
    line(ctx, '#8a5a2e', 0.12, [-0.55, 0.6], [0, -1]);
    line(ctx, '#8a5a2e', 0.12, [0.55, 0.6], [0, -1]);
    slab(ctx, -0.72, -0.86, 1.44, 1.14, 0.04, '#fffdf6', 0.06);
    slab(ctx, -0.78, 0.28, 1.56, 0.12, 0.03, '#a5713d', 0.04);
  },
  draw(ctx) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-0.69, -0.83, 1.38, 1.08);
    ctx.clip();
    if (!this.dabs.length) text(ctx, ['🌈', '🐙', '🌻', '🚂', '🐴'][seed % 5], 0, -0.28, 0.75);
    for (const d of this.dabs) disc(ctx, d.u, d.v, d.r, d.c, 0);
    ctx.restore();
  },
  spot: {
    r: 1.7, dy: 0.7, iy: 0.2, icon: '🖌️', label: 'VERVEN',
    run(b, t) {
      const c = SHIRTS[Math.floor(Math.random() * SHIRTS.length)];
      for (let i = 0; i < 5; i++) {
        const [u, v] = [Math.random() * 1.2 - 0.6, Math.random() * 0.95 - 0.76];
        t.dabs.push({ u, v, r: 0.09 + Math.random() * 0.15, c });
      }
      if (t.dabs.length > 160) t.dabs.splice(0, 60);
      b.events.sound.pop();
      b.burst(x, y - 0.3, { n: 7, color: c, speed: 2.2, size: 0.4 });
    }
  }
});

/** Table football: shoot when the ball is near your goalkeeper's line */
export const tableFootball = (x, y) => ({
  x, y, box: [2.7, 1.6], reach: 2.6, ball: { u: 0, v: 0, du: 1.4, dv: 0.9 }, score: [0, 0], wait: 0, spin: 0,
  paint(ctx) {
    shade(ctx, 2.7, 1.6);
    block(ctx, -1.35, -0.8, 2.7, 1.6, '#6b3f26', 0.2);
    ctx.fillStyle = '#3f9a55';
    ctx.fillRect(-1.2, -0.66, 2.4, 1.14);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.03;
    ctx.strokeRect(-1.2, -0.66, 2.4, 1.14);
    line(ctx, '#ffffff', 0.03, [0, -0.66], [0, 0.48]);
  },
  update(dt, b) {
    const k = this.ball;
    this.spin = Math.max(0, this.spin - dt);
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    k.u += k.du * dt;
    k.v += k.dv * dt;
    if (Math.abs(k.v) > 0.5) k.dv = -Math.sign(k.v) * Math.abs(k.dv);
    if (Math.random() < dt * 1.4) k.du *= -1; // one of the little men hit it
    if (Math.abs(k.u) < 1.15) return;
    const goal = Math.abs(k.v) < 0.24;
    if (!goal) {
      k.du = -Math.sign(k.u) * (1.2 + Math.random());
      k.u = Math.sign(k.u) * 1.14;
      return;
    }
    this.score[k.u > 0 ? 0 : 1]++;
    this.wait = 1;
    if (Math.hypot(b.me.x - x, b.me.y - y) < 5) {
      b.events.sound[k.u > 0 && this.mine ? 'cheer' : 'pop']();
      b.burst(x + k.u, y, { n: 8, icon: k.u > 0 ? '🎉' : '💨', speed: 2 });
    }
    Object.assign(k, { u: 0, v: 0, du: Math.random() < 0.5 ? 1.2 : -1.2, dv: Math.random() - 0.5 });
  },
  draw(ctx, b) {
    [-0.95, -0.55, -0.15, 0.25, 0.65, 1.05].forEach((u, i) => {
      const slip = Math.sin(b.time * 2 + i * 2) * 0.12;
      line(ctx, '#d0d4dc', 0.05, [u, -0.95], [u, 0.75]);
      for (const v of [-0.38, -0.08, 0.22]) {
        ctx.save();
        ctx.translate(u, v + slip);
        ctx.rotate(this.spin > 0 && i % 2 === 0 ? b.time * 25 : 0);
        slab(ctx, -0.09, -0.07, 0.18, 0.14, 0.04, i % 2 ? '#3586e8' : '#e8443a', 0.025);
        ctx.restore();
      }
    });
    disc(ctx, this.ball.u, this.ball.v - 0.08, 0.075, '#ffffff', 0.025);
  },
  over(ctx) {
    plate(ctx, `🔴 ${this.score[0]} - ${this.score[1]} 🔵`, 0, -1.55, '#ffffff', 0.45);
  },
  spot: {
    r: 2.1, iy: -1.1, icon: '⚽', label: 'SCHIET!',
    run(b, t) {
      const k = t.ball;
      t.spin = 0.35;
      t.mine = true;
      b.events.sound.stick(0);
      // Shoot straight ahead: a goal when the ball rolls in front of it
      Object.assign(k, { du: 3.4, dv: (Math.random() - 0.5) * 1.5 - k.v });
    }
  }
});

/** A walkie: somebody plays tag around a tree */
export class Tagger extends Walker {
  live(dt, b) {
    const a = b.time * (this.speed || 0.9) + this.phase;
    const far = this.far || 2;
    this.step(this.round[0] + Math.cos(a) * far, this.round[1] + Math.sin(a * 1.0) * far * 0.8, 6, dt);
  }
}
