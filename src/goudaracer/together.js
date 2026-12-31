/**
 * Riding together: one player makes a race room and gets a 4-digit code, the other types it in (or opens
 * the shared link) and both ride in the same Gouda, seeing each other's bike or car and a dot on the
 * minimap. The host can start a race from one landmark to another (the sprints): both get the same
 * countdown, each device times its own race from its own GO, and the room compares the finish times.
 * Traffic, police and pedestrians stay on each device. The players can bump into each other: the device that
 * sees it first works out the crash for both and tells the other one (each sees the other a moment late).
 */

import { RaceClient, createRoom } from './raceClient.js';
import { Vehicle, drawVehicle, wrapAngle } from './vehicle.js';
import { collide } from './crash.js';
import { SPRINTS, LANDMARKS } from './sprints.js';
import { ROOF } from './flight.js';
import { FriendYachts } from './yacht.js';
import { TERRAIN } from './render.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const OTHER = { shirt: '#2f7bff', helmet: '#ffffff', frame: '#1f4fbf', color: '#2f7bff' };
const OTHER_DOT = '#2f7bff';
/** Closer than NEAR (m) the other player is shown where they are now, for bumping; beyond FAR a moment ago, which is smoother */
const NEAR = 15;
const FAR = 40;
const PAST = 120; // ms
/** After a bump no new knock for this long (s): it takes a moment before the other player's reaction is seen */
const HIT_PAUSE = 0.35;
const MAX_KNOCK = 12; // m/s, so a bike is not launched by a monster truck

function formatTime(t) {
  const s = Math.max(0, t);
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
}

export class Together {
  /**
   * deps: showDialog(html, handlers), back() to the menu, ride() starts riding freely, toast(html, seconds), name() your
   * name, car() the car you drive in races ({ emoji, name }), vehicle() what you ride freely on, race(sprint) starts a race (countdown included),
   * hit(dvx, dvy, spin) the other player ran into you
   */
  constructor(deps) {
    this.deps = deps;
    this.client = null;
    this.inLobby = false;
    this.inResult = false;
    this.raceN = null; // number of the latest race this device knows of; null before the first room update
    this.racing = false; // in a race (from the countdown until you finish)
    this.myTime = null;
    this.seen = new Map(); // player id -> online, to tell when someone comes or goes
    this.yachts = new FriendYachts();
    this.finished = new Set(); // players already at the finish of the current race
    this.shown = new Map(); // player id -> { pose, v: a Vehicle where they are shown }
    this.hitPause = 0;
  }

  get active() {
    return !!this.client;
  }

  /** The code of the room you are in, or null */
  get code() {
    return this.client?.code ?? null;
  }

  get isHost() {
    return !!this.client?.isHost;
  }

  /** "Samen racen" from the menu */
  open() {
    this.leave();
    this.deps.showDialog(`
      <div class="big">👫</div>
      <h2>Samen racen</h2>
      <p>Rijd samen met een vriend of vriendin door Gouda, ieder op een eigen iPad, telefoon of computer.</p>
      <button class="btn primary" id="tg-new"><span class="emoji">✨</span><span class="label">Nieuwe race maken</span></button>
      <button class="btn" id="tg-join"><span class="emoji">🔢</span><span class="label">Meedoen met een code</span></button>
      <div class="form-error" id="tg-error"></div>
      <button class="btn small" id="tg-back">Terug</button>
    `, {
      'tg-new': () => this.create(),
      'tg-join': () => this.askCode(),
      'tg-back': () => this.deps.back()
    });
  }

  async create() {
    const button = document.getElementById('tg-new');
    if (button) button.disabled = true;
    try {
      const code = await createRoom();
      this.connect(code);
    } catch (err) {
      if (button) button.disabled = false;
      const el = document.getElementById('tg-error');
      if (el) el.textContent = err.message;
    }
  }

