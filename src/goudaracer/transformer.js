/**
 * The transformer from the garage: a car (as fast and strong as the race monster truck) that turns into a robot. It can
 * fly without buying wings: flight.js. What the robot shoots at is in lasers.js. This is what it looks like.
 */

import { roundRect } from './vehicle.js';
import { drawWings } from './wings.js';

const INK = '#2a2230';
const STEEL = '#b9c3cf';
const MORPH_TIME = 0.6; // seconds to change

/** Moves on the change between car (0) and robot (1) */
export function morph(vehicle, dt) {
  const want = vehicle.robot ? 1 : 0;
  vehicle.morph += Math.max(-dt / MORPH_TIME, Math.min(dt / MORPH_TIME, want - vehicle.morph));
}

/** ctx is in metres, facing +x; robot: 0 for the car, 1 for the robot, in between while it changes */
export function drawTransformer(ctx, opts) {
  const { robot = 0, time = 0 } = opts;
  if (robot > 0 && robot < 1) {
    // Spinning round in a ring of sparks
    const k = Math.sin(robot * Math.PI);
    ctx.save();
    ctx.rotate(time * 9);
    ctx.strokeStyle = '#7ff3ff';
    ctx.lineWidth = 0.3;
    ctx.setLineDash([0.9, 0.7]);
    ctx.beginPath();
    ctx.arc(0, 0, 2.2 + k * 1.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.rotate(robot * Math.PI * 2);
    ctx.scale(1 - k * 0.3, 1 - k * 0.3);
  }
  if (robot < 0.5) drawCarShape(ctx, opts);
  else {
    ctx.scale(1.35, 1.35); // it stands up: larger than the car
    drawRobot(ctx, opts);
  }
}

function drawCarShape(ctx, opts) {
  const { time = 0, speed = 0, color = '#1f5fd6', wings = 0, z = 0 } = opts;
  if (!(z > 0)) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, -2.2, -1.05, 5.0, 2.8, 0.7);
    ctx.fill();
  }
  // Big tyres, turning as it drives
  const roll = (time * speed * 0.8) % 0.5;
  for (const u of [1.6, -1.6]) {
    for (const v of [-1.03, 1.03]) {
      roundRect(ctx, u - 0.75, v - 0.38, 1.5, 0.76, 0.2);
      ctx.fillStyle = '#1a1a1a';
      ctx.fill();
      ctx.fillStyle = '#4a4f58';
      for (let t = -0.75 + roll; t < 0.75; t += 0.5) ctx.fillRect(u + t, v - 0.38, 0.14, 0.76);
    }
  }
  if (wings > 0.03) drawWings(ctx, { ...opts, feather: STEEL, tip: '#ff3b30' });
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.15;
  // Angular body in two colours
  ctx.beginPath();
  for (const [u, v] of [[2.5, -0.45], [2.2, -0.88], [-2.0, -0.92], [-2.35, -0.6], [-2.35, 0.6], [-2.0, 0.92], [2.2, 0.88], [2.5, 0.45]]) ctx.lineTo(u, v);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d8232a';
  ctx.beginPath();
  for (const [u, v] of [[2.42, -0.3], [0.9, -0.62], [0.9, 0.62], [2.42, 0.3]]) ctx.lineTo(u, v);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 0.07;
  ctx.stroke();
  // Seams where it folds open
  ctx.strokeStyle = 'rgba(10,20,45,0.6)';
  ctx.beginPath();
  for (const u of [-1.2, 0.05]) {
    ctx.moveTo(u, -0.9);
    ctx.lineTo(u, 0.9);
  }
  ctx.moveTo(-2.3, 0);
  ctx.lineTo(-1.2, 0);
  ctx.stroke();
  // Windscreen like a visor, and exhaust pipes
  ctx.fillStyle = '#7ff3ff';
  ctx.strokeStyle = INK;
  ctx.beginPath();
  for (const [u, v] of [[0.8, -0.55], [0.35, -0.68], [0.35, 0.68], [0.8, 0.55]]) ctx.lineTo(u, v);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = STEEL;
  for (const side of [-1, 1]) {
    ctx.fillRect(-1.1, side * 0.62 - 0.1, 0.95, 0.2);
    ctx.strokeRect(-1.1, side * 0.62 - 0.1, 0.95, 0.2);
  }
  // The face of the robot on the roof, asleep
  drawHead(ctx, -0.62, 0.75, false);
  ctx.fillStyle = '#fff6c0';
  ctx.fillRect(2.2, -0.75, 0.16, 0.34);
  ctx.fillRect(2.2, 0.41, 0.16, 0.34);
  ctx.fillStyle = speed < 0.3 ? '#ff3020' : '#8a1a14';
  ctx.fillRect(-2.36, -0.55, 0.12, 0.4);
  ctx.fillRect(-2.36, 0.15, 0.12, 0.4);
}

