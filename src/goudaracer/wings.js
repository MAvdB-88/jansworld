/**
 * The wings of the monster truck (and, in other colours, of the guitar car and the transformer), seen from above: folded along its sides on the ground, spread and
 * flapping in the air. Used for your own truck and for a friend's.
 */

const INK = '#2a2230';
const mix = (a, b, k) => a + (b - a) * k;

/** The outline of one wing; u is forward, side -1 (left) or 1 (right), spread 0 to 1, reach stretches it */
function traceWing(ctx, side, spread, reach) {
  const tipU = mix(-2.5, -0.5, spread);
  const tipV = mix(1.75, 6.2, spread) * reach;
  const rootU = -1.3;
  const rootV = 0.8;
  ctx.beginPath();
  ctx.moveTo(1.0, side * rootV);
  ctx.quadraticCurveTo(mix(0.7, 1.9, spread), side * mix(1.7, 3.6, spread) * reach, tipU, side * tipV);
  // Feathers along the back edge
  const feathers = 4;
  let u0 = tipU;
  let v0 = tipV;
  for (let i = 1; i <= feathers; i++) {
    const k = i / feathers;
    const u1 = mix(tipU, rootU, k);
    const v1 = mix(tipV, rootV, k);
    ctx.quadraticCurveTo((u0 + u1) / 2 - mix(0.35, 1.3, spread), side * ((v0 + v1) / 2 + 0.25 * spread), u1, side * v1);
    u0 = u1;
    v0 = v1;
  }
  ctx.closePath();
}

/** How far each wing reaches now: flapping, and tilted in a bend */
function reachOf(side, { time = 0, wings = 0, bank = 0, pitch = 0 }) {
  const speed = pitch > 0.05 ? 38 : 8; // panic when falling!
  const flap = wings * 0.13 * (1 + Math.sin(time * speed));
  return 1 - flap - Math.max(0, side * bank) * 0.22 * wings;
}

/** Draws both wings; ctx is at the truck, turned with it. shadow: only the outline, in the current colour */
export function drawWings(ctx, opts, shadow = false) {
  const { wings: spread, feather = '#ffffff', tip = '#8fd0ff' } = opts;
  for (const side of [-1, 1]) {
    const reach = reachOf(side, opts);
    traceWing(ctx, side, spread, reach);
    if (shadow) {
      ctx.fill();
      continue;
    }
    ctx.fillStyle = feather;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Coloured feather tips, and lines between the feathers
    ctx.fillStyle = tip;
    ctx.fillRect(-4, side > 0 ? mix(1.45, 4.6, spread) * reach : -8, 7, 8 - mix(1.45, 4.6, spread) * reach);
    ctx.strokeStyle = 'rgba(42,34,48,0.35)';
    ctx.lineWidth = 0.09;
    ctx.beginPath();
    for (let i = 1; i < 4; i++) {
      const v = mix(0.8, mix(1.75, 6.2, spread) * reach, i / 4);
      ctx.moveTo(mix(0.4, 1.1, spread), side * v * 0.96);
      ctx.lineTo(mix(-2.4, -1.8, spread), side * v);
    }
    ctx.stroke();
    ctx.restore();
    traceWing(ctx, side, spread, reach);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.16;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}
