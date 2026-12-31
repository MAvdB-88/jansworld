/**
 * The stone sun in the wall behind café Het Zonnetje. It sleeps, until someone says the right spell (spell.js): then its
 * stones turn away and you can step through, into the Kaarslichtsteeg.
 */

import { INK, at, blocks, box, clipped, dark, disc, glow, gradient, letters, lerp, light, oval, poly, rng, shape, smooth, star, stroke, twinkle } from './brush.js';

const TAU = Math.PI * 2;
const STONE = '#d6bd86';
const PIECES = 9;

/** The ring of blue and white tiles, as around the gate on the other side (houses.js). r: of the opening */
export function drawRing(ctx, r, { lit = 0, time = 0 } = {}) {
  const k = r / 1.55;
  disc(ctx, 0, 0, r + 0.42 * k, '#d9cfbb', 0.07 * k);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU;
    at(ctx, Math.cos(a) * (r + 0.21 * k), Math.sin(a) * (r + 0.21 * k), () => {
      box(ctx, -0.17, -0.2, 0.34, 0.4, 0.03, i % 2 ? '#eef2f5' : '#3b6fc0', 0.03);
      shape(ctx, () => star(ctx, 0, 0, 0.1, 4, 0.4), i % 2 ? '#3b6fc0' : '#eef2f5', 0);
    }, a, k);
    const on = lit * 22 - i;
    if (on > 0) glow(ctx, Math.cos(a) * (r + 0.21 * k), Math.sin(a) * (r + 0.21 * k), 0.5 * k, '#ffe27a', Math.min(1, on) * (0.7 + Math.sin(time * 6 + i) * 0.2));
  }
}

/** The stones without the face: rays around a disc, moss and cracks */
function paintStones(ctx, r) {
  const n = rng(77);
  clipped(ctx, () => ctx.arc(0, 0, r, 0, TAU), () => {
    blocks(ctx, -r, -r, r * 2, r * 2, '#b9a274', n, r * 0.36);
    ctx.fillStyle = gradient(ctx, -r, -r, r, r, 'rgba(255,246,214,0.35)', 'rgba(255,246,214,0)', 'rgba(50,30,60,0.35)');
    ctx.fillRect(-r, -r, r * 2, r * 2);
  });
  for (let i = 0; i < 16; i++) {
    at(ctx, 0, 0, () => {
      if (i % 2) poly(ctx, [r * 0.56, -r * 0.1, r * 0.95, 0, r * 0.56, r * 0.1], gradient(ctx, 0, -r * 0.1, 0, r * 0.1, light(STONE, 0.3), dark(STONE, 0.2)), r * 0.03);
      else shape(ctx, () => {
        ctx.moveTo(r * 0.55, -r * 0.11);
        ctx.bezierCurveTo(r * 0.7, -r * 0.16, r * 0.74, r * 0.06, r * 0.96, -r * 0.03);
        ctx.bezierCurveTo(r * 0.8, r * 0.18, r * 0.68, r * 0.06, r * 0.55, r * 0.11);
        ctx.closePath();
      }, gradient(ctx, 0, -r * 0.1, 0, r * 0.1, light(STONE, 0.42), STONE, dark(STONE, 0.14)), r * 0.03);
    }, (i / 16) * TAU);
  }
  disc(ctx, 0, 0, r * 0.6, gradient(ctx, -r * 0.5, -r * 0.5, r * 0.5, r * 0.5, light(STONE, 0.5), STONE, dark(STONE, 0.22)), r * 0.038);
  for (const [x, y, s] of [[-0.72, 0.5, 0.17], [-0.6, 0.66, 0.13], [0.1, 0.9, 0.16], [0.68, 0.56, 0.12], [-0.86, 0.2, 0.09]]) {
    for (let i = 0; i < 6; i++) disc(ctx, (x + (n() - 0.5) * s) * r, (y + (n() - 0.5) * s) * r, s * r * (0.3 + n() * 0.35), i % 2 ? '#7aa04a' : '#94b85c', 0);
  }
  stroke(ctx, [r * 0.3, -r * 0.5, r * 0.36, -r * 0.36, r * 0.29, -r * 0.24], 'rgba(60,40,50,0.4)', r * 0.018);
  stroke(ctx, [-r * 0.45, r * 0.3, -r * 0.34, r * 0.36, -r * 0.3, r * 0.47], 'rgba(60,40,50,0.4)', r * 0.018);
}

