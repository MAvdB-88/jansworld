/**
 * The people in café Het Zonnetje: ordinary people from Gouda, or so they say. (0, 0) is in the middle of the table or the bar
 * they sit behind, or with o.stand the floor they stand on.
 */

import { INK, at, box, clipped, dark, disc, gradient, light, oval, poly, shape, stroke, tube } from './brush.js';
import { face } from './hero.js';
import { blossom } from './parts.js';

export const GUESTS = {
  owner: { seed: 1, skin: '#b87a4e', hair: '#2c1a1c', style: 'curls', top: '#e8912a', apron: '#fff4d8' },
  reader: { seed: 2, skin: '#f3c7a2', hair: '#eceaf2', style: 'bald', top: '#4c7a62', glasses: true, moustache: true },
  lady: { seed: 3, skin: '#f0c3a0', hair: '#b7b2c6', style: 'bun', top: '#7a4a9c', brooch: true },
  painter: { seed: 4, skin: '#e9b48c', hair: '#a4481f', style: 'beret', top: '#f7f4ee', stripes: '#3f62b0' }
};

/** What of the hair is behind the head */
function hairBehind(ctx, g) {
  if (g.style === 'curls') {
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (0.78 + (i / 10) * 1.28);
      disc(ctx, Math.cos(a) * 0.34 - 0.02, Math.sin(a) * 0.33 - 0.02, 0.135, i % 2 ? g.hair : light(g.hair, 0.12), 0.035);
    }
  } else if (g.style === 'bun') {
    disc(ctx, -0.1, -0.42, 0.16, g.hair, 0.04);
    stroke(ctx, [-0.3, -0.52, 0.12, -0.36], '#d9b23a', 0.035);
  }
}

function hairBefore(ctx, g) {
  if (g.style === 'curls') {
    for (const [x, y, r] of [[-0.23, -0.2, 0.12], [-0.1, -0.28, 0.13], [0.05, -0.31, 0.13], [0.19, -0.26, 0.11]]) disc(ctx, x, y, r, light(g.hair, 0.1), 0.032);
    blossom(ctx, -0.27, -0.2, 0.15, '#ffd23f', 0.4);
    disc(ctx, -0.27, -0.2, 0.06, '#8a5a24', 0);
  } else if (g.style === 'bun') {
    shape(ctx, () => {
      ctx.moveTo(-0.32, 0.1);
      ctx.bezierCurveTo(-0.42, -0.24, -0.16, -0.42, 0.06, -0.36);
      ctx.bezierCurveTo(0.28, -0.34, 0.34, -0.14, 0.3, -0.06);
      ctx.quadraticCurveTo(0.2, -0.2, 0.08, -0.22);
      ctx.quadraticCurveTo(-0.16, -0.16, -0.24, 0.02);
      ctx.closePath();
    }, gradient(ctx, -0.3, -0.4, 0.3, 0, light(g.hair, 0.4), g.hair), 0.04);
  } else if (g.style === 'bald') {
    for (const [x, y, r] of [[-0.29, 0, 0.09], [-0.31, 0.1, 0.075], [-0.24, -0.09, 0.07]]) disc(ctx, x, y, r, g.hair, 0.028);
    stroke(ctx, [0.02, -0.2, 0.12, -0.17], 'rgba(255,255,255,0.7)', 0.04);
  } else if (g.style === 'beret') {
    for (const [x, y, r] of [[-0.29, -0.02, 0.1], [-0.31, 0.1, 0.09], [0.24, -0.17, 0.07]]) disc(ctx, x, y, r, g.hair, 0.03);
    at(ctx, -0.04, -0.22, () => {
      shape(ctx, () => {
        ctx.moveTo(-0.3, 0.05);
        ctx.bezierCurveTo(-0.56, -0.2, -0.16, -0.36, 0.1, -0.24);
        ctx.bezierCurveTo(0.42, -0.2, 0.42, -0.02, 0.32, 0.05);
        ctx.quadraticCurveTo(0, -0.06, -0.3, 0.05);
      }, gradient(ctx, -0.4, -0.3, 0.4, 0, '#e05a5a', '#a82a3c'), 0.042);
      stroke(ctx, [0, -0.27, 0.05, -0.36], INK, 0.05);
    }, -0.1);
  }
}

