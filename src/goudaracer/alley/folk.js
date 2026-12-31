/**
 * The animals of Gouda who live in the Kaarslichtsteeg, seen from the side: the shopkeepers, passers-by and owls.
 * (0, 0) is where they stand, and they look to the right; about 1.5 units high. With bust they are drawn from the chest
 * up, for behind a counter or in a hole.
 */

import { INK, alpha, at, box, clipped, dark, disc, gradient, light, oval, poly, shape, star, stroke, tube } from './brush.js';
import { GOLD } from './parts.js';

const TAU = Math.PI * 2;

// ---------- Faces ----------

/** An eye with a white; look: -1 to 1 */
function eye(ctx, x, y, r, { blink, look = 0.35, iris = '#241636', lash = false }) {
  if (blink) {
    ctx.beginPath();
    ctx.arc(x, y - r * 0.2, r * 0.85, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.lineWidth = r * 0.36;
    ctx.strokeStyle = INK;
    ctx.stroke();
    return;
  }
  oval(ctx, x, y, r * 0.86, r, '#ffffff', r * 0.24);
  disc(ctx, x + look * r * 0.4, y + r * 0.08, r * 0.56, iris, 0);
  if (iris !== '#241636') disc(ctx, x + look * r * 0.46, y + r * 0.08, r * 0.32, '#1a1026', 0);
  disc(ctx, x + look * r * 0.4 - r * 0.18, y - r * 0.18, r * 0.2, '#ffffff', 0);
  if (lash) for (const a of [-2.5, -1.9, -1.3]) stroke(ctx, [x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r, x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.45], INK, r * 0.18);
}

/** A small dark eye, as mice have */
function bead(ctx, x, y, r, blink) {
  if (blink) {
    stroke(ctx, [x - r, y, x + r, y], INK, r * 0.6);
    return;
  }
  oval(ctx, x, y, r * 0.9, r, '#1a1026', 0);
  disc(ctx, x - r * 0.25, y - r * 0.35, r * 0.34, '#fff', 0);
}

function spectacles(ctx, x0, x1, y, r, color = GOLD) {
  for (const x of [x0, x1]) disc(ctx, x, y, r, 'rgba(214,240,255,0.32)', r * 0.24, INK);
  for (const x of [x0, x1]) shape(ctx, () => ctx.arc(x, y, r, 0, TAU), null, r * 0.13, color);
  stroke(ctx, [x0 + r, y - r * 0.15, x1 - r, y - r * 0.15], INK, r * 0.2);
}

function smile(ctx, x, y, w, talk, time) {
  const open = talk ? Math.abs(Math.sin(time * 11)) * 0.8 + 0.15 : 0;
  if (open) {
    shape(ctx, () => {
      ctx.moveTo(x - w / 2, y);
      ctx.quadraticCurveTo(x, y + w * (0.35 + open * 0.75), x + w / 2, y);
      ctx.quadraticCurveTo(x, y + w * 0.12, x - w / 2, y);
    }, '#8a2a3a', w * 0.1);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x, y + w * 0.5, x + w / 2, y);
  ctx.lineWidth = w * 0.13;
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.stroke();
}

const whiskers = (ctx, x, y, s, sides = [1, -1]) => {
  for (const d of sides) for (const k of [-0.4, 0, 0.4]) stroke(ctx, [x + d * s * 0.3, y + k * s * 0.35, x + d * s * 1.15, y + k * s], alpha(INK, 0.75), 0.014);
};
const blush = (ctx, x, y, r) => oval(ctx, x, y, r, r * 0.7, 'rgba(255,110,120,0.35)', 0);
const furry = (ctx, x, y, r, c) => gradient(ctx, x - r, y - r, x + r, y + r, light(c, 0.28), c, dark(c, 0.25));

/** Every head is drawn around (0, 0) and is about 0.7 wide. o: blink, talk, time, look */
const HEADS = {
  mole(ctx, o) {
    const c = '#6a5f80';
    oval(ctx, 0, 0, 0.36, 0.34, furry(ctx, 0, 0, 0.36, c), 0.045);
    for (const [x, y, a] of [[-0.06, -0.33, -0.3], [0.03, -0.35, 0], [0.11, -0.33, 0.3]]) stroke(ctx, [x, y + 0.04, x + a * 0.2, y - 0.08], INK, 0.035);
    // The snout
    shape(ctx, () => {
      ctx.moveTo(0.08, -0.12);
      ctx.quadraticCurveTo(0.38, -0.12, 0.5, 0.04);
      ctx.quadraticCurveTo(0.44, 0.18, 0.1, 0.18);
      ctx.quadraticCurveTo(-0.06, 0.04, 0.08, -0.12);
    }, gradient(ctx, 0, -0.1, 0, 0.2, '#ffd0cc', '#f0a0a4'), 0.04);
    disc(ctx, 0.5, 0.03, 0.085, '#e8667a', 0.035);
    disc(ctx, 0.475, 0, 0.026, '#fff', 0);
    whiskers(ctx, 0.3, 0.08, 0.24, [1]);
    smile(ctx, 0.2, 0.19, 0.17, o.talk, o.time);
    bead(ctx, -0.06, -0.09, 0.055, o.blink);
    bead(ctx, 0.17, -0.11, 0.055, o.blink);
    spectacles(ctx, -0.07, 0.18, -0.09, 0.115);
  },
  bear(ctx, o) {
    const c = '#9a6238';
    for (const x of [-0.27, 0.23]) {
      disc(ctx, x, -0.27, 0.135, c, 0.045);
      disc(ctx, x, -0.26, 0.07, '#e0ac80', 0);
    }
    oval(ctx, 0, 0, 0.39, 0.36, furry(ctx, 0, 0, 0.39, c), 0.045);
    oval(ctx, 0.12, 0.12, 0.21, 0.165, '#f0d0a4', 0.035);
    oval(ctx, 0.17, 0.035, 0.085, 0.06, '#3a2230', 0);
    disc(ctx, 0.145, 0.015, 0.02, '#fff', 0);
    smile(ctx, 0.14, 0.14, 0.17, o.talk, o.time);
    eye(ctx, -0.08, -0.08, 0.07, o);
    eye(ctx, 0.2, -0.09, 0.07, o);
    blush(ctx, -0.2, 0.09, 0.075);
  },
  fox(ctx, o) {
    const c = '#e8803a';
    for (const [x, t] of [[-0.24, -0.2], [0.17, 0.12]]) {
      at(ctx, x, -0.22, () => {
        poly(ctx, [-0.13, 0.06, 0, -0.34, 0.13, 0.06], c, 0.045);
        poly(ctx, [-0.055, 0.02, 0, -0.2, 0.06, 0.02], '#4a2a30', 0);
      }, t);
    }
    shape(ctx, () => {
      ctx.moveTo(-0.38, -0.05);
      ctx.bezierCurveTo(-0.34, -0.36, 0.28, -0.38, 0.33, -0.08);
      ctx.quadraticCurveTo(0.48, 0.03, 0.55, 0.12);
      ctx.quadraticCurveTo(0.4, 0.24, 0.12, 0.27);
      ctx.quadraticCurveTo(-0.3, 0.3, -0.38, -0.05);
    }, furry(ctx, 0, 0, 0.4, c), 0.045);
    shape(ctx, () => {
      ctx.moveTo(-0.3, 0.08);
      ctx.quadraticCurveTo(0.05, 0, 0.28, 0.05);
      ctx.quadraticCurveTo(0.45, 0.06, 0.53, 0.12);
      ctx.quadraticCurveTo(0.4, 0.23, 0.12, 0.255);
      ctx.quadraticCurveTo(-0.2, 0.27, -0.3, 0.08);
    }, '#fff3e2', 0);
    disc(ctx, 0.54, 0.1, 0.055, INK, 0);
    smile(ctx, 0.3, 0.15, 0.17, o.talk, o.time);
    eye(ctx, -0.05, -0.08, 0.068, { ...o, iris: '#5a8a2a' });
    eye(ctx, 0.22, -0.08, 0.068, { ...o, iris: '#5a8a2a' });
  },
  badger(ctx, o) {
    for (const x of [-0.25, 0.2]) {
      disc(ctx, x, -0.26, 0.1, '#3a3444', 0.04);
      disc(ctx, x, -0.25, 0.05, '#ffffff', 0);
    }
    const head = () => {
      ctx.moveTo(-0.36, 0);
      ctx.bezierCurveTo(-0.34, -0.36, 0.28, -0.36, 0.33, -0.05);
      ctx.quadraticCurveTo(0.5, 0.05, 0.47, 0.17);
      ctx.quadraticCurveTo(0.3, 0.28, 0.06, 0.28);
      ctx.quadraticCurveTo(-0.32, 0.28, -0.36, 0);
    };
    shape(ctx, head, '#f6f1ea', 0.045);
    clipped(ctx, head, () => {
      for (const [x0, x1] of [[-0.12, 0.02], [0.16, 0.34]]) {
        ctx.beginPath();
        ctx.moveTo(x0 - 0.05, -0.36);
        ctx.quadraticCurveTo(x0 + 0.02, -0.08, x1, 0.12);
        ctx.lineWidth = 0.155;
        ctx.strokeStyle = '#3a3444';
        ctx.stroke();
      }
    });
    shape(ctx, head, null, 0.045);
    oval(ctx, 0.46, 0.1, 0.07, 0.055, INK, 0);
    smile(ctx, 0.28, 0.17, 0.17, o.talk, o.time);
    eye(ctx, -0.07, -0.07, 0.066, o);
    eye(ctx, 0.23, -0.07, 0.066, o);
  },
  mouse(ctx, o) {
    const c = '#b9a48f';
    for (const [x, r] of [[-0.28, 0.21], [0.22, 0.2]]) {
      disc(ctx, x, -0.27, r, c, 0.04);
      disc(ctx, x, -0.26, r * 0.66, '#f6bcbc', 0);
    }
    shape(ctx, () => {
      ctx.moveTo(-0.3, 0);
      ctx.bezierCurveTo(-0.28, -0.32, 0.24, -0.32, 0.29, -0.02);
      ctx.quadraticCurveTo(0.4, 0.05, 0.43, 0.12);
      ctx.quadraticCurveTo(0.3, 0.24, 0.05, 0.25);
      ctx.quadraticCurveTo(-0.27, 0.25, -0.3, 0);
    }, furry(ctx, 0, 0, 0.33, c), 0.042);
    oval(ctx, 0.2, 0.13, 0.16, 0.09, '#efe0d0', 0);
    disc(ctx, 0.43, 0.1, 0.05, '#f0788a', 0.025);
    whiskers(ctx, 0.27, 0.12, 0.24, [1]);
    box(ctx, 0.2, 0.17, 0.055, 0.075, 0.015, '#fff', 0.018);
    smile(ctx, 0.22, 0.15, 0.14, o.talk, o.time);
    eye(ctx, -0.04, -0.06, 0.075, o);
    eye(ctx, 0.19, -0.07, 0.075, o);
    blush(ctx, -0.13, 0.08, 0.06);
  },
  hedgehog(ctx, o) {
    // Spines all around
    for (const [ring, c, n] of [[0.52, '#4a3428', 17], [0.45, '#7a5638', 15], [0.38, '#a87a50', 13]]) {
      for (let i = 0; i < n; i++) {
        const a = Math.PI * 0.62 + (i / (n - 1)) * Math.PI * 1.2;
        const [x, y] = [Math.cos(a), Math.sin(a)];
        poly(ctx, [x * ring * 0.55 - y * 0.055 - 0.05, y * ring * 0.55 + x * 0.055, x * ring - 0.05, y * ring, x * ring * 0.55 + y * 0.055 - 0.05, y * ring * 0.55 - x * 0.055], c, 0.024);
      }
    }
    shape(ctx, () => {
      ctx.moveTo(-0.22, 0.02);
      ctx.bezierCurveTo(-0.2, -0.27, 0.16, -0.28, 0.24, -0.06);
      ctx.quadraticCurveTo(0.42, 0, 0.45, 0.08);
      ctx.quadraticCurveTo(0.34, 0.2, 0.08, 0.25);
      ctx.quadraticCurveTo(-0.2, 0.24, -0.22, 0.02);
    }, gradient(ctx, -0.2, -0.2, 0.3, 0.2, '#f6dcb4', '#dcb084'), 0.042);
    disc(ctx, 0.45, 0.05, 0.062, INK, 0);
    disc(ctx, 0.43, 0.03, 0.02, '#fff', 0);
    smile(ctx, 0.22, 0.12, 0.17, o.talk, o.time);
    eye(ctx, -0.02, -0.06, 0.068, o);
    eye(ctx, 0.2, -0.07, 0.068, o);
    blush(ctx, -0.08, 0.08, 0.06);
  },
  frog(ctx, o) {
    const c = '#6cba4a';
    for (const x of [-0.19, 0.19]) disc(ctx, x, -0.23, 0.155, c, 0.045);
    shape(ctx, () => {
      ctx.moveTo(-0.42, 0.04);
      ctx.bezierCurveTo(-0.4, -0.27, 0.4, -0.27, 0.42, 0.04);
      ctx.bezierCurveTo(0.38, 0.3, -0.38, 0.3, -0.42, 0.04);
    }, gradient(ctx, 0, -0.25, 0, 0.28, light(c, 0.3), c, '#d8f0a0'), 0.045);
    for (const [x, y, r] of [[-0.3, -0.04, 0.03], [-0.24, 0.04, 0.02], [0.33, -0.05, 0.026]]) disc(ctx, x, y, r, dark(c, 0.3), 0);
    for (const x of [-0.05, 0.05]) disc(ctx, x, -0.09, 0.014, INK, 0);
    smile(ctx, 0, 0.05, 0.5, o.talk, o.time);
    eye(ctx, -0.19, -0.24, 0.105, { ...o, iris: '#d9901e' });
    eye(ctx, 0.19, -0.24, 0.105, { ...o, iris: '#d9901e' });
    blush(ctx, -0.3, 0.09, 0.06);
    blush(ctx, 0.3, 0.09, 0.06);
  },
  woodpecker(ctx, o) {
    const peck = o.talk ? Math.sin(o.time * 14) * 0.05 : 0;
    // The beak, made for carving wands
    poly(ctx, [0.22, -0.08, 0.82, 0.05 + peck, 0.22, 0.05], '#8f8a9c', 0.04);
    poly(ctx, [0.22, 0.05, 0.72, 0.07 - peck, 0.2, 0.13], '#6e687e', 0.035);
    disc(ctx, 0, 0, 0.32, '#241c33', 0.045);
    shape(ctx, () => {
      ctx.moveTo(-0.33, -0.05);
      ctx.bezierCurveTo(-0.55, -0.2, -0.5, -0.42, -0.42, -0.5);
      ctx.bezierCurveTo(-0.32, -0.38, -0.2, -0.46, -0.16, -0.58);
      ctx.bezierCurveTo(-0.04, -0.42, 0.1, -0.44, 0.17, -0.5);
      ctx.bezierCurveTo(0.2, -0.38, 0.26, -0.28, 0.26, -0.17);
      ctx.quadraticCurveTo(-0.05, -0.27, -0.33, -0.05);
    }, gradient(ctx, 0, -0.55, 0, -0.1, '#ff6a5a', '#c8202c'), 0.045);
    shape(ctx, () => ctx.ellipse(0.07, 0.04, 0.21, 0.2, 0, 0, TAU), '#fff6ea', 0.03);
    eye(ctx, 0.0, 0, 0.07, o);
    eye(ctx, 0.18, -0.01, 0.07, o);
    spectacles(ctx, 0, 0.2, 0, 0.115);
  },
  magpie(ctx, o) {
    const peck = o.talk ? Math.sin(o.time * 14) * 0.04 : 0;
    poly(ctx, [0.24, -0.05, 0.62, 0.05 + peck, 0.24, 0.06], '#4a4458', 0.035);
    poly(ctx, [0.24, 0.06, 0.55, 0.08 - peck, 0.22, 0.13], '#3a3448', 0.03);
    shape(ctx, () => ctx.arc(0, 0, 0.32, 0, TAU), gradient(ctx, -0.3, -0.3, 0.3, 0.3, '#4a5aa8', '#241c44', '#1a1030'), 0.045);
    for (const [x, y] of [[-0.2, -0.3], [-0.08, -0.36], [0.03, -0.35]]) stroke(ctx, [x, y + 0.04, x - 0.08, y - 0.1], INK, 0.05);
    eye(ctx, 0, 0.0, 0.08, { ...o, iris: '#6a4a1a' });
    eye(ctx, 0.2, -0.01, 0.08, { ...o, iris: '#6a4a1a' });
    // Goggles, pushed up
    stroke(ctx, [-0.31, -0.13, 0.3, -0.17], '#7a4a2a', 0.075);
    for (const x of [-0.02, 0.2]) {
      disc(ctx, x, -0.2, 0.105, '#d9a94a', 0.035);
      disc(ctx, x, -0.2, 0.066, '#9fe0ff', 0.015);
    }
  },
  heron(ctx, o) {
    // A long neck: the head is high up
    tube(ctx, () => {
      ctx.moveTo(-0.05, 0.5);
      ctx.bezierCurveTo(-0.3, 0.2, 0.26, -0.02, 0.02, -0.38);
    }, '#e6eaf2', 0.19, 0.04);
    at(ctx, 0.04, -0.48, () => {
      const open = o.talk ? Math.abs(Math.sin(o.time * 11)) * 0.08 : 0;
      poly(ctx, [0.16, -0.05, 0.88, 0.05, 0.16, 0.05], '#f0b63a', 0.035);
      poly(ctx, [0.16, 0.05, 0.8, 0.08 + open, 0.14, 0.12 + open * 0.4], '#d9952a', 0.03);
      stroke(ctx, [-0.12, -0.12, -0.42, -0.02, -0.66, 0.14], INK, 0.05);
      stroke(ctx, [-0.12, -0.1, -0.4, 0.06, -0.55, 0.22], INK, 0.04);
      oval(ctx, 0, 0, 0.24, 0.19, '#f3f6fb', 0.042);
      shape(ctx, () => {
        ctx.moveTo(0.18, -0.09);
        ctx.quadraticCurveTo(0, -0.22, -0.24, -0.06);
        ctx.quadraticCurveTo(0, -0.12, 0.18, -0.09);
      }, INK, 0.02);
      eye(ctx, 0.08, 0, 0.062, { ...o, iris: '#d9a01e' });
    });
  },
  cat(ctx, o) {
    const c = '#8f8aa3';
    for (const [x, t] of [[-0.24, -0.15], [0.21, 0.15]]) {
      at(ctx, x, -0.22, () => {
        poly(ctx, [-0.13, 0.05, 0, -0.27, 0.13, 0.05], c, 0.045);
        poly(ctx, [-0.06, 0.02, 0, -0.15, 0.06, 0.02], '#f4b0b4', 0);
      }, t);
    }
    oval(ctx, 0, 0, 0.36, 0.31, furry(ctx, 0, 0, 0.36, c), 0.045);
    for (const [x, y] of [[-0.08, -0.29], [0.01, -0.31], [0.1, -0.29]]) stroke(ctx, [x, y, x, y + 0.11], dark(c, 0.55), 0.035);
    for (const s of [-1, 1]) for (const y of [-0.02, 0.07]) stroke(ctx, [s * 0.34, y, s * 0.23, y + 0.01], dark(c, 0.55), 0.03);
    oval(ctx, 0.05, 0.12, 0.16, 0.1, '#f2ecf4', 0);
    poly(ctx, [0.02, 0.05, 0.09, 0.05, 0.055, 0.09], '#f0788a', 0.015);
    whiskers(ctx, 0.055, 0.12, 0.3);
    smile(ctx, 0.055, 0.12, 0.13, o.talk, o.time);
    eye(ctx, -0.1, -0.05, 0.08, { ...o, iris: '#7ad04a' });
    eye(ctx, 0.2, -0.05, 0.08, { ...o, iris: '#7ad04a' });
  },
  hare(ctx, o) {
    const c = '#c79a6a';
    for (const [x, t] of [[-0.12, -0.25 + Math.sin(o.time * 1.3) * 0.05], [0.12, 0.12]]) {
      at(ctx, x, -0.24, () => {
        oval(ctx, 0, -0.33, 0.1, 0.36, c, 0.042);
        oval(ctx, 0, -0.31, 0.05, 0.27, '#f6bcbc', 0);
      }, t);
    }
    oval(ctx, 0.02, 0, 0.32, 0.3, furry(ctx, 0, 0, 0.33, c), 0.045);
    oval(ctx, 0.15, 0.12, 0.17, 0.12, '#f6e8d4', 0);
    poly(ctx, [0.13, 0.04, 0.22, 0.04, 0.175, 0.09], '#f0788a', 0.015);
    whiskers(ctx, 0.17, 0.12, 0.25, [1]);
    box(ctx, 0.13, 0.15, 0.08, 0.075, 0.015, '#fff', 0.018);
    smile(ctx, 0.17, 0.13, 0.13, o.talk, o.time);
    eye(ctx, -0.03, -0.06, 0.075, { ...o, iris: '#7a4a1a' });
    eye(ctx, 0.21, -0.07, 0.075, { ...o, iris: '#7a4a1a' });
  },
  worm(ctx, o) {
    // Rings, from under the edge up to the head
    for (let i = 4; i >= 0; i--) {
      const k = i / 4;
      oval(ctx, Math.sin(o.time * 1.6 + i * 0.7) * 0.05 * k, 0.16 + i * 0.17, 0.27 - k * 0.01, 0.16, i % 2 ? '#e8a08a' : '#f4bca0', 0.04);
    }
    disc(ctx, 0, 0, 0.32, gradient(ctx, -0.2, -0.3, 0.2, 0.3, '#ffdcc4', '#f0aa90'), 0.045);
    // A bow tie
    for (const s of [-1, 1]) poly(ctx, [0, 0.33, s * 0.2, 0.23, s * 0.2, 0.44], '#3f6fc0', 0.035);
    disc(ctx, 0, 0.335, 0.05, '#ffd23f', 0.025);
    smile(ctx, 0.03, 0.13, 0.22, o.talk, o.time);
    blush(ctx, -0.2, 0.1, 0.06);
    blush(ctx, 0.23, 0.1, 0.06);
    eye(ctx, -0.12, -0.04, 0.085, o);
    eye(ctx, 0.15, -0.04, 0.085, o);
    spectacles(ctx, -0.13, 0.16, -0.04, 0.145, '#d8483f');
    stroke(ctx, [-0.06, -0.31, -0.1, -0.44], INK, 0.04);
    stroke(ctx, [0.05, -0.31, 0.1, -0.43], INK, 0.04);
  },
  spider(ctx, o) {
    const c = '#8a5fc4';
    disc(ctx, 0, 0, 0.36, furry(ctx, 0, 0, 0.36, c), 0.045);
    // Hair in a bun, with a needle through it
    stroke(ctx, [-0.34, -0.5, 0.2, -0.36], INK, 0.05);
    stroke(ctx, [-0.34, -0.5, 0.2, -0.36], '#dfe6f2', 0.025);
    disc(ctx, -0.05, -0.41, 0.135, '#4a2a6a', 0.04);
    shape(ctx, () => {
      ctx.arc(0, 0, 0.36, Math.PI * 1.08, Math.PI * 1.92);
      ctx.quadraticCurveTo(0.05, -0.2, -0.34, -0.09);
    }, '#4a2a6a', 0.04);
    eye(ctx, -0.12, 0, 0.105, { ...o, iris: '#2f8f7a', lash: true });
    eye(ctx, 0.15, 0, 0.105, { ...o, iris: '#2f8f7a', lash: true });
    for (const [x, y] of [[-0.29, -0.06], [0.31, -0.06]]) bead(ctx, x, y, 0.036, o.blink);
    smile(ctx, 0.02, 0.15, 0.19, o.talk, o.time);
    blush(ctx, -0.24, 0.13, 0.055);
    blush(ctx, 0.27, 0.13, 0.055);
  }
};

const HATS = {
  /** A pointed hat with a bent tip */
  point(ctx, color = '#6a3f9c', time = 0) {
    const wag = Math.sin(time * 1.8) * 0.02;
    shape(ctx, () => {
      ctx.moveTo(-0.3, 0);
      ctx.quadraticCurveTo(-0.16, -0.38, -0.12, -0.55);
      ctx.quadraticCurveTo(-0.05, -0.75, -0.34 + wag, -0.8);
      ctx.quadraticCurveTo(0.02, -0.98, 0.13, -0.56);
      ctx.quadraticCurveTo(0.18, -0.3, 0.3, 0);
      ctx.closePath();
    }, gradient(ctx, -0.3, 0, 0.3, 0, light(color, 0.2), color, dark(color, 0.3)), 0.045);
    shape(ctx, () => star(ctx, 0.02, -0.32, 0.075), '#ffe08a', 0);
    oval(ctx, 0, 0.01, 0.47, 0.1, color, 0.045);
    ctx.beginPath();
    ctx.ellipse(0, -0.05, 0.3, 0.06, 0, 0, Math.PI);
    ctx.lineWidth = 0.06;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
  },
  baker(ctx) {
    for (const [x, y, r] of [[-0.18, -0.3, 0.18], [0.16, -0.32, 0.19], [-0.02, -0.4, 0.21]]) disc(ctx, x, y, r, '#ffffff', 0.04);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-0.2, -0.36, 0.4, 0.2);
    box(ctx, -0.25, -0.18, 0.5, 0.2, 0.04, gradient(ctx, -0.25, 0, 0.25, 0, '#ffffff', '#dfe4f0'), 0.04);
  },
  cap(ctx, color = '#7a2a3a') {
    shape(ctx, () => {
      ctx.moveTo(-0.27, 0);
      ctx.bezierCurveTo(-0.27, -0.3, 0.25, -0.3, 0.26, 0);
      ctx.closePath();
    }, color, 0.04);
    shape(ctx, () => ctx.ellipse(0.24, 0, 0.22, 0.05, 0.08, 0, TAU), dark(color, 0.3), 0.035);
    disc(ctx, 0, -0.1, 0.05, GOLD, 0.02);
  },
  bowl(ctx, color = '#2c2a4a') {
    shape(ctx, () => {
      ctx.moveTo(-0.23, 0);
      ctx.bezierCurveTo(-0.25, -0.34, 0.25, -0.34, 0.23, 0);
      ctx.closePath();
    }, color, 0.04);
    oval(ctx, 0, 0.01, 0.36, 0.06, color, 0.04);
    stroke(ctx, [-0.22, -0.05, 0.22, -0.05], GOLD, 0.045);
  }
};

