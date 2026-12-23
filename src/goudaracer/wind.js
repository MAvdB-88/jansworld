/**
 * The wind over Gouda. It turns slowly around south-west, where it mostly comes from in the Netherlands. It
 * follows the clock, so it is the same on the devices of two players who ride together.
 */

import { wrapAngle } from './vehicle.js';

const TO = -Math.PI / 4; // blows to the north-east (y points south)
const SWING = 0.4; // radians it can turn either way

/** The way the wind blows to, in radians */
export function windAngle(now = Date.now()) {
  const t = now / 1000;
  return TO + SWING * (0.65 * Math.sin(t / 47) + 0.35 * Math.sin(t / 17.3));
}

/** How far a heading is from straight into the wind: 0 (wind from the front) to pi (from behind) */
export const offWind = (heading, wind) => Math.abs(wrapAngle(heading - wind - Math.PI));

const STREAKS = 14;

/** White streaks blowing over the water around the camera; terrain(x, y) tells whether there is water */
export function drawWind(ctx, view, time, isWater) {
  const a = windAngle();
  const c = Math.cos(a);
  const s = Math.sin(a);
  const size = Math.max(view.maxX - view.minX, view.maxY - view.minY) + 12;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.22;
  ctx.strokeStyle = '#ffffff';
  for (let i = 0; i < STREAKS; i++) {
    const age = (time * 0.45 + i / STREAKS) % 1;
    const round = Math.floor(time * 0.45 + i / STREAKS) + i * 7;
    // A new place in the world each time; the box repeats, so it does not move along with the camera
    const wrap = (v, min) => min - 6 + ((((v - min) % size) + size) % size);
    const x = wrap(Math.sin(round * 12.9898) * 43758, view.minX);
    const y = wrap(Math.sin(round * 78.233) * 24634, view.minY);
    const x1 = x + c * age * 9;
    const y1 = y + s * age * 9;
    if (!isWater(x1, y1)) continue;
    ctx.globalAlpha = Math.sin(age * Math.PI) * 0.6;
    ctx.beginPath();
    ctx.moveTo(x1 - c * 3, y1 - s * 3);
    ctx.quadraticCurveTo(x1 - c * 1.5 - s * 0.4, y1 - s * 1.5 + c * 0.4, x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

/** Where the wind goes, as a round dial in HUD units; angle is the way it blows on the screen */
export function drawWindDial(ctx, x, y, angle, rowing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fillStyle = rowing ? 'rgba(200, 70, 30, 0.85)' : 'rgba(20, 60, 110, 0.75)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.stroke();
  ctx.save();
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(4, -11);
  ctx.lineTo(4, -4);
  ctx.lineTo(-18, -4);
  ctx.lineTo(-18, 4);
  ctx.lineTo(4, 4);
  ctx.lineTo(4, 11);
  ctx.closePath();
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText('WIND', 0, 42);
  ctx.fillStyle = '#fff';
  ctx.fillText('WIND', 0, 42);
  ctx.restore();
}