/** awake: 0 asleep to 1, talk, time, sneeze: 0 to 1 */
function drawFace(ctx, r, { awake = 0, talk = false, time = 0, sneeze = 0, look = 0 }) {
  const breath = Math.sin(time * 1.5);
  for (const s of [-1, 1]) {
    const x = s * r * 0.21;
    const y = -r * 0.1;
    oval(ctx, s * r * 0.33, r * 0.13, r * 0.11, r * 0.075, 'rgba(232,120,80,0.35)', 0);
    if (awake > 0.05 && !sneeze) {
      const open = smooth(Math.min(1, awake)) * (time % 3.7 < 0.13 ? 0.1 : 1);
      oval(ctx, x, y, r * 0.105, r * 0.125 * open, '#fffbe8', r * 0.026);
      if (open > 0.3) {
        disc(ctx, x + look * r * 0.04, y + r * 0.01, r * 0.062, '#c4641a', r * 0.014);
        disc(ctx, x + look * r * 0.04, y + r * 0.01, r * 0.03, INK, 0);
        disc(ctx, x + look * r * 0.04 - r * 0.024, y - r * 0.02, r * 0.018, '#fff', 0);
      }
    } else if (sneeze) stroke(ctx, [x - s * r * 0.09, y - r * 0.06, x + s * r * 0.06, y, x - s * r * 0.09, y + r * 0.06], INK, r * 0.035);
    else {
      ctx.beginPath();
      ctx.arc(x, y - r * 0.03, r * 0.105, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.lineWidth = r * 0.032;
      ctx.strokeStyle = '#5a3a2c';
      ctx.stroke();
      for (const d of [-1, 0, 1]) stroke(ctx, [x + d * r * 0.065, y + r * (0.06 - Math.abs(d) * 0.02), x + d * r * 0.085, y + r * (0.115 - Math.abs(d) * 0.02)], '#5a3a2c', r * 0.022);
    }
    // Brows
    const lift = awake * 0.05 + (sneeze ? 0.03 : 0);
    ctx.beginPath();
    ctx.arc(x, y - r * (0.05 + lift), r * 0.15, 1.22 * Math.PI, 1.78 * Math.PI);
    ctx.lineWidth = r * 0.038;
    ctx.strokeStyle = dark(STONE, 0.42);
    ctx.stroke();
  }
  shape(ctx, () => {
    ctx.moveTo(-r * 0.03, -r * 0.05);
    ctx.quadraticCurveTo(-r * 0.12, r * 0.12, 0, r * 0.13);
    ctx.quadraticCurveTo(r * 0.1, r * 0.13, r * 0.05, r * 0.05);
  }, light(STONE, 0.2), r * 0.022);
  if (awake > 0.3 && !talk && !sneeze) {
    ctx.beginPath();
    ctx.arc(0, r * 0.17, r * 0.19, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#7a2a30';
    ctx.fill();
    ctx.lineWidth = r * 0.03;
    ctx.strokeStyle = INK;
    ctx.lineJoin = 'round';
    ctx.stroke();
  } else {
    const wide = talk ? 0.09 + Math.abs(Math.sin(time * 11)) * 0.06 : sneeze ? 0.17 : 0.055 + breath * 0.02;
    oval(ctx, 0, r * 0.29, r * (0.06 + wide * 0.4), r * wide, '#7a2a30', r * 0.028);
  }
}

/** What you see through the gate: the Kaarslichtsteeg in the evening, behind light that goes round */
export function drawThrough(ctx, r, time) {
  clipped(ctx, () => ctx.arc(0, 0, r, 0, TAU), () => {
    ctx.fillStyle = gradient(ctx, 0, -r, 0, r, '#221650', '#5a3a9a', '#c86a9a', '#ffb06a');
    ctx.fillRect(-r, -r, r * 2, r * 2);
    for (let i = 0; i < 14; i++) twinkle(ctx, Math.sin(i * 12.9) * r * 0.9, -r * 0.9 + ((i * 0.37) % 0.8) * r, r * (0.03 + Math.abs(Math.sin(time * 2 + i)) * 0.035), '#fff6d0');
    const houses = [[-1, 0.62, 0.5], [-0.62, 0.95, 0.42], [-0.24, 0.7, 0.4], [0.14, 1.05, 0.44], [0.54, 0.78, 0.5]];
    for (const [x, h, w] of houses) {
      poly(ctx, [x * r, r, x * r, r * (1 - h), (x + w / 2) * r, r * (0.74 - h), (x + w) * r, r * (1 - h), (x + w) * r, r], '#2c1c50', r * 0.02);
      for (let i = 0; i < 3; i++) box(ctx, (x + w * (i % 2 ? 0.6 : 0.2)) * r, r * (1.12 - h + i * 0.2), w * r * 0.2, r * 0.11, 0.02, '#ffcf6a', 0);
    }
    ctx.fillStyle = '#3a2650';
    ctx.fillRect(-r, r * 0.72, r * 2, r);
    for (const x of [-0.7, -0.05, 0.6]) glow(ctx, x * r, r * 0.55, r * 0.55, '#ffb04a', 0.8 + Math.sin(time * 7 + x * 9) * 0.1);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      for (let k = 0; k <= 32; k++) {
        const a = time * 1.3 + (i * TAU) / 4 + k * 0.14;
        const d = r * (0.12 + (k / 32) * 0.92);
        ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
      }
      ctx.lineWidth = r * 0.06;
      ctx.strokeStyle = `rgba(255,246,200,${0.2 + (i % 2) * 0.12})`;
      ctx.stroke();
    }
  });
}

/** The sun in its ring, around (0, 0). It keeps a picture of its stones */
export class StoneSun {
  release() {
    if (this.pic) this.pic.width = this.pic.height = 0;
    this.pic = null;
  }

  /** o: time, px (pixels in a unit), awake, talk, sneeze, look, lit (0 to 1: the tiles shine one by one), open (0 to 1) */
  draw(ctx, r, o) {
    const { time, open = 0 } = o;
    const px = Math.max(20, Math.round(o.px));
    if (!this.pic || this.px !== px) {
      this.release();
      this.px = px;
      this.pic = document.createElement('canvas');
      this.pic.width = this.pic.height = Math.ceil(r * 2.02 * px);
      const g = this.pic.getContext('2d');
      g.setTransform(px, 0, 0, px, this.pic.width / 2, this.pic.width / 2);
      paintStones(g, r);
    }
    const half = this.pic.width / 2 / px;
    drawRing(ctx, r, { lit: o.lit, time });
    if (open <= 0) {
      ctx.drawImage(this.pic, -half, -half, half * 2, half * 2);
      drawFace(ctx, r, o);
      shape(ctx, () => ctx.arc(0, 0, r, 0, TAU), null, r * 0.045);
      return;
    }
    drawThrough(ctx, r, time);
    glow(ctx, 0, 0, r * 2.2, '#ffd97a', 0.5 * open);
    // Every stone turns away behind the ring, one after the other
    clipped(ctx, () => ctx.arc(0, 0, r, 0, TAU), () => {
      for (let i = 0; i < PIECES; i++) {
        const k = smooth(Math.min(1, Math.max(0, open * 1.7 - (i / PIECES) * 0.7)));
        if (k >= 1) continue;
        const a = (i / PIECES) * TAU;
        const mid = a + Math.PI / PIECES;
        at(ctx, Math.cos(mid) * r * 1.35 * k, Math.sin(mid) * r * 1.35 * k, () => {
          const wedge = () => {
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, r * 1.02, a, a + TAU / PIECES);
            ctx.closePath();
          };
          clipped(ctx, wedge, () => {
            ctx.drawImage(this.pic, -half, -half, half * 2, half * 2);
            drawFace(ctx, r, { ...o, awake: 1 });
          });
          shape(ctx, wedge, null, r * 0.03);
        }, k * 1.1, lerp(1, 0.75, k));
      }
    });
    shape(ctx, () => ctx.arc(0, 0, r, 0, TAU), null, r * 0.045);
  }
}

/** Z z z: rising from someone who sleeps */
export function snore(ctx, x, y, size, time) {
  for (let i = 0; i < 3; i++) {
    const k = (time * 0.32 + i / 3) % 1;
    ctx.save();
    ctx.globalAlpha *= Math.sin(k * Math.PI);
    letters(ctx, 'z', x + k * size * 2.6 + Math.sin(k * 7) * size * 0.3, y - k * size * 4.2, size * (0.6 + k), { fill: '#ffffff', edge: INK, line: 0.2, turn: 0.2 - k * 0.4 });
    ctx.restore();
  }
}
