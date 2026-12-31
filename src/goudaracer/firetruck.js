/**
 * The fire engine of the fire brigade missions (fireDuty.js), from above. How it drives is in vehicle.js
 * (SPECS.firetruck). The water cannon on the roof is drawn by the mission, because it turns towards the fire.
 */

import { roundRect } from './vehicle.js';

const INK = '#2a2230';
const RED = '#d8231c';

/** Where the water cannon stands: metres from the middle, along the truck */
export const CANNON_AT = -0.4;

export function drawFireTruck(ctx, { time = 0, speed = 0 }) {
  const L = 8;
  const W = 2.5;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, -L / 2 + 0.3, -W / 2 + 0.3, L, W, 0.5);
  ctx.fill();
  // Wheels
  ctx.fillStyle = '#1a1a1a';
  for (const u of [2.5, -1.6, -2.7]) {
    ctx.fillRect(u - 0.45, -W / 2 - 0.1, 0.9, 0.25);
    ctx.fillRect(u - 0.45, W / 2 - 0.15, 0.9, 0.25);
  }
  // Body
  roundRect(ctx, -L / 2, -W / 2, L, W, 0.4);
  ctx.fillStyle = RED;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.16;
  ctx.stroke();
  // Dutch striping along both sides: white with slanting blue bars
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-L / 2 + 0.3, side > 0 ? W / 2 - 0.42 : -W / 2 + 0.1, L - 2.3, 0.32);
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-L / 2, -W / 2, L, W);
    ctx.fillStyle = '#1f4fa8';
    for (let u = -L / 2; u < L / 2; u += 0.8) {
      ctx.beginPath();
      ctx.moveTo(u, side * W / 2);
      ctx.lineTo(u + 0.35, side * W / 2);
      ctx.lineTo(u + 0.75, side * (W / 2 - 0.5));
      ctx.lineTo(u + 0.4, side * (W / 2 - 0.5));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  // Cab: windscreen, and a line behind it
  ctx.fillStyle = 'rgba(25,40,60,0.85)';
  roundRect(ctx, L / 2 - 0.85, -W / 2 + 0.25, 0.55, W - 0.5, 0.15);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(L / 2 - 2.15, -W / 2 + 0.05, 0.12, W - 0.1);
  // The ladder on the roof
  ctx.strokeStyle = '#c9ced6';
  ctx.lineWidth = 0.13;
  ctx.beginPath();
  for (const v of [0.28, 0.72]) {
    ctx.moveTo(-L / 2 + 0.3, v);
    ctx.lineTo(L / 2 - 2.3, v);
  }
  for (let u = -L / 2 + 0.5; u < L / 2 - 2.3; u += 0.5) {
    ctx.moveTo(u, 0.28);
    ctx.lineTo(u, 0.72);
  }
  ctx.stroke();
  // Rolled up hose at the back
  ctx.strokeStyle = '#f2d43a';
  for (const r of [0.2, 0.38]) {
    ctx.beginPath();
    ctx.arc(-L / 2 + 0.95, -0.45, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Headlights and brake lights
  ctx.fillStyle = '#fff6c0';
  ctx.fillRect(L / 2 - 0.15, -W / 2 + 0.25, 0.15, 0.4);
  ctx.fillRect(L / 2 - 0.15, W / 2 - 0.65, 0.15, 0.4);
  ctx.fillStyle = speed < 0.3 ? '#ff3020' : '#8a1a14';
  ctx.fillRect(-L / 2, -W / 2 + 0.25, 0.12, 0.4);
  ctx.fillRect(-L / 2, W / 2 - 0.65, 0.12, 0.4);
  // Blue lights on the cab
  const on = Math.floor(time * 6) % 2 === 0;
  for (const [v, lit] of [[-0.95, on], [0.35, !on]]) {
    ctx.fillStyle = lit ? '#2f7bff' : '#123a8a';
    ctx.fillRect(L / 2 - 1.75, v, 0.4, 0.6);
    if (!lit) continue;
    ctx.fillStyle = 'rgba(80,140,255,0.25)';
    ctx.beginPath();
    ctx.arc(L / 2 - 1.55, v + 0.3, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}
