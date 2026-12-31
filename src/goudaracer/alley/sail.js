/**
 * With De Goudvonk through the night over Gouda, a scene on the stage for who has everything for school. Hold a finger on the
 * screen and the barge rises, let go and it sinks: so you catch the stars. At the end there is Toverschool Goudvonk.
 */

import { INK, at, box, clamp, dark, disc, flame, glow, gradient, lerp, letters, light, oval, poly, rng, shape, smooth, star, stroke } from './brush.js';
import { drawCritter } from './folk.js';
import { drawHero } from './hero.js';
import { Scene } from './scene.js';
import { Backdrop } from './sky.js';
import { drawBarge } from './street.js';
import { bubble } from './ui.js';
import { earn } from './goods.js';

const LONG = 40; // seconds to the school
const PACE = 3.4; // units per second
export const STARS_FOR = 5; // stars for a dukaat
const LINES = [
  [1.2, 'Daar gaan we! Hou je vinger op het scherm, dan stijgen we.'],
  [6.5, 'Vang de sterren maar! Ze plakken een beetje.'],
  [13, 'Kijk, de Sint-Jan! Van boven is hij nóg langer.'],
  [20, 'De molen zwaait terug. Wat een beleefde molen.'],
  [27, 'Ruik je dat? Stroopwafels. Zelfs hierboven.'],
  [34.5, 'Daar! Zie je die lichtjes?']
];

/** Where the stars hang: [seconds, height 0 to 1] */
const STARS = (() => {
  const r = rng(41);
  const all = [];
  for (let t = 5; t < LONG - 5;) {
    const from = r();
    const n = 4 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) all.push([t + i * 0.42, 0.12 + 0.76 * Math.abs(((from + i * 0.09) % 2) - (from + i * 0.09 > 1 ? 1 : 0))]);
    t += n * 0.42 + 1.3 + r();
  }
  return all;
})();

/** The school on its floating island: towers like candles, and stepped gables as everywhere in Gouda */
function drawSchool(ctx, time) {
  glow(ctx, 0, -3, 8, '#ffb45a', 0.6);
  shape(ctx, () => {
    ctx.moveTo(-5.2, 0);
    ctx.bezierCurveTo(-4.4, 1.4, -2.4, 1.5, -1.6, 2.6);
    ctx.bezierCurveTo(-0.6, 4, 0.4, 3.4, 1, 2.5);
    ctx.bezierCurveTo(2.2, 1.4, 4.4, 1.6, 5.2, 0);
    ctx.closePath();
  }, gradient(ctx, 0, 0, 0, 3.4, '#7a5a6a', '#3a2a50'), 0.08);
  oval(ctx, 0, 0, 5.25, 0.55, gradient(ctx, 0, -0.5, 0, 0.5, '#4f8a5a', '#3a6a50'), 0.08);
  const windows = (x, y, cols, rows, dx, dy) => {
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const on = Math.sin(time * 0.7 + i * 3 + j * 5 + x) > -0.8;
      box(ctx, x + i * dx, y + j * dy, 0.24, 0.36, 0.1, on ? '#ffe08a' : '#6a5a8a', 0.04);
    }
  };
  const tower = (x, w, h, wax, seed) => {
    box(ctx, x - w / 2, -h, w, h, 0.1, gradient(ctx, x - w / 2, 0, x + w / 2, 0, light(wax, 0.35), wax, dark(wax, 0.35)), 0.07);
    for (const [d, l] of [[-0.32, 0.8], [0.05, 0.45], [0.34, 1.1]]) box(ctx, x + d * w - 0.08, -h - 0.02, 0.17, l, 0.085, light(wax, 0.45), 0.035);
    windows(x - 0.12, -h + 1.35, 1, Math.floor((h - 1.6) / 0.85), 0.5, 0.85);
    stroke(ctx, [x, -h, x, -h - 0.22], INK, 0.07);
    flame(ctx, x, -h - 0.2, 0.75, time, seed);
  };
  tower(-3.4, 0.95, 3.6, '#f2b8c6', 1);
  tower(3.5, 1, 4.1, '#bfe6d4', 2);
  tower(-1.9, 1.05, 5.3, '#f6e3b4', 3);
  tower(2, 1.05, 5.8, '#d8c6f2', 4);
  // The hall in the middle
  const steps = [-1.75, 0, -1.75, -3];
  for (let i = 0; i < 4; i++) steps.push(-1.75 + (i + 1) * 0.36, -3 - i * 0.42, -1.75 + (i + 1) * 0.36, -3 - (i + 1) * 0.42);
  for (let i = 4; i > 0; i--) steps.push(1.75 - i * 0.36, -3 - i * 0.42, 1.75 - i * 0.36, -3 - (i - 1) * 0.42);
  steps.push(1.75, -3, 1.75, 0);
  poly(ctx, steps, gradient(ctx, 0, -4.7, 0, 0, '#c47a62', '#8a4a5a'), 0.08);
  disc(ctx, 0, -3.45, 0.62, '#ffe9a8', 0.07);
  for (let i = 0; i < 12; i++) stroke(ctx, [Math.sin(i * 0.5236) * 0.46, -3.45 - Math.cos(i * 0.5236) * 0.46, Math.sin(i * 0.5236) * 0.54, -3.45 - Math.cos(i * 0.5236) * 0.54], INK, 0.045);
  stroke(ctx, [0, -3.45, Math.sin(time * 0.5) * 0.3, -3.45 - Math.cos(time * 0.5) * 0.3], INK, 0.07);
  stroke(ctx, [0, -3.45, Math.sin(time * 3) * 0.42, -3.45 - Math.cos(time * 3) * 0.42], INK, 0.045);
  windows(-1.36, -2.35, 5, 2, 0.62, 0.72);
  shape(ctx, () => {
    ctx.moveTo(-0.5, 0.06);
    ctx.lineTo(-0.5, -0.55);
    ctx.arc(0, -0.55, 0.5, Math.PI, 0);
    ctx.lineTo(0.5, 0.06);
    ctx.closePath();
  }, '#5a2f24', 0.07);
  stroke(ctx, [0, -1.02, 0, 0.05], INK, 0.05);
  for (const s of [-1, 1]) disc(ctx, s * 0.14, -0.42, 0.06, '#e8b23a', 0.025);
}

