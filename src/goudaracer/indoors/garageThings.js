/**
 * What there is to do in the garage (garagePlan.js) and nowhere else: a car on a lift, a pit stop against the clock, a car wash you
 * walk through, horns to try, a spray booth, and a board to roll around on.
 */

import { text, plate } from '../interior.js';
import { drawVehicle } from '../vehicle.js';
import { block } from './walls.js';
import { disc, slab, shade, glow, INK } from './furniture.js';
import { rideable } from './play.js';

const UP = -Math.PI / 2;

/** A pile of tyres; r: how wide */
export const tyres = (x, y, r = 0.7) => ({
  x, y, r, reach: r + 0.5,
  paint(ctx) {
    disc(ctx, 0.12, 0.2, r, 'rgba(30,15,30,0.25)', 0);
    for (const v of [0.16, 0]) disc(ctx, 0, v, r, '#3a3842', 0.07);
    ctx.strokeStyle = '#5c5966';
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    for (let i = 0; i < 14; i++) ctx.moveTo(Math.cos(i * 0.449) * r * 0.78, Math.sin(i * 0.449) * r * 0.78), ctx.lineTo(Math.cos(i * 0.449) * r * 0.95, Math.sin(i * 0.449) * r * 0.95);
    ctx.stroke();
    disc(ctx, 0, 0, r * 0.52, '#22202c', 0.05);
  }
});

/** A rack with tyres along the wall */
export const tyreRack = (x, y, w) => ({
  x, y, box: [w, 1.1], reach: w / 2 + 1,
  paint(ctx) {
    shade(ctx, w, 1.1, 0.2);
    slab(ctx, -w / 2, -0.55, w, 1.1, 0.05, '#e8643a', 0.07);
    for (let u = -w / 2 + 0.3; u < w / 2 - 0.2; u += 0.42) {
      slab(ctx, u - 0.16, -0.46, 0.32, 0.9, 0.14, '#3a3842', 0.05);
      ctx.fillStyle = '#6a6774';
      ctx.fillRect(u - 0.05, -0.38, 0.1, 0.74);
    }
  }
});

/** Tools on a board on the wall, for floor.hang */
export const toolWall = (w) => (ctx) => {
  slab(ctx, -w / 2, 0.06, w, 0.96, 0.05, '#c98f52', 0.07);
  const list = ['🔧', '🔨', '🪛', '🗜️', '🪚', '🔩', '⛓️'];
  const n = Math.floor(w / 0.72);
  for (let i = 0; i < n; i++) text(ctx, list[i % list.length], (i - (n - 1) / 2) * 0.72, 0.54, 0.56);
};

