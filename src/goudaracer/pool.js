/**
 * The inside of the Groenhovenbad: a hall with swimming pools. You may only swim in your own pool, the one
 * with the slide. In the other pools a swimming lesson is going on: get in, and the lifeguard comes after you,
 * running along the side and swimming through the water, until you are caught, you get away, or you reach your
 * own pool. The lifeguards are the teachers of interior.js, and each pool is a room there.
 *
 * Made up, not the real floor plan. Coordinates are metres from the top left corner.
 */

import { Interior, text, plate } from './interior.js';
import { drawWalker, YOU } from './figures.js';
import { roundRect } from './vehicle.js';

/** Where the front door is on the map: in the east wall, at the end of the footpath */
export const POOL = {
  id: 'pool', name: 'Groenhovenbad', emoji: '🏊', the: 'het zwembad',
  lat: 52.0238911, lon: 4.6894075,
  angle: 0 // the way you walk out of the door
};

const INK = '#2a2230';
const SWIM = 0.6; // how fast you swim, as a share of walking
const GUARD_RUN = 4.2; // a little slower than you run (5) and swim (3)
const GUARD_SWIM = 2.6;
const SLIDE_TIME = 2.2; // seconds
const CAPS = ['#e8443a', '#ffd23f', '#46b84f', '#ff6fae', '#b05ce8', '#ffffff'];
const SKIN = ['#f3c9a5', '#d9a071', '#8d5a3b', '#f7d7bd'];

const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

const POOL_PLAN = {
  width: 44,
  height: 32.5,
  hall: { x: 0.5, y: 0.5, w: 43, h: 25.5 },
  door: { x: 20.5, y: 26, w: 3, h: 1 }, // between the changing room and the hall
  changing: { x: 14, y: 27, w: 16, h: 5 },
  exit: { x: 21, y: 32, w: 2, h: 0.5 },
  // From the steps next to your own pool, over the side and into the water
  slide: [[42.3, 23.6], [42.5, 20], [42.2, 16.5], [40.2, 14.4], [37.4, 14.6], [36.2, 16.6], [36.6, 19]],
  floors: [{
    name: 'zwembad',
    // stand: where the lifeguard walks up and down; swimmers: rows of children, and how many in each
    rooms: [
      { kind: 'pool', name: 'Diploma C', x: 3, y: 3, w: 22, h: 8, stand: { x: 14, y: 12.3 }, swimmers: [4, 2], guard: 'badmeester', hair: '#3b2414' },
      { kind: 'pool', name: 'Diploma B', x: 29, y: 3, w: 12, h: 8, stand: { x: 35, y: 12.3 }, swimmers: [3, 2], guard: 'badjuf', hair: '#e8b04a' },
      { kind: 'pool', name: 'Diploma A', x: 3, y: 15.5, w: 14, h: 7.5, stand: { x: 10, y: 24.3 }, swimmers: [3, 2], floats: true, guard: 'badjuf', hair: '#a3522a' },
      { kind: 'pool', name: 'Jouw badje', x: 28, y: 15.5, w: 13, h: 7.5, stand: { x: 32, y: 24.3 }, swimmers: [0, 0], own: true, guard: 'badmeester', hair: '#1d1d1d' }
    ]
  }]
};

/** What happens in the pool, told with toasts and sounds. lose() takes dragons away and returns how many; tally counts it all */
export function poolEvents({ toast, sound, tally, lose, exit }) {
  return {
    chased: (room) => {
      sound.whistle();
      toast(`😡 Hier is zwemles: ${room.name}!<small>Snel eruit! De ${room.guard} komt achter je aan!</small>`, 2.5);
    },
    caught: (room) => {
      const lost = lose();
      sound.sad();
      toast(`😡 De ${room.guard} heeft je te pakken!${lost ? ` −${lost} ${lost === 1 ? 'draak' : 'draken'}` : ''}<small>Zwem maar in je eigen badje, met de glijbaan.</small>`, 4, 'police');
    },
    escaped: () => {
      tally.count('teacherescaped');
      toast('😅 Ontsnapt!', 2);
    },
    welcome: (room, first) => {
      if (!first) return;
      sound.chime();
      toast('😊 Jouw badje!<small>Hier mag je zwemmen. Probeer de glijbaan ook eens!</small>', 4);
    },
    splash: () => sound.splash(),
    slide: () => {
      tally.count('slides');
      sound.fall();
    },
    kick: () => sound.boing(),
    exit
  };
}

/** A smooth line through the points of the slide */
function slidePath(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const last = i === points.length - 2;
    const [nx, ny] = points[i + 1];
    ctx.quadraticCurveTo(x, y, last ? nx : (x + nx) / 2, last ? ny : (y + ny) / 2);
  }
}

