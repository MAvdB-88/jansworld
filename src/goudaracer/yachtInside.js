/**
 * On board the superyacht (yacht.js): two decks to walk around on. On the main deck a cinema, a disco, a bar with ice
 * cream, your bedroom, a play room, the wheelhouse and the garage of the jet ski; on the sun deck a swimming pool, a hot tub
 * and the helicopter that takes you to a garage. Nobody chases you here: it is all yours.
 *
 * Coordinates are metres from the top left corner, as in interior.js. The bow points to the right.
 */

import { Interior, text, plate } from './interior.js';
import { drawSwimmer } from './pool.js';
import { drawWalker, YOU } from './figures.js';
import { roundRect } from './vehicle.js';
import { drawJetSki } from './jetskiLook.js';
import { drawHelicopter } from './helicopterLook.js';

const INK = '#2a2230';
const MID = 8; // the middle of the ship, across
const HALF = 7.2;
const BOW = 34; // where it starts to get narrower
const TIP = 50;
const SWIM = 0.6; // how fast you swim, as a share of walking
const NEAR = 1.7; // metres from something to use it
const SLEEP = 3.2; // seconds
const FILM = 14;

const within = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Half the width of the deck at x */
const halfAt = (x) => (x < BOW ? HALF : HALF * Math.sqrt(Math.max(0, 1 - ((x - BOW) / (TIP - BOW)) ** 2)));

const top = (x, w, more) => ({ x, y: 1.2, w, h: 5, door: { x: x + w / 2 - 1.1, y: 6.1, w: 2.2, h: 0.7 }, ...more });
const bottom = (x, w, more) => ({ x, y: 9.8, w, h: 5, door: { x: x + w / 2 - 1.1, y: 9.2, w: 2.2, h: 0.7 }, ...more });

const PLAN = {
  width: 51,
  height: 16,
  name: 'Superjacht',
  emoji: '🛥️',
  outside: '#3fa7e8',
  corridor: { x: 8.6, y: 6.7, w: 29.4, h: 2.6 },
  stairs: { x: 31, y: 10.4, w: 6.4, h: 2.8 },
  landing: { x: 29, y: 9.2, w: 2.1, h: 4 }, // from the corridor to the stairs
  exit: { x: 18.6, y: 15.1, w: 2.4, h: 0.6 },
  floors: [
    {
      name: 'Hoofddek',
      rooms: [
        { kind: 'garage', name: 'Jetski-garage', floor: '#b9c3cf', x: 1.2, y: 1.6, w: 6.8, h: 12.8, door: { x: 7.9, y: 7, w: 0.8, h: 2 } },
        top(9, 9, { kind: 'cinema', name: 'Bioscoop', floor: '#5a3347' }),
        top(18.6, 8.4, { kind: 'bar', name: 'IJsbar', floor: '#ffe3ec' }),
        top(27.6, 9, { kind: 'disco', name: 'Disco', floor: '#2b2440' }),
        bottom(9, 7.4, { kind: 'bed', name: 'Jouw slaapkamer', floor: '#cfe0f5' }),
        bottom(17, 5.6, { kind: 'lobby', name: 'Superjacht', floor: '#f5ead2' }),
        bottom(23.2, 5.2, { kind: 'play', name: 'Speelkamer', floor: '#c9efc4' }),
        { kind: 'helm', name: 'Stuurhut', floor: '#dfe6ee', x: 38.6, y: 3.6, w: 7, h: 8.8, door: { x: 37.9, y: 7, w: 0.8, h: 2 } }
      ]
    },
    {
      name: 'Zonnedek',
      rooms: [
        { kind: 'pool', name: 'Zwembad', x: 4, y: 4.2, w: 14, h: 7.6 },
        { kind: 'tub', name: 'Bubbelbad', x: 22, y: 3, w: 4.4, h: 4.4 }
      ]
    }
  ]
};

