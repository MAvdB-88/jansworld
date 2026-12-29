/**
 * The connection to a race room (workers/goudaracer-race/): sends where you are about ten times a second
 * and keeps the other player's last positions, so they can be drawn smoothly a moment in the past.
 * When the connection drops (an iPad switching to WhatsApp to send the code) it reconnects by itself; the
 * room keeps your place for a minute.
 */

const API = import.meta.env.BASE_URL + 'api/goudaracer/race';
const ID_KEY = 'goudaracer.raceId';
const SEND_EVERY = 0.1; // seconds
const DELAY = 120; // ms the other player is drawn in the past, so there are positions on both sides
const KEEP = 40; // positions kept per player

/** This browser tab's id in race rooms; kept for the tab, so a reload or reconnect keeps your place */
function playerId() {
  let id = sessionStorage.getItem(ID_KEY);
  if (!id) {
    id = Math.random().toString(36).slice(2) + Date.now().toString(36);
    sessionStorage.setItem(ID_KEY, id);
  }
  return id;
}

const lerpAngle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

/** Asks for a new room; resolves to its code */
export async function createRoom() {
  let res;
  try {
    res = await fetch(API, { method: 'POST' });
  } catch {
    throw new Error('Geen internet? Probeer het nog eens.');
  }
  let data = {};
  try {
    data = await res.json();
  } catch {
    // no JSON
  }
  if (!res.ok || !data.code) throw new Error(data.error || 'Er ging iets mis. Probeer het nog eens.');
  return data.code;
}

