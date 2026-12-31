/**
 * The Gamma on the Elburgplein, where you build a rocket: walk in, find what you need on the shelves
 * (gammaStore.js), put it together at the workbench (rocketBuild.js), and launch it from the street outside
 * (rocketLaunch.js). Every launch leaves a big scorch mark on the street. What you have collected, whether your
 * rocket is ready, and the scorch marks are kept on this device only.
 */

import { FrontDoor } from './frontDoor.js';
import { GammaStore } from './gammaStore.js';
import { RocketBuild } from './rocketBuild.js';
import { RocketLaunch, heightText } from './rocketLaunch.js';
import { MATERIALS, drawRocket } from './rocketParts.js';
import { Stage } from './stage.js';

export const ROCKET_KEY = 'goudaracer.rocket';

// In the middle of the long wall along the car park
const PLACE = { lat: 52.0249624, lon: 4.6758769, angle: -0.673 };
const TO_STREET = 9.2; // metres from the door
const SPOTS = [0, 10, -10]; // metres along the street: where rockets are launched, in turn
const REACH = 4.5; // metres from the rocket
const ROOM = 5; // metres between the rocket and a parked car
const MARK = 5.4; // radius of a scorch mark
const MAX_MARKS = 9;
const SMOKING = 25; // seconds

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(ROCKET_KEY));
    return {
      have: MATERIALS.map((m) => m.id).filter((id) => s.have.includes(id)),
      ready: !!s.ready,
      spot: SPOTS[s.spot] === undefined ? 0 : s.spot,
      marks: s.marks.filter((i) => SPOTS[i] !== undefined).slice(-MAX_MARKS)
    };
  } catch {
    return { have: [], ready: false, spot: 0, marks: [] }; // nothing kept yet
  }
}

