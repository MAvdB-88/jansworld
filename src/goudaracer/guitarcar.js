/**
 * The guitar car from the garage: a car like an electric guitar, with rock music (rockSong.js). On every beat the
 * music blows the other cars out of the way. It can fly without buying wings: flight.js.
 */

import { roundRect } from './vehicle.js';
import { drawWings } from './wings.js';
import { BEAT, rockSong } from './rockSong.js';

const INK = '#2a2230';
const REACH = 11; // metres at which the music blows cars away; further ahead when you drive fast
const FORCE = 9; // m/s: how hard
const AGAIN = 0.9; // seconds before the same car is blown away again
const WAVE = 0.75; // seconds a wave of sound is seen
// The dragon's roar: further and harder, and it has to catch its breath
const ROAR = { reach: 18, force: 13, wait: 1.2 };

/** The waves of sound around the guitar car, and those of the roaring dragon (dragon.js) */
export class RockWaves {
  constructor(traffic) {
    this.traffic = traffic;
    this.waves = []; // { x, y, t, turn, roar }
    this.beat = 0;
    this.hoarse = 0; // seconds until the dragon can roar again
    this.blown = new WeakMap(); // car -> seconds on this clock at which it can be blown away again
    this.clock = 0;
  }

  reset() {
    this.waves = [];
  }

  /** on: is the music playing, down among the traffic? Returns how many cars were blown away */
  update(dt, player, on) {
    this.clock += dt;
    this.hoarse = Math.max(0, this.hoarse - dt);
    for (const w of this.waves) w.t += dt;
    this.waves = this.waves.filter((w) => w.t < WAVE);
    if (!on) return 0;
    this.beat -= dt;
    if (this.beat > 0) return 0;
    // With the drums: the next wave comes on the next beat you hear
    this.beat = BEAT - ((rockSong.at || 0) % BEAT);
    if (this.beat < BEAT / 2) this.beat += BEAT;
    this.waves.push({ x: player.x, y: player.y, t: 0, turn: Math.random() * 6 });
    return this.blow(player);
  }

  /** The dragon roars; the cars only go aside when it is on the ground. Returns false when it is too soon */
  roar(player, grounded) {
    if (this.hoarse > 0) return false;
    this.hoarse = ROAR.wait;
    this.waves.push({ x: player.x, y: player.y, t: 0, turn: 0, roar: true });
    if (grounded) this.blow(player, ROAR.reach, ROAR.force);
    return true;
  }

  /** Every car close by goes aside: to the side of you it is on already */
  blow(player, range = REACH, force = FORCE) {
    const c = Math.cos(player.angle);
    const s = Math.sin(player.angle);
    let n = 0;
    for (const car of this.traffic.cars) {
      const rx = car.x - player.x;
      const ry = car.y - player.y;
      const ahead = rx * c + ry * s;
      const side = -rx * s + ry * c;
      const reach = range + (ahead > 0 ? Math.abs(player.speed) * 0.6 : 0);
      const d = Math.hypot(rx, ry);
      if (d > reach || Math.abs(side) > range || (this.blown.get(car) || 0) > this.clock || !this.traffic.world.meets(player, car)) continue;
      this.blown.set(car, this.clock + AGAIN);
      const to = side < 0 ? -1 : 1;
      const v = force * (car.type === 'bus' ? 0.6 : 1) * (1 - 0.4 * (d / reach));
      this.traffic.knock(car, (-s * to + (rx / (d || 1)) * 0.35) * v, (c * to + (ry / (d || 1)) * 0.35) * v, to * (0.4 + Math.random() * 0.5));
      n++;
    }
    return n;
  }

