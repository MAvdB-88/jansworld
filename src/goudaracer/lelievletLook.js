/**
 * What the lelievlet of the scouting looks like: the steel sailing boat of the Dutch sea scouts, with you at
 * the tiller and two scouts as crew. How it sails is in lelievlet.js.
 */

import { wrapAngle } from './vehicle.js';
import { windAngle, offWind } from './wind.js';
import { YOU } from './figures.js';

const INK = '#2a2230';
const MAST = 0.95; // metres in front of the middle
const SCOUTS = [{ u: -0.75, hair: '#e0b050' }, { u: 0.25, hair: '#3a2a20' }];

/** How far the boom swings out for a heading, to the side the wind blows to (+ is to the right) */
export function boomFor(heading, wind) {
  const off = offWind(heading, wind);
  const swing = 0.22 + 1.13 * Math.max(0, Math.min(1, (off - 0.6) / (Math.PI - 0.6)));
  return Math.sin(wrapAngle(wind - heading)) < 0 ? -swing : swing;
}

function hull(ctx) {
  ctx.beginPath();
  ctx.moveTo(3, 0);
  ctx.quadraticCurveTo(1.9, -1.02, 0, -1.05);
  ctx.lineTo(-2.9, -0.8);
  ctx.lineTo(-2.9, 0.8);
  ctx.lineTo(0, 1.05);
  ctx.quadraticCurveTo(1.9, 1.02, 3, 0);
  ctx.closePath();
}

/** Someone sitting in the boat, with a scarf */
function sailor(ctx, x, y, shirt, hair, scarf) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.08;
  ctx.beginPath();
  ctx.ellipse(x, y, 0.3, 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = shirt;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 0.1, y - 0.22);
  ctx.lineTo(x - 0.34, y);
  ctx.lineTo(x + 0.1, y + 0.22);
  ctx.fillStyle = scarf;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 0.06, y, 0.23, 0, Math.PI * 2);
  ctx.fillStyle = hair;
  ctx.fill();
  ctx.stroke();
}

