/**
 * The shark snapper ("haaiensnaaier") from the garage: a big truck with the head of a shark. It opens its mouth for the
 * cars in front of it and swallows them whole. Whoever was driving jumps out in time and runs off. How it drives is in
 * vehicle.js (SPECS.sharktruck).
 */

import { drawVehicle, roundRect } from './vehicle.js';
import { drawWalker } from './figures.js';

const INK = '#2a2230';
const SKIN = '#5f7f9c';
const DARK = '#456078';
const SEES = 10; // metres in front of its nose at which it opens its mouth
const BITE = 2.4; // metres from the middle of its mouth
const GULP = 0.45; // seconds for a car to go in
const DOWN = 1.3; // seconds for it to slide to the back
const RUNNING = 3.5; // seconds the driver runs away
const FULL = 5; // cars before it has to burp
const SHIRTS = ['#e8443a', '#3586e8', '#46b84f', '#f5c22e', '#b05ce8', '#ff8a3d'];
const HAIR = ['#3b2414', '#6b4226', '#e8b04a', '#1d1d1d'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export class SharkBites {
  /** events: eaten(number of cars so far), burp(number of cars so far) */
  constructor(traffic, events) {
    this.traffic = traffic;
    this.events = events;
    this.reset();
  }

  reset() {
    this.meals = []; // cars on their way in: { car, x, y, angle, t }
    this.drivers = []; // { x, y, angle, t, look, word }
    this.count = 0;
  }

  /** on: is the player driving the truck down on the street? */
  update(dt, truck, on) {
    for (const d of this.drivers) {
      d.t += dt;
      d.x += Math.cos(d.angle) * 4.5 * dt;
      d.y += Math.sin(d.angle) * 4.5 * dt;
    }
    this.drivers = this.drivers.filter((d) => d.t < RUNNING);
    for (const m of this.meals) m.t += dt;
    this.meals = this.meals.filter((m) => m.t < GULP);
    if (!on) return;
    if (truck.gulp) truck.gulp = truck.gulp + dt / DOWN < 1 ? truck.gulp + dt / DOWN : 0;
    const c = Math.cos(truck.angle);
    const s = Math.sin(truck.angle);
    const nose = truck.spec.length / 2;
    let hungry = this.meals.length > 0;
    for (const car of [...this.traffic.cars]) {
      if (car.type === 'lamborghini') continue; // that one is yours
      const rx = car.x - truck.x;
      const ry = car.y - truck.y;
      const ahead = rx * c + ry * s;
      if (ahead < 0 || ahead > nose + SEES + car.length || Math.abs(-rx * s + ry * c) > 6 || !this.traffic.world.meets(truck, car)) continue;
      // The part of the car that is closest to its mouth
      const mx = truck.x + c * (nose + 0.7);
      const my = truck.y + s * (nose + 0.7);
      const cc = Math.cos(car.angle);
      const cs = Math.sin(car.angle);
      const half = car.length / 2 - 0.4;
      const along = Math.max(-half, Math.min(half, (mx - car.x) * cc + (my - car.y) * cs));
      const d = Math.hypot(car.x + cc * along - mx, car.y + cs * along - my);
      if (d < SEES) hungry = true;
      if (d < BITE && truck.speed > 0.3) this.eat(car, truck);
    }
    truck.jaw += Math.max(-dt * 3, Math.min(dt * 5, (hungry ? 1 : 0) - truck.jaw));
  }

  eat(car, truck) {
    this.traffic.cars = this.traffic.cars.filter((other) => other !== car);
    this.meals.push({ car, x: car.x, y: car.y, angle: car.angle, t: 0, truck });
    truck.gulp = 0.001;
    // The driver jumps out to the side it is on already
    const side = -(car.x - truck.x) * Math.sin(truck.angle) + (car.y - truck.y) * Math.cos(truck.angle) < 0 ? -1 : 1;
    const angle = truck.angle + side * (1.2 + Math.random() * 0.5);
    this.drivers.push({
      x: car.x + Math.cos(angle) * 2, y: car.y + Math.sin(angle) * 2, angle, t: 0,
      look: { shirt: pick(SHIRTS), hair: pick(HAIR), longHair: Math.random() < 0.5 }, word: pick(['Mijn auto!', 'Hé!', 'Help, een haai!', 'Oeps!'])
    });
    this.count++;
    this.events.eaten(this.count);
    if (this.count % FULL === 0) this.events.burp(this.count);
  }

  /** The cars that are going in; under the truck */
  draw(ctx, time) {
    for (const { car, x, y, angle, t, truck } of this.meals) {
      const k = Math.min(1, t / GULP);
      const reach = truck.spec.length / 2 - 0.4;
      const to = [truck.x + Math.cos(truck.angle) * reach, truck.y + Math.sin(truck.angle) * reach];
      ctx.save();
      ctx.translate(x + (to[0] - x) * k, y + (to[1] - y) * k);
      ctx.scale(1 - k * 0.75, 1 - k * 0.75);
      drawVehicle(ctx, car.type, 0, 0, angle + k * 1.5, { time, color: car.color, speed: 0 });
      ctx.restore();
    }
  }

  /** The drivers who run off; viewAngle keeps their words upright */
  drawDrivers(ctx, time, viewAngle) {
    for (const { x, y, angle, t, look, word } of this.drivers) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, RUNNING - t);
      ctx.translate(x, y);
      ctx.save();
      ctx.rotate(angle);
      ctx.scale(2.1, 2.1);
      drawWalker(ctx, look, time * 15);
      ctx.restore();
      if (t < 1.8) {
        ctx.rotate(-viewAngle);
        ctx.font = '900 1.3px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 0.35;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = INK;
        ctx.strokeText(word, 0, -1.6);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(word, 0, -1.6);
      }
      ctx.restore();
    }
  }
}

