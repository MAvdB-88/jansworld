/**
 * The red share car of Greenwheels: a small hatchback (vehicle.js: SPECS.greenwheels). Where it stands and what it
 * costs is in carShare.js.
 */

import { roundRect, drawFamily } from './vehicle.js';

const INK = '#2a2230';
const RED = '#e3122b';
const GREEN = '#3fae49';

/** ctx is in metres, with the car at (0, 0) facing +x */
export function drawGreenwheels(ctx, { speed = 0, passenger = false }) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, -1.6, -0.62, 3.7, 1.74, 0.5);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  for (const u of [1.15, -1.15]) {
    ctx.fillRect(u - 0.33, -0.95, 0.66, 0.2);
    ctx.fillRect(u - 0.33, 0.75, 0.66, 0.2);
  }
  // Short and round, in red
  roundRect(ctx, -1.85, -0.87, 3.7, 1.74, 0.62);
  ctx.fillStyle = RED;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.15;
  ctx.stroke();
  // A green and white stripe along both sides
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(-1.25, side * 0.74 - 0.06, 2.4, 0.12);
    ctx.fillStyle = GREEN;
    ctx.fillRect(-1.25, side * 0.74 - 0.06, 0.9, 0.12);
  }
  // Windscreen and rear window
  ctx.fillStyle = 'rgba(25,40,60,0.85)';
  roundRect(ctx, 0.5, -0.66, 0.55, 1.32, 0.18);
  ctx.fill();
  roundRect(ctx, -1.6, -0.6, 0.34, 1.2, 0.12);
  ctx.fill();
  if (passenger) drawFamily(ctx);
  else {
    // A green wheel on the roof
    ctx.beginPath();
    ctx.arc(-0.38, 0, 0.52, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 0.15;
    ctx.beginPath();
    ctx.arc(-0.38, 0, 0.36, 0, Math.PI * 2);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.moveTo(-0.38 - Math.cos(a) * 0.36, -Math.sin(a) * 0.36);
      ctx.lineTo(-0.38 + Math.cos(a) * 0.36, Math.sin(a) * 0.36);
    }
    ctx.stroke();
  }
  // Headlights and brake lights
  ctx.fillStyle = '#fff6c0';
  ctx.fillRect(1.66, -0.66, 0.15, 0.34);
  ctx.fillRect(1.66, 0.32, 0.15, 0.34);
  ctx.fillStyle = speed < 0.3 ? '#ff8a70' : '#7a0f14';
  ctx.fillRect(-1.84, -0.66, 0.12, 0.32);
  ctx.fillRect(-1.84, 0.34, 0.12, 0.32);
}
