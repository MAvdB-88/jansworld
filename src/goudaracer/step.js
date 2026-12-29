/**
 * The kick scooter ("step") you earn with the first mission. How it moves is in vehicle.js (SPECS.step); this is
 * what it looks like.
 */

const INK = '#2a2230';

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** ctx is in metres, with the scooter at (0, 0) facing +x; empty: nobody on it */
export function drawStep(ctx, { time = 0, speed = 0, shirt = '#f28c28', helmet = '#ffd23f', frame = '#18a5a0', empty = false }) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, 0.1, 0.12, 0.75, 0.3);
  // Small wheels, the deck you stand on and the handlebar
  ctx.fillStyle = '#222';
  ctx.fillRect(0.5, -0.06, 0.26, 0.12);
  ctx.fillRect(-0.76, -0.06, 0.26, 0.12);
  ctx.fillStyle = frame;
  ctx.fillRect(-0.58, -0.13, 0.95, 0.26);
  ctx.fillRect(0.3, -0.05, 0.28, 0.1);
  ctx.lineWidth = 0.04;
  ctx.strokeStyle = INK;
  ctx.strokeRect(-0.58, -0.13, 0.95, 0.26);
  ctx.fillStyle = '#333';
  ctx.fillRect(0.46, -0.32, 0.08, 0.64);
  if (empty) return;
  // One foot on the deck; the other kicks along the street, from front to back
  const kick = Math.abs(speed) > 0.3 ? Math.sin(time * (3 + Math.abs(speed) * 0.7)) : 0;
  ctx.fillStyle = INK;
  ellipse(ctx, 0.1, -0.03, 0.15, 0.08);
  ellipse(ctx, -0.08 + kick * 0.34, 0.27, 0.15, 0.08);
  // Arms to the handlebar, body and helmet
  ctx.strokeStyle = shirt;
  ctx.lineWidth = 0.11;
  ctx.beginPath();
  ctx.moveTo(0, -0.26);
  ctx.lineTo(0.47, -0.26);
  ctx.moveTo(0, 0.26);
  ctx.lineTo(0.47, 0.26);
  ctx.stroke();
  ctx.fillStyle = shirt;
  ellipse(ctx, -0.02, 0, 0.24, 0.35);
  ctx.beginPath();
  ctx.arc(0.1, 0, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = helmet;
  ctx.fill();
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 0.04;
  ctx.stroke();
}
