/**
 * The letter from Toverschool Goudvonk, a scene on the stage: the goose of the post drops it the first time you come into the
 * Kaarslichtsteeg. It says what you need for school. Later you can read it again, with ticks at what you have.
 */

import { INK, SANS, at, box, clamp, dark, disc, glow, gradient, letters, lerp, light, oval, poly, shape, smooth, stroke, tube, twinkle, wrap } from './brush.js';
import { LIST, listDone, owns } from './goods.js';
import { GOLD } from './parts.js';
import { Scene } from './scene.js';
import { paragraph, parchment } from './ui.js';
import { drawWare } from './wares.js';

const FALL = 2.4; // seconds until the letter lies there

/** The goose of the post, flying to the right */
function drawGoose(ctx, time, letter) {
  const flap = Math.sin(time * 8);
  const wing = (color) => shape(ctx, () => {
    ctx.moveTo(-0.3, -0.05);
    ctx.quadraticCurveTo(-0.7, -0.5 - flap * 0.9, -1, -0.7 - flap * 1.1);
    ctx.quadraticCurveTo(-0.1, -0.75 - flap * 0.8, 0.4, -0.05);
    ctx.closePath();
  }, color, 0.05);
  at(ctx, 0.12, -0.03, () => wing('#cfd4e4'));
  poly(ctx, [-0.75, -0.02, -1.25, -0.16, -1.2, 0.1, -0.72, 0.16], '#dfe3ee', 0.045);
  oval(ctx, 0, 0.06, 0.86, 0.36, gradient(ctx, 0, -0.3, 0, 0.4, '#ffffff', '#d4daea'), 0.05);
  tube(ctx, () => {
    ctx.moveTo(0.66, 0);
    ctx.quadraticCurveTo(1.1, -0.1, 1.3, -0.5);
  }, '#ffffff', 0.24, 0.05);
  disc(ctx, 1.36, -0.62, 0.22, '#ffffff', 0.05);
  poly(ctx, [1.52, -0.7, 1.95, -0.58, 1.52, -0.48], '#f08a2e', 0.045);
  disc(ctx, 1.4, -0.66, 0.04, INK, 0);
  // The cap and the bag of the post
  shape(ctx, () => {
    ctx.moveTo(1.13, -0.76);
    ctx.quadraticCurveTo(1.2, -1.08, 1.46, -0.98);
    ctx.lineTo(1.54, -0.8);
    ctx.lineTo(1.74, -0.76);
    ctx.closePath();
  }, '#d9743a', 0.045);
  disc(ctx, 1.36, -0.9, 0.06, GOLD, 0.02);
  stroke(ctx, [0.6, -0.18, 0.1, 0.42], '#8a4a24', 0.08);
  box(ctx, -0.22, 0.24, 0.56, 0.4, 0.07, '#a8623a', 0.045);
  disc(ctx, 0.06, 0.46, 0.05, GOLD, 0.02);
  wing('#ffffff');
  if (letter) drawEnvelope(ctx, 1.85, -0.25, 0.42);
}

function drawEnvelope(ctx, x, y, s, open = 0) {
  at(ctx, x, y, () => {
    box(ctx, -0.95, -0.55, 2.02, 1.27, 0.06, 'rgba(20,10,36,0.35)', 0);
    box(ctx, -1, -0.62, 2, 1.25, 0.05, gradient(ctx, 0, -0.6, 0, 0.6, '#fff6dc', '#ecd3a0'), 0.055);
    stroke(ctx, [-0.96, 0.58, -0.1, 0], 'rgba(120,80,40,0.55)', 0.03);
    stroke(ctx, [0.96, 0.58, 0.1, 0], 'rgba(120,80,40,0.55)', 0.03);
    poly(ctx, [-1, -0.6, 0, 0.18 - open * 1.5, 1, -0.6], light('#ecd3a0', 0.35), 0.05);
    if (open > 0.2) return;
    for (let i = 0; i < 8; i++) disc(ctx, Math.cos(i * 0.785) * 0.2, 0.14 + Math.sin(i * 0.785) * 0.2, 0.08, '#c4303a', 0);
    disc(ctx, 0, 0.14, 0.23, '#c4303a', 0);
    disc(ctx, 0, 0.14, 0.17, null, 0.025, dark('#c4303a', 0.4));
    letters(ctx, 'G', 0, 0.15, 0.27, { fill: '#ffd9a0' });
  }, 0, s);
}