/** fur: the paws; tall: how high the head is */
const KINDS = {
  mole: { fur: '#f0a0a4', tall: 0.98, coat: '#7a2f3f', trim: GOLD, hat: 'bowl' },
  bear: { fur: '#9a6238', tall: 1.2, coat: '#fff3e2', trim: '#ef7f9a', hat: 'baker', wide: 1.18 },
  fox: { fur: '#5a3230', tall: 1.14, coat: '#2f6b5a', trim: GOLD, hat: 'point', hatColor: '#2f6b5a' },
  badger: { fur: '#3a3444', tall: 1.08, coat: '#f4f0e6', trim: '#6ad0c8', wide: 1.08 },
  mouse: { fur: '#f6bcbc', tall: 0.8, coat: '#3f6fc0', trim: '#ffe08a', hat: null },
  hedgehog: { fur: '#dcb084', tall: 0.88, coat: '#b8452f', trim: '#ffe08a', wide: 1.05 },
  frog: { fur: '#6cba4a', tall: 0.94, coat: '#a85a30', trim: '#ffd98a', wide: 1.12 },
  woodpecker: { fur: '#241c33', tall: 1.14, coat: '#33543c', trim: '#ffd98a' },
  magpie: { fur: '#241c44', tall: 1.1, coat: '#a8333f', trim: '#ffd23f' },
  heron: { fur: '#8a94a8', tall: 1.12, coat: '#2c4f9c', trim: '#ffe08a', hat: null, wide: 0.86 },
  cat: { fur: '#8f8aa3', tall: 1.04, coat: '#6a3f9c', trim: '#ffd98a', hat: 'point', hatColor: '#6a3f9c' },
  hare: { fur: '#c79a6a', tall: 1.08, coat: '#c98a2b', trim: '#fff3c4' },
  worm: { fur: '#f0a8a0', tall: 0.9, coat: '#2f8f83', trim: GOLD },
  spider: { fur: '#6a45a0', tall: 1.02, coat: '#c4407a', trim: '#ffe9f4' }
};

