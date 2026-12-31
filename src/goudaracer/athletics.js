/**
 * The athletics track of AV Gouda, seen from the side: a competition against three children of the club, in
 * - the 100 metres: tap as fast as you can (anywhere on the screen, or the space bar) to run faster;
 * - the long jump: tap just before the line to take off, and again to land with your legs forward;
 * - the shot put: tap when the power is high, and again when the arrow points the right way.
 * A place in the first three earns dragons.
 *
 * Each event has a level: who wins gets stronger opponents the next time, who comes last easier ones. It is kept
 * on this device (progress.sport). Your records are in progress.runBest (the average speed in mm/s, so that more
 * is better, as progressMerge.js needs), jumpBest and putBest (cm).
 */

import { ME, RIVALS, POSES, drawAthlete, handOf, runPose, runRate, cheerPose, mixPose } from './athletes.js';
import { Stadium, text } from './stadium.js';
import { roundRect } from './vehicle.js';

const INK = '#2a2230';

/** Where you go in on the map: at the end of the track near the cycle path, the shortest walk from the road */
export const TRACK = {
  id: 'track', name: 'Atletiekbaan AV Gouda', emoji: '🏃', the: 'de atletiekbaan', gate: 'de poort', sign: '🏟️', enter: 'NAAR DE BAAN',
  lat: 52.0268021, lon: 4.6873464,
  angle: 0.42 // the way you walk out
};

// The track on the map, over the plain grass that the map has there: two straights and two bends, in metres
const OVAL = { lat: 52.027206, lon: 4.686518, angle: 0.942, straight: 36, radius: 38, width: 8, lanes: 6 };

export class TrackOnMap {
  constructor(map) {
    Object.assign(this, map.project(OVAL.lat, OVAL.lon));
  }

  draw(ctx, view) {
    const { x, y } = this;
    const { straight, radius, width, lanes } = OVAL;
    const far = straight + radius;
    if (x < view.minX - far || x > view.maxX + far || y < view.minY - far || y > view.maxY + far) return;
    const oval = (r) => {
      ctx.beginPath();
      ctx.arc(straight, 0, r, -Math.PI / 2, Math.PI / 2);
      ctx.arc(-straight, 0, r, Math.PI / 2, Math.PI * 1.5);
      ctx.closePath();
    };
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(OVAL.angle);
    oval(radius);
    ctx.fillStyle = '#d2603a';
    ctx.fill();
    ctx.lineWidth = 0.3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    oval(radius - width);
    ctx.fillStyle = '#6fce54';
    ctx.fill();
    ctx.lineWidth = 0.14;
    ctx.strokeStyle = '#fff';
    for (let i = 0; i <= lanes; i++) {
      oval(radius - 0.4 - (i * (width - 0.4)) / lanes);
      ctx.stroke();
    }
    // The finish, the sand of the long jump and the ring of the shot put
    ctx.fillStyle = '#fff';
    ctx.fillRect(straight - 0.3, radius - width, 0.6, width - 0.4);
    ctx.fillStyle = '#d2603a';
    ctx.fillRect(-30, 24, 26, 1.6);
    ctx.fillStyle = '#f3dca0';
    ctx.fillRect(-4, 23.2, 9, 3.2);
    ctx.beginPath();
    ctx.arc(-32, -8, 1.4, 0, Math.PI * 2);
    ctx.fillStyle = '#c9c3b8';
    ctx.fill();
    ctx.stroke();
    text(ctx, 'AV GOUDA', 0, 0, 9, 'rgba(255,255,255,0.75)', null);
    ctx.restore();
  }
}

const PRIZES = [5, 3, 1, 0]; // dragons for the first place, the second, ...
const MEDALS = ['🥇', '🥈', '🥉', '4️⃣'];
export const LEVELS = 6;
const LANE = 0.68; // metres on screen
const SLANT = 0.6; // the lines across the track lean to the right, so nobody hides the runner in the next lane
const MIN_TAP = 35; // ms: a whole hand on the screen at once is one tap
const ROUNDS = 3;

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const comma = (n) => n.toFixed(2).replace('.', ',');
const metres = (m) => `${comma(m)} m`;
const seconds = (t) => `${comma(t)} s`;
const cm = (m) => Math.round(m * 100) / 100;

function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const touch = () => window.matchMedia?.('(pointer: coarse)').matches;

// ---------- The 100 metres ----------

const DISTANCE = 100;
const TAP_PUSH = 4.7; // how much one tap adds at a standstill (m/s)
const TOP_SPEED = 14; // never reached: a tap adds less the faster you go
const DRAG = 1.5; // share of the speed lost per second
const RIVAL_START = 0.9; // seconds for the others to get going
const RUN_LIMIT = 45; // seconds

export class RunEvent {
  static times = [17, 15.2, 13.8, 12.6, 11.5, 10.6]; // of the best opponent, per level

  constructor(level, deps) {
    this.deps = deps;
    const best = RunEvent.times[level - 1];
    const slower = shuffle([0, 0.7, 1.5]);
    this.runners = RIVALS.map((look, i) => {
      const time = best + slower[i] + rand(-0.15, 0.15);
      return { look, x: 0, v: 0, effort: 0, phase: i, lane: i, time: null, wobble: rand(0, 6), full: DISTANCE / (time - RIVAL_START) };
    });
    this.me = { look: ME, x: 0, v: 0, effort: 0, phase: 0, lane: 3, time: null };
    this.runners.push(this.me);
    this.state = 'marks';
    this.t = 0; // in this state
    this.clock = 0; // since the shot
    this.wait = rand(1.1, 2.2); // between "set" and the shot
    this.held = 0; // seconds your taps do not count, after a false start
    this.early = false;
    this.camera = -4;
    this.pulse = 0;
  }

