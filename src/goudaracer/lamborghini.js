/**
 * The Lamborghini from the garage: it drives like the race car (vehicle.js: SPECS.lamborghini). Thieves love it: see
 * theft.js.
 */

import { roundRect } from './vehicle.js';

const INK = '#2a2230';

/** ctx is in metres, with the car at (0, 0) facing +x */
export function drawLamborghini(ctx, { speed = 0, color = '#ff7a00' }) {
  ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, -2.05, -0.72, 4.6, 1.9, 0.5);
  ctx.fill();
  // Wide tyres
  ctx.fillStyle = '#1a1a1a';
  for (const [u, w] of [[1.38, 0.72], [-1.35, 0.85]]) {
    ctx.fillRect(u - w / 2, -1.03, w, 0.25);
    ctx.fillRect(u - w / 2, 0.78, w, 0.25);
  }
  // Body like a wedge, all straight lines
  ctx.beginPath();
  for (const [u, v] of [[2.3, 0.3], [2.05, 0.78], [1.3, 0.92], [0.3, 0.8], [-0.7, 0.95], [-2.05, 0.92], [-2.25, 0.6]]) ctx.lineTo(u, -v);
  for (const [u, v] of [[-2.25, 0.6], [-2.05, 0.92], [-0.7, 0.95], [0.3, 0.8], [1.3, 0.92], [2.05, 0.78], [2.3, 0.3]]) ctx.lineTo(u, v);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.14;
  ctx.stroke();
  // Folds in the bonnet
  ctx.strokeStyle = 'rgba(60,20,0,0.45)';
  ctx.lineWidth = 0.06;
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(2.1, side * 0.12);
    ctx.lineTo(1.05, side * 0.5);
  }
  ctx.stroke();
  // One long cabin of dark glass, with a roof in the colour of the car
  ctx.beginPath();
  for (const [u, v] of [[1.05, -0.28], [0.55, -0.62], [-0.75, -0.6], [-1.05, -0.35], [-1.05, 0.35], [-0.75, 0.6], [0.55, 0.62], [1.05, 0.28]]) ctx.lineTo(u, v);
  ctx.closePath();
  ctx.fillStyle = '#1b2736';
  ctx.fill();
  ctx.beginPath();
  for (const [u, v] of [[0.25, -0.42], [-0.55, -0.42], [-0.65, 0], [-0.55, 0.42], [0.25, 0.42], [0.38, 0]]) ctx.lineTo(u, v);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  // Slats over the engine at the back, and air intakes behind the doors
  ctx.fillStyle = '#1d1d24';
  for (const u of [-1.3, -1.52, -1.74]) ctx.fillRect(u, -0.42, 0.12, 0.84);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-0.55, side * 0.72);
    ctx.lineTo(-1.15, side * 0.62);
    ctx.lineTo(-1.15, side * 0.8);
    ctx.closePath();
    ctx.fill();
    // Headlights like a Y, and mirrors
    ctx.strokeStyle = '#fffbe0';
    ctx.lineWidth = 0.09;
    ctx.beginPath();
    ctx.moveTo(2.0, side * 0.5);
    ctx.lineTo(1.78, side * 0.62);
    ctx.lineTo(1.55, side * 0.74);
    ctx.moveTo(1.78, side * 0.62);
    ctx.lineTo(1.55, side * 0.54);
    ctx.stroke();
    ctx.fillRect(0.45, side * 0.92 - 0.07, 0.2, 0.14);
    ctx.fillStyle = speed < 0.3 ? '#ff3020' : '#8a1a14';
    ctx.fillRect(-2.24, side * 0.5 - 0.17, 0.13, 0.34);
    ctx.fillStyle = '#1d1d24';
  }
  // Spoiler
  roundRect(ctx, -2.2, -0.9, 0.26, 1.8, 0.06);
  ctx.fill();
}
