/**
 * What there is to do in the Gamma (gammaPlan.js) and nowhere else: mixing paint and walking around with it, a floor to paint, a
 * strength tester, a puzzle with lamps, a saw, toilets to flush, door bells, and gnomes that hide.
 */

import { text, plate } from '../interior.js';
import { block } from './walls.js';
import { disc, slab, shade, glow, INK } from './furniture.js';

// ---------- Paint ----------

const PAINTS = { r: ['🔴', 'ROOD', '#e8443a'], y: ['🟡', 'GEEL', '#ffd23f'], b: ['🔵', 'BLAUW', '#2f7fe0'], w: ['⚪', 'WIT', '#ffffff'] };
const MIXED = {
  ry: ['oranje', '#ff8a1f'], br: ['paars', '#9a4fd8'], by: ['groen', '#3fae4a'], rw: ['roze', '#ff9fc6'], bw: ['lichtblauw', '#9ad4ff'], wy: ['lichtgeel', '#fff0a0'],
  rr: ['knalrood', '#e8443a'], yy: ['knalgeel', '#ffd23f'], bb: ['knalblauw', '#2f7fe0'], ww: ['sneeuwwit', '#ffffff']
};

/** The machine that mixes two colours. With your new paint you leave footprints everywhere */
export const paintMixer = (x, y) => ({
  x, y, box: [2.6, 1.2], reach: 3, picks: [], shake: 0,
  draw(ctx, b) {
    const t = this;
    const u = t.shake > 0 ? Math.sin(b.time * 60) * 0.06 : 0;
    ctx.save();
    ctx.translate(u, 0);
    shade(ctx, 2.6, 1.2);
    block(ctx, -1.3, -0.6, 2.6, 1.2, '#f2f5f7', 0.5, '#2b5fa8');
    slab(ctx, -1.15, -0.5, 1.1, 0.5, 0.06, '#22202c', 0.04);
    text(ctx, t.shake > 0 ? '🌀' : '🎨', -0.6, -0.24, 0.42);
    [0, 1].forEach((i) => disc(ctx, 0.3 + i * 0.55, -0.24, 0.2, t.picks[i] ? PAINTS[t.picks[i]][2] : '#c9d3da', 0.05));
    text(ctx, 'VERFMIXER', 0, 0.36, 0.3, '#ffffff');
    ctx.restore();
  },
  update(dt, b) {
    const t = this;
    if (t.shake > 0) {
      t.shake -= dt;
      if (t.shake > 0) return;
      const [name, color] = MIXED[[...t.picks].sort().join('')];
      const [p, q] = t.picks.map((k) => PAINTS[k][1].toLowerCase());
      t.picks = [];
      b.wetPaint = { color, until: b.time + 75 };
      b.outfit.shirt = color;
      b.burst(b.me.x, b.me.y, { n: 24, color, speed: 5, size: 0.7 });
      b.events.sound.splash();
      b.events.tally?.count('paints');
      b.events.toast(`🎨 ${p === q ? `Extra veel ${p}` : `${p[0].toUpperCase()}${p.slice(1)} en ${q}`} = <b>${name}</b>!<small>SPLETS! Nu maak je overal voetstappen. Kleur de proefvloer!</small>`, 4.5);
      return;
    }
    if (b.act || Math.hypot(b.me.x - x, b.me.y - y - 1) > 2) {
      if (t.picks.length) t.picks = [];
      return;
    }
    b.offer(Object.entries(PAINTS).map(([key, [icon, label]]) => ({
      icon, label, on: t.picks.includes(key),
      run: () => {
        if (t.shake > 0) return;
        t.picks.push(key);
        b.events.sound.pop();
        if (t.picks.length < 2) return;
        t.shake = 1.3;
        b.events.sound.rumble();
      }
    })));
  }
});