function fin(ctx, points, fill = SKIN) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  ctx.quadraticCurveTo(...points[1], ...points[2]);
  ctx.quadraticCurveTo(...points[3], ...points[4]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

/** ctx is in metres, with the truck at (0, 0) facing +x. jaw: how far its mouth is open; gulp: a car sliding down (0 to 1) */
export function drawSharkTruck(ctx, { time = 0, speed = 0, z = 0, jaw = 0, gulp = 0 }) {
  const L = 8.2;
  const W = 2.6;
  if (!(z > 0)) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, -L / 2 + 0.4, -W / 2 + 0.4, L, W, 0.8);
    ctx.fill();
  }
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.15;
  // Six wheels, a tail that swings along, and a fin on either side
  ctx.fillStyle = '#1a1a1a';
  for (const u of [2.1, -1.5, -2.8]) {
    for (const side of [-1, 1]) ctx.fillRect(u - 0.55, side * (W / 2) - 0.2, 1.1, 0.4);
  }
  const wag = Math.sin(time * (2 + Math.min(5, Math.abs(speed) * 0.4))) * 0.3;
  for (const side of [-1, 1]) {
    fin(ctx, [[-L / 2 + 0.3, 0], [-L / 2 - 0.4, side * 0.3 + wag], [-L / 2 - 1.1, side * 1.15 + wag], [-L / 2 - 0.5, side * 0.35 + wag], [-L / 2 + 0.1, side * 0.1]], DARK);
    fin(ctx, [[1.0, side * 1.1], [0.3, side * 1.9], [-0.7, side * 2.15], [-0.35, side * 1.6], [-0.3, side * 1.1]], DARK);
  }
  // The mouth: open, it sticks out in front with teeth all around
  if (jaw > 0.03) {
    const r = 0.8 + jaw * 0.85;
    ctx.beginPath();
    ctx.ellipse(L / 2 - 0.5, 0, r * 1.15, 0.9 + jaw * 0.65, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#7a1020';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(L / 2 - 0.2, 0, r * 0.62, 0.45 + jaw * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ff7b8a';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 0.05;
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.27;
      const at = (k, turn) => [L / 2 - 0.5 + Math.cos(a + turn) * r * 1.15 * k, Math.sin(a + turn) * (0.9 + jaw * 0.65) * k];
      ctx.beginPath();
      ctx.moveTo(...at(0.98, -0.1));
      ctx.lineTo(...at(0.68, 0));
      ctx.lineTo(...at(0.98, 0.1));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.lineWidth = 0.15;
  }
  // The body, bulging where a car is sliding down
  const bulge = (u) => (gulp > 0 ? 0.55 * Math.exp(-(((u - (3 - gulp * 5.5)) / 0.8) ** 2)) * Math.min(1, (1 - gulp) * 3) : 0);
  const nose = L / 2 - jaw * 1.15;
  const edge = [];
  for (let u = -L / 2; u <= 1.8; u += 0.4) edge.push([u, W / 2 - (u < -L / 2 + 0.3 ? 0.35 : 0) + bulge(u)]);
  ctx.beginPath();
  for (const [u, v] of edge) ctx.lineTo(u, -v);
  ctx.quadraticCurveTo(nose - 0.7, -W / 2 - 0.05, nose, -0.3);
  ctx.quadraticCurveTo(nose + 0.12, 0, nose, 0.3);
  ctx.quadraticCurveTo(nose - 0.7, W / 2 + 0.05, edge[edge.length - 1][0], edge[edge.length - 1][1]);
  for (const [u, v] of edge.reverse()) ctx.lineTo(u, v);
  ctx.closePath();
  ctx.fillStyle = SKIN;
  ctx.fill();
  ctx.stroke();
  // The load box behind the cab, with a white stripe along both sides
  ctx.fillStyle = '#dfe8ee';
  for (const side of [-1, 1]) ctx.fillRect(-L / 2 + 0.35, side * 0.98 - 0.09, 4.9, 0.18);
  ctx.strokeStyle = 'rgba(20,35,50,0.5)';
  ctx.lineWidth = 0.1;
  ctx.beginPath();
  for (const u of [-2.9, -1.7, -0.5]) {
    ctx.moveTo(u, -0.8);
    ctx.lineTo(u, 0.8);
  }
  for (const side of [-1, 1]) { // gills
    for (const u of [1.0, 1.3, 1.6]) {
      ctx.moveTo(u, side * 0.6);
      ctx.quadraticCurveTo(u - 0.2, side * 0.85, u, side * 1.12);
    }
  }
  ctx.stroke();
  // The fin on its back
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.12;
  ctx.beginPath();
  ctx.moveTo(0.4, 0);
  ctx.quadraticCurveTo(-0.6, -0.34, -1.7, 0);
  ctx.quadraticCurveTo(-0.6, 0.34, 0.4, 0);
  ctx.closePath();
  ctx.fillStyle = DARK;
  ctx.fill();
  ctx.stroke();
  // Windscreen of the cab, eyes and nostrils
  const back = jaw * 0.35;
  roundRect(ctx, 1.75 - back, -0.62, 0.55, 1.24, 0.2);
  ctx.fillStyle = 'rgba(25,40,60,0.88)';
  ctx.fill();
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(2.75 - back, side * 0.72, 0.3, 0.24, side * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(2.85 - back, side * 0.7, 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(nose - 0.4, side * 0.22, 0.07, 0, Math.PI * 2);
    ctx.fill();
    // An angry eyebrow
    ctx.beginPath();
    ctx.moveTo(2.4 - back, side * 0.98);
    ctx.lineTo(3.05 - back, side * 0.45);
    ctx.stroke();
    ctx.fillStyle = speed < 0.3 ? '#ff3020' : '#8a1a14';
    ctx.fillRect(-L / 2, side * 0.65 - 0.2, 0.14, 0.4);
  }
}
