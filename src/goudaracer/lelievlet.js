/**
 * Sailing at the scouting. You cannot go inside there, but at the jetty across the road lies a lelievlet, the
 * sailing boat of the sea scouts. You sail where you push, faster or slower depending on the wind (wind.js):
 * straight into it the sails do not work and the scouts row. What the boat looks like is in lelievletLook.js.
 */

import { Vehicle, drawVehicle, wrapAngle } from './vehicle.js';
import { TERRAIN } from './render.js';
import { windAngle, offWind } from './wind.js';
import { boomFor } from './lelievletLook.js';

/** On the bank of the canal, across the road from the building; angle is the way out over the water */
export const JETTY = { lat: 52.02094, lon: 4.7459, angle: Math.atan2(-0.6585, 0.7526) };

const REACH = 8; // metres from the jetty to get in
const MOOR = 9; // or for the boat to moor
const TURN_RATE = 1.7;
const ROW = 0.4; // rowing, as a share of the top speed
const NO_GO = 0.6; // radians from straight into the wind where the sails do not work
const EDGE = 12; // metres to stay away from the edge of the map

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** The share of the top speed the sails give at this many radians from straight into the wind */
function sailPower(off) {
  if (off < NO_GO) return 0;
  if (off < 1.2) return 0.6 + (0.4 * (off - NO_GO)) / (1.2 - NO_GO); // fastest with the wind from the side
  return off < 2.1 ? 1 : 1 - (0.2 * (off - 2.1)) / (Math.PI - 2.1);
}

export class Lelievlet extends Vehicle {
  constructor(x, y, angle) {
    super('lelievlet', x, y, angle);
    this.afloat = true;
    this.rowing = false; // into the wind
    this.boom = boomFor(angle, windAngle());
    this.wedged = 0; // seconds wanting to turn round without room for it
    this.along = 0; // seconds left of following the bank instead of steering into it ...
    this.course = 0; // ... in this direction
    this.aground = 0; // seconds with the bow against the bank
    this.pushOff = 0; // seconds left of rowing back from it
  }

  /** The other way round from a car: only water is free, and what is under a bridge */
  blocked(world, x, y, a) {
    const pts = this.outline(x, y, a);
    for (let i = 0; i < pts.length; i += 2) {
      if (!world.map.inBounds(pts[i], pts[i + 1], EDGE)) return true;
      if (world.terrainAt(pts[i], pts[i + 1]) !== TERRAIN.WATER && !world.bridgeAt(pts[i], pts[i + 1])) return true;
    }
    return false;
  }

  update(dt, ctrl, world) {
    const { spec } = this;
    this.bumped += dt;
    if (this.slideX || this.slideY || this.spin) this.settleKnock(dt, world);
    this.under = world.terrainAt(this.x, this.y) !== TERRAIN.WATER;

    const wind = windAngle();
    const power = sailPower(offWind(this.angle, wind));
    this.rowing = power === 0 || this.under;
    const top = spec.maxSpeed * Math.max(ROW, this.under ? 0.5 : power);
    const swing = boomFor(this.angle, wind);
    this.boom += (swing - this.boom) * Math.min(1, dt * 5); // it swings over when you turn through the wind

    const touch = ctrl.targetAngle !== undefined && ctrl.throttle > 0.05;
    const diff = touch ? wrapAngle(ctrl.targetAngle - this.angle) : 0;
    // No room to turn round in a narrow ditch: row backwards until there is
    if (!touch || Math.abs(diff) < 1.2) this.wedged = 0;
    this.along = Math.max(0, this.along - dt);
    this.pushOff = Math.max(0, this.pushOff - dt);
    const back = ctrl.reverse || ctrl.back || this.wedged > 0.6 || this.pushOff > 0;
    let want = null; // drifting
    if (back) want = -spec.reverse;
    else if (touch) want = top * ctrl.throttle * (Math.abs(diff) > 1.6 ? 0.5 : 1);
    else if (ctrl.gas) want = top;
    if (ctrl.brake) want = 0;
    const rate = ctrl.brake ? spec.brake : want === null || Math.abs(want) < Math.abs(this.speed) ? spec.drag : spec.accel;
    this.speed += clamp((want ?? 0) - this.speed, -rate * dt, rate * dt);

    if (this.blocked(world, this.x, this.y, this.angle)) {
      // Pushed against the bank: out the shortest way
      const out = this.findFree(world, this.x, this.y, this.angle, 4);
      if (out) {
        this.x += out.x;
        this.y += out.y;
      }
    }
    const follow = this.along > 0 && Math.abs(diff) < 1.6;
    const steer = touch ? clamp((follow ? wrapAngle(this.course - this.angle) : diff) * 2, -1, 1) : ctrl.steer || 0;
    // The oars help to turn a boat that lies still
    const turn = steer * TURN_RATE * clamp(Math.abs(this.speed) / 4, touch || ctrl.gas || back ? 0.45 : 0, 1) * dt;
    this.lastTurn = turn;
    if (turn) {
      const before = this.angle;
      this.tryTurn(world, turn);
      if (touch && Math.abs(diff) >= 1.2 && this.wedged <= 0.6) this.wedged = this.angle === before ? this.wedged + dt : 0;
    }
    if (!this.speed) return;
    const moved = this.tryMove(world, Math.cos(this.angle) * this.speed * dt, Math.sin(this.angle) * this.speed * dt, dt);
    if (moved !== 'free' && touch && want > 0) this.followBank(world);
    if (!moved) {
      if (Math.abs(this.speed) > 3) this.bumped = 0;
      this.speed *= -0.2;
    }
    const pushing = want > 0 && (!moved || (moved === 'slid' && this.speed < 1));
    this.aground = pushing ? this.aground + dt : Math.max(0, this.aground - dt);
    if (this.aground > 0.5) {
      this.aground = 0;
      this.pushOff = 0.8;
    }
  }