/** Your footprints with wet paint, all over the floor */
export const footprints = () => {
  const steps = [];
  let last = null;
  let left = false;
  return {
    x: 0, y: 0, reach: 1e4,
    update(dt, b) {
      if (b.wetPaint && b.time > b.wetPaint.until) b.wetPaint = null;
      while (steps.length && b.time - steps[0].at > 25) steps.shift();
      if (!b.wetPaint || b.ride) return;
      const { x, y, angle } = b.me;
      if (last && Math.hypot(x - last[0], y - last[1]) < 0.75) return;
      last = [x, y];
      left = !left;
      const s = left ? 0.26 : -0.26;
      steps.push({ x: x - Math.sin(angle) * s, y: y + Math.cos(angle) * s, a: angle, color: b.wetPaint.color, at: b.time });
      if (steps.length > 160) steps.shift();
    },
    draw(ctx, b) {
      for (const s of steps) {
        ctx.globalAlpha = Math.min(0.85, (25 - (b.time - s.at)) / 6);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.a);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.ellipse(0.08, 0, 0.24, 0.13, 0, 0, Math.PI * 2);
        ctx.ellipse(-0.24, 0, 0.12, 0.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
  };
};

/** A floor of cols by rows metres that you colour by walking over it with paint */
export const paintFloor = (x, y, cols, rows) => {
  const tiles = new Array(cols * rows).fill(null);
  const all = cols * rows;
  return {
    x, y, reach: Math.hypot(cols, rows) / 2 + 1, done: 0,
    draw(ctx, b) {
      const [w, h] = [cols / 2, rows / 2];
      slab(ctx, -w - 0.15, -h - 0.15, cols + 0.3, rows + 0.3, 0.1, '#ffffff', 0.08);
      const wave = this.done > 0 ? this.done : 0;
      tiles.forEach((c, i) => {
        const [u, v] = [i % cols, Math.floor(i / cols)];
        if (!c) {
          ctx.fillStyle = (u + v) % 2 ? '#f2f2ee' : '#e9e9e4';
          ctx.fillRect(u - w, v - h, 1, 1);
          return;
        }
        const k = wave ? Math.abs(Math.sin(wave * 5 + u * 0.6 + v * 0.4)) * 0.18 : 0;
        ctx.fillStyle = c;
        ctx.fillRect(u - w + k, v - h + k, 1 - k * 2, 1 - k * 2);
      });
      ctx.strokeStyle = 'rgba(42,34,48,0.14)';
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      for (let i = 1; i < cols; i++) ctx.moveTo(i - w, -h), ctx.lineTo(i - w, h);
      for (let i = 1; i < rows; i++) ctx.moveTo(-w, i - h), ctx.lineTo(w, i - h);
      ctx.stroke();
      const n = tiles.filter(Boolean).length;
      plate(ctx, n ? `🎨 ${Math.round((n / all) * 100)}%` : '🎨 Proefvloer: kleur mij!', 0, -h - 0.6, '#ffffff', 0.55);
    },
    update(dt, b) {
      if (this.done > 0) {
        this.done -= dt;
        if (this.done <= 0) tiles.fill(null);
        return;
      }
      if (!b.wetPaint) return;
      for (const [du, dv] of [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]]) {
        const u = Math.floor(b.me.x + du - x + cols / 2);
        const v = Math.floor(b.me.y + dv - y + rows / 2);
        if (u >= 0 && v >= 0 && u < cols && v < rows) tiles[v * cols + u] = b.wetPaint.color;
      }
      if (tiles.some((c) => !c)) return;
      this.done = 5;
      const colors = new Set(tiles).size;
      const n = Math.min(4, 1 + colors);
      b.events.earn(n);
      b.events.tally?.count('paintfloors');
      b.events.sound.fanfare();
      b.cheer('🎨', 4);
      b.burst(x, y, { n: 30, icon: '⭐', speed: 6 });
      b.events.toast(`🖼️ Een kunstwerk met ${colors} ${colors > 1 ? 'kleuren' : 'kleur'}! +${n} 🐉<small>${colors < 3 ? 'Met meer kleuren krijg je meer draken.' : 'Prachtig!'}</small>`, 4.5);
    }
  };
};

// ---------- Tools ----------

/** A strength tester: hit when the light is at the top, and the bell rings */
export const strengthTester = (x, y) => ({
  x, y, box: [1.4, 1], reach: 7, high: 0, up: 0,
  draw(ctx, b) {
    const h = 5;
    ctx.fillStyle = 'rgba(30,15,30,0.2)';
    ctx.fillRect(-0.5, -0.2, 1.7, 0.9);
    slab(ctx, -0.55, -h, 1.1, h, 0.12, '#ffffff', 0.08);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = `hsl(${120 - i * 12},75%,${this.up * 10 > i ? 52 : 82}%)`;
      ctx.fillRect(-0.4, -0.55 - i * 0.44, 0.8, 0.36);
    }
    disc(ctx, 0, -h, 0.55, this.up > 0.97 ? '#fff3a0' : '#ffd23f', 0.08);
    text(ctx, '🔔', 0, -h, 0.7);
    slab(ctx, -0.7, -0.25, 1.4, 0.75, 0.14, '#5b6470', 0.07);
    slab(ctx, -0.4, -0.1 + (this.up > 0.05 ? 0.1 : 0), 0.8, 0.4, 0.1, '#e8443a', 0.05);
    if (this.high) plate(ctx, `Record: ${this.high}`, 0, -h - 1, '#ffd23f', 0.5);
    if (b.act?.hammer === this) {
      slab(ctx, 1.1, -4.6, 0.8, 4.2, 0.2, '#ffffff', 0.07);
      slab(ctx, 1.2, -4.5, 0.6, 0.8, 0.1, '#46b84f', 0);
      disc(ctx, 1.5, -0.8 - b.act.ball * 3.4, 0.34, '#ffd23f', 0.06);
    }
  },
  spot: {
    r: 2, icon: '🔨', label: 'KOP VAN JUT', when: (b) => !b.ride,
    run(b, t) {
      let time = 0;
      let hit = 0;
      t.high = b.events.tally?.progress.stats.hammer || 0;
      const act = {
        hammer: t, ball: 0,
        action: { icon: '🔨', label: 'SLA!', run: () => {
          if (hit || time < 0.25) return;
          hit = Math.max(0.05, act.ball);
          time = 0;
          act.action = null;
          b.events.sound.bump();
          b.shake = 0.12;
        } },
        update(dt) {
          time += dt;
          Object.assign(b.me, { x: t.x - 1.2, y: t.y + 0.5, speed: 0, angle: -0.4 });
          if (!hit) {
            act.ball = Math.abs(Math.sin(time * 3.1)) ** 1.4;
            return false;
          }
          if (time > 0.15) b.shake = 0;
          t.up = Math.min(hit, time * 1.6);
          if (time < 1.5) return false;
          const points = Math.round(hit * 100);
          const bell = points >= 96;
          b.shake = 0;
          b.events.tally?.best('hammer', points);
          t.high = Math.max(t.high, points);
          const n = bell ? 3 : points > 75 ? 1 : 0;
          if (n) b.events.earn(n);
          if (bell) b.burst(t.x, t.y - 5, { n: 30, icon: '⭐', speed: 6 }), b.cheer('💪', 4);
          b.events.sound[bell ? 'schoolBell' : points > 75 ? 'cheer' : 'sad']();
          b.events.toast(`💪 ${points} punten!${n ? ` +${n} 🐉` : ''}<small>${bell ? 'TING! Jij bent supersterk!' : 'Sla als de bal helemaal boven is.'}</small>`, 3.5);
          setTimeout(() => (t.up = 0), 1500);
          return true;
        },
        draw(ctx) {
          b.drawYou(ctx, b.me.x, b.me.y, b.me.angle);
          ctx.save();
          ctx.translate(b.me.x + 0.3, b.me.y - 0.2);
          ctx.rotate(hit ? 0.5 : -1.3 + Math.sin(time * 6) * 0.1);
          slab(ctx, 0, -0.07, 1.1, 0.14, 0.05, '#c98f52', 0.04);
          slab(ctx, 0.85, -0.35, 0.45, 0.7, 0.08, '#5b6470', 0.06);
          ctx.restore();
        }
      };
      b.act = act;
    }
  }
});