/** The point at share t (0 to 1) of that same line */
function slideAt(points, t) {
  const n = points.length - 2; // number of curves
  const i = Math.min(n - 1, Math.floor(t * n));
  const k = t * n - i;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const a = i === 0 ? points[0] : mid(points[i], points[i + 1]);
  const b = points[i + 1];
  const c = i === n - 1 ? points[i + 2] : mid(points[i + 1], points[i + 2]);
  return [0, 1].map((j) => (1 - k) * (1 - k) * a[j] + 2 * k * (1 - k) * b[j] + k * k * c[j]);
}

export class SwimmingPool extends Interior {
  constructor(events) {
    super(POOL_PLAN, events);
    this.words = {
      shouts: ['HÉ! Hier is zwemles!', 'Uit het water, jij!', 'Dit is niet jouw badje!', 'Ho! Wij hebben les!'],
      welcome: 'Hoi! Zwem maar lekker!',
      safe: 'O, je gaat naar je eigen badje!',
      giveUp: 'Pff… niet meer doen, hè!'
    };
    this.rooms.forEach((room, i) => {
      const home = room.stand;
      room.teacher = { room, home, x: home.x, y: home.y, angle: 0, state: 'teach', time: 0, stride: 0, phase: i * 2, say: '', sayTime: 0 };
      room.children = [];
      const [rows, each] = room.swimmers;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < each; c++) {
          const n = i * 7 + r * 3 + c;
          room.children.push({
            y: room.y + ((r + 0.5) * room.h) / rows, lap: (c / each) * 2 + r * 0.23, speed: 0.9 + (n % 4) * 0.12,
            cap: CAPS[n % CAPS.length], skin: SKIN[n % SKIN.length], n
          });
        }
      }
    });
    this.own = this.rooms.find((r) => r.own);
    this.resetBall();
  }

  get label() {
    return `🏊 ${this.room ? this.room.name : POOL.name}`;
  }

  resetBall() {
    this.own.ball = { x: this.own.x + 4, y: this.own.y + 3.5, vx: 0, vy: 0, turn: 0 };
  }

  enter() {
    super.enter();
    this.room = null;
    this.sliding = null; // seconds on the slide
    this.wet = false;
    this.welcomed = false;
    this.resetBall();
  }

  solid(x, y) {
    const { hall, door, changing, exit } = this.plan;
    return ![hall, door, changing, { ...exit, h: 2 }].some((r) => inside(r, x, y));
  }

  // ---------- Every frame ----------

  update(dt, ctrl) {
    if (this.sliding !== null) {
      this.updateSlide(dt);
      ctrl = { throttle: 0 };
    }
    const swims = this.sliding === null && !!this.roomAt(this.me.x, this.me.y);
    super.update(dt, swims ? { ...ctrl, throttle: ctrl.throttle * SWIM } : ctrl);
    // The one you are in now: getting in, also from the slide, makes a splash
    const wet = this.sliding === null && !!this.roomAt(this.me.x, this.me.y);
    if (wet && !this.wet) this.events.splash();
    this.wet = wet;
    const [x, y] = this.plan.slide[0];
    const d = Math.hypot(this.me.x - x, this.me.y - y);
    if (this.sliding === null && !this.fade && d < 0.8) {
      this.sliding = 0;
      this.events.slide();
    }
  }

  updateSlide(dt) {
    const { me } = this;
    this.sliding += dt;
    const t = Math.min(1, this.sliding / SLIDE_TIME);
    const [x, y] = slideAt(this.plan.slide, t * t * (2 - t)); // faster and faster
    if (Math.hypot(x - me.x, y - me.y) > 0.001) me.angle = Math.atan2(y - me.y, x - me.x);
    me.x = x;
    me.y = y;
    me.speed = 0;
    if (t >= 1) this.sliding = null;
  }

  /** On the slide you are not in a pool yet, though it runs over one */
  roomAt(x, y) {
    return this.sliding !== null ? null : super.roomAt(x, y);
  }

  welcome(room) {
    super.welcome(room, !this.welcomed);
    this.welcomed = true;
  }

  chaseSpeed(t) {
    return this.inWater(t) ? GUARD_SWIM : GUARD_RUN;
  }

  inWater(who) {
    return this.rooms.some((r) => inside(r, who.x, who.y));
  }

  /** Caught: you are put down next to your own pool */
  putOut() {
    this.sliding = null;
    return { x: this.own.x - 1.6, y: this.own.y + this.own.h / 2 };
  }

  // ---------- Drawing ----------

  drawFloor(ctx) {
    const { hall, door, changing } = this.plan;
    for (const [pad, color] of [[0.75, INK], [0.55, '#3f8fb5']]) {
      ctx.fillStyle = color;
      for (const r of [hall, changing]) ctx.fillRect(r.x - pad, r.y - pad, r.w + pad * 2, r.h + pad * 2);
    }
    const tiles = (r, light, dark) => {
      ctx.fillStyle = light;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = dark;
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      for (let x = Math.ceil(r.x); x < r.x + r.w; x++) {
        ctx.moveTo(x, r.y);
        ctx.lineTo(x, r.y + r.h);
      }
      for (let y = Math.ceil(r.y); y < r.y + r.h; y++) {
        ctx.moveTo(r.x, y);
        ctx.lineTo(r.x + r.w, y);
      }
      ctx.stroke();
    };
    tiles(hall, '#f3ead6', '#dccfb4');
    tiles(changing, '#d8eef0', '#b9dadd');
    ctx.fillStyle = '#d8eef0';
    ctx.fillRect(door.x, door.y - 0.05, door.w, door.h + 0.1);
    // Lockers in the changing room
    for (let i = 0; i < 15; i++) {
      if (i > 5 && i < 9) continue; // the way in
      roundRect(ctx, changing.x + 0.1 + i * 1.05, changing.y + 0.1, 0.95, 0.8, 0.1);
      ctx.fillStyle = CAPS[i % 5];
      ctx.fill();
      ctx.lineWidth = 0.07;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    text(ctx, '👕 Kleedkamer 🩳', changing.x + 4, changing.y + 2.8, 0.75);
    // Plants
    for (const [x, y] of [[1.6, 1.6], [27, 1.6], [42.4, 1.6], [1.6, 25], [18.7, 25.1], [25.3, 25.1]]) text(ctx, '🪴', x, y, 1.5);
  }

  drawRoom(ctx, r) {
    // The edge, and the water with waves of light
    roundRect(ctx, r.x - 0.45, r.y - 0.45, r.w + 0.9, r.h + 0.9, 0.5);
    ctx.fillStyle = r.own ? '#ffd23f' : '#ffffff';
    ctx.fill();
    ctx.lineWidth = 0.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.save();
    roundRect(ctx, r.x, r.y, r.w, r.h, 0.3);
    ctx.fillStyle = r.own ? '#4fd0ee' : '#3fb2e6';
    ctx.fill();
    ctx.stroke();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 0.12;
    ctx.beginPath();
    for (let y = r.y + 0.8, i = 0; y < r.y + r.h; y += 1.5, i++) {
      for (let x = r.x + (i % 2) * 1.6 + Math.sin(this.time * 0.8 + i) * 0.5; x < r.x + r.w; x += 3.2) {
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 0.4, y - 0.35, x + 0.8, y);
        ctx.quadraticCurveTo(x + 1.2, y + 0.35, x + 1.6, y);
      }
    }
    ctx.stroke();
    // Lane lines with floats
    const [rows] = r.swimmers;
    for (let i = 1; i < rows; i++) {
      const y = r.y + (i * r.h) / rows;
      for (let x = r.x + 0.3, k = 0; x < r.x + r.w; x += 0.6, k++) {
        ctx.fillStyle = k % 2 ? '#ffffff' : '#e8443a';
        ctx.fillRect(x, y - 0.08, 0.45, 0.16);
      }
    }
    ctx.restore();
    const upset = r.teacher.state === 'startled' || r.teacher.state === 'chase';
    for (const c of r.children) this.drawChild(ctx, r, c, upset);
    if (r.own) {
      for (const [dx, dy, s] of [[9.8, 5.8, 1], [2, 6, 0.8], [11.4, 1.6, 0.8]]) {
        text(ctx, '🦆', r.x + dx + Math.sin(this.time * 0.6 + dx) * 0.5, r.y + dy + Math.cos(this.time * 0.8 + dy) * 0.25, s);
      }
      const b = r.ball;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.turn);
      text(ctx, '🏐', 0, 0.04, 1);
      ctx.restore();
    }
  }

  /** A child of the lesson, swimming up and down */
  drawChild(ctx, r, c, upset) {
    const margin = 1.2;
    const lap = (this.time * c.speed) / (r.w - margin * 2) + c.lap;
    const back = lap % 2 > 1;
    const x = r.x + margin + (back ? 2 - (lap % 2) : lap % 2) * (r.w - margin * 2);
    const y = c.y + (back ? 0.45 : -0.45);
    drawSwimmer(ctx, x, y, back ? Math.PI : 0, this.time * 4 + c.n, { cap: c.cap, skin: c.skin, float: r.floats && CAPS[(c.n + 2) % CAPS.length] });
    if (upset && c.n % 2 === 0) text(ctx, c.n % 4 ? '😂' : '😮', x, y - 0.95, 0.85);
  }

  drawSign(ctx, r) {
    plate(ctx, r.own ? '⭐ Jouw badje' : `🏅 ${r.name}: les`, r.x + (r.own ? 3.4 : r.w / 2), r.y - 0.95, r.own ? '#ffd23f' : '#ffffff', 0.72);
  }

  drawTeacher(ctx, t) {
    if (this.inWater(t)) {
      drawSwimmer(ctx, t.x, t.y, t.angle, t.stride * 1.6, { cap: t.room.hair, skin: '#e8443a', size: 1.25 });
      return;
    }
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle);
    ctx.scale(2.5, 2.5);
    drawWalker(ctx, { shirt: '#e8443a', hair: t.room.hair, longHair: t.room.guard === 'badjuf' }, t.walking > 0 ? t.stride : null);
    ctx.restore();
  }

  drawMe(ctx) {
    const { me } = this;
    if (this.sliding === null) {
      if (this.roomAt(me.x, me.y)) {
        drawSwimmer(ctx, me.x, me.y, me.angle, me.speed > 0.2 ? me.stride * 1.6 : this.time * 2, { cap: YOU.hair, skin: YOU.shirt, size: 1.15 });
      } else if (inside(this.plan.changing, me.x, me.y)) me.draw(ctx);
      else this.drawBather(ctx);
    }
    this.drawSlide(ctx);
    if (this.sliding !== null) this.drawBather(ctx);
  }

  /** You in the hall: your bag stays in the changing room */
  drawBather(ctx) {
    const { me } = this;
    ctx.save();
    ctx.translate(me.x, me.y);
    ctx.rotate(me.angle);
    ctx.scale(2.2, 2.2);
    drawWalker(ctx, { ...YOU, bag: null }, me.speed > 0.2 ? me.stride : null);
    ctx.restore();
  }

  drawSlide(ctx) {
    const { slide } = this.plan;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [w, color] of [[1.7, INK], [1.5, '#ff8a3d'], [0.95, '#ffc27a']]) {
      slidePath(ctx, slide);
      ctx.lineWidth = w;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    // Water running down
    slidePath(ctx, slide);
    ctx.setLineDash([0.5, 0.9]);
    ctx.lineDashOffset = -this.time * 4;
    ctx.lineWidth = 0.3;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.stroke();
    ctx.restore();
    // The steps up
    const [x, y] = slide[0];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#d5dde2' : '#ffffff';
      ctx.fillRect(x - 0.7, y - 0.2 + i * 0.3, 1.4, 0.3);
    }
    ctx.lineWidth = 0.1;
    ctx.strokeStyle = INK;
    ctx.strokeRect(x - 0.7, y - 0.2, 1.4, 1.2);
    if (this.sliding === null) text(ctx, '👇', x, y - 1.1 - Math.abs(Math.sin(this.time * 3)) * 0.4, 1.1);
  }
}

