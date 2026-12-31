/**
 * What there is to do in the Groenhovenbad (poolPlan.js) and nowhere else: swimmers in their lanes, water polo, the diving board
 * with a jury, diving for rings, rapids, a whirlpool, a bucket that tips over, a floor that goes up and down, and the machines in
 * the cellar.
 */

import { text, plate } from '../interior.js';
import { drawSwimmer, YOU } from '../figures.js';
import { block } from './walls.js';
import { disc, slab, shade, glow, INK } from './furniture.js';
import { Walker, someone } from './folk.js';

const CAPS = ['#e8443a', '#ffd23f', '#46b84f', '#ff6fae', '#b05ce8', '#ffffff'];
const SKIN = ['#f3c9a5', '#d9a071', '#8d5a3b', '#f7d7bd'];
const flat = (x, y, reach, paint, more) => ({ x, y, reach, layer: 'floor', paint, ...more });

/** The edge of a pool, with its name. look: { color, lanes: how many lanes, down: they run from top to bottom, name, icon } */
export const rim = (r, { color = '#ffffff', lanes = 0, down = false, name = r.name, plateColor = '#ffffff', at = 0.5 } = {}) => flat(r.cx, r.cy, Math.hypot(r.w, r.h) / 2 + 2, (ctx) => {
  const [w, h] = [r.w, r.h];
  ctx.lineJoin = 'round';
  for (const [wide, c] of [[1.05, INK], [0.85, color]]) {
    ctx.lineWidth = wide;
    ctx.strokeStyle = c;
    ctx.strokeRect(-w / 2 - 0.35, -h / 2 - 0.35, w + 0.7, h + 0.7);
  }
  // The side of the pool that you see under the water
  ctx.fillStyle = 'rgba(20,70,130,0.28)';
  ctx.fillRect(-w / 2, -h / 2, w, 0.7);
  ctx.lineWidth = 0.1;
  ctx.strokeStyle = INK;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  const across = down ? w : h;
  const long = down ? h : w;
  for (let i = 0; i < lanes; i++) {
    const c = -across / 2 + ((i + 0.5) * across) / lanes;
    ctx.fillStyle = 'rgba(20,50,110,0.35)';
    if (down) ctx.fillRect(c - 0.12, -long / 2 + 1, 0.24, long - 2);
    else ctx.fillRect(-long / 2 + 1, c - 0.12, long - 2, 0.24);
    if (!i) continue;
    const e = -across / 2 + (i * across) / lanes;
    for (let u = -long / 2 + 0.2, k = 0; u < long / 2 - 0.3; u += 0.6, k++) {
      ctx.fillStyle = k % 2 ? '#ffffff' : '#e8443a';
      if (down) ctx.fillRect(e - 0.08, u, 0.16, 0.45);
      else ctx.fillRect(u, e - 0.08, 0.45, 0.16);
    }
  }
  if (name) plate(ctx, name, -w / 2 + w * at, -h / 2 - 0.95, plateColor, 0.62);
});

/** The same for a round pool */
export const roundRim = (x, y, r, color, name) => flat(x, y, r + 1.6, (ctx) => {
  for (const [wide, c] of [[1.05, INK], [0.85, color], [0.1, INK]]) {
    ctx.lineWidth = wide;
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.arc(0, 0, wide > 0.5 ? r + 0.4 : r, 0, Math.PI * 2);
    ctx.stroke();
  }
  plate(ctx, name, 0, -r - 1, '#ffffff', 0.62);
});

export const ring = (x, y, r, n = 20) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r]);

/** Somebody who swims up and down in a lane. lane: { x0, y0, x1, y1 } */
export class Lapper extends Walker {
  live(dt, b) {
    const l = this.lane;
    this.t = (this.t ?? this.start ?? 0) + (dt * this.speed) / Math.hypot(l.x1 - l.x0, l.y1 - l.y0);
    const back = this.t % 2 > 1;
    const k = back ? 2 - (this.t % 2) : this.t % 2;
    const a = Math.atan2(l.y1 - l.y0, l.x1 - l.x0);
    const side = back ? 0.42 : -0.42; // everybody keeps right
    this.a = back ? a + Math.PI : a;
    this.x = l.x0 + (l.x1 - l.x0) * k - Math.sin(a) * side;
    this.y = l.y0 + (l.y1 - l.y0) * k + Math.cos(a) * side;
    this.stride += dt * 4;
    this.walking = 0.2;
  }

  over(ctx, b) {
    if (this.teacher?.angry && this.n % 2 === 0) text(ctx, this.n % 4 ? '😂' : '😮', this.x, this.y - 0.95, 0.85);
    else super.over(ctx, b);
  }
}