// What stands in the way, on both decks
const THINGS = [
  [
    { x: 12.2, y: 3.3, w: 4.6, h: 0.9, sofa: true },
    { x: 19.2, y: 2.4, w: 7.2, h: 0.8, bar: true },
    { x: 28, y: 1.5, w: 2.2, h: 1, dj: true },
    { x: 9.3, y: 12, w: 3.4, h: 2.5, bed: true },
    { x: 14.4, y: 13.6, w: 1.7, h: 0.9, desk: true },
    { x: 26.9, y: 10.2, w: 1.3, h: 2.2, table: true },
    { x: 42.8, y: 6.5, w: 1, h: 3, wheel: true },
    { x: 2, y: 3, w: 1.6, h: 1.3, box: '🤿' },
    { x: 4.4, y: 3, w: 1.6, h: 1.3, box: '🛟' },
    { x: 2, y: 12.4, w: 1.6, h: 1.3, box: '🎣' }
  ],
  [
    ...[5, 8, 11, 14, 17].map((x, i) => ({ x, y: 1.5, w: 1.9, h: 0.95, lounger: i })),
    ...[5, 8, 11, 14].map((x, i) => ({ x, y: 13.6, w: 1.9, h: 0.95, lounger: i + 2 })),
    { x: 40.4, y: 7, w: 3.2, h: 2, heli: true },
    { x: 28.6, y: 2.6, w: 3.4, h: 0.8, bar: true }
  ]
];
const JETSKI = { x: 4.4, y: 8 };
const SCREEN = { x: 10, y: 1.35, w: 7, h: 1.1 };
const TOWELS = ['#ff6fae', '#ffd23f', '#46b84f', '#3586e8', '#ff8a3d', '#b05ce8', '#ff6fae'];
const FLAVOURS = [['🍦', 'vanille'], ['🍨', 'aardbei'], ['🍧', 'framboos'], ['🍡', 'kauwgom'], ['🧀', 'Goudse kaas']];
const CREW = [
  { floor: 0, x: 45, y: 11, shirt: '#ffffff', hair: '#3b2414', says: ['Welkom aan boord, kapitein!', 'Waar varen we heen?', 'Pas op, een smalle brug! O nee, dat past.'] },
  { floor: 0, x: 22.8, y: 1.75, shirt: '#ff6fae', hair: '#e8b04a', longHair: true, says: ['IJsje, kapitein?', 'Kaasijs is het lekkerst!'] },
  { floor: 0, x: 29, y: 3.4, shirt: '#ffd23f', hair: '#1d1d1d', says: ['Zet hem op, DJ!', 'Dansen!'], dances: true },
  { floor: 1, x: 30.2, y: 1.9, shirt: '#46b84f', hair: '#a3522a', says: ['Naar de garage? Neem de helikopter!', 'Sapje erbij?', 'Lekker weer hè, kapitein!'] }
];

export class YachtInside extends Interior {
  /** events: sail(), jetski(), fly(), exit(), stairs(), splash(), kick(), treat(emoji, name), sleep(), awake(), film(); jetskiHere(): is it on board */
  constructor(events, jetskiHere) {
    super(PLAN, events);
    this.jetskiHere = jetskiHere;
    this.floors[0].rooms.find((r) => r.kind === 'play').ball = { x: 24.6, y: 12.6, vx: 0, vy: 0, turn: 0 };
    this.floors[1].rooms.find((r) => r.kind === 'pool').ball = { x: 11, y: 8, vx: 0, vy: 0, turn: 0 };
  }

  get label() {
    return `🛥️ ${this.room ? this.room.name : this.floorName}`;
  }

  /** Rock music as long as you are in the disco */
  get dancing() {
    return this.floor === 0 && this.room?.kind === 'disco';
  }

  enter() {
    super.enter();
    this.room = null;
    this.wet = false;
    this.asleep = 0; // seconds left
    this.film = 0;
    this.treat = null; // the ice cream in your hand: { icon, left }
    this.spin = 0; // seconds left of your best dance
    this.arrived = false; // just came up or down the stairs
  }

  /** At the stern, where the jet ski is: when you come back on it */
  enterFromJetSki() {
    this.enter();
    Object.assign(this.me, { x: 6.6, y: 8, angle: 0 });
  }

