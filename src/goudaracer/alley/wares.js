/**
 * The goods of the Kaarslichtsteeg (goods.js) drawn around (0, 0), each about one unit wide and high, and dukaten.
 */

import {
  INK, alpha, at, box, clipped, dark, disc, flame, glow, gradient, letters, light, oval, poly, shape, star, stroke, trace, twinkle
} from './brush.js';
import { GOLD } from './parts.js';
import { drawOwl } from './folk.js';
import { ROBES, mark } from './hero.js';
import { broom, waffle } from './houses.js';

const TAU = Math.PI * 2;

/** What wands are made of (wandGame.js): the colour of the wood */
export const WOODS = {
  wilg: { name: 'wilgenhout', color: '#c9d98a', leaf: '#8fc95a' },
  eik: { name: 'eikenhout', color: '#a8703a', leaf: '#d99a3a' },
  kers: { name: 'kersenhout', color: '#d9705a', leaf: '#ff9fc4' }
};
/** ... and what is inside */
export const HEARTS = {
  vlam: { name: 'een drakenvlam', color: '#ff8a2e' },
  ster: { name: 'sterrenstof', color: '#ffe27a' },
  druppel: { name: 'een maandruppel', color: '#7ad8ff' }
};

/** A wand that lies from (0, 0) to the right, about one unit long. o: spark (0 to 1), time, fat (how thick it is) */
export function wand(ctx, wood, heart, { spark = 0.35, time = 0, fat = 1 } = {}) {
  const c = (WOODS[wood] || WOODS.wilg).color;
  const h = (HEARTS[heart] || HEARTS.ster).color;
  ctx.save();
  ctx.scale(1, fat);
  shape(ctx, () => {
    ctx.moveTo(0, -0.05);
    ctx.lineTo(0.3, -0.045);
    ctx.quadraticCurveTo(0.6, wood === 'eik' ? -0.055 : -0.02, 1, -0.012);
    ctx.lineTo(1, 0.012);
    ctx.quadraticCurveTo(0.6, wood === 'wilg' ? 0.055 : 0.02, 0.3, 0.045);
    ctx.lineTo(0, 0.05);
    ctx.quadraticCurveTo(-0.05, 0, 0, -0.05);
  }, gradient(ctx, 0, -0.05, 0, 0.05, light(c, 0.35), c, dark(c, 0.3)), 0.035);
  // The grip: wound with a thread, with a ring in the colour of what is inside
  for (let i = 0; i < 5; i++) stroke(ctx, [0.04 + i * 0.05, -0.045, 0.06 + i * 0.05, 0.045], dark(c, 0.45), 0.016);
  box(ctx, 0.3, -0.06, 0.05, 0.12, 0.02, h, 0.02);
  ctx.restore();
  if (spark > 0) {
    glow(ctx, 1.02, 0, 0.42 * spark + 0.1, h, spark);
    twinkle(ctx, 1.02, 0, (0.1 + Math.sin(time * 6) * 0.02) * (0.5 + spark), '#ffffff');
  }
}

/** A dukaat, or a copper cent: r its radius; turn: it spins (0 is flat to you) */
export function coin(ctx, x, y, r, turn = 0, copper = false) {
  const w = Math.max(0.12, Math.abs(Math.cos(turn)));
  const deep = copper ? '#7a3418' : '#a86a18';
  at(ctx, x, y, () => {
    disc(ctx, 0, 0, r, copper ? gradient(ctx, -r, -r, r, r, '#ffd2a8', '#d97f4a', '#8a4422') : gradient(ctx, -r, -r, r, r, '#fff0a8', '#f2bd3a', '#b5761c'), r * 0.14);
    shape(ctx, () => ctx.arc(0, 0, r * 0.74, 0, TAU), null, r * 0.07, deep);
    if (copper) letters(ctx, '1', 0, r * 0.06, r * 1.15, { fill: deep });
    else shape(ctx, () => star(ctx, 0, r * 0.03, r * 0.52, 5, 0.48), deep, 0);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, 3.5, 4.6);
    ctx.lineWidth = r * 0.1;
    ctx.strokeStyle = 'rgba(255,255,240,0.85)';
    ctx.stroke();
  }, 0, w, 1);
}

