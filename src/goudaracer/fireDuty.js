/**
 * The missions of the fire brigade (duty.js): drive the fire engine to a burning house in time, and put out all the
 * flames in time with the water cannon. The cannon finds the nearest flame by itself; the player only has to
 * park the truck close enough and hold the button. A flame that is not quite out grows again.
 */

import { Duty, driveTime } from './duty.js';
import { Path } from './sprints.js';
import { pointInRings, traceRings, ROOF_DECK } from './style.js';
import { CANNON_AT } from './firetruck.js';

const RANGE = 28; // metres the water reaches
const FROM_STREET = 24; // metres: there is a spot on the street from which every flame is closer than this
const WATER = 0.42; // share of a flame that goes out per second, right in the jet
const SPLASH = 0.14; // ... and of the flames next to it
const SPLASH_REACH = 5;
const GROW = 0.035; // share that grows back per second
const STREETS = ['residential', 'living_street', 'unclassified', 'tertiary', 'secondary', 'primary'];
const LATE = 'Een andere brandweerauto heeft de brand geblust. Probeer het nog eens: rij snel door en zet de auto dicht bij het vuur!';

/** Surface of a building's outline in square metres */
function surface(pts) {
  let sum = 0;
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) sum += pts[j] * pts[i + 1] - pts[i] * pts[j + 1];
  return Math.abs(sum / 2);
}

