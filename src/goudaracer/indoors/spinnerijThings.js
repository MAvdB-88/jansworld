/**
 * What there is to do in the Garenspinnerij (spinnerijPlan.js) and nowhere else: stoking the steam engine and spinning yarn for
 * your own jumper, a show in the theatre, a band with an applause meter, instruments to play, a loop station, a dance floor, a web
 * of red threads, a magician with two cabinets, a white donkey and a cable car through the attic.
 */

import { text, plate } from '../interior.js';
import { FACE } from './floor.js';
import { block } from './walls.js';
import { disc, slab, shade, glow, INK } from './furniture.js';
import { rideable } from './play.js';

const next = (list, last) => list[(list.indexOf(last) + 1) % list.length];
const near = (b, x, y, r) => !b.act && Math.hypot(b.me.x - x, b.me.y - y) < r;
const flat = (x, y, reach, paint, more) => ({ x, y, reach, layer: 'floor', paint, ...more });

function line(ctx, color, width, ...points) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (const p of points) ctx.lineTo(...p);
  ctx.stroke();
}

// ---------- The old factory ----------

const THREADS = ['#e8443a', '#3586e8', '#46b84f', '#b05ce8', '#ff6fae', '#ffd23f'];

/** A spool of yarn, lying upright: what you look for in this building */
export function spool(ctx, t, time = 0) {
  const color = THREADS[Math.round(t.x * 3 + t.y) % THREADS.length];
  ctx.fillStyle = 'rgba(30,15,30,0.3)';
  ctx.beginPath();
  ctx.ellipse(0.06, 0.42, 0.36, 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  slab(ctx, -0.26, -0.3, 0.52, 0.6, 0.1, color, 0.05);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  for (let v = -0.2; v < 0.25; v += 0.1) ctx.moveTo(-0.23, v + 0.04), ctx.lineTo(0.23, v - 0.02);
  ctx.stroke();
  for (const v of [-0.43, 0.27]) slab(ctx, -0.35, v, 0.7, 0.17, 0.06, '#d9a45f', 0.045);
  // The end of the thread waves
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.moveTo(0.25, 0.1);
  ctx.quadraticCurveTo(0.5, 0.1 + Math.sin(time * 4) * 0.12, 0.6, 0.3 + Math.sin(time * 4 + 1) * 0.1);
  ctx.stroke();
}

/** A spool as big as a room, with its thread going up to the ceiling; give it a spin */
export const bigSpool = (x, y) => ({
  x, y, r: 1.35, reach: 2.6, spin: 0.4, turn: 0,
  paint(ctx) {
    disc(ctx, 0.2, 0.3, 1.6, 'rgba(30,15,30,0.25)', 0);
    disc(ctx, 0, 0, 1.6, '#d9a45f', 0.08);
    ctx.strokeStyle = 'rgba(120,70,20,0.35)';
    ctx.lineWidth = 0.05;
    for (const r of [0.6, 1, 1.4]) ctx.beginPath(), ctx.arc(0, 0, r, 0, Math.PI * 2), ctx.stroke();
  },
  update(dt) {
    this.spin += (0.4 - this.spin) * dt * 0.5;
    this.turn += this.spin * dt;
  },
  draw(ctx) {
    disc(ctx, 0, 0, 1.2, '#e8443a', 0.07);
    ctx.save();
    ctx.rotate(this.turn);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) ctx.lineTo(Math.cos(i * 0.35) * (0.4 + i * 0.0085), Math.sin(i * 0.35) * (0.4 + i * 0.0085));
    ctx.stroke();
    disc(ctx, 0, 0, 0.36, '#d9a45f', 0.06);
    disc(ctx, 0.2, 0, 0.07, INK, 0);
    ctx.restore();
  },
  spot: {
    r: 2.7, icon: '🌀', label: 'DRAAI',
    run(b, t) {
      t.spin = Math.min(22, t.spin + 6);
      b.events.sound.swish();
      b.burst(x, y, { n: 8, color: '#e8443a', speed: 4, size: 0.3 });
    }
  }
});

const COAL = 3; // shovels of coal for a full kettle
const STEAM = 75; // seconds that it lasts

/** The steam engine: shovel coal into the kettle and the big wheel turns, which drives the spinning machine */
export const steamEngine = (x, y) => ({
  x, y, boxes: [[-5, -1.5, 3.8, 3], [-1.2, -0.6, 2.6, 1.2], [1.3, -1.9, 3.6, 3.8]], reach: 6, coal: 0, steam: 0, turn: 0, speed: 0.25,
  paint(ctx) {
    ctx.fillStyle = 'rgba(30,15,30,0.25)';
    ctx.fillRect(-4.8, -1.2, 9.8, 3.4);
    // The kettle with its rivets and the chimney
    slab(ctx, -5, -1.5, 3.8, 3, 0.7, '#4b5566', 0.09);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(-4.6, -1.1, 3, 0.35);
    for (let i = 0; i < 9; i++) for (const v of [-1.3, 1.25]) disc(ctx, -4.6 + i * 0.38, v, 0.06, '#c9a24a', 0);
    slab(ctx, -5.05, -0.5, 0.75, 1, 0.12, '#22202c', 0.06);
    disc(ctx, -2, -0.6, 0.5, '#6b7484', 0.08);
    disc(ctx, -2, -0.6, 0.3, INK, 0);
    // The cylinder
    slab(ctx, -1.2, -0.45, 2.6, 0.9, 0.15, '#c9a24a', 0.07);
    slab(ctx, -0.9, -0.62, 0.3, 1.24, 0.05, '#8a6a24', 0.05);
    slab(ctx, 0.7, -0.62, 0.3, 1.24, 0.05, '#8a6a24', 0.05);
  },
  update(dt, b) {
    this.steam = Math.max(0, this.steam - dt);
    const want = this.steam > 0 ? 5 : 0.25;
    this.speed += (want - this.speed) * Math.min(1, dt * 0.9);
    this.turn += this.speed * dt;
    if (this.steam > 0 && b.time - (this.puffed || 0) > 0.3) {
      this.puffed = b.time;
      b.burst(x - 2, y - 0.8, { n: 1, color: 'rgba(240,240,245,0.8)', speed: 1.3, size: 1.1, life: 1.6, fall: -2 });
    }
  },
  draw(ctx, b) {
    const hot = this.steam > 0 ? 0.7 + Math.sin(b.time * 13) * 0.2 : 0.15 + (this.coal / COAL) * 0.45;
    slab(ctx, -4.95, -0.36, 0.5, 0.72, 0.08, `rgba(255,${120 + hot * 70},30,${hot})`, 0);
    // The piston and the rod to the wheel
    const p = Math.cos(this.turn);
    const [cx, cy] = [3.1, 0];
    const [rx, ry] = [cx + Math.cos(this.turn) * 0.8, cy + Math.sin(this.turn) * 0.8];
    slab(ctx, 0.4 + p * 0.5, -0.16, 1.2, 0.32, 0.05, '#dfe4ea', 0.05);
    // The flywheel
    disc(ctx, cx + 0.12, cy + 0.18, 1.9, 'rgba(30,15,30,0.25)', 0);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 1.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 0.36;
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = this.turn + (i * Math.PI) / 3;
      line(ctx, INK, 0.26, [cx, cy], [cx + Math.cos(a) * 1.5, cy + Math.sin(a) * 1.5]);
      line(ctx, '#e0584a', 0.14, [cx, cy], [cx + Math.cos(a) * 1.5, cy + Math.sin(a) * 1.5]);
    }
    disc(ctx, cx, cy, 0.34, '#c9a24a', 0.06);
    line(ctx, INK, 0.28, [1.5 + p * 0.5, 0], [rx, ry]);
    line(ctx, '#dfe4ea', 0.16, [1.5 + p * 0.5, 0], [rx, ry]);
    disc(ctx, rx, ry, 0.16, '#ffd23f', 0.04);
    // How much steam there is
    disc(ctx, -3.3, 0.35, 0.52, '#fffdf6', 0.07);
    const share = this.steam > 0 ? 0.35 + (this.steam / STEAM) * 0.65 : (this.coal / COAL) * 0.3;
    const a = Math.PI * (0.8 + share * 1.4);
    line(ctx, '#e8443a', 0.08, [-3.3, 0.35], [-3.3 + Math.cos(a) * 0.4, 0.35 + Math.sin(a) * 0.4]);
  },
  spot: {
    r: 2.2, dx: -5.4, dy: 0.6, iy: 0, icon: '🪨', label: 'KOLEN', when: (b, t) => t.steam < STEAM - 15,
    run(b, t) {
      t.coal++;
      b.events.sound.bump();
      b.burst(x - 4.8, y, { n: 8, icon: '🔥', speed: 2 });
      if (t.coal < COAL) {
        b.events.toast(`🪨 Schep ${t.coal} van ${COAL}…<small>Meer kolen, dan komt er stoom!</small>`, 1.6);
        return;
      }
      t.coal = 0;
      t.steam = STEAM;
      b.events.tally?.count('steam');
      b.events.sound.shipHorn();
      b.events.toast('🚂 Stoom! Het grote wiel draait!<small>Nu werkt de spinmachine. Kies daar een kleur.</small>', 3.5);
    }
  }
});