/** A cloak from the neck down to the ground, as everyone wears here */
function cloak(ctx, tall, wide, coat, trim, sway) {
  const w = 0.42 * wide;
  shape(ctx, () => {
    ctx.moveTo(-0.17 * wide, -tall + 0.2);
    ctx.bezierCurveTo(-0.34 * wide, -tall + 0.38, -w * 0.9, -0.4, -w + sway, -0.07);
    ctx.quadraticCurveTo(0, 0.03, w + sway * 0.6, -0.07);
    ctx.bezierCurveTo(w * 0.9, -0.4, 0.34 * wide, -tall + 0.38, 0.17 * wide, -tall + 0.2);
    ctx.closePath();
  }, gradient(ctx, -w, 0, w, 0, light(coat, 0.24), coat, dark(coat, 0.3)), 0.045);
  for (const [k, a] of [[-0.45, 0.3], [0.05, 0.22], [0.5, 0.35]]) {
    ctx.beginPath();
    ctx.moveTo(k * 0.18, -tall * 0.55);
    ctx.quadraticCurveTo(k * 0.45, -tall * 0.3, k * w * 1.5 + sway * 0.7, -0.08);
    ctx.lineWidth = 0.03;
    ctx.strokeStyle = `rgba(28,18,54,${a})`;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-w + sway + 0.02, -0.115);
  ctx.quadraticCurveTo(0, -0.02, w + sway * 0.6 - 0.02, -0.115);
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = trim;
  ctx.stroke();
}

