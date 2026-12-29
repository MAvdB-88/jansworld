/**
 * The motor scooter you earn by going to school. How it moves is in vehicle.js (SPECS.scooter); this is what it
 * looks like.
 */

import { roundRect } from './vehicle.js';

const INK = '#2a2230';

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** ctx is in metres, with the scooter at (0, 0) facing +x; empty: nobody on it */
export function drawScooter(ctx, { time = 0, speed = 0, shirt = '#f28c28', helmet = '#ffd23f', frame = '#2fb5e0', empty = false }) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, 0.14, 0.14, 1.0, 0.42);
  // Puffs from the exhaust
  if (speed > 1) {
    for (let i = 0; i < 3; i++) {
      const t = (time * 2.2 + i / 3) % 1;
      ctx.fillStyle = `rgba(120,120,125,${0.35 * (1 - t)})`;
      ellipse(ctx, -1 - t * 0.9, 0.24, 0.07 + t * 0.13, 0.07 + t * 0.13);
    }
  }
  // Wheels, the wide back with the seat, the footboard and the shield in front
  ctx.fillStyle = '#222';
  ctx.fillRect(0.58, -0.09, 0.4, 0.18);
  ctx.fillRect(-0.98, -0.09, 0.3, 0.18);
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = INK;
  ctx.fillStyle = '#555c66';
  ctx.fillRect(-0.2, -0.24, 0.65, 0.48);
  ctx.fillStyle = frame;
  roundRect(ctx, -0.92, -0.32, 0.85, 0.64, 0.24);
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, 0.36, -0.33, 0.28, 0.66, 0.12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3b2a22';
  roundRect(ctx, -0.78, -0.19, 0.62, 0.38, 0.15);
  ctx.fill();
  // Handlebar, headlight and tail light
  ctx.fillStyle = '#333';
  ctx.fillRect(0.4, -0.42, 0.08, 0.84);
  ctx.fillStyle = '#fff6c0';
  ellipse(ctx, 0.64, 0, 0.07, 0.11);
  ctx.fillStyle = speed < 0.3 ? '#ff3020' : '#8a1a14';
  ctx.fillRect(-0.95, -0.12, 0.08, 0.24);
  if (empty) return;
  // Feet on the footboard, arms to the handlebar, body and helmet
  ctx.fillStyle = '#2d5fa8';
  ctx.fillRect(-0.1, 0.1, 0.4, 0.12);
  ctx.fillRect(-0.1, -0.22, 0.4, 0.12);
  ctx.strokeStyle = shirt;
  ctx.lineWidth = 0.12;
  ctx.beginPath();
  ctx.moveTo(-0.2, -0.27);
  ctx.lineTo(0.42, -0.33);
  ctx.moveTo(-0.2, 0.27);
  ctx.lineTo(0.42, 0.33);
  ctx.stroke();
  ctx.fillStyle = shirt;
  ellipse(ctx, -0.25, 0, 0.27, 0.36);
  ctx.beginPath();
  ctx.arc(-0.1, 0, 0.21, 0, Math.PI * 2);
  ctx.fillStyle = helmet;
  ctx.fill();
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 0.04;
  ctx.stroke();
}
