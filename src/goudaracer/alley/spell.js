/**
 * Saying the spell, a scene on the stage: the stone sun in the garden of Het Zonnetje sleeps, and asks for something in its
 * dream. You choose one of four spells (spells.js). The wrong one does something too, but not what you wanted.
 */

import {
  INK, SANS, at, blocks, box, bricks, clamp, disc, glow, gradient, ivy, letters, lerp, oval, poly, puff, rng, shape, smooth, stroke, twinkle
} from './brush.js';
import { drawHero } from './hero.js';
import { Scene } from './scene.js';
import { StoneSun, snore } from './sun.js';
import { bubble, lines, paragraph, parchment } from './ui.js';
import { RIDDLES } from './spells.js';

const SEALS = ['#c4303a', '#3a5fb0', '#2f8f4a', '#a85a9c'];
const MISHAPS = [
  { id: 'socks', said: 'Oeps… het regent sokken!' },
  { id: 'beard', said: 'Huh? Ik heb ineens een baard!' },
  { id: 'sneeze', said: 'De zon moet niezen. Pas op!' },
  { id: 'chicken', said: 'Tok? Waar komt die kip vandaan?' },
  { id: 'bubbles', said: 'Bellen! Overal bellen!' },
  { id: 'green', said: 'Mijn haar! Het is groen!' }
];
const GRUMBLES = ['Zzz… bijna. Lees nog eens goed!', 'Zzz… dat vroeg ik niet… zzz…', 'Snurk… nee, een andere spreuk…'];

const shuffle = (list) => {
  const all = [...list];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
};

export class Spell extends Scene {
  /** game: see scene.js, hero(), and through(): when the gate is open. last: the number of the riddle of last time, or -1 */
  constructor(game, last = -1) {
    super(game);
    const left = RIDDLES.map((_, i) => i).filter((i) => i !== last);
    this.number = left[Math.floor(Math.random() * left.length)];
    this.riddle = RIDDLES[this.number];
    this.spells = shuffle(this.riddle.spells.map((text, i) => ({ text, right: i === 0, wrong: false, seal: i })));
    this.spells.forEach((o, i) => (o.seal = SEALS[i]));
    this.mishaps = shuffle(MISHAPS);
    this.stone = new StoneSun();
    this.state = 'ask';
    this.since = 0; // when this state began
    this.tries = 0;
    this.awake = 0;
    this.open = 0;
    this.parts = [];
    this.sound.snore();
  }

  set(state) {
    this.state = state;
    this.since = this.time;
  }

  get t() {
    return this.time - this.since;
  }

  close() {
    this.free();
    super.close();
  }

  free() {
    this.stone.release();
    if (this.wall) this.wall.width = this.wall.height = 0;
    this.wall = null;
  }

  // ---------- Saying it ----------

  choose(spell) {
    if (this.state !== 'ask' || spell.wrong) return;
    this.spell = spell;
    this.set('say');
    this.sound.cast();
    this.later(1.7, () => (spell.right ? this.wake() : this.fail(spell)));
  }

  fail(spell) {
    spell.wrong = true;
    this.mishap = this.mishaps[this.tries++ % this.mishaps.length];
    this.set('wrong');
    this.sound.oops(this.mishap.id);
    const { W } = this;
    if (this.mishap.id === 'socks') for (let i = 0; i < 26; i++) this.parts.push({ x: Math.random() * W, y: -Math.random() * 7, v: 2.6 + Math.random() * 1.6, turn: Math.random() * 6, spin: Math.random() * 4 - 2, c: i % 5 });
    if (this.mishap.id === 'bubbles') for (let i = 0; i < 30; i++) this.parts.push({ x: this.me.x + (Math.random() - 0.5) * 3, y: this.me.y - Math.random(), v: -1.3 - Math.random() * 1.5, r: 0.12 + Math.random() * 0.36, c: i, bubble: true });
    if (this.mishap.id === 'sneeze') this.burst(this.sun.x, this.sun.y, 40, ['#8fce58', '#ffd23f', '#ffffff'], 7);
    if (this.mishap.id === 'beard' || this.mishap.id === 'green') this.burst(this.me.x, this.me.y - 2.5, 26, ['#ffffff', '#a8e85a'], 3);
    this.later(3.3, () => {
      this.parts = [];
      this.set('ask');
    });
  }