/** A car on a lift. Up in the air you can walk under it */
export const carLift = (x, y, type) => {
  const lift = {
    x, y, reach: 5, up: 0, goal: 0,
    /** Is there a car in the way? */
    blocks: (u, v) => lift.up < 0.85 && Math.abs(u - x) < 1.25 && Math.abs(v - y) < 2.4,
    boxes: [[-2.1, -0.35, 0.4, 0.7], [1.7, -0.35, 0.4, 0.7]],
    paint(ctx) {
      slab(ctx, -2.3, -2.9, 4.6, 5.8, 0.15, '#8d97a1', 0.07);
      ctx.fillStyle = '#f2c200';
      for (let i = 0; i < 12; i++) if (i % 2) ctx.fillRect(-2.2 + i * 0.37, -2.8, 0.37, 0.22), ctx.fillRect(-2.2 + i * 0.37, 2.58, 0.37, 0.22);
      ctx.fillStyle = 'rgba(30,20,30,0.35)';
      ctx.beginPath();
      ctx.ellipse(0.3, 0.6, 0.6, 0.35, 0.3, 0, Math.PI * 2);
      ctx.fill();
    },
    layer: 'floor',
    update(dt) {
      lift.up += Math.max(-dt * 0.7, Math.min(dt * 0.7, lift.goal - lift.up));
    },
    draw(ctx) {
      ctx.fillStyle = `rgba(20,10,30,${0.18 + lift.up * 0.08})`;
      ctx.fillRect(-1.1 + lift.up * 0.3, -2.1 + lift.up * 0.5, 2.3, 4.6);
      for (const u of [-1.9, 1.9]) slab(ctx, u - 0.24, -0.42, 0.48, 0.84, 0.06, '#e8443a', 0.06);
      if (lift.up < 0.5) lift.car(ctx, 1);
    },
    over(ctx, b) {
      if (lift.up < 0.5) return;
      const under = Math.abs(b.me.x - x) < 1.6 && Math.abs(b.me.y - y) < 2.8;
      lift.car(ctx, under ? 0.35 : 1);
    },
    car(ctx, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(0, -lift.up * 0.9);
      ctx.scale(1 + lift.up * 0.16, 1 + lift.up * 0.16);
      for (const v of [-1, 1]) slab(ctx, -1.8, v - 0.12, 3.6, 0.24, 0.05, '#5b6470', 0.05);
      drawVehicle(ctx, type, 0, 0, UP, { time: 0, speed: 0, empty: true });
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  };
  // The switch stands beside it
  const button = {
    x: x + 3, y: y + 1.8, box: [0.6, 0.5], reach: 1.4,
    draw(ctx) {
      shade(ctx, 0.6, 0.5);
      block(ctx, -0.3, -0.5, 0.6, 0.8, '#ffd23f', 0.35);
      disc(ctx, 0, -0.26, 0.16, lift.goal ? '#46b84f' : '#e8443a', 0.04);
    },
    spot: {
      r: 1.8, icon: '↕️', label: 'HEFBRUG',
      when: (b) => !(lift.goal && Math.abs(b.me.x - x) < 1.7 && Math.abs(b.me.y - y) < 2.8),
      run(b) {
        lift.goal = lift.goal ? 0 : 1;
        b.events.sound.hoist();
        b.events.toast(lift.goal ? '⬆️ Daar gaat hij!<small>Nu kun je eronder kijken.</small>' : '⬇️ Voorzichtig naar beneden…', 2);
      }
    }
  };
  return { lift, things: [lift, button] };
};

/** A pit stop: new wheels under the racing car, as fast as you can. (x, y): the middle of the car */
export const pitStop = (x, y) => {
  const wheels = [[-1.45, -1.5], [1.45, -1.5], [1.45, 1.5], [-1.45, 1.5]];
  const TURNS = 5;
  let on = null; // { t, done: how far every wheel is }
  const spots = wheels.map(([u, v], i) => ({
    x: x + u * 1.35, y: y + v, reach: 1.6,
    draw(ctx, b) {
      if (!on) return;
      const k = on.done[i];
      if (k >= TURNS) {
        text(ctx, '✅', 0, 0, 0.7);
        return;
      }
      glow(ctx, 0, 0, 0.55, b.time, '255,120,60');
      ctx.save();
      ctx.rotate(k * 1.3);
      text(ctx, '🔩', 0, 0, 0.7);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(0, 0, 0.72, UP, UP + (k / TURNS) * Math.PI * 2);
      ctx.lineWidth = 0.14;
      ctx.strokeStyle = '#46b84f';
      ctx.stroke();
    },
    spot: {
      r: 1.35, icon: '🔧', label: 'DRAAI!', quiet: true, when: () => !!on && on.done[i] < TURNS,
      run(b) {
        on.done[i]++;
        b.events.sound[on.done[i] >= TURNS ? 'chime' : 'snap']();
        b.burst(this.px, this.py, { n: 3, color: '#ffd23f', speed: 3, size: 0.25 });
        if (on.done.some((k) => k < TURNS)) return;
        const t = on.t;
        on = null;
        const best = b.events.tally?.progress.times.pitstop;
        const record = !best || t * 10 < best;
        b.events.tally?.time('pitstop', t);
        const n = record ? 3 : 1;
        b.events.earn(n);
        b.events.sound.fanfare();
        b.cheer('🏁', 4);
        const say = (s) => s.toFixed(1).replace('.', ',');
        b.events.toast(`🏁 Vier nieuwe wielen in ${say(t)} seconden! +${n} 🐉<small>${record ? '🏆 Dat is een nieuw record!' : `Je record is ${say(best / 10)} seconden.`}</small>`, 4.5);
      },
      px: x + u * 1.35, py: y + v
    }
  }));
  const car = {
    x, y, box: [2, 4.4], reach: 5,
    paint(ctx) {
      slab(ctx, -3, -3.2, 6, 6.4, 0.2, '#4a4e58', 0.08);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 12; i++) if (i % 2) ctx.fillRect(-2.9 + i * 0.483, -3.1, 0.483, 0.3), ctx.fillRect(-2.9 + (i - 1) * 0.483, 2.8, 0.483, 0.3);
      plate(ctx, '🏁 PITSTOP', 0, -3.8, '#ffd23f', 0.6);
    },
    layer: 'floor',
    draw(ctx, b) {
      drawVehicle(ctx, 'racecar', 0, 0, UP, { time: b.time, speed: 0, empty: true });
    },
    over(ctx) {
      if (on) plate(ctx, `⏱️ ${on.t.toFixed(1).replace('.', ',')}`, 0, -4.7, '#ffffff', 0.7);
    },
    update(dt, b) {
      if (!on) return;
      on.t += dt;
      if (on.t > 90 || Math.hypot(b.me.x - x, b.me.y - y) > 9) {
        on = null;
        b.events.toast('🏁 De raceauto wacht nog op zijn wielen…', 2);
      }
    }
  };
  const flag = {
    x: x - 3.6, y: y + 2.4, reach: 1.4,
    draw(ctx) { text(ctx, '🏁', 0, 0, 1.1); },
    spot: {
      r: 1.7, icon: '🏁', label: 'PITSTOP', when: (b) => !on && !b.ride,
      run(b) {
        on = { t: 0, done: [0, 0, 0, 0] };
        b.events.sound.whistle();
        b.events.toast('🔧 Snel! Draai alle vier de wielen vast!<small>Loop naar een wiel en druk 5 keer op DRAAI.</small>', 3.5);
      }
    }
  };
  return [car, spots, flag];
};

