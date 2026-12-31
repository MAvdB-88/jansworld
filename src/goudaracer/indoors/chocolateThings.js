/**
 * What there is to do in the Chocoladefabriek (chocolatePlan.js) and nowhere else: making your own chocolate on the old machine,
 * giving back books, printing a poster, standing in front of a green screen, putting on VR glasses, a 3D printer, and a wall that
 * tells about Gouda.
 */

import { text, plate } from '../interior.js';
import { FACE } from './floor.js';
import { block } from './walls.js';
import { disc, slab, shade, INK } from './furniture.js';

const flat = (x, y, reach, paint, more) => ({ x, y, reach, layer: 'floor', paint, ...more });
const next = (list, last) => list[(list.indexOf(last) + 1) % list.length];

/** A belt with rollers that runs to the right (way: 1) or to the left (-1) */
function belt(ctx, w, h, shift, color = '#3c3a48') {
  slab(ctx, -w / 2 - 0.15, -h / 2 - 0.1, w + 0.3, h + 0.2, 0.2, '#9aa3ad', 0.07);
  ctx.fillStyle = color;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  const step = 0.7;
  const from = ((shift % step) + step) % step;
  for (let u = from; u < w; u += step) ctx.fillRect(-w / 2 + u, -h / 2, 0.08, h);
}

// ---------- Making chocolate ----------

const COCOA = [['🟫', 'MELK', '#8a5330', 'melkchocolade'], ['⬛', 'PUUR', '#4a2616', 'pure chocolade'], ['⬜', 'WIT', '#f3e3bd', 'witte chocolade']];
const TOPS = [['🥜', 'NOOT', 'nootjes'], ['🍓', 'AARDBEI', 'aardbei'], ['🌈', 'SPIKKELS', 'spikkels'], ['🧀', 'KAAS', 'Goudse kaas']];
const STAGES = [0.08, 0.3, 0.5, 0.72, 0.95]; // where along the belt: beans, melting, mould, topping, packed