  wake() {
    this.set('wake');
    this.sound.wake();
    this.burst(this.sun.x, this.sun.y, 40, ['#ffe27a', '#ffffff', '#ffb04a'], 5, 0.3);
    this.later(1.9, () => {
      this.set('open');
      this.sound.stones();
    });
    this.later(4.3, () => {
      this.set('jump');
      this.sound.through();
    });
    this.later(5.5, () => {
      this.free();
      this.game.through();
    });
  }

  // ---------- Every frame ----------

  draw(ctx, width, height, dt) {
    const tall = height > width * 1.05;
    this.begin(ctx, width, height, dt, tall ? Math.min(width / 9.4, height / 14.2) : Math.min(width / 15, height / 10));
    if (this.gone) return;
    const { W, H } = this;
    this.sun = tall ? { x: W / 2, y: 3.35, r: Math.min(2.25, H * 0.16) } : { x: W * 0.265, y: H * 0.42, r: Math.min(2.9, H * 0.29) };
    this.me = tall ? { x: 1.35, y: H * 0.505, s: 1.75 } : { x: W * 0.085 + 0.5, y: H - 0.35, s: 2.1 };
    if (this.state !== 'ask' && this.state !== 'say' && this.state !== 'wrong') this.awake = Math.min(1, this.awake + dt * 1.4);
    if (this.state === 'open' || this.state === 'jump') this.open = Math.min(1, this.open + dt * 0.48);
    if (this.wall && this.wallFor !== `${W}x${H}`) this.free();
    if (!this.wall) this.paintWall(tall);
    ctx.drawImage(this.wall, 0, 0, W, H);
    this.drawSun(ctx);
    this.drawParts(ctx, dt, true);
    if (tall) {
      this.drawSpells(ctx, tall);
      this.drawYou(ctx);
    } else {
      this.drawYou(ctx);
      this.drawSpells(ctx, tall);
    }
    this.drawWords(ctx);
    this.drawParts(ctx, dt, false);
    this.drawTalk(ctx, tall);
    this.end(ctx, { hud: false });
    if (this.state === 'jump') {
      ctx.fillStyle = `rgba(255,248,220,${smooth(clamp((this.t - 0.55) / 0.55))})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  paintWall(tall) {
    const { W, H, sun } = this;
    const px = Math.min(this.s * this.dpr, 140);
    const c = document.createElement('canvas');
    c.width = Math.ceil(W * px);
    c.height = Math.ceil(H * px);
    const g = c.getContext('2d');
    g.setTransform(px, 0, 0, px, 0, 0);
    const r = rng(31);
    bricks(g, 0, 0, W, H, '#a95f49', r, { h: 0.34, w: 0.9, old: 0.95 });
    for (let i = 0; i < 24; i++) oval(g, r() * W, r() * H, 0.5 + r(), 0.2 + r() * 0.5, r() < 0.5 ? 'rgba(110,150,70,0.18)' : 'rgba(255,230,190,0.12)', 0, r() * 3);
    g.fillStyle = gradient(g, 0, 0, 0, H, 'rgba(255,236,180,0.2)', 'rgba(40,16,50,0.12)', 'rgba(40,16,50,0.55)');
    g.fillRect(0, 0, W, H);
    const low = tall ? H * 0.505 : H;
    if (tall) blocks(g, 0, low - 0.35, W, 0.6, '#b8a88a', r, 0.7);
    ivy(g, [0, 0.4, 1.1, 0.5, 2.2, 0.2, 3.4, 0.4], r, { size: 0.3, every: 0.1 });
    ivy(g, [0.2, 0, 0.35, 1.6, 0.1, 3, 0.4, 4.6], r, { size: 0.3, every: 0.1 });
    ivy(g, tall ? [W, 0.3, W - 0.4, 1.7, W - 0.1, 3.3, W - 0.4, 4.6] : [W, 0.2, W - 2, 0.35, W - 4, 0.1, W - 5.5, 0.3], r, { size: 0.3, every: 0.1 });
    if (!tall) ivy(g, [sun.x + 2.2, H, sun.x + 2.9, H - 1, sun.x + 3.3, H - 1.4], r, { size: 0.28, every: 0.1 });
    this.wall = c;
    this.wallFor = `${W}x${H}`;
  }

  drawSun(ctx) {
    const { sun, time, state } = this;
    const sneeze = state === 'wrong' && this.mishap.id === 'sneeze' && this.t < 1.1;
    const shake = sneeze ? Math.sin(time * 60) * 0.06 : state === 'open' ? Math.sin(time * 50) * 0.03 : 0;
    glow(ctx, sun.x, sun.y, sun.r * 2.3, '#ffd97a', 0.15 + this.awake * 0.45);
    at(ctx, sun.x + shake, sun.y, () => this.stone.draw(ctx, sun.r, {
      time, px: this.s * this.dpr, awake: this.awake, open: this.open, sneeze: sneeze ? 1 : 0, look: state === 'wake' ? -0.8 : 0,
      talk: (state === 'wake' && this.t > 0.5) || (state === 'ask' && this.t < 1.6), lit: state === 'say' ? clamp(this.t / 1.7) * 0.6 : this.awake
    }));
    if (!this.awake && !sneeze) snore(ctx, sun.x + sun.r * 0.35, sun.y - sun.r * 0.1, 0.5, time);
  }

  drawYou(ctx) {
    const { me, sun, state, time } = this;
    const jump = state === 'jump' ? smooth(clamp(this.t / 0.8)) : 0;
    if (jump >= 1) return;
    const x = lerp(me.x, sun.x, jump);
    const y = lerp(me.y, sun.y + 0.4, jump) - Math.sin(jump * Math.PI) * 1.4;
    const s = me.s * (1 - jump * 0.85);
    const bad = state === 'wrong' ? this.mishap.id : null;
    const blown = bad === 'sneeze' ? -Math.sin(clamp(this.t / 1.2) * Math.PI) * 0.35 : 0;
    at(ctx, x + blown, y, () => {
      drawHero(ctx, { ...this.game.hero(), time, casting: state === 'say', cheer: state === 'open' || state === 'wake', wow: state !== 'ask', floating: jump > 0, hair: bad === 'green' ? '#5fcf4a' : undefined });
      if (bad === 'beard') shape(ctx, () => {
        const w = Math.sin(time * 3) * 0.04;
        ctx.moveTo(-0.17, -1.1);
        ctx.quadraticCurveTo(-0.24, -0.75, 0.02 + w, -0.3);
        ctx.quadraticCurveTo(0.34, -0.7, 0.36, -1.1);
        ctx.quadraticCurveTo(0.26, -0.98, 0.17, -1.04);
        ctx.quadraticCurveTo(0, -0.96, -0.17, -1.1);
      }, gradient(ctx, 0, -1.1, 0, -0.3, '#ffffff', '#d4d4e6'), 0.04);
    }, blown * 0.8 + jump * 5, s);
  }

  /** The words fly to the sun */
  drawWords(ctx) {
    if (this.state !== 'say') return;
    const { me, sun } = this;
    const chars = [...this.spell.text.replace('\n', ' ')];
    const n = Math.min(chars.length, 34);
    for (let i = 0; i < n; i++) {
      const k = clamp(this.t * 0.95 - i * 0.022);
      if (k <= 0 || k >= 1) continue;
      const x = lerp(me.x + 0.6, sun.x, smooth(k)) + Math.sin(i * 1.7 + k * 8) * 0.35 * Math.sin(k * Math.PI);
      const y = lerp(me.y - me.s * 1.15, sun.y + sun.r * 0.3, smooth(k)) - Math.sin(k * Math.PI) * (0.7 + (i % 5) * 0.18);
      glow(ctx, x, y, 0.55, this.spell.right ? '#ffe27a' : '#b8a0ff', 0.6);
      letters(ctx, chars[i], x, y, 0.42 * (1 - k * 0.5), { fill: '#fffbe0', edge: INK, line: 0.14, turn: Math.sin(i + k * 6) * 0.4 });
    }
  }

  drawTalk(ctx, tall) {
    const { me, state } = this;
    if (state !== 'say' && state !== 'wrong') return;
    const text = state === 'say' ? this.spell.text : this.mishap.said;
    bubble(ctx, text, me.x + 0.35, me.y - me.s * (this.game.hero().robe ? 1.95 : 1.62), { size: this.text * (tall ? 1.05 : 1.12), width: 5.4, minX: 0.25, maxX: tall ? this.W - 0.2 : this.W * 0.56, show: smooth(clamp(this.t * 6)) });
  }

  // ---------- What it asks, and the four spells ----------

  drawSpells(ctx, tall) {
    const { W, H, state } = this;
    const away = state === 'wake' || state === 'open' || state === 'jump' ? smooth(clamp((this.time - this.since) * (state === 'wake' ? 1.6 : 9))) : 0;
    if (away >= 1) return;
    const x = tall ? 0.45 : W * 0.545;
    const w = tall ? W - 0.9 : W * 0.455 - 0.4;
    const t = Math.max(tall ? 0.36 : 0.33, this.text * 1.08);
    ctx.save();
    ctx.globalAlpha = 1 - away;
    ctx.translate(tall ? 0 : away * 3, tall ? away * 3 : 0);
    // On a sheet beside the sun, what it mumbles
    const text = state === 'wrong' ? GRUMBLES[(this.tries - 1) % GRUMBLES.length] : this.riddle.ask;
    const style = { fill: '#5a2a18', weight: 800 };
    const big = t * 1.12;
    const rows = Math.max(lines(ctx, this.riddle.ask, w - 1, big, style).length, 2);
    const top = tall ? H * 0.505 + 0.55 : 0.4;
    const h = rows * big * 1.28 + big * 0.9;
    parchment(ctx, x, top, w, h, { seed: 9 });
    const mine = lines(ctx, text, w - 1, big, style).length;
    paragraph(ctx, text, x + w / 2, top + h / 2 - ((mine - 1) * big * 1.28) / 2, w - 1, big, style);
    // The four
    const gap = 0.2;
    const free = H - top - h - gap - 0.35;
    const bh = Math.min((free - gap * 4) / 4, tall ? 1.35 : 1.62);
    this.spells.forEach((spell, i) => this.drawSpell(ctx, spell, { x, y: top + h + gap + i * (bh + gap), w, h: bh }, t));
    ctx.restore();
  }

  drawSpell(ctx, spell, b, t) {
    const now = this.state !== 'ask' && this.spell === spell;
    const push = this.pressed?.run === spell.text && this.state === 'ask' ? 0.05 : 0;
    ctx.save();
    if (spell.wrong && !now) ctx.globalAlpha *= 0.5;
    box(ctx, b.x + 0.05, b.y + 0.1, b.w, b.h, 0.2, 'rgba(20,10,36,0.5)', 0);
    box(ctx, b.x, b.y + push, b.w, b.h, 0.2, spell.wrong ? '#cfc4bc' : gradient(ctx, 0, b.y, 0, b.y + b.h, '#fffaf0', now ? '#ffe9a0' : '#f3dfb4'), 0.055, now && !spell.wrong ? '#d98a1e' : INK);
    // A seal of wax with a star or a cross
    const r = Math.min(0.42, b.h * 0.34);
    const [sx, sy] = [b.x + r + 0.24, b.y + push + b.h / 2];
    for (let i = 0; i < 9; i++) disc(ctx, sx + Math.cos(i * 0.698) * r * 0.86, sy + Math.sin(i * 0.698) * r * 0.86, r * 0.24, spell.seal, 0);
    disc(ctx, sx, sy, r * 0.93, spell.seal, 0);
    disc(ctx, sx, sy, r * 0.68, null, r * 0.1, 'rgba(20,10,36,0.3)');
    if (spell.wrong) for (const d of [-1, 1]) stroke(ctx, [sx - r * 0.4, sy - d * r * 0.4, sx + r * 0.4, sy + d * r * 0.4], '#ffffff', r * 0.26);
    else twinkle(ctx, sx, sy, r * 0.62, '#fff6d0');
    const rows = spell.text.split('\n');
    let size = Math.min(t, (b.h * 0.78) / (rows.length * 1.22));
    const room = b.w - r * 2 - 0.65;
    while (size > 0.15 && rows.some((row) => lines(ctx, row, room, size, { font: SANS, weight: 800 }).length > 1)) size *= 0.95;
    rows.forEach((row, i) => letters(ctx, row, b.x + r * 2 + 0.42, sy + (i - (rows.length - 1) / 2) * size * 1.24 + size * 0.05, size, { font: SANS, weight: 800, align: 'left', fill: '#3a2418' }));
    ctx.restore();
    if (this.state === 'ask' && !spell.wrong) this.buttons.push({ ...b, run: () => this.choose(spell), label: spell.text });
  }

  // ---------- What goes wrong ----------

  drawParts(ctx, dt, behind) {
    if (this.state === 'wrong' && this.mishap.id === 'chicken' && behind) this.drawChicken(ctx);
    for (const q of this.parts) {
      if (behind === !q.bubble) {
        q.y += q.v * dt;
        if (q.bubble) {
          disc(ctx, q.x + Math.sin(this.time * 2 + q.c) * 0.2, q.y, q.r, `hsla(${(q.c * 47) % 360},90%,80%,0.28)`, 0.03, 'rgba(255,255,255,0.85)');
          disc(ctx, q.x + Math.sin(this.time * 2 + q.c) * 0.2 - q.r * 0.35, q.y - q.r * 0.35, q.r * 0.17, '#ffffff', 0);
        } else {
          q.turn += q.spin * dt;
          at(ctx, q.x, q.y, () => {
            const c = ['#e8443a', '#3f8fd0', '#4bb05a', '#ffd23f', '#a85ad0'][q.c];
            shape(ctx, () => {
              ctx.moveTo(-0.13, -0.36);
              ctx.lineTo(-0.13, 0.1);
              ctx.quadraticCurveTo(-0.1, 0.34, 0.2, 0.3);
              ctx.quadraticCurveTo(0.36, 0.2, 0.13, 0.06);
              ctx.lineTo(0.13, -0.36);
              ctx.closePath();
            }, c, 0.045);
            for (const y of [-0.24, -0.08]) stroke(ctx, [-0.11, y, 0.11, y], '#ffffff', 0.06);
          }, q.turn);
        }
      }
    }
  }

  drawChicken(ctx) {
    const { sun, time } = this;
    const k = clamp(this.t / 2.8);
    const x = lerp(sun.x - sun.r * 1.5, sun.x + sun.r * 1.35, k);
    const y = sun.y - Math.sqrt(Math.max(0, (sun.r * 1.27) ** 2 - (x - sun.x) ** 2)) * (sun.y < sun.r * 1.75 ? 0.8 : 1) - Math.abs(Math.sin(time * 9)) * 0.1;
    puff(ctx, sun.x - sun.r * 1.4, sun.y - 0.5, 1.2, '#ffffff', 1 - this.t * 1.5);
    at(ctx, x, y, () => {
      for (const s of [-1, 1]) stroke(ctx, [s * 0.08, -0.16, s * 0.08 + Math.sin(time * 14) * 0.08 * s, 0.03], '#f08a2e', 0.05);
      shape(ctx, () => {
        ctx.moveTo(0.26, -0.62);
        ctx.bezierCurveTo(0.42, -0.2, 0.16, -0.08, -0.08, -0.1);
        ctx.bezierCurveTo(-0.4, -0.12, -0.48, -0.4, -0.52, -0.62);
        ctx.bezierCurveTo(-0.3, -0.4, -0.06, -0.42, 0.02, -0.66);
        ctx.bezierCurveTo(0.06, -0.84, 0.24, -0.82, 0.26, -0.62);
      }, '#ffffff', 0.05);
      poly(ctx, [0.02, -0.76, 0.06, -0.92, 0.12, -0.82, 0.17, -0.94, 0.22, -0.78], '#e8443a', 0.035);
      poly(ctx, [0.26, -0.66, 0.42, -0.6, 0.26, -0.55], '#f5a52e', 0.03);
      disc(ctx, 0.16, -0.65, 0.035, INK, 0);
      oval(ctx, -0.12, -0.3, 0.16, 0.1, '#ece8f4', 0.03, 0.2 + Math.sin(time * 16) * 0.2);
    }, 0, 1.15);
  }
}


