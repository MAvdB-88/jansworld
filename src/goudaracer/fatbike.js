/**
 * The fatbike you earn with the drum lesson. How it moves is in vehicle.js (SPECS.fatbike), its song in
 * fatbikeSong.js; this is what it looks like.
 */

import { roundRect } from './vehicle.js';

const INK = '#2a2230';

/** ctx is in metres, with the bike at (0, 0) facing +x; empty: nobody on it */
export function drawFatbike(ctx, { time = 0, speed = 0, shirt = '#f28c28', helmet = '#ffd23f', frame = '#8bd11f', empty = false }) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0.15, 0.15, 1.05, 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Very fat tyres, with the tread turning
  const roll = (time * speed * 0.7) % 0.18;
  for (const u of [0.72, -0.72]) {
    roundRect(ctx, u - 0.34, -0.16, 0.68, 0.32, 0.12);
    ctx.fillStyle = '#1d1d20';
    ctx.fill();
    ctx.fillStyle = '#4a4a50';
    for (let t = -0.3 + roll; t < 0.28; t += 0.18) ctx.fillRect(u + t, -0.16, 0.05, 0.32);
  }
  // Frame with the battery, the long saddle, a wide handlebar and the lamp
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = INK;
  roundRect(ctx, -0.5, -0.13, 1.05, 0.26, 0.08);
  ctx.fillStyle = frame;
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, -0.85, -0.15, 0.75, 0.3, 0.12);
  ctx.fillStyle = '#3b2a22';
  ctx.fill();
  ctx.fillStyle = '#333';
  ctx.fillRect(0.42, -0.45, 0.09, 0.9);
  ctx.fillStyle = '#fff6c0';
  ctx.beginPath();
  ctx.arc(0.6, 0, 0.1, 0, Math.PI * 2);
  ctx.fill();
  if (empty) return;
  // The rider: legs, arms wide on the handlebar, body and helmet
  const pedal = Math.sin(time * 5) * (Math.abs(speed) > 0.3 ? 0.1 : 0);
  ctx.fillStyle = '#2d5fa8';
  ctx.fillRect(-0.12 + pedal, 0.13, 0.36, 0.12);
  ctx.fillRect(-0.12 - pedal, -0.25, 0.36, 0.12);
  ctx.strokeStyle = shirt;
  ctx.lineWidth = 0.12;
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(-0.2, side * 0.27);
    ctx.lineTo(0.44, side * 0.38);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-0.24, 0, 0.27, 0.36, 0, 0, Math.PI * 2);
  ctx.fillStyle = shirt;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-0.08, 0, 0.21, 0, Math.PI * 2);
  ctx.fillStyle = helmet;
  ctx.fill();
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 0.04;
  ctx.stroke();
}
