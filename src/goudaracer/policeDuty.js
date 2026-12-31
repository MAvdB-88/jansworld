/**
 * The missions of the police (duty.js): find the crook, box in the getaway car and arrest them. The crook waits
 * until you come close and then races off over the roads of Gouda. Standing in the way, bumping into the car or pushing against it
 * fills the ring around it; a full ring means the crook is boxed in and can be arrested. Drive away and the crook is
 * off again.
 */

import { Duty, driveTime } from './duty.js';
import { Rival, Path } from './sprints.js';
import { collide } from './crash.js';
import { drawWalker } from './figures.js';
import { wrapAngle } from './vehicle.js';

const SEEN = 75; // metres at which the crook notices you
const CLOSE = 8.5; // metres between the middles of both cars, for boxing in
const SLOW = 2.6; // m/s: slower than this the crook is being boxed in
const BOX_TIME = 1.5; // seconds of that to fill the ring
const FADE_TIME = 6; // seconds for a full ring to empty
const BUMP = 0.16; // share of the ring for a good bump
const PUSH_TIME = 3.2; // seconds of pushing against the getaway car to fill it; longer for a sly crook
const PUSHED = 0.6; // share of the speed that is left while you push
const ARREST_DIST = 11;
const LOSE_DIST = 16; // metres: too far from a boxed in crook
const ARREST = 3.2; // seconds
const NEW_ROUTE = 90; // metres before the end of the route at which the crook thinks of where to go next
const AGENT = { shirt: '#1d2c4c', hair: '#1d2c4c', bag: '#f2d43a' };
const CROOK = { shirt: '#f4f4f4', hair: '#26262b', bag: '#111114' };
const LATE = 'De boef is ontsnapt! Probeer het nog eens: haal de vluchtauto in, ga ervoor staan en bots ertegenaan.';
const CRIES = ['Mij krijg je niet!', 'Haha, te langzaam!', 'Aan de kant!'];

/** The getaway car. It finds its way like Snelle Sem (sprints.js), but stops for nothing except you */
class Crook extends Rival {
  constructor(game, def, x, y, angle, points) {
    super(game.map, game.world, null, 'car', x, y, angle, points, 1);
    this.game = game;
    this.def = def;
    const size = def.look === 'van' ? { length: 5.2, width: 2 } : def.look === 'racecar' ? { length: 4.6, width: 1.9 } : {};
    this.v.spec = { ...this.v.spec, ...size, maxSpeed: def.speed };
    this.fleeing = false;
    this.caught = false;
    this.stun = 0;
    this.pushed = 0; // seconds in which it still feels the player pushing
    this.trapped = 0; // seconds stopped by the player
    this.next = null;
    this.asking = false;
  }

