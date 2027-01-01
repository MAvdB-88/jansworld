/**
 * Sprints: race from one Gouda landmark to another against Snelle Sem, a computer racer. There is no
 * yellow route line: the finish is on the minimap and you find the fastest way yourself.
 *
 * Sem follows the shortest route, slows down for bends, stops for red lights and keeps to the speed limit
 * (by car). Sem adapts so the race stays close: faster when you are ahead, slower when Sem is ahead (but
 * near the finish Sem keeps going for the win, so Sem does not always lose). After every race Sem's skill
 * moves a little towards making the next race close too.
 */

import { Vehicle, wrapAngle } from './vehicle.js';

export const RIVAL_NAME = 'Sem';
const RIVAL_COLOR = '#18a558';
const HOPS = [12, 18, 26, 36, 48, 64]; // metres along the route, to the first place that is free
const SKILL_MIN = 0.82;
const SKILL_MAX = 1.18;
export const SKILL_START = 0.92; // a little easy at first

export const LANDMARKS = {
  station: { name: 'Station Gouda', emoji: '🚉', lat: 52.0174245, lon: 4.7061636 },
  waag: { name: 'De Goudse Waag', emoji: '🧀', lat: 52.0123264, lon: 4.7108844 },
  stadhuis: { name: 'het Stadhuis op de Markt', emoji: '🏛️', lat: 52.0116645, lon: 4.7105436 },
  molen: { name: 'molen De Roode Leeuw', emoji: '🌬️', lat: 52.0076937, lon: 4.7076746 },
  chocolade: { name: 'de Chocoladefabriek', emoji: '🍫', lat: 52.0122818, lon: 4.7162403 },
  ziekenhuis: { name: 'het Groene Hart Ziekenhuis', emoji: '🏥', lat: 52.0218169, lon: 4.7057691 },
  goudsehout: { name: 'de Goudse Hout', emoji: '🌳', lat: 52.0206843, lon: 4.7376409 },
  julianasluis: { name: 'de Julianasluis', emoji: '⚓', lat: 52.0013868, lon: 4.6940086 }
};

export const SPRINTS = [
  { id: 'sprint-kaas', from: 'station', to: 'waag', vehicle: 'bike', title: 'Kaassprint' },
  { id: 'sprint-molen', from: 'stadhuis', to: 'molen', vehicle: 'bike', title: 'Molensprint' },
  { id: 'sprint-chocola', from: 'chocolade', to: 'ziekenhuis', vehicle: 'bike', title: 'Chocoladesprint' },
  { id: 'sprint-station', from: 'ziekenhuis', to: 'station', vehicle: 'car', title: 'Stationssprint' },
  { id: 'sprint-sluis', from: 'station', to: 'julianasluis', vehicle: 'car', title: 'Sluizensprint' },
  { id: 'sprint-hout', from: 'ziekenhuis', to: 'goudsehout', vehicle: 'car', title: 'Parksprint' }
];

/** Stars for a sprint: winning is 3, losing by less than 10 seconds 2, else 1 */
export function sprintStars(won, behind) {
  if (won) return 3;
  return behind < 10 ? 2 : 1;
}

/** Sem's skill after a race, so the next one is close again */
export function nextSkill(skill, won, margin) {
  const step = margin > 15 ? 0.07 : 0.04;
  return Math.max(SKILL_MIN, Math.min(SKILL_MAX, (skill || SKILL_START) + (won ? step : -step)));
}

/** A route (Float32Array [x, y, ...]) with distances, to measure progress and look ahead along it */
export class Path {
  constructor(points) {
    this.pts = points;
    this.n = points.length >> 1;
    this.cum = new Float32Array(this.n);
    for (let i = 1; i < this.n; i++) {
      this.cum[i] = this.cum[i - 1] + Math.hypot(points[i * 2] - points[i * 2 - 2], points[i * 2 + 1] - points[i * 2 - 1]);
    }
    this.length = this.cum[this.n - 1];
  }