/** The children of a lesson, in lanes across the pool r */
export function lappers(r, teacher, { lanes, each = 2, down = false, floats = false, seed = 1 }) {
  const out = [];
  for (let i = 0; i < lanes; i++) for (let k = 0; k < each; k++) {
    const n = seed + i * 5 + k * 3;
    const c = (i + 0.5) / lanes;
    const lane = down ? { x0: r.x + r.w * c, y0: r.y + 1.2, x1: r.x + r.w * c, y1: r.bottom - 1.2 } : { x0: r.x + 1.2, y0: r.y + r.h * c, x1: r.right - 1.2, y1: r.y + r.h * c };
    out.push(new Lapper({ x: lane.x0, y: lane.y0, lane, start: (k / each) * 2 + i * 0.23, speed: 0.9 + (n % 4) * 0.14, n, teacher, size: 1.8, float: floats && CAPS[(n + 2) % 6], look: { cap: CAPS[n % 6], skin: SKIN[n % 4], hair: '#3b2414', shirt: '#ffffff' } }));
  }
  return out;
}

export const bather = (n, more = {}) => ({ ...someone(n), cap: CAPS[n % 6], skin: SKIN[n % 4], ...more });

// ---------- Diving ----------

const DIVES = [['💣', 'BOMMETJE', 1, 1.7], ['🤸', 'SALTO', 2, 1.2], ['🐬', 'SNOEKDUIK', 0, 1]];

/**
 * The diving board: choose a dive, press once more when the ball is in the green, and the jury gives points. x, y: the end above
 * the water; the board runs `long` metres to the east. land: where you come down.
 */