  /** Somewhere else in town, rather away from the player */
  plan(player) {
    const { map, routes } = this.game;
    const end = this.path.at(this.path.length);
    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 500 + Math.random() * 700;
      const x = end.x + Math.cos(a) * d;
      const y = end.y + Math.sin(a) * d;
      const hit = map.inBounds(x, y, 150) && map.nearestEdge(x, y, 60, (e) => e.road.trafficWeight > 0);
      if (!hit) continue;
      // Straight on along the way it is going, and away from you
      const score = Math.cos(wrapAngle(a - this.path.heading(this.path.length - 3))) + Math.hypot(hit.x - player.x, hit.y - player.y) / 900;
      if (score > bestScore) {
        best = hit;
        bestScore = score;
      }
    }
    if (!best) return;
    this.asking = true;
    routes.request(end.x, end.y, best.x, best.y, 'police-car').then((route) => {
      this.asking = false;
      if (route && route.length > 60) this.next = route.points;
    });
  }

  flee(dt, player) {
    const v = this.v;
    this.stun = Math.max(0, this.stun - dt);
    this.pushed = Math.max(0, this.pushed - dt);
    if (this.caught || !this.fleeing) {
      v.update(dt, { brake: true }, this.world);
      return;
    }
    this.progress = this.path.project(v.x, v.y, this.progress);
    if (this.remaining < NEW_ROUTE && !this.next && !this.asking) this.plan(player);
    if (this.remaining < 9 && this.next) {
      this.path = new Path(this.next);
      this.next = null;
      this.progress = this.path.project(v.x, v.y, 0);
      this.checkProgress = this.progress;
    }
    const c = Math.cos(v.angle);
    const s = Math.sin(v.angle);
    const rx = player.x - v.x;
    const ry = player.y - v.y;
    const dist = Math.hypot(rx, ry);
    const along = rx * c + ry * s;
    const side = -rx * s + ry * c;
    const top = v.spec.maxSpeed;
    // Far ahead of you the crook takes it easy, so you can always catch up
    let speed = Math.min(top * (this.pushed ? PUSHED : dist > 130 ? 0.6 : dist > 80 ? 0.8 : 1), this.bendSpeed());
    const aim = this.path.at(this.progress + 4 + Math.abs(v.speed) * 0.45);
    const room = (v.spec.width + player.spec.length) / 2;
    const meet = this.world.meets(v, player); // not when one of you is on a bridge and the other under it
    const inTheWay = meet && along > 0 && Math.abs(side) < room + 0.4;
    if (inTheWay && along > 9 && along < 26) {
      // Tries to slip past, on the side with the most room
      const dir = side > 0 ? -1 : 1;
      aim.x = player.x - s * dir * (room + 1.2);
      aim.y = player.y + c * dir * (room + 1.2);
    }
    const blocked = inTheWay && along < 6.5 + Math.max(0, v.speed) * 0.4;
    if (blocked || this.stun > 0 || (this.remaining < 9 && !this.next)) speed = 0;
    this.trapped = blocked && Math.abs(v.speed) < 1 ? this.trapped + dt : Math.max(0, this.trapped - dt * 0.5);
    if (this.def.sly && this.trapped > 1.6 / this.def.sly && this.backUp <= 0) {
      this.backUp = 1 + Math.random() * 0.5;
      this.trapped = 0;
    }
    if (this.backUp > 0 && this.stun <= 0) {
      this.backUp -= dt;
      v.update(dt, { reverse: true, steer: side > 0 ? 0.7 : -0.7 }, this.world);
      return;
    }
    v.update(dt, {
      targetAngle: Math.atan2(aim.y - v.y, aim.x - v.x),
      throttle: Math.max(0.06, Math.min(1, speed / top)),
      brake: speed < 0.5 || v.speed > speed + 1.5
    }, this.world);
    // Stuck against a wall, and not because of you: back up, or hop on a little
    this.stuck += dt;
    if (this.stuck < 2.5) return;
    if (this.progress - this.checkProgress < 3 && speed > 1 && dist > 9) {
      this.unstuckTries++;
      if (this.unstuckTries >= 3 && dist > 25) this.skipAhead(12);
      else this.backUp = 1;
    } else this.unstuckTries = 0;
    this.stuck = 0;
    this.checkProgress = this.progress;
  }

  draw(ctx, time) {
    const { look, color } = this.def;
    this.v.drawAs(ctx, look, { time, color });
  }
}

export class PoliceDuty extends Duty {
  constructor(def, game) {
    super(def, game);
    this.crook = null;
    this.box = 0; // how far the ring is filled, 0 to 1
    this.arrest = 0; // seconds since you pressed the button, while the arrest goes on
    this.cry = null; // what the crook shouts: { text, t }
    this.told = false;
  }

  get lateText() {
    return LATE;
  }

  get vehicles() {
    return this.crook ? [this.crook.v] : [];
  }

  begin(player) {
    const { sound, toast } = this.game;
    const { name, loot } = this.call;
    const { hit, route, away } = this.findSpot(player);
    // On the right side of the road
    const side = Math.min(1.8, hit.edge.road.width / 4);
    const [dx, dy] = [away[2] - away[0], away[3] - away[1]];
    this.crook = new Crook(this.game, this.call, hit.x - hit.dy * side, hit.y + hit.dx * side, Math.atan2(dy, dx) || Math.atan2(hit.dy, hit.dx), away);
    this.route = route.points;
    this.box = 0;
    this.arrest = 0;
    this.boxed = false;
    this.arrested = false;
    this.target = { x: hit.x, y: hit.y, emoji: '🦹', name };
    this.setClock(driveTime(route.length));
    sound.alarm();
    toast(`🦹 ${this.counter('Boef')}${name} ${loot}<small>De vluchtauto is gezien in de ${hit.edge.road.name}. Eropaf!</small>`, 4);
  }

