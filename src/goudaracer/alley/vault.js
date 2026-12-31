/**
 * Vault 1272, deep under Gouda: turn the wheel on its door, and scoop out the dukaten that are in there. That goes only
 * once; after that there is just a note. The copper cents that you found on the way (ride.js) are changed for dukaten here.
 */

import {
  INK, SANS, at, box, clamp, clipped, disc, glow, gradient, letters, oval, poly, rng, shape, smooth, stroke, tube, twinkle
} from './brush.js';
import { CAVE, paintCave } from './caves.js';
import { drawCritter } from './folk.js';
import { VAULT, earn, emptyVault, purse, vaultOpened } from './goods.js';
import { GOLD } from './parts.js';
import { Scene } from './scene.js';
import { bubble, parchment } from './ui.js';
import { coin } from './wares.js';

export const CENTS = 5; // copper cents for a dukaat
const TURNS = 1.6; // how often you have to turn the wheel
const SCOOP = 4; // dukaten in a hand
const size = (width, height) => (height > width ? Math.min(width / 10, height / 13) : Math.min(width / 15, height / 10));

/** The heap: where every coin lies, the ones on top last */
const HEAP = (() => {
  const r = rng(12);
  const all = [];
  for (let row = 0; row < 9; row++) {
    const wide = 2.75 - row * 0.29;
    const n = Math.round(wide * 5.2);
    for (let i = 0; i < n; i++) all.push({ x: -wide + ((i + r() * 0.7) / n) * wide * 2, y: 1.72 - row * 0.3 + r() * 0.16, turn: r() * 6, flat: 0.45 + r() * 0.5, size: 0.3 + r() * 0.06 });
  }
  return all;
})();

export class Vault extends Scene {
  /** cents: found on the way. game: see scene.js, and hero() */
  constructor(game, cents) {
    super(game);
    this.cents = cents;
    this.first = !vaultOpened(this.p);
    this.turned = 0; // of the wheel, in rounds
    this.left = this.first ? VAULT : 0; // dukaten still lying there
    this.open = 0;
    this.state = 'door';
    this.taken = 0;
    this.talk = { text: this.first ? 'Kluis 1272. Dit is ’m! Draai maar aan het wiel.' : 'Daar is je kluis weer. Draai maar, je weet nooit!', t: 0 };
  }

  say(text) {
    this.talk = { text, t: 0 };
  }

  close() {
    this.finish();
    if (this.wall) this.wall.width = this.wall.height = 0;
    this.wall = null;
    super.close();
  }

  /** What you found is yours, also when you leave early */
  finish() {
    if (this.paid) return;
    this.paid = true;
    if (this.first) emptyVault(this.p);
    this.changed = Math.floor(this.cents / CENTS);
    this.fits = earn(this.p, this.changed);
    this.game.save();
  }

  // ---------- The wheel, and scooping ----------

  down(px, py, id) {
    if (super.down(px, py)) return;
    const { x, y } = this.point(px, py);
    this.grip = { id, a: Math.atan2(y - this.door.y, x - this.door.x), px, py };
    if (this.state === 'door') {
      this.turned += 0.08; // tapping turns it too
      this.sound.crank();
    } else if (this.state === 'gold') this.scoop(x, y, true);
  }

  move(px, py, id) {
    if (this.grip?.id !== id) return;
    const { x, y } = this.point(px, py);
    if (this.state === 'door') {
      const a = Math.atan2(y - this.door.y, x - this.door.x);
      let d = a - this.grip.a;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      this.grip.a = a;
      const before = Math.floor(this.turned * 10);
      this.turned += clamp(Math.abs(d) / (Math.PI * 2), 0, 0.12);
      if (Math.floor(this.turned * 10) !== before) this.sound.crank();
    } else if (this.state === 'gold') this.scoop(x, y, false);
  }

  up(px, py) {
    super.up(px, py);
    this.grip = null;
  }

  point(px, py) {
    return { x: px / this.s, y: py / this.s };
  }

