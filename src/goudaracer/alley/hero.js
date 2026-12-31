/**
 * You in the Kaarslichtsteeg, from the side: in your orange shirt with the blue rucksack, as everywhere in the game,
 * until you buy a robe and a hat at Spinsel & Draad. (0, 0) is where you stand, you look to the right, and you are about 1.5
 * units high.
 */

import { INK, at, box, clipped, dark, disc, glow, gradient, light, oval, poly, shape, star, stroke, tube, twinkle } from './brush.js';
import { YOU } from '../figures.js';
import { HATS } from './folk.js';
import { broom } from './houses.js';
import { GOLD } from './parts.js';

const SKIN = '#f6c9a0';
const TROUSERS = '#3a4f8a';

/** The robes of Spinsel & Draad: colour, edge, and what is on it */
export const ROBES = {
  nacht: { name: 'Nachtblauw met sterren', color: '#2c3f8f', trim: '#ffe08a', mark: 'star' },
  mos: { name: 'Mosgroen met blaadjes', color: '#2f7a4a', trim: '#d8f0a0', mark: 'leaf' },
  zonsondergang: { name: 'Zonsondergang', color: '#d9582e', trim: '#ffe9a0', mark: 'sun' },
  framboos: { name: 'Framboos met hartjes', color: '#b0306a', trim: '#ffd0e4', mark: 'heart' }
};

/** A small picture on the cloth of a robe */
export function mark(ctx, kind, x, y, s, color) {
  if (kind === 'star') shape(ctx, () => star(ctx, x, y, s), color, 0);
  else if (kind === 'sun') {
    disc(ctx, x, y, s * 0.55, color, 0);
    for (let i = 0; i < 8; i++) stroke(ctx, [x + Math.cos(i * 0.785) * s * 0.7, y + Math.sin(i * 0.785) * s * 0.7, x + Math.cos(i * 0.785) * s, y + Math.sin(i * 0.785) * s], color, s * 0.16);
  } else if (kind === 'heart') shape(ctx, () => {
    ctx.moveTo(x, y + s * 0.8);
    ctx.bezierCurveTo(x - s * 1.6, y - s * 0.3, x - s * 0.7, y - s * 1.2, x, y - s * 0.4);
    ctx.bezierCurveTo(x + s * 0.7, y - s * 1.2, x + s * 1.6, y - s * 0.3, x, y + s * 0.8);
  }, color, 0);
  else shape(ctx, () => {
    ctx.moveTo(x - s, y);
    ctx.quadraticCurveTo(x, y - s, x + s, y);
    ctx.quadraticCurveTo(x, y + s, x - s, y);
  }, color, 0);
}