const BOOKS = {
  'book-spells': { color: '#3a4fa8', back: '#26357a', draw: (ctx) => shape(ctx, () => star(ctx, 0, 0, 0.17), '#ffe08a', 0.02) },
  'book-potions': { color: '#2f8f6a', back: '#1f6048', draw(ctx) {
    shape(ctx, () => {
      ctx.moveTo(-0.045, -0.18);
      ctx.lineTo(-0.045, -0.06);
      ctx.lineTo(-0.15, 0.13);
      ctx.quadraticCurveTo(-0.15, 0.17, -0.11, 0.17);
      ctx.lineTo(0.11, 0.17);
      ctx.quadraticCurveTo(0.15, 0.17, 0.15, 0.13);
      ctx.lineTo(0.045, -0.06);
      ctx.lineTo(0.045, -0.18);
      ctx.closePath();
    }, '#ff9fd8', 0.026);
    disc(ctx, 0.02, 0.08, 0.025, '#fff', 0);
    disc(ctx, -0.05, 0.11, 0.018, '#fff', 0);
  } },
  'book-animals': { color: '#a8433f', back: '#742a2c', draw: (ctx) => at(ctx, 0, 0.19, () => drawOwl(ctx, 'steenuil', { time: 1 }), 0, 0.42) },
  'book-jokes': { color: '#e8a02e', back: '#a86a18', draw(ctx) {
    disc(ctx, 0, 0, 0.17, '#fff3a6', 0.026);
    for (const x of [-0.06, 0.06]) stroke(ctx, [x - 0.03, -0.02, x, -0.06, x + 0.03, -0.02], INK, 0.022);
    shape(ctx, () => {
      ctx.moveTo(-0.1, 0.03);
      ctx.quadraticCurveTo(0, 0.2, 0.1, 0.03);
      ctx.closePath();
    }, '#8a2a3a', 0.02);
  } }
};

function book(ctx, id) {
  const b = BOOKS[id];
  poly(ctx, [-0.32, -0.42, 0.36, -0.48, 0.42, 0.42, -0.26, 0.48], b.back, 0.045);
  poly(ctx, [-0.27, -0.4, 0.38, -0.44, 0.41, 0.36, -0.22, 0.42], '#f4e6c2', 0.03);
  for (const d of [0.02, 0.045]) stroke(ctx, [0.385 - d * 0.3, -0.42 + d, 0.415 - d * 0.3, 0.36 - d], 'rgba(120,90,50,0.5)', 0.012);
  poly(ctx, [-0.38, -0.46, 0.3, -0.5, 0.35, 0.38, -0.33, 0.44], gradient(ctx, -0.38, -0.4, 0.35, 0.4, light(b.color, 0.22), b.color, dark(b.color, 0.2)), 0.045);
  poly(ctx, [-0.38, -0.46, -0.3, -0.465, -0.25, 0.435, -0.33, 0.44], b.back, 0.03);
  for (const [x, y] of [[0.24, -0.43], [0.28, 0.31], [-0.22, -0.4], [-0.18, 0.35]]) disc(ctx, x, y, 0.035, GOLD, 0.016);
  shape(ctx, () => trace(ctx, [-0.2, -0.38, 0.23, -0.41, 0.27, 0.29, -0.16, 0.33]), null, 0.018, GOLD);
  at(ctx, 0.035, -0.04, () => b.draw(ctx), -0.05);
}

const POTS = {
  tin: { a: '#e4e8ee', b: '#a3abb8', c: '#5d6474' },
  copper: { a: '#ffd9a8', b: '#d9793f', c: '#7a3320' },
  song: { a: '#7a6aa8', b: '#3c3160', c: '#1c1438' }
};