/** The chocolate machine, w metres long. You choose what goes in, and walk along to see it being made */
export const chocolateMachine = (x, y, w = 17) => ({
  x, y, box: [w, 1.7], reach: w / 2 + 2, run: null, cocoa: null, made: 0,
  paint(ctx) {
    shade(ctx, w, 1.7);
    slab(ctx, -w / 2, -0.85, w, 1.7, 0.2, '#b9c0c9', 0.08);
    ctx.fillStyle = 'rgba(42,34,48,0.25)';
    for (let u = -w / 2 + 0.5; u < w / 2; u += 1.2) ctx.fillRect(u, 0.6, 0.12, 0.2);
  },
  update(dt, b) {
    const r = this.run;
    if (r) {
      const before = r.t;
      r.t += dt / 9;
      STAGES.forEach((s, i) => {
        if (before < s && r.t >= s) b.events.sound[['snap', 'boing', 'bump', 'pop', 'ding'][i]]();
      });
      if (r.t < 1) return;
      this.run = null;
      this.ready = r;
      b.events.toast('🍫 Klaar!<small>Pak je reep aan het einde van de band.</small>', 2.5);
      return;
    }
    if (this.ready || b.act || Math.hypot(b.me.x - (x - w / 2 + 1.4), b.me.y - y) > 3) return;
    if (!this.cocoa) {
      b.offer(COCOA.map(([icon, label, color, name]) => ({ icon, label, run: () => {
        this.cocoa = { color, name };
        b.events.sound.pop();
        b.events.toast(`🍫 ${name[0].toUpperCase()}${name.slice(1)}!<small>Wat doe je erop?</small>`, 2);
      } })));
    } else {
      b.offer(TOPS.map(([icon, label, name]) => ({ icon, label, run: () => {
        this.run = { t: 0, ...this.cocoa, icon, topping: name };
        this.cocoa = null;
        b.events.sound.rumble();
        b.events.toast('⚙️ De machine draait!<small>Loop mee langs de band.</small>', 2.5);
      } })));
    }
  },
  draw(ctx, b) {
    const on = this.run ? b.time * 1.8 : 0;
    ctx.save();
    ctx.translate(0, 0.05);
    belt(ctx, w - 1, 0.8, on);
    ctx.restore();
    const r = this.run;
    const at = (t) => -w / 2 + 0.6 + t * (w - 1.2);
    if (r) this.bar(ctx, at(r.t), 0.05, r);
    else if (this.ready) this.bar(ctx, at(1), 0.05 - Math.abs(Math.sin(b.time * 4)) * 0.15, { ...this.ready, t: 1 });
    // The parts of the machine, over the belt
    const shake = (i) => (r && Math.abs(r.t - STAGES[i]) < 0.09 ? Math.sin(b.time * 50) * 0.04 : 0);
    const part = (i, wide, color, icon) => {
      const u = at(STAGES[i]) + shake(i);
      block(ctx, u - wide / 2, -1.25, wide, 1.75, color, 0.5);
      text(ctx, icon, u, -0.62, 0.8);
      disc(ctx, u + wide / 2 - 0.22, 0.24, 0.09, r && Math.abs(r.t - STAGES[i]) < 0.09 ? '#5dff7a' : '#e8443a', 0.02);
    };
    part(0, 1.6, '#d9a45f', '🌰');
    part(1, 2.1, '#c8693f', '🔥');
    part(2, 1.7, '#7fa7b8', '🧊');
    part(3, 1.7, '#e07aa0', r?.icon || '🍬');
    // Melted chocolate in the kettle
    const u = at(STAGES[1]) + 2;
    disc(ctx, u, -0.4, 0.75, '#c98a4b', 0.07);
    disc(ctx, u, -0.4, 0.56, r?.color || '#6b3a1f', 0.04);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.arc(u, -0.4, 0.32, b.time * (r ? 5 : 0.8), b.time * (r ? 5 : 0.8) + 3.6);
    ctx.stroke();
  },
  bar(ctx, u, v, r) {
    if (r.t < STAGES[0]) return;
    if (r.t < STAGES[1]) {
      for (let i = 0; i < 5; i++) disc(ctx, u - 0.3 + (i % 3) * 0.28, v - 0.1 + (i % 2) * 0.22, 0.12, '#7a4a28', 0.03);
      return;
    }
    if (r.t < STAGES[2]) {
      disc(ctx, u, v, 0.34, r.color, 0.04);
      return;
    }
    slab(ctx, u - 0.42, v - 0.28, 0.84, 0.56, 0.06, r.color, 0.05);
    ctx.strokeStyle = 'rgba(42,34,48,0.4)';
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    for (const d of [-0.14, 0.14]) ctx.moveTo(u + d, v - 0.26), ctx.lineTo(u + d, v + 0.26);
    ctx.moveTo(u - 0.4, v);
    ctx.lineTo(u + 0.4, v);
    ctx.stroke();
    if (r.t >= STAGES[3]) text(ctx, r.icon, u, v, 0.46);
  },
  spot: {
    r: 2.2, dx: w / 2 - 0.8, dy: 1.2, iy: -0.2, icon: '🍫', label: 'PAK JE REEP', when: (b, t) => !!t.ready,
    run(b, t) {
      const { name, topping } = t.ready;
      t.ready = null;
      t.made++;
      b.events.tally?.count('bars');
      b.eat('🍫', `${name} met ${topping}`);
      b.burst(b.me.x, b.me.y, { n: 14, icon: '🍫', speed: 3 });
      if (t.made > 3) return;
      b.events.earn(1);
      b.events.sound.fanfare();
      b.events.toast(`🍫 Jouw eigen reep: ${name} met ${topping}!<small>+1 draak 🐉</small>`, 3.5);
    }
  }
});

