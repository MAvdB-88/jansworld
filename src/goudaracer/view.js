/**
 * How the map is turned on screen. Normally north is up; in "turning" mode the map turns with the bike or
 * car, so the way you are going is up. The choice is kept in localStorage.
 *
 * The map does not copy every steering movement, because that makes you dizzy. Small movements (changing lanes,
 * swerving) only turn the vehicle on screen. The map starts turning when you really take a corner, or when you
 * keep going in a new direction for a moment, and it speeds up and slows down gently.
 */

import { wrapAngle } from './vehicle.js';

const KEY = 'goudaracer.rotateView';
const AHEAD = 0.18; // in turning mode the player sits this part of the screen height below the centre

const deg = (d) => (d * Math.PI) / 180;
const CORNER = deg(30); // further off than this is a corner: the map turns along
const STEADY_OFF = deg(9); // further off than this for a while: the map straightens up
const STEADY_TIME = 0.8; // seconds going the same way that count as "for a while"
const STEADY_WOBBLE = deg(6); // steering less than this still counts as going the same way
const ARRIVED = deg(2); // the map is straight again
const REVERSE_CORNER = deg(100); // backing up (a three-point turn) leaves the map alone up to here
const SMOOTH_TIME = 0.55; // seconds the map lags behind in a long bend
const MAX_RATE = deg(90); // per second
const DOWN = deg(100); // further off than this the vehicle drives down the screen: the map may turn faster

export class ViewRotation {
  constructor() {
    this.enabled = localStorage.getItem(KEY) === '1';
    this.angle = 0; // screen rotation in radians: screen = rotate(world - camera, angle)
    this.rate = 0; // how fast the map is turning now (rad/s)
    this.turning = false; // is the map on its way to a new direction?
    this.course = 0; // the direction the player has been going in ...
    this.steady = 0; // ... for this many seconds
  }

  toggle() {
    this.enabled = !this.enabled;
    this.turning = true; // straighten up right away
    localStorage.setItem(KEY, this.enabled ? '1' : '0');
    return this.enabled;
  }

  wanted(player) {
    return this.enabled ? wrapAngle(-player.angle - Math.PI / 2) : 0;
  }

  /** Jump straight to the wanted angle, e.g. at the start of a ride */
  snap(player) {
    this.angle = this.wanted(player);
    this.rate = 0;
    this.turning = false;
    this.course = player.angle;
    this.steady = 0;
  }

  update(dt, player) {
    // On foot you turn all the time: a turning map stays as it is until you ride on
    if (player.onFoot && this.enabled) return;
    if (Math.abs(wrapAngle(player.angle - this.course)) > STEADY_WOBBLE) {
      this.course = player.angle;
      this.steady = 0;
    } else {
      this.steady += dt;
    }

    const diff = wrapAngle(this.wanted(player) - this.angle);
    const off = Math.abs(diff);
    if (!this.enabled) {
      this.turning = true; // always back to north up
    } else if (this.turning) {
      this.turning = off > ARRIVED;
    } else if (player.speed < -0.3) {
      this.turning = off > REVERSE_CORNER;
    } else {
      this.turning = off > CORNER || (off > STEADY_OFF && this.steady > STEADY_TIME);
    }

    // A critically damped spring: starts and stops gently and never swings past. When the map is not turning
    // the goal is where it is now, so it comes to rest softly.
    const goal = this.turning ? diff : 0;
    const maxRate = MAX_RATE + Math.max(0, off - DOWN) * 2;
    const reach = maxRate * SMOOTH_TIME;
    const change = -Math.max(-reach, Math.min(reach, goal));
    const omega = 2 / SMOOTH_TIME;
    const x = omega * dt;
    const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const push = (this.rate + omega * change) * dt;
    this.rate = (this.rate - omega * push) * decay;
    this.angle = wrapAngle(this.angle - change + (change + push) * decay);
  }

  /**
   * Metres [x, y] to shift the camera towards the top of the screen, so you see more of the road in front of
   * you. Towards the top and not along the vehicle: otherwise the map still swings with every steering movement.
   */
  lookAhead(height, scale) {
    if (!this.enabled) return [0, 0];
    const d = (height * AHEAD) / scale;
    return [-Math.sin(this.angle) * d, -Math.cos(this.angle) * d];
  }

  /** Sets ctx to draw in world metres */
  apply(ctx, dpr, width, height, cam, scale) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(width / 2, height / 2);
    ctx.rotate(this.angle);
    ctx.scale(scale, scale);
    ctx.translate(-cam.x, -cam.y);
  }

  /** The world box that covers the whole (turned) screen */
  viewBox(width, height, cam, scale) {
    const c = Math.abs(Math.cos(this.angle));
    const s = Math.abs(Math.sin(this.angle));
    const ex = (c * width + s * height) / 2 / scale;
    const ey = (s * width + c * height) / 2 / scale;
    return { minX: cam.x - ex, maxX: cam.x + ex, minY: cam.y - ey, maxY: cam.y + ey };
  }

  /** World point to screen pixels */
  toScreen(x, y, width, height, cam, scale) {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const dx = (x - cam.x) * scale;
    const dy = (y - cam.y) * scale;
    return [width / 2 + dx * c - dy * s, height / 2 + dx * s + dy * c];
  }
}
