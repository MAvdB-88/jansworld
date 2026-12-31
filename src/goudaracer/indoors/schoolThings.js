/**
 * What there is to do at school (schoolPlan.js) and nowhere else: throwing balls at tins in the attic, a volcano that erupts, a road
 * to learn the traffic rules, baking pancakes, a robot and a cat that come along with you, and the microphone for the whole school.
 */

import { text, plate } from '../interior.js';
import { FACE } from './floor.js';
import { block } from './walls.js';
import { disc, slab, shade, INK } from './furniture.js';
import { Pal, CHILD } from './folk.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// ---------- For the whole school ----------

const NEWS = [
  ['🍦', 'Vandaag krijgt iedereen een ijsje!'], ['🏊', 'Morgen gaan we met z\'n allen zwemmen!'], ['🎉', 'De meester is jarig. Hoera!'],
  ['⛸️', 'Het heeft gevroren: we hebben ijsvrij!'], ['🍕', 'Tussen de middag is er pizza!'], ['🐘', 'Er staat een olifant op het plein!'],
  ['🦄', 'Wie heeft zijn eenhoorn in de fietsenstalling gezet?'], ['📚', 'Vandaag geen huiswerk!']
];

export const microphone = (x, y) => ({
  x, y, box: [1.1, 0.8], reach: 1.3, on: 0,
  paint(ctx) {
    shade(ctx, 1.1, 0.8);
    block(ctx, -0.55, -0.4, 1.1, 0.8, '#5b6470', 0.2);
    for (let i = 0; i < 4; i++) disc(ctx, -0.36 + i * 0.24, 0.02, 0.07, ['#e8443a', '#ffd23f', '#46b84f', '#3586e8'][i], 0.02);
  },
  update(dt) {
    this.on = Math.max(0, this.on - dt);
  },
  draw(ctx, b) {
    text(ctx, '🎙️', 0, -0.5, 0.75);
    if (this.on > 0) for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, -0.6, 0.6 + ((b.time * 1.6 + i / 3) % 1) * 1.6, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,120,40,${1 - ((b.time * 1.6 + i / 3) % 1)})`;
      ctx.lineWidth = 0.09;
      ctx.stroke();
    }
  },
  spot: {
    r: 1.9, icon: '📢', label: 'OMROEPEN', when: (b, t) => t.on <= 0,
    run(b, t) {
      const [icon, words] = pick(NEWS.filter((n) => n !== t.last));
      t.last = NEWS.find((n) => n[1] === words);
      t.on = 5;
      b.events.sound.ding();
      b.events.toast(`📢 “Attentie, attentie! ${words}”`, 4.5);
      b.cheer(icon, 5);
      b.events.tally?.count('announced');
      setTimeout(() => b.events.sound.cheer(), 700);
    }
  }
});

/** The school bell on the wall */
export const bellButton = (x, y) => ({
  x, y, reach: 1.2, ring: 0,
  update(dt) {
    this.ring = Math.max(0, this.ring - dt);
  },
  draw(ctx, b) {
    slab(ctx, -0.42, -0.5, 0.84, 0.84, 0.1, '#7a4a2a', 0.06);
    ctx.rotate(this.ring > 0 ? Math.sin(b.time * 60) * 0.25 : 0);
    text(ctx, '🔔', 0, -0.06, 0.66);
  },
  spot: {
    r: 1.6, dx: 0.5, icon: '🔔', label: 'BEL', when: (b, t) => t.ring <= 0,
    run(b, t) {
      t.ring = 1.6;
      b.events.sound.schoolBell();
      b.cheer('🥳', 4);
      b.events.toast('🔔 TRRRING! Iedereen denkt dat het pauze is!', 2.5);
    }
  }
});

// ---------- In the classrooms ----------

/** A volcano of papier-mâché on a table */
export const volcano = (x, y) => ({
  x, y, r: 1.15, reach: 2.4, boom: 0,
  paint(ctx) {
    ctx.fillStyle = 'rgba(30,15,30,0.22)';
    ctx.beginPath();
    ctx.arc(0.12, 0.2, 1.55, 0, Math.PI * 2);
    ctx.fill();
    disc(ctx, 0, 0, 1.5, '#d99a5b', 0.07);
    disc(ctx, 0, -0.02, 1.32, '#7fbf5f', 0.04);
    ctx.beginPath();
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const r = i % 2 ? 1 : 0.86;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r - 0.05);
    }
    ctx.closePath();
    ctx.fillStyle = '#7a5138';
    ctx.fill();
    ctx.lineWidth = 0.06;
    ctx.strokeStyle = INK;
    ctx.stroke();
    disc(ctx, 0, -0.18, 0.62, '#94664a', 0);
    text(ctx, '🌴', -1.02, 0.42, 0.42);
    text(ctx, '🦕', 0.98, 0.5, 0.42);
    text(ctx, '🌴', 0.86, -0.66, 0.34);
  },
  update(dt, b) {
    if (this.boom <= 0) return;
    this.boom -= dt;
    b.shake = this.boom > 0 ? 0.05 * this.boom : 0;
    if (Math.random() < dt * 40) {
      b.puffs.push({ x, y: y - 0.4, vx: (Math.random() - 0.5) * 7, vy: -3 - Math.random() * 5, t: 0, life: 1.1, color: pick(['#ff5a1f', '#ffb52e', '#e8252a', '#ffd23f']), size: 0.4 + Math.random() * 0.5, fall: 10 });
    }
  },
  draw(ctx, b) {
    const hot = this.boom > 0;
    disc(ctx, 0, -0.24, 0.32, hot ? '#ffb52e' : '#c9401c', 0.05);
    disc(ctx, 0, -0.24, 0.18 + Math.sin(b.time * 6) * 0.03, hot ? '#fff3b0' : '#ff8a3d', 0);
    if (hot) for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = '#ff5a1f';
      ctx.lineWidth = 0.2;
      ctx.beginPath();
      ctx.moveTo(0, -0.1);
      ctx.quadraticCurveTo((i - 1) * 0.5, 0.3, (i - 1) * 0.75, 0.95 - Math.min(0.7, this.boom * 0.2));
      ctx.stroke();
    } else text(ctx, '💨', 0.16, -0.75 - ((b.time * 0.4) % 1) * 0.5, 0.4);
  },
  spot: {
    r: 2.5, iy: -0.6, icon: '🌋', label: 'BOEM!', when: (b, t) => t.boom <= 0,
    run(b, t) {
      t.boom = 3;
      b.events.sound.rumble();
      b.events.tally?.count('volcano');
    }
  }
});

/** A road on the floor with a crossing, small cars and traffic lights that you work yourself */
export const trafficRoad = (x, y, w, h) => ({
  x, y, reach: Math.hypot(w, h) / 2 + 0.3, layer: 'floor', red: false, wait: 4,
  cars: [0, 1, 2, 3].map((i) => ({ along: i % 2 === 0, way: i < 2 ? 1 : -1, d: i * 1.4, icon: ['🚗', '🚓', '🚌', '🚲'][i] })),
  paint(ctx) {
    slab(ctx, -w / 2, -h / 2, w, h, 0.2, '#8cc56a', 0.06);
    ctx.fillStyle = '#6d6a70';
    ctx.fillRect(-w / 2 + 0.03, -0.62, w - 0.06, 1.24);
    ctx.fillRect(-0.62, -h / 2 + 0.03, 1.24, h - 0.06);
    ctx.fillStyle = '#ffffff';
    for (let u = -w / 2 + 0.2; u < w / 2 - 0.1; u += 0.5) if (Math.abs(u + 0.12) > 0.95) ctx.fillRect(u, -0.03, 0.26, 0.06);
    for (let v = -h / 2 + 0.2; v < h / 2 - 0.1; v += 0.5) if (Math.abs(v + 0.12) > 0.95) ctx.fillRect(-0.03, v, 0.06, 0.26);
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(-1.05, -0.55 + i * 0.24, 0.3, 0.13);
      ctx.fillRect(0.75, -0.55 + i * 0.24, 0.3, 0.13);
      ctx.fillRect(-0.55 + i * 0.24, -1.05, 0.13, 0.3);
      ctx.fillRect(-0.55 + i * 0.24, 0.75, 0.13, 0.3);
    }
    for (const [icon, u, v, s] of [['🏠', -w * 0.33, -h * 0.33, 0.7], ['🌳', w * 0.33, -h * 0.34, 0.8], ['🏫', w * 0.32, h * 0.33, 0.8], ['🌳', -w * 0.35, h * 0.33, 0.7]]) text(ctx, icon, u, v, s);
  },
  update(dt) {
    this.wait -= dt;
    if (this.wait <= 0) {
      this.red = !this.red;
      this.wait = 4;
    }
    for (const c of this.cars) {
      const end = (c.along ? w : h) / 2;
      // Red for the cars from left to right is green for the others
      const stop = c.along ? this.red : !this.red;
      const before = -1.35;
      const next = c.d + dt * 1.3;
      if (stop && c.d <= before && next > before) continue;
      c.d = next > end + 0.4 ? -end - 0.4 - Math.random() * 2 : next;
    }
  },
  draw(ctx) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-w / 2, -h / 2, w, h);
    ctx.clip();
    for (const c of this.cars) {
      const d = c.d * c.way;
      ctx.save();
      ctx.translate(c.along ? d : -c.way * 0.3, c.along ? c.way * 0.3 : d);
      if (!c.along) ctx.rotate((c.way * -Math.PI) / 2);
      if (c.along ? c.way > 0 : false) ctx.scale(-1, 1);
      text(ctx, c.icon, 0, 0, 0.56);
      ctx.restore();
    }
    ctx.restore();
    for (const [u, v, red] of [[-0.95, -0.95, this.red], [0.95, 0.95, this.red], [0.95, -0.95, !this.red], [-0.95, 0.95, !this.red]]) {
      slab(ctx, u - 0.13, v - 0.26, 0.26, 0.52, 0.06, '#22202c', 0.03);
      disc(ctx, u, v - 0.12, 0.09, red ? '#ff3a30' : '#5a2320', 0);
      disc(ctx, u, v + 0.12, 0.09, red ? '#1d4a26' : '#4dff6a', 0);
    }
  },
  spot: {
    r: 2.6, iy: 0.4, icon: '🚦', label: 'LICHT',
    run(b, t) {
      t.red = !t.red;
      t.wait = 6;
      b.events.sound.beep(!t.red);
    }
  }
});

/** Baking pancakes: turn it when it is golden brown */
export const pancakes = (x, y) => ({
  x, y, box: [3.2, 1.3], reach: 2.6, t: 0, side: 0, fly: 0, good: 0,
  paint(ctx) {
    shade(ctx, 3.2, 1.3);
    block(ctx, -1.6, -0.65, 3.2, 1.3, '#eef0f2', 0.5, '#8d97a6');
    for (const u of [-0.95, 0.75]) disc(ctx, u, -0.24, 0.42, '#3a3542', 0.05);
    slab(ctx, -0.35, 0.22, 0.9, 0.34, 0.05, '#22202c', 0.03);
    text(ctx, '🍳', 0.75, -0.24, 0.7);
  },
  colour() {
    const p = Math.min(1, this.t / 3);
    return `rgb(${Math.round(255 - p * 55)},${Math.round(236 - p * 116)},${Math.round(180 - p * 130)})`;
  },
  update(dt, b) {
    if (this.fly > 0) {
      this.fly = Math.max(0, this.fly - dt);
      return;
    }
    this.t = Math.min(6, this.t + dt * (b.room === this.room ? 1 : 0));
  },
  draw(ctx, b) {
    const up = this.fly > 0 ? Math.sin((this.fly / 0.8) * Math.PI) : 0;
    ctx.fillStyle = '#3a3542';
    ctx.fillRect(-0.98, 0, 0.12, 0.7);
    const burnt = this.t > 4.6;
    ctx.save();
    ctx.translate(-0.95, -0.24 - up * 1.5);
    ctx.scale(1 + up * 0.3, (1 + up * 0.3) * (up ? Math.abs(Math.cos(this.fly * 12)) * 0.9 + 0.1 : 1));
    disc(ctx, 0, 0, 0.33, burnt ? '#3a2418' : this.colour(), 0.04);
    ctx.restore();
    if (burnt) text(ctx, '💨', -0.95, -0.8 - ((b.time * 0.7) % 1) * 0.5, 0.5);
    else if (this.t > 2.4 && !this.fly) {
      ctx.beginPath();
      ctx.arc(-0.95, -0.24, 0.5 + Math.sin(b.time * 8) * 0.04, 0, Math.PI * 2);
      ctx.strokeStyle = '#5dff6a';
      ctx.lineWidth = 0.08;
      ctx.stroke();
    }
  },
  spot: {
    r: 2.3, dy: 0.6, iy: 0.2, icon: '🥞', label: 'OMDRAAIEN', when: (b, t) => !t.fly,
    run(b, t) {
      t.room = b.room;
      const { t: time } = t;
      if (time < 0.4) return;
      if (time > 4.6) {
        Object.assign(t, { t: 0, side: 0 });
        b.events.sound.bump();
        b.events.toast('⬛ Oei, aangebrand! Begin maar opnieuw.', 2);
      } else if (time < 2.4) b.events.toast('🥞 Nog even wachten… hij is nog wit.', 1.4);
      else {
        t.fly = 0.8;
        t.t = 0;
        t.side++;
        b.events.sound.swish();
        if (t.side < 2) return;
        t.side = 0;
        t.good++;
        b.eat('🥞', 'een pannenkoek! Zelf gebakken');
        b.events.tally?.count('pancakes');
        if (t.good === 3) {
          b.events.earn(2);
          b.cheer('😋', 4);
          b.events.toast('🥞 Drie pannenkoeken! Jij bent de chef-kok.<small>+2 draken 🐉</small>', 3);
        }
      }
    }
  }
});

// ---------- Who comes along ----------

/** Robot Rob */
export function robotPal(x, y) {
  const rob = new Pal({
    x, y, size: CHILD, dance: 0,
    idle(dt) {
      this.a += dt * 0.6;
    },
    draw(ctx) {
      const dancing = this.dance > this.time;
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.a + (dancing ? this.time * 9 : 0));
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(-0.42, -0.4, 1, 1);
      ctx.fillStyle = INK;
      ctx.fillRect(-0.5, -0.56, 1, 0.2);
      ctx.fillRect(-0.5, 0.36, 1, 0.2);
      slab(ctx, -0.44, -0.4, 0.88, 0.8, 0.14, '#cfd8e2', 0.07);
      slab(ctx, -0.1, -0.3, 0.5, 0.6, 0.12, '#7fd0ee', 0.05);
      disc(ctx, 0.2, -0.13, 0.08, INK, 0);
      disc(ctx, 0.2, 0.13, 0.08, INK, 0);
      disc(ctx, -0.28, 0, 0.1, Math.floor(this.time * 3) % 2 ? '#ff3a30' : '#ffd23f', 0.03);
      ctx.restore();
    },
    spot: {
      r: 1.9, icon: '🤖', label: 'GA MEE!',
      run(b, t) {
        b.events.sound.robot();
        if (t.state !== 'along') {
          t.join(b);
          t.spot.label = 'DANS!';
          t.spot.quiet = true;
          t.spot.last = true;
          b.events.toast('🤖 “Piep! Ik ga met je mee, baas!”<small>Robot Rob loopt achter je aan.</small>', 3);
          return;
        }
        t.dance = t.time + 2.5;
        b.burst(t.x, t.y, { n: 8, icon: '🎵', speed: 3 });
      }
    }
  });
  const live = rob.live.bind(rob);
  rob.live = (dt, b) => {
    rob.time = b.time;
    live(dt, b);
  };
  const part = rob.part.bind(rob);
  rob.part = (b) => {
    part(b);
    Object.assign(rob.spot, { label: 'GA MEE!', quiet: false, last: false });
  };
  rob.time = 0;
  return rob;
}

/** The cat that lives in the attic; the caretaker is looking for her */
export function cat(x, y) {
  return new Pal({
    x, y, size: 1,
    idle(dt, b) {
      b.cat = this;
    },
    draw(ctx) {
      const run = this.walking > 0;
      ctx.save();
      ctx.translate(this.x, this.y);
      if (Math.cos(this.a) > 0) ctx.scale(-1, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 0.35, 0.45, 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, run ? '🐈‍⬛' : '🐈‍⬛', 0, run ? -Math.abs(Math.sin(this.stride * 2)) * 0.14 : 0, 1.05);
      ctx.restore();
    },
    spot: {
      r: 1.8, icon: '🐈', label: 'AAIEN',
      run(b, t) {
        b.events.sound.meow();
        b.burst(t.x, t.y - 0.4, { n: 5, icon: '❤️', speed: 1.5, size: 0.45 });
        if (t.state === 'along') return;
        t.join(b);
        t.spot.quiet = true;
        t.spot.last = true;
        b.events.toast('🐈 Miauw! De zwarte kat loopt met je mee.<small>Wie is haar kwijt?</small>', 3.5);
      }
    }
  });
}

/** For the caretaker: what he says, and what you get when you bring him his cat */
export const catOwner = {
  says: (b) => (b.pals.includes(b.cat) ? ['Poekie! Je hebt haar gevonden!'] : [
    'Ik ben de conciërge. Ik maak alles!', 'Heb jij mijn kat gezien? Ze zit vast weer op zolder.', 'Al deze ballen lagen op het dak…', 'Mis je een muts? Kijk in de kist!'
  ]),
  onMeet(b, who) {
    if (!b.pals.includes(b.cat)) return;
    b.cat.part(b);
    Object.assign(b.cat, { x: who.x + 1.4, y: who.y + 0.6 });
    b.cat.floor.people = b.cat.floor.people.filter((p) => p !== b.cat);
    b.floor.people.push(b.cat);
    b.cat.idle = () => {};
    b.cat.spot.quiet = true;
    b.events.earn(3);
    b.events.sound.fanfare();
    b.events.tally?.count('catfound');
    b.burst(who.x, who.y, { n: 14, icon: '❤️', speed: 3 });
    b.events.toast('🐈 De conciërge is dolblij met zijn kat!<small>+3 draken 🐉</small>', 4);
  }
};

// ---------- Throwing at tins ----------

const BALLS = 4;

/** A glass marble with a twist of colour in it; every one is another colour */
export function marble(ctx, t, time) {
  const hue = (t.x * 47 + t.y * 31) % 360;
  ctx.fillStyle = 'rgba(30,15,30,0.3)';
  ctx.beginPath();
  ctx.ellipse(0.08, 0.36, 0.34, 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  disc(ctx, 0, 0, 0.38, `hsl(${hue} 85% 82%)`, 0.05);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 0.35, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(time * 0.8);
  ctx.lineWidth = 0.13;
  for (const [d, turn] of [[-0.12, 0], [0.12, 60]]) {
    ctx.strokeStyle = `hsl(${hue + turn} 90% 48%)`;
    ctx.beginPath();
    ctx.moveTo(d, -0.4);
    ctx.bezierCurveTo(d + 0.36, -0.12, d - 0.36, 0.12, d, 0.4);
    ctx.stroke();
  }
  ctx.restore();
  disc(ctx, -0.13, -0.15, 0.08, 'rgba(255,255,255,0.95)', 0);
}

/** The game in the attic: three pyramids of tins and a golden one. room: where it is; the tins stand on the right */
export function canThrow(floor, room) {
  const x = room.right - 2.1; // the tins
  const top = room.y + 3.2;
  const low = room.bottom - 2.2;
  const from = { x: room.x + 7.2, y: (top + low) / 2 };
  const stacks = [0, 1, 2, 3].map((i) => ({ y: top + ((low - top) * (i + 0.5)) / 4 }));
  const fresh = () => stacks.flatMap((s, i) => (i === 2 ? [{ s, v: 0, up: 0, gold: true }] : [{ s, v: -0.32, up: 0 }, { s, v: 0.32, up: 0 }, { s, v: 0, up: 1 }]));
  const game = {
    x: from.x, y: from.y, reach: 16, cans: fresh(), balls: BALLS, ball: null, on: false,
    paint(ctx) {
      // The counter you throw from, and the shelf with the tins
      const h = low - top + 1.4;
      block(ctx, 0.9, -h / 2, 0.8, h, '#c92c46', 0.1);
      ctx.fillStyle = '#ffffff';
      for (let v = -h / 2 + 0.3; v < h / 2 - 0.4; v += 0.9) ctx.fillRect(0.95, v, 0.7, 0.42);
      ctx.translate(x - from.x, 0);
      ctx.fillStyle = 'rgba(30,15,30,0.25)';
      ctx.fillRect(-0.5, -h / 2 + 0.15, 1.3, h);
      block(ctx, -0.6, -h / 2, 1.2, h, '#8a5a34', 0.12);
      for (let v = -h / 2 + 0.7; v < h / 2; v += 1.6) disc(ctx, 1.3, v, 0.16, '#ffd23f', 0.04);
    },
    update(dt, b) {
      const k = this.ball;
      for (const c of this.cans) if (c.fall) c.fall += dt * 2.4;
      if (!k) return;
      k.t += dt / 0.42;
      if (k.t < 1) return;
      this.ball = null;
      const hit = this.cans.filter((c) => !c.fall && Math.abs(c.s.y + c.v - k.y) < (c.up ? 0.62 : 0.5));
      // Without the ones below it, the top one falls as well
      for (const c of hit) if (!c.up) for (const o of this.cans) if (o.up && o.s === c.s && !o.fall && !hit.includes(o)) hit.push(o);
      for (const c of hit) c.fall = 0.01;
      if (hit.length) {
        b.events.sound.stick(0);
        b.events.sound.snap();
        b.burst(x, k.y, { n: 5 + hit.length * 3, icon: hit.some((c) => c.gold) ? '⭐' : '💥', speed: 3 });
      } else b.events.sound.bump();
      if (this.balls === 0 || this.cans.every((c) => c.fall)) this.endsAt = b.time + 0.8; // not "over": that is something to draw
    },
    aim(b) {
      const p = (Math.sin(b.time * 1.7) + Math.sin(b.time * 1.7 * 0.61 + 1) * 0.35) / 1.35;
      return (top + low) / 2 + p * ((low - top) / 2);
    },
    draw(ctx, b) {
      ctx.translate(-from.x, -from.y);
      for (const c of [...this.cans].sort((p, q) => p.s.y + p.v - q.s.y - q.v || p.up - q.up)) {
        const f = c.fall || 0;
        if (f > 1.6) continue;
        ctx.save();
        ctx.translate(x + f * 1.4, c.s.y + c.v - 0.2 - c.up * 0.62 - Math.sin(Math.min(1, f) * Math.PI) * 0.8 + f * 0.6);
        ctx.rotate(f * 6);
        ctx.globalAlpha = Math.max(0, 1 - f * 0.6);
        slab(ctx, -0.27, -0.34, 0.54, 0.68, 0.1, c.gold ? '#ffd23f' : '#d9dee4', 0.05);
        ctx.fillStyle = c.gold ? '#ff8a3d' : ['#e8443a', '#3586e8', '#46b84f'][Math.abs(Math.round(c.v * 3)) % 3];
        ctx.fillRect(-0.25, -0.16, 0.5, 0.32);
        ctx.restore();
      }
      if (this.on && !this.ball && this.balls > 0) {
        const y = this.aim(b);
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 0.1;
        ctx.setLineDash([0.35, 0.3]);
        ctx.beginPath();
        ctx.moveTo(from.x + 0.8, from.y);
        ctx.lineTo(x - 0.9, y);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, '🎯', x - 0.8, y, 0.8);
      }
      const k = this.ball;
      if (k) {
        const t = Math.min(1, k.t);
        text(ctx, '🥎', from.x + (x - from.x) * t, from.y + (k.y - from.y) * t - Math.sin(t * Math.PI) * 1.1, 0.75);
      }
    },
    /** How many tins are down, and the balls you have left */
    tell(ctx) {
      plate(ctx, `🥫 ${this.cans.filter((c) => c.fall).length} / ${this.cans.length}   ${'🥎'.repeat(this.balls)}`, 4, -from.y + room.y + FACE + 0.6, '#ffd23f', 0.62);
    },
    spot: {
      r: 2.2, icon: '🥎', label: 'GOOI!', when: (b, t) => !t.on,
      run(b, t) {
        Object.assign(t, { cans: fresh(), balls: BALLS, ball: null, on: true, endsAt: 0 });
        Object.assign(b.me, { x: from.x, y: from.y, angle: 0, speed: 0 });
        let time = 0;
        b.act = {
          look: [(from.x + x) / 2, from.y],
          action: { icon: '🥎', label: 'GOOI!', run: () => {
            if (t.ball || t.balls <= 0 || time < 0.3) return;
            t.ball = { t: 0, y: t.aim(b) };
            t.balls--;
            b.events.sound.swish();
          } },
          update(dt, _, ctrl) {
            time += dt;
            b.me.angle = Math.atan2(t.aim(b) - from.y, x - from.x);
            const away = time > 1 && ctrl.throttle > 0.4 && !t.ball;
            if (!away && !(t.endsAt && b.time > t.endsAt)) return false;
            t.on = false;
            const n = t.cans.filter((c) => c.fall).length;
            if (t.endsAt) {
              const won = n === t.cans.length ? 5 : n >= 7 ? 2 : n >= 4 ? 1 : 0;
              if (won) b.events.earn(won);
              b.events.tally?.best('cans', n);
              b.events.sound[won > 1 ? 'fanfare' : won ? 'correct' : 'sad']();
              b.events.toast(`🥫 Je gooide ${n} van de ${t.cans.length} blikken om!${won ? `<small>+${won} ${won === 1 ? 'draak' : 'draken'} 🐉</small>` : '<small>Probeer het nog eens!</small>'}`, 3);
            }
            b.me.x = from.x - 0.6;
            return true;
          },
          draw: (ctx) => {
            b.drawYou(ctx, from.x, from.y, b.me.angle);
            ctx.save();
            ctx.translate(from.x, from.y);
            t.tell(ctx);
            ctx.restore();
          }
        };
      }
    }
  };
  floor.add(game, {
    // The counter is in the way
    x: from.x + 1.3, y: from.y, box: [0.8, low - top + 1.4]
  }, { x, y: from.y, box: [1.2, low - top + 1.4] });
  return game;
}