/** How the factory worked, drawn on the floor in white lines, as in the real building; it comes alive when you walk on it */
export const floorDrawing = (x, y, w = 12, h = 4) => flat(x, y, w / 2 + 1, (ctx) => {
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 0.09;
  ctx.strokeRect(-w / 2, -0.55, w, 1.1);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc((s * w) / 2, 0, 0.55, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  for (let u = -w / 2 + 1; u < w / 2; u += 1.5) ctx.moveTo(u + 0.2, 0.85), ctx.arc(u, 0.85, 0.2, 0, Math.PI * 2);
  // Pipes from a kettle to the belt
  ctx.moveTo(-w / 2 + 2, -0.55);
  ctx.lineTo(-w / 2 + 2, -h / 2 + 0.3);
  ctx.lineTo(w / 2 - 3, -h / 2 + 0.3);
  ctx.lineTo(w / 2 - 3, -0.55);
  ctx.stroke();
}, {
  update(dt, b) {
    if (b.act || Math.abs(b.me.x - x) > w / 2 || Math.abs(b.me.y - y) > 0.62) return;
    b.push(2.6, 0, dt);
    if (b.time - (this.puffed || 0) < 0.35) return;
    this.puffed = b.time;
    b.burst(b.me.x - 0.5, b.me.y + 0.3, { n: 1, icon: '🟤', speed: 1, size: 0.3 });
  },
  draw(ctx, b) {
    ctx.beginPath();
    ctx.rect(-w / 2, -0.5, w, 1);
    ctx.clip();
    const n = Math.ceil(w / 1.5) + 1;
    for (let i = 0; i < n; i++) {
      const u = -w / 2 + ((i * 1.5 + b.time * 2.6) % (n * 1.5)) - 0.75;
      disc(ctx, u, 0, 0.3, ['#8a5330', '#f3e3bd', '#4a2616'][i % 3], 0.06);
      text(ctx, 'G', u, 0.02, 0.34, i % 3 === 1 ? '#8a5330' : '#ffd98a');
    }
  }
});

// ---------- The library ----------

/** Where you give back your books: a machine that sorts them into boxes */
export const bookReturn = (x, y, w = 7) => ({
  x, y, box: [w, 1.6], reach: w / 2 + 1.5, books: [], given: 0,
  paint(ctx) {
    shade(ctx, w, 1.6);
    block(ctx, -w / 2, -0.8, w, 1.6, '#e9eef2', 0.3, '#3f8fd0');
  },
  update(dt, b) {
    for (const k of this.books) {
      k.t += dt / 3.2;
      if (k.t >= 1 && !k.done) {
        k.done = true;
        b.events.sound.pop();
      }
    }
    this.books = this.books.filter((k) => !k.done);
  },
  draw(ctx, b) {
    ctx.save();
    ctx.translate(0, -0.2);
    belt(ctx, w - 0.8, 0.7, this.books.length ? b.time * 2 : 0);
    ctx.restore();
    for (const k of this.books) {
      const u = -w / 2 + 0.6 + k.t * (w - 1.2);
      slab(ctx, u - 0.28, -0.45, 0.56, 0.42, 0.04, k.color, 0.04);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillRect(u - 0.18, -0.34, 0.36, 0.07);
    }
    slab(ctx, -w / 2 + 1.2, -0.85, 1, 1.2, 0.1, '#ffd23f', 0.06);
    text(ctx, '🔎', -w / 2 + 1.7, -0.3, 0.6);
  },
  spot: {
    r: 2.3, dx: -w / 2 + 0.8, dy: 0.6, iy: 0.1, icon: '📕', label: 'INLEVEREN',
    run(b, t) {
      if (t.books.length > 5) return;
      t.books.push({ t: 0, color: ['#e8443a', '#3586e8', '#46b84f', '#ffd23f', '#b05ce8'][t.given % 5] });
      t.given++;
      b.events.sound.page();
      if (t.given === 1) b.events.toast('📕 Je boek gaat op de band.<small>De machine weet zelf in welke kast het hoort!</small>', 3);
    }
  }
});

/** A table with a book on it; pressing LEZEN opens the books of this shelf (reading.js) */
export const readingTable = (x, y, shelf, name, icon, color = '#ffd23f') => ({
  x, y, r: 0.85, reach: 1.6,
  paint(ctx) {
    ctx.fillStyle = 'rgba(30,15,30,0.22)';
    ctx.beginPath();
    ctx.arc(0.12, 0.2, 0.95, 0, Math.PI * 2);
    ctx.fill();
    disc(ctx, 0, 0, 0.95, color, 0.08);
    disc(ctx, 0, 0, 0.72, 'rgba(255,255,255,0.35)', 0);
    text(ctx, '📖', 0, 0.05, 1);
  },
  spot: { r: 2.1, icon, label: 'LEZEN', run: (b) => b.events.lesson({ shelf, name }) }
});

/** A slide-in study cabin made of a shipping container, open at the bottom; w by h metres */
export const container = (x, y, w, h, color) => ({
  x, y, reach: Math.hypot(w, h) / 2 + 0.6, boxes: [[-w / 2, -h / 2, w, 0.9], [-w / 2, -h / 2, 0.2, h], [w / 2 - 0.2, -h / 2, 0.2, h]],
  paint(ctx) {
    ctx.fillStyle = 'rgba(30,15,30,0.22)';
    ctx.fillRect(-w / 2 + 0.15, -h / 2 + 0.25, w + 0.15, h);
    ctx.fillStyle = '#e8dcc8';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    block(ctx, -w / 2, -h / 2, w, 0.9, color, 0.6);
    ctx.strokeStyle = 'rgba(30,15,30,0.3)';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    for (let u = -w / 2 + 0.25; u < w / 2; u += 0.28) ctx.moveTo(u, -h / 2 + 0.34), ctx.lineTo(u, -h / 2 + 0.86);
    ctx.stroke();
    for (const u of [-w / 2, w / 2 - 0.2]) slab(ctx, u, -h / 2, 0.2, h, 0.03, color, 0.05);
  }
});

const FACTS = [
  ['⛪', 'De Sint-Janskerk', 'Met 123 meter is het de langste kerk van Nederland.'],
  ['🧀', 'De kaasmarkt', 'Kopers en boeren slaan in elkaars hand als ze het eens zijn. Dat heet handjeklap.'],
  ['🏛️', 'Het stadhuis', 'Het staat midden op de Markt en is meer dan 550 jaar oud.'],
  ['🧇', 'De stroopwafel', 'Die is in Gouda bedacht. Bakkers maakten hem van kruimels en stroop.'],
  ['🕯️', 'De kaarsen', 'In december branden er op de Markt duizenden kaarsjes.'],
  ['🍫', 'De chocoladefabriek', 'Hier maakten ze chocolade: munten, letters en paaseitjes.'],
  ['🪟', 'De Goudse Glazen', 'De kerk heeft beroemde ramen van gekleurd glas, sommige meer dan 450 jaar oud.']
];

/** A wall of pictures: touch one and it tells you something about Gouda. For Floor.hang */
export const storyWall = (w) => ({
  lit: -1,
  paint(ctx) {
    slab(ctx, -w / 2, 0.02, w, FACE - 0.12, 0.05, '#22304f', 0.06);
  },
  draw(ctx, b) {
    const n = FACTS.length;
    FACTS.forEach(([icon], i) => {
      const u = -w / 2 + ((i + 0.5) * w) / n;
      const on = i === this.lit;
      slab(ctx, u - 0.38, 0.12, 0.76, 0.76, 0.08, on ? '#ffd23f' : ['#e8443a', '#ff8a3d', '#46b84f', '#3586e8', '#b05ce8'][i % 5], 0.04);
      text(ctx, icon, u, 0.5 + Math.sin(b.time * 2 + i) * 0.03, on ? 0.62 : 0.5);
    });
  },
  spot: {
    r: 2.6, dy: 1.6, iy: 2, icon: '👆', label: 'VERTEL!',
    run(b, t) {
      t.lit = (t.lit + 1) % FACTS.length;
      const [icon, title, words] = FACTS[t.lit];
      b.events.sound.ding();
      b.events.toast(`${icon} ${title}<small>${words}</small>`, 6);
      t.heard = Math.max(t.heard || 0, t.lit + 1);
      if (t.heard < FACTS.length || t.paid) return;
      t.paid = true;
      b.events.earn(1);
      b.burst(b.me.x, b.me.y, { n: 12, icon: '🧀', speed: 3 });
    }
  }
});

// ---------- The workshops ----------

const PRINTS = [['🧀', 'GOUDA', '#ffe08a'], ['🐉', 'DRAAK', '#c9f0b8'], ['🍫', 'CHOCOLA', '#e9c9a8'], ['🚗', 'RACEN!', '#a8dfff'], ['🎭', 'TONEEL', '#ffc2d8']];

/** The old printing press; line: [x, y, width] of the washing line where your posters dry */
export const press = (x, y, line) => ({
  x, y, box: [2.6, 1.9], reach: 2.4, busy: 0, hung: [], pick: PRINTS[0],
  paint(ctx) {
    shade(ctx, 2.6, 1.9);
    block(ctx, -1.3, -0.95, 2.6, 1.9, '#2f5d4a', 0.4);
    slab(ctx, -0.9, -0.65, 1.8, 0.95, 0.05, '#d9c6a0', 0.05);
  },
  update(dt, b) {
    if (this.busy <= 0) {
      if (!b.act && Math.hypot(b.me.x - x, b.me.y - y) < 2.9) b.offer(PRINTS.map((p) => ({ icon: p[0], label: p[1], on: p === this.pick, run: () => { this.pick = p; this.go(b); } })));
      return;
    }
    this.busy -= dt;
    if (this.busy > 0) return;
    this.hung = [this.pick, ...this.hung].slice(0, 5);
    b.events.sound.page();
    b.events.tally?.count('prints');
    b.burst(line[0], line[1], { n: 8, icon: '✨', speed: 2 });
    if (this.hung.length === 5 && !this.paid) {
      this.paid = true;
      b.events.earn(2);
      b.events.sound.fanfare();
      b.events.toast('🖨️ De waslijn hangt vol!<small>Jij bent een echte drukker. +2 draken 🐉</small>', 3.5);
    }
  },
  go(b) {
    this.busy = 1.4;
    b.events.sound.bump();
    b.events.sound.rumble();
  },
  draw(ctx, b) {
    // The heavy plate that comes down, and the wheel
    const p = this.busy > 0 ? Math.sin((1 - this.busy / 1.4) * Math.PI) : 0;
    if (this.busy > 0) text(ctx, this.pick[0], 0, -0.15, 0.7);
    slab(ctx, -0.95, -1.35 + p * 0.65, 1.9, 0.85, 0.06, '#22202c', 0.06);
    ctx.save();
    ctx.translate(1.35, 0.1);
    ctx.rotate(p * 4 + 0.3);
    ctx.strokeStyle = '#c9a23a';
    ctx.lineWidth = 0.12;
    ctx.beginPath();
    ctx.arc(0, 0, 0.55, 0, Math.PI * 2);
    ctx.moveTo(-0.55, 0);
    ctx.lineTo(0.55, 0);
    ctx.moveTo(0, -0.55);
    ctx.lineTo(0, 0.55);
    ctx.stroke();
    ctx.restore();
    // The washing line
    ctx.translate(line[0] - x, line[1] - y);
    ctx.strokeStyle = '#f3e3c8';
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    ctx.moveTo(-line[2] / 2, 0);
    ctx.quadraticCurveTo(0, 0.25, line[2] / 2, 0);
    ctx.stroke();
    this.hung.forEach(([icon, words, color], i) => {
      const u = -line[2] / 2 + ((i + 0.5) * line[2]) / 5;
      ctx.save();
      ctx.translate(u, 0.1);
      ctx.rotate(Math.sin(b.time * 1.5 + i) * 0.06);
      slab(ctx, -0.42, 0, 0.84, 1.05, 0.03, color, 0.04);
      text(ctx, icon, 0, 0.45, 0.55);
      text(ctx, words, 0, 0.88, 0.16, INK);
      ctx.restore();
    });
  }
});

/** Places you can be, for the green screen and the VR glasses: [icon, name, sky, ground, things around you] */
const WORLDS = [
  ['🌕', 'DE MAAN', '#12142e', '#a9adb8', ['🚀', '🛸', '🌍', '👩‍🚀', '⭐']],
  ['🌴', 'JUNGLE', '#2f8f5a', '#1f6b3f', ['🐒', '🦜', '🐅', '🌺', '🐍']],
  ['🐠', 'DE ZEE', '#1d7fc0', '#e8cf8f', ['🐙', '🐬', '🦈', '🐢', '🐡']],
  ['🦖', 'DINO\'S', '#e8a35a', '#8a6a3a', ['🦕', '🌋', '🥚', '🦖', '🌿']]
];

/** A green screen on the wall, w metres wide, with a television that shows you somewhere else. For Floor.hang */
export const greenScreen = (w) => ({
  world: null, reach: w / 2 + 8,
  paint(ctx) {
    slab(ctx, -w / 2, 0.02, w, FACE - 0.08, 0.04, '#38d15a', 0.06);
    ctx.fillStyle = '#38d15a';
    ctx.beginPath();
    ctx.moveTo(-w / 2, FACE - 0.1);
    ctx.lineTo(w / 2, FACE - 0.1);
    ctx.lineTo(w / 2 + 0.3, FACE + 2.6);
    ctx.lineTo(-w / 2 - 0.3, FACE + 2.6);
    ctx.fill();
  },
  update(dt, b) {
    const on = Math.abs(b.me.x - this.x) < w / 2 + 0.3 && b.me.y - this.y > 0 && b.me.y - this.y < FACE + 3;
    if (!on) {
      this.world = null;
      return;
    }
    if (!this.world) {
      this.world = WORLDS[0];
      b.events.sound.ding();
      b.events.tally?.count('greenscreen');
    }
    b.offer(WORLDS.map((o) => ({ icon: o[0], label: o[1], on: o === this.world, run: () => { this.world = o; b.events.sound.zap(); } })));
  },
  over(ctx, b) {
    if (!this.world) return;
    const v = FACE + 5.6;
    const [, , sky, ground, things] = this.world;
    ctx.translate(0, v);
    slab(ctx, -2.1, -1.35, 4.2, 2.7, 0.15, '#22202c', 0.08);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-1.95, -1.2, 3.9, 2.4);
    ctx.clip();
    ctx.fillStyle = sky;
    ctx.fillRect(-2, -1.3, 4, 2.6);
    ctx.fillStyle = ground;
    ctx.fillRect(-2, 0.45, 4, 1);
    things.forEach((t, i) => text(ctx, t, -1.6 + ((i * 0.83 + b.time * 0.12 * (i % 2 ? 1 : -1) + 9) % 3.4), -0.7 + (i % 3) * 0.55, 0.62));
    b.drawYou(ctx, ((b.me.x - this.x) / w) * 2.6, 0.35, b.me.angle, b.me.speed > 0.2 ? b.me.stride : null);
    ctx.restore();
    text(ctx, '🔴 LIVE', -1.35, -0.98, 0.3, '#ffffff');
  }
});