/** A cauldron on three feet; the singing one sings when you are near it */
export function pot(ctx, kind, time = 0, brew = '#8fe05a') {
  const { a, b, c } = POTS[kind] || POTS.tin;
  const sing = kind === 'song' ? Math.abs(Math.sin(time * 4)) : 0;
  for (const x of [-0.26, 0.26]) poly(ctx, [x - 0.06, 0.28, x + 0.06, 0.28, x + x * 0.3, 0.48], dark(b, 0.3), 0.035);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(s * 0.43, -0.12, 0.09, 0, TAU);
    for (const [w, k] of [[0.09, INK], [0.045, b]]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = k;
      ctx.stroke();
    }
  }
  shape(ctx, () => {
    ctx.moveTo(-0.36, -0.24);
    ctx.bezierCurveTo(-0.58, 0.06, -0.38, 0.38, 0, 0.38);
    ctx.bezierCurveTo(0.38, 0.38, 0.58, 0.06, 0.36, -0.24);
    ctx.closePath();
  }, gradient(ctx, -0.45, -0.2, 0.42, 0.3, a, b, c), 0.045);
  ctx.beginPath();
  ctx.arc(0, 0.02, 0.36, 2.6, 3.6);
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.stroke();
  oval(ctx, 0, -0.25, 0.41, 0.115, light(b, 0.15), 0.04);
  oval(ctx, 0, -0.25, 0.32, 0.075, brew, 0.03);
  for (let i = 0; i < 4; i++) {
    const k = (time * 0.6 + i * 0.27) % 1;
    disc(ctx, -0.2 + i * 0.13, -0.27 - Math.sin(k * Math.PI) * 0.06, 0.035 + (i % 2) * 0.02, light(brew, 0.35), 0.014);
  }
  if (kind === 'song') {
    for (const x of [-0.13, 0.13]) {
      oval(ctx, x, -0.02, 0.055, 0.07, '#fff', 0.022);
      disc(ctx, x + Math.sin(time) * 0.02, -0.01, 0.03, '#1a1026', 0);
    }
    oval(ctx, 0, 0.19, 0.1 - sing * 0.02, 0.03 + sing * 0.075, '#c4406a', 0.026);
    for (let i = 0; i < 3; i++) {
      const k = (time * 0.35 + i / 3) % 1;
      letters(ctx, i % 2 ? '♪' : '♫', 0.3 + k * 0.3 + Math.sin(time * 2 + i) * 0.06, -0.3 - k * 0.55, 0.22, { fill: alpha('#ffe08a', 1 - k), font: 'system-ui, sans-serif' });
    }
  }
}

function robeOnHanger(ctx, kind) {
  const r = ROBES[kind];
  ctx.beginPath();
  ctx.arc(0.02, -0.5, 0.05, 2.4, 6.6);
  ctx.lineWidth = 0.035;
  ctx.strokeStyle = INK;
  ctx.stroke();
  const cloth = () => {
    ctx.moveTo(-0.11, -0.42);
    ctx.quadraticCurveTo(-0.3, -0.38, -0.46, -0.1);
    ctx.lineTo(-0.3, 0.02);
    ctx.lineTo(-0.24, -0.08);
    ctx.quadraticCurveTo(-0.26, 0.22, -0.36, 0.46);
    ctx.quadraticCurveTo(0, 0.56, 0.36, 0.46);
    ctx.quadraticCurveTo(0.26, 0.22, 0.24, -0.08);
    ctx.lineTo(0.3, 0.02);
    ctx.lineTo(0.46, -0.1);
    ctx.quadraticCurveTo(0.3, -0.38, 0.11, -0.42);
    ctx.quadraticCurveTo(0, -0.32, -0.11, -0.42);
  };
  shape(ctx, cloth, gradient(ctx, -0.4, 0, 0.4, 0, light(r.color, 0.25), r.color, dark(r.color, 0.28)), 0.045);
  clipped(ctx, cloth, () => {
    for (const [x, y, s] of [[-0.12, -0.18, 0.045], [0.14, -0.04, 0.04], [-0.06, 0.12, 0.05], [0.2, 0.26, 0.05], [-0.22, 0.32, 0.045], [0.03, 0.36, 0.04], [0.32, -0.16, 0.035], [-0.33, -0.13, 0.035]]) mark(ctx, r.mark, x, y, s, r.trim);
  });
  ctx.beginPath();
  ctx.moveTo(-0.345, 0.42);
  ctx.quadraticCurveTo(0, 0.51, 0.345, 0.42);
  ctx.lineWidth = 0.04;
  ctx.strokeStyle = r.trim;
  ctx.stroke();
  stroke(ctx, [-0.09, -0.4, 0, -0.27, 0.09, -0.4], r.trim, 0.045);
  disc(ctx, 0, -0.26, 0.04, GOLD, 0.018);
}

