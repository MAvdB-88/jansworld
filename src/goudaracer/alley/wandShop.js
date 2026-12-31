/**
 * Twijg & Vonk, where you look for the wand that suits you. Nine wands hang in the tree: three kinds of wood, and three things that
 * can be inside. Take one and wave it over the screen: the sparks tell whether the wood is right, what is inside, or neither, and
 * then something silly happens. Whoever thinks for a moment has it in three or four tries.
 */

import {
  INK, SANS, at, box, clamp, dark, disc, flame, glow, gradient, leaf, lerp, letters, light, oval, pick, poly, puff, shape, star, stroke, tube,
  twinkle
} from './brush.js';
import { Shop } from './shop.js';
import { WAND_PRICE, listDone, listLeft, owns, pay, purse, remember, vaultOpened, which } from './goods.js';
import { hit, paragraph, parchment } from './ui.js';
import { HEARTS, WOODS, wand } from './wares.js';

const WAVE = 1500; // pixels your finger moves before the wand does something, on a screen of 1000 high
const woods = Object.keys(WOODS);
const hearts = Object.keys(HEARTS);

/** What goes wrong with the wrong wand: text, seconds it lasts */
const MISHAPS = [
  { id: 'frog', text: 'Kwaak?! Zeg, tover me eens terug!', time: 4 },
  { id: 'rain', text: 'Regen? Hier binnen? Waar is mijn paraplu!', time: 4.5 },
  { id: 'cheese', text: 'Au! Au! Wie laat het hier kaas regenen?', time: 4 },
  { id: 'hair', text: 'Oei. Je haar… nou ja, groen staat je best goed.', time: 7 },
  { id: 'bubbles', text: 'Hik! Nu… hik! … zijn het zeepbellen!', time: 4.5 },
  { id: 'tilt', text: 'Ho! Zet mijn winkel eens rechtop!', time: 3.2 },
  { id: 'duck', text: 'Een eend? Ik zei: zwaai met je pols!', time: 4 }
];
const CLUES = {
  wood: ['Het hout klopt! Maar wat erin zit, dat kriebelt nog.', 'Voel je dat? Het juiste hout! Nu nog de juiste binnenkant.'],
  heart: ['Wat erin zit, dat klopt! Maar dit hout wil niet.', 'Goede vonk, verkeerd hout! Je bent er bijna.'],
  none: ['Nee! Hout niet goed, binnenkant niet goed. Dat weten we dan ook weer.', 'Helemaal mis! Ander hout, andere binnenkant.']
};

function heartIcon(ctx, kind, x, y, s, time) {
  if (kind === 'vlam') flame(ctx, x, y + s * 0.5, s, time, 1, '#ff7a2e');
  else if (kind === 'ster') shape(ctx, () => star(ctx, x, y, s * 0.55, 5, 0.48), gradient(ctx, x, y - s / 2, x, y + s / 2, '#fff3b0', '#ffc72e'), s * 0.09);
  else {
    shape(ctx, () => {
      ctx.moveTo(x, y - s * 0.6);
      ctx.bezierCurveTo(x + s * 0.12, y - s * 0.2, x + s * 0.42, y, x + s * 0.36, y + s * 0.22);
      ctx.bezierCurveTo(x + s * 0.3, y + s * 0.55, x - s * 0.3, y + s * 0.55, x - s * 0.36, y + s * 0.22);
      ctx.bezierCurveTo(x - s * 0.42, y, x - s * 0.12, y - s * 0.2, x, y - s * 0.6);
    }, gradient(ctx, x, y - s / 2, x, y + s / 2, '#e0f8ff', '#4ab8f0'), s * 0.09);
    oval(ctx, x - s * 0.13, y + s * 0.12, s * 0.06, s * 0.13, 'rgba(255,255,255,0.9)', 0, 0.3);
  }
}

export class WandShop extends Shop {
  constructor(house, game) {
    super(house, game);
    this.goods = [];
    const mine = which(this.p, 'wand');
    // The one that suits you; the game remembers it as long as you play, when you still have to fetch your dukaten
    const kept = game.kept;
    this.right = kept.wand || { wood: pick(woods), heart: pick(hearts) };
    kept.wand = this.right;
    this.tried = new Set(kept.tried || []);
    kept.tried = this.tried;
    this.hand = null; // { wood, heart, path, x, y, turn, back }
    this.trail = [];
    this.mishap = null; // { id, t, time }
    this.found = kept.found ? { t: 9 } : null;
    this.card = !!kept.found && !mine;
    this.mine = mine;
    if (mine) this.say(`Aha, ${this.nameOf(mine.split('-'))}! Die past bij jou als een jas.`);
    else if (kept.found) this.say('Daar ben je weer! Ik heb jouw toverstok goed bewaard.');
    else this.say('Welkom! Elke toverstok is anders. Pak er een, en zwaai ermee over het scherm!');
  }

