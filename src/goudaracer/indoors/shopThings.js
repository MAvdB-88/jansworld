/**
 * What both shops have (gammaPlan.js, jumboPlan.js): shelves full of goods, signs above the aisles, trolleys to ride on with a race
 * against the clock, and people who work there and know where everything is.
 */

import { text, plate } from '../interior.js';
import { drawWalker } from '../figures.js';
import { block } from './walls.js';
import { disc, slab, shade, glow, INK } from './furniture.js';
import { chance } from './surfaces.js';
import { Stander, Walker, someone } from './folk.js';
import { rideable } from './play.js';

const EVERY = 2.4; // metres between the places on a shelf where something of your list can stand

/**
 * A shelf with goods on both sides, w metres long. name: on the sign above it, and for the places of a shop; goods: emojis.
 * look: { color, boards, d: how deep, sign: false for none, picture(ctx, i): draws a good yourself, around (0, 0), one metre high }
 */
export const shelf = (x, y, w, name, goods, { color = '#ff9d3b', boards = '#ffe6c4', d = 1.6, sign = name, plateColor = '#ffffff', picture = null, slots = true } = {}) => {
  const n = Math.max(1, Math.floor(w / EVERY));
  return {
    x, y, box: [w, d], reach: w / 2 + 1.4, shelf: name,
    slots: slots ? Array.from({ length: n }, (_, i) => ({ x: x + (i - (n - 1) / 2) * EVERY, y })) : [],
    paint(ctx) {
      shade(ctx, w, d, 0.2);
      block(ctx, -w / 2, -d / 2, w, d, color, d * 0.45);
      ctx.fillStyle = boards;
      ctx.fillRect(-w / 2 + 0.12, -d / 2 + 0.12, w - 0.24, d * 0.55 - 0.2);
      ctx.fillRect(-w / 2 + 0.12, d / 2 - d * 0.45 + 0.08, w - 0.24, d * 0.45 - 0.2);
      const put = Math.floor((w - 0.3) / 0.62);
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < put; i++) {
          // The same goods stand next to each other
          const kind = Math.floor(i / 3) + row * 2;
          const u = (i - (put - 1) / 2) * 0.62;
          const v = row ? d / 2 - d * 0.225 - 0.02 : -d / 2 + d * 0.27;
          if (picture) {
            ctx.save();
            ctx.translate(u, v);
            ctx.scale(0.55, 0.55);
            picture(ctx, kind);
            ctx.restore();
          } else text(ctx, goods[kind % goods.length], u, v, 0.52 + chance(i, row, x) * 0.05);
        }
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      for (let u = -w / 2 + 3; u < w / 2 - 1; u += 3) ctx.moveTo(u, -d / 2), ctx.lineTo(u, d / 2);
      ctx.stroke();
      if (sign) plate(ctx, sign, 0, -d / 2 - 0.45, plateColor, 0.55);
    }
  };
};

/** The name of a department on a big sign that hangs from the ceiling */
export const department = (x, y, name, color = '#2b5fa8', size = 0.95) => ({
  x, y, reach: name.length * size * 0.4 + 1,
  over(ctx, b) {
    ctx.globalAlpha = Math.abs(b.me.y - y) < 1.4 && Math.abs(b.me.x - x) < name.length * size * 0.35 + 0.5 ? 0.3 : 1;
    ctx.font = `900 ${size}px system-ui, sans-serif`;
    const w = ctx.measureText(name).width + 0.9;
    ctx.strokeStyle = 'rgba(42,34,48,0.5)';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    for (const u of [-w / 3, w / 3]) ctx.moveTo(u, -size * 1.5), ctx.lineTo(u, 0);
    ctx.stroke();
    slab(ctx, -w / 2, -size * 0.8, w, size * 1.6, 0.18, color, 0.08);
    text(ctx, name, 0, 0.04, size, '#ffffff');
    ctx.globalAlpha = 1;
  }
});

// ---------- Riding ----------

const wheels = (ctx, list) => {
  ctx.fillStyle = INK;
  for (const [u, v] of list) ctx.fillRect(u - 0.18, v - 0.08, 0.36, 0.16);
};

/** A flat cart for planks, to stand on */
export const flatCart = (x, y, a = 0, load = null) => rideable(x, y, {
  icon: '🛒', a, speed: 1.75, label: 'KAR RIJDEN', say: 'Een platte kar! Staan en gaan!',
  draw(ctx) {
    ctx.fillStyle = 'rgba(30,15,30,0.2)';
    ctx.fillRect(-1.1, -0.5, 2.4, 1.3);
    wheels(ctx, [[-0.8, -0.62], [-0.8, 0.62], [0.9, -0.62], [0.9, 0.62]]);
    slab(ctx, -1.15, -0.6, 2.3, 1.2, 0.08, '#ff9d3b', 0.07);
    ctx.fillStyle = 'rgba(80,40,10,0.35)';
    for (const v of [-0.3, 0, 0.3]) ctx.fillRect(-1.05, v, 2.1, 0.05);
    slab(ctx, 0.98, -0.6, 0.16, 1.2, 0.06, '#5b6470', 0.05);
    if (load) text(ctx, load, 0.5, 0, 0.7);
  }
});

