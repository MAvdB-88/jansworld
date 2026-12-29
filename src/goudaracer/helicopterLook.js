/** What the helicopter of the superyacht looks like (helicopter.js); on its deck too */

const INK = '#2a2230';

/** ctx is in metres, with the helicopter at (0, 0) facing +x. flying: the rotor goes fast */
export function drawHelicopter(ctx, { time = 0, flying = false } = {}) {
  ctx.save();
  ctx.lineWidth = 0.14;
  ctx.strokeStyle = INK;
  // Skids, the tail with its little rotor, and the cabin
  ctx.fillStyle = '#4a4552';
  for (const y of [-1.25, 1.05]) ctx.fillRect(-1.3, y, 2.8, 0.2);
  ctx.fillStyle = '#e8443a';
  ctx.fillRect(-4, -0.22, 3, 0.44);
  ctx.strokeRect(-4, -0.22, 3, 0.44);
  ctx.fillRect(-4.3, -0.8, 0.4, 1.6);
  ctx.save();
  ctx.translate(-4.1, 0.45);
  ctx.rotate(time * (flying ? 30 : 0.8));
  ctx.fillStyle = INK;
  ctx.fillRect(-0.7, -0.06, 1.4, 0.12);
  ctx.restore();
  ctx.fillStyle = '#e8443a';
  ctx.beginPath();
  ctx.ellipse(0, 0, 1.9, 1.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(1, 0, 0.75, 0.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#8fd8f5';
  ctx.fill();
  ctx.stroke();
  if (flying) {
    ctx.beginPath();
    ctx.arc(0, 0, 3.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fill();
  }
  ctx.rotate(time * (flying ? 23 : 0.6));
  ctx.fillStyle = 'rgba(42,34,48,0.75)';
  ctx.fillRect(-3.2, -0.13, 6.4, 0.26);
  ctx.fillRect(-0.13, -3.2, 0.26, 6.4);
  ctx.restore();
}
