/**
 * The Ducati from the garage: a red motorbike, 90 km/h. It has the traffic rules of a car, but it is narrow, quick
 * and leans into the bends. How it moves is in vehicle.js (SPECS.ducati); this is what it looks like.
 */

import { roundRect } from './vehicle.js';

const INK = '#2a2230';

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** ctx is in metres, with the motorbike at (0, 0) facing +x; lean: -1 (left) to 1 (right); empty: nobody on it */
export function drawDucati(ctx, { time = 0, speed = 0, shirt = '#f28c28', helmet = '#ffd23f', color = '#e01b1b', lean = 0, empty = false }) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, 0.15, 0.15 - lean * 0.1, 1.1, 0.42);
  // Stripes of wind
  if (speed > 17) {
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.6, (speed - 17) * 0.08)})`;
    ctx.lineWidth = 0.05;
    for (let i = 0; i < 4; i++) {
      const u = -1.1 - ((time * 5 + i * 0.37) % 1) * 1.2;
      const v = (i - 1.5) * 0.24;
      ctx.beginPath();
      ctx.moveTo(u, v);
      ctx.lineTo(u - 0.6, v);
      ctx.stroke();
    }
  }
  // The tyres stay on the road; everything above them leans over
  ctx.fillStyle = '#1a1a1a';
  roundRect(ctx, 0.5, -0.11, 0.6, 0.22, 0.09);
  ctx.fill();
  roundRect(ctx, -1.1, -0.14, 0.65, 0.28, 0.1);
  ctx.fill();
  ctx.translate(0, lean * 0.16);
  // Two exhausts
  ctx.fillStyle = '#b9bec6';
  ctx.fillRect(-1.02, -0.27, 0.6, 0.1);
  ctx.fillRect(-1.02, 0.17, 0.6, 0.1);
  // Handlebar
  ctx.fillStyle = '#333';
  ctx.fillRect(0.42, -0.4, 0.09, 0.8);
  // Pointed fairing, tank and tail
  ctx.beginPath();
  ctx.moveTo(1.0, 0);
  ctx.quadraticCurveTo(0.9, -0.24, 0.5, -0.27);
  ctx.lineTo(0.05, -0.25);
  ctx.quadraticCurveTo(-0.3, -0.13, -0.55, -0.17);
  ctx.lineTo(-1.0, -0.09);
  ctx.lineTo(-1.0, 0.09);
  ctx.lineTo(-0.55, 0.17);
  ctx.quadraticCurveTo(-0.3, 0.13, 0.05, 0.25);
  ctx.lineTo(0.5, 0.27);
  ctx.quadraticCurveTo(0.9, 0.24, 1.0, 0);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.06;
  ctx.stroke();
  // Windscreen, headlights, white stripe, saddle and tail light
  ctx.fillStyle = 'rgba(40,60,85,0.85)';
  ellipse(ctx, 0.6, 0, 0.13, 0.17);
  ctx.fillStyle = '#fff6c0';
  ellipse(ctx, 0.85, -0.08, 0.07, 0.04);
  ellipse(ctx, 0.85, 0.08, 0.07, 0.04);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0.08, -0.04, 0.36, 0.08);
  ctx.fillStyle = '#26262b';
  roundRect(ctx, -0.72, -0.13, 0.62, 0.26, 0.1);
  ctx.fill();
  ctx.fillStyle = speed < 0.3 ? '#ff3020' : '#8a1a14';
  ctx.fillRect(-1.0, -0.08, 0.08, 0.16);
  if (empty) return;
  // The rider, bent over the tank and hanging into the bend
  ctx.translate(0, lean * 0.13);
  ctx.fillStyle = '#26262b';
  ctx.fillRect(-0.42, 0.13, 0.42, 0.13);
  ctx.fillRect(-0.42, -0.26, 0.42, 0.13);
  ctx.strokeStyle = shirt;
  ctx.lineWidth = 0.12;
  ctx.beginPath();
  ctx.moveTo(-0.1, -0.25);
  ctx.lineTo(0.44, -0.33);
  ctx.moveTo(-0.1, 0.25);
  ctx.lineTo(0.44, 0.33);
  ctx.stroke();
  ctx.fillStyle = shirt;
  ellipse(ctx, -0.18, 0, 0.36, 0.31);
  ctx.beginPath();
  ctx.arc(0.16, 0, 0.21, 0, Math.PI * 2);
  ctx.fillStyle = helmet;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.05;
  ctx.stroke();
  ctx.fillStyle = 'rgba(25,40,60,0.9)'; // visor
  roundRect(ctx, 0.24, -0.13, 0.1, 0.26, 0.04);
  ctx.fill();
}
