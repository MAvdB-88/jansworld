/**
 * The drone buddy ("dronemaatje") from the garage. It flies along with your bike or car and helps you:
 *
 * - it shows the way to an address: it flies ahead over the roads, and you follow it;
 * - it puts speed cameras to sleep before you drive past them;
 * - it lifts you over a ditch or a narrow bridge (the lifting itself is in flight.js).
 *
 * Whether it comes along is kept on this device only.
 */

import { Path } from './sprints.js';
import { wrapAngle, roundRect } from './vehicle.js';
import { F } from './map.js';
import { PLACES } from './missions.js';

const HOME_KEY = 'goudaracer.droneHome';
const MAX_SPEED = 95; // m/s: it has to be at the camera well before a racing car is
const ACCEL = 300;
const EAGER = 3.5; // how eagerly it flies to where it wants to be (m/s per metre)
const ZAP_DIST = 10; // metres from a speed camera at which it can put it to sleep
const ZAP_TIME = 0.35;
const REROUTE = 2; // seconds between two looks at the best way
const FAR = 250; // further away than this it was left behind (you were moved): it is back at once
const HOVER = 5; // metres above the vehicle it carries
const INK = '#2a2230';

export const staysHome = () => localStorage.getItem(HOME_KEY) === '1';
export function setStaysHome(home) {
  localStorage.setItem(HOME_KEY, home ? '1' : '0');
}

const reachable = {}; // vehicle -> the edges you can get to from home, found once
/** Some roads are not joined to the rest of the map (in a courtyard, or behind a gate): never lead anyone there */
function reachableEdges(map, vehicle) {
  if (reachable[vehicle]) return reachable[vehicle];
  const home = map.project(PLACES.home.lat, PLACES.home.lon);
  const { edge } = map.nearestEdge(home.x, home.y, 250, (e) => e.road.carOK && e.road.bikeOK);
  const edges = new Set([edge]);
  const nodes = new Set([edge.a, edge.b]);
  for (const node of nodes) { // the set grows while going through it
    for (const next of map.adj.get(node)) {
      if (next.edge.leaves || !map.canTravel(next.edge, next.fwd, vehicle)) continue;
      edges.add(next.edge);
      nodes.add(next.fwd ? next.edge.b : next.edge.a);
    }
  }
  reachable[vehicle] = edges;
  return edges;
}

/** Where to stop for a place: on the road in front of it, in its own street when that is near. { x, y } */
export function doorstep(map, place, vehicle) {
  const edges = reachableEdges(map, vehicle);
  const ok = (e) => edges.has(e) && !['steps', 'footway', 'path', 'track'].includes(e.road.kind);
  const hit = (place.street && map.nearestEdge(place.x, place.y, 90, (e) => ok(e) && e.road.name === place.street)) ||
    map.nearestEdge(place.x, place.y, 250, ok) || map.nearestEdge(place.x, place.y, 800, ok);
  if (!hit) return { x: place.x, y: place.y };
  const side = hit.edge.road.flags & F.ONEWAY ? 0 : hit.edge.road.width / 4;
  return { x: hit.x - hit.dy * side, y: hit.y + hit.dx * side };
}