/**
 * An animal. o: time, walk (how far in its step, or null), bust, talk, seed (they do not all blink together), hat, coat,
 * hold(ctx): what it has in its paw, look
 */
export function drawCritter(ctx, kind, o = {}) {
  const k = { ...KINDS[kind], ...o.style };
  const { time = 0, walk = null, seed = 0 } = o;
  const coat = o.coat || k.coat;
  const wide = k.wide || 1;
  const face = { time, talk: o.talk, blink: (time + seed * 1.7) % 4.3 < 0.13, look: o.look ?? 0.35 };
  const hat = o.hat === undefined ? k.hat : o.hat;
  const putHat = () => {
    if (!hat) return;
    const high = kind === 'heron' ? -0.6 : -0.27;
    at(ctx, kind === 'heron' ? 0 : -0.02, high, () => HATS[hat](ctx, o.hatColor || k.hatColor, time), -0.06, kind === 'mouse' ? 0.85 : 1);
  };
  if (o.bust) {
    const breath = Math.sin(time * 2 + seed) * 0.012;
    if (kind === 'spider') {
      legs(ctx, time, 0, -0.42);
      at(ctx, 0, -0.42 + breath, () => HEADS.spider(ctx, face));
      return;
    }
    if (kind !== 'worm') {
      shape(ctx, () => {
        ctx.moveTo(-0.5 * wide, 0.02);
        ctx.bezierCurveTo(-0.5 * wide, -0.3, -0.24, -0.4, 0, -0.4);
        ctx.bezierCurveTo(0.24, -0.4, 0.5 * wide, -0.3, 0.5 * wide, 0.02);
        ctx.closePath();
      }, gradient(ctx, -0.5, 0, 0.5, 0, light(coat, 0.2), coat, dark(coat, 0.28)), 0.045);
      ctx.beginPath();
      ctx.moveTo(-0.2, -0.36);
      ctx.quadraticCurveTo(0.02, -0.14, 0.22, -0.36);
      ctx.lineWidth = 0.06;
      ctx.strokeStyle = k.trim;
      ctx.stroke();
      disc(ctx, 0.01, -0.225, 0.05, GOLD, 0.02);
    }
    at(ctx, 0.02, (kind === 'worm' ? -0.62 : -0.62) + breath, () => {
      HEADS[kind](ctx, face);
      putHat();
    });
    return;
  }
  const step = walk === null ? 0 : Math.sin(walk);
  const up = walk === null ? Math.sin(time * 2 + seed) * 0.012 : Math.abs(Math.cos(walk)) * 0.05;
  oval(ctx, 0.05, 0.01, 0.46 * wide, 0.1, 'rgba(20,10,36,0.34)', 0);
  at(ctx, 0, -up, () => {
    if (kind === 'spider') {
      legs(ctx, time + (walk || 0), 0, -0.7);
      at(ctx, 0, -0.72, () => HEADS.spider(ctx, face));
      return;
    }
    for (const s of [1, -1]) oval(ctx, 0.03 + s * step * 0.17, -0.03 + up - Math.max(0, s * step) * 0.06, 0.14, 0.065, dark(k.fur, 0.15), 0.035);
    // Tails
    if (kind === 'fox' || kind === 'cat') {
      const c = kind === 'fox' ? '#e8803a' : '#8f8aa3';
      tube(ctx, () => {
        ctx.moveTo(-0.28, -0.24);
        ctx.bezierCurveTo(-0.75, -0.12, -0.82, -0.5 + step * 0.05, -0.66 + Math.sin(time * 2) * 0.06, -0.74);
      }, c, kind === 'fox' ? 0.2 : 0.09, 0.035);
      if (kind === 'fox') disc(ctx, -0.66 + Math.sin(time * 2) * 0.06, -0.74, 0.09, '#fff3e2', 0);
    }
    if (kind === 'mouse') tube(ctx, () => {
      ctx.moveTo(-0.28, -0.1);
      ctx.bezierCurveTo(-0.6, 0, -0.66, -0.3, -0.8 + Math.sin(time * 2) * 0.06, -0.24);
    }, '#f6bcbc', 0.04, 0.025);
    if (kind === 'magpie') poly(ctx, [-0.2, -0.42, -0.86, -0.12, -0.74, -0.02, -0.2, -0.2], '#2c3f7a', 0.04);
    cloak(ctx, k.tall, wide, coat, k.trim, -step * 0.03);
    // The arm in front, with a paw
    const swing = o.hold ? -0.5 : step * 0.35 + 0.12;
    at(ctx, 0.04, -k.tall + 0.36, () => {
      shape(ctx, () => {
        ctx.moveTo(-0.1, -0.06);
        ctx.quadraticCurveTo(-0.17, 0.2, -0.13, 0.36);
        ctx.lineTo(0.13, 0.36);
        ctx.quadraticCurveTo(0.15, 0.12, 0.1, -0.06);
        ctx.closePath();
      }, gradient(ctx, -0.12, 0, 0.14, 0, light(coat, 0.18), dark(coat, 0.18)), 0.04);
      stroke(ctx, [-0.12, 0.33, 0.12, 0.33], k.trim, 0.04);
      disc(ctx, 0.01, 0.42, 0.08, k.fur, 0.035);
      if (o.hold) at(ctx, 0.02, 0.42, () => o.hold(ctx), -swing);
    }, swing);
    at(ctx, 0.04, -k.tall, () => {
      HEADS[kind](ctx, face);
      putHat();
    }, step * 0.02);
  });
}