  scoop(x, y, tapped) {
    if (this.left <= 0 || Math.hypot(x - this.door.x, y - this.door.y) > this.door.r * 1.05) return;
    if (!tapped && this.time - (this.scooped || 0) < 0.075) return;
    this.scooped = this.time;
    const n = Math.min(this.left, tapped ? SCOOP * 2 : SCOOP);
    this.left -= n;
    this.taken += n;
    this.sound.coin(Math.min(14, Math.floor(this.taken / 9)));
    this.fly(2, [x, y], this.purseAt, { up: 1.8 });
    this.burst(x, y, 4, '#ffe27a', 2.4);
    this.bump = 1;
    if (this.left > 0) return;
    this.state = 'empty';
    this.sound.fanfare();
    this.say(`Precies ${VAULT} dukaten! Drie keer geteld.`);
    this.later(2.1, () => this.change());
  }

  /** The cents become dukaten */
  change() {
    this.finish();
    this.state = 'done';
    this.sound.buy();
    this.say(!this.changed ? 'Geen centen gevonden? Volgende keer beter!' : this.fits < this.changed ? 'Je beurs zit propvol! Meer dan 200 dukaten past er niet in.' : `En ${this.cents} centen, dat maakt ${this.changed} dukaten. Alsjeblieft!`);
  }

  // ---------- Every frame ----------

  draw(ctx, width, height, dt) {
    const s = size(width, height);
    this.begin(ctx, width, height, dt, s);
    const { W, H } = this;
    const tall = H > W;
    this.door = tall ? { x: W / 2, y: H * 0.44, r: 3.5 } : { x: W * 0.6, y: H * 0.47, r: 3.6 };
    this.talk.t += dt;
    if (this.state === 'door' && this.turned >= TURNS) {
      this.state = 'opening';
      this.sound.vault();
      this.say(this.first ? 'Kijk eens aan… dat glimt!' : 'Hé… wie heeft dát daar opgehangen?');
    }
    if (this.state === 'opening') {
      this.open = Math.min(1, this.open + dt * 0.62);
      if (this.open >= 1) {
        this.state = this.first ? 'gold' : 'note';
        if (this.first) this.say('Schep maar op! Veeg over de dukaten.');
        else this.later(2.4, () => this.change());
      }
    }
    this.drawCave(ctx);
    this.drawInside(ctx);
    this.drawDoor(ctx);
    this.drawMole(ctx, tall);
    if (this.state === 'done') this.drawSum(ctx, tall);
    this.drawPurse(ctx);
  }

  /** Your purse with what you have scooped so far */
  drawPurse(ctx) {
    const { p } = this;
    const game = this.game;
    if (!this.paid && this.taken) this.game = { ...game, progress: { ...p, ducatsIn: p.ducatsIn + this.taken } };
    this.end(ctx, { list: false });
    this.game = game;
  }

  drawCave(ctx) {
    const { W, H } = this;
    this.wall ||= paintCave('rock', Math.min(70, this.s * this.dpr));
    const k = Math.max(1, H / CAVE.h);
    for (let x = 0; x < W; x += CAVE.w * k) ctx.drawImage(this.wall, x, 0, CAVE.w * k + 0.03, CAVE.h * k);
    ctx.fillStyle = gradient(ctx, 0, 0, 0, H, 'rgba(20,10,40,0.5)', 'rgba(20,10,40,0.1)', 'rgba(20,10,40,0.6)');
    ctx.fillRect(0, 0, W, H);
    // A floor of planks
    const y = this.door.y + this.door.r + 0.15;
    ctx.fillStyle = gradient(ctx, 0, y, 0, H, '#8a5a3c', '#4a2c26');
    ctx.fillRect(0, y, W, H - y);
    for (let x = -1; x < W + 1; x += 1.3) stroke(ctx, [x + (W / 2 - x) * 0.1, y, x - (W / 2 - x) * 0.12, H], 'rgba(40,18,20,0.6)', 0.05);
    stroke(ctx, [0, y, W, y], INK, 0.09);
    for (const x of [0.12, 0.93]) {
      glow(ctx, W * x, 2, 3.6, '#ffa04a', 0.55 + Math.sin(this.time * 7 + x) * 0.04);
      stroke(ctx, [W * x, 0, W * x, 1.5], INK, 0.06);
      box(ctx, W * x - 0.25, 1.5, 0.5, 0.66, 0.1, '#ffe9a0', 0.06);
      box(ctx, W * x - 0.33, 1.38, 0.66, 0.2, 0.06, '#5a4a78', 0.045);
    }
  }