function drawHead(ctx, u, size, awake) {
  ctx.save();
  ctx.translate(u, 0);
  ctx.scale(size, size);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.09;
  ctx.fillStyle = STEEL;
  roundRect(ctx, -0.38, -0.36, 0.76, 0.72, 0.16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d8232a';
  ctx.fillRect(-0.4, -0.08, 0.7, 0.16); // crest
  for (const side of [-1, 1]) { // ears
    ctx.fillStyle = '#1f5fd6';
    ctx.fillRect(-0.2, side * 0.42 - 0.08, 0.3, 0.16);
    ctx.strokeRect(-0.2, side * 0.42 - 0.08, 0.3, 0.16);
  }
  ctx.fillStyle = awake ? '#7ff3ff' : '#40566b';
  ctx.fillRect(0.22, -0.27, 0.13, 0.22);
  ctx.fillRect(0.22, 0.05, 0.13, 0.22);
  ctx.restore();
}

function drawRobot(ctx, opts) {
  const { time = 0, speed = 0, color = '#1f5fd6', wings = 0, z = 0 } = opts;
  const step = z > 0 || Math.abs(speed) < 0.4 ? 0 : Math.sin(time * 9) * 0.55;
  if (!(z > 0)) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0.35, 0.35, 1.5, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (wings > 0.03) drawWings(ctx, { ...opts, feather: STEEL, tip: '#ff3b30' });
  if (z > 0) {
    // Jets under its feet
    for (const side of [-1, 1]) {
      const reach = 1.3 + Math.sin(time * 40 + side) * 0.35;
      for (const [k, fire] of [[1, '#ff7a1a'], [0.55, '#ffe27a']]) {
        ctx.beginPath();
        ctx.moveTo(-1.0, side * 0.6 - 0.3 * k);
        ctx.lineTo(-1.0 - reach * k, side * 0.6);
        ctx.lineTo(-1.0, side * 0.6 + 0.3 * k);
        ctx.closePath();
        ctx.fillStyle = fire;
        ctx.fill();
      }
    }
  }
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.12;
  const block = (x, y, w, h, fill, r = 0.12) => {
    roundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
  };
  // Feet, then arms with the lasers, swinging the other way
  block(-0.6 + step, -0.95, 1.4, 0.68, '#2b4a86');
  block(-0.6 - step, 0.27, 1.4, 0.68, '#2b4a86');
  for (const side of [-1, 1]) {
    const swing = -side * step * 0.4;
    block(-0.2 + swing, side * 1.55 - 0.25, 1.5, 0.5, STEEL);
    block(1.15 + swing, side * 1.55 - 0.17, 0.45, 0.34, '#33373f', 0.05);
    ctx.fillStyle = '#ff3b30';
    ctx.fillRect(1.5 + swing, side * 1.55 - 0.09, 0.12, 0.18);
  }
  // Shoulders with the wheels of the car on them, chest with its windscreen
  for (const side of [-1, 1]) {
    block(-0.95, side * 1.5 - 0.42, 0.7, 0.84, '#1a1a1a', 0.18);
    block(-0.5, side * 1.45 - 0.48, 0.95, 0.96, '#d8232a', 0.18);
  }
  block(-0.75, -1.05, 1.4, 2.1, color, 0.22);
  ctx.fillStyle = '#7ff3ff';
  ctx.fillRect(0.3, -0.75, 0.2, 0.6);
  ctx.fillRect(0.3, 0.15, 0.2, 0.6);
  drawHead(ctx, 0.0, 1.15, true);
}
