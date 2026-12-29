/**
 * The dragon from the garage: a real one, to ride on. It walks (vehicle.js: SPECS.dragon), flies without buying wings
 * (flight.js), breathes fire that sets trees on fire (they burn and grow back in lasers.js), and roars so loudly that
 * the cars around it go aside (RockWaves in guitarcar.js). It does not care about traffic rules.
 */

import { drawHelmet } from './figures.js';

const INK = '#2a2230';
const RED = '#d63a2a';
const DARK = '#9c2219';
const SKIN = '#ff9a3c';
const GOLD = '#ffd23f';
const BREATH = 1; // seconds of fire
const RANGE = 16; // metres the fire reaches, and from the air
const RANGE_UP = 28;
const AIM = 0.45; // radians to either side
const SIZE = 1.2; // larger than life
const MOUTH = 3.8 * SIZE; // metres from the middle
const mix = (a, b, k) => a + (b - a) * k;

/** The fire that comes out of its mouth */
export class DragonFire {
  /** trees: the Lasers, which know the trees; onFire() when a tree catches fire */
  constructor(trees, onFire) {
    this.trees = trees;
    this.onFire = onFire;
    this.dragon = null;
    this.t = 0;
    this.reach = 0;
  }

  /** Breathes fire; returns false when it is still doing so */
  breathe(dragon) {
    if (this.dragon) return false;
    this.dragon = dragon;
    this.t = 0;
    this.next = 0.15; // the flame has to get there first
    return true;
  }

  update(dt, player) {
    if (player.jaw) player.jaw = Math.max(0, player.jaw - dt * 1.4);
    const { dragon } = this;
    if (!dragon) return;
    this.t += dt;
    if (this.t > BREATH || dragon !== player) {
      this.dragon = null;
      return;
    }
    dragon.jaw = 1;
    const far = dragon.z > 3 ? RANGE_UP : RANGE;
    this.reach = this.trees.free(dragon, dragon.angle, far);
    if (this.t < this.next) return;
    this.next = this.t + 0.2;
    const tree = this.trees.findTree(dragon, far, AIM);
    if (!tree) return;
    this.trees.burn(tree);
    this.onFire();
  }

