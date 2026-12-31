/**
 * People seen from above: the pedestrians in town, you on foot, and everyone inside the school. ctx is in
 * metres, with the figure at (0, 0) facing +x.
 */

import { roundRect } from './vehicle.js';

const INK = '#2a2230';

/** How you look: the same shirt as on your bike, with a rucksack */
export const YOU = { shirt: '#f28c28', hair: '#6b4226', bag: '#2f7bff' };

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Someone walking: feet, shoulders, arms and head. look: { shirt, hair, bag, longHair }; stride: how far
 * they are in their step (radians), or null when standing still.
 */
export function drawWalker(ctx, look, stride = null) {
  const step = stride === null ? 0 : Math.sin(stride) * 0.18;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ellipse(ctx, 0.12, 0.12, 0.34, 0.42);
  // Feet
  ctx.fillStyle = INK;
  ellipse(ctx, step, -0.13, 0.13, 0.08);
  ellipse(ctx, -step, 0.13, 0.13, 0.08);
  // Arms swinging the other way
  ctx.fillStyle = look.shirt;
  ellipse(ctx, -step * 0.8, -0.33, 0.14, 0.08);
  ellipse(ctx, step * 0.8, 0.33, 0.14, 0.08);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.04;
  if (look.bag) {
    ctx.fillStyle = look.bag;
    ctx.fillRect(-0.36, -0.17, 0.26, 0.34);
    ctx.strokeRect(-0.36, -0.17, 0.26, 0.34);
    ctx.fillStyle = look.shirt;
  }
  // Shoulders
  ellipse(ctx, 0, 0, 0.18, 0.3);
  ctx.stroke();
  // Head with hair
  ctx.fillStyle = look.hair;
  if (look.longHair) {
    ellipse(ctx, -0.1, 0, 0.17, 0.19);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0.02, 0, 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/** Someone who rides on something, from above: shoulders and a helmet */
export function drawHelmet(ctx, x, y, shirt, helmet) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.06;
  ctx.fillStyle = shirt;
  ellipse(ctx, x, y, 0.3, 0.46);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 0.12, y, 0.27, 0, Math.PI * 2);
  ctx.fillStyle = helmet;
  ctx.fill();
  ctx.stroke();
}

/** Someone in the water, facing angle: arms going round, a head, and the rest under water */
export function drawSwimmer(ctx, x, y, angle, stroke, { cap, skin, size = 1, float = null }) {
  const blob = (px, py, rx, ry) => {
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  // Rings in the water
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 0.08;
  ctx.beginPath();
  ctx.ellipse(-0.2, 0, 1.05 + Math.sin(stroke) * 0.1, 0.72, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Body and legs under water
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = skin;
  blob(-0.45, 0, 0.55, 0.28);
  blob(-1.05, -0.14 + Math.sin(stroke * 2) * 0.05, 0.32, 0.09);
  blob(-1.05, 0.14 - Math.sin(stroke * 2) * 0.05, 0.32, 0.09);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  blob(-1.35, Math.sin(stroke * 2) * 0.12, 0.16, 0.12);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.07;
  if (float) {
    // Holding a float with both hands
    roundRect(ctx, 0.35, -0.38, 0.5, 0.76, 0.15);
    ctx.fillStyle = float;
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = skin;
    for (const side of [-1, 1]) {
      const reach = Math.sin(stroke + (side > 0 ? Math.PI : 0));
      blob(0.1 + reach * 0.5, side * (0.42 - Math.abs(reach) * 0.1), 0.3, 0.11);
    }
  }
  ctx.fillStyle = cap;
  blob(0.12, 0, 0.32, 0.3);
  ctx.stroke();
  ctx.restore();
}