export const divingBoard = (x, y, long, land) => ({
  x, y, reach: long + 6, bend: 0, cards: null, boxes: [[0.4, -0.75, long - 0.8, 0.12], [0.4, 0.63, long - 0.8, 0.12]],
  draw(ctx, b) {
    const t = this;
    ctx.fillStyle = 'rgba(20,40,80,0.25)';
    ctx.fillRect(0.3, 0.1, long, 1);
    slab(ctx, long - 2.4, -0.7, 2.2, 1.4, 0.1, '#7b8494', 0.07);
    const sway = Math.sin(b.time * 22) * t.bend * 0.12;
    slab(ctx, sway, -0.42, long, 0.84, 0.08, '#e9f4fb', 0.07);
    ctx.fillStyle = '#2f9fd8';
    for (let u = 0.3; u < long - 0.4; u += 0.6) ctx.fillRect(u + sway, -0.3, 0.3, 0.6);
    for (const v of [-0.7, 0.68]) slab(ctx, 0.9, v - 0.05, long - 1.2, 0.12, 0.05, '#ffd23f', 0.04);
  },
  update(dt, b) {
    this.bend = Math.max(0, this.bend - dt * 1.2);
    if (this.cards && (this.cards.left -= dt) <= 0) this.cards = null;
    if (b.act || Math.abs(b.me.y - y) > 0.7 || b.me.x < x - 0.6 || b.me.x > x + 2.4) return;
    b.offer(DIVES.map((d) => ({ icon: d[0], label: d[1], run: () => this.jump(b, d) })));
  },
  jump(b, [icon, name, turns, splash]) {
    const t = this;
    let time = 0;
    let state = 'aim';
    let power = 0;
    const act = {
      action: { icon: '⬆️', label: 'NU!', run: () => {
        if (state !== 'aim' || time < 0.3) return;
        power = 1 - Math.abs(act.ball);
        state = 'air';
        time = 0;
        act.action = null;
        t.bend = 1;
        b.events.sound.boing();
      } },
      ball: -1,
      look: [land[0], land[1]],
      update(dt) {
        time += dt;
        if (state === 'aim') {
          act.ball = Math.sin(time * 3.4 - 1.5);
          Object.assign(b.me, { x: x + 0.5, y, speed: 0, angle: Math.PI });
          return false;
        }
        const long = 0.75 + power * 0.6;
        const k = Math.min(1, time / long);
        b.me.x = x + 0.5 + (land[0] - x - 0.5) * k;
        b.me.y = y + (land[1] - y) * k;
        act.high = Math.sin(k * Math.PI) * (1.2 + power * 2.4);
        b.me.angle = Math.PI + k * turns * Math.PI * 2;
        if (k < 1) return false;
        b.events.sound.splash();
        b.burst(land[0], land[1], { n: Math.round(26 * splash), color: '#e6f8ff', speed: 6 * splash, life: 1.1, size: 0.6 });
        const points = [0, 1, 2].map((i) => Math.max(1, Math.min(10, Math.round(power * 9.4 + [0.2, 0.9, 0.5][i] + (name === 'SALTO' ? 0.2 : 0)))));
        const sum = points[0] + points[1] + points[2];
        t.cards = { points, left: 5 };
        const n = sum >= 28 ? 3 : sum >= 22 ? 2 : 1;
        b.events.tally?.best('dive', sum);
        b.events.tally?.count('dives');
        b.events.earn(n);
        b.cheer(sum >= 22 ? '👏' : '😅', 4);
        b.events.sound[sum >= 22 ? 'cheer' : 'ding']();
        b.events.toast(`${icon} ${sum} punten van de jury!<small>${sum >= 28 ? 'Perfect!' : 'Spring af als de bal in het groen is.'} +${n} ${n > 1 ? 'draken' : 'draak'} 🐉</small>`, 4);
        return true;
      },
      draw(ctx) {
        const up = act.high || 0;
        if (state === 'air') {
          ctx.fillStyle = 'rgba(10,40,80,0.3)';
          ctx.beginPath();
          ctx.ellipse(b.me.x + up * 0.3, b.me.y + up * 0.5, 0.6, 0.4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.save();
        ctx.translate(b.me.x, b.me.y - up * 0.5);
        ctx.scale(1 + up * 0.14, 1 + up * 0.14);
        b.drawYou(ctx, 0, 0, b.me.angle);
        ctx.restore();
        if (state !== 'aim') return;
        // The ball that goes to and fro
        slab(ctx, x - 3.4, y - 2.6, 6, 0.6, 0.3, '#ffffff', 0.07);
        slab(ctx, x - 1.15, y - 2.52, 1.5, 0.44, 0.1, '#46b84f', 0);
        disc(ctx, x - 0.4 + act.ball * 2.6, y - 2.3, 0.34, '#ffd23f', 0.06);
      }
    };
    b.act = act;
  },
  over(ctx) {
    if (!this.cards) return;
    this.cards.points.forEach((p, i) => {
      const u = land[0] - x - 2.2 + i * 2.2;
      slab(ctx, u - 0.8, -5.4, 1.6, 1.3, 0.12, '#ffffff', 0.08);
      text(ctx, String(p), u, -4.7, 0.95, p > 8 ? '#2f9f4a' : '#2a2230');
    });
  }
});

/** Rings on the bottom of a pool; swim over one and dive for it. spots: [x, y] in metres of the floor */
export const diveRings = (pool, spots, { prize = 3 } = {}) => {
  const game = {
    x: pool.cx, y: pool.cy, reach: Math.hypot(pool.w, pool.h) / 2, got: new Set(), under: null, t0: null,
    nearest(b) {
      let best = null;
      spots.forEach((s, i) => {
        if (game.got.has(i)) return;
        const d = Math.hypot(b.me.x - s[0], b.me.y - s[1]);
        if (d < 1.5 && (!best || d < best.d)) best = { d, i };
      });
      return best;
    },
    draw(ctx, b) {
      ctx.translate(-pool.cx, -pool.cy);
      spots.forEach(([u, v], i) => {
        if (game.got.has(i)) return;
        const w = Math.sin(b.time * 1.7 + i * 2) * 0.07;
        for (const [wide, c] of [[0.3, 'rgba(20,50,110,0.5)'], [0.18, CAPS[i % 5]]]) {
          ctx.globalAlpha = 0.75;
          ctx.lineWidth = wide;
          ctx.strokeStyle = c;
          ctx.beginPath();
          ctx.ellipse(u + w, v, 0.42, 0.3 + w, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      });
    },
    spot: {
      r: 1.5, icon: '🤿', label: 'DUIK', quiet: true, when: (b) => b.wet && !!game.nearest(b),
      get dx() {
        return game.at ? game.at[0] - pool.cx : 0;
      },
      get dy() {
        return game.at ? game.at[1] - pool.cy : 0;
      },
      run(b) {
        const near = game.nearest(b);
        if (!near) return;
        const [u, v] = spots[near.i];
        const from = [b.me.x, b.me.y];
        let t = 0;
        b.events.sound.waterJet?.();
        b.act = {
          update(dt) {
            t += dt / 1.1;
            const k = Math.min(1, t * 1.6);
            Object.assign(b.me, { x: from[0] + (u - from[0]) * k, y: from[1] + (v - from[1]) * k, speed: 0 });
            if (Math.random() < dt * 18) b.burst(b.me.x, b.me.y, { n: 1, color: 'rgba(255,255,255,0.8)', speed: 0.7, size: 0.35 });
            if (t < 1) return false;
            game.got.add(near.i);
            b.events.sound.pop();
            const left = spots.length - game.got.size;
            if (left) b.events.toast(`🤿 Een ring! Nog ${left}.`, 1.5);
            else {
              game.got.clear();
              b.events.earn(prize);
              b.events.tally?.count('rings');
              b.events.sound.fanfare();
              b.burst(u, v, { n: 24, icon: '⭐', speed: 5 });
              b.events.toast(`🏅 Alle ringen opgedoken!<small>+${prize} draken 🐉 De badmeester gooit ze er weer in.</small>`, 4);
            }
            return true;
          },
          draw(ctx) {
            const deep = Math.sin(Math.min(1, t) * Math.PI);
            ctx.globalAlpha = 1 - deep * 0.55;
            drawSwimmer(ctx, b.me.x, b.me.y, b.me.angle, t * 20, { cap: YOU.hair, skin: YOU.shirt, size: 1.1 - deep * 0.35 });
            ctx.globalAlpha = 1;
          }
        };
      }
    },
    update(dt, b) {
      const n = b.wet && game.nearest(b);
      game.at = n ? spots[n.i] : null;
    }
  };
  return game;
};

// ---------- Water that moves ----------

/** Rapids: the water goes round an island and takes you along */
export const rapids = (x, y, inner, outer, speed = 3.4) => ({
  x, y, r: inner, reach: outer + 1,
  paint(ctx) {
    disc(ctx, 0.1, 0.2, inner + 0.05, 'rgba(20,50,110,0.3)', 0);
    disc(ctx, 0, 0, inner, '#d8c39a', 0.08);
    disc(ctx, 0, 0, inner * 0.7, '#7fbf5a', 0.04);
    text(ctx, '🌴', 0, -0.5, 1.7);
  },
  draw(ctx, b) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 0.12;
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const r = inner + 0.6 + ((i * 0.61) % 1) * (outer - inner - 0.8);
      const a = (b.time * speed) / (r + 1) + i * 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r, a, a + 0.5);
      ctx.stroke();
    }
  },
  update(dt, b) {
    const [u, v] = [b.me.x - x, b.me.y - y];
    const d = Math.hypot(u, v);
    if (b.act || !b.wet || d > outer || d < 0.1) return;
    b.push((-v / d) * speed, (u / d) * speed, dt);
    if (Math.random() < dt * 5) b.burst(b.me.x, b.me.y, { n: 1, color: '#e6f8ff', speed: 1.5, size: 0.4 });
  }
});

/** Warm bubbles */
export const bubbles = (x, y, r) => ({
  x, y, reach: r + 0.5,
  draw(ctx, b) {
    for (let i = 0; i < 26; i++) {
      const t = (b.time * (0.7 + (i % 5) * 0.12) + i * 0.37) % 1;
      const a = i * 2.4;
      const d = Math.sqrt((i % 13) / 13) * r;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.08 + t * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.75 * (1 - t)})`;
      ctx.fill();
    }
  }
});

/** A big bucket on a pole that fills up and tips over */
export const bucket = (x, y) => ({
  x, y, reach: 3, t: 0,
  paint(ctx) {
    disc(ctx, 0, 0, 0.32, '#ffd23f', 0.06);
  },
  update(dt, b) {
    this.t += dt;
    if (this.t < 7) return;
    this.t = 0;
    const d = Math.hypot(b.me.x - x, b.me.y - y);
    if (d < 14) b.events.sound.splash();
    b.burst(x, y + 1, { n: 34, color: '#dff4ff', speed: 4.5, size: 0.6, life: 1 });
    if (d < 2.6 && !b.act) {
      b.events.sound.boing();
      b.events.toast('🪣 PLONS! Precies over je hoofd!', 1.8);
      b.jump(0.5, 0.8);
    }
  },
  over(ctx, b) {
    const tip = this.t > 6.4 ? (this.t - 6.4) / 0.6 : this.t < 0.7 ? 1 - this.t / 0.7 : 0;
    ctx.translate(0, -1.4);
    ctx.fillStyle = INK;
    ctx.fillRect(-0.06, 0, 0.12, 1.4);
    ctx.rotate(tip * 1.9 + Math.sin(b.time * 3) * 0.03 * this.t);
    ctx.beginPath();
    [[-0.75, -0.7], [0.75, -0.7], [0.55, 0.6], [-0.55, 0.6]].forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
    ctx.closePath();
    ctx.fillStyle = '#e8443a';
    ctx.fill();
    ctx.lineWidth = 0.09;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = '#8fdcf5';
    ctx.fillRect(-0.62, -0.62, 1.24, 0.16 + Math.min(1, this.t / 7) * 0.2);
  }
});

/** A mushroom with water running off it; animal: a figure that spouts instead */
export const fountain = (x, y, color = '#ff8a3d', animal = null) => ({
  x, y, r: 0.3, reach: 2.2,
  draw(ctx, b) {
    ctx.strokeStyle = 'rgba(235,250,255,0.9)';
    ctx.lineWidth = 0.09;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const t = (b.time * 1.4 + i * 0.29) % 1;
      const r = (animal ? 0.3 : 1) + t * 0.65;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.9);
      ctx.lineTo(Math.cos(a) * (r + 0.2), Math.sin(a) * (r + 0.2) * 0.9);
      ctx.stroke();
    }
    if (animal) {
      text(ctx, animal, 0, 0, 1.7);
      return;
    }
    disc(ctx, 0, 0, 1.05, color, 0.08);
    for (const [u, v, r] of [[-0.4, -0.3, 0.2], [0.35, -0.42, 0.15], [0.2, 0.35, 0.22], [-0.45, 0.4, 0.14]]) disc(ctx, u, v, r, '#ffffff', 0);
  }
});

/** The floor of a pool that goes up and down: up you can stand on it, down you swim. at: where the button is */
export function movableFloor(pool, x, y) {
  const t = {
    x, y, r: 0.4, reach: 20, high: 0, want: 0,
    paint(ctx) {
      disc(ctx, 0.08, 0.12, 0.5, 'rgba(30,15,30,0.25)', 0);
      disc(ctx, 0, 0, 0.5, '#5b6470', 0.07);
    },
    update(dt, b) {
      if (t.high === t.want) return;
      t.high += Math.sign(t.want - t.high) * Math.min(Math.abs(t.want - t.high), dt / 2.5);
      if (b.room === pool) b.burst(b.me.x, b.me.y, { n: 1, color: '#e6f8ff', speed: 1.4, size: 0.4 });
      pool.water = t.high < 0.6;
    },
    draw(ctx) {
      disc(ctx, 0, 0, 0.3, t.want ? '#46b84f' : '#e8443a', 0.05);
      if (t.high <= 0) return;
      ctx.save();
      ctx.translate(pool.cx - x, pool.cy - y);
      ctx.fillStyle = `rgba(214,246,255,${t.high * 0.55})`;
      ctx.fillRect(-pool.w / 2, -pool.h / 2, pool.w, pool.h);
      ctx.strokeStyle = `rgba(60,150,190,${t.high * 0.5})`;
      ctx.lineWidth = 0.06;
      for (let u = -pool.w / 2 + 1; u < pool.w / 2; u += 1.5) ctx.strokeRect(u, -pool.h / 2, 0, pool.h);
      ctx.restore();
    },
    spot: {
      r: 1.8, icon: '↕️', label: 'BODEM',
      run(b) {
        t.want = t.want ? 0 : 1;
        b.events.sound.rumble();
        b.events.toast(t.want ? '⬆️ De bodem komt omhoog!<small>Straks kun je in het water staan.</small>' : '⬇️ De bodem zakt.<small>Nu moet je weer zwemmen!</small>', 2.5);
      }
    }
  };
  return t;
}

// ---------- Around the pools ----------

/** Changing cabins next to each other, n of them */
export const cabins = (x, y, n, seed = 0, wide = 1.15) => ({
  x, y, box: [n * wide, 1.3], reach: (n * wide) / 2 + 1,
  paint(ctx) {
    shade(ctx, n * wide, 1.3);
    for (let i = 0; i < n; i++) {
      const u = (-n * wide) / 2 + i * wide;
      block(ctx, u, -0.65, wide, 1.3, '#e9f4fb', 0.75, ['#3fa7d8', '#ffd23f', '#46b84f', '#ff8a3d'][(i + seed) % 4]);
      disc(ctx, u + wide - 0.24, 0.3, 0.06, (i * 7 + seed) % 3 ? '#5dff7a' : '#ff5a4a', 0.02);
      if ((i * 7 + seed) % 3 === 0) text(ctx, '🩳', u + wide / 2, -0.32, 0.4);
    }
  }
});

/** The stand: rows of seats in red, yellow, blue and white, that look to the west */
export const stand = (x, y, rows, seats, pitch = 1.3) => flat(x, y, Math.hypot(rows * 1.5, seats * pitch) / 2 + 1, (ctx) => {
  const [w, h] = [rows * 1.5, seats * pitch];
  for (let j = 0; j < rows; j++) {
    ctx.fillStyle = INK;
    ctx.fillRect(-w / 2 + j * 1.5 - 0.06, -h / 2 - 0.06, 1.5 + 0.12, h + 0.12);
    ctx.fillStyle = `rgb(${188 + j * 9},${192 + j * 9},${198 + j * 9})`;
    ctx.fillRect(-w / 2 + j * 1.5, -h / 2, 1.44, h);
    for (let i = 0; i < seats; i++) {
      const v = -h / 2 + (i + 0.5) * pitch;
      if (Math.abs(v) < 0.8) continue; // the steps in the middle
      const c = ['#e8443a', '#ffd23f', '#3586e8', '#ffffff'][(i + j * 3 + Math.floor(i / 3)) % 4];
      slab(ctx, -w / 2 + j * 1.5 + 0.62, v - 0.36, 0.6, 0.72, 0.14, c, 0.05);
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let j = 0; j < rows * 2; j++) ctx.fillRect(-w / 2 + j * 0.75, -0.75, 0.08, 1.5);
});

/** Starting blocks in a row along the top of a pool */
export const startBlocks = (x, y, n, pitch) => flat(x, y, (n * pitch) / 2 + 1, (ctx) => {
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * pitch;
    slab(ctx, u - 0.45, -0.45, 0.9, 0.8, 0.08, '#e9f4fb', 0.06);
    text(ctx, String(i + 1), u, -0.03, 0.5, '#2f6fb0');
  }
});

const NEWS = [['🏊', 'Het grote bad is weer open.'], ['👓', 'Er is een duikbrilletje gevonden. En een kunstgebit.'], ['🚫', 'Niet rennen langs het bad!'], ['🍟', 'De frietjes zijn klaar in het zwemcafé.'], ['🦆', 'Wie is er een badeend kwijt?'], ['🌊', 'Bommetjes maken mag. Maar alleen vandaag!']];

/** The microphone of the lifeguards: everybody in the pool hears you */
export const poolMicrophone = (x, y) => ({
  x, y, box: [1.4, 0.8], reach: 1.5, i: 0,
  paint(ctx) {
    shade(ctx, 1.4, 0.8);
    block(ctx, -0.7, -0.4, 1.4, 0.8, '#5b6470', 0.2);
    text(ctx, '🎙️', 0, -0.45, 0.75);
  },
  spot: {
    r: 1.9, icon: '📢', label: 'OMROEPEN',
    run(b, t) {
      const [icon, words] = NEWS[t.i++ % NEWS.length];
      b.events.sound.ding();
      b.events.toast(`📢 “Attentie, attentie! ${words}”`, 4);
      b.cheer(icon, 4);
      b.events.tally?.count('announced');
    }
  }
});

/** Towel with somebody on it, or free for you to lie on */
export const towel = (x, y, color, stripe = '#ffffff') => flat(x, y, 1.6, (ctx) => {
  slab(ctx, -0.65, -1.15, 1.3, 2.3, 0.08, color, 0.05);
  ctx.fillStyle = stripe;
  for (const v of [-0.85, -0.55, 0.45, 0.75]) ctx.fillRect(-0.62, v, 1.24, 0.14);
});

/** An umbrella against the sun, above everything */
export const parasol = (x, y, color) => ({
  x, y, reach: 2,
  over(ctx, b) {
    ctx.globalAlpha = Math.hypot(b.me.x - x, b.me.y - y) < 1.6 ? 0.35 : 1;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 1.45, (i * Math.PI) / 4, ((i + 1) * Math.PI) / 4);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? '#ffffff' : color;
      ctx.fill();
    }
    ctx.lineWidth = 0.07;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 0, 1.45, 0, Math.PI * 2);
    ctx.stroke();
    disc(ctx, 0, 0, 0.12, '#ffd23f', 0.04);
    ctx.globalAlpha = 1;
  }
});

// ---------- The cellar ----------

/** What you see through the window in the cellar: the deep water of the big pool, from the side. w by h metres, y: its bottom */
export const underwater = (x, y, w, h) => ({
  x, y, reach: w / 2 + h, layer: 'ground',
  paint(ctx) {
    const g = ctx.createLinearGradient(0, -h, 0, 0);
    g.addColorStop(0, '#9be6f7');
    g.addColorStop(0.35, '#3fb2e6');
    g.addColorStop(1, '#0f4f8f');
    ctx.fillStyle = g;
    ctx.fillRect(-w / 2, -h, w, h);
    ctx.fillStyle = '#c9e6ee';
    ctx.fillRect(-w / 2, -0.5, w, 0.5);
  },
  draw(ctx, b) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-w / 2, -h, w, h);
    ctx.clip();
    // Light from above
    for (let i = 0; i < 7; i++) {
      const u = -w / 2 + ((i + 0.5) * w) / 7 + Math.sin(b.time * 0.5 + i) * 0.6;
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.beginPath();
      ctx.moveTo(u, -h);
      ctx.lineTo(u + 1.2, -h);
      ctx.lineTo(u + 3.4, 0);
      ctx.lineTo(u + 0.8, 0);
      ctx.fill();
    }
    // The surface
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h);
    for (let u = -w / 2; u <= w / 2 + 0.5; u += 0.5) ctx.lineTo(u, -h + 0.45 + Math.sin(u * 1.4 + b.time * 2) * 0.13);
    ctx.lineTo(w / 2, -h);
    ctx.fill();
    // Swimmers, with their legs kicking
    for (let i = 0; i < 6; i++) {
      const way = i % 2 ? 1 : -1;
      const long = w + 6;
      const u = way * (((b.time * (1.1 + i * 0.13) + i * 5.3) % long) - long / 2);
      const v = -h + 1.3 + (i % 3) * 0.5;
      ctx.save();
      ctx.translate(u, v);
      ctx.scale(way, 1);
      ctx.strokeStyle = SKIN[i % 4];
      ctx.lineCap = 'round';
      ctx.lineWidth = 0.2;
      for (const k of [0, Math.PI]) {
        ctx.beginPath();
        ctx.moveTo(-0.55, 0);
        ctx.lineTo(-1.3, Math.sin(b.time * 8 + i + k) * 0.35);
        ctx.moveTo(0.35, 0);
        ctx.lineTo(0.35 + Math.cos(b.time * 4 + i + k) * 0.75, 0.1 + Math.abs(Math.sin(b.time * 4 + i + k)) * 0.6);
        ctx.stroke();
      }
      slab(ctx, -0.65, -0.24, 1.1, 0.46, 0.2, CAPS[(i + 1) % 6], 0.05);
      disc(ctx, 0.68, -0.05, 0.27, SKIN[i % 4], 0.05);
      disc(ctx, 0.72, -0.14, 0.25, CAPS[i % 6], 0.04);
      disc(ctx, 0.84, 0, 0.08, '#ffffff', 0.03);
      ctx.restore();
    }
    // Somebody dives for a ring, a duck, and… is that a shark?
    const deep = (Math.sin(b.time * 0.7) + 1) / 2;
    text(ctx, '🤿', w * 0.2, -h + 1.6 + deep * (h - 3.2), 1.2);
    text(ctx, '🦆', -w * 0.3 + Math.sin(b.time * 0.4) * 2, -h + 0.3, 1);
    const s = ((b.time * 1.7) % (w * 4)) - w;
    text(ctx, '🦈', w / 2 - s, -1.8 + Math.sin(b.time * 2) * 0.2, 1.8);
    for (let i = 0; i < 16; i++) {
      const t = (b.time * 0.35 + i * 0.13) % 1;
      disc(ctx, -w / 2 + ((i * 3.7) % w) + Math.sin(t * 12 + i) * 0.15, -0.5 - t * (h - 0.8), 0.07 + t * 0.09, 'rgba(255,255,255,0.55)', 0);
    }
    ctx.restore();
  }
});

/** A pump with a wheel that turns; machine: { turbo } */
export const pump = (x, y, color, machine) => ({
  x, y, box: [2.2, 1.7], reach: 2,
  paint(ctx) {
    shade(ctx, 2.2, 1.7);
    block(ctx, -1.1, -0.85, 2.2, 1.7, color, 0.35);
    slab(ctx, 0.35, -0.62, 0.6, 0.8, 0.08, '#dfe4ea', 0.04);
  },
  draw(ctx, b) {
    const a = b.time * (machine.turbo ? 16 : 4);
    disc(ctx, -0.35, -0.2, 0.5, '#dfe4ea', 0.06);
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.1;
      ctx.beginPath();
      ctx.moveTo(-0.35, -0.2);
      ctx.lineTo(-0.35 + Math.cos(a + i * 1.571) * 0.42, -0.2 + Math.sin(a + i * 1.571) * 0.42);
      ctx.stroke();
    }
    disc(ctx, 0.65, -0.35 + Math.sin(b.time * 9) * 0.05, 0.12, machine.turbo ? '#ff5a4a' : '#46b84f', 0.03);
  }
});

/** Pipes along the floor, with water running through them. points: metres from (x, y) */
export const pipe = (x, y, points, color = '#3fa7d8') => {
  const path = (ctx) => {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  };
  return {
    x, y, reach: Math.max(...points.map((p) => Math.hypot(...p))) + 1, layer: 'floor',
    paint(ctx) {
      ctx.lineJoin = 'round';
      for (const [w, c] of [[0.62, INK], [0.46, color], [0.12, 'rgba(255,255,255,0.45)']]) {
        path(ctx);
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.stroke();
      }
    },
    draw(ctx, b) {
      path(ctx);
      ctx.setLineDash([0.18, 1.4]);
      ctx.lineDashOffset = -b.time * 3;
      ctx.lineWidth = 0.2;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.stroke();
      ctx.setLineDash([]);
    }
  };
};

/** The lever that makes more water run down the slide outside */
export const turboLever = (x, y, machine) => ({
  x, y, box: [1.8, 0.9], reach: 1.6,
  paint(ctx) {
    shade(ctx, 1.8, 0.9);
    block(ctx, -0.9, -0.45, 1.8, 0.9, '#ffd23f', 0.2);
    text(ctx, 'GLIJBAAN', 0, 0.32, 0.26);
  },
  draw(ctx, b) {
    const a = machine.turbo ? 0.7 : -0.7;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.16;
    ctx.beginPath();
    ctx.moveTo(0, -0.1);
    ctx.lineTo(Math.sin(a) * 0.8, -0.1 - Math.cos(a) * 0.8);
    ctx.stroke();
    if (machine.turbo) glow(ctx, Math.sin(a) * 0.8, -0.1 - Math.cos(a) * 0.8, 0.25, b.time, '255,90,60');
    disc(ctx, Math.sin(a) * 0.8, -0.1 - Math.cos(a) * 0.8, 0.22, '#e8443a', 0.05);
  },
  spot: {
    r: 2, icon: '⚡', label: 'TURBO',
    run(b) {
      machine.turbo = !machine.turbo;
      b.events.sound[machine.turbo ? 'rumble' : 'sputter']();
      b.events.toast(machine.turbo ? '⚡ TURBO! De glijbaan buiten gaat nu supersnel!' : '💧 De glijbaan gaat weer gewoon.', 3);
    }
  }
});

/** A rubber duck: what you look for in this building */
export function duck(ctx, t, time) {
  ctx.rotate(Math.sin(time * 2 + t.x) * 0.12);
  ctx.fillStyle = 'rgba(30,15,30,0.25)';
  ctx.beginPath();
  ctx.ellipse(0.04, 0.36, 0.42, 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 0.06;
  ctx.strokeStyle = INK;
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(-0.5, -0.12);
  ctx.quadraticCurveTo(-0.5, 0.35, 0, 0.35);
  ctx.quadraticCurveTo(0.42, 0.35, 0.36, 0);
  ctx.quadraticCurveTo(-0.1, 0.12, -0.5, -0.12);
  ctx.fill();
  ctx.stroke();
  disc(ctx, 0.18, -0.2, 0.25, '#ffd23f', 0.055);
  disc(ctx, 0.25, -0.26, 0.05, INK, 0);
  slab(ctx, 0.38, -0.23, 0.24, 0.13, 0.05, '#ff7a2d', 0.04);
}

/** A shower that starts when you stand under it */
export const shower = (x, y) => ({
  x, y, reach: 1.6, on: 0,
  paint(ctx) {
    disc(ctx, 0, 0, 0.75, 'rgba(60,140,170,0.25)', 0);
    slab(ctx, -0.75, -0.16, 0.5, 0.32, 0.1, '#c9d3da', 0.05);
  },
  update(dt, b) {
    const under = Math.hypot(b.me.x - x, b.me.y - y) < 0.9;
    if (under && this.on <= 0) b.events.sound.waterJet();
    this.on = under ? 1 : Math.max(0, this.on - dt * 2);
    if (under && Math.random() < dt * 20) b.burst(b.me.x, b.me.y, { n: 1, color: '#dff4ff', speed: 1.6, size: 0.3 });
  },
  over(ctx, b) {
    if (this.on <= 0) return;
    ctx.strokeStyle = 'rgba(190,235,255,0.9)';
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const t = (b.time * 3 + i * 0.31) % 1;
      const u = -0.5 + (i % 6) * 0.2;
      ctx.moveTo(u, -0.9 + t * 1.2);
      ctx.lineTo(u + 0.03, -0.65 + t * 1.2);
    }
    ctx.stroke();
  }
});