const YARN = [['🔴', 'ROOD', '#e8443a', 'rode'], ['🔵', 'BLAUW', '#2f6fd0', 'blauwe'], ['🟢', 'GROEN', '#2f9f4a', 'groene'], ['🟣', 'PAARS', '#8e4fd0', 'paarse'], ['🩷', 'ROZE', '#ff6fae', 'roze']];

/** The spinning machine: with steam it makes thread in the colour you choose, and at the end you get a jumper of it */
export const spinningMachine = (x, y, w, engine) => ({
  x, y, box: [w, 1.8], reach: w / 2 + 1.5, run: null, ready: null, turn: 0,
  paint(ctx) {
    shade(ctx, w, 1.8);
    slab(ctx, -w / 2, -0.9, w, 1.8, 0.12, '#2f7f63', 0.09);
    slab(ctx, -w / 2 + 0.15, -0.35, w - 0.3, 0.5, 0.05, '#e2b878', 0.04);
    ctx.fillStyle = '#c9a24a';
    for (let u = -w / 2 + 0.3; u < w / 2 - 0.2; u += 1.5) ctx.fillRect(u, 0.62, 0.9, 0.16);
  },
  update(dt, b) {
    this.turn += dt * engine.speed * 2.4;
    const r = this.run;
    if (r) {
      r.t += dt / 6;
      if (b.time - (this.tick || 0) > 0.42) {
        this.tick = b.time;
        b.events.sound.snap();
      }
      if (r.t < 1) return;
      this.run = null;
      this.ready = r;
      b.events.sound.ding();
      b.events.toast('🧶 Je garen is klaar, en er is meteen een trui van gebreid!<small>Haal hem op aan het einde van de machine.</small>', 3);
      return;
    }
    if (this.ready || Math.abs(b.me.x - x) > w / 2 + 0.8 || Math.abs(b.me.y - y) > 2.6 || b.act) return;
    if (engine.steam <= 0) {
      if (!this.told || b.time - this.told > 12) b.events.toast('🧵 De spinmachine staat stil.<small>Gooi eerst kolen in de stoommachine!</small>', 3);
      this.told = b.time;
      return;
    }
    b.offer(YARN.map(([icon, label, color, name]) => ({ icon, label, run: () => {
      this.run = { t: 0, color, name };
      b.events.sound.rumble();
    } })));
  },
  draw(ctx, b) {
    const color = this.run?.color || this.ready?.color;
    const n = Math.floor(w / 0.75);
    for (let i = 0; i < n; i++) {
      const u = -w / 2 + ((i + 0.5) * w) / n;
      const share = this.run ? Math.max(0, Math.min(1, this.run.t * n - i)) : this.ready ? 1 : 0;
      const a = this.turn + i;
      line(ctx, share ? color : '#fff6e2', 0.04, [u, -0.72], [u + Math.sin(a) * 0.07, 0.3]);
      disc(ctx, u, -0.68, 0.2, '#fff6e2', 0.04);
      disc(ctx, u, 0.35, 0.24, '#d9a45f', 0.04);
      disc(ctx, u, 0.35, 0.1 + share * 0.12, share ? color : '#fff6e2', 0.02);
      line(ctx, 'rgba(42,34,48,0.6)', 0.04, [u, 0.35], [u + Math.cos(a) * 0.2, 0.35 + Math.sin(a) * 0.2]);
    }
    if (!this.ready) return;
    const [u, v] = [w / 2 - 0.5, 1.5 - Math.abs(Math.sin(b.time * 3)) * 0.12];
    jumper(ctx, u, v, this.ready.color);
  },
  spot: {
    r: 2.2, dx: w / 2 - 0.5, dy: 1.6, iy: 1.1, icon: '🧶', label: 'TRUI AAN', when: (b, t) => !!t.ready,
    run(b, t) {
      const { color, name } = t.ready;
      t.ready = null;
      b.outfit.shirt = color;
      b.events.tally?.count('jumpers');
      b.events.sound.fanfare();
      b.burst(b.me.x, b.me.y, { n: 16, color, speed: 3 });
      if (!t.paid) b.events.earn(2);
      b.events.toast(`🧶 Jouw eigen ${name} trui!${t.paid ? '' : '<small>+2 draken 🐉</small>'}`, 3);
      t.paid = true;
    }
  }
});

function jumper(ctx, u, v, color) {
  ctx.save();
  ctx.translate(u, v);
  ctx.beginPath();
  [[-0.2, -0.4], [0.2, -0.4], [0.62, -0.1], [0.45, 0.16], [0.28, 0.02], [0.28, 0.45], [-0.28, 0.45], [-0.28, 0.02], [-0.45, 0.16], [-0.62, -0.1]].forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.06;
  ctx.strokeStyle = INK;
  ctx.stroke();
  line(ctx, 'rgba(255,255,255,0.7)', 0.07, [-0.26, 0.18], [0.26, 0.18]);
  ctx.restore();
}

/** An iron column that holds up the floor above, blue as in the real building */
export const column = (x, y, color = '#2f6fb0') => ({
  x, y, r: 0.24, reach: 0.7,
  paint(ctx) {
    disc(ctx, 0.1, 0.16, 0.34, 'rgba(30,15,30,0.25)', 0);
    disc(ctx, 0, 0, 0.32, color, 0.07);
    disc(ctx, -0.04, -0.05, 0.15, 'rgba(255,255,255,0.35)', 0);
  }
});

/** The word THEATER in red letters above each other, as on the wall of the real building */
export const theatreSign = (x, y) => flat(x, y, 4.5, (ctx) => {
  slab(ctx, -0.55, -3.9, 1.1, 7.8, 0.12, '#c92c2c', 0.08);
  [...'THEATER'].forEach((c, i) => text(ctx, c, 0, -3.3 + i * 1.1, 0.85, '#ffffff'));
}, { layer: 'top' });