/** A rocket for the sky, a bit crooked; the fuse burns when lit */
function rocket(ctx, kind, time) {
  stroke(ctx, [0.02, 0.1, 0.05, 0.62], INK, 0.08);
  stroke(ctx, [0.02, 0.1, 0.05, 0.62], '#d9b878', 0.045);
  const c = { cheese: '#f2b52e', stars: '#4a3fa8', dragon: '#c4303a' }[kind];
  box(ctx, -0.16, -0.26, 0.32, 0.56, 0.06, gradient(ctx, -0.16, 0, 0.16, 0, light(c, 0.3), c, dark(c, 0.3)), 0.042);
  poly(ctx, [-0.22, -0.24, 0.22, -0.24, 0, -0.6], gradient(ctx, -0.2, 0, 0.2, 0, '#fff3c4', '#e8b23a'), 0.042);
  if (kind === 'cheese') for (const [x, y, r] of [[-0.06, -0.1, 0.045], [0.07, 0.05, 0.055], [-0.07, 0.17, 0.035]]) disc(ctx, x, y, r, dark(c, 0.3), 0.016);
  if (kind === 'stars') for (const [x, y, r] of [[-0.05, -0.12, 0.07], [0.06, 0.05, 0.08], [-0.06, 0.18, 0.055]]) shape(ctx, () => star(ctx, x, y, r), '#ffe27a', 0);
  if (kind === 'dragon') {
    shape(ctx, () => {
      ctx.moveTo(-0.09, 0.2);
      ctx.bezierCurveTo(0.14, 0.18, -0.12, 0, 0.05, -0.02);
      ctx.bezierCurveTo(0.14, -0.05, 0.02, -0.2, -0.08, -0.13);
    }, null, 0.05, '#ffe27a');
    disc(ctx, -0.08, -0.13, 0.04, '#ffe27a', 0);
  }
  stroke(ctx, [-0.08, 0.3, -0.13, 0.42], '#fff3c4', 0.03);
  flame(ctx, -0.13, 0.44, 0.13, time, 3);
}

function lolly(ctx, time) {
  stroke(ctx, [0, 0.1, 0.04, 0.6], INK, 0.1);
  stroke(ctx, [0, 0.1, 0.04, 0.6], '#fffaf0', 0.055);
  disc(ctx, 0, -0.12, 0.38, '#fffaf0', 0.045);
  clipped(ctx, () => ctx.arc(0, -0.12, 0.36, 0, TAU), () => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + time * 0.25;
      ctx.beginPath();
      ctx.moveTo(0, -0.12);
      ctx.quadraticCurveTo(Math.cos(a) * 0.3, -0.12 + Math.sin(a) * 0.3, Math.cos(a + 0.7) * 0.5, -0.12 + Math.sin(a + 0.7) * 0.5);
      ctx.lineTo(Math.cos(a + 1.24) * 0.5, -0.12 + Math.sin(a + 1.24) * 0.5);
      ctx.quadraticCurveTo(Math.cos(a + 0.55) * 0.3, -0.12 + Math.sin(a + 0.55) * 0.3, 0, -0.12);
      ctx.fillStyle = `hsl(${(i * 60) % 360},88%,${i % 2 ? 66 : 58}%)`;
      ctx.fill();
    }
  });
  shape(ctx, () => ctx.arc(0, -0.12, 0.38, 0, TAU), null, 0.045);
  oval(ctx, -0.14, -0.27, 0.1, 0.055, 'rgba(255,255,255,0.65)', 0, -0.6);
}