export class Letter extends Scene {
  /** game: see scene.js. again: you have read it before */
  constructor(game, again) {
    super(game);
    this.opened = again ? 1 : 0;
    this.state = again ? 'read' : 'fly';
    if (!again) {
      this.sound.goose();
      this.later(FALL - 0.4, () => this.sound.page());
      this.later(FALL, () => (this.state = 'lies'));
    }
  }

  tap() {
    if (this.state !== 'lies') return;
    this.state = 'read';
    this.sound.page();
    this.sound.sparkle();
    this.burst(this.W / 2, this.H / 2, 40, ['#ffe27a', '#ffffff', '#ffb04a'], 5, 0.3);
  }

  draw(ctx, width, height, dt) {
    const tall = height > width * 1.05;
    this.begin(ctx, width, height, dt, tall ? Math.min(width / 9, height / 12.6) : Math.min(width / 14, height / 9.6));
    const { W, H, time } = this;
    ctx.fillStyle = gradient(ctx, 0, 0, 0, H, '#1a1246', '#4a2a7a', '#a8528a');
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 46; i++) twinkle(ctx, ((i * 0.618) % 1) * W, ((i * 0.7549 + 0.2) % 1) * H, 0.05 + Math.abs(Math.sin(time * 1.3 + i)) * 0.07, '#fff6d0', 0.8);
    glow(ctx, W / 2, H / 2, W * 0.6, '#ffb45a', 0.4);
    if (this.state === 'read') {
      this.opened = Math.min(1, this.opened + dt * 1.7);
      this.drawLetter(ctx, tall);
    } else {
      const k = clamp(time / FALL);
      const gx = lerp(-2.5, W + 3.5, k);
      const gy = H * 0.24 + Math.sin(time * 2) * 0.3;
      const f = clamp((time - FALL * 0.45) / (FALL * 0.55));
      if (this.state === 'fly') at(ctx, gx, gy, () => drawGoose(ctx, time, f <= 0), -0.05, 1.5);
      if (f > 0) {
        const y = lerp(H * 0.24, H * 0.5, smooth(f));
        const sway = Math.sin(f * 9) * (1 - f);
        glow(ctx, W / 2 + sway, y, 4.5, '#ffe27a', 0.5 * f);
        at(ctx, W / 2 + sway, y, () => drawEnvelope(ctx, 0, 0, lerp(0.6, 2, smooth(f))), sway * 0.4 + (this.state === 'lies' ? Math.sin(time * 5) * 0.025 : 0));
      }
      if (this.state === 'lies') {
        this.title(ctx, 'Post voor jou!', W / 2, H * 0.5 - 2.3, 0.95, W * 0.85);
        letters(ctx, 'Tik op de brief', W / 2, H * 0.5 + 2.1 + Math.sin(time * 4) * 0.06, Math.max(0.42, this.text * 1.2), { font: SANS, fill: '#ffffff', edge: INK, line: 0.2 });
      }
    }
    this.end(ctx, { hud: false });
  }

  drawLetter(ctx, tall) {
    const { W, H } = this;
    const k = smooth(this.opened);
    const w = tall ? W - 0.7 : Math.min(W - 1.6, 12.2);
    const h = H - (tall ? 1.7 : 0.7);
    const x = (W - w) / 2;
    const y = tall ? 1.25 : 0.35;
    ctx.save();
    ctx.globalAlpha = clamp(k * 1.5);
    at(ctx, W / 2, y + h / 2, () => {
      ctx.translate(-W / 2, -y - h / 2);
      parchment(ctx, x, y, w, h, { seed: 17 });
      const t = Math.max(0.33, this.text);
      const text = { font: SANS, weight: 600, fill: '#4a3222', align: 'left' };
      this.head(ctx, W / 2, y + 0.75);
      const bh = Math.max(0.9, 46 / this.s);
      const done = listDone(this.p);
      const label = this.p.magic.includes('letter') ? 'Terug naar de steeg' : 'Op naar de winkels!';
      if (tall) {
        const at0 = paragraph(ctx, this.words, x + 0.5, y + 1.75, w - 1, t, text);
        const step = Math.min(0.88, (y + h - bh - 1.9 - at0) / LIST.length);
        this.list(ctx, x + 0.6, at0 + 0.35, w - 1.2, step, t);
        letters(ctx, 'Professor Gans, hoofd der school', W / 2, y + h - bh - 0.95, t * 1.05, { fill: '#6a2a14', turn: -0.02 });
      } else {
        const half = w * 0.47;
        const end = paragraph(ctx, this.words, x + 0.55, y + 1.75, half - 0.7, t, text);
        letters(ctx, 'Professor Gans', x + 0.55, end + 0.45, t * 1.3, { fill: '#6a2a14', align: 'left', turn: -0.03 });
        letters(ctx, 'hoofd der school', x + 0.6, end + 0.45 + t * 1.3, t * 0.9, { ...text });
        this.list(ctx, x + half + 0.35, y + 1.95, w - half - 0.9, Math.min(0.92, (h - bh - 2.9) / LIST.length), t);
      }
      this.button(ctx, tall ? { x: W / 2 - 2.8, y: y + h - bh - 0.45, w: 5.6, h: bh } : { x: x + w * 0.5, y: y + h - bh - 0.45, w: w * 0.45, h: bh }, done ? 'Alles heb ik!' : label, () => this.close(), { color: '#d9543f' });
    }, (1 - k) * -0.12, 0.6 + 0.4 * k);
    ctx.restore();
  }

  head(ctx, x, y) {
    this.title(ctx, 'Toverschool Goudvonk', x, y, 0.72, Math.min(this.W - 3.4, 8), ['#ffe08a', '#f0a03a', '#d9622e']);
  }

  get words() {
    return 'Beste tovenaar in de dop,\nHoera, er is een plekje voor je! Neem alles mee wat op deze lijst staat. Een uil of een bezem mag ook, maar dat hoeft niet.\nGeld? Je opa heeft gespaard, in kluis 1272 van De Mollenbank. Heb je alles? Dan wacht de schuit aan de steiger.';
  }

  list(ctx, x, y, w, step, t) {
    LIST.forEach((item, i) => {
      const cy = y + step * (i + 0.5);
      const have = owns(this.p, item.id);
      ctx.save();
      if (!have && this.p.magic.includes('vault')) ctx.globalAlpha *= 0.85;
      at(ctx, x + step * 0.45, cy, () => drawWare(ctx, item.id, this.time), 0, step * 0.88);
      ctx.restore();
      const name = item.name[0].toUpperCase() + item.name.slice(1);
      const tx = x + step * 1.1;
      const room = w - step * 1.1 - 0.55;
      const font = { font: SANS, weight: 800, align: 'left', fill: have ? '#2f7a4a' : '#4a2a18' };
      const rows = wrap(ctx, name, room, t, font);
      rows.forEach((row, j) => letters(ctx, row, tx, cy + (j - (rows.length - 1) / 2) * t * 1.08, t, font));
      if (have) stroke(ctx, [x + w - 0.42, cy, x + w - 0.27, cy + 0.15, x + w, cy - 0.2], '#2f9f4a', 0.1);
      else box(ctx, x + w - 0.38, cy - 0.18, 0.36, 0.36, 0.06, 'rgba(255,255,255,0.5)', 0.04, '#8a5a34');
    });
  }
}