  /** Against the bank: steer along it for a moment, the way that is closest to where the bow points now */
  followBank(world) {
    for (let d = 0.15; d < 1.7; d += 0.15) {
      for (const side of this.lastTurn < 0 ? [1, -1] : [-1, 1]) {
        const a = this.angle + side * d;
        if (this.blocked(world, this.x + Math.cos(a) * 2, this.y + Math.sin(a) * 2, a)) continue;
        this.course = a;
        this.along = 0.8;
        return;
      }
    }
  }

  draw(ctx, time) {
    const { x, y, angle, speed, boom, rowing, under } = this;
    drawVehicle(ctx, this.type, x, y, angle, { time, speed, angle, boom, rowing, under });
  }
}

/** The jetty with the boat, on the map */
export class Jetty {
  constructor(map) {
    const { x, y } = map.project(JETTY.lat, JETTY.lon);
    this.x = x;
    this.y = y;
    const c = Math.cos(JETTY.angle);
    const s = Math.sin(JETTY.angle);
    this.berth = { x: x + c * 3.5, y: y + s * 3.5, angle: JETTY.angle - Math.PI / 2 }; // bow towards the lake
  }

  /** Close enough to get into the boat? */
  near(player, reach = REACH) {
    return Math.hypot(player.x - this.x, player.y - this.y) < reach;
  }

  canMoor(boat) {
    return Math.hypot(boat.x - this.berth.x, boat.y - this.berth.y) < MOOR;
  }

  launch() {
    const { x, y, angle } = this.berth;
    return new Lelievlet(x, y, angle);
  }

  /** boatHere: is the boat at the jetty; inviting: can you go sailing now? viewAngle keeps the emoji upright */
  draw(ctx, view, time, viewAngle, boatHere, inviting) {
    const { x, y, berth } = this;
    if (x < view.minX - 12 || x > view.maxX + 12 || y < view.minY - 12 || y > view.maxY + 12) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(JETTY.angle);
    // Planks along the bank, on posts
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, -4.2, 2.4, 9);
    ctx.lineWidth = 0.14;
    ctx.strokeStyle = '#2a2230';
    for (let v = -4.5; v < 4.4; v += 0.9) {
      ctx.fillStyle = Math.round(v / 0.9) % 2 ? '#c08a52' : '#b17b45';
      ctx.fillRect(-0.7, v, 2.7, 0.9);
      ctx.strokeRect(-0.7, v, 2.7, 0.9);
    }
    ctx.fillStyle = '#6d4526';
    for (const v of [-4.3, 0, 4.3]) {
      ctx.beginPath();
      ctx.arc(1.9, v, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    if (boatHere) drawVehicle(ctx, 'lelievlet', berth.x, berth.y, berth.angle, { time, angle: berth.angle, moored: true });
    if (!inviting) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-viewAngle);
    ctx.font = '3.4px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⛵', 0, -4 - Math.abs(Math.sin(time * 3)) * 0.9);
    ctx.restore();
  }

  /** A little boat when the jetty is in range; at the edge while you sail, to find the way back */
  drawOnMinimap(ctx, toMini, cx, cy, radius, sailing) {
    let [x, y] = toMini(this.x, this.y);
    const edge = radius - 11;
    const d = Math.hypot(x - cx, y - cy);
    if (d > edge) {
      if (!sailing) return;
      x = cx + ((x - cx) * edge) / d;
      y = cy + ((y - cy) * edge) / d;
    }
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#bfe3ff';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000';
    ctx.fillText(sailing ? '⛺' : '⛵', x, y + 0.5);
  }
}
