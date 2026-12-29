/**
 * The lasers of the transformer robot, and the trees that burn (the dragon sets them on fire too: dragon.js). Only
 * trees burn, nothing else: a tree burns for a while, stays
 * black, and then grows back. The trees themselves are part of the map pictures (render.js: treesNear), so a burning
 * one is drawn over them.
 */

import { TERRAIN } from './render.js';
import { ROOF } from './flight.js';
import { wrapAngle } from './vehicle.js';

const INK = '#2a2230';
const RANGE = 45; // metres
const AIM = 0.65; // radians to either side: the lasers find a tree there by themselves
const COOLDOWN = 0.3; // seconds between shots
const BEAM = 0.28; // seconds a beam is seen
const BURN = 8; // seconds of fire
const BLACK = 70; // seconds until it starts growing back
const GROW = 6;

export class Lasers {
  /** world: the MapRenderer */
  constructor(world) {
    this.world = world;
    this.beams = []; // { x0, y0, x1, y1, t }
    this.fires = new Map(); // tree id -> { tree, t }
    this.wait = 0;
  }

  /** Shoots; returns 'fire' when a tree caught fire, 'shot' when not, or null when it is too soon */
  shoot(robot) {
    if (this.wait > 0) return null;
    this.wait = COOLDOWN;
    const tree = this.findTree(robot);
    const angle = tree ? Math.atan2(tree.y - robot.y, tree.x - robot.x) : robot.angle;
    const far = tree ? Math.hypot(tree.x - robot.x, tree.y - robot.y) : this.free(robot, angle, RANGE);
    const c = Math.cos(robot.angle);
    const s = Math.sin(robot.angle);
    for (const side of [-2.1, 2.1]) {
      this.beams.push({
        x0: robot.x + c * 2.2 - s * side, y0: robot.y + s * 2.2 + c * side,
        x1: robot.x + Math.cos(angle) * far, y1: robot.y + Math.sin(angle) * far, t: 0, hit: !!tree
      });
    }
    if (!tree) return 'shot';
    this.burn(tree);
    return 'fire';
  }

  burn(tree) {
    this.fires.set(tree.id, { tree, t: 0 });
  }

  /** The tree that is closest to straight ahead and not burnt yet, within range metres and aim radians to either side */
  findTree(robot, range = RANGE, aim = AIM) {
    let best = null;
    let bestScore = Infinity;
    for (const tree of this.world.treesNear(robot.x, robot.y, range)) {
      if (this.fires.has(tree.id)) continue;
      const d = Math.hypot(tree.x - robot.x, tree.y - robot.y);
      const angle = Math.atan2(tree.y - robot.y, tree.x - robot.x);
      const off = Math.abs(wrapAngle(angle - robot.angle));
      if (d > range || (off > aim && d > 4)) continue;
      const score = d * (1 + off * 2);
      if (score >= bestScore || this.free(robot, angle, d) < d) continue;
      best = tree;
      bestScore = score;
    }
    return best;
  }

  /** How far a beam goes before a house stops it; from above the roofs nothing does */
  free(robot, angle, far) {
    if (robot.z > ROOF - 1) return far;
    for (let d = 2; d < far; d += 1.5) {
      if (this.world.terrainAt(robot.x + Math.cos(angle) * d, robot.y + Math.sin(angle) * d) === TERRAIN.BLOCKED) return d;
    }
    return far;
  }

  update(dt) {
    this.wait = Math.max(0, this.wait - dt);
    for (const b of this.beams) b.t += dt;
    if (this.beams.length) this.beams = this.beams.filter((b) => b.t < BEAM);
    for (const [id, fire] of this.fires) {
      fire.t += dt;
      if (fire.t > BURN + BLACK + GROW) this.fires.delete(id);
    }
  }

  /** The burning and burnt trees, under everything that moves; angle: how far the map is turned */
  drawTrees(ctx, view, time, angle) {
    for (const { tree, t } of this.fires.values()) {
      const { x, y, r } = tree;
      if (x < view.minX - 8 || x > view.maxX + 8 || y < view.minY - 8 || y > view.maxY + 8) continue;
      // Black, and green again little by little
      ctx.globalAlpha = Math.min(1, t / 4) * Math.min(1, Math.max(0, (BURN + BLACK + GROW - t) / GROW));
      ctx.beginPath();
      ctx.arc(x, y, r + 0.05, 0, Math.PI * 2);
      ctx.fillStyle = '#4b4038';
      ctx.fill();
      ctx.lineWidth = 0.3;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 0.28;
      ctx.strokeStyle = '#241d1a';
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = tree.spin + (i * Math.PI * 2) / 7;
        const far = r * (0.65 + (i % 3) * 0.13);
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (t > BURN + 6) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-angle);
      // Smoke, and flames that get smaller at the end
      for (let i = 0; i < 4; i++) {
        const k = (time * 0.45 + i / 4) % 1;
        ctx.beginPath();
        ctx.arc(Math.sin(i * 2.3 + time) * 0.7 + k * 1.5, -r * 0.4 - k * 6, 0.5 + k * 1.4, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(70,66,70,${0.4 * (1 - k)})`;
        ctx.fill();
      }
      const size = Math.min(1, t * 2, Math.max(0, (BURN - t) / 2)) * r;
      if (size > 0.05) {
        for (let i = 0; i < 6; i++) {
          const a = i * 2.4;
          const u = Math.cos(a) * r * 0.55;
          const v = Math.sin(a) * r * 0.5 + r * 0.3;
          const high = size * (1.1 + Math.sin(time * 13 + i * 1.9) * 0.3);
          for (const [k, fire] of [[1, '#ff5a1a'], [0.62, '#ffa726'], [0.32, '#fff176']]) {
            ctx.beginPath();
            ctx.moveTo(u - 0.42 * size * k, v);
            ctx.quadraticCurveTo(u - 0.4 * size * k, v - high * 0.5 * k, u + Math.sin(time * 9 + i) * 0.12, v - high * k);
            ctx.quadraticCurveTo(u + 0.4 * size * k, v - high * 0.5 * k, u + 0.42 * size * k, v);
            ctx.quadraticCurveTo(u, v + 0.3 * size * k, u - 0.42 * size * k, v);
            ctx.fillStyle = fire;
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }
  }

  drawBeams(ctx) {
    ctx.lineCap = 'round';
    for (const { x0, y0, x1, y1, t, hit } of this.beams) {
      const k = 1 - t / BEAM;
      for (const [w, color] of [[0.9, `rgba(255,40,60,${0.35 * k})`], [0.4, `rgba(255,60,80,${0.9 * k})`], [0.14, `rgba(255,255,255,${k})`]]) {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineWidth = w;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(x1, y1, (hit ? 1.6 : 0.7) * (1.3 - k * 0.5), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,200,90,${0.7 * k})`;
      ctx.fill();
    }
    ctx.lineCap = 'butt';
  }
}