/** The saw that cuts a plank for you */
export const saw = (x, y) => ({
  x, y, box: [5, 1.6], reach: 4, cut: 0,
  draw(ctx, b) {
    const t = this;
    shade(ctx, 5, 1.6, 0.2);
    block(ctx, -2.5, -0.8, 5, 1.6, '#aeb7bf', 0.4, '#2b5fa8');
    const go = t.cut > 0 ? 1 - t.cut : 0;
    if (t.cut > 0) {
      slab(ctx, -3.6 + go * 3.4, -0.45, 2.4, 0.5, 0.04, '#e0b070', 0.05);
      if (go > 0.5) slab(ctx, 0.1 + go * 1.2, -0.45, 1.2, 0.5, 0.04, '#e0b070', 0.05);
    }
    ctx.save();
    ctx.translate(0, -0.2);
    ctx.rotate(b.time * (t.cut > 0 ? 24 : 0.6));
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const r = i % 2 ? 0.5 : 0.62;
      ctx.lineTo(Math.cos((i / 24) * Math.PI * 2) * r, Math.sin((i / 24) * Math.PI * 2) * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#e9eef2';
    ctx.fill();
    ctx.lineWidth = 0.05;
    ctx.strokeStyle = INK;
    ctx.stroke();
    disc(ctx, 0, 0, 0.14, '#e8443a', 0.04);
    ctx.restore();
    text(ctx, 'ZAAGSERVICE', 0, 0.62, 0.32, '#ffffff');
  },
  update(dt, b) {
    if (this.cut <= 0) return;
    this.cut -= dt / 2.2;
    if (Math.random() < dt * 40) b.burst(x, y - 0.2, { n: 1, color: '#f0cf94', speed: 4, size: 0.3 });
    if (this.cut > 0) return;
    const n = (this.planks = (this.planks || 0) + 1);
    b.events.sound.snap();
    b.events.tally?.count('planks');
    b.events.toast(`🪚 Plank ${n} is op maat!<small>${['Precies recht!', 'Ruik je het hout?', 'Daar kun je een boomhut van bouwen.'][n % 3]}</small>`, 2.5);
  },
  spot: { r: 2.8, icon: '🪚', label: 'ZAGEN', when: (b, t) => t.cut <= 0, run(b, t) { t.cut = 1; b.events.sound.rumble(); b.events.sound.flames(); } }
});

// ---------- Bathroom and doors ----------

/** Toilets in a showroom, n next to each other: you can flush them all */
export const showToilets = (x, y, n) => {
  const flushed = [];
  return Array.from({ length: n }, (_, i) => ({
    x: x + i * 1.7, y, box: [0.8, 0.9], reach: 1.6, swirl: 0,
    draw(ctx, b) {
      shade(ctx, 0.9, 1.1);
      slab(ctx, -0.5, -0.75, 1, 0.4, 0.08, '#ffffff', 0.06);
      disc(ctx, 0.3, -0.55, 0.07, '#ffd23f', 0.02);
      ctx.beginPath();
      ctx.ellipse(0, 0.08, 0.42, 0.52, 0, 0, Math.PI * 2);
      ctx.fillStyle = ['#ffffff', '#ffd6e6', '#d6f0ff', '#e2ffd6'][i % 4];
      ctx.fill();
      ctx.lineWidth = 0.06;
      ctx.strokeStyle = INK;
      ctx.stroke();
      disc(ctx, 0, 0.1, 0.25, '#6cc6ee', 0.03);
      if (this.swirl > 0) text(ctx, '🌀', Math.sin(b.time * 20) * 0.04, 0.1, 0.5);
    },
    update(dt) {
      this.swirl = Math.max(0, this.swirl - dt);
    },
    spot: {
      r: 1.3, icon: '🚽', label: 'DOORSPOELEN',
      run(b, t) {
        t.swirl = 1.6;
        b.events.sound.flush();
        b.events.sound.note([60, 64, 67, 72][i % 4], 0, 0.6, 0.2);
        b.burst(t.x, t.y, { n: 6, color: '#bfe8ff', speed: 2 });
        flushed.push([i, b.time]);
        while (flushed.length && b.time - flushed[0][1] > 9) flushed.shift();
        if (new Set(flushed.map((f) => f[0])).size < n) return;
        flushed.length = 0;
        b.events.earn(1);
        b.events.sound.fanfare();
        b.cheer('🚽', 4);
        b.events.toast('🎶 De wc-symfonie! Alles doorgespoeld! +1 🐉<small>De winkelbediende kijkt een beetje vreemd…</small>', 4);
      }
    }
  }));
};

const BELLS = [['🔔', 'DINGDONG', [76, 72]], ['🎵', 'DEUNTJE', [72, 76, 79, 84, 79, 84]], ['🐱', 'MIAUW', null, 'meow'], ['👻', 'SPOOK', [50, 49, 48, 47]]];

/** A board with door bells to try */
export const doorBells = (x, y) => ({
  x, y, box: [2, 0.7], reach: 2,
  paint(ctx) {
    shade(ctx, 2, 0.7);
    block(ctx, -1, -0.35, 2, 0.7, '#ffffff', 0.25, '#2b5fa8');
    [0, 1, 2, 3].forEach((i) => disc(ctx, -0.72 + i * 0.48, -0.1, 0.15, ['#ffd23f', '#e8443a', '#46b84f', '#b05ce8'][i], 0.04));
  },
  update(dt, b) {
    if (b.act || Math.hypot(b.me.x - x, b.me.y - y) > 2) return;
    b.offer(BELLS.map(([icon, label, notes, sound]) => ({
      icon, label,
      run: () => (notes ? notes.forEach((n, i) => b.events.sound.note(n, i * 0.2, 0.5, 0.25)) : b.events.sound[sound]())
    })));
  }
});

// ---------- Lamps ----------

/** Nine lamps; each switch changes its neighbours too. All of them on: well done */
export const lampPuzzle = (x, y, gap = 2.1) => {
  const on = [1, 1, 1, 1, 1, 1, 1, 1, 1];
  const near = (i) => on.map((_, j) => j).filter((j) => Math.abs((i % 3) - (j % 3)) + Math.abs(Math.floor(i / 3) - Math.floor(j / 3)) <= 1);
  const press = (i) => near(i).forEach((j) => (on[j] = 1 - on[j]));
  const mix = () => {
    on.fill(1);
    [4, 0, 5].concat(Math.random() < 0.5 ? [7] : [2]).forEach(press);
  };
  mix();
  const puzzle = {
    lit: () => on.flatMap((v, i) => (v ? [[x + ((i % 3) - 1) * gap, y + (Math.floor(i / 3) - 1) * gap, 1.9, null]] : [])),
    things: on.map((_, i) => ({
      x: x + ((i % 3) - 1) * gap, y: y + (Math.floor(i / 3) - 1) * gap, reach: 1.4,
      draw(ctx, b) {
        disc(ctx, 0, 0, 0.62, on[i] ? '#ffe98a' : '#5f5a78', 0.07);
        if (on[i]) glow(ctx, 0, 0, 0.7, b.time + i, '255,230,120');
        text(ctx, '💡', 0, 0, on[i] ? 0.95 : 0.65);
      },
      spot: {
        r: 0.95, icon: '💡', label: 'KNOP', quiet: true, when: () => !puzzle.rest,
        run(b) {
          press(i);
          b.events.sound.snap();
          if (on.some((v) => !v)) return;
          puzzle.rest = 5;
          b.events.earn(3);
          b.events.tally?.count('lamps');
          b.events.sound.fanfare();
          b.cheer('💡', 4);
          b.burst(x, y, { n: 34, icon: '✨', speed: 6 });
          b.events.toast('💡 Alle lampen aan! Slimmerik! +3 🐉', 4);
        }
      }
    }))
  };
  puzzle.things.push({
    x, y, reach: 5, layer: 'floor',
    paint(ctx) {
      slab(ctx, -gap * 1.5 - 0.1, -gap * 1.5 - 0.1, gap * 3 + 0.2, gap * 3 + 0.2, 0.3, '#3d3856', 0.08);
      plate(ctx, '💡 Krijg ze allemaal aan!', 0, -gap * 1.5 - 0.55, '#ffd23f', 0.5);
    },
    update(dt) {
      if (!puzzle.rest) return;
      puzzle.rest -= dt;
      if (puzzle.rest <= 0) puzzle.rest = 0, mix();
    }
  });
  return puzzle;
};

// ---------- Small things ----------

/** Stacks of building materials. kind: 'planks', 'bricks', 'bags', 'tubes', 'sheets' */
export const stack = (x, y, w, h, kind) => ({
  x, y, box: [w, h], reach: Math.hypot(w, h) / 2 + 0.6,
  paint(ctx) {
    shade(ctx, w, h, 0.25);
    if (kind === 'planks' || kind === 'tubes') {
      const n = Math.round(h / 0.32);
      for (let i = 0; i < n; i++) {
        const v = -h / 2 + (i * h) / n;
        const c = kind === 'planks' ? ['#e2b679', '#d6a463', '#ecc48c'][i % 3] : ['#c3ccd4', '#e8e8e8', '#d98a4a'][i % 3];
        slab(ctx, -w / 2 + ((i * 7) % 5) * 0.06, v, w - 0.3, h / n, kind === 'tubes' ? 0.14 : 0.03, c, 0.045);
        if (kind === 'tubes') disc(ctx, w / 2 - 0.35, v + h / n / 2, 0.09, INK, 0);
      }
      return;
    }
    if (kind === 'sheets') {
      for (let i = 3; i >= 0; i--) slab(ctx, -w / 2 + i * 0.08, -h / 2 + i * 0.08, w - 0.24, h - 0.24, 0.03, ['#f1e3c4', '#e6d3ac', '#dcc598', '#cfb482'][i], 0.05);
      return;
    }
    slab(ctx, -w / 2, -h / 2, w, h, 0.04, '#b98650', 0.06);
    const [bw, bh] = kind === 'bricks' ? [0.52, 0.28] : [0.95, 0.62];
    for (let v = -h / 2 + 0.1, j = 0; v + bh <= h / 2 + 0.02; v += bh, j++) {
      for (let u = -w / 2 + 0.1, i = 0; u + bw <= w / 2; u += bw, i++) slab(ctx, u, v, bw - 0.03, bh - 0.03, kind === 'bricks' ? 0.02 : 0.14, kind === 'bricks' ? ['#c8573f', '#b94a35', '#d46a4e'][(i + j) % 3] : ['#e9e4d6', '#d8d2c0'][(i + j) % 2], 0.035);
    }
  }
});

/** A garden table with pots full of flowers */
export const flowerTable = (x, y, w, flowers) => ({
  x, y, box: [w, 1.5], reach: w / 2 + 1,
  paint(ctx) {
    shade(ctx, w, 1.5, 0.2);
    block(ctx, -w / 2, -0.75, w, 1.5, '#7cc06a', 0.3, '#8a5a34');
    const n = Math.floor(w / 0.62);
    for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) text(ctx, flowers[(Math.floor(i / 2) + row) % flowers.length], (i - (n - 1) / 2) * 0.62, -0.45 + row * 0.55, 0.6);
  }
});