  /** Where the crook is hiding: a street not too close by, with a way to flee over */
  findSpot({ x, y }) {
    const { map } = this.game;
    for (let i = 0; ; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 280 + Math.random() * (320 + i);
      const px = x + Math.cos(a) * d;
      const py = y + Math.sin(a) * d;
      const hit = map.inBounds(px, py, 200) && map.nearestEdge(px, py, 50, (e) => e.road.trafficWeight > 0 && e.road.name && e.road.limit <= 50 && e.len > 15 && !e.road.level);
      if (!hit) continue;
      const route = map.route(x, y, hit.x, hit.y, 'police-car');
      if (!route || (route.length > d * 2.2 && i < 60)) continue;
      // The first way to flee: on, further away from where you come from
      const far = map.nearestEdge(hit.x + Math.cos(a) * 600, hit.y + Math.sin(a) * 600, 250, (e) => e.road.trafficWeight > 0);
      const away = far && map.route(hit.x, hit.y, far.x, far.y, 'police-car');
      if (away && away.length > 200) return { hit, route, away: this.trim(away.points) };
    }
  }

  get keptCall() {
    const { crook, box, boxed, arrested } = this;
    const { x, y, level, angle } = crook.v;
    return { x, y, level, angle, to: crook.path.at(crook.path.length), fleeing: crook.fleeing, box, boxed, arrested };
  }

  /** The crook flees on to where they were going. An arrest that was going on starts again */
  goOnCall({ x, y, level = 0, angle, to, fleeing, box, boxed, arrested }) {
    const { map } = this.game;
    const points = map.route(x, y, to.x, to.y, 'police-car', level)?.points;
    this.crook = new Crook(this.game, this.call, x, y, angle, points?.length >= 6 ? this.trim(points) : Float32Array.of(x, y, to.x, to.y));
    this.crook.v.level = level;
    Object.assign(this.crook, { fleeing, caught: boxed || arrested });
    Object.assign(this, { box, boxed, arrested });
    if (boxed && !arrested) this.siren = true;
  }

  /** Without points on top of each other at the start, so the first piece has a direction */
  trim(points) {
    let i = 2;
    while (i < points.length - 4 && Math.hypot(points[i] - points[0], points[i + 1] - points[1]) < 1) i += 2;
    return Float32Array.of(points[0], points[1], ...points.subarray(i));
  }

  /** During the arrest you wait */
  get busy() {
    return this.arrest > 0;
  }

  /** Can you arrest the crook now? */
  canArrest(player) {
    const { crook } = this;
    return this.boxed && !this.arrest && Math.hypot(player.x - crook.v.x, player.y - crook.v.y) < ARREST_DIST;
  }

  action(player) {
    return this.canArrest(player) ? { icon: '👮', label: 'ARRESTEER', run: () => this.startArrest(player) } : null;
  }

  startArrest(player) {
    const { sound, toast } = this.game;
    this.stopClock();
    this.arrest = 0.001;
    this.siren = false;
    this.from = { x: player.x, y: player.y };
    this.cry = { text: 'Oké, ik geef me over!', t: 0 };
    sound.whistle();
    toast('👮 Handen omhoog, politie!', 2);
  }