  askCode(error = '', code = '') {
    this.leave();
    const submit = () => {
      const value = (document.getElementById('tg-code')?.value || '').replace(/\D/g, '');
      if (value.length !== 4) {
        this.askCode('Een code heeft 4 cijfers.', value);
        return;
      }
      this.connect(value);
    };
    this.deps.showDialog(`
      <div class="big">🔢</div>
      <h2>Meedoen</h2>
      <p>Typ de code die je vriend of vriendin op het scherm ziet.</p>
      <label class="field">Code
        <input id="tg-code" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off"
          value="${esc(code)}" style="text-align:center;letter-spacing:0.4em;font-size:max(16px, calc(32px * var(--m)))">
      </label>
      <div class="form-error">${esc(error)}</div>
      <button class="btn primary" id="tg-go">Meedoen! 👫</button>
      <button class="btn small" id="tg-back">Terug</button>
    `, { 'tg-go': submit, 'tg-back': () => this.open() });
    const input = document.getElementById('tg-code');
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
    });
    input.focus();
  }

  /** Opened from a shared link (?race=1234) */
  joinFromLink(code) {
    if (/^\d{4}$/.test(code)) this.connect(code);
  }

  connect(code) {
    this.leave();
    this.seen.clear();
    this.raceN = null;
    this.inLobby = true;
    this.client = new RaceClient(code, this.deps.name() || 'Speler', 'bike', {
      room: () => this.roomChanged(),
      status: () => this.inLobby && this.lobby(),
      hit: ({ x, y, r }) => {
        if (this.hitPause > 0) return; // the same bump, already felt here
        this.hitPause = HIT_PAUSE;
        this.deps.hit(x, y, r);
      },
      error: (reason) => {
        this.client = null;
        this.inLobby = false;
        this.askCode(reason === 'full'
          ? 'Er rijden al twee spelers in die race.'
          : 'Die code bestaat niet (meer). Kijk nog eens goed?', code);
      }
    });
    this.lobby();
  }

  roomChanged() {
    const client = this.client;
    if (!client) return;
    const race = client.room.race;
    if (this.raceN === null) {
      // Just joined: a race already under way is not yours
      this.raceN = race?.n || 0;
    } else if (race && race.n > this.raceN) {
      this.startRace(race);
      return;
    }
    if (this.racing && race?.n === this.raceN) {
      for (const p of client.others) {
        if (race.finish[p.id] !== undefined && !this.finished.has(p.id)) {
          this.finished.add(p.id);
          this.deps.toast(`🏁 ${esc(p.name)} is al bij de finish!<small>Rij door, wie weet wie de snelste tijd heeft!</small>`, 3);
        }
      }
    }
    if (this.inResult) {
      this.result();
    } else if (this.inLobby) {
      this.lobby();
    } else {
      // While riding: tell when the other player comes, drops out or leaves
      for (const p of client.others) {
        const was = this.seen.get(p.id);
        if (was === undefined) this.deps.toast(`👫 ${esc(p.name)} doet mee!`, 3);
        else if (was && !p.online) this.deps.toast(`📵 ${esc(p.name)} is even weg…`, 3);
        else if (!was && p.online) this.deps.toast(`👋 ${esc(p.name)} is er weer!`, 3);
      }
      for (const id of this.seen.keys()) {
        if (!client.others.some((p) => p.id === id)) this.deps.toast('👋 Je vriend is gestopt met racen.', 3);
      }
    }
    this.seen = new Map(client.others.map((p) => [p.id, p.online]));
  }

  lobby() {
    const client = this.client;
    if (!client) return;
    this.inLobby = true;
    this.inResult = false;
    const code = client.code;
    const other = client.others[0];
    const host = client.room?.players.find((p) => p.id === client.room.host);
    const ready = other?.online;
    let status;
    if (!client.room) status = '⏳ Verbinden…';
    else if (!other) status = '⏳ Wachten op je vriend…';
    else if (!other.online) status = `📵 ${esc(other.name)} is even weg…`;
    else status = client.isHost ? `🎉 ${esc(other.name)} doet mee! Kies een race:` : `🎉 Je rijdt samen met ${esc(host?.name || other.name)}!<br>${esc(host?.name || other.name)} kiest een race…`;
    let races = '';
    const handlers = {
      'tg-ride': () => this.ride(),
      'tg-stop': () => {
        this.leave();
        this.deps.back();
      }
    };
    const car = this.deps.car();
    const now = this.deps.vehicle();
    if (client.isHost && other) {
      races = SPRINTS.map((sp) => {
        const from = LANDMARKS[sp.from];
        const to = LANDMARKS[sp.to];
        handlers[`tg-r-${sp.id}`] = () => ready && client.send({ type: 'race', sprint: sp.id });
        return `<button class="btn ${ready ? '' : 'locked'}" id="tg-r-${sp.id}">
          <span class="emoji">${sp.vehicle === 'car' ? car.emoji : '🚲'}</span>
          <span class="label">${esc(sp.title)}<small style="display:block;font-weight:600;font-size:15px;line-height:1.25;margin-top:3px">${from.emoji} ${esc(from.name)} → ${to.emoji} ${esc(to.name)}</small></span>
        </button>`;
      }).join('');
    }
    let shareButton = '';
    if (client.isHost && !other) {
      handlers['tg-share'] = () => this.share(code);
      shareButton = '<button class="btn" id="tg-share"><span class="emoji">📤</span><span class="label">Stuur de code</span></button>';
    }
    this.deps.showDialog(`
      <div class="big">👫</div>
      <h2>Samen racen</h2>
      ${client.isHost || !client.room ? `<p>Jouw code:</p>
      <div style="font-size:calc(56px * var(--m));font-weight:900;letter-spacing:0.25em;margin:-6px 0 4px">${esc(code)}</div>
      ${!other ? '<p>Geef deze code aan je vriend of vriendin. Die kiest <b>👫 Samen racen</b> en dan <b>Meedoen</b>.</p>' : ''}` : ''}
      ${shareButton}
      <div class="license" id="tg-status">${status}</div>
      ${races}
      ${races ? '<h3 class="group">Of rij gewoon samen rond</h3>' : ''}
      <button class="btn ${races ? '' : 'primary'}" id="tg-ride"><span class="emoji">${now.emoji}</span><span class="label">${now.together || `Samen rijden in de ${esc(now.name.toLowerCase())}`}</span></button>
      <button class="btn small" id="tg-stop">Stoppen</button>
    `, handlers);
  }

  async share(code) {
    const url = `${location.origin}${import.meta.env.BASE_URL}goudaracer/?race=${code}`;
    const text = `Race je mee in GoudaRacer? Mijn code is ${code}.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'GoudaRacer', text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      const el = document.getElementById('tg-status');
      if (el) el.textContent = '📋 Gekopieerd! Plak het in een berichtje.';
    } catch {
      // Sharing cancelled: nothing to do
    }
  }

  ride() {
    this.inLobby = false;
    this.inResult = false;
    this.racing = false;
    this.deps.ride();
  }

  startRace(race) {
    const sprint = SPRINTS.find((sp) => sp.id === race.sprint);
    this.raceN = race.n;
    if (!sprint) return;
    this.inLobby = false;
    this.inResult = false;
    this.racing = true;
    this.myTime = null;
    this.finished = new Set(Object.keys(race.finish || {}));
    this.seen = new Map(this.client.others.map((p) => [p.id, p.online]));
    this.deps.race(sprint);
  }

  /** In a race against a friend (not Sem) */
  get inRace() {
    return this.racing && !!this.client;
  }

  /** Metres the other player still has to go, or null when unknown */
  otherLeft() {
    const other = this.client?.others[0];
    if (!other) return null;
    if (this.client.room.race?.finish[other.id] !== undefined) return 0;
    return this.client.left(other.id);
  }

  /** The other player's name, for the HUD */
  otherName() {
    return this.client?.others[0]?.name || 'Je vriend';
  }

  /** Whether the other player has finished this race */
  otherFinished() {
    const other = this.client?.others[0];
    return !!other && this.client.room.race?.finish[other.id] !== undefined;
  }

  /** You reached the finish after `time` seconds */
  finish(time) {
    this.racing = false;
    this.myTime = time;
    this.client?.send({ type: 'finish', n: this.raceN, time });
    this.inResult = true;
    this.result();
  }

  /** Who won, with both times; updated when the other player finishes too */
  result() {
    const client = this.client;
    if (!client) return;
    const race = client.room.race;
    const me = { name: 'Jij', time: race?.finish[client.id] ?? this.myTime };
    const other = client.others[0];
    const them = other && { name: other.name, time: race?.finish[other.id], online: other.online };
    const won = !them || them.time === undefined || me.time <= them.time;
    const rows = [me, them].filter(Boolean)
      .sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity))
      .map((p, i) => `<div class="license" style="display:flex;justify-content:space-between;gap:12px;margin:6px 0">
        <span>${p.time === undefined ? '🚲' : i === 0 ? '🥇' : '🥈'} ${esc(p.name)}</span>
        <span>${p.time === undefined ? (p.online ? 'rijdt nog…' : 'is weg') : formatTime(p.time)}</span></div>`).join('');
    let title;
    if (!them) title = 'Je bent bij de finish!';
    else if (won) title = them.time === undefined ? `Je bent eerst! ${esc(them.name)} rijdt nog…` : `Gewonnen! Je was sneller dan ${esc(them.name)}!`;
    else title = `${esc(them.name)} was ${Math.max(0.1, me.time - them.time).toFixed(1)} s sneller!`;
    const handlers = {
      'tg-stop': () => {
        this.leave();
        this.deps.back();
      }
    };
    let buttons;
    if (client.isHost) {
      const sprint = race?.sprint;
      handlers['tg-again'] = () => client.others[0]?.online && client.send({ type: 'race', sprint });
      handlers['tg-other'] = () => this.lobby();
      buttons = `<button class="btn primary ${other?.online ? '' : 'locked'}" id="tg-again">Nog een keer! 🏁</button>
        <button class="btn" id="tg-other">Andere race kiezen</button>`;
    } else {
      buttons = `<p>${esc(other?.name || 'Je vriend')} kiest de volgende race…</p>`;
    }
    this.deps.showDialog(`
      <div class="big">${won ? '🏆' : '🥈'}</div>
      <h2>${title}</h2>
      ${rows}
      ${buttons}
      <button class="btn small" id="tg-stop">Stoppen</button>
    `, handlers);
  }

  /** Text for the label at the top while riding together */
  label(type) {
    return `👫 ${{ bike: 'Samen fietsen', step: 'Samen steppen', scooter: 'Samen scooteren', fatbike: 'Samen fatbiken', ducati: 'Samen motorrijden', yacht: 'Samen varen', jetski: 'Samen varen' }[type] || 'Samen rijden'}`;
  }

  leave() {
    this.client?.leave();
    this.client = null;
    this.inLobby = false;
    this.inResult = false;
    this.racing = false;
    this.shown.clear();
  }

  /** Every frame while riding: sends where you are, and in a race the metres still to go. halted: you are in a menu */
  update(dt, player, world, left = 0, halted = false) {
    this.hitPause = Math.max(0, this.hitPause - dt);
    if (this.client && !this.inLobby) this.client.update(dt, player, left, halted);
    this.follow(dt, player, world);
  }

  /** Moves the other players' vehicles along with where they are, smoothly */
  follow(dt, player, world) {
    const { client, shown } = this;
    for (const id of shown.keys()) if (!client?.others.some((p) => p.id === id)) shown.delete(id);
    for (const p of client?.others || []) {
      const old = shown.get(p.id);
      const d = old ? Math.hypot(old.v.x - player.x, old.v.y - player.y) : FAR;
      const pose = client.pose(p.id, PAST * Math.max(0, Math.min(1, (d - NEAR) / (FAR - NEAR))));
      if (!pose) {
        shown.delete(p.id);
        continue;
      }
      let v = old?.v;
      if (v?.type !== pose.vehicle || Math.hypot(v.x - pose.x, v.y - pose.y) > 8) {
        v = new Vehicle(pose.vehicle, pose.x, pose.y, pose.angle);
        v.level = world.levelAt(v.x, v.y);
      } else {
        const k = 1 - Math.exp(-12 * dt);
        const { x, y } = v;
        v.x += Math.cos(pose.angle) * pose.speed * dt;
        v.y += Math.sin(pose.angle) * pose.speed * dt;
        v.x += (pose.x - v.x) * k;
        v.y += (pose.y - v.y) * k;
        v.angle = wrapAngle(v.angle + wrapAngle(pose.angle - v.angle) * k);
        // Onto a bridge or into a tunnel as they go (nobody sends their level); down from the air on what is on top
        v.level = world.settleLevel(v.z > 0 ? world.levelAt(v.x, v.y) : world.levelAfter(v.level, x, y, v.x, v.y, !v.broad), v.x, v.y, v.spec.floats || v.type === 'lelievlet', !v.broad);
      }
      v.speed = pose.speed;
      v.z = pose.z;
      // On the water, and still on it under a bridge
      if (v.spec.boat || v.type === 'lelievlet') v.afloat = true;
      else if (v.spec.floats) v.sail(world);
      shown.set(p.id, { pose, v });
    }
  }

  /** The other players' vehicles down on the street, not in the air or on the water */
  get onStreet() {
    return [...this.shown.values()].map(({ v }) => v).filter((v) => v.z < 2 && !v.afloat);
  }

  /** You and the other player bump into each other. Returns how hard (m/s), or 0 */
  bump(player, world) {
    let impact = 0;
    for (const { v } of this.shown.values()) {
      if (player.z >= 2 || v.z >= 2 || !!player.afloat !== v.afloat) continue;
      if (Math.abs(v.x - player.x) > 12 || Math.abs(v.y - player.y) > 12 || !world.meets(player, v)) continue;
      const knock = (push) => (dvx, dvy, spin) => {
        if (this.hitPause > 0) return;
        const k = Math.min(1, MAX_KNOCK / (Math.hypot(dvx, dvy) || 1));
        push(dvx * k, dvy * k, spin);
      };
      const mine = player.body(world);
      const theirs = v.body(world);
      mine.push = knock(mine.push);
      theirs.push = knock((dvx, dvy, spin) => this.client.sendHit(dvx, dvy, spin));
      const hit = collide(mine, theirs);
      if (!hit?.impact || this.hitPause > 0) continue;
      this.hitPause = HIT_PAUSE;
      impact = Math.max(impact, hit.impact);
    }
    return impact;
  }

  /** The other players' bikes and cars with their names; ctx is in world metres, flight knows the roofs; now: as shown in traffic.js */
  draw(ctx, time, viewAngle, flight, now = () => true) {
    const client = this.client;
    if (!client) return;
    for (const p of client.others) {
      const shown = this.shown.get(p.id);
      if (!shown || !now(shown.v)) continue;
      const { x, y, angle } = shown.v;
      const pose = { ...shown.pose, x, y, angle };
      // In the air: flying, or lifted by a drone. A monster truck's wings spread as it climbs above the roofs
      const look = (pose.winged || pose.z > 0) && { z: pose.z, lift: flight.lift(pose.x, pose.y, pose.z) };
      if (pose.winged) look.wings = Math.max(0, Math.min(1, (pose.z - ROOF) / 4));
      const wet = flight.ground.terrainAt(pose.x, pose.y) === TERRAIN.WATER;
      if (pose.vehicle === 'yacht') this.yachts.draw(ctx, p.id, pose, time, flight.ground);
      else drawVehicle(ctx, pose.vehicle, pose.x, pose.y, pose.angle, { time, speed: pose.speed, ...OTHER, ...look, afloat: pose.vehicle === 'waterbus' && wet, under: (pose.vehicle === 'lelievlet' || pose.vehicle === 'jetski') && !wet });
      // Name above, kept upright when the map turns
      ctx.save();
      ctx.translate(pose.x, pose.y);
      ctx.rotate(-viewAngle);
      ctx.font = 'bold 1.6px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 0.35;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(p.name, 0, -2.8);
      ctx.fillStyle = '#fff';
      ctx.fillText(p.name, 0, -2.8);
      ctx.restore();
    }
  }

  /** A blue dot for each other player, kept at the edge when they are far away */
  drawOnMinimap(ctx, toMini, cx, cy, radius) {
    const client = this.client;
    if (!client) return;
    for (const p of client.others) {
      const v = this.shown.get(p.id)?.v;
      if (!v) continue;
      const [x, y] = toMini(v.x, v.y);
      const edge = radius - 8;
      const d = Math.hypot(x - cx, y - cy);
      const k = d > edge ? edge / d : 1;
      ctx.beginPath();
      ctx.arc(cx + (x - cx) * k, cy + (y - cy) * k, 6, 0, Math.PI * 2);
      ctx.fillStyle = OTHER_DOT;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    }
  }
}
