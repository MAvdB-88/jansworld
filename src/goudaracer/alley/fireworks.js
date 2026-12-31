/**
 * Fireworks of Het Knalkantoor over the roofs: a cheese that bursts, a rain of stars, and a dragon of fire. Drawn in units.
 */

import { INK, disc, glow, lerp, rng, stroke, twinkle } from './brush.js';

const TAU = Math.PI * 2;
const RISE = 1.25; // seconds up
const COLORS = ['#ffd23f', '#ff7ac0', '#7ad8ff', '#a8e85a', '#ff9a5a', '#c6a6ff'];
const LONG = { cheese: 2.6, stars: 4.2, dragon: 6.5, burst: 2 };

export class Fireworks {
  /** sound: whoosh() and bang(kind) */
  constructor(sound) {
    this.sound = sound;
    this.list = [];
  }

  /** x: where it goes up; high: how far; after: seconds from now */
  launch(kind, x, { high = 7.4, after = 0, seed = Math.random() * 99 } = {}) {
    this.list.push({ kind, x, high, t: -after, seed: Math.floor(seed * 100), color: COLORS[Math.floor(seed) % COLORS.length], up: false, open: false });
  }

  get busy() {
    return this.list.length > 0;
  }

  update(dt) {
    for (const f of this.list) {
      f.t += dt;
      if (f.t > 0 && !f.up) {
        f.up = true;
        this.sound.whoosh();
      }
      if (f.t > RISE && !f.open) {
        f.open = true;
        this.sound.bang(f.kind);
      }
    }
    this.list = this.list.filter((f) => f.t < RISE + LONG[f.kind]);
  }

  draw(ctx, time) {
    for (const f of this.list) {
      if (f.t < 0) continue;
      if (f.t < RISE) {
        const k = 1 - (1 - f.t / RISE) ** 2;
        const y = -0.4 - k * (f.high - 0.4);
        const x = f.x + Math.sin(k * 5) * 0.12;
        for (let i = 1; i < 12; i++) twinkle(ctx, x + Math.sin(i * 3 + time * 20) * 0.05, y + i * 0.17, 0.12 * (1 - i / 12), i % 2 ? '#ffe27a' : '#ff9a4a', 1 - i / 12);
        stroke(ctx, [x, y - 0.12, x, y + 0.14], INK, 0.12);
        stroke(ctx, [x, y - 0.12, x, y + 0.14], f.color, 0.07);
        glow(ctx, x, y + 0.2, 1, '#ffb347', 0.8);
      } else this[f.kind](ctx, f, f.t - RISE, time);
    }
  }

  /** The light of the bang on everything */
  static flash(ctx, x, y, t, color) {
    if (t < 0.7) glow(ctx, x, y, 7, color, (1 - t / 0.7) * 0.75);
  }