/** VR glasses on a stand: put them on and the whole room is somewhere else. room: the floor you can walk on */
export const vrGlasses = (x, y, room) => ({
  x, y, r: 0.4, reach: Math.hypot(room.w, room.h), world: null, caught: 0,
  paint(ctx) {
    disc(ctx, 0, 0, 0.45, '#5b6470', 0.06);
  },
  make(b, world) {
    this.world = world;
    this.things = world[4].flatMap((icon, i) => [0, 1].map((k) => ({
      icon, x: room.x + 1 + ((i * 2.7 + k * 4.1) % (room.w - 2)), y: room.y + FACE + 1 + ((i * 1.9 + k * 3.3) % (room.h - FACE - 2)), p: i * 1.7 + k, seen: false
    })));
    this.caught = 0;
    b.events.sound.zap();
  },
  update(dt, b) {
    if (!this.world) return;
    if (b.room !== room) {
      this.world = null;
      b.events.toast('🥽 Je zet de bril weer af.', 1.5);
      return;
    }
    b.offer(WORLDS.map((o) => ({ icon: o[0], label: o[1], on: o === this.world, run: () => this.make(b, o) })));
    for (const t of this.things) {
      if (t.seen || Math.hypot(this.at(t, b)[0] - b.me.x, this.at(t, b)[1] - b.me.y) > 0.95) continue;
      t.seen = true;
      this.caught++;
      b.events.sound.pop();
      b.burst(b.me.x, b.me.y, { n: 6, icon: '✨', speed: 2.5 });
      if (this.caught < this.things.length) continue;
      b.events.tally?.count('vr');
      b.events.sound.fanfare();
      b.cheer('🤩', 4);
      if (!this.paid) b.events.earn(2);
      b.events.toast(`🥽 Alles aangetikt!${this.paid ? '' : '<small>+2 draken 🐉</small>'}`, 3);
      this.paid = true;
      this.make(b, next(WORLDS, this.world));
    }
  },
  at: (t, b) => [t.x + Math.sin(b.time * 0.7 + t.p) * 0.6, t.y + Math.cos(b.time * 0.9 + t.p) * 0.4],
  draw(ctx, b) {
    if (!this.world) {
      text(ctx, '🥽', 0, -0.1, 0.95);
      return;
    }
    const [, , sky, ground] = this.world;
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.rect(room.x + 0.15, room.y + FACE + 0.12, room.w - 0.3, room.h - FACE - 0.27);
    ctx.clip();
    const g = ctx.createLinearGradient(0, room.y, 0, room.bottom);
    g.addColorStop(0, sky);
    g.addColorStop(1, ground);
    ctx.fillStyle = g;
    ctx.fillRect(room.x, room.y, room.w, room.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    for (let u = room.x; u < room.right; u += 1) ctx.moveTo(u, room.y), ctx.lineTo(u, room.bottom);
    for (let v = room.y + ((b.time * 0.5) % 1); v < room.bottom; v += 1) ctx.moveTo(room.x, v), ctx.lineTo(room.right, v);
    ctx.stroke();
    for (const t of this.things) if (!t.seen) text(ctx, t.icon, ...this.at(t, b), 1.1);
  },
  over(ctx, b) {
    if (this.world) plate(ctx, `🥽 ${this.caught} / ${this.things.length}`, room.cx - x, room.y + 0.65 - y, '#ffd23f', 0.6);
  },
  spot: {
    r: 2.6, icon: '🥽', label: 'BRIL OP', when: (b, t) => !t.world,
    run(b, t) {
      t.make(b, WORLDS[0]);
      b.events.toast('🥽 Wauw! Je bent ergens anders.<small>Tik alles aan door ertegenaan te lopen. Loop de kamer uit om de bril af te zetten.</small>', 4.5);
    }
  }
});

const MODELS = ['🦄', '🏎️', '🦖', '👑', '🤖', '🚀'];

/** A 3D printer: layer by layer it makes something that you can take along */
export const printer3d = (x, y) => ({
  x, y, box: [1.5, 1.2], reach: 1.5, t: 0, what: null, ready: null,
  paint(ctx) {
    shade(ctx, 1.5, 1.2);
    block(ctx, -0.75, -0.6, 1.5, 1.2, '#4b5566', 0.2);
    slab(ctx, -0.6, -0.5, 1.2, 0.85, 0.05, '#dff3fb', 0.04);
  },
  update(dt, b) {
    if (!this.what) return;
    this.t += dt / 4;
    if (this.t < 1) return;
    this.ready = this.what;
    this.what = null;
    b.events.sound.ding();
  },
  draw(ctx, b) {
    const icon = this.what || this.ready;
    if (icon) {
      const share = this.what ? this.t : 1;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-0.6, 0.32 - share * 0.85, 1.2, 0.85);
      ctx.clip();
      text(ctx, icon, 0, -0.08, 0.75);
      ctx.restore();
    }
    if (!this.what) return;
    ctx.fillStyle = '#ff8a3d';
    const u = Math.sin(b.time * 9) * 0.45;
    ctx.fillRect(-0.6, 0.3 - this.t * 0.85, 1.2, 0.05);
    slab(ctx, u - 0.09, 0.16 - this.t * 0.85, 0.18, 0.16, 0.03, '#e8443a', 0.03);
  },
  spot: {
    r: 1.9, icon: '🖨️', label: 'PRINT / PAK', when: (b, t) => !t.what,
    run(b, t) {
      if (t.ready) {
        b.treat = { icon: t.ready, left: 60 };
        b.events.sound.chime();
        b.events.toast(`${t.ready} Zelf geprint!<small>Je neemt het mee.</small>`, 2.2);
        t.ready = null;
        return;
      }
      t.what = t.made = next(MODELS, t.made);
      t.t = 0;
      b.events.sound.robot();
    }
  }
});