  /** On the sun deck, when you land there */
  enterFromHelicopter() {
    this.enter();
    this.floor = 1;
    Object.assign(this.me, { x: 37.4, y: 8, angle: Math.PI });
  }

  /** With your finger still on the screen you would walk straight back: first off the stairs */
  takeStairs() {
    super.takeStairs();
    this.arrived = true;
  }

  solid(x, y) {
    if (this.arrived && within(this.plan.stairs, x, y) && x > this.plan.stairs.x + 4) return true;
    if (THINGS[this.floor].some((o) => within(o, x, y))) return true;
    const { corridor, stairs, landing, exit } = this.plan;
    if (this.floor === 1) {
      if (within(stairs, x, y)) return false;
      if (within({ x: stairs.x, y: stairs.y - 0.3, w: stairs.w + 0.3, h: stairs.h + 0.6 }, x, y)) return x > stairs.x + 0.2;
      return x < 1.4 || Math.abs(y - MID) > halfAt(x + 0.8) - 0.5;
    }
    if (within(corridor, x, y) || within(stairs, x, y) || within(landing, x, y) || within({ ...exit, y: exit.y - 0.5, h: 2.5 }, x, y)) return false;
    if (this.jetskiHere() && Math.abs(x - JETSKI.x) < 1.8 && Math.abs(y - JETSKI.y) < 0.8) return true;
    return !this.rooms.some((r) => within(r, x, y) || within(r.door, x, y));
  }

  /** What there is to do here */
  get spots() {
    if (this.floor === 1) {
      return [
        { x: 42, y: MID, r: 4.6, icon: '🚁', label: 'VLIEGEN', run: () => this.events.fly() },
        { x: 30.3, y: 3.8, icon: '🍹', label: 'SAPJE', run: () => this.eat('🍹', 'sinaasappel') }
      ];
    }
    return [
      { x: 42, y: 8, icon: '🛥️', label: 'VAREN', run: () => this.events.sail() },
      { x: JETSKI.x, y: JETSKI.y, r: 3, icon: '🌊', label: 'JETSKI', run: () => this.events.jetski() },
      { x: 22.8, y: 3.7, r: 2.6, icon: '🍦', label: 'IJSJE', run: () => this.eat(...pick(FLAVOURS)) },
      { x: 14.5, y: 4.6, r: 2.4, icon: '🎬', label: 'FILM', run: () => this.watch() },
      { x: 12.9, y: 12.4, icon: '🛏️', label: 'SLAPEN', run: () => this.sleep() },
      { x: 32.4, y: 4, r: 3, icon: '🕺', label: 'DANSEN', run: () => (this.spin = 1.6) }
    ];
  }

  get action() {
    if (this.fade || this.asleep > 0 || this.film > 0) return null;
    const { x, y } = this.me;
    return this.spots.find((s) => Math.hypot(s.x - x, s.y - y) < (s.r || NEAR)) || null;
  }

  eat(icon, name) {
    this.treat = { icon, left: 25 };
    this.events.treat(icon, name);
  }

  sleep() {
    this.asleep = SLEEP;
    this.me.speed = 0;
    this.events.sleep();
  }

  watch() {
    this.film = FILM;
    Object.assign(this.me, { x: 14.5, y: 4.75, angle: -Math.PI / 2, speed: 0 });
    this.events.film();
  }

  update(dt, ctrl) {
    if (this.asleep > 0) {
      this.asleep -= dt;
      this.time += dt;
      if (this.asleep <= 0) this.events.awake();
      return;
    }
    const moving = ctrl.targetAngle !== undefined && ctrl.throttle > 0.05;
    // Walk away and the film stops; not at once, with the finger still on the button
    if (this.film > 0) this.film = moving && this.film < FILM - 0.6 ? 0 : Math.max(0, this.film - dt);
    this.spin = Math.max(0, this.spin - dt);
    if (this.treat && (this.treat.left -= dt) <= 0) this.treat = null;
    super.update(dt, this.film > 0 ? { throttle: 0 } : this.wet ? { ...ctrl, throttle: (ctrl.throttle || 0) * SWIM } : ctrl);
    if (this.me.x < this.plan.stairs.x + 1) this.arrived = false;
    const wet = this.floor === 1 && !!this.roomAt(this.me.x, this.me.y);
    if (wet && !this.wet) this.events.splash();
    this.wet = wet;
  }

