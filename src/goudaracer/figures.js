/**
 * People seen from above: the pedestrians in town, you on foot, and everyone inside the school. ctx is in
 * metres, with the figure at (0, 0) facing +x.
 */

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