  tap() {
    if (this.state === 'set' && !this.early) {
      this.early = true;
      this.deps.sound.beep();
    }
    if (this.state !== 'run' || this.held > 0 || this.me.time !== null) return;
    this.me.v += TAP_PUSH * (1 - this.me.v / TOP_SPEED);
    this.pulse = 1;
    this.deps.sound.step();
  }

  update(dt) {
    this.t += dt;
    this.pulse = Math.max(0, this.pulse - dt * 7);
    if (this.state === 'marks' && this.t > 1.5) this.next('set');
    else if (this.state === 'set' && this.t > this.wait) {
      this.next('run');
      this.held = this.early ? 0.7 : 0;
      this.deps.sound.gun();
      this.deps.sound.cheer();
    } else if (this.state === 'run') this.race(dt);
    else if (this.state === 'after') {
      this.move(dt); // the others run on to the finish
      if (this.t > 2.4) this.finish();
    }
    const want = this.me.x - 4;
    this.camera += (want - this.camera) * Math.min(1, dt * 5);
  }

  next(state) {
    this.state = state;
    this.t = 0;
  }

  step(r, dt, v) {
    r.v = v;
    const before = r.x;
    r.x += v * dt;
    r.phase += runRate(v) * dt;
    r.effort += (clamp(v / 9) - r.effort) * Math.min(1, dt * 6); // smooth, though every tap is a jump in speed
    if (r.time === null && r.x >= DISTANCE) r.time = this.clock - (v > 0 ? ((r.x - DISTANCE) / (r.x - before)) * dt : 0);
  }

  move(dt) {
    this.clock += dt;
    for (const r of this.runners) {
      if (r === this.me && r.time === null) this.step(r, dt, r.v * Math.exp(-DRAG * dt));
      else if (r.time !== null) this.step(r, dt, Math.max(0, r.v - 3 * dt));
      else this.step(r, dt, r.full * (1 - Math.exp(-this.clock / RIVAL_START)) * (1 + 0.05 * Math.sin(this.clock * 1.3 + r.wobble)));
    }
  }

  race(dt) {
    this.held = Math.max(0, this.held - dt);
    this.move(dt);
    if (this.me.time !== null) {
      this.deps.sound.cheer();
      this.next('after');
    } else if (this.t > RUN_LIMIT) this.next('after');
  }

  finish() {
    this.deps.finish(this.runners.map((r) => {
      // Who was still running gets the time they would have had
      const time = r.time ?? (r === this.me ? null : this.clock + (DISTANCE - r.x) / r.full);
      const shown = time === null ? null : cm(time);
      return { look: r.look, score: shown === null ? null : -shown, shown: shown === null ? '–' : seconds(shown) };
    }));
  }

  view(w, h, s) {
    return { x: Math.min(this.camera, DISTANCE + 4), ground: h * 0.5, cheer: this.state === 'run' || this.state === 'after' ? 1 : 0.1 };
  }

  draw(ctx, view) {
    const { w, s, x, ground, u, time } = view;
    const X = (m) => (m - x) * s;
    const deep = LANE * 4 * s; // of the track, on screen
    ctx.fillStyle = '#d2603a';
    ctx.fillRect(0, ground, w, deep);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 0.05 * s;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      ctx.moveTo(0, ground + i * LANE * s);
      ctx.lineTo(w, ground + i * LANE * s);
    }
    ctx.stroke();
    // A line every ten metres, with the distance in the grass
    for (let m = 0; m <= DISTANCE; m += 10) {
      if (X(m) < -deep * SLANT - 60 || X(m) > w + 60) continue;
      ctx.beginPath();
      ctx.moveTo(X(m), ground + deep);
      ctx.lineTo(X(m) + deep * SLANT, ground);
      ctx.lineWidth = 0.06 * s;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.stroke();
      if (m && m < DISTANCE) text(ctx, `${m} m`, X(m), ground + deep + 0.28 * s, 0.32 * s);
    }
    // The finish: a chequered line and an arch
    if (X(DISTANCE) < w + 200) {
      const size = 0.17 * s;
      const back = X(DISTANCE) + deep * SLANT; // where the line ends, at the far side
      ctx.save();
      ctx.transform(1, 0, -SLANT, 1, back + ground * SLANT, 0);
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 16; j++) {
          ctx.fillStyle = (i + j) % 2 ? '#fff' : INK;
          ctx.fillRect(i * size, ground + j * size, size, size + 0.5);
        }
      }
      ctx.restore();
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(back - 0.05 * s, ground - 3 * s, 0.12 * s, 3 * s);
      roundRect(ctx, back - 1.3 * s, ground - 3.5 * s, 2.6 * s, 0.7 * s, 0.12 * s);
      ctx.fill();
      text(ctx, '🏁 FINISH', back, ground - 3.14 * s, 0.4 * s, INK, null);
    }
    for (const r of this.runners) {
      const px = X(r.x) + (3 - r.lane + 0.18) * LANE * SLANT * s;
      if (px < -s || px > w + s) continue;
      ctx.save();
      ctx.translate(px, ground + (r.lane + 0.82) * LANE * s);
      ctx.scale(s, s);
      const happy = r.time !== null;
      drawAthlete(ctx, r.look, this.pose(r, time), { happy });
      if (r !== this.me) text(ctx, r.look.name, 0, -2.12, 0.24);
      else if (this.state !== 'after') text(ctx, '▼', 0, -2.15 - Math.abs(Math.sin(time * 4)) * 0.12, 0.34, '#ffd23f');
      ctx.restore();
    }
    this.drawHud(ctx, view, u);
  }

  pose(r, time) {
    if (this.state === 'marks') return POSES.marks;
    if (this.state === 'set') return mixPose(POSES.marks, POSES.set, this.t * 5);
    if (r.v < 0.4) return this.state === 'after' && r.time !== null ? cheerPose(time) : POSES.stand;
    // Low out of the start, and up straight in the first seconds
    const running = runPose(r.phase, r.effort, this.state === 'run' ? clamp(1 - this.t / 1.8) : 0);
    return this.state === 'run' && this.t < 0.35 ? mixPose(POSES.set, running, this.t / 0.35) : running;
  }

  drawHud(ctx, { w, h, u, time }) {
    if (this.state === 'marks') banner(ctx, w, h, u, 'Op je plaatsen…');
    else if (this.state === 'set') banner(ctx, w, h, u, this.early ? 'Te vroeg!' : 'Klaar…', this.early ? 'Wacht op het startschot' : '');
    else if (this.state === 'run' && this.t < 1.1) banner(ctx, w, h, u, '💥 PANG!', this.held > 0 ? 'Valse start: even wachten…' : 'Rennen!');
    else if (this.state === 'after' && this.me.time !== null) banner(ctx, w, h, u, `⏱ ${seconds(this.me.time)}`);
    if (this.state !== 'run') return;
    text(ctx, `⏱ ${this.clock.toFixed(1).replace('.', ',')}`, w / 2, h - 118 * u, 30 * u);
    // How fast you go
    const width = Math.min(w * 0.42, 340 * u);
    meter(ctx, (w - width) / 2, h - 86 * u, width, 26 * u, clamp(this.me.v / 11), '#ffd23f');
    text(ctx, `${Math.round(this.me.v * 3.6)} km/u`, w / 2, h - 73 * u, 19 * u);
    text(ctx, touch() ? 'Tik zo snel als je kunt!' : 'Druk zo snel als je kunt op de spatiebalk!', w / 2, h - 34 * u, 24 * u, '#ffd23f');
    // Two thumbs, one after the other
    for (const side of [0, 1]) {
      const r = (46 + (Math.sin(time * 14 + side * Math.PI) > 0 ? 8 : 0) + this.pulse * 6) * u;
      const cx = side ? w - 74 * u : 74 * u;
      ctx.beginPath();
      ctx.arc(cx, h - 78 * u, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fill();
      ctx.lineWidth = 4 * u;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.stroke();
      text(ctx, '👆', cx, h - 76 * u, 40 * u, '#fff', null);
    }
  }
}