function frogDrop(ctx) {
  // A paper bag with three of them looking out
  for (const [x, y, s] of [[-0.2, -0.14, 0.9], [0.2, -0.16, 0.95], [0, -0.24, 1.05]]) {
    at(ctx, x, y, () => {
      oval(ctx, 0, 0.02, 0.17, 0.14, '#2c2733', 0.035);
      for (const d of [-0.08, 0.08]) {
        disc(ctx, d, -0.11, 0.06, '#2c2733', 0.028);
        disc(ctx, d, -0.115, 0.034, '#ffffff', 0);
        disc(ctx, d + 0.008, -0.11, 0.018, '#1a1026', 0);
      }
      ctx.beginPath();
      ctx.arc(0, 0, 0.08, 0.2, Math.PI - 0.2);
      ctx.lineWidth = 0.022;
      ctx.strokeStyle = '#8f86a0';
      ctx.stroke();
      oval(ctx, -0.07, 0.03, 0.04, 0.02, 'rgba(255,255,255,0.25)', 0);
    }, 0, s);
  }
  poly(ctx, [-0.36, -0.08, 0.36, -0.08, 0.3, 0.48, -0.3, 0.48], gradient(ctx, -0.36, 0, 0.36, 0, '#fff3d8', '#e8cf9a'), 0.045);
  for (let i = 0; i < 6; i++) poly(ctx, [-0.36 + i * 0.12, -0.08, -0.3 + i * 0.12, 0, -0.24 + i * 0.12, -0.08], '#6cba4a', 0.02);
  letters(ctx, 'kwaak', 0, 0.24, 0.2, { fill: '#3f7a35' });
}

function peppermint(ctx, time) {
  glow(ctx, 0, 0, 0.95, '#c8fff0', 0.7 + Math.sin(time * 2.4) * 0.15);
  disc(ctx, 0, 0, 0.36, '#ffffff', 0.045);
  clipped(ctx, () => ctx.arc(0, 0, 0.34, 0, TAU), () => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + time * 0.3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.cos(a) * 0.25, Math.sin(a) * 0.25, Math.cos(a + 0.4) * 0.45, Math.sin(a + 0.4) * 0.45);
      ctx.lineTo(Math.cos(a + 0.92) * 0.45, Math.sin(a + 0.92) * 0.45);
      ctx.quadraticCurveTo(Math.cos(a + 0.5) * 0.25, Math.sin(a + 0.5) * 0.25, 0, 0);
      ctx.fillStyle = '#5fd0b4';
      ctx.fill();
    }
  });
  shape(ctx, () => ctx.arc(0, 0, 0.36, 0, TAU), null, 0.045);
  oval(ctx, -0.13, -0.16, 0.09, 0.05, 'rgba(255,255,255,0.9)', 0, -0.6);
  for (let i = 0; i < 5; i++) twinkle(ctx, Math.cos(i * 1.257 + time * 0.6) * 0.5, Math.sin(i * 1.257 + time * 0.6) * 0.5, 0.08 + Math.sin(time * 5 + i * 2) * 0.03, '#ffffff');
}

/** One of the goods, by its id */
export function drawWare(ctx, id, time = 0) {
  const [kind, sort, heart] = id.split('-');
  if (kind === 'book') book(ctx, id);
  else if (kind === 'robe') {
    if (sort) robeOnHanger(ctx, sort);
    else robeOnHanger(ctx, 'nacht');
  } else if (kind === 'cauldron') pot(ctx, sort || 'tin', time);
  else if (kind === 'owl') at(ctx, 0, 0.5, () => drawOwl(ctx, sort || 'kerkuil', { time, blink: sort ? sort.length : 0 }), 0, 1.04);
  else if (kind === 'broom') broom(ctx, 0.04, 0, 0.46, -0.62, sort, time);
  else if (kind === 'fire') rocket(ctx, sort, time);
  else if (kind === 'wand') at(ctx, -0.4, 0.32, () => wand(ctx, sort || 'wilg', heart || 'ster', { time }), -0.7, 0.98);
  else if (sort === 'rainbow') lolly(ctx, time);
  else if (sort === 'frog') frogDrop(ctx);
  else if (sort === 'glow') peppermint(ctx, time);
  else if (sort === 'float') {
    const flap = Math.sin(time * 9) * 0.3;
    for (const s of [-1, 1]) at(ctx, s * 0.32, -0.06, () => {
      for (let i = 2; i >= 0; i--) oval(ctx, 0.2, -0.08 + i * 0.09, 0.2 - i * 0.03, 0.06, i ? '#e4e9f8' : '#ffffff', 0.024, -0.35 + i * 0.25);
    }, s * flap, s, 1);
    waffle(ctx, 0, 0, 0.36, 0.2);
  }
}
