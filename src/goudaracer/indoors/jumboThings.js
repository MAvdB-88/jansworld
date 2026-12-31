/**
 * What there is to do in the Jumbo (jumboPlan.js) and nowhere else: penguins in the freezer, a claw machine, a machine for empty
 * bottles, a roller track in the warehouse, and the till where everything goes beep.
 */

import { text, plate } from '../interior.js';
import { block } from './walls.js';
import { disc, slab, shade, glow, INK } from './furniture.js';

// ---------- The freezer ----------

/** A floor of ice in a room: you slide on */
export const ice = (room) => {
  let v = [0, 0];
  let last = null;
  return {
    x: room.cx, y: room.cy, reach: Math.hypot(room.w, room.h) / 2,
    paint(ctx) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 0.06;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const u = (((i * 37) % 100) / 100 - 0.5) * (room.w - 2);
        const w = (((i * 61) % 100) / 100 - 0.5) * (room.h - 2);
        ctx.moveTo(u, w);
        ctx.lineTo(u + 0.7, w - 0.25);
        ctx.lineTo(u + 1.1, w + 0.1);
      }
      ctx.stroke();
    },
    layer: 'floor',
    update(dt, b) {
      if (b.room !== room || b.act) {
        v = [0, 0];
        last = null;
        return;
      }
      const { x, y } = b.me;
      if (last && dt > 0) {
        // Your own steps change your speed only slowly
        const k = Math.min(1, dt * 1.8);
        const own = [(x - last[0]) / dt, (y - last[1]) / dt];
        v = v.map((s, i) => s + (Math.max(-6, Math.min(6, own[i])) - s) * k);
      }
      if (Math.hypot(...v) > 0.4) b.push(v[0] * 0.45, v[1] * 0.45, dt);
      last = [x, y];
    }
  };
};

/** Penguins who came out of their igloo: they run away from you, so push them back in from behind */
export const penguins = (room, igloo, homes) => {
  const birds = homes.map(([x, y]) => ({ x, y, home: [x, y], vx: 0, vy: 0, in: false }));
  let rest = 0;
  return {
    x: room.cx, y: room.cy, reach: Math.hypot(room.w, room.h) / 2 + 1,
    paint(ctx) {
      ctx.translate(igloo[0] - room.cx, igloo[1] - room.cy);
      disc(ctx, 0.15, 0.2, 1.75, 'rgba(40,70,110,0.25)', 0);
      disc(ctx, 0, 0, 1.7, '#f4fbff', 0.08);
      ctx.strokeStyle = '#a9cfe6';
      ctx.lineWidth = 0.05;
      for (const r of [0.6, 1.1]) ctx.beginPath(), ctx.arc(0, 0, r, 0, Math.PI * 2), ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 8; i++) ctx.moveTo(Math.cos(i * 0.785) * 0.6, Math.sin(i * 0.785) * 0.6), ctx.lineTo(Math.cos(i * 0.785) * 1.7, Math.sin(i * 0.785) * 1.7);
      ctx.stroke();
      slab(ctx, -0.6, 0.9, 1.2, 1, 0.4, '#3d5a78', 0.07);
    },
    layer: 'floor',
    update(dt, b) {
      if (rest > 0 && (rest -= dt) <= 0) for (const p of birds) Object.assign(p, { x: p.home[0], y: p.home[1], vx: 0, vy: 0, in: false });
      if (b.room !== room) return;
      for (const p of birds) {
        if (p.in) continue;
        const dx = p.x - b.me.x;
        const dy = p.y - b.me.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 2.3) {
          const push = (2.3 - d) * 16;
          p.vx += (dx / d) * push * dt;
          p.vy += (dy / d) * push * dt;
          if (!p.scared) b.events.sound.pop();
          p.scared = true;
        } else p.scared = false;
        // Close to the igloo they smell the fish inside
        const [gx, gy] = [igloo[0] - p.x, igloo[1] + 0.9 - p.y];
        const g = Math.hypot(gx, gy);
        if (g < 3) p.vx += (gx / g) * dt * 5, p.vy += (gy / g) * dt * 5;
        const drag = Math.exp(-dt * 1.5);
        p.vx *= drag;
        p.vy *= drag;
        const move = (key, speed, low, high) => {
          const to = p[key] + p[speed] * dt;
          if (to < low || to > high) p[speed] *= -0.8;
          else if (b.solid(key === 'x' ? to : p.x, key === 'y' ? to : p.y)) p[speed] *= -0.8;
          else p[key] = to;
        };
        move('x', 'vx', room.x + 0.7, room.right - 0.7);
        move('y', 'vy', room.y + 1.5, room.bottom - 0.7);
        if (g > 1.1) continue;
        p.in = true;
        b.events.sound.chime();
        const left = birds.filter((o) => !o.in).length;
        b.burst(igloo[0], igloo[1] + 1, { n: 12, color: '#ffffff', speed: 3 });
        if (left) {
          b.events.toast(`🐧 Een pinguïn is thuis! Nog ${left}.`, 1.8);
          continue;
        }
        rest = 12;
        b.events.earn(3);
        b.events.tally?.count('penguins');
        b.events.sound.fanfare();
        b.cheer('🐧', 4);
        b.events.toast('🐧 Alle pinguïns zitten in hun iglo! +3 🐉<small>Straks ontsnappen ze vast weer…</small>', 4.5);
      }
    },
    draw(ctx, b) {
      ctx.translate(-room.cx, -room.cy);
      for (const p of birds) {
        if (p.in) continue;
        const go = Math.hypot(p.vx, p.vy);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = 'rgba(40,70,110,0.25)';
        ctx.beginPath();
        ctx.ellipse(0.05, 0.45, 0.4, 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(Math.sin(b.time * (go > 0.4 ? 14 : 3) + p.home[0]) * 0.14);
        text(ctx, '🐧', 0, 0, 1.15);
        ctx.restore();
        if (p.scared) text(ctx, '❗', p.x + 0.5, p.y - 0.8, 0.5);
      }
      const n = birds.filter((p) => p.in).length;
      plate(ctx, `Iglo ${n} / ${birds.length}`, igloo[0], igloo[1] - 2.1, '#ffffff', 0.5);
    }
  };
};