/** A sail from (x0, y0) to (x1, y1), blown round to the side of (bx, by) */
function canvasSail(ctx, x0, y0, x1, y1, bx, by, color) {
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(mx + bx * 2, my + by * 2, x1, y1);
  ctx.quadraticCurveTo(mx + bx * 0.25, my + by * 0.25, x0, y0);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.12;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawSails(ctx, boom, rowing, wind, time) {
  // Into the wind the sails flap
  const flap = rowing ? Math.sin(time * 13) : 0;
  const swing = boom + flap * 0.16;
  const side = Math.sign(boom) || 1;
  const bx = MAST - Math.cos(swing) * 3.1;
  const by = Math.sin(swing) * 3.1;
  // Square to the boom, on the side the wind blows to
  const belly = rowing ? 0.35 * flap : 0.85 * side;
  canvasSail(ctx, MAST, 0, bx, by, Math.sin(swing) * belly, Math.cos(swing) * belly, '#fff6e0');
  // The jib, from the bow
  const jib = swing * 0.75;
  const jx = 2.95 - Math.cos(jib) * 1.9;
  const jy = Math.sin(jib) * 1.9;
  canvasSail(ctx, 2.95, 0, jx, jy, Math.sin(jib) * belly * 0.55, Math.cos(jib) * belly * 0.55, '#ffe3c2');
  ctx.lineWidth = 0.17;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8a5a2c';
  ctx.beginPath();
  ctx.moveTo(MAST, 0);
  ctx.lineTo(bx, by);
  ctx.stroke();
  // Mast, with a pennant that shows the wind
  ctx.beginPath();
  ctx.arc(MAST, 0, 0.17, 0, Math.PI * 2);
  ctx.fillStyle = '#8a5a2c';
  ctx.fill();
  ctx.lineWidth = 0.08;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.save();
  ctx.translate(MAST, 0);
  ctx.rotate(wind + Math.sin(time * 9) * 0.12);
  ctx.beginPath();
  ctx.moveTo(0.1, -0.16);
  ctx.lineTo(1.15, Math.sin(time * 11) * 0.12);
  ctx.lineTo(0.1, 0.16);
  ctx.closePath();
  ctx.fillStyle = '#e8443a';
  ctx.fill();
  ctx.restore();
}

/**
 * ctx is in metres, with the boat at (0, 0) facing +x; angle: its heading in the world. boom: how far the boom
 * is out now; rowing: into the wind; moored: at the jetty, with nobody in it and the sails down; under: under a
 * bridge, with the mast down
 */
export function drawLelievlet(ctx, { time = 0, speed = 0, angle = 0, boom, rowing, moored = false, under = false, shirt = YOU.shirt }) {
  const world = windAngle();
  rowing ??= offWind(angle, world) < 0.6;
  boom ??= boomFor(angle, world);
  if (under) ctx.globalAlpha = 0.5;
  const v = Math.min(1, Math.abs(speed) / 8);
  if (v > 0.08) {
    // Bow wave and wake
    ctx.strokeStyle = 'rgba(235,250,255,0.85)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.26;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(3.1, 0);
      ctx.quadraticCurveTo(1.4, side * 1.5, -2.9 - 3.6 * v, side * (1.3 + 1.6 * v));
      ctx.stroke();
    }
  }
  ctx.rotate(Math.sin(time * 1.7) * 0.02);
  // Rudder
  ctx.fillStyle = INK;
  ctx.fillRect(-3.5, -0.08, 0.7, 0.16);
  hull(ctx);
  ctx.fillStyle = '#1f5fbf';
  ctx.fill();
  ctx.lineWidth = 0.14;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.save();
  ctx.scale(0.86, 0.78);
  hull(ctx);
  ctx.fillStyle = '#ecd9ae';
  ctx.fill();
  ctx.lineWidth = 0.09;
  ctx.stroke();
  ctx.restore();
  // Foredeck and benches
  ctx.fillStyle = '#b9783f';
  ctx.beginPath();
  ctx.moveTo(2.55, 0);
  ctx.quadraticCurveTo(1.9, -0.6, 1.4, -0.72);
  ctx.lineTo(1.4, 0.72);
  ctx.quadraticCurveTo(1.9, 0.6, 2.55, 0);
  ctx.fill();
  for (const u of [-2.4, -0.95, 0.1]) ctx.fillRect(u, -0.74, 0.36, 1.48);
  if (moored) {
    // Sail rolled up on the boom, over the middle
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.42;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(MAST, 0);
    ctx.lineTo(-2.1, 0);
    ctx.stroke();
    ctx.lineWidth = 0.28;
    ctx.strokeStyle = '#fff6e0';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(MAST, 0, 0.18, 0, Math.PI * 2);
    ctx.fillStyle = '#8a5a2c';
    ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }
  if (rowing) {
    ctx.lineCap = 'round';
    const pull = Math.sin(time * 4) * 0.45;
    for (const side of [-1, 1]) {
      const x = -0.4 + Math.sin(pull) * 2.1;
      ctx.strokeStyle = '#8a5a2c';
      ctx.lineWidth = 0.13;
      ctx.beginPath();
      ctx.moveTo(-0.4, side * 0.5);
      ctx.lineTo(x, side * 2.5);
      ctx.stroke();
      ctx.lineWidth = 0.3;
      ctx.beginPath();
      ctx.moveTo(x - Math.sin(pull) * 0.35, side * 2.15);
      ctx.lineTo(x, side * 2.5);
      ctx.stroke();
    }
  }
  // Everyone sits on the high side, across from the sail
  const lean = rowing ? 0 : -(Math.sign(boom) || 1) * 0.34;
  for (const s of SCOUTS) sailor(ctx, s.u, lean, '#3f74c9', s.hair, '#ffd23f');
  ctx.strokeStyle = '#8a5a2c';
  ctx.lineWidth = 0.12;
  ctx.beginPath();
  ctx.moveTo(-2.9, 0);
  ctx.lineTo(-2.1, lean * 0.7);
  ctx.stroke();
  sailor(ctx, -2.05, lean, shirt, YOU.hair, '#ffd23f');
  if (!under) drawSails(ctx, boom, rowing, world - angle, time);
  ctx.globalAlpha = 1;
}