// ---------- What the long jump and the shot put share: three turns, and the best one counts ----------

class FieldEvent {
  /** best: what the best opponent reaches (metres) */
  constructor(best, deps) {
    this.deps = deps;
    const share = shuffle([1, 0.93, 0.86]);
    this.athletes = RIVALS.map((look, i) => {
      const top = best * share[i] * rand(0.98, 1.02);
      const good = Math.floor(rand(0, ROUNDS));
      const turns = Array.from({ length: ROUNDS }, (_, n) => (n === good ? cm(top) : Math.random() < 0.15 ? 0 : cm(top * rand(0.82, 0.98))));
      return { look, turns, best: 0 };
    });
    this.mine = { look: ME, turns: [], best: 0 };
    this.athletes.push(this.mine);
    this.round = 0;
    this.camera = 0;
    this.cheer = 0;
    this.startTurn();
  }

  get ranking() {
    return [...this.athletes].sort((a, b) => b.best - a.best || (a === this.mine ? -1 : b === this.mine ? 1 : 0));
  }

  next(state) {
    this.state = state;
    this.t = 0;
  }

  /** The end of your turn: 0 metres when it does not count */
  score(distance) {
    this.last = distance;
    this.record = distance > this.mine.best && this.round > 0;
    this.mine.turns.push(distance);
    this.mine.best = Math.max(this.mine.best, distance);
    this.next('scored');
    if (distance) {
      this.cheer = 1;
      this.deps.sound.cheer();
    } else this.deps.sound.sad();
  }

  update(dt) {
    this.t += dt;
    this.cheer = Math.max(0.05, this.cheer - dt * 0.35);
    if (this.state === 'scored' && this.t > 2.2) {
      for (const a of this.athletes) if (a !== this.mine) a.best = Math.max(a.best, a.turns[this.round]);
      this.next('others');
    } else if (this.state === 'others' && this.t > 2.4) {
      this.round++;
      if (this.round < ROUNDS) this.startTurn();
      else {
        this.next('over');
        this.deps.finish(this.athletes.map((a) => ({ look: a.look, score: a.best || null, shown: a.best ? metres(a.best) : '–' })));
      }
    } else this.play(dt);
  }

