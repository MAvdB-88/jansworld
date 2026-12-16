/**
 * How the map is turned on screen. Normally north is up; in "turning" mode the map turns with the bike or
 * car, so the way you are going is always up. The choice is kept in localStorage.
 */

import { wrapAngle } from './vehicle.js';

const KEY = 'goudaracer.rotateView';
const AHEAD = 0.18; // in turning mode the player sits this part of the screen height below the centre

export class ViewRotation {
  constructor() {
    this.enabled = localStorage.getItem(KEY) === '1';
    this.angle = 0; // screen rotation in radians: screen = rotate(world - camera, angle)
  }

  toggle() {
    this.enabled = !this.enabled;
    localStorage.setItem(KEY, this.enabled ? '1' : '0');
    return this.enabled;
  }

  wanted(player) {
    return this.enabled ? wrapAngle(-player.angle - Math.PI / 2) : 0;
  }

  /** Jump straight to the wanted angle, e.g. at the start of a ride */
  snap(player) {
    this.angle = this.wanted(player);
  }

  update(dt, player) {
    const diff = wrapAngle(this.wanted(player) - this.angle);
    this.angle = wrapAngle(this.angle + diff * Math.min(1, dt * 3.5));
  }

  /** Metres to shift the camera ahead of the player, so you see more of the road in front of you */
  lookAhead(height, scale) {
    return this.enabled ? (height * AHEAD) / scale : 0;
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
