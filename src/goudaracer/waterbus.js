/**
 * The water bus ("vaarbus") from the garage: a yellow bus that drives on the road and sails on the water. On
 * the water an orange float comes out around it. It sails under bridges, where you see it through the bridge.
 * How it moves is in vehicle.js (SPECS.waterbus, sail); this is what it looks like.
 */

import { roundRect } from './vehicle.js';

const INK = '#2a2230';

function lifebuoy(ctx, x, y) {
  ctx.lineWidth = 0.34;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, 0.36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 0.22;
  for (let i = 0; i < 8; i++) {
    ctx.strokeStyle = i % 2 ? '#ffffff' : '#e8443a';
    ctx.beginPath();
    ctx.arc(x, y, 0.36, (i * Math.PI) / 4, ((i + 1) * Math.PI) / 4);
    ctx.stroke();
  }
}

/** ctx is in metres, with the bus at (0, 0) facing +x. afloat: is it on the water; under: under a bridge */
export function drawWaterBus(ctx, { time = 0, speed = 0, color = '#ffcb1f', afloat = false, under = false }) {
  const L = 7.6;
  const W = 2.4;
  if (under) ctx.globalAlpha = 0.45;
  if (afloat) {
    // Bow wave and wake, wider at speed
    const v = Math.min(1, Math.abs(speed) / 12);
    if (v > 0.05) {
      ctx.strokeStyle = 'rgba(235,250,255,0.85)';
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.lineWidth = 0.35;
        ctx.beginPath();
        ctx.moveTo(L / 2 + 0.7, 0);
        ctx.quadraticCurveTo(L / 4, side * (W / 2 + 0.9), -L / 2 - 5 * v, side * (W / 2 + 1 + 2.4 * v));
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(240,252,255,0.9)';
      for (let i = 0; i < 9; i++) {
        const k = (time * 1.6 + i / 9) % 1;
        ctx.beginPath();
        ctx.arc(-L / 2 - 0.5 - k * 5 * v, Math.sin(i * 2.4) * (0.5 + k), 0.45 * (1 - k) + 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The float, bobbing
    ctx.rotate(Math.sin(time * 1.9) * 0.015);
    roundRect(ctx, -L / 2 - 0.5, -W / 2 - 0.55, L + 1.1, W + 1.1, 1.2);
    ctx.fillStyle = '#ff7a1a';
    ctx.fill();
    ctx.lineWidth = 0.16;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, -L / 2 + 0.3, -W / 2 + 0.3, L, W, 0.5);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    for (const u of [L * 0.3, -L * 0.3]) {
      ctx.fillRect(u - 0.5, -W / 2 - 0.1, 1, 0.24);
      ctx.fillRect(u - 0.5, W / 2 - 0.14, 1, 0.24);
    }
  }
  roundRect(ctx, -L / 2, -W / 2, L, W, 0.5);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.16;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Blue waves along both sides
  ctx.lineWidth = 0.13;
  ctx.strokeStyle = '#2f7bff';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-L / 2 + 0.4, side * (W / 2 - 0.25));
    for (let u = -L / 2 + 0.4; u < L / 2 - 1.4; u += 0.8) {
      ctx.quadraticCurveTo(u + 0.2, side * (W / 2 - 0.42), u + 0.4, side * (W / 2 - 0.25));
      ctx.quadraticCurveTo(u + 0.6, side * (W / 2 - 0.08), u + 0.8, side * (W / 2 - 0.25));
    }
    ctx.stroke();
  }
  // Windscreen, roof hatches, and two lifebuoys on the roof
  ctx.fillStyle = 'rgba(25,40,60,0.85)';
  roundRect(ctx, L / 2 - 1.05, -W / 2 + 0.22, 0.65, W - 0.44, 0.18);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  roundRect(ctx, -0.75, -0.5, 1.5, 1, 0.15);
  ctx.fill();
  ctx.lineWidth = 0.07;
  ctx.strokeStyle = INK;
  ctx.stroke();
  lifebuoy(ctx, -2.3, 0);
  lifebuoy(ctx, 1.65, 0);
  // Headlights and brake lights
  ctx.fillStyle = '#fff6c0';
  ctx.fillRect(L / 2 - 0.16, -W / 2 + 0.2, 0.16, 0.42);
  ctx.fillRect(L / 2 - 0.16, W / 2 - 0.62, 0.16, 0.42);
  ctx.fillStyle = speed < 0.3 ? '#ff3020' : '#8a1a14';
  ctx.fillRect(-L / 2, -W / 2 + 0.2, 0.13, 0.42);
  ctx.fillRect(-L / 2, W / 2 - 0.62, 0.13, 0.42);
  ctx.globalAlpha = 1;
}