  nameOf([wood, heart]) {
    return `${WOODS[wood].name} met ${HEARTS[heart].name}`;
  }

  /** Every wand hangs in its place in the tree */
  fill(R) {
    const { x, y, w, h } = R.area;
    const top = R.tall ? 0.95 : 0.75;
    const side = Math.min(1.9, w * 0.21);
    const cw = (w - side) / 3;
    const ch = (h - top) / 3;
    R.tree = { x, y, w, h, top, side, cw, ch };
    R.cells = woods.flatMap((wood, row) => hearts.map((heart, col) => ({ wood, heart, id: `${wood}-${heart}`, x: x + side + col * cw, y: y + top + row * ch, w: cw, h: ch, cx: x + side + (col + 0.5) * cw, cy: y + top + (row + 0.52) * ch })));
    R.long = Math.min(cw * 0.78, ch * 1.25, 2.4);
  }

  /** What the tries so far tell: is this wood (or heart) right (1), wrong (-1), or not known yet (0) */
  known(kind, value) {
    if (![...this.tried].some((id) => id.split('-')[kind === 'wood' ? 0 : 1] === value)) return 0;
    return this.right[kind] === value ? 1 : -1;
  }

  draw(ctx, width, height, dt) {
    const m = this.mishap;
    if (m && (m.t += dt) > m.time) {
      this.mishap = null;
      this.frogged = 0;
      this.green = 0;
    }
    if (this.found) this.found.t += dt;
    const lean = m?.id === 'tilt' ? Math.sin(Math.min(1, m.t / 0.4) * Math.PI * 0.5) * Math.sin(Math.min(1, (m.time - m.t) / 0.4) * Math.PI * 0.5) : 0;
    ctx.save();
    if (lean) {
      ctx.translate(width / 2, height / 2);
      ctx.rotate(lean * 0.24);
      ctx.scale(1 + lean * 0.12, 1 + lean * 0.12);
      ctx.translate(-width / 2, -height / 2);
    }
    super.draw(ctx, width, height, dt);
    ctx.restore();
  }

  drawGoods(ctx, R) {
    this.drawTree(ctx, R);
    if (this.hand) this.moveHand();
  }

  /** The tree with the wands, and signs that remember what you know */
  drawTree(ctx, R) {
    const { x, y, w, h, top, side, cw, ch } = R.tree;
    const { time } = this;
    // Trunk and branches
    tube(ctx, () => {
      ctx.moveTo(x + side * 0.55, R.tall ? y + h + 0.3 : R.desk);
      ctx.bezierCurveTo(x + side * 0.2, y + h * 0.7, x + side * 0.75, y + h * 0.4, x + side * 0.5, y + top);
    }, '#7a4a2e', 0.5, 0.06);
    woods.forEach((wood, row) => {
      const by = y + top + row * ch + 0.1;
      const c = WOODS[wood];
      const know = this.known('wood', wood);
      ctx.save();
      if (know < 0) ctx.globalAlpha *= 0.45;
      tube(ctx, () => {
        ctx.moveTo(x + side * 0.55, by + 0.3);
        ctx.bezierCurveTo(x + side * 1.2, by - 0.12, x + w * 0.6, by + 0.12, x + w - 0.1, by - 0.03);
      }, dark(c.color, 0.25), 0.17, 0.05);
      const n = Math.round(w * 2.6);
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n;
        const lx = lerp(x + side * 0.9, x + w, k);
        const ly = by + 0.02 + Math.sin(i * 2.7) * 0.17;
        if (wood === 'kers') {
          for (let j = 0; j < 5; j++) disc(ctx, lx + Math.cos(j * 1.257) * 0.07, ly + Math.sin(j * 1.257) * 0.07, 0.06, i % 3 ? '#ffc4dc' : '#ff9fc4', 0.012);
          disc(ctx, lx, ly, 0.035, '#ffe27a', 0);
        } else leaf(ctx, lx, ly, wood === 'wilg' ? 0.19 : 0.17, wood === 'wilg' ? 1.3 + Math.sin(i + time * 0.8) * 0.25 : i * 1.9, i % 2 ? c.leaf : light(c.leaf, 0.25));
      }
      ctx.restore();
      this.sign(ctx, x + side * 0.5, by + ch * 0.42, side * 0.98, know, (size) => letters(ctx, wood.toUpperCase(), 0, 0.02, size, { fill: '#4a2a14' }));
    });
    hearts.forEach((heart, col) => this.sign(ctx, x + side + (col + 0.5) * cw, y + top * 0.32, 1.05, this.known('heart', heart), () => heartIcon(ctx, heart, 0, 0, 0.42, time)));