export const trolley = (x, y, a = 0, color = '#f2c200') => rideable(x, y, {
  icon: '🛒', a, speed: 1.7, label: 'KAR RIJDEN', say: 'Hup, achterop de winkelwagen!',
  draw(ctx) {
    ctx.fillStyle = 'rgba(30,15,30,0.2)';
    ctx.fillRect(0, -0.36, 1.5, 0.95);
    wheels(ctx, [[0.2, -0.46], [0.2, 0.46], [1.2, -0.42], [1.2, 0.42]]);
    slab(ctx, 0.1, -0.44, 1.35, 0.88, 0.1, '#eef2f5', 0.06);
    ctx.strokeStyle = '#8d97a1';
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    for (let u = 0.3; u < 1.4; u += 0.22) ctx.moveTo(u, -0.4), ctx.lineTo(u, 0.4);
    for (const v of [-0.2, 0, 0.2]) ctx.moveTo(0.15, v), ctx.lineTo(1.4, v);
    ctx.stroke();
    slab(ctx, -0.12, -0.5, 0.18, 1, 0.08, color, 0.05);
  }
});

/** A forklift; it beeps, and lifts its pallet when you stand still */
export const forklift = (x, y, a = 0) => rideable(x, y, {
  icon: '🚜', a, speed: 1.35, label: 'HEFTRUCK', say: 'Een heftruck! Pas op je tenen!',
  draw(ctx, b) {
    const riding = b.ride?.icon === '🚜';
    const up = riding ? Math.max(0, 1 - b.me.speed / 2) : 0;
    ctx.fillStyle = 'rgba(30,15,30,0.22)';
    ctx.fillRect(-1.2, -0.65, 3.4, 1.6);
    wheels(ctx, [[-0.8, -0.78], [-0.8, 0.78], [0.6, -0.78], [0.6, 0.78]]);
    slab(ctx, -1.25, -0.72, 2.2, 1.44, 0.2, '#ffd23f', 0.08);
    slab(ctx, -1.2, -0.6, 0.55, 1.2, 0.12, '#3c3a48', 0.05);
    slab(ctx, 0.95, -0.66, 0.2, 1.32, 0.05, '#5b6470', 0.05);
    ctx.fillStyle = '#8d97a1';
    for (const v of [-0.42, 0.28]) ctx.fillRect(1.1, v, 1.3, 0.16);
    ctx.save();
    ctx.translate(1.75, -up * 0.2);
    ctx.scale(1 + up * 0.25, 1 + up * 0.25);
    slab(ctx, -0.55, -0.55, 1.1, 1.1, 0.06, '#d9a566', 0.06);
    text(ctx, '📦', 0, 0, 0.8);
    ctx.restore();
    if (riding && Math.sin(b.time * 8) > 0) disc(ctx, -0.95, 0, 0.16, '#ff8a3d', 0.04);
  }
});

/**
 * A race through the shop against the clock: past all flags, in order. (x, y): where you start; flags: [x, y]; name: of the best
 * time in the progress. You get a cart for it when you do not have one: cart(x, y)
 */
