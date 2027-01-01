/**
 * The police. After an offence they come after you: on a scooter when you are on your bike, by car when
 * you drive. They follow the roads towards you and drive straight at you once close. If they stay right
 * next to you for a moment you are pulled over; get far enough away and they give up.
 */

import { Vehicle } from './vehicle.js';

const CATCH_TIME = 1.0;
const LOSE_DIST = 230;
const LOSE_TIME = 6;
const GIVE_UP = 70;
const FASTER = 1.1; // than your scooter or bike

export class Police {
  constructor(map, world, routes) {
    this.map = map;
    this.world = world;
    this.routes = routes;
    this.wanted = 0;
    this.units = [];
    this.chaseTime = 0;
    this.loseTimer = 0;
  }

  reset() {
    this.wanted = 0;
    this.units = [];
  }

  get active() {
    return this.wanted > 0;
  }

  offence(player) {
    this.wanted = Math.min(3, this.wanted + 1);
    this.chaseTime = 0;
    this.loseTimer = 0;
    const want = this.wanted >= 3 ? 2 : 1;
    while (this.units.length < want) {
      if (!this.spawn(player)) break;
    }
  }

  spawn(player) {
    const type = player.isBike ? 'police-bike' : 'police-car'; // (on foot you cannot break the traffic rules)
    const mode = player.isBike ? 'bike' : 'car';
    for (let attempt = 0; attempt < 30; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const d = 90 + Math.random() * 60 - attempt * 2;
      const hit = this.map.nearestEdge(player.x + Math.cos(a) * d, player.y + Math.sin(a) * d, 40,
        (e) => (mode === 'car' ? e.road.carOK : e.road.bikeOK) && e.len > 5);
      if (!hit) continue;
      const angle = Math.atan2(player.y - hit.y, player.x - hit.x);
      const unit = new Vehicle(type, hit.x, hit.y, angle);
      unit.level = hit.edge.road.level;
      if (unit.blocked(this.world, hit.x, hit.y, angle)) continue;
      // Just a little faster than you, whether you are on the kick scooter or on the motor scooter
      if (player.isBike) unit.spec = { ...unit.spec, maxSpeed: player.spec.maxSpeed * FASTER };
      unit.path = null;
      unit.repath = 0;
      unit.wp = 0;
      unit.catch = 0;
      unit.stuck = 0;
      unit.checkX = hit.x;
      unit.checkY = hit.y;
      unit.backUp = 0;
      this.units.push(unit);
      return true;
    }
    return false;
  }

  /** Returns 'caught', 'escaped' or null */
  update(dt, player) {
    if (!this.wanted) return null;
    this.chaseTime += dt;
    let nearest = Infinity;
    for (const u of this.units) {
      const dist = Math.hypot(player.x - u.x, player.y - u.y);
      nearest = Math.min(nearest, dist);
      // You on a bridge and they under it, or the other way round: they have to go the long way
      const apart = !this.world.meets(u, player);

      // Plan a route over the roads every few seconds (in the route worker; meanwhile keep driving)
      u.repath -= dt;
      if (u.repath <= 0 && (dist > 25 || apart) && !u.routing) {
        u.repath = 2;
        u.routing = true;
        this.routes.request(u.x, u.y, player.x, player.y, u.isBike ? 'police-bike' : 'police-car', u.level, player.level).then((route) => {
          u.routing = false;
          if (!this.units.includes(u)) return;
          u.path = route ? route.points : null;
          u.wp = 0;
        });
      }
      let tx = player.x;
      let ty = player.y;
      if ((dist > 22 || apart) && u.path) {
        // (Not past the entrance of the bridge that you are on)
        const near = apart && dist < 40 ? 3.5 : 7;
        while (u.wp < u.path.length / 2 - 1 && Math.hypot(u.path[u.wp * 2] - u.x, u.path[u.wp * 2 + 1] - u.y) < near) u.wp++;
        tx = u.path[u.wp * 2];
        ty = u.path[u.wp * 2 + 1];
      }
      const ctrl = { targetAngle: Math.atan2(ty - u.y, tx - u.x), throttle: 1 };
      // Ease off when right behind the player, so the police do not ram you
      if (dist < 8 && !apart) ctrl.throttle = Math.max(0.15, Math.min(1, Math.abs(player.speed) / u.spec.maxSpeed + 0.2));
      if (u.backUp > 0) {
        u.backUp -= dt;
        u.update(dt, { steer: 0.6, back: true }, this.world);
      } else {
        u.update(dt, ctrl, this.world);
      }
      // Unstick: back up a little when hardly getting anywhere for a while (bumping into a wall)
      u.stuck += dt;
      if (u.stuck > 2) {
        if (Math.hypot(u.x - u.checkX, u.y - u.checkY) < 3 && u.catch <= 0 && u.backUp <= 0) {
          u.backUp = 1.2;
          u.repath = 0;
        }
        u.stuck = 0;
        u.checkX = u.x;
        u.checkY = u.y;
      }

      // Up in the air or on a roof they cannot reach you
      u.catch = !apart && player.z < 3 && dist < (player.isBike || player.onFoot ? 2.8 : 4.5) ? u.catch + dt : Math.max(0, u.catch - dt);
      if (u.catch > CATCH_TIME) {
        this.reset();
        return 'caught';
      }
    }
    this.loseTimer = nearest > LOSE_DIST ? this.loseTimer + dt : 0;
    if (this.loseTimer > LOSE_TIME || this.chaseTime > GIVE_UP || (!this.units.length && this.chaseTime > 3)) {
      this.reset();
      return 'escaped';
    }
    return null;
  }

  /** shown: as in traffic.js */
  draw(ctx, time, shown = () => true) {
    for (const u of this.units) if (shown(u)) u.draw(ctx, time);
  }
}