  draw(ctx) {
    const { dragon, t } = this;
    if (!dragon) return;
    const size = 1 + dragon.z * 0.018; // closer to you when it flies
    const long = Math.min(1, t * 4) * this.reach;
    const strong = Math.min(1, (BREATH - t) * 5);
    ctx.save();
    ctx.translate(dragon.x, dragon.y);
    ctx.rotate(dragon.angle);
    ctx.translate(MOUTH * size, 0);
    for (const [part, fire] of [[1, '#ff4a12'], [0.72, '#ff9b21'], [0.42, '#fff08a']]) {
      ctx.fillStyle = fire;
      for (let i = 0; i < 16; i++) {
        const k = (t * 2.6 + i / 16) % 1;
        const u = k * long * (0.6 + part * 0.4);
        ctx.globalAlpha = strong * Math.min(1, (1 - k) * 1.6) * 0.85;
        ctx.beginPath();
        ctx.arc(u, Math.sin(i * 2.4 + t * 9) * u * 0.17, (0.3 + k * 1.7) * part * size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

/** One wing like that of a bat: along its side when folded, wide when spread (0 to 1) */
function traceWing(ctx, side, spread, flap) {
  const wide = 1 - flap * spread;
  const at = (u0, v0, u1, v1) => [mix(u0, u1, spread), side * mix(v0, v1 * wide, spread)];
  const elbow = at(0.2, 1.35, 1.9, 3.1);
  const tip = at(-2.6, 1.5, 0.3, 7.8);
  const ends = [at(-2.5, 1.2, -1.5, 5.6), at(-2.3, 0.9, -2.1, 3.3), at(-1.6, 0.6, -1.7, 0.7)];
  ctx.beginPath();
  ctx.moveTo(1.1, side * 0.6);
  ctx.quadraticCurveTo(mix(0.9, 1.7, spread), side * mix(1.1, 1.7, spread), ...elbow);
  ctx.quadraticCurveTo(mix(-1, 1.9, spread), side * mix(1.6, 5.8 * wide, spread), ...tip);
  let [u, v] = tip;
  for (const [eu, ev] of ends) { // the skin hangs between its fingers
    ctx.quadraticCurveTo((u + eu) / 2 + spread * 0.9, (v + ev) / 2, eu, ev);
    [u, v] = [eu, ev];
  }
  ctx.closePath();
  return { elbow, ends };
}

const flapOf = ({ time = 0, wings = 0, pitch = 0 }) => 0.12 * wings * (1 + Math.sin(time * (pitch > 0.05 ? 30 : 6)));

/** curled: lying still, with its tail around it */
function traceTail(ctx, time, curled = false) {
  const point = curled
    ? (i) => [-1.7 - Math.sin(i * 0.2) * 1.7, i * i * 0.022 + Math.sin(time * 1.2 - i * 0.4) * 0.012 * i]
    : (i) => [-1.7 - i * 0.36, Math.sin(time * 2.2 - i * 0.4) * 0.055 * i];
  ctx.beginPath();
  for (let i = 0; i <= 10; i++) ctx.lineTo(point(i)[0], point(i)[1] - 0.62 * (1 - i / 10.6));
  for (let i = 10; i >= 0; i--) ctx.lineTo(point(i)[0], point(i)[1] + 0.62 * (1 - i / 10.6));
  ctx.closePath();
  return point;
}

function traceBody(ctx) {
  ctx.beginPath();
  ctx.moveTo(-2.1, 0);
  ctx.bezierCurveTo(-2.1, -1.0, -1.0, -1.1, -0.2, -1.0);
  ctx.bezierCurveTo(0.8, -1.0, 1.4, -0.75, 1.9, -0.42);
  ctx.lineTo(2.7, -0.36);
  ctx.lineTo(2.7, 0.36);
  ctx.lineTo(1.9, 0.42);
  ctx.bezierCurveTo(1.4, 0.75, 0.8, 1.0, -0.2, 1.0);
  ctx.bezierCurveTo(-1.0, 1.1, -2.1, 1.0, -2.1, 0);
  ctx.closePath();
}

/** Its shadow while it flies, in the current colour */
export function drawDragonShadow(ctx, opts) {
  ctx.scale(SIZE, SIZE);
  traceTail(ctx, opts.time || 0);
  ctx.fill();
  traceBody(ctx);
  ctx.fill();
  for (const side of [-1, 1]) {
    traceWing(ctx, side, opts.wings || 0, flapOf(opts));
    ctx.fill();
  }
}

/** ctx is in metres, with the dragon at (0, 0) facing +x. jaw: how far its mouth is open; wings: 0 folded, 1 spread */
export function drawDragon(ctx, opts) {
  const { time = 0, speed = 0, wings = 0, z = 0, jaw = 0, empty = false, passenger = false, shirt = '#f28c28', helmet = GOLD } = opts;
  ctx.scale(SIZE, SIZE);
  const walking = z > 0 || Math.abs(speed) < 0.3 ? 0 : 1;
  if (!(z > 0)) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0.4, 0.45, 3.2, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.14;
  // Legs: the ones across from each other move together. In the air they trail behind
  for (const [u, side, turn] of [[1.1, -1, 0], [1.1, 1, 1], [-1.2, -1, 1], [-1.2, 1, 0]]) {
    const step = walking * Math.sin(time * 7 + turn * Math.PI) * 0.45;
    const foot = z > 0 ? u - 0.7 : u + 0.3 + step;
    const out = side * (z > 0 ? 0.95 : 1.35);
    ctx.lineWidth = 0.75;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(u, side * 0.7);
    ctx.lineTo(foot, out);
    ctx.stroke();
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = DARK;
    ctx.stroke();
    ctx.fillStyle = '#fff3cf';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.06;
    for (const v of [-0.2, 0, 0.2]) { // claws
      ctx.beginPath();
      ctx.moveTo(foot + 0.2, out + v - 0.09);
      ctx.lineTo(foot + 0.55, out + v);
      ctx.lineTo(foot + 0.2, out + v + 0.09);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  // Tail with an arrow at the end
  ctx.lineWidth = 0.14;
  const tail = traceTail(ctx, time, empty);
  ctx.fillStyle = RED;
  ctx.fill();
  ctx.stroke();
  const [tu, tv] = tail(10);
  ctx.beginPath();
  const [bu, bv] = tail(9);
  const way = Math.atan2(tv - bv, tu - bu);
  for (const [u, v] of [[0.85, 0], [-0.1, -0.5], [0.05, 0], [-0.1, 0.5]]) {
    ctx.lineTo(tu + Math.cos(way) * u - Math.sin(way) * v, tv + Math.sin(way) * u + Math.cos(way) * v);
  }
  ctx.closePath();
  ctx.fillStyle = SKIN;
  ctx.fill();
  ctx.stroke();
  const drawWing = (side) => {
    const { elbow, ends } = traceWing(ctx, side, wings, flapOf(opts));
    ctx.fillStyle = SKIN;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.14;
    ctx.stroke();
    ctx.strokeStyle = DARK;
    ctx.lineWidth = 0.13;
    ctx.beginPath();
    for (const [u, v] of ends.slice(0, 2)) {
      ctx.moveTo(...elbow);
      ctx.lineTo(u, v);
    }
    ctx.stroke();
    ctx.strokeStyle = INK;
  };
  // Body and neck; folded wings lie on top of it, spread ones grow from under it
  if (wings > 0.5) for (const side of [-1, 1]) drawWing(side);
  traceBody(ctx);
  ctx.fillStyle = RED;
  ctx.fill();
  ctx.lineWidth = 0.15;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,15,10,0.5)';
  ctx.lineWidth = 0.08;
  for (const u of [-1.5, -1.1, -0.7, 1.35, 1.7]) {
    for (const v of u > 0 ? [-0.22, 0.22] : [-0.6, -0.3, 0.3, 0.6]) {
      ctx.beginPath();
      ctx.arc(u, v, 0.15, Math.PI / 2, -Math.PI / 2);
      ctx.stroke();
    }
  }
  if (wings <= 0.5) for (const side of [-1, 1]) drawWing(side);
  // Spikes from its neck to its tail, with room for who rides it
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.06;
  for (const [u, v, size] of [...[2.1, 1.65, -0.9, -1.3, -1.7].map((k) => [k, 0, 1]), ...[1.3, 2.6, 3.9, 5.2].map((i) => [...tail(i), 1 - i * 0.07])]) {
    ctx.beginPath();
    ctx.moveTo(u - 0.24 * size, v);
    ctx.lineTo(u + 0.2 * size, v - 0.17 * size);
    ctx.lineTo(u + 0.2 * size, v + 0.17 * size);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  drawHead(ctx, jaw, time, empty);
  if (!empty) {
    // You, on its shoulders, holding on to the reins
    ctx.strokeStyle = '#5a3520';
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(0.8, side * 0.28);
      ctx.lineTo(2.6, side * 0.4);
    }
    ctx.stroke();
    drawHelmet(ctx, 0.45, 0, shirt, helmet);
    if (passenger) drawHelmet(ctx, -0.4, 0, '#e85aa0', '#ffffff');
  }
}

function drawHead(ctx, jaw, time, asleep) {
  ctx.save();
  ctx.translate(2.6, 0);
  const wide = 1 + jaw * 0.25;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.12;
  if (jaw > 0.05) {
    // The mouth open: lower jaw, tongue and teeth stick out in front
    ctx.beginPath();
    ctx.ellipse(0.95, 0, 0.55 + jaw * 0.35, 0.5 * wide, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#7a1020';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff7b8a';
    ctx.beginPath();
    ctx.ellipse(1.15, 0, 0.32 + jaw * 0.2, 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (const v of [-0.33, -0.13, 0.13, 0.33]) {
      ctx.beginPath();
      ctx.moveTo(0.95, v - 0.09);
      ctx.lineTo(1.25, v);
      ctx.lineTo(0.95, v + 0.09);
      ctx.fill();
    }
  }
  const nose = 1.3 - jaw * 0.35;
  for (const side of [-1, 1]) { // horns, pointing back
    ctx.beginPath();
    ctx.moveTo(0.2, side * 0.3);
    ctx.quadraticCurveTo(-0.3, side * 0.95, -0.95, side * 0.85);
    ctx.quadraticCurveTo(-0.45, side * 0.55, -0.15, side * 0.2);
    ctx.closePath();
    ctx.fillStyle = '#fff3cf';
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-0.25, -0.4);
  ctx.quadraticCurveTo(0.2, -0.75 * wide, 0.6, -0.5 * wide);
  ctx.quadraticCurveTo(nose, -0.5 * wide, nose, 0);
  ctx.quadraticCurveTo(nose, 0.5 * wide, 0.6, 0.5 * wide);
  ctx.quadraticCurveTo(0.2, 0.75 * wide, -0.25, 0.4);
  ctx.closePath();
  ctx.fillStyle = RED;
  ctx.fill();
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(0.36, side * 0.38, 0.2, 0.17, 0, 0, Math.PI * 2);
    ctx.fillStyle = asleep ? DARK : '#fff27a';
    ctx.fill();
    ctx.lineWidth = 0.06;
    ctx.stroke();
    ctx.fillStyle = INK;
    if (!asleep) ctx.fillRect(0.28, side * 0.38 - 0.035, 0.24, 0.07); // eyes of a cat
    ctx.beginPath();
    ctx.arc(nose - 0.2, side * 0.17, 0.06, 0, Math.PI * 2);
    ctx.fill();
    // A little smoke from its nose
    const k = (time * 0.6 + (side > 0 ? 0.5 : 0)) % 1;
    ctx.beginPath();
    ctx.arc(nose + 0.1 + k * 0.7, side * (0.2 + k * 0.25), 0.07 + k * 0.17, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(120,115,120,${0.45 * (1 - k)})`;
    ctx.fill();
  }
  ctx.restore();
}