  burst(ctx, f, t) {
    const y = -f.high;
    Fireworks.flash(ctx, f.x, y, t, f.color);
    const r = rng(f.seed);
    const k = 1 - Math.exp(-t * 2.4);
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * TAU + r() * 0.1;
      const far = (i % 2 ? 2.1 : 1.35) * (0.9 + r() * 0.2);
      const x = f.x + Math.cos(a) * far * k;
      const yy = y + Math.sin(a) * far * k + t * t * 0.38;
      twinkle(ctx, x, yy, 0.17 * (1 - t / LONG.burst) * (0.7 + r() * 0.6), i % 3 ? f.color : '#ffffff', 1 - t / LONG.burst);
    }
  }

  cheese(ctx, f, t) {
    const y = -f.high;
    Fireworks.flash(ctx, f.x, y, t, '#ffd23f');
    const k = 1 - Math.exp(-t * 3);
    const fade = Math.max(0, 1 - t / LONG.cheese);
    const r = rng(f.seed);
    const holes = [[-0.5, -0.35, 0.3], [0.42, -0.3, 0.22], [0.05, 0.42, 0.34], [-0.55, 0.45, 0.16], [0.6, 0.35, 0.18]];
    // A wheel of sparks that stays out of the holes
    for (let i = 0; i < 230; i++) {
      const a = r() * TAU;
      const d = Math.sqrt(r());
      const px = Math.cos(a) * d;
      const py = Math.sin(a) * d;
      const size = 0.06 + r() * 0.05;
      if (holes.some(([hx, hy, hr]) => (px - hx) ** 2 + (py - hy) ** 2 < hr * hr)) continue;
      twinkle(ctx, f.x + px * 2 * k, y + py * 2 * k + t * t * 0.16, size * (0.5 + fade), d > 0.92 ? '#ff9a3a' : i % 4 ? '#ffd84a' : '#fff6c0', fade);
    }
    for (let i = 0; i < 40; i++) twinkle(ctx, f.x + Math.cos((i / 40) * TAU) * 2.05 * k, y + Math.sin((i / 40) * TAU) * 2.05 * k + t * t * 0.16, 0.13 * fade, '#ff8a2e', fade);
  }

  stars(ctx, f, t, time) {
    const y = -f.high;
    Fireworks.flash(ctx, f.x, y, t, '#c6a6ff');
    const r = rng(f.seed);
    const k = 1 - Math.exp(-t * 2);
    const fade = Math.min(1, (LONG.stars - t) / 1.4);
    for (let i = 0; i < 90; i++) {
      const a = r() * TAU;
      const d = 0.4 + r() * 3.1;
      const slow = 0.35 + r() * 0.85;
      const x = f.x + Math.cos(a) * d * k + Math.sin(time * 1.5 + i) * 0.06;
      const yy = y + Math.sin(a) * d * 0.62 * k + t * slow;
      const c = COLORS[i % COLORS.length];
      twinkle(ctx, x, yy, (0.1 + r() * 0.13) * (0.65 + Math.sin(time * 9 + i * 2) * 0.35) * fade, i % 3 ? c : '#ffffff', fade);
      if (i % 6 === 0) glow(ctx, x, yy, 0.5, c, 0.5 * fade);
    }
  }

  /** It flies over the roofs from left to right, looks round and is gone */
  dragon(ctx, f, t, time) {
    const y0 = -f.high;
    Fireworks.flash(ctx, f.x, y0, t, '#ff7a3a');
    const fade = Math.min(1, (LONG.dragon - t) / 1.2);
    const at = (d) => {
      const s = t * 1.9 - d;
      return [f.x - 2.4 + s * 0.98, y0 + 0.5 + Math.sin(s * 1.35) * 0.72 - Math.max(0, s) * 0.03];
    };
    const n = 34;
    for (let i = n; i >= 0; i--) {
      const d = i * 0.115;
      const [x, y] = at(d);
      if (t * 1.9 < d) continue;
      const w = (i < 5 ? 0.24 : lerp(0.27, 0.05, (i - 5) / (n - 5))) * fade;
      const c = ['#ffe27a', '#ffb52e', '#ff7a2e', '#ff4a3a'][Math.min(3, Math.floor((i / n) * 4))];
      glow(ctx, x, y, w * 3.4, c, 0.5 * fade);
      twinkle(ctx, x + Math.sin(time * 18 + i) * 0.04, y + Math.cos(time * 16 + i) * 0.04, w * 1.5, c, fade);
      if (i % 3 === 0) twinkle(ctx, x, y - w * 1.3, w * 0.9, '#fff3b0', fade);
      // Two wings that beat
      if (i === 9 || i === 10) {
        const beat = Math.sin(time * 7) * 0.7;
        for (let j = 1; j < 11; j++) twinkle(ctx, x - j * 0.1, y - j * 0.17 * (0.5 + beat * 0.5) - Math.sin(j * 0.3) * 0.36, 0.17 * (1 - j / 14) * fade, j % 2 ? '#ffd23f' : '#ff7ac0', fade);
      }
    }
    const [hx, hy] = at(0);
    if (t * 1.9 > 0.2) {
      disc(ctx, hx + 0.14, hy - 0.05, 0.05, `rgba(60,10,30,${fade})`, 0);
      for (let j = 0; j < 9; j++) {
        const k = (time * 2.2 + j / 9) % 1;
        twinkle(ctx, hx + 0.35 + k * 1.1, hy + 0.05 + Math.sin(j * 4) * k * 0.3, 0.17 * (1 - k) * fade, j % 2 ? '#ffe27a' : '#ff6a3a', (1 - k) * fade);
      }
    }
  }
}