/** Cold air: snow that falls over a room */
export const snow = (room) => ({
  x: room.cx, y: room.cy, reach: Math.hypot(room.w, room.h) / 2,
  over(ctx, b) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 34; i++) {
      const u = ((i * 0.37 + Math.sin(b.time * 0.4 + i) * 0.03 + 1) % 1) - 0.5;
      const v = ((b.time * (0.06 + (i % 5) * 0.012) + i * 0.173) % 1) - 0.5;
      ctx.beginPath();
      ctx.arc(u * (room.w - 0.6), v * (room.h - 0.8), 0.06 + (i % 3) * 0.03, 0, Math.PI * 2);
      ctx.fill();
    }
  }
});

// ---------- The claw machine ----------

const TOYS = ['🧸', '🦖', '🦄', '🐙', '🚀', '⚽', '🐸'];

/** The claw goes to and fro; press at the right moment to grab a toy */
export const clawMachine = (x, y) => {
  const toys = TOYS.map((icon, i) => ({ icon, u: -1.35 + (i % 4) * 0.9 + (i > 3 ? 0.45 : 0), v: i > 3 ? -0.55 : 0.05 }));
  return {
    x, y, box: [3.8, 2.4], reach: 4, claw: 0, drop: 0, held: null,
    draw(ctx, b) {
      const t = this;
      shade(ctx, 3.8, 2.4, 0.2);
      block(ctx, -1.9, -1.4, 3.8, 2.8, '#ff5f9e', 0.7, '#d63f7f');
      slab(ctx, -1.7, -1.2, 3.4, 1.75, 0.1, '#fff3f8', 0.05);
      for (const o of toys) if (o !== t.held) text(ctx, o.icon, o.u, o.v, 0.75);
      const u = b.act?.claws === t ? t.claw : Math.sin(b.time) * 1.4;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.07;
      ctx.beginPath();
      ctx.moveTo(-1.7, -1.05);
      ctx.lineTo(1.7, -1.05);
      ctx.moveTo(u, -1.05);
      ctx.lineTo(u, -0.75 + t.drop * 0.75);
      ctx.stroke();
      text(ctx, '🪝', u, -0.6 + t.drop * 0.75, 0.5);
      if (t.held) text(ctx, t.held.icon, u, -0.2 + t.drop * 0.55, 0.75);
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(-1.5, -1.15, 0.25, 1.6);
      text(ctx, 'GRIJP MIJ!', 0, 1.02, 0.42, '#ffffff');
    },
    spot: {
      r: 2.7, icon: '🕹️', label: 'GRIJPEN', when: (b) => !b.ride,
      run(b, t) {
        let time = 0;
        let down = 0;
        t.held = null;
        const act = {
          claws: t,
          action: { icon: '🕹️', label: 'NU!', run: () => {
            if (down || time < 0.3) return;
            down = 0.001;
            act.action = null;
            b.events.sound.hoist();
          } },
          update(dt) {
            time += dt;
            Object.assign(b.me, { x, y: y + 2, speed: 0, angle: -Math.PI / 2 });
            if (!down) {
              t.claw = Math.sin(time * 1.9) * 1.55;
              return false;
            }
            down += dt / 1.1;
            t.drop = down < 1 ? down : Math.max(0, 2 - down);
            if (down >= 1 && t.held === null) {
              const [near] = [...toys].sort((p, q) => Math.abs(p.u - t.claw) - Math.abs(q.u - t.claw));
              t.held = Math.abs(near.u - t.claw) < 0.17 ? near : false;
              b.events.sound[t.held ? 'chime' : 'bump']();
            }
            if (down < 2) return false;
            const won = t.held;
            t.held = null;
            t.drop = 0;
            if (won) {
              b.outfit.hat = won.icon;
              b.events.earn(1);
              b.events.tally?.count('toys');
              b.events.sound.fanfare();
              b.burst(b.me.x, b.me.y, { n: 18, icon: '⭐', speed: 4 });
              b.events.toast(`${won.icon} Gewonnen! +1 🐉<small>Je draagt hem op je hoofd.</small>`, 3);
            } else {
              b.events.sound.sad();
              b.events.toast('😫 Mis! Net ernaast…<small>Druk als de grijper precies boven een knuffel hangt.</small>', 2.5);
            }
            return true;
          }
        };
        b.act = act;
      }
    }
  };
};