export class Sail extends Scene {
  /** game: see scene.js, and hero(). Closing it brings you back to the jetty */
  constructor(game) {
    super(game);
    this.sky = new Backdrop();
    this.way = 0; // seconds on the way
    this.y = 0.75; // height: 0 low to 1 high
    this.v = 0;
    this.caught = new Set();
    this.held = new Set();
    this.talk = null;
    this.told = 0;
    this.sound.shipBell();
  }

  down(px, py, id = 0) {
    if (!super.down(px, py)) this.held.add(id);
  }

  up(px, py, id = 0) {
    this.held.delete(id);
    super.up(px, py);
  }

  close() {
    if (!this.paid) this.pay();
    this.sky.release();
    this.over = true;
    super.close();
  }

  pay() {
    this.paid = true;
    this.won = earn(this.p, Math.floor(this.caught.size / STARS_FOR));
    this.game.save();
  }

  draw(ctx, width, height, dt) {
    if (this.over) return;
    const s = Math.min(height / 11, width / 9);
    const arrived = this.way >= LONG;
    const pace = arrived ? 0 : smooth(clamp(this.way / 3)) * smooth(clamp((LONG - this.way) / 4));
    this.way = Math.min(LONG, this.way + dt);
    this.far = (this.far || 0) + pace * PACE * dt;
    this.v = lerp(this.v, arrived ? (0.5 - this.y) * 1.2 : this.held.size ? 0.52 : -0.4, Math.min(1, dt * 3));
    this.y = clamp(this.y + this.v * dt, 0, 1);
    const x = 30 + this.far;
    const up = 4.6 + this.y * 0.9;
    const v = { width, height, s, dpr: ctx.getTransform().a, x, left: x - width / s / 2, up, ground: height + (up - 3.1) * s };
    this.sky.draw(ctx, v, this.time);
    this.begin(ctx, width, height, dt, s);
    const { W, H, time } = this;
    const big = Math.min(0.62, W / 22);
    const bx = W * 0.33;
    const by = lerp(H - 0.9, 5.4 * big + 1.9, this.y);
    if (this.way > LONG - 6) {
      const k = smooth(clamp((this.way - LONG + 6) / 5.5));
      const small = Math.min(0.66, W / 19, H / 16);
      at(ctx, lerp(W + 7, W > H ? W * 0.72 : W * 0.68, k), H * 0.74 + Math.sin(time * 0.8) * 0.12, () => drawSchool(ctx, time), 0, small);
    }
    this.drawStars(ctx, bx, by, big);
    at(ctx, bx, by + Math.sin(time * 1.4) * 0.06, () => {
      const crew = () => {
        at(ctx, 1.75, -0.62, () => drawHero(ctx, { ...this.game.hero(), time, floating: true, cheer: this.held.size > 0 && !arrived }), 0, 1.3);
        at(ctx, -2.75, -0.9, () => drawCritter(ctx, 'heron', { time, talk: !!this.talk }), 0, 1.35);
      };
      drawBarge(ctx, { time, sail: 1, crew });
    }, clamp(-this.v * 0.28, -0.16, 0.16), big);
    while (this.told < LINES.length && this.way > LINES[this.told][0]) this.talk = { text: LINES[this.told++][1], left: 4.8 };
    if (this.talk && (this.talk.left -= dt) <= 0) this.talk = null;
    if (this.talk) bubble(ctx, this.talk.text, bx - 3 * big, by - 3.2 * big, { size: Math.max(0.36, this.text * 1.1), width: Math.min(5.6, W * 0.6), minX: 0.25, maxX: W - 0.25, show: Math.min(1, this.talk.left * 5) });
    if (arrived) this.drawEnd(ctx);
    this.end(ctx, { list: false });
  }

