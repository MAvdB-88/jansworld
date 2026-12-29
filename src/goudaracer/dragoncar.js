/**
 * The dragon car from the garage: it drives just like the cheese car (vehicle.js: SPECS.dragoncar), but it is a
 * dragon, with a head, wings, spikes and a tail that swings along. It breathes fire when it goes fast.
 */

import { roundRect, drawFamily } from './vehicle.js';

const INK = '#2a2230';

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** ctx is in metres, with the car at (0, 0) facing +x */
export function drawDragonCar(ctx, { time = 0, speed = 0, color = '#2fa84f', passenger = false }) {
  const wag = Math.sin(time * (2 + Math.min(6, Math.abs(speed) * 0.4))) * 0.28;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, -1.9, -0.68, 4.3, 1.85, 0.6);
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.13;
  // Fire from the nose, longer when it goes faster
  if (speed > 9) {
    const reach = Math.min(1.7, (speed - 7) * 0.12) * (0.85 + Math.sin(time * 31) * 0.15);
    for (const [k, fire] of [[1, '#ff7a1a'], [0.6, '#ffd23f']]) {
      ctx.beginPath();
      ctx.moveTo(2.1, -0.32 * k);
      ctx.quadraticCurveTo(2.2 + reach * k * 0.6, -0.42 * k, 2.2 + reach * k, Math.sin(time * 23) * 0.12);
      ctx.quadraticCurveTo(2.2 + reach * k * 0.6, 0.42 * k, 2.1, 0.32 * k);
      ctx.closePath();
      ctx.fillStyle = fire;
      ctx.fill();
    }
  }
  // Tail with an arrow at the end
  ctx.beginPath();
  ctx.moveTo(-1.9, -0.34);
  ctx.quadraticCurveTo(-2.5, -0.1 + wag * 0.4, -2.85, wag - 0.06);
  ctx.lineTo(-2.85, wag + 0.06);
  ctx.quadraticCurveTo(-2.5, 0.24 + wag * 0.4, -1.9, 0.34);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-3.3, wag * 1.2);
  ctx.lineTo(-2.75, wag - 0.3);
  ctx.lineTo(-2.85, wag);
  ctx.lineTo(-2.75, wag + 0.3);
  ctx.closePath();
  ctx.fillStyle = '#ff8a2b';
  ctx.fill();
  ctx.stroke();
  // Wheels
  ctx.fillStyle = '#1a1a1a';
  for (const u of [1.29, -1.29]) {
    ctx.fillRect(u - 0.35, -1.0, 0.7, 0.2);
    ctx.fillRect(u - 0.35, 0.8, 0.7, 0.2);
  }
  // Little wings that flap along
  const flap = 0.5 + Math.sin(time * 5) * 0.12 * Math.min(1, Math.abs(speed) / 4);
  ctx.fillStyle = '#ff8a2b';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0.35, side * 0.8);
    ctx.lineTo(-0.5, side * (1.05 + flap));
    ctx.quadraticCurveTo(-0.45, side * 1.15, -0.8, side * (0.98 + flap * 0.6));
    ctx.quadraticCurveTo(-0.75, side * 1.0, -1.1, side * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Body, narrowing to the snout
  ctx.beginPath();
  ctx.moveTo(-1.75, -0.9);
  ctx.lineTo(0.95, -0.92);
  ctx.quadraticCurveTo(1.5, -0.9, 1.7, -0.62);
  ctx.quadraticCurveTo(2.2, -0.6, 2.2, 0);
  ctx.quadraticCurveTo(2.2, 0.6, 1.7, 0.62);
  ctx.quadraticCurveTo(1.5, 0.9, 0.95, 0.92);
  ctx.lineTo(-1.75, 0.9);
  ctx.quadraticCurveTo(-2.15, 0.85, -2.15, 0);
  ctx.quadraticCurveTo(-2.15, -0.85, -1.75, -0.9);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.16;
  ctx.stroke();
  // Scales
  ctx.strokeStyle = 'rgba(10,50,25,0.45)';
  ctx.lineWidth = 0.08;
  for (const u of [-1.75, -1.4, 0.75]) {
    for (const v of [-0.62, -0.31, 0.31, 0.62]) {
      ctx.beginPath();
      ctx.arc(u, v, 0.15, Math.PI / 2, -Math.PI / 2);
      ctx.stroke();
    }
  }
  // Windows, or an open roof with the family
  if (passenger) drawFamily(ctx);
  else {
    ctx.fillStyle = 'rgba(25,40,60,0.85)';
    roundRect(ctx, 0.05, -0.7, 0.6, 1.4, 0.18);
    ctx.fill();
    roundRect(ctx, -1.2, -0.66, 0.4, 1.32, 0.14);
    ctx.fill();
  }
  // Spikes along its back
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.06;
  for (const u of passenger ? [-1.95, -1.5, -1.05] : [-1.95, -1.5, -1.05, -0.6, -0.15]) {
    ctx.beginPath();
    ctx.moveTo(u, 0);
    ctx.lineTo(u + 0.38, -0.15);
    ctx.lineTo(u + 0.38, 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  for (const side of [-1, 1]) {
    // Horns pointing back, big eyes and nostrils
    ctx.beginPath();
    ctx.moveTo(1.12, side * 0.78);
    ctx.lineTo(0.62, side * 1.02);
    ctx.lineTo(0.95, side * 0.6);
    ctx.closePath();
    ctx.fillStyle = '#fff3cf';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ellipse(ctx, 1.4, side * 0.5, 0.25, 0.23);
    ctx.stroke();
    ctx.fillStyle = INK;
    ellipse(ctx, 1.5, side * 0.48, 0.12, 0.12);
    ellipse(ctx, 2.03, side * 0.2, 0.07, 0.06);
    ctx.fillStyle = speed < 0.3 ? '#ff3020' : '#8a1a14';
    ctx.fillRect(-2.1, side * 0.55 - 0.15, 0.12, 0.3);
  }
}