  // ---------- Drawing ----------

  drawFloor(ctx) {
    const { time } = this;
    // Waves along the ship
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 0.16;
    ctx.beginPath();
    for (let y = -7; y < 24; y += 3) {
      for (let x = -12 - ((time * 1.5) % 6); x < 66; x += 6) {
        const at = x + (((y + 7) / 3) % 2) * 3;
        ctx.moveTo(at, y);
        ctx.quadraticCurveTo(at + 0.6, y - 0.5, at + 1.2, y);
        ctx.quadraticCurveTo(at + 1.8, y + 0.5, at + 2.4, y);
      }
    }
    ctx.stroke();
    const hull = (grow) => {
      ctx.beginPath();
      ctx.moveTo(0.6 - grow, MID - HALF - grow + 1);
      ctx.quadraticCurveTo(0.6 - grow, MID - HALF - grow, 2 - grow, MID - HALF - grow);
      ctx.lineTo(BOW, MID - HALF - grow);
      ctx.ellipse(BOW, MID, TIP - BOW + grow, HALF + grow, 0, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(2 - grow, MID + HALF + grow);
      ctx.quadraticCurveTo(0.6 - grow, MID + HALF + grow, 0.6 - grow, MID + HALF + grow - 1);
      ctx.closePath();
    };
    for (const [grow, color] of [[1.5, 'rgba(255,255,255,0.55)'], [0.95, INK], [0.75, '#ffffff'], [0.35, '#1f4fbf'], [0.12, this.floor ? '#d9a566' : '#eef2f8']]) {
      hull(grow);
      ctx.fillStyle = color;
      ctx.fill();
    }
    if (this.floor === 1) this.drawSunDeck(ctx, hull);
    else this.drawMainDeck(ctx);
  }

  drawMainDeck(ctx) {
    const { corridor, landing } = this.plan;
    for (const r of [corridor, landing]) {
      ctx.fillStyle = INK;
      ctx.fillRect(r.x - 0.12, r.y - 0.12, r.w + 0.24, r.h + 0.24);
    }
    ctx.fillStyle = '#b3364a';
    for (const r of [corridor, landing]) ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = '#ffd23f';
    for (const y of [corridor.y + 0.25, corridor.y + corridor.h - 0.37]) ctx.fillRect(corridor.x, y, corridor.w, 0.12);
    this.drawStairs(ctx, true);
    plate(ctx, '➡️ Zonnedek', 33.8, 14.1, '#ffffff', 0.62);
  }

  drawSunDeck(ctx, hull) {
    ctx.save();
    hull(0.12);
    ctx.clip();
    ctx.strokeStyle = 'rgba(110,70,30,0.35)';
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    for (let y = 1; y < 16; y += 0.8) {
      ctx.moveTo(0, y);
      ctx.lineTo(TIP, y);
    }
    ctx.stroke();
    ctx.restore();
    // The helipad
    ctx.lineWidth = 0.14;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.arc(42, MID, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#4c5a66';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(42, MID, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,196,0,${0.2 + Math.sin(this.time * 4) * 0.12})`;
    ctx.fill();
    ctx.lineWidth = 0.25;
    ctx.strokeStyle = '#ffd23f';
    ctx.stroke();
    plate(ctx, '🚁 Naar de garage', 42, MID - 4.6, '#ffd23f', 0.62);
    ctx.fillStyle = INK;
    const { stairs } = this.plan;
    ctx.fillRect(stairs.x, stairs.y - 0.2, stairs.w + 0.2, stairs.h + 0.4);
    this.drawStairs(ctx, false);
    plate(ctx, '➡️ Naar beneden', 33.8, stairs.y - 0.8, '#ffffff', 0.62);
  }

  drawStairs(ctx, up) {
    const { stairs } = this.plan;
    const n = 12;
    for (let i = 0; i < n; i++) {
      const c = up ? 170 + i * 7 : 215 - i * 11;
      ctx.fillStyle = `rgb(${c},${c - 6},${c - 16})`;
      ctx.fillRect(stairs.x + (i * stairs.w) / n, stairs.y, stairs.w / n + 0.02, stairs.h);
      ctx.fillStyle = 'rgba(42,34,48,0.4)';
      ctx.fillRect(stairs.x + (i * stairs.w) / n, stairs.y, 0.07, stairs.h);
    }
  }

  drawRoom(ctx, r) {
    if (r.kind === 'pool') this.drawPool(ctx, r);
    else if (r.kind === 'tub') this.drawTub(ctx, r);
    else {
      ctx.fillStyle = INK;
      ctx.fillRect(r.x - 0.12, r.y - 0.12, r.w + 0.24, r.h + 0.24);
      ctx.fillStyle = r.floor;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.fillRect(r.door.x, r.door.y - 0.1, r.door.w, r.door.h + 0.2);
      if (r.kind === 'disco') this.drawDisco(ctx, r);
      else if (r.kind === 'cinema') this.drawScreen(ctx);
      else if (r.kind === 'lobby') {
        text(ctx, '⚓', r.x + r.w / 2, r.y + 2.7, 2.2, '#c9a45b');
        for (const x of [r.x + 0.8, r.x + r.w - 0.8]) text(ctx, '🪴', x, r.y + 4.2, 1.2);
      } else if (r.kind === 'garage') this.drawGarage(ctx, r);
      else if (r.kind === 'helm') this.drawHelm(ctx, r);
    }
    if (r === this.rooms[this.rooms.length - 1]) {
      for (const o of THINGS[this.floor]) this.drawThing(ctx, o);
      for (const c of CREW) if (c.floor === this.floor) this.drawCrew(ctx, c);
    }
    if (r.kind === 'play') this.drawBall(ctx, r.ball, '⚽');
  }

  drawBall(ctx, b, icon) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.turn);
    text(ctx, icon, 0, 0.04, 0.95);
    ctx.restore();
  }