export function distanceText(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.max(10, Math.round(m / 10) * 10)} m`;
}

export class Buddy {
  /** onEvent(name) is called for zap (a camera fell asleep) */
  constructor(map, routes, cameras, onEvent) {
    this.map = map;
    this.routes = routes;
    this.cameras = cameras;
    this.onEvent = onEvent;
    this.active = false;
    this.request = 0; // number of the latest route request; older answers are ignored
    this.x = this.y = this.vx = this.vy = this.angle = 0;
    this.stop();
  }

  /** A new ride; active: does the drone come along? */
  reset(player, active) {
    this.active = active;
    this.stop();
    this.camera = null;
    this.zapping = 0;
    this.beam = 0;
    this.say('');
    this.snapTo(player);
  }

  snapTo(player) {
    const p = this.besides(player);
    this.x = p.x;
    this.y = p.y;
    this.vx = this.vy = 0;
    this.angle = player.angle;
  }

  /** Shows the way to a point on the road { x, y } */
  guide(goal) {
    this.stop();
    this.goal = goal;
    this.say('Volg mij!', 3);
  }

  stop() {
    this.goal = null;
    this.path = null; // the road there, from where you were when it was found
    this.along = 0; // how far along it you are
    this.left = 0; // metres still to go
    this.routeTimer = 0;
    this.routeBusy = false;
    this.request++;
    this.wrongWay = 0;
  }

  /** The way to go as [x, y, ...] for the minimap, or null */
  get line() {
    return this.path?.pts || null;
  }

  say(text, seconds = 0) {
    this.text = text;
    this.textTime = seconds;
  }

  update(dt, player, flight) {
    if (!this.active) return;
    this.textTime = Math.max(0, this.textTime - dt);
    this.beam = Math.max(0, this.beam - dt);
    if (Math.hypot(player.x - this.x, player.y - this.y) > FAR) this.snapTo(player);
    if (this.goal) this.findWay(dt, player);

    if (flight.lifted) {
      // Holding on to the vehicle
      this.x = player.x;
      this.y = player.y;
      this.vx = Math.cos(player.angle) * player.speed;
      this.vy = Math.sin(player.angle) * player.speed;
      this.turn(dt, player.angle);
      return;
    }
    if (flight.calling) {
      this.flyTo(dt, player.x, player.y, player);
      if (Math.hypot(player.x - this.x, player.y - this.y) < 1.5) flight.hook();
      return;
    }
    this.camera = flight.state === 'street' && !player.isBike && !player.onFoot ? this.cameras.threat(player) : null;
    if (this.camera) {
      this.zap(dt, this.camera);
      return;
    }
    this.zapping = 0;
    const p = this.goal ? this.ahead(player, flight) : this.besides(player);
    this.flyTo(dt, p.x, p.y, player);
  }

  /** Its place next to you when there is nothing to do */
  besides(player) {
    const c = Math.cos(player.angle);
    const s = Math.sin(player.angle);
    const u = 2.5;
    const v = player.spec.width / 2 + 3.2;
    return { x: player.x + c * u - s * v, y: player.y + s * u + c * v };
  }

  /** Its place in front of you on the way to the goal; further ahead when you go faster */
  ahead(player, flight) {
    const lead = 13 + Math.max(0, player.speed) * 1.15;
    const dx = this.goal.x - player.x;
    const dy = this.goal.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    // Straight there when you fly, or when there is no road to follow
    if (flight.flying || !this.path) {
      this.left = d;
      const k = Math.min(1, lead / d);
      return { x: player.x + dx * k, y: player.y + dy * k };
    }
    return this.path.at(this.along + lead);
  }

  findWay(dt, player) {
    this.routeTimer -= dt;
    if (this.routeTimer <= 0 && !this.routeBusy) {
      this.routeTimer = REROUTE;
      this.routeBusy = true;
      const request = ++this.request;
      this.routes.request(player.x, player.y, this.goal.x, this.goal.y, player.isBike || player.onFoot ? 'bike' : 'car', player.level).then((route) => {
        if (request !== this.request) return;
        this.routeBusy = false;
        this.path = route && route.points.length >= 4 ? new Path(route.points) : null;
        this.along = 0;
      });
    }
    if (!this.path) return;
    this.along = this.path.project(player.x, player.y, this.along);
    this.left = this.path.length - this.along;
    // Going the other way for a while: say so
    const p = this.path.at(this.along + 12);
    const off = Math.abs(wrapAngle(Math.atan2(p.y - player.y, p.x - player.x) - player.angle));
    this.wrongWay = off > 2.3 && player.speed > 2 ? this.wrongWay + dt : 0;
    if (this.wrongWay > 1) this.say('Keer om!', 1);
  }

  zap(dt, camera) {
    const d = Math.hypot(camera.poleX - this.x, camera.poleY - this.y);
    this.flyTo(dt, camera.poleX, camera.poleY, null);
    if (d > ZAP_DIST) return;
    this.beam = 0.15;
    this.beamX = camera.poleX;
    this.beamY = camera.poleY;
    this.zapping += dt;
    if (this.zapping < ZAP_TIME) return;
    this.zapping = 0;
    this.cameras.putToSleep(camera);
    this.say('Slaap lekker!', 1.6);
    this.onEvent('zap');
  }

  /** Flies towards (x, y), a place that moves along with `mover` (or stands still) */
  flyTo(dt, x, y, mover) {
    const mx = mover ? Math.cos(mover.angle) * mover.speed : 0;
    const my = mover ? Math.sin(mover.angle) * mover.speed : 0;
    let wx = (x - this.x) * EAGER + mx;
    let wy = (y - this.y) * EAGER + my;
    const w = Math.hypot(wx, wy);
    if (w > MAX_SPEED) {
      wx *= MAX_SPEED / w;
      wy *= MAX_SPEED / w;
    }
    const ax = wx - this.vx;
    const ay = wy - this.vy;
    const a = Math.hypot(ax, ay);
    const k = a > ACCEL * dt ? (ACCEL * dt) / a : 1;
    this.vx += ax * k;
    this.vy += ay * k;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (Math.hypot(this.vx, this.vy) > 2) this.turn(dt, Math.atan2(this.vy, this.vx));
    else if (mover) this.turn(dt, mover.angle);
  }

  turn(dt, angle) {
    this.angle = wrapAngle(this.angle + wrapAngle(angle - this.angle) * Math.min(1, dt * 7));
  }

  // ---------- Drawing ----------

  /** ctx is in world metres; viewAngle is the map's turn, to keep the text upright */
  draw(ctx, time, viewAngle, player, flight) {
    if (!this.active) return;
    const bob = Math.sin(time * 3.2) * 0.25;
    const carrying = flight.lifted;
    // High above what it carries it is drawn a little up the screen, so you still see your car
    const rise = carrying ? Math.min(1, player.z / 3) * 3 : 0;
    const x = this.x - Math.sin(viewAngle) * rise;
    const y = this.y - Math.cos(viewAngle) * rise;
    if (this.beam > 0) this.drawBeam(ctx, time);
    if (carrying) this.drawCables(ctx, player, x, y);
    // Its shadow falls to the south-east, like that of the flying truck
    const high = 2 + bob;
    if (!carrying) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.arc(this.x + high, this.y + high, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.angle);
    const size = 1.15 + (carrying ? (player.z + HOVER) * 0.012 : bob * 0.05);
    ctx.scale(size, size);
    drawDrone(ctx, time, this.beam > 0 || flight.calling);
    ctx.restore();
    this.drawText(ctx, viewAngle, x, y);
  }

  drawCables(ctx, player, x, y) {
    const c = Math.cos(player.angle);
    const s = Math.sin(player.angle);
    ctx.beginPath();
    for (const [u, v] of [[0.42, 0.42], [0.42, -0.42], [-0.42, 0.42], [-0.42, -0.42]]) {
      const lu = u * player.spec.length;
      const lv = v * player.spec.width;
      ctx.moveTo(x, y);
      ctx.lineTo(player.x + c * lu - s * lv, player.y + s * lu + c * lv);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.22;
    ctx.stroke();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 0.1;
    ctx.stroke();
  }

  drawBeam(ctx, time) {
    const dx = this.beamX - this.x;
    const dy = this.beamY - this.y;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    for (let i = 1; i < 6; i++) {
      const wave = Math.sin(time * 40 + i * 2.4) * 0.09;
      ctx.lineTo(this.x + (dx * i) / 6 - dy * wave, this.y + (dy * i) / 6 + dx * wave);
    }
    ctx.lineTo(this.beamX, this.beamY);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(120,230,255,0.5)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.3;
    ctx.stroke();
  }

  /** What it says; on the way to an address the distance that is left */
  drawText(ctx, viewAngle, x, y) {
    const text = this.textTime > 0 ? this.text : this.goal ? distanceText(this.left) : '';
    if (!text) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-viewAngle);
    ctx.font = '800 1.9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 1.6;
    roundRect(ctx, -w / 2, -5.2, w, 2.8, 1.2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.16;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillText(text, 0, -3.75);
    ctx.restore();
  }
}

/** The drone from above, flying to the right: four rotors and a friendly face. busy: its lights are on */
export function drawDrone(ctx, time, busy) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Arms
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(-1.05, s * 1.05);
    ctx.lineTo(1.05, -s * 1.05);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.42;
  ctx.stroke();
  ctx.strokeStyle = '#ff8a1f';
  ctx.lineWidth = 0.2;
  ctx.stroke();
  // Body, with a face at the front
  ctx.beginPath();
  ctx.ellipse(0.05, 0, 0.95, 0.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#2fb7e8';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.14;
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(-0.5, 0, 0.2, 0, Math.PI * 2);
  ctx.fill();
  const blink = time % 3.7 < 0.12;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(0.5, s * 0.34, blink ? 0.05 : 0.27, 0.25, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 0.08;
    ctx.stroke();
    if (blink) continue;
    ctx.beginPath();
    ctx.arc(0.6, s * 0.34, 0.12, 0, Math.PI * 2);
    ctx.fillStyle = busy ? '#e8443a' : INK;
    ctx.fill();
  }
  // Rotors: a see-through disc with a spinning blade
  for (const [u, v] of [[1.05, 1.05], [1.05, -1.05], [-1.05, 1.05], [-1.05, -1.05]]) {
    ctx.beginPath();
    ctx.arc(u, v, 0.78, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(42,34,48,0.55)';
    ctx.lineWidth = 0.07;
    ctx.stroke();
    const a = time * 31 * (u * v > 0 ? 1 : -1);
    ctx.beginPath();
    ctx.moveTo(u - Math.cos(a) * 0.7, v - Math.sin(a) * 0.7);
    ctx.lineTo(u + Math.cos(a) * 0.7, v + Math.sin(a) * 0.7);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.13;
    ctx.stroke();
  }
}
