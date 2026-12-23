/**
 * At the workbench: a blueprint of the rocket, with its parts lying around it. Drag every part to its place, in
 * any order. A scene for stage.js.
 */

import { text } from './interior.js';
import { roundRect } from './vehicle.js';
import { ORDER, PARTS, ROCKET, drawPart } from './rocketParts.js';

const DONE_AFTER = 1.5; // seconds to look at the finished rocket

export class RocketBuild {
  /** events: done(), close(); sound: { snap, wrong, win } */
  constructor(events, sound) {
    this.events = events;
    this.sound = sound;
    this.time = 0;
    this.finished = 0;
    this.message = '';
    this.messageTime = 0;
    this.sparks = [];
    this.held = null; // { part, id, dx, dy }
    const slots = ORDER.map((_, i) => i).sort(() => Math.random() - 0.5);
    this.parts = ORDER.map((id, i) => ({ id, slot: slots[i], placed: false, x: null, y: null, size: 0 }));
  }

  close() {
    if (!this.finished) this.events.close();
  }

  /** Where everything is on this screen: the blueprint in the middle, the parts beside it, or under it when upright */
  layout(w, h) {
    const wide = w > h * 1.05;
    const unit = wide ? Math.min((h * 0.76) / ROCKET.h, (w * 0.4) / ROCKET.w) : Math.min((h * 0.48) / ROCKET.h, (w * 0.7) / ROCKET.w);
    const cell = wide ? Math.min(h * 0.2, w * 0.17) : Math.min(w * 0.22, h * 0.13);
    const top = wide ? h * 0.56 - (ROCKET.h * unit) / 2 : h * 0.17;
    const cells = ORDER.map((_, i) => {
      const first = i < 4;
      const k = first ? i : i - 4;
      const n = first ? 4 : 3;
      return wide
        ? { x: w * (first ? 0.14 : 0.86), y: h * (first ? 0.2 + k * 0.225 : 0.26 + k * 0.27) }
        : { x: (w * (k + 0.5)) / n, y: h * (first ? 0.76 : 0.91) };
    });
    this.now = { wide, unit, cell, cx: w / 2, top, cells };
    return this.now;
  }

  target(id) {
    const { unit, cx, top } = this.now;
    return { x: cx + PARTS[id].x * unit, y: top + PARTS[id].y * unit };
  }

  // ---------- Fingers ----------

  down(x, y, id, touch) {
    if (this.held || this.finished || !this.now) return;
    let best = null;
    let near = this.now.cell * 0.62;
    for (const p of this.parts) {
      const d = p.placed ? Infinity : Math.hypot(p.x - x, p.y - y);
      if (d < near) {
        near = d;
        best = p;
      }
    }
    // A bit above your finger, so you can see it
    if (best) this.held = { part: best, id, x, y, lift: touch ? 28 : 0 };
  }

  move(x, y, id) {
    if (this.held?.id !== id) return;
    this.held.x = x;
    this.held.y = y;
  }