export class RaceClient {
  /**
   * handlers: room({ host, players }), error(reason), state(id) when a player's position comes in,
   * hit({ x, y, r }) when a player ran into you, status(connected)
   */
  constructor(code, name, vehicle, handlers = {}) {
    this.code = code;
    this.id = playerId();
    this.name = name;
    this.vehicle = vehicle;
    this.handlers = handlers;
    this.room = null;
    this.tracks = new Map(); // player id -> { offset, points: [{ t, x, y, a, s, v, h, w }] }
    this.closed = false;
    this.connected = false;
    this.sendTimer = 0;
    this.retry = 0;
    this.heard = 0; // performance.now() of the last message from the room
    this.onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (!this.connected) {
        this.open();
        return;
      }
      // Back from another app: the connection may have died without telling us. Ask; no answer means start again
      const asked = performance.now();
      this.send({ type: 'ping' });
      clearTimeout(this.checkTimer);
      this.checkTimer = setTimeout(() => {
        if (this.heard < asked && !this.closed) this.reopen();
      }, 2500);
    };
    document.addEventListener('visibilitychange', this.onVisible);
    this.open();
  }

  get isHost() {
    return this.room?.host === this.id;
  }

  /** The other players in the room (not you) */
  get others() {
    return (this.room?.players || []).filter((p) => p.id !== this.id);
  }

  open() {
    if (this.closed) return;
    clearTimeout(this.retryTimer);
    if (this.ws && this.ws.readyState <= 1) return;
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const url = `${scheme}://${location.host}${API}/${this.code}?id=${encodeURIComponent(this.id)}&name=${encodeURIComponent(this.name)}`;
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onopen = () => {
      this.connected = true;
      this.retry = 0;
      this.send({ type: 'hello', name: this.name, vehicle: this.vehicle });
      this.handlers.status?.(true);
      clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => this.send({ type: 'ping' }), 20000);
    };
    ws.onmessage = (e) => {
      this.heard = performance.now();
      this.receive(e.data);
    };
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      this.connected = false;
      clearInterval(this.pingTimer);
      this.handlers.status?.(false);
      if (this.closed || e.code === 4000 || e.code === 4001) return;
      // Try again, a little later each time
      this.retry = Math.min(this.retry + 1, 5);
      this.retryTimer = setTimeout(() => this.open(), 600 * this.retry);
    };
  }

  /** Drops the current connection without waiting for it, and connects again */
  reopen() {
    const old = this.ws;
    this.ws = null;
    this.connected = false;
    try {
      old?.close(1000);
    } catch {
      // already closed
    }
    this.open();
  }

  receive(data) {
    let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }
    if (msg.type === 'room') {
      this.room = msg;
      for (const id of this.tracks.keys()) {
        if (!msg.players.some((p) => p.id === id)) this.tracks.delete(id);
      }
      this.handlers.room?.(msg);
    } else if (msg.type === 'state') {
      let track = this.tracks.get(msg.id);
      const last = track?.points[track.points.length - 1];
      // Their clock jumped back: they reloaded the page. Start their track again
      if (last && last.t - msg.t > 2000) track = null;
      if (!track) {
        track = { offset: Infinity, points: [] };
        this.tracks.set(msg.id, track);
      }
      const now = performance.now();
      // Their clock in ours: the smallest (arrival - sent) seen is the quickest trip; drift slowly upwards
      track.offset = Math.min(track.offset + 0.02, now - msg.t);
      if (track.points.length && msg.t <= track.points[track.points.length - 1].t) return;
      track.points.push({ t: msg.t, x: msg.x, y: msg.y, a: msg.a, s: msg.s, d: msg.d, v: msg.v, h: msg.h || 0, w: msg.w || 0, at: now });
      if (track.points.length > KEEP) track.points.shift();
      this.handlers.state?.(msg.id);
    } else if (msg.type === 'hit') {
      this.handlers.hit?.(msg);
    } else if (msg.type === 'error') {
      this.closed = true;
      this.handlers.error?.(msg.reason);
    }
  }

  send(msg) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(msg));
  }

  /** You ran into the other player: tells them how it changes their speed and turning, and at once where you are now */
  sendHit(dvx, dvy, spin) {
    const r = (n) => Math.round(n * 100) / 100;
    this.send({ type: 'hit', x: r(dvx), y: r(dvy), r: r(spin) });
    this.sendTimer = 0;
  }

  /**
   * Call every frame while riding; sends your position (and in a race, the metres still to go) ten times a
   * second. halted: you stand still in a menu, whatever your speed was
   */
  update(dt, vehicle, left = 0, halted = false) {
    this.vehicle = vehicle.type;
    this.sendTimer -= dt;
    if (this.sendTimer > 0) return;
    this.sendTimer = SEND_EVERY;
    const r = (n) => Math.round(n * 100) / 100;
    this.send({ type: 'state', t: Math.round(performance.now()), x: r(vehicle.x), y: r(vehicle.y), a: r(vehicle.angle), s: halted ? 0 : r(vehicle.speed), d: Math.round(left), v: vehicle.type, h: r(vehicle.z), w: vehicle.look?.wings === undefined ? 0 : 1 });
  }

  /** Metres a player still had to go in their latest message, or null */
  left(id) {
    const pts = this.tracks.get(id)?.points;
    return pts?.length ? pts[pts.length - 1].d : null;
  }

  /**
   * Where a player is now, or null when they are not riding. By default slightly in the past, which is
   * smoothest; with delay 0 (ms) it is a guess of where they are at this moment, for bumping into each other
   */
  pose(id, delay = DELAY) {
    const track = this.tracks.get(id);
    const pts = track?.points;
    if (!pts?.length) return null;
    const now = performance.now();
    if (now - pts[pts.length - 1].at > 3000) return null; // not riding (in a menu, or gone)
    const t = now - track.offset - delay;
    let i = pts.length - 1;
    while (i > 0 && pts[i - 1].t > t) i--;
    const b = pts[i];
    const a = pts[i - 1];
    if (!a || t >= b.t) {
      // No newer position yet: carry on for a moment, through the same bend
      const ahead = Math.min(0.25, Math.max(0, (t - b.t) / 1000));
      const turn = a ? ((lerpAngle(a.a, b.a, 1) - a.a) / Math.max(0.05, (b.t - a.t) / 1000)) * ahead : 0;
      const dir = b.a + turn / 2;
      return { x: b.x + Math.cos(dir) * b.s * ahead, y: b.y + Math.sin(dir) * b.s * ahead, angle: b.a + turn, speed: b.s, vehicle: b.v, z: b.h, winged: !!b.w };
    }
    const k = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t || 1)));
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, angle: lerpAngle(a.a, b.a, k), speed: a.s + (b.s - a.s) * k, vehicle: b.v, z: a.h + (b.h - a.h) * k, winged: !!b.w };
  }

  leave() {
    this.send({ type: 'leave' });
    this.close();
  }

  close() {
    this.closed = true;
    clearTimeout(this.retryTimer);
    clearTimeout(this.checkTimer);
    clearInterval(this.pingTimer);
    document.removeEventListener('visibilitychange', this.onVisible);
    try {
      this.ws?.close(1000);
    } catch {
      // already closed
    }
  }
}