  drawStars(ctx, bx, by, big) {
    STARS.forEach(([t, h], i) => {
      if (this.caught.has(i)) return;
      const x = bx + (t - this.way) * PACE;
      if (x < -1 || x > this.W + 1) return;
      const y = lerp(this.H - 1.9, 2.3, h) + Math.sin(this.time * 2 + i) * 0.1;
      // The whole barge catches, from the keel to halfway up the mast
      if (Math.abs(x - bx) < 3.3 * big && y > by - 5 * big && y < by + 0.35) {
        this.caught.add(i);
        this.sound.star(this.caught.size % 10);
        this.burst(x, y, 10, '#ffe27a', 2.4);
        return;
      }
      glow(ctx, x, y, 1, '#ffd23f', 0.7);
      at(ctx, x, y, () => shape(ctx, () => star(ctx, 0, 0, 0.32, 5, 0.5), gradient(ctx, -0.3, -0.3, 0.3, 0.3, '#fff8c8', '#ffd23f', '#f09a2e'), 0.05), Math.sin(this.time * 1.5 + i) * 0.3);
    });
  }

  drawEnd(ctx) {
    const { W, H } = this;
    if (!this.paid) {
      this.pay();
      this.sound.fanfare();
      this.talk = null;
      this.bump = 1;
    }
    this.ended = Math.min(1, (this.ended || 0) + 0.03);
    ctx.save();
    ctx.globalAlpha = smooth(this.ended);
    this.title(ctx, 'Toverschool Goudvonk', W / 2, 1.75, Math.min(0.95, H * 0.09), W * 0.88);
    const t = Math.max(0.4, this.text * 1.1);
    const o = { fill: '#ffe9c0', edge: INK, line: 0.2, weight: 700 };
    letters(ctx, 'Het is nog vakantie: de poort is dicht.', W / 2, 2.6, Math.min(t, W * 0.052), o);
    letters(ctx, `${this.caught.size} sterren gevangen${this.won ? `, dat is ${this.won} ${this.won === 1 ? 'dukaat' : 'dukaten'}!` : '!'}`, W / 2, 3.2, Math.min(t, W * 0.052), o);
    const bh = Math.max(0.95, 48 / this.s);
    this.button(ctx, { x: W * (W > H ? 0.33 : 0.5) - 2.7, y: H - bh - 0.45, w: 5.4, h: bh }, 'Terug naar de steeg', () => this.close(), { color: '#d9543f' });
    ctx.restore();
  }
}