    for (const c of R.cells) {
      if (this.hand && this.hand.id === c.id) continue;
      if (this.mine === c.id || (this.found && c.id === this.rightId && this.card)) continue;
      const out = this.tried.has(c.id) || this.known('wood', c.wood) < 0 || this.known('heart', c.heart) < 0;
      const swing = Math.sin(time * 1.3 + c.cx + c.cy) * 0.03;
      ctx.save();
      if (out) ctx.globalAlpha *= 0.38;
      stroke(ctx, [c.cx - R.long * 0.25, c.y + 0.2, c.cx - R.long * 0.25, c.cy - 0.08], '#e8d8b0', 0.022);
      stroke(ctx, [c.cx + R.long * 0.25, c.y + 0.2, c.cx + R.long * 0.25, c.cy - 0.12], '#e8d8b0', 0.022);
      at(ctx, c.cx, c.cy, () => at(ctx, -R.long / 2, 0.06, () => wand(ctx, c.wood, c.heart, { time: time + c.cx, spark: out ? 0 : 0.42, fat: 1.5 }), -0.05, R.long), swing);
      ctx.restore();
    }
  }

  /** A wooden sign, with a tick or a cross once you know */
  sign(ctx, x, y, w, know, draw) {
    const h = 0.56;
    at(ctx, x, y, () => {
      box(ctx, -w / 2, -h / 2, w, h, 0.1, know > 0 ? '#a8e88a' : know < 0 ? '#b0a4a8' : '#f4dca8', 0.045);
      if (know > 0) glow(ctx, 0, 0, w, '#c8ff9a', 0.5 + Math.sin(this.time * 4) * 0.15);
      draw(Math.min(0.32, w * 0.24));
      if (know < 0) {
        stroke(ctx, [-0.2, -0.2, 0.2, 0.2], '#c4303a', 0.09);
        stroke(ctx, [0.2, -0.2, -0.2, 0.2], '#c4303a', 0.09);
      } else if (know > 0) {
        disc(ctx, w / 2 - 0.02, -h / 2 + 0.03, 0.17, '#2f9f4a', 0.03);
        stroke(ctx, [w / 2 - 0.1, -h / 2 + 0.03, w / 2 - 0.04, -h / 2 + 0.1, w / 2 + 0.07, -h / 2 - 0.05], '#fff', 0.05);
      }
    });
  }

  get rightId() {
    return `${this.right.wood}-${this.right.heart}`;
  }

  // ---------- The wand in your hand ----------

  moveHand() {
    const { hand } = this;
    if (hand.held) return;
    // Let go: it hangs in the air for a moment, so you can take it again
    hand.x = lerp(hand.x, hand.home.x, 0.12);
    hand.y = lerp(hand.y, hand.home.y, 0.12);
  }

  drawHand(ctx) {
    const { hand, time } = this;
    if (!hand) return;
    const k = clamp(hand.path / WAVE);
    const h = HEARTS[hand.heart].color;
    this.trail.forEach((q, i) => twinkle(ctx, q.x, q.y, 0.24 * q.left * (i % 2 ? 0.7 : 1), i % 3 ? h : '#ffffff', q.left));
    for (const q of this.trail) q.left -= 0.03;
    this.trail = this.trail.filter((q) => q.left > 0);
    const long = 3.1;
    at(ctx, hand.x, hand.y, () => {
      // The tip is where your finger is
      at(ctx, -long * 0.76, long * 0.62, () => wand(ctx, hand.wood, hand.heart, { time, spark: 0.4 + k * 0.6, fat: 1.2 }), -0.69 + hand.lean, long);
    });
    glow(ctx, hand.x, hand.y, 0.8 + k * 1.6, h, 0.35 + k * 0.6);
    if (!hand.held && hand.path < 60) {
      const s = this.text * 1.35;
      letters(ctx, 'Zwaai maar!', hand.x, hand.y - 0.75 - Math.abs(Math.sin(time * 4)) * 0.15, s, { fill: '#fff3b0', edge: INK, line: 0.24 });
    }
  }

  /** px, py: pixels. Takes a wand, or the one in the air again */
  down(px, py) {
    if (super.down(px, py) || this.mishap || this.card || this.mine) return true;
    const x = px / this.s;
    const y = py / this.s;
    const c = this.R.cells.find((o) => hit(o, x, y));
    if (c && (!this.hand || this.hand.id !== c.id)) {
      if (this.tried.has(c.id)) {
        this.say('Die hebben we al gehad. Mijn winkel moet nog even bijkomen.');
        return true;
      }
      this.sound.pop();
      this.hand = { ...c, path: 0, lean: 0, home: { x: this.R.tree.x + this.R.tree.w * 0.45, y: this.R.tree.y + this.R.tree.h * 0.45 } };
    }
    if (this.hand) Object.assign(this.hand, { held: true, x, y, px, py });
    return true;
  }

  move(px, py) {
    const { hand } = this;
    if (!hand?.held || this.mishap) return;
    const d = Math.hypot(px - hand.px, py - hand.py);
    hand.path += (d * 1000) / Math.max(this.H * this.s, 500);
    hand.lean = clamp(hand.lean * 0.8 + (px - hand.px) * 0.012, -0.5, 0.5);
    Object.assign(hand, { px, py, x: px / this.s, y: py / this.s });
    if (d > 3) this.trail.push({ x: hand.x + (Math.random() - 0.5) * 0.3, y: hand.y + (Math.random() - 0.5) * 0.3, left: 1 });
    const step = Math.floor(hand.path / 250);
    if (step !== hand.step) this.sound.wave((hand.step = step));
    if (hand.path > WAVE) this.fire();
  }

  up(px, py) {
    super.up(px, py);
    if (this.hand) this.hand.held = false;
  }

  /** Waved enough: is it the right one? */
  fire() {
    const { hand, right } = this;
    this.hand = null;
    this.tried.add(hand.id);
    const wood = hand.wood === right.wood;
    const heart = hand.heart === right.heart;
    const colors = [WOODS[hand.wood].leaf, HEARTS[hand.heart].color, '#ffffff'];
    this.burst(hand.x, hand.y, 40, colors, 6, 0.3);
    if (wood && heart) {
      this.game.kept.found = true;
      this.found = { t: 0 };
      this.wow = this.time + 3;
      this.sound.match();
      this.say(`Ooooh! Dát is hem! ${this.nameOf([hand.wood, hand.heart])[0].toUpperCase()}${this.nameOf([hand.wood, hand.heart]).slice(1)}!`);
      for (let i = 0; i < 6; i++) this.later(0.25 + i * 0.33, () => this.burst(this.R.W * (0.2 + Math.random() * 0.6), this.R.H * (0.15 + Math.random() * 0.4), 34, ['#ffd23f', '#ff7ac0', '#7ad8ff', '#a8e85a', '#ffffff'], 6, 0.3));
      this.later(2.4, () => (this.card = true));
      return;
    }
    const kind = wood ? 'wood' : heart ? 'heart' : 'none';
    const left = MISHAPS.filter((q) => !this.done?.includes(q.id));
    const m = pick(left.length ? left : MISHAPS);
    this.done = [...(this.done || []), m.id];
    this.mishap = { ...m, t: 0, drops: Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), c: Math.random() })) };
    this.frogged = m.id === 'frog' ? 1 : 0;
    this.green = m.id === 'hair' ? 1 : 0;
    this.shake = 1;
    this.wow = this.time + 2;
    this.sound.oops(m.id);
    // First what goes wrong, then what it means
    this.say(m.text);
    this.later(2.5, () => !this.hand && this.say(pick(CLUES[kind])));
  }

  drawYou(ctx, R) {
    const { hero } = this.game;
    if (this.green) this.game = { ...this.game, hero: () => ({ ...hero(), hair: '#5fbf4a' }) };
    super.drawYou(ctx, R);
    this.game.hero = hero;
    this.drawHand(ctx);
    if (this.mishap) this.drawMishap(ctx, R);
    if (this.found && this.found.t < 2.4) {
      const k = this.found.t;
      for (let i = 0; i < 3; i++) glow(ctx, R.hero.x, R.hero.y - R.hero.s, 3 + k * 3 + i, ['#ffe27a', '#ffffff', '#ff9fc4'][i], Math.max(0, 0.9 - k * 0.4));
    }
  }

  drawMishap(ctx, R) {
    const { id, t, time, drops } = this.mishap;
    const a = Math.min(1, t * 3, (time - t) * 2);
    const { W, H } = R;
    ctx.save();
    ctx.globalAlpha *= clamp(a);
    if (id === 'rain') {
      const cx = R.keeper + 0.4;
      for (const d of drops) {
        const y = 2.2 + ((d.y * 6 + t * 7) % (R.desk - 2));
        stroke(ctx, [cx - 2 + d.x * 4, y, cx - 2.05 + d.x * 4, y + 0.28], '#9fe0ff', 0.05);
      }
      for (const [x, y, r] of [[-1.3, 0, 0.9], [1.3, 0.05, 0.9], [-0.5, -0.4, 1.1], [0.6, -0.35, 1.05], [0, 0.15, 1.1]]) puff(ctx, cx + x, 1.9 + y, r * 1.25, '#8a94b8', 1);
      if (t % 1.7 < 0.12) poly(ctx, [cx, 2.4, cx - 0.4, 3.5, cx, 3.4, cx - 0.3, 4.6, cx + 0.6, 3.1, cx + 0.15, 3.15, cx + 0.5, 2.4], '#ffe27a', 0.05);
    } else if (id === 'cheese') {
      for (const d of drops) at(ctx, d.x * W, -1 + ((d.y * 5 + t * 7) % (H + 2)), () => {
        poly(ctx, [-0.32, 0.16, 0.32, 0.16, 0.32, -0.08, -0.32, -0.26], '#ffd84a', 0.045);
        disc(ctx, -0.08, 0.02, 0.055, '#e0a035', 0);
        disc(ctx, 0.15, 0.06, 0.04, '#e0a035', 0);
      }, d.c * 6 + t * (d.c * 6 - 3));
    } else if (id === 'bubbles') {
      for (const d of drops) {
        const r = 0.2 + d.c * 0.45;
        const x = d.x * W + Math.sin(t * 2 + d.c * 9) * 0.3;
        const y = H + 1 - ((d.y * 6 + t * (2.2 + d.c * 2)) % (H + 2));
        disc(ctx, x, y, r, `hsla(${d.c * 360},90%,80%,0.22)`, 0.03, `hsla(${d.c * 360},90%,88%,0.9)`);
        oval(ctx, x - r * 0.35, y - r * 0.4, r * 0.24, r * 0.13, 'rgba(255,255,255,0.9)', 0, -0.7);
      }
    } else if (id === 'duck') {
      const k = (t / time) * 1.15;
      at(ctx, -1.6 + k * (W + 3), R.desk - 1.6 + Math.sin(t * 7) * 0.4, () => this.bigDuck(ctx, t), Math.sin(t * 7) * 0.12, 1.7);
    } else if (id === 'frog' && t < 0.7) for (let i = 0; i < 8; i++) puff(ctx, R.keeper + Math.cos(i) * t * 2, R.desk - 1.6 + Math.sin(i) * t * 2, 0.7 + t, '#a8e88a', 1 - t / 0.7);
    ctx.restore();
  }

  bigDuck(ctx, t) {
    const flap = Math.sin(t * 16) * 0.5;
    shape(ctx, () => {
      ctx.moveTo(0.5, -0.1);
      ctx.bezierCurveTo(0.5, 0.4, -0.5, 0.45, -0.75, 0.05);
      ctx.lineTo(-1.05, -0.3);
      ctx.bezierCurveTo(-0.5, -0.25, 0.05, -0.5, 0.5, -0.1);
    }, '#fff6e0', 0.06);
    disc(ctx, 0.52, -0.42, 0.34, '#fff6e0', 0.06);
    poly(ctx, [0.78, -0.5, 1.22, -0.38, 0.78, -0.24], '#f08a2e', 0.05);
    disc(ctx, 0.62, -0.5, 0.07, INK, 0);
    at(ctx, -0.1, -0.1, () => shape(ctx, () => {
      ctx.moveTo(0.2, 0);
      ctx.quadraticCurveTo(-0.3, -0.75, -0.85, -0.5);
      ctx.quadraticCurveTo(-0.4, 0.1, 0.2, 0);
    }, '#ffffff', 0.055), flap);
  }

  // ---------- Found: buying it ----------

  get wantsCard() {
    return this.card && !this.mine;
  }

  drawTalk(ctx, R) {
    if (this.wantsCard) this.drawFound(ctx, R);
    super.drawTalk(ctx, R);
  }

  drawFound(ctx, R) {
    const t = Math.max(0.35, this.text);
    const w = R.tall ? R.W - 0.7 : Math.min(8.8, R.W - 6.4);
    const h = R.tall ? 6.4 : Math.min(6.1, R.H - 2.5);
    const x = R.tall ? 0.35 : R.area.x + R.area.w / 2 - w / 2;
    const y = R.tall ? Math.min(R.desk + 1.7, R.H - h - 0.2) : R.H - h - 0.75;
    parchment(ctx, x, y, w, h, { seed: 8 });
    const { wood, heart } = this.right;
    for (let i = 0; i < 3; i++) glow(ctx, x + w / 2, y + 1.35, 2.2, ['#ffe27a', HEARTS[heart].color, WOODS[wood].leaf][i], 0.5, false);
    at(ctx, x + w * 0.2, y + 1.5, () => wand(ctx, wood, heart, { time: this.time, spark: 0.3 }), -0.12, w * 0.6);
    for (let i = 0; i < 7; i++) twinkle(ctx, x + w * (0.15 + ((i * 0.37) % 0.7)), y + 0.7 + ((i * 0.53) % 1.5), 0.13 + Math.sin(this.time * 4 + i * 2) * 0.07, i % 2 ? '#ffffff' : HEARTS[heart].color);
    letters(ctx, 'Deze past bij jou!', x + w / 2, y + 2.65, t * 1.5, { fill: '#6a2a14' });
    paragraph(ctx, `${WOODS[wood].name[0].toUpperCase()}${WOODS[wood].name.slice(1)} met ${HEARTS[heart].name}. Er is er maar één van.`, x + w / 2, y + 2.65 + t * 1.7, w - 1.2, t, { font: SANS, weight: 600, fill: '#4a3222' });
    const bh = Math.max(0.95, 46 / this.s);
    this.button(ctx, { x: x + 0.6, y: y + h - bh - 0.5, w: w - 1.2, h: bh }, 'Kopen voor', () => this.buyWand(), { price: WAND_PRICE, off: purse(this.p) < WAND_PRICE });
  }

  buyWand() {
    const { p } = this;
    if (owns(p, 'wand')) return;
    if (purse(p) < WAND_PRICE) {
      this.shake = 1;
      this.sound.no();
      this.say(vaultOpened(p) ? `Je komt ${WAND_PRICE - purse(p)} dukaten tekort. Ik leg hem voor je apart!` : 'Nog geen dukaten? Haal ze maar uit jouw kluis in De Mollenbank. Ik leg hem voor je apart!');
      return;
    }
    const before = listLeft(p).length;
    pay(p, WAND_PRICE);
    remember(p, `wand-${this.rightId}`);
    this.game.save();
    this.fly(7, this.purseAt, [this.R.keeper + 1.3, this.R.desk - 0.1], { each: () => this.sound.coin() });
    this.sound.buy();
    this.bump = 1;
    this.fresh = { id: 'wand', t: 0 };
    this.game.bought('wand');
    this.mine = this.rightId;
    this.card = false;
    this.wow = this.time + 1.5;
    const { x, y, s } = this.R.hero;
    this.burst(x + 0.8, y - s * 1.2, 40, ['#ffe27a', '#ffffff', HEARTS[this.right.heart].color], 5, 0.26);
    this.say(before && listDone(p) ? 'Hoera, je lijst is af! Nu heb je alles voor Toverschool Goudvonk!' : 'Alsjeblieft! Buiten kun je ermee toveren: druk maar op TOVER.');
  }

  joke() {
    this.told = (this.told ?? -1) + 1;
    this.say(['Ik hak ze zelf uit. Met mijn neus. Vandaar die hoofdpijn.', 'Een stok van een gewone boom? Daar kun je alleen een hond mee blij maken.', 'Zwaaien doe je uit je pols. Niet uit je tenen.'][this.told % 3]);
    this.sound.pop();
  }

  tap(x, y) {
    if (Math.abs(x - this.R.keeper) < 1.5 && y > this.R.desk - 3.6 && y < this.R.desk + 0.9 && !this.mishap) this.joke();
  }
}