// ---------- Empty bottles ----------

/** Empty bottles that lie around, and the machine that eats them. spots: [x, y] where they can lie; n of them */
export const bottleMachine = (x, y, spots, n = 6) => {
  let lying = [];
  let mine = 0;
  let eating = 0;
  const spread = () => (lying = [...spots].sort(() => Math.random() - 0.5).slice(0, n));
  spread();
  return {
    x, y, box: [2, 1.2], reach: 400,
    draw(ctx, b) {
      shade(ctx, 2, 1.2);
      block(ctx, -1, -0.9, 2, 1.5, '#46b84f', 0.5, '#2f8f3a');
      disc(ctx, -0.35, -0.42, 0.3, INK, 0.05);
      if (eating > 0) text(ctx, '🍾', -0.35, -0.42 + Math.sin(b.time * 20) * 0.05, 0.4);
      text(ctx, '♻️', 0.45, -0.4, 0.55);
      text(ctx, 'STATIEGELD', 0, 0.36, 0.28, '#ffffff');
      for (const [u, v] of lying) {
        glow(ctx, u - x, v - y, 0.35, b.time, '120,220,140');
        text(ctx, '🍾', u - x, v - y, 0.75);
      }
      if (mine) plate(ctx, `🍾 ${mine} / ${n}`, 0, -1.4, '#ffffff', 0.5);
    },
    update(dt, b) {
      if (eating > 0) {
        const before = Math.ceil(eating);
        eating -= dt * 3.2;
        if (Math.ceil(eating) < before) b.events.sound.boost(before * 2);
        if (eating > 0) return;
        b.events.earn(2);
        b.events.tally?.count('bottles', n);
        b.events.sound.fanfare();
        b.events.toast('♻️ Alle flessen ingeleverd! +2 🐉<small>Je hebt goed opgeruimd!</small>', 3.5);
        spread();
        return;
      }
      const i = lying.findIndex(([u, v]) => Math.hypot(b.me.x - u, b.me.y - v) < 1);
      if (i < 0) return;
      lying.splice(i, 1);
      mine++;
      b.events.sound.pop();
      b.events.toast(mine < n ? `🍾 Een lege fles! Nog ${n - mine}.` : '♻️ Alle lege flessen! Breng ze naar de statiegeldautomaat, bij de ingang.', mine < n ? 1.8 : 3.5);
    },
    spot: { r: 2, icon: '♻️', label: 'INLEVEREN', when: () => mine >= n, run() { mine = 0; eating = n; } }
  };
};

// ---------- The warehouse, and the till ----------