/** Crates that go up and down on the hoist */
export const hoist = (x, y) => ({
  x, y, box: [2.6, 2.2], reach: 2.4,
  paint(ctx) {
    slab(ctx, -1.4, -1.2, 2.8, 2.4, 0.1, '#ffd23f', 0.08);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-1.3, -1.1, 2.6, 2.2);
    ctx.clip();
    for (let u = -3; u < 3; u += 0.8) line(ctx, INK, 0.28, [u, 1.3], [u + 2.4, -1.3]);
    ctx.restore();
    slab(ctx, -1.05, -0.85, 2.1, 1.7, 0.05, '#7b8494', 0.05);
  },
  draw(ctx, b) {
    const up = (Math.sin(b.time * 0.5) + 1) / 2;
    const s = 0.8 + up * 0.5;
    ctx.fillStyle = 'rgba(30,15,30,0.3)';
    ctx.fillRect(-0.6 + up * 0.5, -0.5 + up * 0.7, 1.3, 1.1);
    slab(ctx, -0.6 * s, -0.5 * s, 1.2 * s, s, 0.05, '#c98f52', 0.06);
    text(ctx, '🎸', 0, 0, 0.6 * s);
    for (const v of [-0.5, 0.5]) line(ctx, INK, 0.05, [v * s, -0.5 * s], [0, -1.3 * s]);
  }
});

// ---------- The theatre ----------

const SCENES = [
  ['🌳', 'BOS', ['#7fc6e8', '#4f9a4a'], ['🌳', '🌲', '🦌', '🌳', '🦊', '🌲']], ['🌊', 'ZEE', ['#8fd6f5', '#1f6fb0'], ['⛵', '🐳', '🌅', '🐬', '🏝️', '🐙']],
  ['🏰', 'KASTEEL', ['#ffb58a', '#8a5fb0'], ['🏰', '🐉', '🌙', '🦇', '🏰', '👸']], ['🚀', 'RUIMTE', ['#1a1440', '#4a2a7a'], ['🪐', '🚀', '⭐', '👽', '🌍', '✨']]
];
const TRICKS = [
  ['🎤', 'ZING', '🎵', (s) => [0, 4, 7, 12].forEach((n, i) => s.note(64 + n, i * 0.13, 0.25, 0.2))], ['🕺', 'DANS', '💃', (s) => [0, 1, 2, 3].forEach((i) => s.note(52 + (i % 2) * 7, i * 0.12, 0.12, 0.3))],
  ['🤸', 'SALTO', '💫', (s) => s.boing()], ['🤪', 'GEK DOEN', '😂', (s) => s.robot()]
];
const SHOW = 8; // tricks in a show

/**
 * The stage of the theatre: the curtain, the cloth at the back on which the scene is projected, and you in the spotlight.
 * x, y: the middle of the front edge; w, h: the size of the stage. The room gets its light from here.
 */
export function theatreStage(room, x, y, w, h) {
  const show = { on: false, tricks: 0, joy: 0, last: null, scene: SCENES[0], curtain: 1, want: 1, dark: 0, wait: 0, turn: 0 };
  room.dark = () => show.dark;
  room.lights = (b) => (show.on ? [[b.me.x, b.me.y, 3.2, 'rgba(255,240,170,0.35)'], [x, y - h + 1.2, w * 0.42, 'rgba(160,200,255,0.12)']] : []);
  const onStage = (b) => b.room === room && Math.abs(b.me.x - x) < w / 2 && b.me.y < y && b.me.y > y - h;
  const floor = flat(x, y - h / 2, Math.hypot(w, h) / 2 + 1, (ctx) => {
    ctx.fillStyle = 'rgba(30,15,30,0.35)';
    ctx.fillRect(-w / 2, h / 2, w, 0.35);
    ctx.fillStyle = '#6b4a34';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let v = -h / 2; v < h / 2; v += 0.55) ctx.fillRect(-w / 2, v, w, 0.04);
    ctx.fillStyle = INK;
    ctx.fillRect(-w / 2, h / 2 - 0.12, w, 0.12);
    for (let i = 0; i < 12; i++) disc(ctx, -w / 2 + ((i + 0.5) * w) / 12, h / 2 + 0.02, 0.13, '#ffe98a', 0.03);
  });
  const cloth = {
    x, y: y - h + 1.45, box: [w, 2.5], reach: w / 2 + 1,
    draw(ctx, b) {
      const [, , [top, bottom], icons] = show.scene;
      slab(ctx, -w / 2 + 0.1, -1.4, w - 0.2, 2.7, 0.04, '#ffffff', 0.07);
      const g = ctx.createLinearGradient(0, -1.3, 0, 1.2);
      g.addColorStop(0, top);
      g.addColorStop(1, bottom);
      ctx.fillStyle = g;
      ctx.fillRect(-w / 2 + 0.2, -1.32, w - 0.4, 2.5);
      icons.forEach((icon, i) => text(ctx, icon, -w / 2 + ((i + 0.5) * w) / icons.length + Math.sin(b.time * 0.8 + i * 2) * 0.12, (i % 2 ? -0.35 : 0.4) + Math.cos(b.time + i) * 0.06, 1.25));
    }
  };
  const curtain = {
    x, y, reach: w / 2 + 2,
    update(dt, b) {
      show.curtain += Math.sign(show.want - show.curtain) * Math.min(Math.abs(show.want - show.curtain), dt * 0.9);
      const dark = show.on ? 0.72 : 0;
      show.dark += Math.sign(dark - show.dark) * Math.min(Math.abs(dark - show.dark), dt * 0.8);
      show.wait = Math.max(0, show.wait - dt);
      show.turn = Math.max(0, show.turn - dt);
      if (!show.on) return;
      if (b.room !== room) {
        stop();
        return;
      }
      if (show.turn > 0) b.me.angle += dt * 14;
      if (!onStage(b) || show.curtain < 0.9) return;
      if (show.tricks >= SHOW) {
        b.offer([{ icon: '🙇', label: 'BUIG!', on: true, run: () => bow(b) }]);
        return;
      }
      b.offer(TRICKS.map((t) => ({ icon: t[0], label: t[1], run: () => trick(b, t) })));
    },
    over(ctx, b) {
      // The curtain is open at the sides; it closes when a show begins
      const half = w / 2 + 0.3;
      const open = 0.75 + (half - 0.75) * (1 - show.curtain);
      for (const s of [-1, 1]) {
        const folds = 6;
        for (let i = 0; i < folds; i++) {
          const u = s * (half - ((i + 0.5) * open) / folds);
          slab(ctx, u - open / folds / 2 - 0.03, -2.2 + Math.sin(b.time * 1.4 + i) * 0.03, open / folds + 0.06, 2.5, 0.12, i % 2 ? '#a81f35' : '#c92c46', 0.05);
        }
      }
      ctx.globalAlpha = Math.abs(b.me.x - x) < half && Math.abs(b.me.y - y + 2.4) < 1.2 ? 0.3 : 1; // so that you can see yourself
      slab(ctx, -half, -2.75, half * 2, 0.7, 0.1, '#8e1f33', 0.07);
      for (let u = -half + 0.5; u < half; u += 0.8) disc(ctx, u, -2.06, 0.16, '#ffd23f', 0.03);
      ctx.globalAlpha = 1;
      if (!show.on) return;
      // The applause meter
      slab(ctx, -3, 0.6, 6, 0.6, 0.3, '#ffffff', 0.07);
      slab(ctx, -2.9, 0.7, Math.max(0.4, 5.8 * Math.min(1, show.joy)), 0.4, 0.2, show.joy >= 1 ? '#46b84f' : '#ffb52e', 0);
      text(ctx, '👏', -3.4, 0.9, 0.8);
      text(ctx, `${Math.min(show.tricks, SHOW)}/${SHOW}`, 0, 0.92, 0.42);
    },
    spot: {
      r: 2.6, dy: -h * 0.4, icon: '🎭', label: 'OPTREDEN', when: () => !show.on,
      run(b) {
        Object.assign(show, { on: true, tricks: 0, joy: 0, last: null, curtain: 0, want: 1, wait: 0.6 });
        b.ride?.off(b);
        Object.assign(b.me, { x, y: y - h * 0.4, angle: Math.PI / 2, speed: 0 });
        b.events.sound.drum('crash');
        b.events.toast('🎭 Het doek gaat open… de zaal zit vol!<small>Doe acht trucs. Steeds iets anders: dat vindt het publiek het leukst!</small>', 4);
      }
    }
  };
  const stop = () => Object.assign(show, { on: false, want: 1, turn: 0 });
  const trick = (b, t) => {
    if (show.wait > 0) return;
    show.wait = 0.55;
    show.tricks++;
    const fresh = t !== show.last;
    show.joy += fresh ? 0.145 : 0.05;
    show.last = t;
    t[3](b.events.sound);
    if (t[1] === 'SALTO') b.jump(0.7, 1.6);
    if (t[1] !== 'ZING') show.turn = 0.5;
    b.burst(b.me.x, b.me.y, { n: 8, icon: t[2], speed: 3 });
    b.cheer(fresh ? '👏' : '🥱', 0.9);
  };
  const bow = (b) => {
    const n = show.joy >= 1 ? 3 : 1;
    stop();
    b.events.earn(n);
    b.events.tally?.count('stageshows');
    b.events.sound.cheer();
    b.events.sound.fanfare();
    b.cheer('🎉', 5);
    for (let i = 0; i < 5; i++) b.burst(x + (Math.random() - 0.5) * w * 0.8, y - 1.5, { n: 6, icon: i % 2 ? '💐' : '🌹', speed: 3, life: 1.6 });
    b.events.toast(`💐 ${n > 1 ? 'Een staande ovatie! Bravo, bravo!' : 'Applaus! Volgende keer nog meer verschillende trucs?'}<small>+${n} ${n > 1 ? 'draken' : 'draak'} 🐉</small>`, 4);
  };
  return { floor, cloth, curtain, show };
}