  /** Point at distance s along the path */
  at(s) {
    s = Math.max(0, Math.min(this.length, s));
    let lo = 0;
    let hi = this.n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] <= s) lo = mid;
      else hi = mid;
    }
    const seg = this.cum[hi] - this.cum[lo] || 1;
    const t = (s - this.cum[lo]) / seg;
    const p = this.pts;
    return { x: p[lo * 2] + (p[hi * 2] - p[lo * 2]) * t, y: p[lo * 2 + 1] + (p[hi * 2 + 1] - p[lo * 2 + 1]) * t };
  }

  /** Direction of travel at distance s (radians) */
  heading(s) {
    const a = this.at(s - 2);
    const b = this.at(s + 2);
    return Math.atan2(b.y - a.y, b.x - a.x);
  }

  /** Distance along the path closest to (x, y), searching near the previous answer */
  project(x, y, near) {
    let best = near;
    let bestD = Infinity;
    const p = this.pts;
    let i0 = 0;
    while (i0 < this.n - 2 && this.cum[i0 + 1] < near - 40) i0++;
    for (let i = i0; i < this.n - 1 && this.cum[i] < near + 80; i++) {
      const ax = p[i * 2];
      const ay = p[i * 2 + 1];
      const dx = p[i * 2 + 2] - ax;
      const dy = p[i * 2 + 3] - ay;
      const l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
      const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
      if (d < bestD) {
        bestD = d;
        best = this.cum[i] + t * Math.sqrt(l2);
      }
    }
    return best;
  }
}

export class Rival {
  /** type: the vehicle type (bike, car, racecar, monster); points: Sem's route to the finish */
  constructor(map, world, lights, type, x, y, angle, points, skill) {
    this.map = map;
    this.world = world;
    this.lights = lights;
    this.v = new Vehicle(type, x, y, angle);
    this.path = new Path(points);
    this.progress = this.path.project(x, y, 0);
    this.known = null; // { s, level }: how far along the route the level of the route is known
    this.skill = skill || SKILL_START;
    this.mood = 0.97 + Math.random() * 0.06; // a little different every race
    this.factor = this.skill * this.mood;
    this.finished = false;
    this.stuck = 0;
    this.checkProgress = this.progress;
    this.backUp = 0;
    this.unstuckTries = 0;
  }

  get remaining() {
    return Math.max(0, this.path.length - this.progress);
  }

  /** Speed allowed by the bends ahead: slow enough to brake in time for each */
  bendSpeed() {
    const v = this.v;
    const here = this.path.heading(this.progress + 2);
    const grip = v.isBike ? 4.5 : 6;
    let limit = v.spec.maxSpeed * 1.3;
    for (const d of [5, 10, 16, 24, 34, 46, 60]) {
      const turn = Math.abs(wrapAngle(this.path.heading(this.progress + d) - here));
      const corner = v.spec.maxSpeed * Math.max(0.16, 1 - turn / 1.4);
      limit = Math.min(limit, Math.sqrt(corner * corner + 2 * grip * Math.max(0, d - 4)));
    }
    return limit;
  }

  /** Speed to stop in time for a red light ahead, or Infinity */
  lightSpeed() {
    const v = this.v;
    const c = Math.cos(v.angle);
    const s = Math.sin(v.angle);
    let limit = Infinity;
    for (const stop of this.map.stops) {
      if (Math.abs(stop.x - v.x) > 40 || Math.abs(stop.y - v.y) > 40) continue;
      if (v.isBike ? !stop.road.bikeOK : !stop.road.carOK) continue;
      if (stop.dx * c + stop.dy * s < 0.6) continue; // not our direction
      const d = (stop.x - v.x) * stop.dx + (stop.y - v.y) * stop.dy;
      if (d < 0.5 || d > 38) continue;
      const side = -(v.x - stop.x) * stop.dy + (v.y - stop.y) * stop.dx;
      if (side < stop.from - 1 || side > stop.to + 1 || !this.world.meets(v, stop)) continue;
      const state = this.lights.state(stop);
      if (state === 'red' || (state === 'yellow' && d > Math.abs(v.speed) * 1.2)) {
        limit = Math.min(limit, Math.sqrt(2 * 5 * Math.max(0, d - 2.5)));
      }
    }
    return limit;
  }

  /** Speed limit of the road (by car, a little over it), or Infinity */
  roadLimit() {
    if (this.v.isBike) return Infinity;
    let limit = 0;
    for (const e of this.map.edgesAt(this.v.x, this.v.y, this.v.level)) if (e.road.carOK) limit = Math.max(limit, e.road.limit);
    return limit ? (limit + 5) / 3.6 : Infinity;
  }

  /** Where Sem is along the route, and on which level the route is there (on a bridge or in a tunnel) */
  follow() {
    const { v } = this;
    this.progress = this.path.project(v.x, v.y, this.progress);
    this.known = this.walk(this.known || { s: this.progress, level: v.level }, this.progress);
  }