  /** Flags where the others came to, and yours */
  drawFlags(ctx, view, y) {
    const { s, x } = view;
    for (const a of this.athletes) {
      if (!a.best) continue;
      const px = (a.best - x) * s;
      ctx.fillStyle = INK;
      ctx.fillRect(px - 0.025 * s, y - 0.95 * s, 0.05 * s, 0.95 * s);
      ctx.beginPath();
      ctx.moveTo(px, y - 0.95 * s);
      ctx.lineTo(px + 0.5 * s, y - 0.77 * s);
      ctx.lineTo(px, y - 0.6 * s);
      ctx.closePath();
      ctx.fillStyle = a.look.shirt;
      ctx.fill();
      ctx.lineWidth = 0.03 * s;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }

  /** The best results so far */
  drawBoard(ctx, { w, u }) {
    const row = 27 * u;
    const width = 196 * u;
    const x = w - width - 12 * u;
    const y = 70 * u;
    roundRect(ctx, x, y, width, row * 5 + 14 * u, 14 * u);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fill();
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${16 * u}px system-ui, sans-serif`;
    ctx.fillStyle = '#ffd23f';
    ctx.textAlign = 'left';
    ctx.fillText(`Beurt ${Math.min(ROUNDS, this.round + 1)} van ${ROUNDS}`, x + 14 * u, y + 20 * u);
    this.ranking.forEach((a, i) => {
      const cy = y + 20 * u + row * (i + 1);
      ctx.beginPath();
      ctx.arc(x + 20 * u, cy, 7 * u, 0, Math.PI * 2);
      ctx.fillStyle = a.look.shirt;
      ctx.fill();
      ctx.fillStyle = a === this.mine ? '#ffd23f' : '#fff';
      ctx.textAlign = 'left';
      ctx.fillText(a.look.name, x + 36 * u, cy);
      ctx.textAlign = 'right';
      ctx.fillText(a.best ? metres(a.best) : '–', x + width - 14 * u, cy);
    });
  }

  /** What to say between the turns; returns true when it did */
  drawResult(ctx, { w, h, u }) {
    if (this.state === 'scored') banner(ctx, w, h, u, this.last ? metres(this.last) : '🚩 Ongeldig!', this.remark());
    else if (this.state === 'others') banner(ctx, w, h, u, 'De anderen zijn geweest!', this.standing());
    else return false;
    return true;
  }

  standing() {
    const place = this.ranking.indexOf(this.mine);
    if (!this.mine.best) return 'Jij hebt nog geen afstand';
    return place === 0 ? '🥇 Jij staat eerste!' : `${MEDALS[place]} Jij staat ${['', 'tweede', 'derde', 'vierde'][place]}`;
  }
}

// ---------- The long jump ----------

const RUN_UP = 24; // metres before the line
const LINE_GRACE = 0.25; // metres over the line that still count: a foot on the board
const GOOD_ZONE = 0.7; // the green metres before the line
const FLIGHT = 5.6; // metres you jump
const LEGS = 1.2; // metres more with your legs forward at the right moment
const AIR = 1.3; // seconds
const LAND_AT = AIR - 0.3; // the best moment for the second tap
const LAND_SPREAD = 0.45; // seconds too early or too late that earn nothing

export class JumpEvent extends FieldEvent {
  static best = [4.3, 4.9, 5.4, 5.8, 6.15, 6.45]; // of the best opponent, per level

  constructor(level, deps) {
    super(JumpEvent.best[level - 1], deps);
  }

  startTurn() {
    this.next('ready');
    this.x = -RUN_UP;
    this.v = 0;
    this.phase = 0;
    this.lift = 0;
    this.legs = null; // how well the second tap was timed, 0 to 1
    this.top = rand(7.3, 8.7); // never quite the same, so you have to look
    this.camera = -RUN_UP - 3;
  }

  tap() {
    if (this.state === 'ready' && this.t > 0.4) this.next('run');
    else if (this.state === 'run' && this.x > -7) {
      this.from = this.x;
      this.gap = Math.max(0, -this.x);
      this.next('air');
      this.deps.sound.boing();
    } else if (this.state === 'air' && this.legs === null) {
      this.legs = clamp(1 - Math.abs(this.t - LAND_AT) / LAND_SPREAD);
      this.legsAt = this.t;
      this.legsX = this.x;
      this.deps.sound.correct();
    }
  }

  play(dt) {
    if (this.state === 'run') {
      this.v = Math.min(this.top, this.v + 5.5 * dt);
      this.x += this.v * dt;
      this.phase += runRate(this.v) * dt;
      if (this.x > LINE_GRACE) this.next('foul');
    } else if (this.state === 'foul') {
      this.v = Math.max(0, this.v - 9 * dt);
      this.x += this.v * dt;
      this.phase += runRate(this.v) * dt;
      if (this.t > 0.7) this.score(0);
    } else if (this.state === 'air') {
      const k = Math.min(1, this.t / AIR);
      // The second tap changes how far you still go
      this.x = this.legs === null ? this.from + FLIGHT * k
        : this.legsX + (this.landing() - this.legsX) * clamp((this.t - this.legsAt) / (AIR - this.legsAt));
      this.lift = 4 * 1.35 * k * (1 - k);
      if (k === 1) {
        this.lift = 0;
        this.x = this.landing();
        this.deps.sound.sand();
        // Measured from the line, so what you took off too early is lost
        this.score(cm(this.x));
      }
    }
    const want = this.state === 'ready' ? this.x - 3 : Math.min(this.x - 3.5, 0.5);
    this.camera += (want - this.camera) * Math.min(1, dt * 7);
  }

  landing() {
    return Math.min(0, this.from) + FLIGHT + LEGS * (this.legs || 0);
  }

  remark() {
    if (!this.last) return 'Je was over de lijn. Tik iets eerder!';
    if (this.gap < 0.3 && this.legs > 0.75) return '🌟 Perfecte sprong!';
    if (this.gap >= 0.8) return `Afzet ${comma(this.gap)} m te vroeg: wacht iets langer`;
    if (this.legs === null) return 'Tik ook in de lucht: benen naar voren!';
    return this.legs > 0.75 ? 'Mooi geland!' : 'Goede afzet! Land met je benen op het juiste moment';
  }

  view(w, h) {
    return { x: this.camera, ground: h * 0.52, cheer: this.cheer };
  }

  draw(ctx, view) {
    const { w, h, s, x, ground, u, time } = view;
    const X = (m) => (m - x) * s;
    const top = ground + 0.75 * s;
    const depth = 1.05 * s;
    ctx.fillStyle = '#d2603a';
    ctx.fillRect(0, top, Math.max(0, X(0.6)), depth);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 0.05 * s;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.lineTo(X(0.6), top);
    ctx.moveTo(0, top + depth);
    ctx.lineTo(X(0.6), top + depth);
    ctx.stroke();
    // Where to take off, and the board
    ctx.fillStyle = 'rgba(120, 230, 90, 0.85)';
    ctx.fillRect(X(-GOOD_ZONE), top, GOOD_ZONE * s, depth);
    ctx.fillStyle = '#fff';
    ctx.fillRect(X(0), top, 0.2 * s, depth);
    ctx.fillStyle = '#e8443a';
    ctx.fillRect(X(0.2), top, 0.08 * s, depth);
    if (this.state === 'run' || this.state === 'ready') {
      text(ctx, '👇', X(-GOOD_ZONE / 2), top - (0.5 + Math.abs(Math.sin(time * 4)) * 0.2) * s, 0.5 * s, '#fff', null);
    }
    // The sand, with the metres
    roundRect(ctx, X(0.9), top - 0.2 * s, 8.6 * s, depth + 0.4 * s, 0.15 * s);
    ctx.fillStyle = '#f3dca0';
    ctx.fill();
    ctx.lineWidth = 0.06 * s;
    ctx.strokeStyle = '#b98f4a';
    ctx.stroke();
    for (let m = 2; m <= 9; m++) {
      ctx.fillStyle = 'rgba(160,115,50,0.45)';
      ctx.fillRect(X(m) - 0.02 * s, top - 0.2 * s, 0.04 * s, depth + 0.4 * s);
      text(ctx, `${m}`, X(m), top + depth + 0.45 * s, 0.34 * s);
    }
    this.drawFlags(ctx, view, top - 0.15 * s);

    ctx.save();
    ctx.translate(X(this.x), top + depth * 0.62);
    ctx.scale(s, s);
    const landed = this.state === 'scored' && this.last > 0;
    const shown = this.state !== 'others' && this.state !== 'over';
    if (landed && this.t < 0.5) {
      // Sand flies up
      ctx.fillStyle = '#e6c67e';
      for (let i = 0; i < 12; i++) {
        const a = Math.PI + (i / 11) * Math.PI;
        const d = this.t * (2 + (i % 3));
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d * 0.8 + this.t * this.t * 5, 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (shown) drawAthlete(ctx, ME, this.pose(time), { lift: this.lift, happy: landed });
    // Two circles that meet at the moment to land
    if (this.state === 'air' && this.legs === null && this.t < LAND_AT + 0.25) {
      ctx.lineWidth = 0.07;
      ctx.strokeStyle = '#7dff5a';
      ctx.beginPath();
      ctx.arc(0, -1 - this.lift, 1.05, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffd23f';
      ctx.beginPath();
      ctx.arc(0, -1 - this.lift, 1.05 + Math.max(-0.4, (LAND_AT - this.t) * 1.8), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    this.drawBoard(ctx, view);
    if (this.drawResult(ctx, view)) return;
    if (this.state === 'foul') banner(ctx, w, h, u, '🚩 Over de lijn!');
    const tapWord = touch() ? 'Tik' : 'Druk op de spatiebalk';
    const hint = this.state === 'ready' ? `${tapWord} om te gaan rennen`
      : this.state === 'run' ? `${tapWord} in het groene vak, net voor de lijn!`
        : this.state === 'air' ? (this.legs === null ? `${tapWord} als de cirkels elkaar raken!` : this.legs > 0.75 ? '🌟 Perfect!' : this.legs > 0.35 ? '👍 Goed!' : 'Bijna!') : '';
    if (hint) text(ctx, hint, w / 2, h - 48 * u, 27 * u, '#ffd23f');
  }

  pose(time) {
    if (this.state === 'ready') return POSES.stand;
    if (this.state === 'run') return runPose(this.phase, clamp(this.v / 9));
    if (this.state === 'foul') return this.v > 0.5 ? runPose(this.phase, clamp(this.v / 9)) : POSES.sad;
    if (this.state === 'air') {
      if (this.legs !== null) return mixPose(POSES.fly, POSES.reach, (this.t - this.legsAt) / 0.15);
      return mixPose(runPose(this.phase, 1), POSES.fly, this.t / 0.2);
    }
    if (!this.last) return POSES.sad;
    return this.t < 0.7 ? POSES.sit : cheerPose(time);
  }
}

// ---------- The shot put ----------

const GRAVITY = 9.81;
const SWEEP = 1.45; // seconds for the power to go up and down
const ANGLE_LOW = 0.12; // radians
const ANGLE_HIGH = 1.32;
const ANGLE_BEST = 0.74;
const PUSH_TIME = 0.28; // seconds between the second tap and letting go

/** Up and down between 0 and 1 */
const zigzag = (t) => 1 - Math.abs(1 - ((t * 2) % 2));

/** The throw from height h0: how fast the ball leaves, and how long it flies. Aiming well makes it stronger too */
function putBall(power, angle, h0) {
  const aim = clamp(1 - Math.abs(angle - ANGLE_BEST) / 0.6);
  const v = 5.8 + 3.7 * power * power + 2.5 * power * aim;
  const up = v * Math.sin(angle);
  return { v, time: (up + Math.sqrt(up * up + 2 * GRAVITY * h0)) / GRAVITY };
}

export class PutEvent extends FieldEvent {
  static best = [8, 10, 11.8, 13.3, 14.6, 15.7]; // of the best opponent, per level

  constructor(level, deps) {
    super(PutEvent.best[level - 1], deps);
  }

  startTurn() {
    this.next('power');
    this.power = 0;
    this.angle = ANGLE_LOW;
    this.ball = null;
    this.camera = -3.2;
    this.sweep = SWEEP * rand(0.85, 1.1);
  }

  tap() {
    if (this.state === 'power' && this.t > 0.4) {
      this.next('angle');
      this.deps.sound.beep();
    } else if (this.state === 'angle' && this.t > 0.15) {
      this.next('push');
      this.deps.sound.beep(true);
    }
  }

  play(dt) {
    if (this.state === 'power') this.power = zigzag(this.t / this.sweep);
    else if (this.state === 'angle') this.angle = ANGLE_LOW + (ANGLE_HIGH - ANGLE_LOW) * zigzag(this.t / this.sweep);
    else if (this.state === 'push' && this.t > PUSH_TIME) {
      const hand = handOf(POSES.push);
      const { v, time } = putBall(this.power, this.angle, -hand.y);
      this.ball = { x0: hand.x, y0: -hand.y, vx: v * Math.cos(this.angle), vy: v * Math.sin(this.angle), time, x: hand.x, y: -hand.y };
      this.deps.sound.swish();
      this.next('fly');
    } else if (this.state === 'fly') {
      const b = this.ball;
      const t = Math.min(this.t, b.time);
      b.x = b.x0 + b.vx * t;
      b.y = Math.max(0, b.y0 + b.vy * t - (GRAVITY / 2) * t * t);
      if (t === b.time) {
        this.deps.sound.bump();
        this.score(cm(b.x));
      }
    }
    const want = this.ball ? Math.max(-3.2, this.ball.x - 5) : -3.2;
    this.camera += (want - this.camera) * Math.min(1, dt * 6);
  }

  remark() {
    const off = this.angle - ANGLE_BEST;
    if (this.power > 0.9 && Math.abs(off) < 0.15) return '🌟 Perfecte stoot!';
    if (Math.abs(off) > 0.28) return off > 0 ? 'Te hoog: richt iets lager' : 'Te laag: richt iets hoger';
    return this.power < 0.75 ? 'Goed gericht! Nu nog meer kracht' : 'Sterk gestoten!';
  }

  view(w, h) {
    return { x: this.camera, ground: h * 0.54, cheer: this.cheer };
  }

  draw(ctx, view) {
    const { w, h, s, x, ground, u, time } = view;
    const X = (m) => (m - x) * s;
    const base = ground + 1.25 * s;
    // The field: a lighter strip that gets wider, with a line every two metres
    ctx.fillStyle = '#7bd35f';
    ctx.beginPath();
    ctx.moveTo(X(0), base - 0.1 * s);
    ctx.lineTo(X(22), base - 0.95 * s);
    ctx.lineTo(X(22), base + 0.95 * s);
    ctx.lineTo(X(0), base + 0.1 * s);
    ctx.closePath();
    ctx.fill();
    const chalk = () => {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 0.05 * s;
      ctx.stroke();
    };
    chalk();
    for (let m = 2; m <= 20; m += 2) {
      const half = (0.1 + (m / 22) * 0.85) * s;
      ctx.beginPath();
      ctx.moveTo(X(m), base - half);
      ctx.quadraticCurveTo(X(m) + 0.12 * s, base, X(m), base + half);
      chalk();
      text(ctx, `${m}`, X(m), base + half + 0.28 * s, 0.32 * s);
    }
    this.drawFlags(ctx, view, base - 0.25 * s);
    // The ring you stand in
    ctx.beginPath();
    ctx.ellipse(X(-0.2), base, 0.95 * s, 0.28 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#c9c3b8';
    ctx.fill();
    ctx.lineWidth = 0.07 * s;
    ctx.strokeStyle = '#fff';
    ctx.stroke();

    const pose = this.pose(time);
    ctx.save();
    ctx.translate(X(0), base);
    ctx.scale(s, s);
    drawAthlete(ctx, ME, pose, { happy: this.state === 'scored' });
    const hand = this.ball || handOf(pose);
    const by = this.ball ? -this.ball.y : hand.y - 0.08;
    if (this.ball) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(hand.x, 0.02, 0.17, 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(hand.x, this.ball ? by - 0.13 : by, 0.14, 0, Math.PI * 2);
    ctx.fillStyle = '#5b6470';
    ctx.fill();
    ctx.lineWidth = 0.04;
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (this.state === 'angle' || this.state === 'push') this.drawArrow(ctx);
    ctx.restore();

    this.drawBoard(ctx, view);
    if (this.drawResult(ctx, view)) return;
    const width = Math.min(w * 0.7, 460 * u);
    const mx = (w - width) / 2;
    const tapWord = touch() ? 'Tik' : 'Druk op de spatiebalk';
    if (this.state === 'power' || this.state === 'angle' || this.state === 'push') {
      meter(ctx, mx, h - 116 * u, width, 38 * u, this.power, null);
      text(ctx, '💪 KRACHT', w / 2, h - 97 * u, 20 * u);
    }
    if (this.state === 'power') text(ctx, `${tapWord} als de balk vol is!`, w / 2, h - 46 * u, 27 * u, '#ffd23f');
    if (this.state === 'angle') text(ctx, `${tapWord} als de pijl in het groen staat!`, w / 2, h - 46 * u, 27 * u, '#ffd23f');
  }

  /** Which way the ball will go, with the best directions in green */
  drawArrow(ctx) {
    const cx = 0.35;
    const cy = -1.55;
    const slice = (from, to, color) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 1.75, -to, -from);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    slice(ANGLE_LOW, ANGLE_HIGH, 'rgba(255,255,255,0.45)');
    slice(ANGLE_BEST - 0.14, ANGLE_BEST + 0.14, 'rgba(90, 220, 60, 0.85)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-this.angle);
    ctx.beginPath();
    ctx.moveTo(0, -0.05);
    ctx.lineTo(1.6, -0.05);
    ctx.lineTo(1.6, -0.18);
    ctx.lineTo(2, 0);
    ctx.lineTo(1.6, 0.18);
    ctx.lineTo(1.6, 0.05);
    ctx.lineTo(0, 0.05);
    ctx.closePath();
    ctx.fillStyle = '#e8443a';
    ctx.fill();
    ctx.lineWidth = 0.04;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }

  pose(time) {
    if (this.state === 'power') return mixPose(POSES.hold, POSES.wind, this.power);
    if (this.state === 'angle') return POSES.wind;
    if (this.state === 'push') return mixPose(POSES.wind, POSES.push, this.t / PUSH_TIME);
    if (this.state === 'fly') return POSES.push;
    if (this.state === 'scored' && this.t > 0.2) return cheerPose(time);
    return this.state === 'scored' ? POSES.push : POSES.stand;
  }
}

// ---------- Drawing on the screen, in pixels ----------

function banner(ctx, w, h, u, words, sub = '') {
  const y = h * 0.27;
  const size = Math.min(58 * u, (w * 1.45) / words.length);
  text(ctx, words, w / 2, y, size);
  if (sub) text(ctx, sub, w / 2, y + size * 0.55 + 22 * u, Math.min(27 * u, (w * 1.75) / sub.length), '#ffd23f');
}

/** A bar that fills up; without a colour it goes from red to green */
function meter(ctx, x, y, w, h, k, color) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (color) ctx.fillStyle = color;
  else {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#e8443a');
    g.addColorStop(0.55, '#ffb52e');
    g.addColorStop(0.88, '#ffe14d');
    g.addColorStop(0.92, '#46d12f');
    ctx.fillStyle = g;
  }
  ctx.fillRect(x, y, w * k, h);
  ctx.restore();
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.lineWidth = Math.max(2, h * 0.1);
  ctx.strokeStyle = '#fff';
  ctx.stroke();
}

// ---------- The competition ----------

export const EVENTS = [
  {
    id: 'run', emoji: '🏃', title: '100 meter', make: RunEvent, record: 'runBest',
    how: 'Tik zo snel als je kunt, dan ren je harder! Met twee duimen om en om gaat het snelst. Wacht wel op het startschot.',
    keys: 'Druk zo snel als je kunt op de spatiebalk, dan ren je harder! Wacht wel op het startschot.',
    // From the result to the record and back
    save: (score) => Math.round((DISTANCE / -score) * 1000), show: (saved) => seconds((DISTANCE / saved) * 1000)
  },
  {
    id: 'jump', emoji: '🦘', title: 'Verspringen', make: JumpEvent, record: 'jumpBest',
    how: 'Het gaat om de timing! Tik net voor de lijn om te springen, en nog een keer in de lucht om goed te landen. Je hebt 3 beurten.',
    keys: 'Het gaat om de timing! Druk net voor de lijn op de spatiebalk om te springen, en nog een keer in de lucht om goed te landen. Je hebt 3 beurten.',
    save: (score) => Math.round(score * 100), show: (saved) => metres(saved / 100)
  },
  {
    id: 'put', emoji: '💪', title: 'Kogelstoten', make: PutEvent, record: 'putBest',
    how: 'Het gaat om de timing! Tik als de krachtbalk vol is, en daarna als de pijl in het groen staat. Je hebt 3 beurten.',
    keys: 'Het gaat om de timing! Druk op de spatiebalk als de krachtbalk vol is, en daarna als de pijl in het groen staat. Je hebt 3 beurten.',
    save: (score) => Math.round(score * 100), show: (saved) => metres(saved / 100)
  }
];

/** Puts the results in order; with the same result you are in front. No result comes last */
export function rank(results) {
  const value = (r) => (r.score === null ? -Infinity : r.score);
  return [...results].sort((a, b) => (value(a) === value(b) ? (b.look.me ? 1 : 0) - (a.look.me ? 1 : 0) : value(b) - value(a)));
}

export class Athletics {
  /**
   * deps: canvas, progress, tally, sound, showDialog(html, handlers), play() closes the dialog and goes on, hold() stops the
   * game for a dialog, playing(): are you on the track and is the game going?, earn(dragons), save(), exit(), menu()
   */
  constructor(deps) {
    this.deps = deps;
    this.stadium = new Stadium();
    this.event = null;
    this.kind = null;
    this.time = 0;
    this.lastTap = 0;
    this.shownAt = 0;
    deps.canvas.addEventListener('pointerdown', () => this.tap());
    window.addEventListener('keydown', (e) => {
      if (e.key === ' ' && !e.repeat) this.tap();
    });
  }

  get label() {
    return this.kind ? `${this.kind.emoji} Niveau ${this.level(this.kind)}` : `${TRACK.emoji} ${TRACK.name}`;
  }

  level(kind) {
    return clamp(Math.round(this.deps.progress.sport?.[kind.id]) || 1, 1, LEVELS);
  }

  tap() {
    if (!this.event || !this.deps.playing()) return;
    const now = performance.now();
    if (now - this.lastTap < MIN_TAP) return;
    this.lastTap = now;
    this.event.tap();
  }

  /** You come onto the track: choose an event */
  enter() {
    this.event = null;
    this.kind = null;
    this.choose();
  }

  /** A dialog whose buttons only work after a moment: you may still be tapping as fast as you can */
  dialog(html, handlers) {
    this.deps.hold();
    this.shownAt = performance.now();
    const guarded = Object.entries(handlers).map(([id, run]) => [id, () => {
      if (performance.now() - this.shownAt > 600) run();
    }]);
    this.deps.showDialog(html, Object.fromEntries(guarded));
  }

  choose() {
    this.event = null;
    this.kind = null;
    const { progress } = this.deps;
    const handlers = { 'at-exit': () => this.deps.exit() };
    const buttons = EVENTS.map((kind) => {
      handlers[`at-${kind.id}`] = () => this.explain(kind);
      const best = progress[kind.record];
      return `<button class="btn" id="at-${kind.id}">
        <span class="emoji">${kind.emoji}</span>
        <span class="label">${kind.title}<small style="display:block;font-weight:600">${best ? `Jouw record: ${kind.show(best)}` : 'Nog geen record'}</small></span>
        <span class="stars">niveau ${this.level(kind)}</span>
      </button>`;
    }).join('');
    this.dialog(`
      <h2>🏟️ ${TRACK.name}</h2>
      <div class="license">Win van Sem, Noor en Daan!<br>🥇 ${PRIZES[0]} draken &nbsp; 🥈 ${PRIZES[1]} draken &nbsp; 🥉 ${PRIZES[2]} draak</div>
      ${buttons}
      <button class="btn small" id="at-exit">🚪 Terug naar buiten</button>
    `, handlers);
  }

  explain(kind) {
    this.dialog(`
      <div class="big">${kind.emoji}</div>
      <h2>${kind.title}</h2>
      <p>${touch() ? kind.how : kind.keys}</p>
      <button class="btn primary" id="at-go">Start! ▶</button>
      <button class="btn small" id="at-back">Ander onderdeel</button>
    `, { 'at-go': () => this.start(kind), 'at-back': () => this.choose() });
  }

  start(kind) {
    this.kind = kind;
    this.event = new kind.make(this.level(kind), { sound: this.deps.sound, finish: (results) => this.finish(results) });
    this.deps.play();
  }

  /** The pause button */
  pause() {
    this.dialog(`
      <h2>Pauze</h2>
      <button class="btn primary" id="at-resume">Verder ▶</button>
      <button class="btn small" id="at-back">Ander onderdeel</button>
      <button class="btn small" id="at-exit">🚪 Terug naar buiten</button>
      <button class="btn small" id="at-menu">Menu</button>
    `, {
      'at-resume': () => this.deps.play(), 'at-back': () => this.choose(),
      'at-exit': () => this.deps.exit(), 'at-menu': () => this.deps.menu()
    });
  }

  /** results: { look, score (more is better, or null), shown } of everybody */
  finish(results) {
    const { progress, sound } = this.deps;
    const { kind } = this;
    const order = rank(results);
    const place = order.findIndex((r) => r.look.me);
    const mine = order[place];
    const prize = mine.score === null ? 0 : PRIZES[place];
    const level = this.level(kind);
    const newLevel = clamp(level + (place === 0 ? 1 : place === order.length - 1 ? -1 : 0), 1, LEVELS);
    progress.sport = { ...progress.sport, [kind.id]: newLevel };
    let record = false;
    if (mine.score !== null) {
      const saved = kind.save(mine.score);
      record = saved > (progress[kind.record] || 0);
      if (record) progress[kind.record] = saved;
    }
    this.deps.tally.count(`n_${kind.id}`);
    if (prize) this.deps.tally.count(['gold', 'silver', 'bronze'][place]);
    if (prize) this.deps.earn(prize);
    this.deps.save();
    if (place === 0) sound.fanfare();
    else if (prize) sound.chime();
    const rows = order.map((r, i) => `<div style="display:flex;gap:10px;padding:5px 12px;border-radius:12px;${r.look.me ? 'background:rgba(255,255,255,0.6)' : ''}">
      <span>${MEDALS[i]}</span><b style="flex:1;text-align:left">${r.look.name}</b><span>${r.shown}</span></div>`).join('');
    const levelText = newLevel > level ? `⬆️ Je gaat naar niveau ${newLevel}: de anderen worden sterker!`
      : newLevel < level ? `Volgende keer op niveau ${newLevel}: dan is het iets makkelijker.` : '';
    this.dialog(`
      <div class="big">${place === 0 ? '🏆' : prize ? MEDALS[place] : '💪'}</div>
      <h2>${place === 0 ? 'Gewonnen!' : prize ? 'Goed gedaan!' : 'Volgende keer beter!'}</h2>
      <p style="margin-bottom:8px">${rows}</p>
      <p>${[
    record ? `🎉 <b>Nieuw record: ${mine.shown}!</b>` : '',
    prize ? `🐉 Je verdient ${prize} ${prize === 1 ? 'draak' : 'draken'}!` : 'Bij de eerste drie verdien je draken.',
    levelText
  ].filter(Boolean).join('<br>')}</p>
      <button class="btn primary" id="at-again">Nog een keer!</button>
      <button class="btn small" id="at-back">Ander onderdeel</button>
      <button class="btn small" id="at-exit">🚪 Terug naar buiten</button>
    `, { 'at-again': () => this.start(kind), 'at-back': () => this.choose(), 'at-exit': () => this.deps.exit() });
  }

  update(dt) {
    this.event?.update(dt);
  }

  draw(ctx, w, h, dpr, dt) {
    this.time += dt;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = Math.min(h / 9.5, w / 9);
    const u = clamp(Math.min(w / 760, h / 700), 0.5, 1.25);
    const own = this.event?.view(w, h, s) || { x: this.time * 0.4, ground: h * 0.52, cheer: 0.3 };
    const view = { ...own, w, h, s, u, time: this.time };
    this.stadium.draw(ctx, view, dpr);
    this.event?.draw(ctx, view);
  }
}
