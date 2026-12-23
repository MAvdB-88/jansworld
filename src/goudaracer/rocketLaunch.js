/**
 * The launch: 3, 2, 1, and then tap the screen as fast as you can (with as many fingers as you like). Every tap
 * makes the rocket go higher, and every step up is worth a dragon. A scene for stage.js.
 *
 * Heights are kept in steps, about the same number for every tap. The metres on the screen grow faster and
 * faster (see MARKS), so slow fingers get past a church tower and very fast ones reach the moon.
 */

import { text } from './interior.js';
import { roundRect } from './vehicle.js';
import { drawRocket } from './rocketParts.js';

const COUNTDOWN = 3.4; // seconds
const BURN = 8; // seconds you can tap
const COAST = 2.6; // seconds it flies on before the result comes
const DRAG = 1.6;
const PER_TAP = 0.25; // steps
const FREE = 2; // steps without any tap
const TOP = 40; // steps

// [step, metres, picture, name, what you see when you get there]
const MARKS = [
  [5, 112, '⛪', 'Domtoren', 'Hoger dan de Domtoren!'],
  [7, 185, '🗼', 'Euromast', 'Hoger dan de Euromast!'],
  [9, 330, '🗼', 'Eiffeltoren', 'Hoger dan de Eiffeltoren!'],
  [12, 2000, '☁️', 'Wolken', 'In de wolken!'],
  [15, 10000, '✈️', 'Vliegtuigen', 'Zo hoog als een vliegtuig!'],
  [18, 30000, '🎈', 'Weerballon', 'Zo hoog als een weerballon!'],
  [21, 100000, '🌌', 'De ruimte', 'In de ruimte!'],
  [25, 400000, '🛰️', 'Ruimtestation', 'Zo hoog als het ruimtestation!'],
  [32, 384400000, '🌙', 'De maan', 'Je raket is bij de maan!'],
  [40, 225000000000, '🔴', 'Mars', 'Je raket is bij Mars!']
];

/** Metres for a height in steps */
export function metresAt(step) {
  if (step <= MARKS[0][0]) return (step / MARKS[0][0]) * MARKS[0][1];
  const i = MARKS.findIndex((m) => step <= m[0]);
  if (i < 0) return MARKS[MARKS.length - 1][1];
  const [s0, m0] = MARKS[i - 1];
  const [s1, m1] = MARKS[i];
  return m0 * (m1 / m0) ** ((step - s0) / (s1 - s0));
}

export function heightText(metres) {
  if (metres < 1000) return `${Math.round(metres)} m`;
  const km = metres / 1000;
  if (km < 10) return `${km.toFixed(1).replace('.', ',')} km`;
  if (km < 1e6) return `${Math.round(km).toLocaleString('nl-NL')} km`;
  return `${Math.round(km / 1e6)} miljoen km`;
}

const SKY = [[0, 126, 200, 245], [9, 80, 160, 235], [15, 38, 90, 185], [19, 18, 34, 92], [22, 8, 8, 28], [99, 8, 8, 28]];

function skyColor(step) {
  const i = Math.max(1, SKY.findIndex((s) => step < s[0]));
  const a = SKY[i - 1];
  const b = SKY[i];
  const k = Math.max(0, Math.min(1, (step - a[0]) / (b[0] - a[0])));
  return `rgb(${[1, 2, 3].map((c) => Math.round(a[c] + (b[c] - a[c]) * k)).join(',')})`;
}

export class RocketLaunch {
  /** events: done({ step, metres, dragons, message }); sound: { beep(go), ignite, boost(step), mark, off } */
  constructor(events, sound) {
    this.events = events;
    this.sound = sound;
    this.phase = 'count'; // count, burn, coast, done
    this.t = 0; // seconds in this phase
    this.time = 0;
    this.step = 0;
    this.speed = 0;
    this.taps = 0;
    this.rings = []; // where you tapped
    this.smoke = [];
    this.passed = 0; // marks
    this.message = '';
    this.messageTime = 0;
    this.boost = 0;
    this.stars = Array.from({ length: 90 }, () => [Math.random(), Math.random(), 0.6 + Math.random() * 1.6]);
    this.clouds = Array.from({ length: 16 }, (_, i) => [Math.random(), 2.6 + i * 0.75, 0.6 + Math.random() * 0.8]);
  }