  box(ctx, o, color, round = 0.2) {
    roundRect(ctx, o.x, o.y, o.w, o.h, round);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 0.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  drawThing(ctx, o) {
    const cx = o.x + o.w / 2;
    const cy = o.y + o.h / 2;
    if (o.lounger !== undefined) {
      this.box(ctx, o, '#ffffff');
      this.box(ctx, { x: o.x + 0.15, y: o.y + 0.12, w: o.w - 0.3, h: o.h - 0.24 }, TOWELS[o.lounger], 0.12);
      if (o.lounger % 3 === 1) text(ctx, '😎', o.x + 0.45, cy, 0.7);
    } else if (o.bar) {
      this.box(ctx, o, '#8a5a2e');
      const stock = this.floor ? ['🍹', '🧃', '🍍'] : ['🍦', '🍨', '🍧', '🍡', '🧀'];
      stock.forEach((s, i) => text(ctx, s, o.x + ((i + 0.5) * o.w) / stock.length, cy, 0.8));
    } else if (o.sofa) {
      this.box(ctx, o, '#c23b52', 0.3);
      for (const k of [1, 2]) ctx.fillRect(o.x + (k * o.w) / 3, o.y, 0.06, o.h);
    } else if (o.dj) {
      this.box(ctx, o, '#3a3542');
      for (const x of [0.6, 1.6]) {
        ctx.save();
        ctx.translate(o.x + x, cy);
        ctx.rotate(this.time * 3);
        text(ctx, '💿', 0, 0, 0.75);
        ctx.restore();
      }
    } else if (o.bed) {
      this.box(ctx, o, '#8a5a2e', 0.3);
      this.box(ctx, { x: o.x + 0.2, y: o.y + 0.2, w: o.w - 0.4, h: o.h - 0.4 }, '#ffffff');
      this.box(ctx, { x: o.x + 1.3, y: o.y + 0.2, w: o.w - 1.5, h: o.h - 0.4 }, '#3586e8');
      text(ctx, '⚓', o.x + 2.3, cy, 0.9, '#ffffff');
    } else if (o.desk) {
      this.box(ctx, o, '#b98650');
      text(ctx, '🪔', cx, cy, 0.8);
    } else if (o.table) {
      this.box(ctx, o, '#2f9e44');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(o.x, cy - 0.04, o.w, 0.08);
      text(ctx, '🏓', cx, cy - 0.6, 0.6);
    } else if (o.box) {
      this.box(ctx, o, '#e0913c');
      text(ctx, o.box, cx, cy, 0.95);
    } else if (o.wheel) {
      this.box(ctx, o, '#8a5a2e');
      ctx.save();
      ctx.translate(o.x - 0.1, cy);
      ctx.rotate(Math.sin(this.time * 0.7) * 0.5);
      ctx.lineWidth = 0.14;
      ctx.strokeStyle = '#c9822f';
      ctx.beginPath();
      ctx.arc(0, 0, 0.75, 0, Math.PI * 2);
      for (let i = 0; i < 8; i++) {
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos((i * Math.PI) / 4) * 1.02, Math.sin((i * Math.PI) / 4) * 1.02);
      }
      ctx.stroke();
      ctx.restore();
    } else if (o.heli) this.drawHelicopter(ctx, cx, cy);
  }