/** The ragged edge of a scorch mark: the same every time for the same number */
function markPath(ctx, seed, radius) {
  const n = 26;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const noise = Math.abs(Math.sin(seed * 12.9 + i * 78.2) * 43758.5) % 1;
    const r = radius * (i % 2 ? 0.62 + noise * 0.2 : 0.78 + noise * 0.3);
    const a = (i / n) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

export class Gamma {
  /**
   * game: showDialog(html, handlers), toast(html, seconds), pause(), play(), exit() to go outside,
   * best() and reward(dragons, metres) for the record and what you earn, sound, inside: what a building needs (indoors/building.js)
   */
  constructor(map, el, game) {
    this.game = game;
    this.state = load();
    this.door = new FrontDoor(map, PLACE);
    this.stage = new Stage(el);
    this.store = new GammaStore(this.state.have, {
      ...game.inside,
      waiting: () => this.state.ready,
      found: (material, complete) => this.found(material, complete),
      build: () => this.build(),
      exit: () => game.exit()
    });
    const c = Math.cos(PLACE.angle);
    const s = Math.sin(PLACE.angle);
    this.spots = SPOTS.map((d) => ({ x: this.door.x + c * TO_STREET - s * d, y: this.door.y + s * TO_STREET + c * d }));
    this.launched = -Infinity; // when you came back from the last launch, for the smoke
    this.fresh = false; // you came back just now
    this.told = false;
  }

  keep() {
    try {
      localStorage.setItem(ROCKET_KEY, JSON.stringify(this.state));
    } catch {
      // storage full or disabled: it just isn't kept
    }
  }

  get rocket() {
    return this.state.ready ? this.spots[this.state.spot] : null;
  }

  // ---------- In town ----------

  /** What you can do here on foot, for the button to get in and out; enter() goes into the shop */
  action(player, enter) {
    const { rocket } = this;
    if (rocket && Math.hypot(rocket.x - player.x, rocket.y - player.y) < REACH) {
      return { icon: '🚀', label: 'LANCEREN', run: () => this.launch() };
    }
    if (!this.door.near(player)) return null;
    return { icon: '🔨', label: 'NAAR BINNEN', run: enter };
  }

  /** The first time you come past on a free ride; you can go in */
  tell(player) {
    if (this.told || !this.door.near(player, 28)) return;
    this.told = true;
    this.game.toast(this.rocket ? '🚀 Je raket staat nog klaar!<small>Loop erheen om hem te lanceren.</small>'
      : `🔨 Hier is de Gamma!<small>${player.onFoot ? 'Loop' : 'Stap uit en loop'} naar de deur, dan kun je binnen een raket bouwen.</small>`, 4);
  }

  /** On the road, under everything that moves */
  draw(ctx, view, time, viewAngle, player) {
    if (this.fresh) this.launched = time;
    this.fresh = false;
    const { x, y } = this.door;
    if (x < view.minX - 40 || x > view.maxX + 40 || y < view.minY - 40 || y > view.maxY + 40) return;
    this.state.marks.forEach((spot, i) => this.drawMark(ctx, this.spots[spot], i + spot * 7 + 1));
    this.drawSmoke(ctx, time, viewAngle);
    this.door.draw(ctx, view, time, viewAngle, player);
    const { rocket } = this;
    if (!rocket) return;
    ctx.save();
    ctx.translate(rocket.x, rocket.y);
    ctx.beginPath();
    ctx.arc(0, 0, 2.6 + Math.sin(time * 4) * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,214,0,0.35)';
    ctx.fill();
    ctx.lineWidth = 0.3;
    ctx.strokeStyle = '#ffd600';
    ctx.stroke();
    ctx.rotate(-viewAngle);
    drawRocket(ctx, 0, 1.2, 5);
    ctx.fillStyle = '#000';
    ctx.font = '2px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👇', 0, -5.2 - Math.abs(Math.sin(time * 3)) * 0.7);
    ctx.restore();
  }

  drawMark(ctx, { x, y }, seed) {
    ctx.save();
    ctx.translate(x, y);
    for (const [size, color] of [[1, 'rgba(40,26,20,0.4)'], [0.78, 'rgba(22,15,14,0.6)'], [0.48, 'rgba(8,6,8,0.8)']]) {
      markPath(ctx, seed + size, MARK * size);
      ctx.fillStyle = color;
      ctx.fill();
    }
    // Cracks, and bits that were blown away
    ctx.strokeStyle = 'rgba(8,6,8,0.55)';
    ctx.lineWidth = 0.16;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + seed;
      ctx.moveTo(Math.cos(a) * 2, Math.sin(a) * 2);
      ctx.lineTo(Math.cos(a + 0.12) * 4, Math.sin(a + 0.12) * 4);
      ctx.lineTo(Math.cos(a) * 6.3, Math.sin(a) * 6.3);
    }
    ctx.stroke();
    ctx.restore();
  }

  /** Just after a launch the street still smokes */
  drawSmoke(ctx, time, viewAngle) {
    const since = time - this.launched;
    if (since > SMOKING) return;
    const { x, y } = this.spots[this.state.marks[this.state.marks.length - 1]];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-viewAngle);
    for (let i = 0; i < 7; i++) {
      const t = (since * 0.4 + i / 7) % 1;
      ctx.beginPath();
      ctx.arc(Math.sin(i * 2.4) * 2.4 + t * 1.2, Math.cos(i * 1.7) * 1.8 - t * 5, 0.5 + t * 1.3, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(90,86,90,${0.4 * (1 - t) * (1 - since / SMOKING)})`;
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- In the shop ----------

  /** parked: your car or bike outside, or null */
  enter(parked) {
    this.parked = parked;
    this.told = true;
    this.store.enter();
    this.game.toast(this.rocket ? '🔨 De Gamma!<small>Je raket staat buiten klaar. Eerst nog even rondkijken?</small>' : this.store.complete ? '🔨 Je hebt alles!<small>Ga naar de werkbank om je raket te bouwen.</small>'
      : '🔨 Bouw een raket!<small>Zoek alles van je lijstje. Vraag het personeel waar het ligt.</small>', 4.5);
  }

  found(material, complete) {
    this.keep();
    this.game.sound.correct();
    if (complete) this.game.toast('🎉 Je hebt alles!<small>Ga naar de werkbank om je raket te bouwen.</small>', 4);
    else this.game.toast(`👍 Je hebt ${material.name}!`, 1.6);
  }

  build() {
    const { game, stage } = this;
    game.pause();
    stage.show(new RocketBuild({
      close: () => {
        stage.hide();
        game.play();
      },
      done: () => this.built()
    }, { snap: game.sound.snap, wrong: game.sound.bump, win: game.sound.fanfare }));
  }

  built() {
    const { state, game } = this;
    state.have.length = 0; // it is all in the rocket now
    state.ready = true;
    // The next place in the street, but not on top of your car
    const { parked } = this;
    const last = state.marks.length ? state.marks[state.marks.length - 1] : -1;
    const turns = SPOTS.map((_, i) => (last + 1 + i) % SPOTS.length);
    state.spot = turns.find((i) => !parked || Math.hypot(this.spots[i].x - parked.x, this.spots[i].y - parked.y) > ROOM) ?? turns[0];
    this.keep();
    game.showDialog(`
      <div class="big">🚀</div>
      <h2>Je raket is klaar!</h2>
      <p>Hij staat buiten op straat. Loop erheen en druk op LANCEREN. Tik dan zo snel als je kunt: hoe hoger je raket komt, hoe meer draken je krijgt!</p>
      <button class="btn primary" id="rocket-out">Naar buiten! 🚀</button>
    `, {
      'rocket-out': () => {
        this.stage.hide();
        game.play();
        game.exit();
      }
    });
  }

  // ---------- The launch ----------

  launch() {
    const { game, stage } = this;
    game.pause();
    stage.show(new RocketLaunch({ done: (result) => this.landed(result) }, {
      beep: game.sound.beep, ignite: game.sound.ignite, boost: game.sound.boost, mark: game.sound.correct, off: game.sound.sputter
    }));
    // From here on it is gone, also when the page is closed halfway
    this.state.ready = false;
    this.state.marks = [...this.state.marks, this.state.spot].slice(-MAX_MARKS);
    this.keep();
  }

  landed({ metres, dragons, message }) {
    const { game } = this;
    const best = game.best();
    game.reward(dragons, metres);
    game.sound.fanfare();
    game.showDialog(`
      <div class="big">🚀</div>
      <h2>${message}</h2>
      <p>Je raket kwam <b>${heightText(metres)}</b> hoog!<br>
      ${metres > best ? '🏆 Dat is een nieuw record!' : `Je record is ${heightText(best)}.`}</p>
      <p>🐉 Je verdient ${dragons} draken!</p>
      <button class="btn primary" id="rocket-back">Terug naar de straat 🔥</button>
    `, {
      'rocket-back': () => {
        this.stage.hide();
        this.fresh = true;
        game.play();
        game.toast('🔥 Oeps! Een brandplek!<small>Bouw een nieuwe raket. Kan die nog hoger?</small>', 3.5);
      }
    });
    // You may still be tapping: that must not press the button
    const panel = document.getElementById('dialog-panel');
    panel.style.pointerEvents = 'none';
    setTimeout(() => (panel.style.pointerEvents = ''), 1200);
  }
}