  step(dt, player) {
    const { crook } = this;
    const { sound, toast, world } = this.game;
    if (this.cry && (this.cry.t += dt) > 2.5) this.cry = null;
    if (!crook) return;
    crook.flee(dt, player);
    const meet = world.meets(player, crook.v);
    const hit = meet && collide(player.body(world), crook.v.body(world));
    const { x, y } = crook.v;
    const dist = Math.hypot(player.x - x, player.y - y);
    if (hit && hit.impact > 2.5) sound.bump();
    if (this.wait > 0) return;
    if (this.arrest) {
      const before = this.arrest;
      this.arrest += dt;
      if (before < ARREST * 0.4 && this.arrest >= ARREST * 0.4) sound.snap();
      if (this.arrest < ARREST) return;
      this.arrest = 0;
      this.arrested = true;
      sound.cheer();
      toast(`👮 ${this.call.name} is gearresteerd!<small>De buit ${this.call.loot} gaat terug naar de eigenaar.</small>`, 3);
      this.finishCall();
      return;
    }
    if (this.target) {
      this.target.x = x;
      this.target.y = y;
    }
    if (!crook.fleeing) {
      if (dist > SEEN) return;
      crook.fleeing = true;
      this.setClock(this.call.chase);
      this.shout();
      toast(`🚨 Daar is ${this.call.name}!<small>${this.told ? 'Rij de vluchtauto klem!' : 'Haal de vluchtauto in, en ga ervoor staan of bots ertegenaan. Is de cirkel vol? Dan zit de boef klem!'}</small>`, 5);
      this.told = true;
      return;
    }
    if (this.boxed) {
      if (dist < LOSE_DIST) return;
      this.boxed = false;
      crook.caught = false;
      crook.trapped = 0;
      this.box = 0.4;
      this.shout();
      toast('💨 De boef rijdt weer weg!<small>Blijf er dichtbij staan en druk op ARRESTEER.</small>', 3);
      return;
    }
    if (hit && hit.impact > 2.5) {
      this.box += BUMP;
      crook.stun = Math.max(crook.stun, 0.5);
    }
    const held = meet && dist < CLOSE && Math.abs(crook.v.speed) < SLOW;
    // Pushing against it from any side works too, only slower. (Bouncing off each other a little is still pushing)
    if (hit) crook.pushed = 0.4;
    const fill = held ? dt / BOX_TIME : crook.pushed && dist < CLOSE ? dt / (PUSH_TIME + this.call.sly) : -dt / FADE_TIME;
    this.box = Math.max(0, this.box + fill);
    if (this.box < 1) return;
    this.box = 1;
    this.boxed = true;
    crook.caught = true;
    sound.correct();
    toast('🛑 De boef zit klem!<small>Druk snel op ARRESTEER.</small>', 4);
  }

  shout() {
    this.cry = { text: CRIES[Math.floor(Math.random() * CRIES.length)], t: 0 };
  }

  get status() {
    if (this.wait > 0) return '✅ Gearresteerd!';
    if (this.boxed) return '🛑 Klem!';
    return this.crook?.fleeing ? `Klem: ${Math.round(this.box * 100)}%` : '';
  }

  /** The ring around the getaway car, that fills as you box it in */
  drawUnder(ctx, view, time) {
    if (!this.crook?.fleeing || this.arrested || this.arrest) return;
    const { x, y } = this.crook.v;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(x, y, 5.2, 0, Math.PI * 2);
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = 'rgba(20,20,30,0.45)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 5.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.box);
    ctx.strokeStyle = this.boxed ? (Math.floor(time * 5) % 2 ? '#38d14a' : '#b8ffbf') : '#ff8a1e';
    ctx.stroke();
  }

  /** The getaway car; shown: as in traffic.js */
  drawCar(ctx, time, shown) {
    if (this.crook && shown(this.crook.v)) this.crook.draw(ctx, time);
  }

  /** The crook, over the traffic */
  drawOver(ctx, player, time, angle) {
    const { crook } = this;
    if (!crook) return;
    const { x, y } = crook.v;
    if (this.arrest) this.drawArrest(ctx, player, time);
    if (this.arrested) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-angle);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (!this.arrest) {
      ctx.font = '3px system-ui, sans-serif';
      ctx.fillText('🦹', 0, -3.6 - Math.abs(Math.sin(time * 4)) * 0.5);
    }
    if (this.cry) {
      ctx.font = 'bold 1.9px system-ui, sans-serif';
      ctx.lineWidth = 0.5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#2a2230';
      ctx.strokeText(this.cry.text, 0, -7);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(this.cry.text, 0, -7);
    }
    ctx.restore();
  }

  /** The officer runs to the getaway car, and takes the crook along to the police car */
  drawArrest(ctx, player, time) {
    const { v } = this.crook;
    const k = this.arrest / ARREST;
    const dx = v.x - player.x;
    const dy = v.y - player.y;
    const way = Math.atan2(dy, dx);
    const walker = (at, look, back) => {
      ctx.save();
      ctx.translate(player.x + dx * at, player.y + dy * at);
      ctx.rotate(back ? way + Math.PI : way);
      ctx.scale(2.1, 2.1);
      drawWalker(ctx, look, time * 13);
      ctx.restore();
    };
    if (k < 0.4) walker(0.1 + (k / 0.4) * 0.6, AGENT, false);
    else {
      const at = 0.7 * (1 - (k - 0.4) / 0.6);
      walker(at + 0.18, AGENT, true);
      walker(at, CROOK, true);
    }
  }
}