/** Places for n flames, spread over a building and all within reach of this spot on the street; null when it does not fit */
function placeFlames(building, n, street) {
  const { bbox, rings } = building;
  const spots = [];
  for (let i = 0; i < 160 && spots.length < 50; i++) {
    const x = bbox.minX + Math.random() * (bbox.maxX - bbox.minX);
    const y = bbox.minY + Math.random() * (bbox.maxY - bbox.minY);
    if (pointInRings(rings, x, y)) spots.push({ x, y });
  }
  if (spots.length < 20) return null;
  // Always the one that is furthest from those chosen already
  const chosen = [spots.pop()];
  while (chosen.length < n) {
    const gap = (p) => Math.min(...chosen.map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
    const best = spots.reduce((a, b) => (gap(b) > gap(a) ? b : a));
    if (gap(best) < 1.2) return null;
    chosen.push(best);
  }
  if (chosen.some((p) => Math.hypot(p.x - street.x, p.y - street.y) > FROM_STREET)) return null;
  return chosen.map((p, i) => ({ ...p, heat: 1, seed: i * 1.7 + Math.random() }));
}

export class FireDuty extends Duty {
  constructor(def, game) {
    super(def, game);
    this.fires = []; // { building, flames, out }
    this.spraying = false; // set from outside: is the button held?
    this.jet = null; // the flame the water goes to
    this.drops = []; // steam where the water lands
    this.hiss = 0;
    this.aim = null; // direction of the cannon
    this.told = false;
  }

  get lateText() {
    return LATE;
  }

  get fire() {
    return this.fires[this.fires.length - 1];
  }

  begin(player) {
    const { sound, toast } = this.game;
    const { street, route, ...fire } = this.findFire(player);
    this.fires.push(fire);
    this.there = false;
    this.jet = null;
    this.target = { x: street.x, y: street.y, emoji: '🔥', name: street.name };
    this.route = route.points;
    this.setClock(driveTime(route.length));
    sound.alarm();
    toast(`🔥 ${this.counter('Brand')}${street.name}!<small>${this.round ? 'Snel door naar de volgende brand!' : 'Rij er snel naartoe. Auto\'s gaan voor je opzij.'}</small>`, 4);
  }

  get keptCall() {
    const { buildings } = this.game.map;
    return { there: this.there, fires: this.fires.map(({ building, flames, out }) => ({ building: buildings.indexOf(building), flames, out })) };
  }

  goOnCall({ there, fires }) {
    const { buildings } = this.game.map;
    this.there = there;
    this.fires = fires.map((f) => ({ ...f, building: buildings[f.building] }));
    // On a newer map it can be another house
    const { building, flames } = this.fire;
    if (!pointInRings(building.rings, flames[0].x, flames[0].y)) throw new Error('This fire is not on the map any more');
  }

  /** A house along a street, at the right distance; every time another one */
  findFire({ x, y, angle }) {
    const { map } = this.game;
    const { flames, near, far } = this.call;
    let spare = null;
    let spareCost = Infinity;
    let detours = 0;
    for (let i = 0; i < 6000; i++) {
      const building = map.buildings[Math.floor(Math.random() * map.buildings.length)];
      const { bbox } = building;
      const cx = (bbox.minX + bbox.maxX) / 2;
      const cy = (bbox.minY + bbox.maxY) / 2;
      const d = Math.hypot(cx - x, cy - y);
      // After many tries further away is fine too
      if (d < near || d > far * (1 + i / 3000) || building.style === ROOF_DECK || !map.inBounds(cx, cy, 80)) continue;
      const m2 = surface(building.pts);
      if (m2 < flames * 9 || m2 > 700) continue;
      const hit = map.nearestEdge(cx, cy, 30, (e) => e.road.carOK && e.road.name && STREETS.includes(e.road.kind));
      if (!hit) continue;
      const spots = placeFlames(building, flames, hit);
      if (!spots) continue;
      const route = map.route(x, y, hit.x, hit.y, 'police-car');
      if (!route) continue;
      const found = { building, flames: spots, out: 0, street: { x: hit.x, y: hit.y, name: hit.edge.road.name }, route };
      // From the second fire on straight ahead: turning a fire engine in a narrow street is hard
      const first = new Path(route.points).at(12);
      const ahead = !this.round || (first.x - x) * Math.cos(angle) + (first.y - y) * Math.sin(angle) > 0;
      if (ahead && route.length < d * 2.2) return found;
      // Else the shortest way of a number of them; turning round counts as a detour
      const cost = route.length + (ahead ? 0 : 500);
      if (cost < spareCost) {
        spare = found;
        spareCost = cost;
      }
      if (++detours >= 12) break;
    }
    return spare;
  }

  /** The nearest burning flame and how far it is */
  nearest({ x, y }) {
    let best = null;
    let dist = Infinity;
    for (const f of this.fire?.flames || []) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (f.heat > 0 && d < dist) {
        best = f;
        dist = d;
      }
    }
    return { flame: best, dist };
  }

  get canSpray() {
    return this.there && this.wait <= 0;
  }

  step(dt, player) {
    const { sound, toast } = this.game;
    for (const f of this.fires) if (!f.flames.some((x) => x.heat > 0)) f.out += dt;
    for (const d of this.drops) d.t += dt;
    this.drops = this.drops.filter((d) => d.t < 1);
    this.jet = null;
    if (this.wait > 0) return;
    const { flame, dist } = this.nearest(player);
    if (!this.there && dist < RANGE - 4) {
      this.there = true;
      this.siren = false;
      this.target = null;
      this.setClock(18 + this.call.flames * 6);
      toast(`💦 Blussen!<small>${this.told ? 'Houd SPUIT ingedrukt tot alle vlammen uit zijn.' : 'Stop bij het vuur en houd SPUIT ingedrukt. Het water vindt de vlammen vanzelf!'}</small>`, 4);
      this.told = true;
    }
    if (!this.there) return;
    for (const f of this.fire.flames) if (f.heat > 0) f.heat = Math.min(1, f.heat + GROW * dt);
    if (!this.spraying) return;
    if (dist > RANGE) {
      if (this.hiss <= 0) toast('💦 Te ver weg!<small>Rij dichter naar het vuur toe.</small>', 1.5);
      this.hiss = this.hiss <= 0 ? 1.5 : this.hiss - dt;
      return;
    }
    // Stay on the same flame until it is out, as long as the water reaches it
    const keep = this.last && this.last.heat > 0 && this.fire.flames.includes(this.last) && Math.hypot(this.last.x - player.x, this.last.y - player.y) < RANGE;
    this.jet = keep ? this.last : flame;
    this.last = this.jet;
    this.aim = Math.atan2(this.jet.y - player.y, this.jet.x - player.x);
    this.hiss -= dt;
    if (this.hiss <= 0) {
      this.hiss = 0.3;
      sound.waterJet();
      this.drops.push({ x: this.jet.x + Math.random() * 2 - 1, y: this.jet.y + Math.random() * 2 - 1, t: 0 });
    }
    for (const f of this.fire.flames) {
      if (f.heat <= 0) continue;
      const near = Math.hypot(f.x - this.jet.x, f.y - this.jet.y);
      if (f !== this.jet && near > SPLASH_REACH) continue;
      f.heat -= (f === this.jet ? WATER : SPLASH) * dt;
      if (f.heat > 0) continue;
      f.heat = 0;
      sound.sizzle();
      for (let i = 0; i < 4; i++) this.drops.push({ x: f.x + Math.random() * 3 - 1.5, y: f.y + Math.random() * 3 - 1.5, t: -i * 0.12 });
    }
    if (this.fire.flames.some((f) => f.heat > 0)) return;
    this.finishCall();
    this.jet = null;
    sound.cheer();
    toast('🎉 De brand is uit!<small>De mensen op straat juichen voor je.</small>', 3);
  }

  /** On the screen, next to the clock */
  get status() {
    if (!this.there || !this.fire) return '';
    const n = this.fire.flames.filter((f) => f.heat > 0).length;
    return n ? `🔥 Nog ${n} ${n === 1 ? 'vlam' : 'vlammen'}` : '✅ Brand uit!';
  }

  /** The burning houses, under everything that drives; angle: how far the map is turned */
  drawUnder(ctx, view, time, angle) {
    for (const { building, flames, out } of this.fires) {
      const { bbox } = building;
      if (bbox.maxX < view.minX - 12 || bbox.minX > view.maxX + 12 || bbox.maxY < view.minY - 12 || bbox.minY > view.maxY + 12) continue;
      traceRings(ctx, building.rings);
      ctx.fillStyle = 'rgba(30,20,16,0.5)';
      ctx.fill('evenodd');
      const heat = flames.reduce((a, f) => a + f.heat, 0) / flames.length;
      if (heat > 0) {
        ctx.fillStyle = `rgba(255,110,20,${(0.18 + Math.sin(time * 9) * 0.05) * heat})`;
        ctx.fill('evenodd');
      }
      // The ones further down the screen in front
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const sorted = [...flames].sort((a, b) => a.x * s + a.y * c - b.x * s - b.y * c);
      for (const f of sorted) this.drawFlame(ctx, f, time, angle, out);
    }
  }

  drawFlame(ctx, { x, y, heat, seed }, time, angle, out) {
    const smoke = heat > 0 ? 1 : Math.max(0, 1 - out / 8);
    if (smoke <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-angle);
    for (let i = 0; i < 4; i++) {
      const k = (time * 0.35 + i / 4 + seed) % 1;
      ctx.beginPath();
      ctx.arc(Math.sin(i * 2.3 + time + seed) * 0.7 + k * 2.5, -1 - k * 9, 0.7 + k * 2, 0, Math.PI * 2);
      ctx.fillStyle = heat > 0 ? `rgba(60,56,60,${0.42 * (1 - k)})` : `rgba(225,230,235,${0.4 * (1 - k) * smoke})`;
      ctx.fill();
    }
    if (heat > 0) {
      const size = 1.1 + heat * 1.9;
      for (let i = -1; i <= 1; i++) {
        const u = i * size * 0.5;
        const v = 0.5 + (i ? 0 : 0.35);
        const high = size * (i ? 1.15 : 1.6) * (1 + Math.sin(time * 12 + seed * 5 + i * 2) * 0.17);
        const wide = size * 0.5;
        for (const [k, color] of [[1, '#ff5a1a'], [0.64, '#ffa726'], [0.34, '#fff176']]) {
          const tip = u + Math.sin(time * 8 + seed + i) * 0.25;
          ctx.beginPath();
          ctx.moveTo(u - wide * k, v);
          ctx.quadraticCurveTo(u - wide * k, v - high * 0.5 * k, tip, v - high * k);
          ctx.quadraticCurveTo(u + wide * k, v - high * 0.5 * k, u + wide * k, v);
          ctx.quadraticCurveTo(u, v + 0.5 * wide * k, u - wide * k, v);
          ctx.fillStyle = color;
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  /** The water cannon and its water, over the truck */
  drawOver(ctx, player, time) {
    const cx = player.x + Math.cos(player.angle) * CANNON_AT;
    const cy = player.y + Math.sin(player.angle) * CANNON_AT;
    const { jet } = this;
    ctx.lineCap = 'round';
    if (jet) {
      const dx = jet.x - cx;
      const dy = jet.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      // Three streams that spread a little, and drops that fly along them
      for (const [w, off, color] of [[1.3, 0, 'rgba(120,200,255,0.45)'], [0.6, 0.25, 'rgba(190,232,255,0.8)'], [0.35, -0.3, 'rgba(255,255,255,0.9)']]) {
        const sway = off + Math.sin(time * 14 + off * 9) * 0.25;
        ctx.beginPath();
        ctx.moveTo(cx + (dx / d) * 1.2, cy + (dy / d) * 1.2);
        ctx.quadraticCurveTo(cx + dx * 0.55 - (dy / d) * sway * 2, cy + dy * 0.55 + (dx / d) * sway * 2, jet.x - (dy / d) * sway, jet.y + (dx / d) * sway);
        ctx.lineWidth = w;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 12; i++) {
        const k = (time * 1.7 + i / 12) % 1;
        const side = Math.sin(i * 4.1) * 1.1 * k;
        ctx.beginPath();
        ctx.arc(cx + dx * k - (dy / d) * side, cy + dy * k + (dx / d) * side, 0.14 + 0.12 * k, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const { x, y, t } of this.drops) {
      if (t < 0) continue;
      ctx.beginPath();
      ctx.arc(x + t, y - t * 3, 0.8 + t * 1.6, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(235,242,248,${0.55 * (1 - t)})`;
      ctx.fill();
    }
    // The cannon itself
    const aim = jet ? this.aim : player.angle;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(aim) * 1.3, cy + Math.sin(aim) * 1.3);
    ctx.lineWidth = 0.42;
    ctx.strokeStyle = '#2a2230';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#8a8f96';
    ctx.fill();
    ctx.lineWidth = 0.12;
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}