/** Where the technician sits: here you choose what is on the big cloth */
export const controlDesk = (x, y, show) => ({
  x, y, box: [2.4, 0.9], reach: 1.8,
  paint(ctx) {
    shade(ctx, 2.4, 0.9);
    block(ctx, -1.2, -0.45, 2.4, 0.9, '#3a3542', 0.14);
    for (let i = 0; i < 7; i++) {
      line(ctx, '#8a8498', 0.04, [-0.98 + i * 0.2, -0.3], [-0.98 + i * 0.2, 0.18]);
      ctx.fillStyle = THREADS[i % 6];
      ctx.fillRect(-1.04 + i * 0.2, -0.18 + ((i * 0.37) % 0.3), 0.12, 0.09);
    }
    slab(ctx, 0.45, -0.36, 0.62, 0.5, 0.04, '#5fc6ee', 0.04);
  },
  update(dt, b) {
    if (!near(b, x, y, 2)) return;
    b.offer(SCENES.map((s) => ({ icon: s[0], label: s[1], on: s === show.scene, run: () => {
      show.scene = s;
      b.events.sound.zap();
    } })));
  }
});

// ---------- Making music ----------

/** The melody instruments; every press gives the next note: { icon, label, say, notes, way: 'note' or 'drum' } */
export const instrument = (x, y, look) => ({
  x, y, r: look.solid ?? 0.5, reach: 1.6, i: 0, hit: 0,
  paint(ctx) {
    ctx.fillStyle = 'rgba(30,15,30,0.22)';
    ctx.beginPath();
    ctx.ellipse(0.1, 0.4, 0.65, 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    look.paint?.(ctx);
  },
  update(dt) {
    this.hit = Math.max(0, this.hit - dt * 3);
  },
  draw(ctx, b) {
    if (look.paint) return;
    ctx.rotate(Math.sin(b.time * 40) * 0.09 * this.hit);
    text(ctx, look.icon, 0, 0, (look.size || 1.3) * (1 + this.hit * 0.15));
  },
  spot: {
    r: 1.8, icon: look.button || look.icon, label: look.label || 'SPEEL',
    run(b, t) {
      const n = look.notes[t.i++ % look.notes.length];
      t.hit = 1;
      if (typeof n === 'string') b.events.sound.drum(n);
      else [n].flat().forEach((m, i) => b.events.sound.note(m, i * (look.roll || 0), look.long || 0.5, 0.22));
      b.burst(x, y - 0.4, { n: 3, icon: next(['🎵', '🎶'], null), speed: 2, size: 0.6 });
    }
  }
});

/** A big gong that keeps shaking for a while */
export const gong = (x, y) => ({
  x, y, box: [2.2, 0.6], reach: 2.2, hit: 0,
  paint(ctx) {
    shade(ctx, 2.2, 0.6);
    slab(ctx, -1.15, -1.5, 0.18, 1.8, 0.05, '#7a3a2a', 0.05);
    slab(ctx, 0.97, -1.5, 0.18, 1.8, 0.05, '#7a3a2a', 0.05);
    slab(ctx, -1.25, -1.6, 2.5, 0.2, 0.05, '#7a3a2a', 0.05);
  },
  update(dt, b) {
    this.hit = Math.max(0, this.hit - dt * 0.5);
    b.shake = this.hit > 0.6 ? this.hit * 0.03 : 0;
  },
  draw(ctx, b) {
    const s = Math.sin(b.time * 45) * this.hit * 0.07;
    disc(ctx, s, -0.55, 0.82, '#e3b13f', 0.07);
    disc(ctx, s, -0.55, 0.55, '#f0c65a', 0.03);
    disc(ctx, s, -0.55, 0.2, '#c98f2a', 0.03);
  },
  spot: {
    r: 2.1, icon: '🔨', label: 'GONG!',
    run(b, t) {
      t.hit = 1;
      b.events.sound.drum('crash');
      [38, 45, 50].forEach((n) => b.events.sound.note(n, 0, 2.4, 0.3));
      b.burst(x, y - 0.6, { n: 12, icon: '💥', speed: 4 });
    }
  }
});

const LOOPS = [
  ['🥁', 'BEAT', (s, i) => (i % 4 === 0 ? s.drum('kick') : i % 4 === 2 ? s.drum('snare') : s.drum('hat'))],
  ['🎸', 'BAS', (s, i) => i % 2 === 0 && s.note([40, 40, 43, 45, 40, 40, 47, 45][i / 2], 0, 0.3, 0.32)],
  ['🎹', 'PIANO', (s, i) => i % 4 === 1 && [[64, 67, 71], [64, 67, 72], [62, 67, 71], [64, 69, 72]][(i - 1) / 4].forEach((n) => s.note(n, 0, 0.35, 0.09))],
  ['🎺', 'TOETER', (s, i) => { const n = [76, 0, 79, 0, 76, 74, 0, 71, 0, 74, 0, 76, 0, 0, 71, 0][i]; if (n) s.note(n, 0, 0.22, 0.15); }],
  ['👏', 'KLAP', (s, i) => i % 8 === 4 && [0, 0.04].forEach((d) => s.stick(d))]
];
const BEAT = 0.17; // seconds per step, sixteen in a round

/** Make your own song by switching parts on and off; it goes on as long as you are near */
export const loopStation = (x, y) => ({
  x, y, box: [3, 1.1], reach: 2.4, on: new Set(), t: 0, step: 0, lit: 0,
  paint(ctx) {
    shade(ctx, 3, 1.1);
    block(ctx, -1.5, -0.55, 3, 1.1, '#2d2a3a', 0.16);
    disc(ctx, -1, -0.08, 0.34, '#4a4658', 0.04);
    disc(ctx, 1, -0.08, 0.34, '#4a4658', 0.04);
  },
  update(dt, b) {
    this.lit = Math.max(0, this.lit - dt * 5);
    const d = Math.hypot(b.me.x - x, b.me.y - y);
    if (d > 13) this.on.clear();
    if (this.on.size) {
      this.t += dt;
      if (this.t > BEAT) {
        this.t = Math.min(this.t - BEAT, BEAT);
        this.step = (this.step + 1) % 16;
        for (const l of this.on) l[2](b.events.sound, this.step);
        if (this.step % 4 === 0) {
          this.lit = 1;
          b.burst(x + (Math.random() - 0.5) * 2, y - 0.4, { n: 1, icon: '🎵', speed: 2, size: 0.6 });
        }
      }
    }
    if (b.act || d > 2.6) return;
    b.offer(LOOPS.map((l) => ({ icon: l[0], label: l[1], on: this.on.has(l), run: () => {
      if (!this.on.delete(l)) this.on.add(l);
      if (this.on.size < LOOPS.length) return;
      b.cheer('🕺', 6);
      if (this.paid) return;
      this.paid = true;
      b.events.earn(2);
      b.events.toast('🎧 Alles speelt tegelijk: jij bent een echte producer!<small>+2 draken 🐉</small>', 3.5);
    } })));
  },
  draw(ctx, b) {
    for (const s of [-1, 1]) line(ctx, '#ffd23f', 0.07, [s, -0.08], [s + Math.cos(this.on.size ? b.time * 5 : 1) * 0.28, -0.08 + Math.sin(this.on.size ? b.time * 5 : 1) * 0.28]);
    for (let i = 0; i < 16; i++) disc(ctx, -0.52 + (i % 8) * 0.15, -0.2 + Math.floor(i / 8) * 0.22, 0.06, this.on.size && i === this.step ? '#5dff7a' : '#6b6478', 0);
    if (this.lit > 0) glow(ctx, 0, 0, 1.8 * this.lit, b.time, '255,120,220');
  }
});

const PARTS = [['🎸', 'GITAAR', [64, 67, 69, 67]], ['🎹', 'TOETSEN', [72, 76, 79, 84]], ['🥁', 'DRUMS', ['kick', 'snare', 'tom1', 'crash']], ['🎤', 'ZANG', [69, 72, 71, 67]]];

/** The podium of StudioGonz: play along with the band until the meter is full */
export const bandStage = (x, y, w, h) => ({
  x, y, reach: Math.hypot(w, h) / 2 + 1, layer: 'floor', joy: 0, last: null, i: 0, fire: 0,
  paint(ctx) {
    ctx.fillStyle = 'rgba(30,15,30,0.35)';
    ctx.fillRect(-w / 2 + 0.15, -h / 2 + 0.3, w, h);
    block(ctx, -w / 2, -h / 2, w, h, '#4a3a5c', 0.3, '#22202c');
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (let u = -w / 2 + 0.6; u < w / 2; u += 1.2) ctx.fillRect(u, -h / 2 + 0.05, 0.5, h - 0.4);
    // Drums
    for (const [u, v, r, c] of [[0, -h / 2 + 1.5, 0.55, '#e8443a'], [-0.75, -h / 2 + 1.1, 0.36, '#ffffff'], [0.75, -h / 2 + 1.1, 0.36, '#ffffff'], [-1.2, -h / 2 + 1.7, 0.4, '#ffd23f'], [1.2, -h / 2 + 1.7, 0.4, '#ffd23f']]) disc(ctx, u, v, r, c, 0.06);
  },
  update(dt, b) {
    this.joy = Math.max(0, this.joy - dt * 0.045);
    if (this.fire > 0) {
      this.fire -= dt;
      if (b.time - (this.shot || 0) > 0.25) {
        this.shot = b.time;
        b.burst(x + (Math.random() - 0.5) * w, y + h / 2 - 0.4, { n: 7, color: next(THREADS, THREADS[Math.floor(b.time * 4) % 6]), speed: 4, fall: 4 });
      }
    }
    if (b.act || Math.abs(b.me.x - x) > w / 2 || Math.abs(b.me.y - y) > h / 2) return;
    b.offer(PARTS.map((p) => ({ icon: p[0], label: p[1], run: () => {
      const n = p[2][this.i++ % 4];
      if (typeof n === 'string') b.events.sound.drum(n);
      else b.events.sound.note(n, 0, 0.35, 0.25);
      this.joy += p === this.last ? 0.015 : 0.042;
      this.last = p;
      b.burst(b.me.x, b.me.y, { n: 3, icon: p[0], speed: 3 });
      b.cheer('🙌', 0.7);
      if (this.joy < 1) return;
      this.joy = 0;
      this.fire = 5;
      b.cheer('🤩', 6);
      b.events.sound.cheer();
      b.events.tally?.count('gigs');
      b.events.earn(this.paid ? 1 : 3);
      b.events.toast(`🎆 De zaal gaat uit zijn dak!<small>+${this.paid ? '1 draak' : '3 draken'} 🐉</small>`, 3.5);
      this.paid = true;
    } })));
  },
  draw(ctx, b) {
    for (let i = 0; i < 5; i++) {
      const u = -w / 2 + ((i + 0.5) * w) / 5;
      const a = Math.PI / 2 + Math.sin(b.time * (1.2 + i * 0.2) + i) * 0.5;
      const g = ctx.createLinearGradient(u, -h / 2, u + Math.cos(a) * 5, -h / 2 + Math.sin(a) * 5);
      g.addColorStop(0, 'rgba(255,255,255,0.32)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(u, -h / 2);
      ctx.lineTo(u + Math.cos(a - 0.16) * 5, -h / 2 + Math.sin(a - 0.16) * 5);
      ctx.lineTo(u + Math.cos(a + 0.16) * 5, -h / 2 + Math.sin(a + 0.16) * 5);
      ctx.fill();
      disc(ctx, u, -h / 2, 0.2, THREADS[i], 0.04);
    }
  },
  over(ctx) {
    if (this.joy < 0.03) return;
    slab(ctx, -3, -h / 2 - 0.9, 6, 0.6, 0.3, '#ffffff', 0.07);
    slab(ctx, -2.9, -h / 2 - 0.8, Math.max(0.4, 5.8 * Math.min(1, this.joy)), 0.4, 0.2, '#ff6fae', 0);
    text(ctx, '🙌', -3.4, -h / 2 - 0.6, 0.8);
  }
});

const SONGS = [
  ['🔔', 'VADER JACOB', [[60, 62, 64, 60, 60, 62, 64, 60, 64, 65, 67, 0, 64, 65, 67, 0]]], ['⭐', 'STERRETJE', [[60, 60, 67, 67, 69, 69, 67, 0, 65, 65, 64, 64, 62, 62, 60, 0]]],
  ['🎉', 'FEEST', [[64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62, 0]]]
];

/** An old music box that plays a song while everybody dances */
export const jukebox = (x, y) => ({
  x, y, box: [1.7, 1], reach: 2, song: null, i: 0, t: 0,
  paint(ctx) {
    shade(ctx, 1.7, 1);
    slab(ctx, -0.85, -0.7, 1.7, 1.2, 0.5, '#c8443a', 0.08);
    slab(ctx, -0.62, -0.52, 1.24, 0.5, 0.2, '#ffe98a', 0.05);
    ctx.fillStyle = '#ffd23f';
    for (let i = 0; i < 5; i++) ctx.fillRect(-0.55 + i * 0.24, 0.12, 0.14, 0.24);
  },
  update(dt, b) {
    if (this.song) {
      this.t += dt;
      if (this.t > 0.27) {
        this.t = 0;
        const n = this.song[2][0][this.i % 16];
        if (n) b.events.sound.note(n + 12, 0, 0.3, 0.16), b.events.sound.note(n - 12, 0, 0.2, 0.12);
        if (this.i % 2 === 0) b.events.sound.drum('hat');
        if (++this.i >= 32) this.song = null;
      }
    }
    if (!near(b, x, y, 2.3)) return;
    b.offer(SONGS.map((s) => ({ icon: s[0], label: s[1], on: this.song === s, run: () => {
      Object.assign(this, { song: s, i: 0, t: 0 });
      b.cheer('🎶', 8);
    } })));
  },
  draw(ctx, b) {
    for (let i = 0; i < 6; i++) disc(ctx, -0.72 + i * 0.29, -0.62 + Math.abs(i - 2.5) * 0.05, 0.08, this.song && Math.floor(b.time * 6 + i) % 2 ? '#ffffff' : THREADS[i], 0.02);
  }
});

const TUNE = [60, 62, 64, 60, 60, 62, 64, 60, 64, 65, 67, 64, 65, 67, 72, 76];

/** A floor of coloured tiles: step on the one that lights up, before it goes out */
export const danceFloor = (x, y, cols, rows, size = 1.5) => ({
  x, y, reach: (Math.max(cols, rows) * size) / 2 + 1.5, layer: 'floor', lit: new Array(cols * rows).fill(0), game: null, last: -1,
  paint(ctx) {
    slab(ctx, (-cols * size) / 2 - 0.15, (-rows * size) / 2 - 0.15, cols * size + 0.3, rows * size + 0.3, 0.15, INK, 0);
  },
  at: (i) => [((i % cols) + 0.5 - cols / 2) * size, (Math.floor(i / cols) + 0.5 - rows / 2) * size],
  under(b) {
    const u = Math.floor((b.me.x - x) / size + cols / 2);
    const v = Math.floor((b.me.y - y) / size + rows / 2);
    return u < 0 || v < 0 || u >= cols || v >= rows ? -1 : v * cols + u;
  },
  pick(from) {
    for (;;) {
      const i = Math.floor(Math.random() * cols * rows);
      const [a, c] = [this.at(i), this.at(Math.max(0, from))];
      const d = Math.hypot(a[0] - c[0], a[1] - c[1]) / size;
      if (d > 0.9 && d < 3.3) return i;
    }
  },
  update(dt, b) {
    this.lit = this.lit.map((v) => Math.max(0, v - dt * 1.8));
    const here = b.act ? -1 : this.under(b);
    const g = this.game;
    if (here !== this.last && here >= 0) {
      this.lit[here] = 1;
      if (!g) b.events.sound.note([60, 62, 64, 67, 69][here % 5] + 12 * (here % 2), 0, 0.4, 0.14);
    }
    this.last = here;
    if (!g) return;
    g.t += dt;
    if (here === g.goal) {
      b.events.sound.note(TUNE[g.n] + 12, 0, 0.5, 0.26);
      b.burst(b.me.x, b.me.y, { n: 6, icon: '✨', speed: 3 });
      g.n++;
      if (g.n >= TUNE.length) {
        this.game = null;
        const n = g.miss ? 2 : 3;
        b.events.earn(n);
        b.events.tally?.count('dances');
        b.events.sound.fanfare();
        b.cheer('💃', 5);
        b.events.toast(`🕺 Wat een danser!${g.miss ? '' : ' Zonder één fout!'}<small>+${n} draken 🐉</small>`, 3.5);
        return;
      }
      Object.assign(g, { goal: this.pick(here), t: 0 });
    } else if (g.t > 2.6 - g.n * 0.06) {
      g.miss++;
      b.events.sound.bump();
      if (g.miss > 3) {
        this.game = null;
        b.events.sound.sad();
        b.events.toast(`🕺 Uit de maat! Je danste ${g.n} van de ${TUNE.length} passen.<small>Probeer het nog eens.</small>`, 3);
        return;
      }
      Object.assign(g, { goal: this.pick(here), t: 0 });
    }
  },
  draw(ctx, b) {
    const s = size / 2 - 0.05;
    for (let i = 0; i < cols * rows; i++) {
      const [u, v] = this.at(i);
      const color = THREADS[(i + Math.floor(i / cols)) % THREADS.length];
      ctx.globalAlpha = this.game ? 0.22 + this.lit[i] * 0.4 : 0.42 + this.lit[i] * 0.58;
      ctx.fillStyle = color;
      ctx.fillRect(u - s, v - s, s * 2, s * 2);
    }
    ctx.globalAlpha = 1;
    const g = this.game;
    if (!g) return;
    const [u, v] = this.at(g.goal);
    slab(ctx, u - s, v - s, s * 2, s * 2, 0.1, '#ffffff', 0.08);
    const left = Math.max(0, 1 - g.t / (2.6 - g.n * 0.06));
    disc(ctx, u, v, s * left, '#ffd23f', 0.04);
    text(ctx, '👣', u, v, 0.8 + Math.sin(b.time * 9) * 0.08);
  },
  over(ctx) {
    if (this.game) plate(ctx, `🕺 ${this.game.n} / ${TUNE.length}   ${'💔'.repeat(this.game.miss)}`, 0, (-rows * size) / 2 - 0.8, '#ffd23f', 0.6);
  },
  spot: {
    r: 2.2, icon: '🕺', label: 'DANSEN', when: (b, t) => !t.game,
    run(b, t) {
      t.game = { n: 0, miss: 0, t: -0.8, goal: t.pick(t.under(b)) };
      b.events.sound.stick(0);
      b.events.sound.stick(0.25);
      b.events.toast('👣 Loop naar de witte tegel voordat het geel weg is!', 3);
    }
  }
});

// ---------- The web of threads ----------

/**
 * A room full of red threads, from left to right; when you touch one a bell rings and you are back at the start. threads:
 * { x, kind: 'blink' (goes on and off), 'gate' (its opening moves up and down) or 'spin' (turns around), more }
 */
export function yarnWeb(room, threads, { seconds = 60 } = {}) {
  const top = room.y + FACE + 0.35;
  const bottom = room.bottom - 0.3;
  const start = { x: room.x + 1.6, y: (top + bottom) / 2 };
  const end = { x: room.right - 1.8, y: (top + bottom) / 2 };
  const all = threads.map((t, i) => ({ p: i * 1.3, pace: 1, ...t, x: room.x + t.x, y: (top + bottom) / 2 + (t.y || 0) }));
  /** The pieces of a thread at this time: [x0, y0, x1, y1] and whether they are tight */
  const pieces = (t, time) => {
    if (t.kind === 'blink') return [[[t.x, top, t.x, bottom]], Math.sin(time * 2 * t.pace + t.p) > -0.15];
    if (t.kind === 'gate') {
      const c = (top + bottom) / 2 + Math.sin(time * 1.1 * t.pace + t.p) * ((bottom - top) / 2 - 1.5);
      return [[[t.x, top, t.x, c - 1.35], [t.x, c + 1.35, t.x, bottom]], true];
    }
    const a = time * 0.9 * t.pace + t.p;
    const r = t.r || 3;
    return [[[t.x - Math.cos(a) * r, t.y - Math.sin(a) * r, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r]], true];
  };
  const touches = ([x0, y0, x1, y1], x, y) => {
    const [dx, dy] = [x1 - x0, y1 - y0];
    const k = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - x0 - k * dx, y - y0 - k * dy) < 0.42;
  };
  return {
    x: start.x, y: start.y, reach: Math.hypot(room.w, room.h), on: null,
    paint(ctx) {
      slab(ctx, -1.1, -1.4, 2.2, 2.8, 0.2, '#46b84f', 0.07);
      text(ctx, 'START', 0, 0.9, 0.5, '#ffffff');
      slab(ctx, end.x - start.x - 1.1, -1.4, 2.2, 2.8, 0.2, '#ffd23f', 0.07);
    },
    update(dt, b) {
      const g = this.on;
      if (!g) return;
      if (b.room !== room) {
        this.on = null;
        return;
      }
      g.t += dt;
      const { me } = b;
      if (Math.hypot(me.x - end.x, me.y - end.y) < 1.2) {
        this.on = null;
        const n = g.hits === 0 ? 5 : g.t < seconds / 2 ? 4 : 3;
        b.events.earn(n);
        b.events.tally?.count('webs');
        b.events.tally?.time('garenweb', g.t);
        b.events.sound.fanfare();
        b.burst(end.x, end.y, { n: 30, icon: '🧵', speed: 6 });
        b.events.toast(`🏆 De gouden klos in ${g.t.toFixed(1).replace('.', ',')} seconden!${g.hits ? '' : ' En geen draad geraakt!'}<small>+${n} draken 🐉</small>`, 4);
        return;
      }
      if (g.t > seconds) {
        this.on = null;
        b.events.sound.sad();
        b.events.toast('⏱️ De tijd is om!<small>Begin opnieuw op de groene mat.</small>', 3);
        return;
      }
      if (me.x < start.x + 1.2) return;
      const hit = all.some((t) => {
        const [list, tight] = pieces(t, b.time);
        return tight && list.some((l) => touches(l, me.x, me.y));
      });
      if (!hit) return;
      g.hits++;
      b.events.sound.shipBell();
      b.burst(me.x, me.y, { n: 12, icon: '🔔', speed: 3 });
      Object.assign(me, { x: start.x, y: start.y, speed: 0 });
      b.events.toast('🔔 Tring! Je raakte een draad.<small>Kijk goed wanneer je erdoor kunt.</small>', 1.6);
    },
    draw(ctx, b) {
      ctx.translate(-start.x, -start.y);
      for (const t of all) {
        const [list, tight] = pieces(t, b.time);
        for (const [x0, y0, x1, y1] of list) {
          for (const [u, v] of [[x0, y0], [x1, y1]]) disc(ctx, u, v, 0.16, '#d9a45f', 0.05);
          if (!this.on) {
            // Nobody plays: the threads hang loose
            ctx.setLineDash([]);
            ctx.strokeStyle = 'rgba(200,60,60,0.35)';
            ctx.lineWidth = 0.07;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.quadraticCurveTo((x0 + x1) / 2 + 0.7, (y0 + y1) / 2 + 0.7, x1, y1);
            ctx.stroke();
          } else if (tight) {
            line(ctx, 'rgba(255,60,60,0.3)', 0.34, [x0, y0], [x1, y1]);
            line(ctx, '#ff2f3a', 0.1, [x0, y0], [x1, y1]);
          } else {
            ctx.setLineDash([0.25, 0.35]);
            line(ctx, 'rgba(255,120,120,0.55)', 0.06, [x0, y0], [x1, y1]);
            ctx.setLineDash([]);
          }
        }
        if (t.kind === 'spin') disc(ctx, t.x, t.y, 0.28, '#d9a45f', 0.06);
      }
      ctx.save();
      ctx.translate(end.x, end.y - Math.abs(Math.sin(b.time * 2)) * 0.15);
      glow(ctx, 0, 0, 1, b.time);
      slab(ctx, -0.42, -0.48, 0.84, 0.96, 0.12, '#ffc42e', 0.07);
      for (const v of [-0.7, 0.44]) slab(ctx, -0.56, v, 1.12, 0.26, 0.08, '#ffe08a', 0.06);
      ctx.restore();
    },
    over(ctx, b) {
      if (!this.on || !b.view) return;
      const v = b.view;
      plate(ctx, `🧵 ⏱️ ${Math.max(0, Math.ceil(seconds - this.on.t))}    🔔 ${this.on.hits}`, v.x + v.w / 2 - start.x, v.y + 2.9 - start.y, '#ffd23f', 0.8);
    },
    spot: {
      r: 2, icon: '🧵', label: 'START', when: (b, t) => !t.on,
      run(b, t) {
        t.on = { t: 0, hits: 0 };
        b.ride?.off(b);
        Object.assign(b.me, { x: start.x, y: start.y, speed: 0, angle: 0 });
        b.events.sound.whistle();
        b.events.toast('🧵 Het Garenweb! Ga naar de gouden klos.<small>Raak geen rode draad: dan gaat de bel. Een gestippelde draad is even veilig.</small>', 4.5);
      }
    }
  };
}

// ---------- Magic, a donkey and a cable car ----------

const MAGIC = [['🐇', 'Een konijn uit de hoed!'], ['🕊️', 'Witte duiven!'], ['💐', 'Bloemen voor jou!'], ['🃏', 'Was dit jouw kaart?'], ['🐸', 'Oeps, een kikker…'], ['🧀', 'Hé, een Goudse kaas!']];

/** The hat of the magician: every time something else comes out of it */
export const magicHat = (x, y) => ({
  x, y, box: [1.5, 0.9], reach: 1.8, i: 0, up: 0,
  paint(ctx) {
    shade(ctx, 1.5, 0.9);
    block(ctx, -0.75, -0.45, 1.5, 0.9, '#5b2f8a', 0.3);
    for (const [u, v] of [[-0.5, 0.28], [0, 0.3], [0.5, 0.28]]) text(ctx, '⭐', u, v, 0.24);
  },
  update(dt) {
    this.up = Math.max(0, this.up - dt * 0.6);
  },
  draw(ctx) {
    if (this.up > 0) text(ctx, MAGIC[(this.i + MAGIC.length - 1) % MAGIC.length][0], 0, -0.35 - Math.sin(Math.min(1, (1 - this.up) * 3) * 1.57) * 0.75, 0.9);
    text(ctx, '🎩', 0, -0.2, 0.85);
  },
  spot: {
    r: 2, icon: '🪄', label: 'TOVER',
    run(b, t) {
      const [icon, say] = MAGIC[t.i++ % MAGIC.length];
      t.up = 1;
      b.events.sound.chime();
      b.burst(x, y - 0.6, { n: 16, icon: '✨', speed: 3 });
      b.burst(x, y - 0.8, { n: 5, icon, speed: 3, size: 0.8 });
      b.events.toast(`🪄 Hocus pocus! ${say}`, 2);
    }
  }
});

/** A cabinet that makes you vanish: you step out of the other one. to: { level, x, y } */
export const cabinet = (x, y, to) => ({
  x, y, box: [1.8, 1.1], reach: 2.4,
  paint(ctx) {
    shade(ctx, 1.8, 1.1);
    slab(ctx, -0.9, -1.5, 1.8, 2.05, 0.1, '#5b2f8a', 0.08);
    slab(ctx, -0.72, -1.32, 1.44, 1.75, 0.06, '#22133c', 0.05);
    text(ctx, '⭐', -0.42, -1, 0.4);
    text(ctx, '🌙', 0.42, -0.6, 0.4);
  },
  draw(ctx, b) {
    ctx.strokeStyle = 'rgba(190,130,255,0.8)';
    ctx.lineWidth = 0.07;
    for (let i = 0; i < 3; i++) {
      const r = ((b.time * 0.4 + i / 3) % 1) * 0.6;
      ctx.globalAlpha = 1 - r / 0.6;
      ctx.beginPath();
      ctx.ellipse(0, -0.35, r * 0.9, r * 1.1, b.time, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },
  spot: {
    r: 1.9, dy: 1, iy: -0.6, icon: '🌀', label: 'VERDWIJN',
    run(b) {
      b.events.sound.zap();
      b.burst(b.me.x, b.me.y, { n: 24, icon: '💨', speed: 4 });
      b.ride?.off(b);
      b.fade = {
        t: 0,
        act: () => {
          b.go(to.level, to.x, to.y);
          b.me.angle = Math.PI / 2;
          b.burst(to.x, to.y, { n: 24, icon: '✨', speed: 4 });
          b.events.sound.chime();
          b.events.toast('🌀 Poef! Waar ben je nu?', 2.5);
        }
      };
    }
  }
});

/** The white donkey of gallery De Witte Ezel: you may ride on it through the whole building */
export function donkey(x, y) {
  const heeHaw = (b) => [[76, 0], [64, 0.24], [75, 0.52], [63, 0.76]].forEach(([n, t]) => b.events.sound.note(n, t, 0.24, 0.2));
  const thing = rideable(x, y, {
    icon: '🫏', label: 'RIJDEN', speed: 1.5, say: 'I-A! Hou je goed vast!', a: 0.3,
    draw(ctx, b) {
      const mine = b.ride?.thing === thing;
      const s = mine && b.me.speed > 0.4 ? Math.sin(b.me.stride * 2) * 0.16 : 0;
      ctx.fillStyle = 'rgba(30,15,30,0.22)';
      ctx.beginPath();
      ctx.ellipse(0.1, 0.16, 1.25, 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [u, v, k] of [[-0.75, -0.36, 1], [-0.75, 0.36, -1], [0.55, -0.36, -1], [0.55, 0.36, 1]]) slab(ctx, u - 0.14 + s * k, v - 0.11, 0.34, 0.22, 0.1, '#cfc8c0', 0.05);
      line(ctx, INK, 0.12, [-1, 0], [-1.45, Math.sin(b.time * 3) * 0.25]);
      disc(ctx, -1.45, Math.sin(b.time * 3) * 0.25, 0.1, '#8d8580', 0);
      ctx.beginPath();
      ctx.ellipse(-0.1, 0, 1, 0.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fbf8f2';
      ctx.fill();
      ctx.lineWidth = 0.07;
      ctx.strokeStyle = INK;
      ctx.stroke();
      slab(ctx, -0.45, -0.44, 0.75, 0.88, 0.16, '#c92c46', 0.05);
      ctx.beginPath();
      ctx.ellipse(1.15, 0, 0.48, 0.28, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fbf8f2';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(1.5, 0, 0.2, 0.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#d8b9b0';
      ctx.fill();
      for (const k of [-1, 1]) {
        ctx.save();
        ctx.translate(0.88, k * 0.26);
        ctx.rotate(k * (2.1 + Math.sin(b.time * 2 + k) * 0.12));
        ctx.beginPath();
        ctx.ellipse(0.3, 0, 0.34, 0.12, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#efe7dd';
        ctx.fill();
        ctx.lineWidth = 0.05;
        ctx.stroke();
        ctx.restore();
        disc(ctx, 1.22, k * 0.16, 0.05, INK, 0);
      }
    }
  });
  const run = thing.spot.run;
  thing.spot.run = (b, t) => {
    run(b, t);
    heeHaw(b);
    b.events.tally?.count('donkey');
  };
  return thing;
}

/** A cable car from one point to another and back again: you hang on a bobbin under a thick thread */
export const cableCar = (x0, y0, x1, y1, time = 3.6) => {
  const far = Math.hypot(x1 - x0, y1 - y0);
  const t = {
    x: x0, y: y0, reach: far + 2, side: 0,
    paint(ctx) {
      for (const [u, v] of [[0, 0], [x1 - x0, y1 - y0]]) {
        slab(ctx, u - 1, v - 1, 2, 2, 0.2, '#ffd23f', 0.07);
        slab(ctx, u - 0.8, v - 0.8, 1.6, 1.6, 0.16, '#3f7fd0', 0.04);
      }
    },
    over(ctx, b) {
      const [dx, dy] = [x1 - x0, y1 - y0];
      line(ctx, INK, 0.24, [0, -1.5], [dx, dy - 1.5]);
      line(ctx, '#e8443a', 0.15, [0, -1.5], [dx, dy - 1.5]);
      const k = b.act?.cable === t ? b.act.k : t.side;
      const [u, v] = [dx * k, dy * k - 1.5];
      line(ctx, INK, 0.08, [u, v], [u, v + 1.1]);
      disc(ctx, u, v, 0.36, '#d9a45f', 0.06);
      disc(ctx, u, v, 0.16, '#fff6e2', 0.03);
      line(ctx, INK, 0.16, [u - 0.4, v + 1.1], [u + 0.4, v + 1.1]);
      for (const [a, c] of [[0, 0], [dx, dy]]) slab(ctx, a - 0.16, c - 2, 0.32, 1, 0.08, '#3f7fd0', 0.05);
    },
    spot: {
      r: 1.8, icon: '🚡', label: 'ROETSJ!',
      get dx() {
        return (x1 - x0) * t.side;
      },
      get dy() {
        return (y1 - y0) * t.side;
      },
      run(b) {
        const from = t.side;
        let s = 0;
        b.ride?.off(b);
        b.events.sound.fall();
        b.events.tally?.count('cable');
        const act = {
          cable: t, k: from,
          update(dt) {
            s = Math.min(1, s + dt / time);
            const e = s * s * (3 - 2 * s);
            act.k = from ? 1 - e : e;
            Object.assign(b.me, { x: x0 + (x1 - x0) * act.k, y: y0 + (y1 - y0) * act.k, speed: 0, angle: Math.atan2(y1 - y0, x1 - x0) + (from ? Math.PI : 0) });
            if (Math.random() < dt * 14) b.burst(b.me.x, b.me.y, { n: 1, icon: '💨', speed: 1 });
            if (s < 1) return false;
            t.side = 1 - from;
            b.events.sound.touchDown();
            b.burst(b.me.x, b.me.y, { n: 10, icon: '🎉', speed: 3 });
            return true;
          },
          draw(ctx) {
            b.drawYou(ctx, b.me.x, b.me.y + Math.sin(b.time * 7) * 0.05, b.me.angle);
          }
        };
        b.act = act;
      }
    }
  };
  return t;
};

/** A film on the screen: a chase that never ends */
export const film = (x, y, w, h) => ({
  x, y, reach: w / 2 + 0.5,
  draw(ctx, b) {
    slab(ctx, -w / 2 - 0.1, -h / 2 - 0.1, w + 0.2, h + 0.2, 0.05, '#ffffff', 0.08);
    ctx.beginPath();
    ctx.rect(-w / 2, -h / 2, w, h);
    ctx.clip();
    ctx.fillStyle = '#a5daf3';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#7fbf5a';
    ctx.fillRect(-w / 2, h * 0.18, w, h);
    const long = w + 9;
    const at = (p) => -w / 2 - 4 + ((((b.time * 2.2 + p) % long) + long) % long);
    for (let i = 0; i < 4; i++) text(ctx, '🌳', w / 2 + 1 - ((b.time * 1.1 + i * (w / 3)) % (w + 2)), h * 0.05, h * 0.42);
    ctx.save();
    ctx.scale(-1, 1);
    [['🧀', 3.6], ['🐁', 2], ['🐈', 0], ['🐕', -2.2]].forEach(([icon, p], i) => text(ctx, icon, -at(p), h * 0.3 - Math.abs(Math.sin(b.time * 9 + i)) * h * 0.1, h * 0.34));
    ctx.restore();
  }
});