/** Someone in the water, facing angle: arms going round, a head, and the rest under water */
export function drawSwimmer(ctx, x, y, angle, stroke, { cap, skin, size = 1, float = null }) {
  const blob = (px, py, rx, ry) => {
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  // Rings in the water
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 0.08;
  ctx.beginPath();
  ctx.ellipse(-0.2, 0, 1.05 + Math.sin(stroke) * 0.1, 0.72, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Body and legs under water
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = skin;
  blob(-0.45, 0, 0.55, 0.28);
  blob(-1.05, -0.14 + Math.sin(stroke * 2) * 0.05, 0.32, 0.09);
  blob(-1.05, 0.14 - Math.sin(stroke * 2) * 0.05, 0.32, 0.09);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  blob(-1.35, Math.sin(stroke * 2) * 0.12, 0.16, 0.12);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.07;
  if (float) {
    // Holding a float with both hands
    roundRect(ctx, 0.35, -0.38, 0.5, 0.76, 0.15);
    ctx.fillStyle = float;
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = skin;
    for (const side of [-1, 1]) {
      const reach = Math.sin(stroke + (side > 0 ? Math.PI : 0));
      blob(0.1 + reach * 0.5, side * (0.42 - Math.abs(reach) * 0.1), 0.3, 0.11);
    }
  }
  ctx.fillStyle = cap;
  blob(0.12, 0, 0.32, 0.3);
  ctx.stroke();
  ctx.restore();
}