function legs(ctx, time, x, y) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const lift = Math.sin(time * 5 + i * 1.7 + (s > 0 ? 1 : 0)) * 0.05;
      const a = -0.75 + i * 0.5;
      const kx = x + s * (0.62 + Math.cos(a) * 0.1);
      const ky = y - 0.34 + i * 0.2 + lift;
      tube(ctx, () => {
        ctx.moveTo(x + s * 0.26, y + 0.02 + i * 0.05);
        ctx.quadraticCurveTo(kx - s * 0.1, ky - 0.1, kx, ky);
        ctx.quadraticCurveTo(kx + s * 0.12, ky + 0.16, x + s * (0.66 + i * 0.03), y + 0.18 + i * 0.17);
      }, '#6a45a0', 0.055, 0.025);
    }
  }
}

/** A duckling with a tiny hat, for a row of them */
export function drawDuck(ctx, time, walk, color = '#ffd84a', hat = '#6a3f9c') {
  const up = Math.abs(Math.sin(walk)) * 0.045;
  oval(ctx, 0, 0.01, 0.2, 0.045, 'rgba(20,10,36,0.3)', 0);
  for (const s of [1, -1]) oval(ctx, 0.02 + s * Math.sin(walk) * 0.07, -0.02, 0.06, 0.028, '#f08a2e', 0.018);
  at(ctx, 0, -up, () => {
    shape(ctx, () => {
      ctx.moveTo(0.17, -0.2);
      ctx.bezierCurveTo(0.17, -0.03, -0.15, -0.02, -0.22, -0.13);
      ctx.lineTo(-0.31, -0.24);
      ctx.bezierCurveTo(-0.15, -0.24, 0.02, -0.33, 0.17, -0.2);
    }, color, 0.03);
    shape(ctx, () => ctx.ellipse(-0.04, -0.17, 0.09, 0.055, 0.2, 0, TAU), dark(color, 0.12), 0.02);
    disc(ctx, 0.15, -0.34, 0.115, color, 0.03);
    poly(ctx, [0.24, -0.36, 0.38, -0.32, 0.24, -0.29], '#f08a2e', 0.022);
    bead(ctx, 0.18, -0.36, 0.024, (time * 1.1) % 3 < 0.12);
    at(ctx, 0.12, -0.42, () => HATS.point(ctx, hat, time), -0.1, 0.32);
  });
}