/** A car wash you walk through, from the bottom to the top of its room: water, foam, brushes and wind */
export const carWash = (room) => {
  const zone = (b) => (room.bottom - b.me.y) / room.h; // 0 at the start, 1 at the end
  let from = null; // the zone where you came in
  let foam = 0;
  const n = 5;
  return {
    x: room.cx, y: room.cy, reach: Math.hypot(room.w, room.h) / 2 + 1,
    paint(ctx) {
      const [w, h] = [room.w, room.h];
      ['#bfe6fa', '#ffe3f2', '#dcd6fa', '#fff4c9'].forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(-w / 2, h / 2 - ((i + 1) * h) / 4, w, h / 4);
        text(ctx, ['💦', '🫧', '🌀', '💨'][i], 0, h / 2 - ((i + 0.5) * h) / 4, 1.4);
      });
      ctx.fillStyle = 'rgba(60,70,90,0.35)';
      for (const u of [-w / 2 + 0.55, w / 2 - 0.75]) ctx.fillRect(u, -h / 2, 0.2, h);
    },
    layer: 'floor',
    draw(ctx, b) {
      // The brushes on both sides
      for (let i = 0; i < n; i++) {
        const v = room.h * (0 - 0.02 - i * 0.05);
        for (const s of [-1, 1]) {
          ctx.save();
          ctx.translate(s * (room.w / 2 - 0.75), v);
          ctx.rotate(b.time * 7 * s + i);
          for (let k = 0; k < 8; k++) {
            ctx.rotate(Math.PI / 4);
            slab(ctx, 0, -0.1, 0.72, 0.2, 0.08, k % 2 ? '#3586e8' : '#ff6fae', 0.03);
          }
          ctx.restore();
        }
      }
    },
    over(ctx, b) {
      const h = room.h;
      ctx.strokeStyle = 'rgba(140,210,250,0.85)';
      ctx.lineWidth = 0.07;
      ctx.beginPath();
      for (let i = 0; i < 22; i++) {
        const t = (b.time * 2 + i * 0.37) % 1;
        const v = h / 2 - ((i % 7) / 7) * (h / 4) - 0.4;
        const s = i % 2 ? 1 : -1;
        const u = s * (room.w / 2 - 0.4 - t * room.w * 0.45);
        ctx.moveTo(u, v);
        ctx.lineTo(u - s * 0.35, v + 0.06);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      for (let i = 0; i < 9; i++) {
        const t = (b.time * 1.3 + i * 0.21) % 1;
        const u = ((i % 5) / 4 - 0.5) * (room.w - 1.6);
        ctx.moveTo(u, -h / 4 - t * (h / 4 - 0.8));
        ctx.lineTo(u, -h / 4 - t * (h / 4 - 0.8) - 0.5);
      }
      ctx.stroke();
      if (foam > 0 && b.room) {
        for (let i = 0; i < 9; i++) disc(ctx, b.me.x - room.cx + Math.cos(i * 2.2) * 0.55, b.me.y - room.cy + Math.sin(i * 2.2) * 0.5, 0.2 + (i % 3) * 0.08, `rgba(255,255,255,${0.9 * Math.min(1, foam)})`, 0);
      }
    },
    update(dt, b) {
      if (b.room !== room) {
        from = null;
        foam = Math.max(0, foam - dt * 0.6);
        return;
      }
      const z = zone(b);
      from ??= z;
      if (z < 0.25 && Math.random() < dt * 24) b.burst(b.me.x, b.me.y, { n: 1, color: '#bfe8ff', speed: 2.5, size: 0.3 });
      if (z > 0.25 && z < 0.5) foam = Math.min(1.2, foam + dt * 1.4);
      if (z > 0.5 && z < 0.75) b.me.angle += Math.sin(b.time * 30) * dt * 5;
      if (z > 0.72) foam = Math.max(0, foam - dt * 2), b.push(0, -3.2, dt);
      else b.push(0, -2, dt);
      const part = Math.floor(z * 4);
      if (part !== this.part) b.events.sound[['waterJet', 'splash', 'rumble', 'swish'][Math.max(0, Math.min(3, part))]]();
      this.part = part;
      if (z < 0.93 || from > 0.3) return;
      from = 1;
      foam = 0;
      b.wetPaint = null;
      delete b.outfit.shirt;
      b.burst(b.me.x, b.me.y, { n: 26, icon: '✨', speed: 5 });
      b.events.sound.chime();
      b.events.tally?.count('washes');
      b.events.toast('✨ Schoon, droog en glimmend!<small>Dat was de grote wasbeurt. Je ruikt naar aardbeien.</small>', 3.5);
    }
  };
};

