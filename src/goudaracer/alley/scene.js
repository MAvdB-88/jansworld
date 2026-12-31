/**
 * What the scenes of the Kaarslichtsteeg on the stage (stage.js) have in common: a unit of their own, buttons, sparks and
 * dukaten that fly, and your purse and the letter from school in the corner.
 */

import { INK, clamp, disc, gradient, lerp, letters, measure, smooth, twinkle } from './brush.js';
import { button, drawList, drawPurse, hit } from './ui.js';
import { coin } from './wares.js';
import { purse } from './goods.js';

/** Pixels for a unit in the corner with your purse, on a screen of this size */
export const cornerSize = (width, height) => clamp(Math.min(width, height) / 13.5, 38, 62);

export class Scene {
  /** game: progress, sound (tunes.js), save(), close(), inset(): what stays free on the right of the screen */
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.sparks = [];
    this.coins = [];
    this.bump = 0;
    this.fresh = null; // { id, t }: what was just bought, for the list
    this.buttons = []; // as drawn in the last frame, for taps
    this.pressed = null;
    this.plans = []; // what happens later
    this.s = 1;
  }

  /** Does this after so many seconds, unless the scene is gone by then */
  later(seconds, run) {
    this.plans.push({ at: this.time + seconds, run });
  }

  get p() {
    return this.game.progress;
  }

  get sound() {
    return this.game.sound;
  }

  /** Every frame first. s: pixels in a unit; from here on ctx draws in units */
  begin(ctx, width, height, dt, s) {
    this.time += dt;
    this.s = s;
    this.W = width / s;
    this.H = height / s;
    this.dpr = ctx.getTransform().a;
    this.buttons = [];
    const due = this.plans.filter((o) => o.at <= this.time);
    this.plans = this.plans.filter((o) => o.at > this.time);
    for (const o of due) o.run();
    this.bump = Math.max(0, this.bump - dt * 1.6);
    if (this.fresh && (this.fresh.t += dt) > 1.2) this.fresh = null;
    for (const o of this.sparks) {
      o.left -= dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.vy += (o.g ?? 3.4) * dt;
    }
    this.sparks = this.sparks.filter((o) => o.left > 0);
    for (const c of this.coins) c.t += dt;
    for (const c of this.coins) if (c.t >= c.d) c.done?.();
    this.coins = this.coins.filter((c) => c.t < c.d);
    ctx.save();
    ctx.scale(s, s);
  }

  /** ... and last: sparks, dukaten and the corner with your purse. list: also show the letter */
  end(ctx, { hud = true, list = true } = {}) {
    for (const o of this.sparks) twinkle(ctx, o.x, o.y, (o.size || 0.2) * Math.min(1, o.left * 2), o.color, Math.min(1, o.left * 2));
    if (hud) {
      const u = this.corner;
      const right = this.W - u * 0.22 - (this.game.inset?.() || 0) / this.s;
      drawPurse(ctx, right, u * 0.2, purse(this.p), { bump: this.bump, time: this.time, s: u });
      if (list && this.p.magic.includes('letter')) drawList(ctx, right, u * 1.14, this.p, { time: this.time, fresh: this.fresh, s: u });
    }
    for (const c of this.coins) {
      if (c.t < 0) continue;
      const k = smooth(clamp(c.t / c.d));
      coin(ctx, lerp(c.x0, c.x1, k), lerp(c.y0, c.y1, k) - Math.sin(k * Math.PI) * c.up, 0.23, c.t * 11 + c.turn);
    }
    ctx.restore();
  }

  /** How large the corner with your purse is drawn, in units: about as large as in the street */
  get corner() {
    return cornerSize(this.W * this.s, this.H * this.s) / this.s;
  }

  /** Where your purse is */
  get purseAt() {
    const u = this.corner;
    return [this.W - u * 1.6 - (this.game.inset?.() || 0) / this.s, u * 0.6];
  }

  /** The smallest letters that are easy to read on this screen */
  get text() {
    return Math.max(0.29, 13.5 / this.s);
  }

  burst(x, y, n = 18, color = '#ffe27a', speed = 3, size = 0.2) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28;
      const v = speed * (0.3 + Math.random());
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, left: 0.5 + Math.random() * 0.7, size, color: Array.isArray(color) ? color[i % color.length] : color });
    }
  }

  /** n dukaten fly from one place to another; each(i) when one gets there, done() after the last */
  fly(n, [x0, y0], [x1, y1], { each, done, up = 1.4, gap = 0.07 } = {}) {
    for (let i = 0; i < n; i++) {
      this.coins.push({ x0: x0 + (Math.random() - 0.5) * 0.5, y0: y0 + (Math.random() - 0.5) * 0.3, x1, y1, t: -i * gap, d: 0.55, up: up * (0.6 + Math.random() * 0.8), turn: i, done: () => {
        each?.(i);
        if (i === n - 1) done?.();
      } });
    }
  }

  /** Draws a button that can be tapped until the next frame; run() is what it does */
  button(ctx, b, label, run, o = {}) {
    const down = !!this.pressed && hit(b, this.pressed.x, this.pressed.y) && this.pressed.run === String(label);
    button(ctx, b, label, { ...o, down });
    this.buttons.push({ ...b, run, label: String(label), off: o.off });
  }

  /** The button at this place on the screen */
  buttonAt(px, py) {
    const [x, y] = [px / this.s, py / this.s];
    return [...this.buttons].reverse().find((b) => hit(b, x, y, 0.12));
  }

  down(px, py) {
    const b = this.buttonAt(px, py);
    this.pressed = b ? { x: px / this.s, y: py / this.s, run: b.label } : null;
    if (!b) this.tap?.(px / this.s, py / this.s);
    return !!b;
  }

  up(px, py) {
    const { pressed } = this;
    this.pressed = null;
    if (!pressed) return;
    const b = this.buttonAt(px, py);
    if (b && b.label === pressed.run) b.run();
  }

  close() {
    this.game.close();
  }

  /** Large letters with an ink edge */
  title(ctx, text, x, y, size, width, colors = ['#fff8d0', '#ffd23f', '#e88a24']) {
    const k = size * Math.min(1, width / measure(ctx, text, size));
    letters(ctx, text, x, y, k, { fill: gradient(ctx, 0, -20, 0, 18, ...colors), edge: INK, line: 0.16 });
    return k;
  }

  /** A dark veil over the whole screen */
  veil(ctx, a) {
    ctx.fillStyle = `rgba(14,8,40,${a})`;
    ctx.fillRect(0, 0, this.W, this.H);
  }

  dot(ctx, x, y, r, color) {
    disc(ctx, x, y, r, color, 0);
  }
}