/** A face around (0, 0), about 0.6 wide. o: time, skin, wow, look (where the eyes go, -1 to 1), shut (eyes closed) */
export function face(ctx, o, hair) {
  const skin = o.skin || SKIN;
  // Head, seen a bit from the front
  shape(ctx, () => {
    ctx.moveTo(-0.29, 0.02);
    ctx.bezierCurveTo(-0.3, -0.34, 0.27, -0.36, 0.29, -0.04);
    ctx.quadraticCurveTo(0.36, 0, 0.33, 0.06);
    ctx.quadraticCurveTo(0.28, 0.27, 0.03, 0.28);
    ctx.quadraticCurveTo(-0.27, 0.27, -0.29, 0.02);
  }, gradient(ctx, -0.25, -0.2, 0.25, 0.25, light(skin, 0.3), skin, dark(skin, 0.12)), 0.045);
  oval(ctx, -0.17, 0.07, 0.06, 0.075, skin, 0.032); // ear
  const blink = o.shut || o.time % 3.9 < 0.13;
  for (const x of [0.03, 0.22]) {
    if (blink) stroke(ctx, [x - 0.045, 0.03, x + 0.045, 0.03], INK, 0.03);
    else {
      oval(ctx, x, 0.02, 0.052, 0.066, '#fff', 0.02);
      const look = (o.look ?? 1) * 0.015;
      disc(ctx, x + look, 0.03, 0.036, '#4a2a1a', 0);
      disc(ctx, x + look - 0.012, 0.012, 0.014, '#fff', 0);
    }
    stroke(ctx, [x - 0.05, -0.085, x + 0.045, -0.095], dark(hair, 0.35), 0.028);
  }
  if (o.wow) oval(ctx, 0.15, 0.17, 0.05, 0.065, '#8a2a3a', 0.025);
  else {
    ctx.beginPath();
    ctx.arc(0.13, 0.1, 0.1, 0.15 * Math.PI, 0.8 * Math.PI);
    ctx.lineWidth = 0.03;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  oval(ctx, -0.05, 0.13, 0.05, 0.035, 'rgba(255,110,110,0.4)', 0);
}

function hairDo(ctx, hair, time) {
  shape(ctx, () => {
    ctx.moveTo(-0.31, 0.08);
    ctx.bezierCurveTo(-0.42, -0.2, -0.26, -0.42, -0.1, -0.38);
    ctx.lineTo(-0.02, -0.46);
    ctx.lineTo(0.05, -0.38);
    ctx.lineTo(0.17, -0.43);
    ctx.bezierCurveTo(0.34, -0.36, 0.35, -0.2, 0.3, -0.1);
    ctx.quadraticCurveTo(0.22, -0.2, 0.12, -0.17);
    ctx.quadraticCurveTo(0.06, -0.12, 0, -0.19);
    ctx.quadraticCurveTo(-0.08, -0.1, -0.17, -0.08);
    ctx.quadraticCurveTo(-0.2, 0.02, -0.31, 0.08);
  }, hair === 'rainbow' ? rainbow(ctx, time) : gradient(ctx, -0.3, -0.4, 0.3, 0, light(hair, 0.22), hair, dark(hair, 0.2)), 0.042);
}

function rainbow(ctx, time) {
  const g = ctx.createLinearGradient(-0.35, -0.4, 0.35, 0.05);
  for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${(i * 60 + time * 120) % 360},90%,62%)`);
  return g;
}

/**
 * o: time, walk (how far in your step, or null), robe (a key of ROBES), wand (a colour), spark (0 to 1: the tip shines),
 * broom (its kind, when you fly), wow, hair (a colour, or 'rainbow'), shine (0 to 1), cheer (both arms up), casting, floating
 */
export function drawHero(ctx, o = {}) {
  const { time = 0, walk = null } = o;
  const robe = ROBES[o.robe];
  const hair = o.hair || YOU.hair;
  const flying = !!o.broom;
  const step = walk === null ? 0 : Math.sin(walk);
  const up = walk === null ? Math.sin(time * 2.2) * 0.01 : Math.abs(Math.cos(walk)) * 0.055;
  if (o.shine) glow(ctx, 0, -0.75, 1.7, '#fff0a0', o.shine * 0.8);
  if (!flying && !o.floating) oval(ctx, 0.03, 0.01, 0.4, 0.09, 'rgba(20,10,36,0.36)', 0);
  at(ctx, 0, flying ? 0 : -up, () => {
    if (flying) broom(ctx, 0.05, -0.32, 1.12, 0, o.broom, time * 2);
    // Legs
    if (flying) {
      for (const d of [0.05, 0]) tube(ctx, () => {
        ctx.moveTo(-0.05 + d, -0.5);
        ctx.quadraticCurveTo(0.26 + d, -0.42, 0.12 + d, -0.16);
      }, robe ? dark(robe.color, 0.4) : TROUSERS, 0.13, 0.035);
      oval(ctx, 0.2, -0.13, 0.12, 0.06, '#fff', 0.035);
    } else {
      for (const s of [1, -1]) {
        const x = s * step * 0.2;
        const lift = Math.max(0, s * Math.cos(walk || 0)) * (walk === null ? 0 : 0.09);
        tube(ctx, () => {
          ctx.moveTo(s * 0.05, -0.5);
          ctx.quadraticCurveTo(x * 0.4 + 0.04, -0.28, x, -0.1 - lift);
        }, s > 0 ? dark(TROUSERS, 0.25) : TROUSERS, 0.13, 0.035);
        shape(ctx, () => ctx.ellipse(x + 0.05, -0.055 - lift, 0.13, 0.062, 0, 0, TAU), '#ffffff', 0.035);
        stroke(ctx, [x - 0.06, -0.03 - lift, x + 0.16, -0.03 - lift], '#e8443a', 0.03);
      }
    }
    // The rucksack
    if (!robe) box(ctx, -0.39, -0.95, 0.27, 0.42, 0.09, gradient(ctx, -0.39, 0, -0.1, 0, light(YOU.bag, 0.2), dark(YOU.bag, 0.2)), 0.042);
    const farArm = o.cheer ? -2.25 + Math.sin(time * 11) * 0.16 : flying ? -0.95 : -step * 0.6;
    arm(ctx, -0.02, -0.88, farArm, robe ? dark(robe.color, 0.3) : dark(YOU.shirt, 0.25), null, robe);
    // Shirt, or the robe down to your ankles
    if (robe) {
      const sway = -step * 0.05 - (flying ? 0.12 : 0);
      const low = flying ? -0.34 : -0.13;
      const cape = () => {
        ctx.moveTo(-0.15, -1);
        ctx.bezierCurveTo(-0.28, -0.8, -0.3, -0.45, -0.37 + sway * 2, low);
        ctx.quadraticCurveTo(0, low + 0.09, 0.35 + sway, low);
        ctx.bezierCurveTo(0.28, -0.45, 0.27, -0.8, 0.16, -1);
        ctx.closePath();
      };
      shape(ctx, cape, gradient(ctx, -0.35, 0, 0.35, 0, light(robe.color, 0.26), robe.color, dark(robe.color, 0.28)), 0.045);
      clipped(ctx, cape, () => {
        for (const [x, y, s] of [[-0.18, -0.3, 0.05], [0.14, -0.42, 0.045], [-0.08, -0.55, 0.036], [0.2, -0.22, 0.042], [0.02, -0.24, 0.034], [0.12, -0.72, 0.032], [-0.15, -0.76, 0.034]]) mark(ctx, robe.mark, x + sway * 0.7, y, s, robe.trim);
      });
      ctx.beginPath();
      ctx.moveTo(-0.35 + sway * 2, low - 0.045);
      ctx.quadraticCurveTo(0, low + 0.045, 0.335 + sway, low - 0.045);
      ctx.lineWidth = 0.045;
      ctx.strokeStyle = robe.trim;
      ctx.stroke();
      stroke(ctx, [-0.12, -0.97, 0.03, -0.86, 0.14, -0.97], robe.trim, 0.05);
      disc(ctx, 0.03, -0.85, 0.045, GOLD, 0.02);
    } else {
      box(ctx, -0.2, -1, 0.4, 0.55, 0.13, gradient(ctx, -0.2, 0, 0.2, 0, light(YOU.shirt, 0.2), YOU.shirt, dark(YOU.shirt, 0.18)), 0.045);
      stroke(ctx, [-0.1, -0.98, -0.14, -0.58], YOU.bag, 0.055);
    }
    at(ctx, 0.03, -1.19, () => {
      face(ctx, o, hair === 'rainbow' ? '#8a4a9a' : hair);
      hairDo(ctx, hair, time);
      if (robe) at(ctx, -0.01, -0.22, () => HATS.point(ctx, robe.color, time), -0.1, 0.86);
    }, (flying ? 0.06 : 0) + step * 0.02);
    // The near arm, with the wand in it
    const near = o.cheer ? 2.6 + Math.sin(time * 10) * 0.16 : o.casting ? -1.75 : flying ? -1.05 : o.wand ? step * 0.4 - 0.55 : step * 0.6;
    arm(ctx, 0.05, -0.88, near, robe ? light(robe.color, 0.1) : YOU.shirt, o.wand && !flying ? () => {
      stroke(ctx, [0, 0, 0.03, 0.42], INK, 0.075);
      stroke(ctx, [0, 0, 0.03, 0.42], o.wand, 0.042);
      if (o.spark) {
        glow(ctx, 0.03, 0.45, 0.7 * o.spark, '#fff0a0', o.spark);
        twinkle(ctx, 0.03, 0.46, 0.2 * o.spark, '#ffffff');
      }
    } : null, robe);
  });
}

const TAU = Math.PI * 2;

function arm(ctx, x, y, turn, color, hold, robe) {
  at(ctx, x, y, () => {
    if (hold) at(ctx, 0.02, 0.4, hold, -0.9);
    if (robe) poly(ctx, [-0.07, -0.03, 0.07, -0.03, 0.12, 0.31, -0.12, 0.31], color, 0.038);
    else tube(ctx, () => {
      ctx.moveTo(0, 0);
      ctx.lineTo(0.01, 0.24);
    }, color, 0.13, 0.035);
    disc(ctx, 0.01, 0.37, 0.068, SKIN, 0.034);
  }, turn);
}