function head(ctx, g, o) {
  hairBehind(ctx, g);
  face(ctx, { time: (o.time || 0) + g.seed * 1.3, skin: g.skin, wow: o.talk && Math.sin(o.time * 13) > -0.2, look: o.look }, g.hair);
  if (g.moustache) for (const s of [-1, 1]) oval(ctx, 0.14 + s * 0.075, 0.13, 0.09, 0.045, g.hair, 0.025, s * 0.3);
  if (g.glasses) {
    for (const x of [0.03, 0.22]) disc(ctx, x, 0.02, 0.088, 'rgba(190,225,255,0.28)', 0.024);
    stroke(ctx, [-0.05, 0.02, -0.17, 0.04], INK, 0.024);
  }
  hairBefore(ctx, g);
}

/** o: time, talk, look, stand, hold(ctx): in the hand, reach: how the arm in front is turned */
export function drawGuest(ctx, id, o = {}) {
  const g = GUESTS[id];
  const { time = 0 } = o;
  const breath = Math.sin(time * 1.8 + g.seed) * 0.012;
  const base = o.stand ? -0.98 : 0;
  if (o.stand) {
    oval(ctx, 0.03, 0.01, 0.5, 0.11, 'rgba(20,10,36,0.32)', 0);
    for (const s of [1, -1]) {
      tube(ctx, () => {
        ctx.moveTo(s * 0.13, -0.5);
        ctx.lineTo(s * 0.15, -0.1);
      }, s > 0 ? '#3a3550' : '#4a4468', 0.17, 0.035);
      oval(ctx, s * 0.15 + 0.07, -0.05, 0.16, 0.07, '#6a3a24', 0.035);
    }
  }
  at(ctx, 0, base, () => {
    // What is under the shoulders: a long smock when you see it
    const low = o.stand ? 0.62 : 0.05;
    const body = () => {
      ctx.moveTo(-0.13, -0.5);
      ctx.bezierCurveTo(-0.36, -0.47, -0.42, -0.3, -0.42 - (o.stand ? 0.03 : 0), low);
      ctx.lineTo(0.42 + (o.stand ? 0.03 : 0), low);
      ctx.bezierCurveTo(0.42, -0.3, 0.38, -0.47, 0.15, -0.5);
      ctx.closePath();
    };
    shape(ctx, body, gradient(ctx, -0.42, 0, 0.42, 0, light(g.top, 0.22), g.top, dark(g.top, 0.24)), 0.045);
    clipped(ctx, body, () => {
      if (g.stripes) for (let y = -0.4; y < low; y += 0.14) stroke(ctx, [-0.5, y, 0.5, y + 0.02], g.stripes, 0.05);
      if (g.apron) box(ctx, -0.25, -0.34, 0.52, 1, 0.08, g.apron, 0.035);
      if (o.stand && g.style === 'beret') {
        // A smock with paint on it
        poly(ctx, [-0.46, -0.52, -0.12, -0.52, -0.02, 0.7, -0.6, 0.7], '#d9c7a4', 0.035);
        poly(ctx, [0.46, -0.52, 0.18, -0.52, 0.1, 0.7, 0.6, 0.7], '#c9b590', 0.035);
        for (const [x, y, r, c] of [[-0.24, 0, 0.07, '#ffd23f'], [-0.3, 0.3, 0.05, '#e8543a'], [0.28, 0.12, 0.06, '#3f8fd0'], [0.3, 0.42, 0.07, '#ffd23f'], [-0.16, 0.48, 0.045, '#4bb05a']]) disc(ctx, x, y, r, c, 0);
      }
    });
    shape(ctx, body, null, 0.045);
    if (g.brooch) disc(ctx, 0.06, -0.36, 0.055, '#e8b23a', 0.024);
    if (g.style === 'bun') stroke(ctx, [-0.12, -0.46, 0.04, -0.4, 0.16, -0.46], '#ffffff', 0.045);
    box(ctx, -0.09, -0.58, 0.18, 0.13, 0.05, dark(g.skin, 0.12), 0.03);
    at(ctx, 0.02, -0.78 + breath, () => head(ctx, g, o), Math.sin(time * 0.9 + g.seed) * 0.03);
    if (o.hold) at(ctx, 0.3, -0.3, () => {
      tube(ctx, () => {
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(0.12, 0.16, 0.3, 0.06);
      }, dark(g.top, 0.08), 0.17, 0.036);
      disc(ctx, 0.36, 0.04, 0.075, g.skin, 0.034);
      at(ctx, 0.38, 0.02, () => o.hold(ctx), -(o.reach || 0));
    }, o.reach || 0);
  });
}