  // ---------- Tapping ----------

  down(x, y) {
    this.rings.push({ x, y, t: 0 });
    this.tap();
  }

  key() {
    this.tap();
  }

  tap() {
    if (this.phase !== 'burn') return;
    this.taps++;
    this.speed += PER_TAP * DRAG;
    this.boost = 1;
    this.sound.boost(this.step);
  }

  // ---------- Every frame ----------

  next(phase) {
    this.phase = phase;
    this.t = 0;
  }

  update(dt) {
    this.time += dt;
    const before = this.t;
    this.t += dt;
    this.boost = Math.max(0, this.boost - dt * 5);
    this.messageTime = Math.max(0, this.messageTime - dt);
    if (this.phase === 'count') {
      const n = Math.ceil(COUNTDOWN - this.t);
      if (n !== Math.ceil(COUNTDOWN - before) && n >= 1 && n <= 3) this.sound.beep(false);
      if (this.t < COUNTDOWN) return;
      this.next('burn');
      this.sound.beep(true);
      this.sound.ignite(BURN);
      return;
    }
    if (this.phase === 'burn') {
      this.speed += (FREE / BURN) * DRAG * dt;
      if (this.t >= BURN) {
        this.next('coast');
        this.sound.off();
      }
    }
    this.step = Math.min(TOP, this.step + this.speed * dt);
    this.speed *= Math.exp(-DRAG * dt);
    while (this.passed < MARKS.length && this.step >= MARKS[this.passed][0]) {
      this.message = MARKS[this.passed][4];
      this.messageTime = 2;
      this.passed++;
      this.sound.mark();
    }
    if (this.phase === 'coast' && this.t >= COAST) {
      this.next('done');
      this.events.done({
        metres: Math.round(metresAt(this.step)),
        dragons: Math.floor(this.step),
        message: this.passed ? MARKS[this.passed - 1][4] : 'Daar ging hij!'
      });
    }
  }

  draw(ctx, w, h, dt) {
    this.update(dt);
    const unit = h * 0.2; // pixels for a step
    const size = h * 0.27; // the rocket
    const cam = Math.max(0, this.step - 1.1);
    const ground = h * 0.86 + cam * unit;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, skyColor(this.step + 3));
    sky.addColorStop(1, skyColor(Math.max(0, this.step - 2)));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    this.drawStars(ctx, w, h);
    for (const [x, at, s] of this.clouds) this.drawCloud(ctx, x * w, ground - at * unit, s * h * 0.09);
    for (const m of MARKS) this.drawMark(ctx, w, h, ground - m[0] * unit, m);
    if (ground < h + size) this.drawTown(ctx, w, h, ground);

