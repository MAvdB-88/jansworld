/** What the jet ski of the superyacht looks like (boats.js) */

import { drawWalker, YOU } from './figures.js';

const INK = '#2a2230';

/** ctx is in metres, with the jet ski at (0, 0) facing +x. empty: nobody on it; dry: on the yacht */
export function drawJetSki(ctx, { time = 0, speed = 0, empty = false, under = false, dry = false, lean = 0, shirt = YOU.shirt } = {}) {
  const v = Math.min(1, Math.abs(speed) / 16);
  if (under) ctx.globalAlpha *= 0.45;
  if (!dry) {
    // Its wake, and the plume of water behind it
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(240,252,255,0.85)';
    for (const side of [-1, 1]) {
      ctx.lineWidth = 0.18 + v * 0.14;
      ctx.beginPath();
      ctx.moveTo(1.2, side * 0.2);
      ctx.quadraticCurveTo(-0.4, side * (0.8 + v * 0.3), -1.8 - 5 * v, side * (0.8 + 1.8 * v));
      ctx.stroke();
    }
    if (v > 0.08) {
      ctx.fillStyle = 'rgba(245,253,255,0.95)';
      for (let i = 0; i < 16; i++) {
        const k = (time * 2.6 + i / 16) % 1;
        ctx.beginPath();
        ctx.arc(-1.4 - k * 6 * v, Math.sin(i * 2.4) * (0.15 + k * 0.9), (0.42 - k * 0.3) * (0.5 + v), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.rotate(dry ? 0 : Math.sin(time * 2.3) * 0.03);
  ctx.save();
  ctx.scale(1, 1 - Math.abs(lean) * 0.15);
  const body = (grow) => {
    ctx.beginPath();
    ctx.moveTo(1.7 + grow, 0);
    ctx.quadraticCurveTo(1.1, -0.62 - grow, 0.1, -0.62 - grow);
    ctx.lineTo(-1.4 - grow, -0.5 - grow);
    ctx.lineTo(-1.4 - grow, 0.5 + grow);
    ctx.lineTo(0.1, 0.62 + grow);
    ctx.quadraticCurveTo(1.1, 0.62 + grow, 1.7 + grow, 0);
    ctx.closePath();
  };
  body(0);
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
  ctx.lineWidth = 0.13;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Pink stripes, the seat, and the handlebars
  ctx.fillStyle = '#ff3d8b';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(1.35, side * 0.1);
    ctx.lineTo(0.5, side * 0.45);
    ctx.lineTo(-0.2, side * 0.48);
    ctx.lineTo(0.5, side * 0.2);
    ctx.fill();
  }
  ctx.fillStyle = '#3a3542';
  ctx.beginPath();
  ctx.ellipse(-0.5, 0, 0.75, 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 0.14;
  ctx.beginPath();
  ctx.moveTo(0.35, -0.45);
  ctx.lineTo(0.5, 0);
  ctx.lineTo(0.35, 0.45);
  ctx.stroke();
  ctx.restore();
  if (empty || dry) return;
  ctx.save();
  ctx.translate(-0.35, lean * 0.12);
  ctx.scale(1.35, 1.35);
  drawWalker(ctx, { ...YOU, shirt, bag: '#ff7a1a' }, null); // the bag is a life jacket here
  ctx.restore();
}