/** A pond in the garden centre, with fish that swim around */
export const pond = (x, y, rx, ry) => ({
  x, y, box: [rx * 1.7, ry * 1.6], reach: rx + 1,
  paint(ctx) {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#9b9a94';
    ctx.fill();
    ctx.lineWidth = 0.08;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, rx - 0.35, ry - 0.35, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3f9fc8';
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 16; i++) disc(ctx, Math.cos(i * 0.393) * (rx - 0.15), Math.sin(i * 0.393) * (ry - 0.15), 0.26, i % 2 ? '#c3c1b8' : '#aeaca3', 0.05);
  },
  draw(ctx, b) {
    ['🐟', '🐠', '🐟'].forEach((f, i) => {
      const a = b.time * (0.5 + i * 0.13) + i * 2;
      ctx.save();
      ctx.translate(Math.cos(a) * (rx - 1.1), Math.sin(a) * (ry - 1));
      ctx.scale(Math.sin(a) > 0 ? 1 : -1, 1);
      text(ctx, f, 0, 0, 0.6);
      ctx.restore();
    });
    text(ctx, '🪷', -rx * 0.4, 0.3, 0.6);
  }
});

/** What you look for: a garden gnome */
export function gnome(ctx, t, time) {
  const hop = Math.abs(Math.sin(time * 2 + t.x)) * 0.05;
  ctx.fillStyle = 'rgba(30,15,30,0.25)';
  ctx.beginPath();
  ctx.ellipse(0.05, 0.4, 0.3, 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  slab(ctx, -0.24, -0.02 - hop, 0.48, 0.42, 0.14, ['#3f7fd0', '#46b84f', '#b05ce8'][Math.floor(t.x) % 3], 0.045);
  disc(ctx, 0, -0.1 - hop, 0.2, '#f3c9a5', 0.04);
  ctx.beginPath();
  ctx.moveTo(-0.2, -0.06 - hop);
  ctx.quadraticCurveTo(0, 0.42 - hop, 0.2, -0.06 - hop);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-0.26, -0.16 - hop);
  ctx.lineTo(0.05, -0.72 - hop);
  ctx.lineTo(0.26, -0.16 - hop);
  ctx.closePath();
  ctx.fillStyle = '#e8443a';
  ctx.fill();
  ctx.lineWidth = 0.045;
  ctx.strokeStyle = INK;
  ctx.stroke();
}
