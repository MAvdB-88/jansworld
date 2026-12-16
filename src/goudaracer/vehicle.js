/**
 * Vehicles that drive freely (the player and the police): arcade physics with collisions against the
 * terrain (buildings, water and railway block you), plus the drawings of all vehicles.
 */

import { TERRAIN } from './render.js';

export const SPECS = {
  bike: { length: 1.8, width: 0.7, maxSpeed: 8.5, accel: 3.6, brake: 10, reverse: 1.3, turnRate: 3.4, offroad: 0.7, drag: 1.4, radius: 0.55 },
  car: { length: 4.3, width: 1.85, maxSpeed: 24, accel: 5.5, brake: 13, reverse: 5, turnRate: 2.4, offroad: 0.45, drag: 2.2, radius: 0.95 },
  'police-bike': { length: 1.9, width: 0.75, maxSpeed: 9.4, accel: 4.2, brake: 10, reverse: 1.5, turnRate: 3.6, offroad: 0.8, drag: 1.4, radius: 0.55 },
  'police-car': { length: 4.6, width: 1.9, maxSpeed: 25, accel: 6.5, brake: 13, reverse: 5, turnRate: 2.5, offroad: 0.5, drag: 2.2, radius: 0.95 }
};

export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Vehicle {
  constructor(type, x, y, angle) {
    this.type = type;
    this.spec = SPECS[type];
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.speed = 0;
    this.reversing = false;
    this.bumped = 0; // seconds since the last bump into something
  }

  get isBike() {
    return this.type.endsWith('bike');
  }

  /** Points around the outline, used for collision tests */
  outline(x, y, a) {
    const { length, width } = this.spec;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const pts = [];
    for (const [u, v] of [[0.5, 0], [0.5, 0.5], [0.5, -0.5], [-0.5, 0.5], [-0.5, -0.5], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
      const lu = u * length * 0.95;
      const lv = v * width * 0.9;
      pts.push(x + c * lu - s * lv, y + s * lu + c * lv);
    }
    return pts;
  }

  blocked(world, x, y, a) {
    const pts = this.outline(x, y, a);
    for (let i = 0; i < pts.length; i += 2) {
      const t = world.terrainAt(pts[i], pts[i + 1]);
      if (t === TERRAIN.BLOCKED || t === TERRAIN.WATER) return true;
    }
    return false;
  }

  /**
   * ctrl: { targetAngle (radians) and throttle 0..1 for touch steering, or steer -1..1, gas and back for
   * keys; brake: boolean }
   */
  update(dt, ctrl, world) {
    const spec = this.spec;
    this.bumped += dt;
    const onRoad = world.terrainAt(this.x, this.y) === TERRAIN.ROAD;
    const top = spec.maxSpeed * (onRoad ? 1 : spec.offroad) * (ctrl.speedFactor ?? 1);

    let steer = 0;
    let wantSpeed = 0;
    if (ctrl.targetAngle !== undefined && ctrl.throttle > 0.05) {
      const diff = wrapAngle(ctrl.targetAngle - this.angle);
      if (!this.isBike) {
        // Back up when the target is behind you and you are (nearly) standing still
        if (!this.reversing && Math.abs(diff) > 2.1 && this.speed < 1) this.reversing = true;
        if (this.reversing && Math.abs(diff) < 1.3) this.reversing = false;
      }
      if (this.reversing) {
        steer = -Math.sign(diff);
        wantSpeed = -spec.reverse * ctrl.throttle;
      } else {
        steer = Math.max(-1, Math.min(1, diff * 2.2));
        wantSpeed = top * ctrl.throttle * (Math.abs(diff) > 1.6 ? 0.45 : 1);
      }
    } else {
      this.reversing = false;
      steer = ctrl.steer || 0;
      if (ctrl.gas) wantSpeed = top;
      else if (ctrl.back) wantSpeed = this.speed > 0.5 ? 0 : -spec.reverse;
      else wantSpeed = null; // coast
    }

    // Speed
    if (ctrl.brake || (wantSpeed === 0 && ctrl.back)) {
      this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), spec.brake * dt);
    } else if (wantSpeed === null) {
      this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), spec.drag * dt);
    } else if (this.speed < wantSpeed) {
      this.speed = Math.min(wantSpeed, this.speed + (this.speed < 0 ? spec.brake : spec.accel) * dt);
    } else {
      this.speed = Math.max(wantSpeed, this.speed - (this.speed > 0 ? Math.max(spec.drag * 2, (this.speed - wantSpeed)) : spec.accel) * dt);
    }
    if (this.speed > top) this.speed = Math.max(top, this.speed - spec.brake * dt);

    // Turning: a car needs to roll to turn, a bike can turn almost on the spot
    const grip = this.isBike ? Math.max(0.55, Math.min(1, Math.abs(this.speed) / 3)) : Math.min(1, Math.abs(this.speed) / 4);
    const highSpeed = this.isBike ? 1 : 1 - 0.45 * Math.min(1, Math.max(0, (Math.abs(this.speed) - 10) / 14));
    const turn = steer * spec.turnRate * grip * highSpeed * dt * (this.speed < -0.05 ? -1 : 1);
    const stuck = this.blocked(world, this.x, this.y, this.angle);
    if (turn && (stuck || !this.blocked(world, this.x, this.y, this.angle + turn))) this.angle = wrapAngle(this.angle + turn);

    // Moving, sliding along walls when hitting something at an angle
    const dx = Math.cos(this.angle) * this.speed * dt;
    const dy = Math.sin(this.angle) * this.speed * dt;
    if (stuck || !this.blocked(world, this.x + dx, this.y + dy, this.angle)) {
      this.x += dx;
      this.y += dy;
    } else if (Math.abs(dx) > 1e-4 && !this.blocked(world, this.x + dx, this.y, this.angle)) {
      this.x += dx;
      this.speed *= 1 - 2.5 * dt;
    } else if (Math.abs(dy) > 1e-4 && !this.blocked(world, this.x, this.y + dy, this.angle)) {
      this.y += dy;
      this.speed *= 1 - 2.5 * dt;
    } else {
      if (Math.abs(this.speed) > 3) this.bumped = 0;
      this.speed = -this.speed * 0.25;
    }
  }

  draw(ctx, time) {
    drawVehicle(ctx, this.type, this.x, this.y, this.angle, { time, speed: this.speed, color: this.color, passenger: this.passenger });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draws a vehicle centred at (x, y) facing angle; ctx is in world metres */
export function drawVehicle(ctx, type, x, y, angle, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (type === 'bike' || type === 'police-bike') {
    ctx.scale(1.3, 1.3); // a little larger than life, so it is easy to spot
    drawBike(ctx, type === 'police-bike', opts);
  }
  else drawCar(ctx, type, opts);
  ctx.restore();
}

function drawBike(ctx, police, { time = 0, speed = 0 }) {
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0.15, 0.15, 1.0, 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (police) {
    // Police scooter: white with blue and orange stripes
    roundRect(ctx, -0.95, -0.36, 1.9, 0.72, 0.3);
    ctx.fillStyle = '#f4f6f8';
    ctx.fill();
    ctx.fillStyle = '#1f4fa8';
    ctx.fillRect(-0.6, -0.36, 0.25, 0.72);
    ctx.fillStyle = '#f08a24';
    ctx.fillRect(-0.3, -0.36, 0.12, 0.72);
  } else {
    // Wheels and frame
    ctx.fillStyle = '#222';
    ctx.fillRect(0.45, -0.06, 0.5, 0.12);
    ctx.fillRect(-0.95, -0.06, 0.5, 0.12);
    ctx.fillStyle = '#d23c2c';
    ctx.fillRect(-0.5, -0.05, 1.0, 0.1);
    ctx.fillStyle = '#333';
    ctx.fillRect(0.5, -0.32, 0.08, 0.64); // handlebar
  }
  // Rider: pedalling legs, body and helmet
  const pedal = Math.sin(time * Math.max(2, Math.abs(speed) * 2.2)) * 0.15;
  ctx.fillStyle = police ? '#1d2c4c' : '#2d5fa8';
  ctx.fillRect(0.05 + pedal, 0.12, 0.35, 0.1);
  ctx.fillRect(0.05 - pedal, -0.22, 0.35, 0.1);
  ctx.beginPath();
  ctx.ellipse(-0.05, 0, 0.28, 0.36, 0, 0, Math.PI * 2);
  ctx.fillStyle = police ? '#f2d43a' : '#f28c28';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0.1, 0, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = police ? '#ffffff' : '#ffd23f';
  ctx.fill();
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 0.04;
  ctx.stroke();
  if (police) {
    const on = Math.floor(time * 6) % 2 === 0;
    ctx.fillStyle = on ? '#2f7bff' : '#9cc2ff';
    ctx.beginPath();
    ctx.arc(-0.75, 0, 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCar(ctx, type, { time = 0, color = '#c33', speed = 0, passenger = false }) {
  const police = type === 'police-car';
  const player = type === 'car';
  const van = type === 'van';
  const bus = type === 'bus';
  const L = bus ? 11 : van ? 5.2 : police ? 4.6 : 4.3;
  const W = bus ? 2.5 : van ? 2.0 : 1.85;
  const body = player ? '#f7c948' : police ? '#f4f6f8' : color;

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, -L / 2 + 0.25, -W / 2 + 0.25, L, W, 0.5);
  ctx.fill();
  // Wheels
  ctx.fillStyle = '#1a1a1a';
  for (const u of [L * 0.3, -L * 0.3]) {
    ctx.fillRect(u - 0.35, -W / 2 - 0.08, 0.7, 0.2);
    ctx.fillRect(u - 0.35, W / 2 - 0.12, 0.7, 0.2);
  }
  roundRect(ctx, -L / 2, -W / 2, L, W, bus ? 0.4 : 0.55);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = '#2a2230'; // cartoon ink, like the map
  ctx.lineWidth = 0.16;
  ctx.stroke();

  if (player) {
    // Cheese holes on the Gouda car
    ctx.fillStyle = '#d9a62e';
    for (const [hx, hy, hr] of [[-1.3, -0.4, 0.22], [-0.6, 0.45, 0.16], [1.3, 0.35, 0.15], [-1.7, 0.4, 0.12]]) {
      ctx.beginPath();
      ctx.arc(hx, hy, hr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (police) {
    // Dutch police livery: blue and orange bands
    ctx.fillStyle = '#1f4fa8';
    ctx.fillRect(-0.6, -W / 2, 0.55, W);
    ctx.fillStyle = '#f08a24';
    ctx.fillRect(-0.05, -W / 2, 0.22, W);
  }
  if (bus) {
    ctx.fillStyle = 'rgba(25,40,60,0.75)';
    ctx.fillRect(L / 2 - 1.0, -W / 2 + 0.2, 0.7, W - 0.4);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-L / 2 + 0.6, -0.5, L - 2, 1);
  } else {
    // Windscreen and rear window
    ctx.fillStyle = 'rgba(25,40,60,0.8)';
    roundRect(ctx, L * 0.12, -W / 2 + 0.18, L * 0.18, W - 0.36, 0.15);
    ctx.fill();
    roundRect(ctx, -L * 0.36, -W / 2 + 0.22, L * 0.12, W - 0.44, 0.12);
    ctx.fill();
    if (van) {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(-L / 2 + 0.2, -W / 2 + 0.2, L * 0.5, W - 0.4);
    }
  }
  if (player && passenger) {
    // Open sunroof: you on the left, your sister (with pigtails) on the right
    ctx.fillStyle = 'rgba(25,40,60,0.85)';
    roundRect(ctx, -0.75, -0.72, 1.3, 1.44, 0.2);
    ctx.fill();
    const head = (v, hair, skin) => {
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.arc(-0.1, v, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(0.02, v, 0.2, 0, Math.PI * 2);
      ctx.fill();
    };
    head(-0.36, '#6b4226', '#f2c79b');
    ctx.fillStyle = '#e8b04a';
    for (const dv of [-0.3, 0.3]) {
      ctx.beginPath();
      ctx.arc(-0.2, 0.36 + dv, 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
    head(0.36, '#e8b04a', '#f6d2ad');
  }
  // Headlights and brake lights
  ctx.fillStyle = '#fff6c0';
  ctx.fillRect(L / 2 - 0.15, -W / 2 + 0.2, 0.15, 0.35);
  ctx.fillRect(L / 2 - 0.15, W / 2 - 0.55, 0.15, 0.35);
  ctx.fillStyle = speed < 0.3 ? '#ff3020' : '#8a1a14';
  ctx.fillRect(-L / 2, -W / 2 + 0.2, 0.12, 0.35);
  ctx.fillRect(-L / 2, W / 2 - 0.55, 0.12, 0.35);
  if (police) {
    const on = Math.floor(time * 6) % 2 === 0;
    ctx.fillStyle = on ? '#2f7bff' : '#123a8a';
    ctx.fillRect(-0.3, -0.75, 0.45, 0.6);
    ctx.fillStyle = on ? '#123a8a' : '#2f7bff';
    ctx.fillRect(-0.3, 0.15, 0.45, 0.6);
    if (on) {
      ctx.fillStyle = 'rgba(80,140,255,0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