  drawHelicopter(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.35);
    drawHelicopter(ctx, { time: this.time });
    ctx.restore();
  }

  drawDisco(ctx, r) {
    const colors = ['#ff3d8b', '#3586e8', '#ffd23f', '#46b84f', '#b05ce8', '#ff8a3d'];
    const beat = Math.floor(this.time * (this.dancing ? 5 : 1.2));
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 3; j++) {
        ctx.fillStyle = colors[(i * 2 + j * 3 + beat * (1 + ((i + j) % 2))) % colors.length];
        ctx.globalAlpha = 0.85;
        ctx.fillRect(r.x + 2.8 + i, r.y + 1.7 + j, 0.95, 0.95);
      }
    }
    ctx.globalAlpha = 1;
    text(ctx, '🪩', r.x + 5.8, r.y + 0.75, 1.2);
    for (const [i, x] of [2.4, 7.9].entries()) {
      const t = (this.time * 0.6 + i * 0.5) % 1;
      ctx.globalAlpha = 1 - t;
      text(ctx, i ? '♫' : '♪', r.x + x + Math.sin(t * 6) * 0.2, r.y + 2 - t * 1.4, 0.9, '#ffffff');
      ctx.globalAlpha = 1;
    }
  }

  /** The film: the cheese car is chased by a dragon, and then the other way round */
  drawScreen(ctx) {
    const s = SCREEN;
    this.box(ctx, { x: s.x - 0.15, y: s.y - 0.1, w: s.w + 0.3, h: s.h + 0.2 }, '#1d1822', 0.1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(s.x, s.y, s.w, s.h);
    ctx.clip();
    const t = this.time % 8;
    ctx.fillStyle = t < 4 ? '#8fd8f5' : '#ffc27a';
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = '#5a5f6b';
    ctx.fillRect(s.x, s.y + 0.78, s.w, 0.4);
    const k = (t % 4) / 4;
    const x = t < 4 ? s.x + s.w + 2 - k * (s.w + 5) : s.x - 3 + k * (s.w + 5);
    text(ctx, '🚗', x, s.y + 0.65, 0.85);
    text(ctx, '🐉', x + (t < 4 ? 1.7 : 1.6), s.y + 0.5, 0.95);
    if (t < 4) text(ctx, '🔥', x + 0.85, s.y + 0.6, 0.55);
    ctx.restore();
    if (this.film > 0) {
      const glow = 0.12 + Math.sin(this.time * 9) * 0.05;
      ctx.fillStyle = `rgba(255,255,255,${glow})`;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y + s.h);
      ctx.lineTo(s.x + s.w, s.y + s.h);
      ctx.lineTo(s.x + s.w + 0.8, 6.1);
      ctx.lineTo(s.x - 0.8, 6.1);
      ctx.fill();
    }
  }

  drawGarage(ctx, r) {
    // The door to the water is open
    ctx.fillStyle = '#3fa7e8';
    ctx.fillRect(r.x - 0.9, 6.2, 1.6, 3.6);
    ctx.fillStyle = '#ffd23f';
    for (let i = 0; i < 6; i++) ctx.fillRect(r.x + 0.75, 6.2 + i * 0.62, 0.2, 0.34);
    if (!this.jetskiHere()) return;
    const glow = 0.35 + Math.sin(this.time * 4) * 0.15;
    ctx.beginPath();
    ctx.ellipse(JETSKI.x, JETSKI.y, 2.5, 1.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,196,0,${glow})`;
    ctx.fill();
    ctx.save();
    ctx.translate(JETSKI.x, JETSKI.y);
    ctx.rotate(Math.PI);
    drawJetSki(ctx, { dry: true });
    ctx.restore();
  }

  drawHelm(ctx, r) {
    // Windows all around the front
    ctx.fillStyle = '#8fd8f5';
    ctx.fillRect(r.x + r.w - 0.35, r.y + 0.4, 0.35, r.h - 0.8);
    ctx.fillRect(r.x + 1.5, r.y, r.w - 2, 0.3);
    ctx.fillRect(r.x + 1.5, r.y + r.h - 0.3, r.w - 2, 0.3);
    text(ctx, '🧭', r.x + 1, r.y + 1.1, 1.1);
    text(ctx, '🗺️', r.x + 1, r.y + r.h - 1.1, 1.2);
    const glow = 0.4 + Math.sin(this.time * 4) * 0.2;
    ctx.beginPath();
    ctx.arc(41.7, 8, 0.8, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,196,0,${glow})`;
    ctx.fill();
  }

  water(ctx, r) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 0.12;
    ctx.beginPath();
    for (let y = r.y + 0.8, i = 0; y < r.y + r.h; y += 1.4, i++) {
      for (let x = r.x + (i % 2) * 1.6 + Math.sin(this.time * 0.8 + i) * 0.5; x < r.x + r.w; x += 3.2) {
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 0.4, y - 0.35, x + 0.8, y);
        ctx.quadraticCurveTo(x + 1.2, y + 0.35, x + 1.6, y);
      }
    }
    ctx.stroke();
  }

  drawPool(ctx, r) {
    this.box(ctx, { x: r.x - 0.45, y: r.y - 0.45, w: r.w + 0.9, h: r.h + 0.9 }, '#ffffff', 0.6);
    ctx.save();
    roundRect(ctx, r.x, r.y, r.w, r.h, 0.4);
    ctx.fillStyle = '#39c6ee';
    ctx.fill();
    ctx.lineWidth = 0.1;
    ctx.stroke();
    ctx.clip();
    this.water(ctx, r);
    ctx.restore();
    for (const [icon, x, y, size] of [['🦩', 3, 5.8, 1.7], ['🦆', 11.5, 2, 1], ['🍩', 10.6, 6, 1.4]]) {
      text(ctx, icon, r.x + x + Math.sin(this.time * 0.6 + x) * 0.5, r.y + y + Math.cos(this.time * 0.8 + y) * 0.25, size);
    }
    this.drawBall(ctx, r.ball, '🏐');
  }

  drawTub(ctx, r) {
    this.box(ctx, { x: r.x - 0.5, y: r.y - 0.5, w: r.w + 1, h: r.h + 1 }, '#b98650', 1.6);
    this.box(ctx, r, '#6fdcf5', 1.4);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 26; i++) {
      const k = (this.time * 0.7 + i / 26) % 1;
      ctx.beginPath();
      ctx.arc(r.x + r.w / 2 + Math.sin(i * 2.4) * 1.6, r.y + r.h / 2 + Math.cos(i * 1.7) * 1.6, 0.05 + 0.2 * Math.sin(k * Math.PI), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawCrew(ctx, c) {
    const me = this.me;
    const near = Math.hypot(me.x - c.x, me.y - c.y) < 4.5;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.dances ? Math.PI / 2 + Math.sin(this.time * 6) * 0.5 : near ? Math.atan2(me.y - c.y, me.x - c.x) : Math.PI / 2);
    ctx.scale(2.5, 2.5);
    drawWalker(ctx, c);
    ctx.restore();
  }

  /** What the crew says to you, over everything else */
  drawWords(ctx) {
    for (const c of CREW) {
      if (c.floor !== this.floor || Math.hypot(this.me.x - c.x, this.me.y - c.y) > 4.5) continue;
      plate(ctx, c.says[Math.floor(this.time / 5) % c.says.length], c.x < 40 ? c.x + 1 : c.x - 3, c.y + (c.y < 2 ? 1.75 : -1.75), '#ffffff', 0.6);
    }
  }

  drawSign(ctx, r) {
    if (r.kind === 'lobby') return;
    if (r.kind === 'pool' || r.kind === 'tub') plate(ctx, r.kind === 'pool' ? '🏊 Zwembad' : '🫧 Bubbelbad', r.x + r.w / 2, r.y + r.h + 0.95, '#ffffff', 0.62);
    else if (r.kind === 'helm') plate(ctx, '🛥️ Stuurhut', r.x + 3, r.y - 0.4, '#ffd23f', 0.62);
    else if (r.kind === 'garage') plate(ctx, '🌊 Jetski', r.x + 3.4, r.y - 0.1, '#ffd23f', 0.62);
    else plate(ctx, r.name, r.door.x + 1.1, r.y < MID ? 7.05 : 8.95, '#ffffff', 0.5);
  }

  drawExit(ctx) {
    const { exit } = this.plan;
    ctx.fillStyle = '#d9a566';
    ctx.fillRect(exit.x, exit.y - 0.3, exit.w, 2.4);
    ctx.lineWidth = 0.1;
    ctx.strokeStyle = INK;
    ctx.strokeRect(exit.x, exit.y - 0.3, exit.w, 2.4);
    text(ctx, '🚪 naar buiten', exit.x + exit.w / 2, exit.y + 1.2, 0.72, '#ffffff', INK);
  }

  drawMe(ctx) {
    const { me } = this;
    if (this.asleep > 0) {
      const k = 1 - this.asleep / SLEEP;
      ctx.save();
      ctx.translate(10.6, 13.25);
      ctx.rotate(Math.PI);
      ctx.scale(2.4, 2.4);
      drawWalker(ctx, { ...YOU, bag: null });
      ctx.restore();
      ctx.fillStyle = `rgba(15,12,45,${0.75 * Math.sin(Math.min(1, k * 1.3) * Math.PI * 0.6)})`;
      ctx.fillRect(-20, -20, 100, 60);
      for (let i = 0; i < 3; i++) {
        const t = (this.time * 0.6 + i / 3) % 1;
        text(ctx, 'Z', 10.8 + t * 1.6, 12 - t * 2.6, 0.7 + t * 0.9, `rgba(255,255,255,${1 - t})`);
      }
      return;
    }
    if (this.wet) {
      drawSwimmer(ctx, me.x, me.y, me.angle, me.speed > 0.2 ? me.stride * 1.6 : this.time * 2, { cap: YOU.hair, skin: YOU.shirt, size: 1.15 });
    } else {
      ctx.save();
      ctx.translate(me.x, me.y);
      ctx.rotate(me.angle + (this.spin > 0 ? this.spin * 12 : this.dancing && me.speed < 0.3 ? Math.sin(this.time * 8) * 0.35 : 0));
      const s = 2.2 + (this.spin > 0 ? Math.sin(this.spin * 9) * 0.25 : 0);
      ctx.scale(s, s);
      drawWalker(ctx, { ...YOU, bag: this.floor ? null : YOU.bag }, me.speed > 0.2 ? me.stride : null);
      ctx.restore();
    }
    this.drawWords(ctx);
    if (this.film > 0) text(ctx, '🍿', me.x + 0.9, me.y - 0.1, 0.9);
    if (this.treat) text(ctx, this.treat.icon, me.x + 0.75, me.y - 0.65, 0.95);
  }
}