  up(x, y, id) {
    if (this.held?.id !== id) return;
    const { part, lift } = this.held;
    this.held = null;
    const reach = Math.max(42, this.now.unit * 1.35);
    const near = (name) => {
      const t = this.target(name);
      return Math.min(Math.hypot(t.x - x, t.y - y), Math.hypot(t.x - x, t.y - y + lift)) < reach;
    };
    if (near(part.id)) {
      part.placed = true;
      this.sound.snap();
      const t = this.target(part.id);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        this.sparks.push({ x: t.x, y: t.y, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, t: 0 });
      }
      if (this.parts.every((p) => p.placed)) {
        this.finished = 0.001;
        this.sound.win();
      }
      return;
    }
    // Next to the blueprint: it just goes back
    const { cx, unit, top } = this.now;
    if (Math.abs(x - cx) > (ROCKET.w / 2) * unit || y < top || y > top + ROCKET.h * unit + 30) return;
    this.sound.wrong();
    const other = { finL: 'finR', finR: 'finL' }[part.id];
    this.message = other && near(other) ? 'Bijna! Die hoort aan de andere kant.' : 'Hmm, daar past hij niet!';
    this.messageTime = 1.8;
  }

  // ---------- Drawing ----------

  draw(ctx, w, h, dt) {
    this.time += dt;
    this.messageTime = Math.max(0, this.messageTime - dt);
    const { wide, unit, cell, cx, top, cells } = this.layout(w, h);
    // A wooden workbench with the blueprint on it
    ctx.fillStyle = '#c08d57';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b07d49';
    for (let y = 0; y < h; y += 90) ctx.fillRect(0, y, w, 4);
    const pw = ROCKET.w * unit * 1.32;
    const ph = ROCKET.h * unit * 1.08;
    roundRect(ctx, cx - pw / 2, top - ph * 0.037, pw, ph, 14);
    ctx.fillStyle = '#2b62b8';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = cx % 24; x < w; x += 24) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = top % 24; y < h; y += 24) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
    ctx.restore();

    const shake = this.finished ? Math.sin(this.time * 45) * 3 : 0;
    ctx.save();
    ctx.translate(cx + shake, top);
    ctx.scale(unit, unit);
    for (const name of ORDER) {
      const p = this.parts.find((q) => q.id === name);
      ctx.save();
      ctx.translate(PARTS[name].x, PARTS[name].y);
      if (p.placed) drawPart(ctx, name);
      ctx.restore();
    }
    // The places that are still empty, over what lies there already
    ctx.setLineDash([0.28, 0.2]);
    for (const p of this.parts) {
      if (p.placed) continue;
      ctx.save();
      ctx.translate(PARTS[p.id].x, PARTS[p.id].y);
      PARTS[p.id].trace(ctx);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fill();
      ctx.lineWidth = 0.1;
      ctx.strokeStyle = this.parts.find((q) => q.id === 'body').placed && (p.id === 'window' || p.id === 'tank') ? '#2b62b8' : '#ffffff';
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    for (const p of this.parts) if (!p.placed && this.held?.part !== p) this.drawLoose(ctx, p, cells[p.slot], cell, dt);
    if (this.held) this.drawLoose(ctx, this.held.part, null, cell, dt);
    this.drawSparks(ctx, dt);

    const title = this.finished ? '🎉 Je raket is klaar!' : this.messageTime > 0 ? this.message : 'Sleep alles naar de goede plek!';
    const size = Math.min(34, w / 19, h / 13);
    text(ctx, title, w / 2, wide ? Math.max(28, h * 0.075) : h * 0.105, size, '#fff8e1', '#3a2304');

    if (this.finished) {
      const before = this.finished;
      this.finished += dt;
      if (before < DONE_AFTER && this.finished >= DONE_AFTER) this.events.done();
    }
  }

  /** A part on the bench, or in your hand */
  drawLoose(ctx, p, slot, cell, dt) {
    const { unit } = this.now;
    const part = PARTS[p.id];
    const small = Math.min(unit, (cell * 0.8) / Math.max(part.w, part.h));
    const want = slot ? { ...slot, size: small } : { x: this.held.x, y: this.held.y - this.held.lift, size: unit };
    if (p.x === null) Object.assign(p, want);
    const k = Math.min(1, dt * (slot ? 9 : 30));
    p.x += (want.x - p.x) * k;
    p.y += (want.y - p.y) * k;
    p.size += (want.size - p.size) * Math.min(1, dt * 14);
    if (slot) {
      roundRect(ctx, slot.x - cell / 2, slot.y - cell / 2, cell, cell, 14);
      ctx.fillStyle = 'rgba(58,35,4,0.2)';
      ctx.fill();
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.size, p.size);
    drawPart(ctx, p.id);
    ctx.restore();
    if (slot) text(ctx, part.name, slot.x, slot.y + cell / 2 - 2, Math.max(11, Math.min(17, cell * 0.15)), '#ffffff', '#3a2304');
  }

  drawSparks(ctx, dt) {
    for (const s of this.sparks) {
      s.t += dt * 1.8;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      ctx.globalAlpha = Math.max(0, 1 - s.t);
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe14a';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.sparks = this.sparks.filter((s) => s.t < 1);
  }
}