  draw(ctx, angle) {
    for (const { x, y, t, turn, roar } of this.waves) {
      const k = t / WAVE;
      ctx.globalAlpha = (1 - k) * 0.75;
      const colors = roar ? [[0, '#ff7a1a'], [0.14, '#ffffff'], [0.28, '#ffd23f']] : [[0, '#ff3b6b'], [0.18, '#ffd23f']];
      for (const [lag, color] of colors) {
        const r = 2.5 + ((roar ? ROAR.reach : REACH) + 1) * Math.max(0, k - lag);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.lineWidth = 0.5 * (1 - k) + 0.12;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      if (roar) continue;
      ctx.font = '2px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 3; i++) {
        const a = turn + (i * Math.PI * 2) / 3;
        ctx.save();
        ctx.translate(x + Math.cos(a) * (3 + 7 * k), y + Math.sin(a) * (3 + 7 * k));
        ctx.rotate(-angle);
        ctx.fillText('♪♫♬'[i], 0, 0);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }
}

/** ctx is in metres, with the car at (0, 0) facing +x */
export function drawGuitarCar(ctx, opts) {
  const { time = 0, speed = 0, color = '#d3122e', wings = 0, z = 0 } = opts;
  if (!(z > 0)) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, -2.1, -0.75, 4.7, 1.9, 0.7);
    ctx.fill();
  }
  // Wheels: the front ones on an axle under the neck
  ctx.fillStyle = '#8a8f96';
  ctx.fillRect(1.15, -0.85, 0.14, 1.7);
  ctx.fillStyle = '#1a1a1a';
  for (const side of [-1, 1]) {
    ctx.fillRect(0.85, side * 0.88 - 0.15, 0.74, 0.3);
    ctx.fillRect(-1.95, side * 0.98 - 0.17, 0.85, 0.34);
  }
  if (wings > 0.03) drawWings(ctx, { ...opts, feather: '#26262b', tip: '#ff3b1f' });
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  // The body, with two horns forward
  ctx.beginPath();
  ctx.moveTo(-2.3, 0);
  ctx.bezierCurveTo(-2.35, -0.9, -1.7, -1.05, -1.1, -0.92);
  ctx.bezierCurveTo(-0.7, -0.82, -0.6, -0.72, -0.2, -0.82);
  ctx.bezierCurveTo(0.3, -0.98, 0.75, -1.0, 0.8, -0.78);
  ctx.bezierCurveTo(0.75, -0.55, 0.35, -0.55, 0.3, -0.26);
  ctx.lineTo(0.3, 0.26);
  ctx.bezierCurveTo(0.3, 0.5, 0.5, 0.55, 0.55, 0.72);
  ctx.bezierCurveTo(0.45, 0.95, 0.1, 0.9, -0.2, 0.8);
  ctx.bezierCurveTo(-0.6, 0.7, -0.7, 0.82, -1.1, 0.92);
  ctx.bezierCurveTo(-1.7, 1.05, -2.35, 0.9, -2.3, 0);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.15;
  ctx.stroke();
  // White plate like a flash of lightning
  ctx.beginPath();
  for (const [u, v] of [[0.15, -0.62], [-0.5, -0.55], [-0.35, -0.3], [-1.6, -0.62], [-0.9, -0.1], [-1.3, 0.1], [0.1, 0.55]]) ctx.lineTo(u, v);
  ctx.closePath();
  ctx.fillStyle = '#f6f2e6';
  ctx.fill();
  // The neck with frets, and the head with its pegs
  roundRect(ctx, 0.0, -0.24, 1.95, 0.48, 0.06);
  ctx.fillStyle = '#5a3520';
  ctx.fill();
  ctx.lineWidth = 0.1;
  ctx.stroke();
  ctx.fillStyle = '#d9dde2';
  for (let u = 0.45; u < 1.9; u += 0.24) ctx.fillRect(u, -0.22, 0.04, 0.44);
  ctx.beginPath();
  for (const [u, v] of [[1.9, -0.26], [2.25, -0.46], [2.5, -0.3], [2.42, 0.12], [2.2, 0.32], [1.9, 0.26]]) ctx.lineTo(u, v);
  ctx.closePath();
  ctx.fillStyle = '#26262b';
  ctx.fill();
  ctx.stroke();
  // The windscreen where the sound comes from, with the driver's helmet
  roundRect(ctx, -0.95, -0.42, 0.72, 0.84, 0.2);
  ctx.fillStyle = '#1b2736';
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-0.62, 0, 0.27, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
  ctx.lineWidth = 0.05;
  ctx.stroke();
  // Bridge and strings, trembling with the music
  ctx.fillStyle = '#c9ccd2';
  ctx.fillRect(-1.65, -0.3, 0.16, 0.6);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 0.025;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const v = -0.15 + i * 0.1;
    ctx.moveTo(-1.55, v);
    ctx.quadraticCurveTo(0.3, v + Math.sin(time * 60 + i * 2) * 0.05, 2.0, v);
  }
  ctx.stroke();
  // Headlights and brake lights
  ctx.fillStyle = '#fff6c0';
  ctx.fillRect(0.68, -0.86, 0.12, 0.2);
  ctx.fillRect(0.45, 0.62, 0.12, 0.2);
  ctx.fillStyle = speed < 0.3 ? '#ff3020' : '#8a1a14';
  ctx.fillRect(-2.28, -0.4, 0.12, 0.28);
  ctx.fillRect(-2.28, 0.12, 0.12, 0.28);
}
