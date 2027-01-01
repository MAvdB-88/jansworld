/**
 * The Lamborghini is stolen whenever you leave it alone: when you get out and go into a building, or walk far away.
 * (Drive it into a garage and it is safe.) From then on the thief drives it around among the traffic, never far from
 * you, and it is on the minimap. The thief stops for whatever stands in the road, so: block it, get out and take it
 * back; or buy a new one in a garage (buyStolenAgain in garage.js). progress.stolen keeps it stolen on this device, also after a reload.
 */

import { drawWalker } from './figures.js';
import { LAMBORGHINI, isStolen } from './garage.js';

const TYPE = LAMBORGHINI.type;
const FAR = 50; // metres: further from it than this is too far
const REACH = 9; // metres from the middle of the car to take it back: also with your own car in between
const SEEN = 45; // metres at which you notice the thief
const RUNNING = 4.5; // seconds the thief runs away
const LOOK = { shirt: '#26262b', hair: '#111114', bag: '#c9b27a' };

export class Theft {
  constructor(progress, traffic) {
    this.progress = progress;
    this.traffic = traffic;
    this.car = null; // among the traffic, with the thief in it
    this.from = null; // where it was stolen: the thief drives off from there
    this.news = false; // stolen, but you do not know yet
    this.runner = null; // the thief on foot, after you took it back
    this.wait = 0;
    this.told = new Set();
  }

  /** A new ride: other traffic, and the thief somewhere else */
  reset() {
    this.car = null;
    this.from = null;
    this.news = false;
    this.runner = null;
    this.wait = 0;
    this.told.clear();
  }

  /** Is the parked vehicle one to steal? With your sister in it, nobody dares */
  wants(parked) {
    return parked?.type === TYPE && !parked.passenger;
  }

  /** Are you too far away from your parked vehicle? */
  tooFar(player, parked) {
    return this.wants(parked) && Math.hypot(parked.x - player.x, parked.y - player.y) > FAR;
  }

  steal({ x, y, level, angle }) {
    this.reset();
    this.progress.stolen = true;
    this.news = true;
    this.from = { x, y, level, angle };
  }

  /** Keeps the thief driving around near you; abroad: whether the thief shows up at all on this ride */
  update(dt, player, abroad) {
    if (this.runner) {
      const r = this.runner;
      r.t += dt;
      r.x += Math.cos(r.angle) * 5.5 * dt;
      r.y += Math.sin(r.angle) * 5.5 * dt;
      if (r.t > RUNNING) this.runner = null;
    }
    const { cars } = this.traffic;
    if (!abroad || !isStolen(this.progress)) {
      if (this.car) this.traffic.cars = cars.filter((c) => c !== this.car);
      this.car = null;
      return;
    }
    if (cars.includes(this.car)) return;
    this.car = null; // too far behind you, or new traffic: it turns up nearby
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.3;
    const { from } = this;
    this.from = null;
    this.car = (from && this.traffic.driveOff(TYPE, from.x, from.y, from.angle, from.level)) || this.traffic.trySpawn(player.x, player.y, 110, 220, TYPE) || null;
  }

  distance(player) {
    return this.car ? Math.hypot(this.car.x - player.x, this.car.y - player.y) : Infinity;
  }

  get standsStill() {
    return !!this.car && this.car.speed < 0.6;
  }

  /** Can you take it back now? On foot, next to it, when it stands still */
  canTakeBack(player) {
    return player.onFoot && this.standsStill && this.distance(player) < REACH;
  }

  /** What to say now you come across the thief: 'seen' or 'blocked', each once, or null */
  tip(player) {
    const d = this.distance(player);
    const tip = d < 11 && this.standsStill && !player.onFoot ? 'blocked' : d < SEEN ? 'seen' : null;
    if (!tip || this.told.has(tip)) return null;
    this.told.add(tip);
    return tip;
  }

  /** You take it back; returns where it stands. The thief runs for it, away from you */
  takeBack(player) {
    const { x, y, level, angle } = this.car;
    const away = Math.atan2(y - player.y, x - player.x);
    this.traffic.cars = this.traffic.cars.filter((c) => c !== this.car);
    this.reset();
    this.progress.stolen = false;
    this.runner = { x: x + Math.cos(away) * 1.6, y: y + Math.sin(away) * 1.6, level, angle: away, t: 0 };
    return { x, y, level, angle };
  }

  /** The thief's face over the car, and the thief on foot. angle: how far the map is turned; shown: as in traffic.js */
  draw(ctx, time, angle, shown = () => true) {
    if (this.car && shown(this.car)) {
      ctx.save();
      ctx.translate(this.car.x, this.car.y);
      ctx.rotate(-angle);
      ctx.font = '3px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🕵️', 0, -3.4 - Math.abs(Math.sin(time * 4)) * 0.5);
      ctx.restore();
    }
    if (this.runner && shown(this.runner)) {
      const { x, y, angle: way, t } = this.runner;
      ctx.save();
      ctx.globalAlpha = Math.min(1, RUNNING - t);
      ctx.translate(x, y);
      ctx.rotate(way);
      ctx.scale(2.1, 2.1);
      drawWalker(ctx, LOOK, time * 16);
      ctx.restore();
    }
  }

  /** Where the thief is, at the edge when out of range */
  drawOnMinimap(ctx, toMini, cx, cy, radius, time) {
    if (!this.car) return;
    const [x, y] = toMini(this.car.x, this.car.y);
    const edge = radius - 12;
    const d = Math.hypot(x - cx, y - cy);
    const k = d > edge ? edge / d : 1;
    const px = cx + (x - cx) * k;
    const py = cy + (y - cy) * k;
    ctx.beginPath();
    ctx.arc(px, py, 11 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,122,0,0.85)';
    ctx.fill();
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🕵️', px, py);
  }
}