  drawInside(ctx) {
    const { x, y, r } = this.door;
    const { time } = this;
    disc(ctx, x, y, r + 0.55, gradient(ctx, x - r, y - r, x + r, y + r, '#a898b8', '#6b5a86', '#3a2f58'), 0.12);
    for (let i = 0; i < 16; i++) disc(ctx, x + Math.cos(i * 0.3927) * (r + 0.28), y + Math.sin(i * 0.3927) * (r + 0.28), 0.12, GOLD, 0.04);
    if (!this.open) return;
    clipped(ctx, () => ctx.arc(x, y, r, 0, Math.PI * 2), () => {
      ctx.fillStyle = this.first ? gradient(ctx, 0, y - r, 0, y + r, '#5a2f1a', '#c9801e', '#ffd86a') : gradient(ctx, 0, y - r, 0, y + r, '#241a38', '#4a3a5c');
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      if (this.first) this.drawGold(ctx, x, y, r);
      else this.drawNote(ctx, x, y, r);
    });
    shape(ctx, () => ctx.arc(x, y, r, 0, Math.PI * 2), null, 0.13);
    if (this.left > 0) glow(ctx, x, y, r * 2.1, '#ffd23f', 0.5 * this.open + Math.sin(time * 3) * 0.04);
  }

  drawGold(ctx, x, y, r) {
    const { time } = this;
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698 + time * 0.12;
      poly(ctx, [x, y + 1, x + Math.cos(a) * r * 1.6, y + 1 + Math.sin(a) * r * 1.6, x + Math.cos(a + 0.3) * r * 1.6, y + 1 + Math.sin(a + 0.3) * r * 1.6], 'rgba(255,240,170,0.13)', 0);
    }
    // Shelves in the back with things of great-grandfather
    box(ctx, x - 3, y - 1.05, 6, 0.16, 0.03, '#7a4526', 0.05);
    letters(ctx, 'OPA’S BESTE WANTEN', x - 1.35, y - 1.4, 0.2, { fill: '#ffe9a0', edge: INK, line: 0.2 });
    box(ctx, x + 0.4, y - 1.75, 0.95, 0.7, 0.06, '#a8433f', 0.05);
    box(ctx, x + 0.32, y - 1.9, 1.11, 0.24, 0.05, '#c4605a', 0.05);
    for (const d of [1.75, 2.1]) oval(ctx, x + d, y - 1.32, 0.16, 0.27, '#5a9ac8', 0.045);
    const n = Math.ceil((HEAP.length * this.left) / VAULT);
    const pic = this.coin();
    for (let i = 0; i < n; i++) {
      const c = HEAP[i];
      at(ctx, x + c.x * (r / 3.6), y + (c.y + 0.75) * (r / 3.6), () => ctx.drawImage(pic, -c.size * 1.15, -c.size * 1.15, c.size * 2.3, c.size * 2.3), c.turn, 1, c.flat);
    }
    for (let i = 0; i < 9; i++) if (this.left > i * 14) twinkle(ctx, x + Math.sin(i * 2.4) * 2.1, y + 1.7 - ((i * 0.53) % 1.7), Math.max(0, Math.sin(time * 3 + i * 1.7)) * 0.42, '#ffffff');
    if (this.state === 'gold' && this.left === VAULT) {
      // A hand shows how
      const k = (time * 0.6) % 1;
      const hx = x - 1.5 + smooth(k) * 3;
      const hy = y + 0.9 + Math.sin(k * 6) * 0.2;
      shape(ctx, () => {
        ctx.moveTo(hx - 0.14, hy + 0.1);
        ctx.lineTo(hx - 0.14, hy - 0.4);
        ctx.quadraticCurveTo(hx, hy - 0.62, hx + 0.12, hy - 0.4);
        ctx.lineTo(hx + 0.12, hy - 0.05);
        ctx.quadraticCurveTo(hx + 0.6, hy - 0.1, hx + 0.55, hy + 0.3);
        ctx.quadraticCurveTo(hx + 0.5, hy + 0.75, hx + 0.1, hy + 0.75);
        ctx.quadraticCurveTo(hx - 0.35, hy + 0.65, hx - 0.38, hy + 0.2);
        ctx.closePath();
      }, '#ffffff', 0.06);
    }
  }

  /** One dukaat as a picture: there are many */
  coin() {
    if (!this.pic) {
      this.pic = document.createElement('canvas');
      this.pic.width = this.pic.height = 96;
      const g = this.pic.getContext('2d');
      g.setTransform(40, 0, 0, 40, 48, 48);
      coin(g, 0, 0, 1);
    }
    return this.pic;
  }

  drawNote(ctx, x, y, r) {
    const { time } = this;
    // A web with its maker
    for (let i = 0; i < 6; i++) stroke(ctx, [x + r * 0.62, y - r * 0.72, x + r * 0.62 + Math.cos(1.2 + i * 0.42) * 2.4, y - r * 0.72 + Math.sin(1.2 + i * 0.42) * 2.4], 'rgba(230,220,255,0.5)', 0.03);
    for (const d of [0.7, 1.25, 1.8]) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) ctx.lineTo(x + r * 0.62 + Math.cos(1.2 + i * 0.42) * d, y - r * 0.72 + Math.sin(1.2 + i * 0.42) * d);
      ctx.lineWidth = 0.025;
      ctx.strokeStyle = 'rgba(230,220,255,0.5)';
      ctx.stroke();
    }
    at(ctx, x + r * 0.4, y + 0.9 + Math.sin(time * 1.5) * 0.35, () => {
      stroke(ctx, [0, -6, 0, -0.5], 'rgba(230,220,255,0.6)', 0.025);
      drawCritter(ctx, 'spider', { bust: true, time, seed: 2 });
    }, 0, 0.85);
    at(ctx, x - 0.75, y + 0.15, () => {
      parchment(ctx, -1.5, -1.15, 3, 2.3, { seed: 21, corners: false });
      letters(ctx, 'Alles op!', 0, -0.6, 0.46, { fill: '#7a2f3f' });
      letters(ctx, 'Groetjes,', 0, 0, 0.32, { fill: '#4a2f3a', weight: 700 });
      letters(ctx, 'jij', 0, 0.45, 0.42, { fill: '#4a2f3a' });
      disc(ctx, 0, -1.02, 0.09, '#c4303a', 0.03);
    }, -0.05);
  }

  /** The door with its wheel; it rolls away to the right */
  drawDoor(ctx) {
    const { r } = this.door;
    const k = smooth(this.open);
    const x = this.door.x + k * (this.W - this.door.x + r + 1);
    const { y } = this.door;
    if (k >= 1) return;
    at(ctx, x, y, () => {
      disc(ctx, 0, 0, r, gradient(ctx, -r, -r, r, r, '#fff0b8', '#e0a83a', '#9a6420', '#5f3a14'), 0.13);
      disc(ctx, 0, 0, r * 0.84, gradient(ctx, -r, -r, r, r, '#c98a2b', '#f2c45a', '#b5761c'), 0.06);
      for (let i = 0; i < 12; i++) at(ctx, 0, 0, () => {
        disc(ctx, r * 0.92, 0, 0.13, '#fff3c4', 0.04);
      }, i * 0.5236);
      box(ctx, -1.35, -r * 0.72, 2.7, 0.86, 0.14, '#3b2a5c', 0.06);
      letters(ctx, '1272', 0, -r * 0.72 + 0.46, 0.76, { fill: '#ffe27a' });
      // The bolts go in while you turn
      const out = 0.55 * (1 - clamp(this.turned / TURNS));
      for (let i = 0; i < 4; i++) at(ctx, 0, 0, () => box(ctx, r * 0.6, -0.17, r * 0.24 + out, 0.34, 0.08, '#d9dce8', 0.05), i * 1.571 + 0.785);
      at(ctx, 0, 0.42, () => {
        for (let i = 0; i < 6; i++) at(ctx, 0, 0, () => {
          tube(ctx, () => {
            ctx.moveTo(0.3, 0);
            ctx.lineTo(1.35, 0);
          }, '#c0c6d6', 0.16, 0.05);
          disc(ctx, 1.62, 0, 0.23, '#d9543f', 0.055);
        }, i * 1.0472);
        shape(ctx, () => ctx.arc(0, 0, 1.18, 0, Math.PI * 2), null, 0.3, INK);
        shape(ctx, () => ctx.arc(0, 0, 1.18, 0, Math.PI * 2), null, 0.19, '#e8ecf6');
        disc(ctx, 0, 0, 0.42, gradient(ctx, -0.4, -0.4, 0.4, 0.4, '#ffffff', '#8a90a8'), 0.06);
      }, this.turned * Math.PI * 2);
      if (this.state === 'door') {
        // An arrow around the wheel
        const a = this.time * 2.4;
        ctx.beginPath();
        ctx.arc(0, 0.42, 2.12, a, a + 1.5);
        ctx.lineWidth = 0.3;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.lineWidth = 0.17;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        at(ctx, Math.cos(a + 1.5) * 2.12, 0.42 + Math.sin(a + 1.5) * 2.12, () => poly(ctx, [-0.32, -0.02, 0.32, -0.02, 0, 0.5], '#ffffff', 0.06), a + 1.5);
      }
    }, (k * (this.W - this.door.x + r + 1)) / r);
  }

  drawMole(ctx, tall) {
    const { W, H } = this;
    const s = tall ? 1.9 : 2.5;
    const x = tall ? 1.6 : 2.2;
    const y = H - (tall ? 1.9 : 0.45);
    at(ctx, x, y, () => drawCritter(ctx, 'mole', { time: this.time, talk: this.talk.t < 0.4 + this.talk.text.length * 0.045, hold: (g) => {
      stroke(g, [0, 0, 0, 0.1], INK, 0.04);
      box(g, -0.09, 0.1, 0.18, 0.24, 0.04, '#ffe9a0', 0.03);
      glow(g, 0, 0.2, 0.9, '#ffb45a', 0.7);
    } }), 0, s);
    const o = { size: Math.max(0.36, 14 / this.s), show: smooth(clamp(this.talk.t * 5)) };
    if (tall) bubble(ctx, this.talk.text, x + 1.3, y - s * 1.05, { ...o, side: -1, width: W - 4.1 });
    else bubble(ctx, this.talk.text, x + 0.2, y - s * 1.55, { ...o, width: 3.9, minX: 0.25, maxX: this.door.x - this.door.r - 0.3 });
  }

  /** What you take home */
  drawSum(ctx, tall) {
    const { W, H } = this;
    this.shown01 = Math.min(1, (this.shown01 || 0) + 0.05);
    const w = tall ? W - 1 : 6.6;
    const h = 5.3;
    const x = tall ? 0.5 : this.door.x - w / 2;
    const y = (tall ? this.door.y - h / 2 : H / 2 - h / 2 - 0.1) + (1 - smooth(this.shown01)) * 1.5;
    ctx.save();
    ctx.globalAlpha = smooth(this.shown01);
    parchment(ctx, x, y, w, h, { seed: 14 });
    letters(ctx, 'Uit de diepte', x + w / 2, y + 0.72, 0.58, { fill: '#6a2a14' });
    const t = Math.max(0.38, 15 / this.s);
    const row = (label, n, ry, copper) => {
      letters(ctx, label, x + 0.6, ry, t, { font: SANS, weight: 700, align: 'left', fill: '#4a3222' });
      letters(ctx, String(n), x + w - 1.15, ry, t * 1.25, { font: SANS, align: 'right', fill: copper ? '#8a4422' : '#8a5a14' });
      coin(ctx, x + w - 0.75, ry, t * 0.62, 0, copper);
    };
    if (this.first) row('Uit jouw kluis', VAULT, y + 1.55);
    else row('Centen gevonden', this.cents, y + 1.55, true);
    row(this.first ? `${this.cents} centen, voor` : `${CENTS} centen is 1 dukaat, dus`, this.changed, y + 2.3);
    stroke(ctx, [x + 0.6, y + 2.75, x + w - 0.5, y + 2.75], '#a86a34', 0.05);
    row('In je beurs', purse(this.p), y + 3.2);
    const bh = Math.max(0.95, 46 / this.s);
    this.button(ctx, { x: x + 0.6, y: y + h - bh - 0.45, w: w - 1.2, h: bh }, 'Terug naar boven', () => this.close(), { color: '#d9543f' });
    ctx.restore();
  }
}