export const cartRace = (x, y, flags, name, cart) => {
  const race = {
    x, y, reach: 400, on: null,
    draw(ctx, b) {
      glow(ctx, 0, 0, 1.1, b.time, '70,184,79');
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
        ctx.fillStyle = (i + j) % 2 ? INK : '#ffffff';
        ctx.fillRect(-1.2 + i * 0.4, -0.6 + j * 0.4, 0.4, 0.4);
      }
    },
    update(dt, b) {
      const g = race.on;
      if (!g) return;
      g.t += dt;
      const [u, v] = flags[g.at] || [x, y];
      if (Math.hypot(b.me.x - u, b.me.y - v) > 1.9) {
        if (g.t > 180 || !b.ride) {
          race.on = null;
          b.events.toast('🏁 Je bent van je kar gestapt.<small>De race is voorbij. Probeer het nog eens!</small>', 2.5);
        }
        return;
      }
      b.burst(u, v, { n: 14, icon: '⭐', speed: 4 });
      if (g.at++ < flags.length) {
        b.events.sound.boost(g.at * 2);
        return;
      }
      race.on = null;
      const best = b.events.tally?.progress.times[name];
      const record = !best || g.t * 10 < best;
      b.events.tally?.time(name, g.t);
      const n = record ? 3 : 1;
      b.events.earn(n);
      b.events.sound.fanfare();
      b.cheer('🏁', 4);
      const say = (s) => s.toFixed(1).replace('.', ',');
      b.events.toast(`🏁 Klaar in ${say(g.t)} seconden! +${n} 🐉<small>${record ? '🏆 Dat is een nieuw record!' : `Je record is ${say(best / 10)} seconden.`}</small>`, 5);
    },
    over(ctx, b) {
      const g = race.on;
      if (!g) return;
      flags.forEach(([u, v], i) => {
        if (i < g.at) return;
        ctx.globalAlpha = i === g.at ? 1 : 0.35;
        if (i === g.at) glow(ctx, u - x, v - y, 1.3, b.time * 1.5);
        text(ctx, '🚩', u - x, v - y - 0.3, 1.5);
        text(ctx, String(i + 1), u - x, v - y + 0.75, 0.7, '#ffffff', INK);
      });
      ctx.globalAlpha = 1;
      // An arrow at your feet to the next one
      const [u, v] = flags[g.at] || [x, y];
      if (g.at === flags.length) text(ctx, '🏁', 0, -0.6 - Math.abs(Math.sin(b.time * 4)) * 0.4, 1.6);
      ctx.save();
      ctx.translate(b.me.x - x, b.me.y - y);
      plate(ctx, `${Math.floor(g.t)}`, 0, -2, '#ffffff', 0.8);
      ctx.rotate(Math.atan2(v - b.me.y, u - b.me.x));
      ctx.beginPath();
      ctx.moveTo(2.7, 0);
      ctx.lineTo(1.9, -0.45);
      ctx.lineTo(1.9, 0.45);
      ctx.closePath();
      ctx.fillStyle = '#ff3d6e';
      ctx.fill();
      ctx.lineWidth = 0.09;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    },
    spot: {
      r: 1.6, icon: '🏁', label: 'KARRENRACE', when: () => !race.on,
      run(b) {
        if (!b.ride) cart.spot.run(b, cart);
        race.on = { t: 0, at: 0 };
        b.events.sound.whistle();
        b.events.toast(`🏁 Rijd langs alle ${flags.length} vlaggen, en weer terug!<small>Volg de pijl.</small>`, 3.5);
      }
    }
  };
  return race;
};

// ---------- People ----------

/** Somebody who works here: ask where something is */
export class Clerk extends Stander {
  constructor(who) {
    super(who);
    this.icon ||= '❓';
    this.spot = {
      r: 3.2, last: true, icon: '🙋', label: 'VRAAG', when: (b) => b.busy && !b.complete && !b.ride,
      run: (b) => {
        const good = b.tip();
        if (!good) return;
        this.quiet = 9;
        this.say(`${good.name[0].toUpperCase()}${good.name.slice(1)}? ${good.place}!`, 5);
        b.events.sound.hello();
      }
    };
  }
}

/** A customer with a trolley, who walks from shelf to shelf */
export class Customer extends Walker {
  live(dt, b) {
    if (Math.hypot(b.me.x - this.x, b.me.y - this.y) < 1.5) return;
    this.speed ||= 1.2 + chance(this.phase) * 0.7;
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    if (!this.goal || this.arrived) {
      this.goal = this.places[Math.floor(Math.random() * this.places.length)];
      this.arrived = false;
    }
    this.goal.way ||= b.distances(this.goal.x, this.goal.y, true);
    if (b.follow(this, this.goal.way, this.speed, dt) <= 0) {
      this.arrived = true;
      this.wait = 2 + Math.random() * 4;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.a);
    slab(ctx, 0.7, -0.4, 1.1, 0.8, 0.1, 'rgba(255,255,255,0.85)', 0.05);
    if (this.buys) text(ctx, this.buys, 1.25, 0, 0.55);
    ctx.scale(this.size, this.size);
    drawWalker(ctx, this.look, this.walking > 0 ? this.stride : null);
    ctx.restore();
  }
}

/** n customers who walk between these places */
export const customers = (places, n, seed, buys) => Array.from({ length: n }, (_, i) => {
  const p = places[(i * 3 + 1) % places.length];
  return new Customer({ x: p.x, y: p.y, places, look: someone(seed + i * 11), buys: buys[i % buys.length] });
});

/** A till with a belt; shut: nobody is there */
export const till = (x, y, n, color, shut = false) => ({
  x, y, box: [1.4, 3.4], reach: 2.8,
  paint(ctx) {
    shade(ctx, 1.4, 3.4, 0.2);
    block(ctx, -0.7, -1.7, 1.4, 3.4, '#8d97a1', 0.35, color);
    slab(ctx, -0.45, -0.7, 0.9, 1.9, 0.06, '#2f353f', 0.04);
    slab(ctx, -0.45, -1.55, 0.9, 0.55, 0.08, '#7fd4ff', 0.05);
    disc(ctx, 0.95, -1.4, 0.38, shut ? '#c9ced4' : '#46b84f', 0.06);
    text(ctx, String(n), 0.95, -1.38, 0.45, '#ffffff');
  }
});