  /** From a known point on the route on to distance `to` */
  walk({ s, level }, to) {
    let p = this.path.at(s);
    while (s < to) {
      s = Math.min(to, s + 1);
      const q = this.path.at(s);
      level = this.world.levelAfter(level, p.x, p.y, q.x, q.y, !this.v.broad);
      p = q;
    }
    return { s, level };
  }

  /**
   * gap: metres the player is ahead of Sem (negative when Sem leads). Sem speeds up when behind and eases
   * off when ahead, but in the last stretch keeps racing for the win. other: the player's vehicle, which
   * Sem steers around.
   */
  update(dt, gap, other = null) {
    const v = this.v;
    if (this.finished) {
      v.update(dt, { brake: true }, this.world);
      return;
    }
    this.follow();
    if (this.remaining < 6) {
      this.finished = true;
      return;
    }
    const last = this.remaining < 350;
    const pull = Math.max(last ? 0.93 : 0.82, Math.min(1.2, 1 + gap / 220));
    const want = this.skill * this.mood * pull;
    this.factor += (want - this.factor) * Math.min(1, dt * 0.8);

    const top = v.spec.maxSpeed * this.factor;
    const pace = Math.min(top, this.roadLimit() * this.factor);
    const speed = Math.min(pace, this.bendSpeed(), this.lightSpeed());
    // Steer for a point a little ahead on the route, passing the player when they are in the way
    const aim = this.path.at(this.progress + 4 + Math.abs(v.speed) * 0.45);
    if (other) {
      const c = Math.cos(v.angle);
      const s = Math.sin(v.angle);
      const rx = other.x - v.x;
      const ry = other.y - v.y;
      const along = rx * c + ry * s;
      const side = -rx * s + ry * c;
      const room = (v.spec.width + other.spec.width) / 2 + 0.8;
      if (along > 0 && along < 12 && Math.abs(side) < room && this.world.meets(v, other)) {
        // Aim beside the player, on the side Sem is already on
        const dir = side > 0 ? -1 : 1;
        aim.x = other.x - s * dir * room * 1.3 + c * 3;
        aim.y = other.y + c * dir * room * 1.3 + s * 3;
      }
    }
    const ctrl = {
      targetAngle: Math.atan2(aim.y - v.y, aim.x - v.x),
      throttle: Math.max(0.06, Math.min(1, speed / top)),
      speedFactor: this.factor,
      brake: v.speed > speed + 1.5
    };
    if (speed < 0.5) {
      ctrl.throttle = 0;
      ctrl.brake = true;
    }
    if (this.backUp > 0) {
      this.backUp -= dt;
      v.update(dt, { reverse: true, targetAngle: ctrl.targetAngle, throttle: 1 }, this.world);
    } else {
      v.update(dt, ctrl, this.world);
    }

    // Never stuck: back up when getting nowhere; if that does not help, hop on along the route
    this.stuck += dt;
    if (this.stuck > 2.5) {
      const moved = this.progress - this.checkProgress;
      if (moved < 3 && speed > 1) {
        this.unstuckTries++;
        if (this.unstuckTries >= 3) this.skipAhead();
        else this.backUp = 1;
      } else {
        this.unstuckTries = 0;
      }
      this.stuck = 0;
      this.checkProgress = this.progress;
    }
  }

  /** On to the first free place further along the route */
  skipAhead() {
    const { v, path } = this;
    for (const d of HOPS) {
      const there = this.walk(this.known, Math.min(path.length, this.progress + d));
      const { x, y } = path.at(there.s);
      const angle = path.heading(there.s);
      if (v.blocked(this.world, x, y, angle, there.level)) continue;
      Object.assign(v, { x, y, angle, level: there.level, speed: 2 });
      this.known = there;
      this.progress = there.s;
      this.unstuckTries = 0;
      return;
    }
  }

  /** angle: how far the map is turned, to keep the name tag upright */
  draw(ctx, time, angle) {
    const v = this.v;
    const type = v.isBike ? 'bike' : v.type === 'car' ? 'ai' : v.type;
    v.drawAs(ctx, type, { time, color: RIVAL_COLOR, shirt: RIVAL_COLOR, helmet: '#ffffff', frame: '#2a2230' });
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(-angle);
    ctx.font = 'bold 2.2px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const y = -(v.isBike ? 2.6 : v.spec.width / 2 + 2.2);
    ctx.lineWidth = 0.45;
    ctx.strokeStyle = '#2a2230';
    ctx.strokeText(RIVAL_NAME, 0, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(RIVAL_NAME, 0, y);
    ctx.restore();
  }
}