// ---------- Owls ----------

/** The owls of Het Uilenhuis: kinds that really live in the Netherlands. face, back and chest are colours, tufts: ears */
export const OWLS = {
  kerkuil: { name: 'Kerkuil', back: '#dca85a', chest: '#fff6e6', face: '#fffaf0', eye: '#2a1a2a', ring: '#c98a4a', heart: true },
  bosuil: { name: 'Bosuil', back: '#8a5c3c', chest: '#d9b48a', face: '#cfa67c', eye: '#241636', ring: '#6b4226' },
  ransuil: { name: 'Ransuil', back: '#9a6a34', chest: '#e8bd7a', face: '#e0a860', eye: '#ff8a1e', ring: '#4a3020', tufts: 0.3 },
  steenuil: { name: 'Steenuil', back: '#7a6550', chest: '#efe4d0', face: '#d8c8b0', eye: '#ffd21e', ring: '#5a4636', small: 0.86, brows: true },
  velduil: { name: 'Velduil', back: '#c49a5e', chest: '#f4e2ba', face: '#ecd5a6', eye: '#ffc81e', ring: '#3a2a2a', tufts: 0.11 }
};

/** An owl that sits at (0, 0), about 0.9 high. o: time, fly, blink (seed), letter: brings mail, asleep */
export function drawOwl(ctx, kind, o = {}) {
  const look = OWLS[kind];
  const { time = 0, fly = false } = o;
  const s = look.small || 1;
  const shut = o.asleep || (time + (o.blink || 0) * 1.3) % 4.6 < 0.16;
  const speckle = (x0, y0, w, h, n, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.026;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = x0 + (((i * 0.7549) % 1) - 0.5) * w;
      const y = y0 + (((i * 0.5698) % 1) - 0.5) * h;
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 0.05);
    }
    ctx.stroke();
  };
  at(ctx, 0, 0, () => {
    const flap = fly ? Math.sin(time * 9) : 0;
    if (fly) {
      for (const side of [-1, 1]) {
        at(ctx, side * 0.17, -0.42, () => {
          for (let i = 3; i >= 0; i--) {
            shape(ctx, () => {
              ctx.moveTo(0, 0.1 - i * 0.05);
              ctx.quadraticCurveTo(0.45, -0.28 + i * 0.12, 0.98 - i * 0.14, 0.02 + i * 0.14);
              ctx.quadraticCurveTo(0.55, 0.2 + i * 0.08, 0, 0.26);
              ctx.closePath();
            }, i % 2 ? light(look.back, 0.18) : dark(look.back, 0.1 * i), 0.034);
          }
        }, side * (flap * 0.55 - 0.15), side, 1);
      }
      poly(ctx, [-0.14, -0.1, 0.14, -0.1, 0.09, 0.14, -0.09, 0.14], look.back, 0.035);
    } else {
      poly(ctx, [-0.13, -0.08, 0.05, -0.08, 0, 0.17, -0.12, 0.15], dark(look.back, 0.2), 0.035);
    }
    // Body
    oval(ctx, 0, -0.34, 0.27, 0.35, gradient(ctx, -0.27, 0, 0.27, 0, light(look.back, 0.15), look.back, dark(look.back, 0.25)), 0.04);
    clipped(ctx, () => ctx.ellipse(0.015, -0.28, 0.18, 0.27, 0, 0, TAU), () => {
      ctx.fillStyle = look.chest;
      ctx.fillRect(-0.3, -0.7, 0.6, 0.8);
      speckle(0.015, -0.22, 0.34, 0.36, 20, alpha(look.ring, 0.75));
    });
    if (!fly) for (const side of [-1, 1]) shape(ctx, () => {
      ctx.moveTo(side * 0.16, -0.54);
      ctx.bezierCurveTo(side * 0.35, -0.44, side * 0.33, -0.14, side * 0.1, 0);
      ctx.bezierCurveTo(side * 0.18, -0.2, side * 0.17, -0.38, side * 0.16, -0.54);
    }, dark(look.back, side > 0 ? 0.22 : 0.05), 0.034);
    for (const side of [-1, 1]) for (const d of [-0.045, 0.045]) oval(ctx, side * 0.1 + d, -0.005, 0.034, 0.055, '#e8a53a', 0.02);
    // Head
    const nod = Math.sin(time * 0.9 + (o.blink || 0)) * 0.09;
    at(ctx, 0, -0.7, () => {
      if (look.tufts) for (const side of [-1, 1]) poly(ctx, [side * 0.09, -0.2, side * 0.23, -0.21 - look.tufts, side * 0.25, -0.1], dark(look.back, 0.15), 0.035);
      oval(ctx, 0, 0, 0.3, 0.265, gradient(ctx, -0.3, -0.2, 0.3, 0.2, light(look.back, 0.2), look.back, dark(look.back, 0.2)), 0.04);
      if (look.heart) shape(ctx, () => {
        ctx.moveTo(0, -0.12);
        ctx.bezierCurveTo(-0.1, -0.27, -0.3, -0.15, -0.24, 0.02);
        ctx.quadraticCurveTo(-0.17, 0.18, 0, 0.22);
        ctx.quadraticCurveTo(0.17, 0.18, 0.24, 0.02);
        ctx.bezierCurveTo(0.3, -0.15, 0.1, -0.27, 0, -0.12);
      }, look.face, 0.034, look.ring);
      else for (const side of [-1, 1]) {
        disc(ctx, side * 0.12, 0.005, 0.145, look.face, 0.03, look.ring);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU;
          stroke(ctx, [side * 0.12 + Math.cos(a) * 0.1, 0.005 + Math.sin(a) * 0.1, side * 0.12 + Math.cos(a) * 0.135, 0.005 + Math.sin(a) * 0.135], alpha(look.ring, 0.5), 0.014);
        }
      }
      for (const side of [-1, 1]) {
        const x = side * 0.115;
        if (shut) {
          ctx.beginPath();
          ctx.arc(x, -0.02, 0.06, 0.1 * Math.PI, 0.9 * Math.PI);
          ctx.lineWidth = 0.03;
          ctx.strokeStyle = INK;
          ctx.stroke();
          continue;
        }
        disc(ctx, x, 0, 0.08, look.eye, 0.026);
        if (look.eye[1] === 'f') disc(ctx, x + 0.008, 0, 0.046, '#1a1026', 0);
        disc(ctx, x - 0.024, -0.028, 0.022, '#fff', 0);
      }
      if (look.brows) for (const side of [-1, 1]) stroke(ctx, [side * 0.03, -0.075, side * 0.2, -0.125], '#fffaf0', 0.05);
      poly(ctx, [-0.036, 0.055, 0.036, 0.055, 0, 0.15], '#e8a53a', 0.024);
    }, nod);
    if (o.letter) at(ctx, 0.02, 0.05, () => {
      box(ctx, -0.17, 0, 0.34, 0.22, 0.02, '#fff6dc', 0.03);
      stroke(ctx, [-0.17, 0.01, 0, 0.13, 0.17, 0.01], INK, 0.022);
      disc(ctx, 0, 0.12, 0.04, '#c4303a', 0.015);
    });
  }, 0, s);
}

export { HATS };