/** An orange cat. asleep: rolled up, otherwise it sits; it is about 0.9 wide */
export function drawCat(ctx, time, { asleep = true, wink = false, talk = false } = {}) {
  const fur = '#f09a3e';
  const stripe = '#c06a1e';
  if (asleep) {
    oval(ctx, 0, 0.02, 0.62, 0.14, 'rgba(20,10,36,0.28)', 0);
    const breath = 1 + Math.sin(time * 1.5) * 0.025;
    shape(ctx, () => ctx.ellipse(0, -0.23 * breath, 0.54, 0.26 * breath, 0, 0, Math.PI * 2), gradient(ctx, 0, -0.5, 0, 0, light(fur, 0.3), fur, dark(fur, 0.15)), 0.045);
    clipped(ctx, () => ctx.ellipse(0, -0.23 * breath, 0.54, 0.26 * breath, 0, 0, Math.PI * 2), () => {
      for (const x of [-0.36, -0.2, -0.04, 0.12]) stroke(ctx, [x, -0.52, x - 0.05, -0.3], stripe, 0.055);
    });
    tube(ctx, () => {
      ctx.moveTo(-0.48, -0.14);
      ctx.bezierCurveTo(-0.52, 0.04, -0.1, 0.04, 0.12, -0.02 + Math.sin(time * 2.3) * 0.02);
    }, fur, 0.12, 0.036);
  } else {
    oval(ctx, 0, 0.01, 0.4, 0.09, 'rgba(20,10,36,0.28)', 0);
    tube(ctx, () => {
      ctx.moveTo(-0.22, -0.08);
      ctx.bezierCurveTo(-0.62, 0.02, -0.66, 0.3 + Math.sin(time * 1.7) * 0.08, -0.42 + Math.sin(time * 1.7) * 0.12, 0.5);
    }, fur, 0.11, 0.036);
    shape(ctx, () => {
      ctx.moveTo(-0.27, 0);
      ctx.bezierCurveTo(-0.36, -0.4, -0.14, -0.62, 0.06, -0.62);
      ctx.bezierCurveTo(0.24, -0.6, 0.26, -0.2, 0.24, 0);
      ctx.closePath();
    }, gradient(ctx, -0.3, 0, 0.3, 0, light(fur, 0.25), fur, dark(fur, 0.12)), 0.045);
    for (const y of [-0.42, -0.28, -0.14]) stroke(ctx, [-0.27, y, -0.12, y + 0.03], stripe, 0.05);
    for (const x of [0.06, 0.2]) oval(ctx, x, -0.03, 0.075, 0.05, '#fff3e2', 0.03);
  }
  at(ctx, asleep ? 0.36 : 0.1, asleep ? -0.24 : -0.72, () => {
    for (const s of [-1, 1]) poly(ctx, [s * 0.24, -0.1, s * 0.22, -0.34 - (s > 0 && time % 5 < 0.2 ? 0.03 : 0), s * 0.05, -0.2], fur, 0.04);
    shape(ctx, () => ctx.ellipse(0, 0, 0.27, 0.22, 0, 0, Math.PI * 2), gradient(ctx, 0, -0.2, 0, 0.2, light(fur, 0.25), fur), 0.045);
    for (const x of [-0.07, 0, 0.07]) stroke(ctx, [x, -0.21, x * 0.8, -0.13], stripe, 0.035);
    oval(ctx, 0.02, 0.09, 0.14, 0.09, '#fff3e2', 0);
    const eye = (x, shut) => {
      if (shut) {
        ctx.beginPath();
        ctx.arc(x, -0.03, 0.05, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.lineWidth = 0.03;
        ctx.strokeStyle = INK;
        ctx.stroke();
      } else {
        oval(ctx, x, -0.01, 0.052, 0.062, '#a8e05a', 0.022);
        oval(ctx, x + 0.005, -0.01, 0.018, 0.048, INK, 0);
      }
    };
    eye(-0.1, asleep && !talk);
    eye(0.12, (asleep && !talk) || wink);
    poly(ctx, [-0.015, 0.05, 0.055, 0.05, 0.02, 0.085], '#e8707a', 0.016);
    if (talk) oval(ctx, 0.02, 0.14, 0.045, 0.04 + Math.abs(Math.sin(time * 12)) * 0.025, '#8a2a3a', 0.02);
    for (const s of [-1, 1]) for (const d of [0, 0.04]) stroke(ctx, [0.02 + s * 0.12, 0.08 + d, 0.02 + s * 0.3, 0.06 + d * 2], 'rgba(255,255,255,0.8)', 0.014);
  }, asleep ? 0.12 : 0);
}