/** A roller track that carries you along, and boxes too. (x, y): the left end; long: metres, to the right */
export const rollers = (x, y, long, speed = 4) => ({
  x: x + long / 2, y, reach: long / 2 + 1, layer: 'floor',
  paint(ctx) {
    slab(ctx, -long / 2, -0.85, long, 1.7, 0.1, '#8d97a1', 0.08);
    ctx.fillStyle = '#dfe5ea';
    for (let u = -long / 2 + 0.15; u < long / 2 - 0.2; u += 0.32) ctx.fillRect(u, -0.7, 0.2, 1.4);
    ctx.fillStyle = '#f2c200';
    for (const v of [-0.85, 0.72]) ctx.fillRect(-long / 2, v, long, 0.13);
  },
  draw(ctx, b) {
    for (let i = 0; i < 2; i++) {
      const u = ((b.time * speed * 0.35 + i * (long / 2)) % long) - long / 2;
      ctx.globalAlpha = Math.min(1, (long / 2 - Math.abs(u)) * 2);
      text(ctx, '📦', u, -0.1, 1);
    }
    ctx.globalAlpha = 1;
  },
  update(dt, b) {
    if (b.act || Math.abs(b.me.y - y) > 0.8 || b.me.x < x || b.me.x > x + long) return;
    b.push(speed, 0, dt);
    if (!this.on || b.time - this.on > 2) b.events.sound.swish();
    this.on = b.time;
  }
});

/** Everything on your list over the belt, one by one; then done() */
export function scan(b, goods, draw, [x, y], done) {
  let t = 0;
  let last = -1;
  b.act = {
    update(dt) {
      t += dt;
      const i = Math.floor(t / 0.42);
      if (i !== last && i < goods.length) b.events.sound.beep();
      last = i;
      if (t < goods.length * 0.42 + 0.35) return false;
      b.events.sound.ding();
      done();
      return true;
    },
    draw(ctx) {
      b.drawYou(ctx, b.me.x, b.me.y, b.me.angle);
      goods.forEach((g, i) => {
        const k = (t - i * 0.42) / 0.42;
        if (k > 0 && k < 1.6) draw(ctx, g, x, y + 1.3 - k * 1.6, 0.9);
      });
      if ((t % 0.42) / 0.42 < 0.4) disc(ctx, x, y - 0.3, 0.3, 'rgba(255,60,60,0.7)', 0);
    }
  };
}

/** A fridge or freezer along a wall: goods behind glass */
export const fridge = (x, y, w, name, goods, { color = '#dff1fa', slots = 2, sign = true } = {}) => ({
  x, y, box: [w, 1.3], reach: w / 2 + 1.4, shelf: name, slots: Array.from({ length: slots }, (_, i) => ({ x: x + (i - (slots - 1) / 2) * (w / Math.max(1, slots)), y: y + 0.1 })),
  paint(ctx) {
    shade(ctx, w, 1.3, 0.2);
    block(ctx, -w / 2, -0.65, w, 1.3, '#ffffff', 0.25, '#7fb9d6');
    slab(ctx, -w / 2 + 0.12, -0.52, w - 0.24, 0.85, 0.06, color, 0.04);
    const n = Math.floor((w - 0.4) / 0.58);
    for (let i = 0; i < n; i++) text(ctx, goods[Math.floor(i / 2) % goods.length], (i - (n - 1) / 2) * 0.58, -0.1, 0.54);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let u = -w / 2 + 0.6; u < w / 2 - 0.5; u += 2) ctx.fillRect(u, -0.5, 0.22, 0.8);
    if (sign) plate(ctx, name, 0, 1, '#ffffff', 0.5);
  }
});

/** A crate stall with fruit and vegetables */
export const stall = (x, y, w, name, goods) => ({
  x, y, box: [w, 1.9], reach: w / 2 + 1.4, shelf: name, slots: [-1, 1].map((s) => ({ x: x + s * w * 0.27, y })),
  paint(ctx) {
    shade(ctx, w, 1.9, 0.2);
    block(ctx, -w / 2, -0.95, w, 1.9, '#5a9a4a', 0.35, '#8a5a34');
    const n = Math.round(w / 1.15);
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < n; i++) {
        const u = -w / 2 + 0.1 + (i * (w - 0.2)) / n;
        const v = -0.86 + row * 0.72;
        slab(ctx, u + 0.03, v, (w - 0.2) / n - 0.06, 0.66, 0.05, '#c98f52', 0.04);
        for (let k = 0; k < 3; k++) text(ctx, goods[(i + row * n) % goods.length], u + 0.26 + k * 0.27, v + 0.24 + (k % 2) * 0.16, 0.42);
      }
    }
    plate(ctx, name, 0, -1.4, '#dff2c8', 0.52);
  }
});

/** A coin for a trolley: what you look for */
export function trolleyCoin(ctx, t, time) {
  const w = Math.max(0.12, Math.abs(Math.cos(time * 2 + t.x)));
  ctx.save();
  ctx.scale(w, 1);
  disc(ctx, 0, 0, 0.36, '#f2c200', 0.06);
  disc(ctx, 0, 0, 0.25, '#ffe27a', 0.03);
  if (w > 0.4) text(ctx, '🛒', 0, 0.01, 0.32);
  ctx.restore();
}