/** A chocolate coin in gold paper, as they were made here: what you look for in this building */
export function coin(ctx, t, time) {
  const turn = Math.cos(time * 2 + t.x);
  ctx.fillStyle = 'rgba(30,15,30,0.3)';
  ctx.beginPath();
  ctx.ellipse(0.06, 0.4, 0.34, 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(Math.max(0.25, Math.abs(turn)), 1);
  disc(ctx, 0, 0, 0.42, '#ffc42e', 0.06);
  disc(ctx, 0, 0, 0.31, '#ffdc6b', 0.03);
  text(ctx, 'G', 0, 0.02, 0.42, '#a8641a');
}

/**
 * The big wooden stairs you can sit on, next to the stairs you walk up; steps run up to the east. Seen from the floor above they
 * are far away and you cannot step on them.
 */
export const grandstand = (x, y, w, h, above = false) => ({
  x, y, reach: Math.hypot(w, h) / 2 + 0.5, layer: 'floor', box: above ? [w, h] : null,
  boxes: above ? null : [[w / 2 - 0.2, -h / 2, 0.2, h], [-w / 2, -h / 2, w, 0.16]],
  paint(ctx) {
    const n = 7;
    ctx.fillStyle = INK;
    ctx.fillRect(-w / 2 - 0.08, -h / 2 - 0.08, w + 0.16, h + 0.16);
    for (let i = 0; i < n; i++) {
      const light = above ? 0.42 + i * 0.07 : 0.84 + i * 0.025;
      ctx.fillStyle = `rgb(${214 * light},${164 * light},${104 * light})`;
      ctx.fillRect(-w / 2 + (i * w) / n, -h / 2, w / n - 0.06, h);
      ctx.fillStyle = 'rgba(60,30,10,0.18)';
      for (let v = -h / 2 + 0.5; v < h / 2; v += 0.62) ctx.fillRect(-w / 2 + (i * w) / n, v, w / n - 0.06, 0.03);
      if (above) continue;
      const c = ['#e8443a', '#3586e8', '#46b84f', '#ffd23f'][i % 4];
      if (i % 2) slab(ctx, -w / 2 + (i * w) / n + 0.3, -h / 2 + 0.7 + ((i * 1.7) % (h - 1.6)), 0.7, 0.7, 0.16, c, 0.04);
    }
    ctx.strokeStyle = '#3f7fd0';
    ctx.lineWidth = 0.14;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
  }
});