/** A board with horns to try */
export const horns = (x, y) => ({
  x, y, box: [2.2, 0.7], reach: 2,
  paint(ctx) {
    shade(ctx, 2.2, 0.7);
    block(ctx, -1.1, -0.35, 2.2, 0.7, '#ffffff', 0.25, '#e8643a');
    [0, 1, 2, 3].forEach((i) => text(ctx, '📯', -0.75 + i * 0.5, -0.1, 0.42));
  },
  update(dt, b) {
    if (b.act || Math.hypot(b.me.x - x, b.me.y - y) > 2) return;
    b.offer([['🚗', 'TOET', 'horn'], ['🚢', 'SCHIP', 'shipHorn'], ['🚲', 'FIETSBEL', 'bell'], ['🐲', 'DRAAK', 'roar']].map(([icon, label, sound]) => ({
      icon, label,
      run: () => {
        b.events.sound[sound]();
        b.cheer(icon === '🐲' ? '😱' : '🙉', 1.5);
      }
    })));
  }
});

/** The spray booth: a new colour for your clothes */
export const sprayBooth = (x, y) => ({
  x, y, reach: 3, mist: 0, color: '#ffffff',
  paint(ctx) {
    slab(ctx, -1.9, -1.5, 3.8, 3, 0.15, '#e9eef2', 0.08);
    ctx.strokeStyle = 'rgba(90,100,120,0.35)';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    for (let u = -1.6; u < 1.8; u += 0.4) ctx.moveTo(u, -1.4), ctx.lineTo(u, 1.4);
    ctx.stroke();
    plate(ctx, '🎨 SPUITCABINE', 0, -2, '#ffffff', 0.5);
  },
  layer: 'floor',
  update(dt, b) {
    this.mist = Math.max(0, this.mist - dt);
    if (b.act || this.mist > 0.6 || Math.abs(b.me.x - x) > 1.9 || Math.abs(b.me.y - y) > 1.6) return;
    b.offer([['🔴', 'ROOD', '#e8443a'], ['🟢', 'GROEN', '#46b84f'], ['🟣', 'PAARS', '#b05ce8'], ['🟡', 'GOUD', '#ffd23f']].map(([icon, label, color]) => ({
      icon, label, on: b.outfit.shirt === color,
      run: () => {
        this.mist = 1.6;
        this.color = color;
        b.outfit.shirt = color;
        b.events.sound.flames();
        b.burst(x, y, { n: 16, color, speed: 3, size: 0.6 });
      }
    })));
  },
  over(ctx, b) {
    if (this.mist <= 0) return;
    ctx.fillStyle = this.color;
    for (let i = 0; i < 14; i++) {
      ctx.globalAlpha = 0.28 * Math.min(1, this.mist);
      ctx.beginPath();
      ctx.arc(Math.sin(i * 2.3 + b.time * 2) * 1.3, Math.cos(i * 1.7 + b.time * 1.6) * 1, 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
});

/** The board on wheels that mechanics lie on */
export const creeper = (x, y, a = 0) => rideable(x, y, {
  icon: '🛹', a, speed: 1.8, label: 'ROLPLANK', say: 'Een rolplank! Zoef!',
  draw(ctx) {
    ctx.fillStyle = 'rgba(30,15,30,0.2)';
    ctx.fillRect(-0.95, -0.35, 2, 0.9);
    for (const u of [-0.75, 0.75]) for (const v of [-0.42, 0.42]) disc(ctx, u, v, 0.13, INK, 0);
    slab(ctx, -1, -0.42, 2, 0.84, 0.2, '#e8443a', 0.07);
    slab(ctx, -0.95, -0.3, 0.45, 0.6, 0.14, '#2f353f', 0.04);
  }
});

/** What you look for: a golden nut */
export function goldenNut(ctx, t, time) {
  ctx.save();
  ctx.rotate(time * 0.8 + t.x);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos(i * 1.0472) * 0.4, Math.sin(i * 1.0472) * 0.4);
  ctx.closePath();
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
  ctx.lineWidth = 0.06;
  ctx.strokeStyle = INK;
  ctx.stroke();
  disc(ctx, 0, 0, 0.17, '#8a6a1a', 0.05);
  ctx.restore();
}