    // The rocket trembles when you tap; at the end it hangs under its parachute
    const burning = this.phase === 'burn';
    const falling = this.phase === 'done';
    const tremble = burning ? Math.sin(this.time * 70) * (1.5 + this.boost * 3) : this.phase === 'count' ? Math.sin(this.time * 50) * this.t * 0.5 : 0;
    const x = w / 2 + tremble;
    const y = ground - this.step * unit + (falling ? Math.min(h * 0.12, this.t * h * 0.03) : 0);
    this.drawSmoke(ctx, dt, x, y, unit, size);
    if (burning) this.drawFlame(ctx, x, y - size * 0.02, size);
    if (falling) this.drawParachute(ctx, x, y - size, size);
    drawRocket(ctx, x, y, size, falling ? Math.sin(this.time * 1.6) * 0.1 : 0);
    this.drawRings(ctx, dt);
    this.drawHud(ctx, w, h);
  }

  drawStars(ctx, w, h) {
    const a = Math.max(0, Math.min(1, (this.step - 14) / 7));
    if (!a) return;
    ctx.fillStyle = '#ffffff';
    for (const [x, y, r] of this.stars) {
      ctx.globalAlpha = a * (0.55 + Math.sin(this.time * 3 + x * 50) * 0.35);
      ctx.beginPath();
      ctx.arc(x * w, ((y + this.step * 0.04 * r) % 1) * h, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawCloud(ctx, x, y, s) {
    if (y < -s * 3 || y > 5000) return;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    for (const [dx, dy, r] of [[-1, 0, 0.6], [0, -0.35, 0.85], [1, 0, 0.6], [0, 0.15, 0.7]]) {
      ctx.moveTo(x + dx * s + r * s, y + dy * s);
      ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  /** A dotted line across the sky, with what is as high as that */
  drawMark(ctx, w, h, y, [step, metres, emoji, name]) {
    if (y < -60 || y > h + 60) return;
    const reached = this.step >= step;
    ctx.strokeStyle = reached ? '#ffe14a' : 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
    ctx.setLineDash([]);
    const s = Math.max(13, Math.min(24, w / 26));
    text(ctx, emoji, w * 0.86, y - s * 1.3, s * 2);
    text(ctx, name, w * 0.86, y + s * 0.9, s, '#ffffff', '#2a2230');
    text(ctx, heightText(metres), w * 0.13, y - s * 0.9, s, '#ffffff', '#2a2230');
  }

  /** The street in front of the shop, with the scorch mark that is left behind */
  drawTown(ctx, w, h, ground) {
    const u = h * 0.1;
    // Houses far away
    for (let i = 0; i < 9; i++) {
      const x = (i - 0.5) * (w / 8);
      const hh = u * (1 + ((i * 37) % 10) / 12);
      ctx.fillStyle = ['#b5654a', '#c98a5a', '#a85540'][i % 3];
      ctx.fillRect(x, ground - hh, w / 9, hh);
      ctx.beginPath();
      ctx.moveTo(x - 4, ground - hh);
      ctx.lineTo(x + w / 18, ground - hh - u * 0.6);
      ctx.lineTo(x + w / 9 + 4, ground - hh);
      ctx.fillStyle = '#6b3b30';
      ctx.fill();
    }
    ctx.fillStyle = '#2b5fa8';
    ctx.fillRect(w * 0.03, ground - u * 1.9, w * 0.26, u * 1.9);
    ctx.fillStyle = '#7fd4ff';
    ctx.fillRect(w * 0.06, ground - u * 0.95, w * 0.2, u * 0.95);
    text(ctx, 'GAMMA', w * 0.16, ground - u * 1.4, Math.min(u * 0.6, w * 0.055), '#ffffff');
    ctx.fillStyle = '#6fae52';
    ctx.fillRect(0, ground, w, h);
    ctx.fillStyle = '#5d626b';
    ctx.fillRect(0, ground, w, u * 0.75);
    ctx.fillStyle = '#ffffff';
    for (let x = 10; x < w; x += 70) ctx.fillRect(x, ground + u * 0.34, 36, 5);
    if (this.phase === 'count') return;
    const k = this.phase === 'burn' ? Math.min(1, this.t * 1.5) : 1;
    ctx.beginPath();
    ctx.ellipse(w / 2, ground + u * 0.32, u * 2.6 * k, u * 0.32 * k, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15,10,12,0.85)';
    ctx.fill();
  }

  drawFlame(ctx, x, y, size) {
    const length = size * (0.35 + Math.min(1.1, this.speed * 0.22) + this.boost * 0.15) * (0.9 + Math.sin(this.time * 60) * 0.1);
    for (const [k, color] of [[1, '#ff4b2b'], [0.7, '#ffa531'], [0.4, '#fff3a0']]) {
      ctx.beginPath();
      ctx.moveTo(x - size * 0.11 * k, y);
      ctx.quadraticCurveTo(x - size * 0.16 * k, y + length * 0.4 * k, x, y + length * k);
      ctx.quadraticCurveTo(x + size * 0.16 * k, y + length * 0.4 * k, x + size * 0.11 * k, y);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  /** Smoke stays behind where the rocket was; y is kept in steps */
  drawSmoke(ctx, dt, x, y, unit, size) {
    if (this.phase === 'burn' && this.smoke.length < 70) {
      const spread = this.step < 0.6 ? 260 : 50;
      this.smoke.push({ x, at: this.step, vx: (Math.random() - 0.5) * spread, r: size * 0.08, t: 0 });
    }
    for (const s of this.smoke) {
      s.t += dt;
      s.x += s.vx * dt;
      ctx.globalAlpha = Math.max(0, 0.6 * (1 - s.t / 1.4));
      ctx.beginPath();
      ctx.arc(s.x, y + (this.step - s.at) * unit, s.r * (1 + s.t * 1.8), 0, Math.PI * 2);
      ctx.fillStyle = '#e8e4e0';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.smoke = this.smoke.filter((s) => s.t < 1.4);
  }

  drawParachute(ctx, x, y, size) {
    const r = size * 0.42 * Math.min(1, this.t * 2.5);
    const top = y - size * 0.35;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const d of [-1, -0.35, 0.35, 1]) {
      ctx.moveTo(x, y + size * 0.05);
      ctx.lineTo(x + d * r, top);
    }
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.arc(x, top, r, Math.PI + (i * Math.PI) / 6, Math.PI + ((i + 1) * Math.PI) / 6);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? '#ffffff' : '#e8443a';
      ctx.fill();
    }
  }

  drawRings(ctx, dt) {
    for (const r of this.rings) {
      r.t += dt * 3;
      ctx.globalAlpha = Math.max(0, 1 - r.t);
      ctx.beginPath();
      ctx.arc(r.x, r.y, 18 + r.t * 45, 0, Math.PI * 2);
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#ffe14a';
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    this.rings = this.rings.filter((r) => r.t < 1);
  }

  drawHud(ctx, w, h) {
    const s = Math.min(w / 11, h / 11, 64);
    const edge = '#2a2230';
    if (this.phase === 'count') {
      text(ctx, 'Tik straks zo snel als je kunt!', w / 2, h * 0.12, Math.min(s * 0.75, w / 17), '#ffffff', edge);
      const n = Math.ceil(COUNTDOWN - this.t);
      if (n <= 3) text(ctx, n, w / 2, h * 0.36, s * 2.6 * (1 + ((COUNTDOWN - this.t) % 1) * 0.4), '#ffe14a', edge);
      return;
    }
    if (this.phase === 'done') return; // the result is on the screen
    text(ctx, heightText(metresAt(this.step)), w / 2, h * 0.09, s * 1.25, '#ffffff', edge);
    text(ctx, `🐉 ${Math.floor(this.step)}`, w / 2, h * 0.09 + s * 1.15, s * 0.65, '#ffe14a', edge);
    if (this.phase === 'burn') {
      // How long the dragon fire lasts
      const bw = Math.min(w * 0.7, 460);
      const y = h - Math.max(34, s * 0.8);
      const left = 1 - this.t / BURN;
      roundRect(ctx, w / 2 - bw / 2, y, bw, 20, 10);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fill();
      if (left > 0.05) {
        roundRect(ctx, w / 2 - bw / 2 + 3, y + 3, (bw - 6) * left, 14, 7);
        ctx.fillStyle = left < 0.3 ? '#ff4b2b' : '#ffa531';
        ctx.fill();
      }
      text(ctx, '👆 TIK! TIK! TIK!', w / 2, y - s * 0.75, s * (0.8 + this.boost * 0.15), '#ffffff', edge);
    } else text(ctx, 'Het drakenvuur is op!', w / 2, h * 0.88, Math.min(s * 0.7, w / 14), '#ffffff', edge);
    if (this.messageTime > 0) text(ctx, this.message, w / 2, h * 0.09 + s * 2.35, Math.min(s * 0.75, w / 15), '#ffe14a', edge);
  }
}
