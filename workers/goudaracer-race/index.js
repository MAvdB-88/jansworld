/**
 * GoudaRacer race rooms: two players who share a 4-digit code ride in the same Gouda. Each room is one
 * Durable Object (RaceRoom), found by its code. The Pages Functions in functions/jansworld/api/goudaracer/race/
 * claim a room for a new code and pass the players' WebSocket connections to it. The room passes on where
 * each player is and when they bump into each other, starts races (the host picks a sprint) and collects the finish times; every device runs
 * its own traffic, police and pedestrians, and times its own race from its own GO.
 *
 * Deploy: npx wrangler deploy --config workers/goudaracer-race/wrangler.toml
 * The Pages project "jansworld" reaches it through the Durable Object binding RACE_ROOMS.
 */

import { DurableObject } from 'cloudflare:workers';

const MAX_PLAYERS = 2;
/** A player who lost the connection (an iPad switching apps) keeps their place this long */
const SEAT_KEPT_MS = 60_000;
/** A room nobody is connected to is cleared after this long */
const IDLE_MS = 15 * 60_000;
const MAX_MESSAGE = 1024;
const MAX_RACE_TIME = 3600; // seconds
const MAX_HIT = 15; // m/s, and rad/s: the hardest knock a player can give the other

const cleanName = (name) => String(name || '').replace(/[<>&"'`\\]/g, '').trim().slice(0, 16) || 'Speler';
const VEHICLES = ['step', 'bike', 'scooter', 'fatbike', 'car', 'dragoncar', 'racecar', 'ducati', 'lamborghini', 'greenwheels', 'monster', 'racemonster', 'guitarcar', 'transformer', 'dragon', 'sharktruck', 'yacht', 'jetski', 'helicopter', 'walker', 'waterbus', 'lelievlet'];

export class RaceRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.room = null;
    // Answer pings without waking the room up
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"type":"ping"}', '{"type":"pong"}'));
  }

  async load() {
    if (!this.room) this.room = (await this.ctx.storage.get('room')) || null;
    return this.room;
  }

  async save() {
    await this.ctx.storage.put('room', this.room);
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/claim' && request.method === 'POST') return this.claim();
    if (request.headers.get('Upgrade') === 'websocket') return this.connect(url);
    return new Response('Not found', { status: 404 });
  }

  /** Makes this code a new room, unless it is in use */
  async claim() {
    const room = await this.load();
    const now = Date.now();
    if (room && now - room.active < IDLE_MS) return new Response('In use', { status: 409 });
    this.room = { created: now, active: now, host: null, players: [] };
    await this.save();
    await this.ctx.storage.setAlarm(now + IDLE_MS);
    return new Response('OK');
  }

  async connect(url) {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const id = (url.searchParams.get('id') || '').slice(0, 40);
    const room = await this.load();
    const refuse = (reason) => {
      server.accept();
      server.send(JSON.stringify({ type: 'error', reason }));
      server.close(4000, reason);
      return new Response(null, { status: 101, webSocket: client });
    };
    if (!room || !id) return refuse('no-room');
    let player = room.players.find((p) => p.id === id);
    if (!player) {
      if (room.players.length >= MAX_PLAYERS) return refuse('full');
      player = { id, name: cleanName(url.searchParams.get('name')), vehicle: 'bike' };
      room.players.push(player);
      if (!room.host) room.host = id;
    }
    // Reconnecting: close the old connection of this player
    for (const ws of this.ctx.getWebSockets(id)) ws.close(4001, 'replaced');
    player.left = null;
    room.active = Date.now();
    this.ctx.acceptWebSocket(server, [id]);
    server.serializeAttachment({ id });
    await this.save();
    this.broadcastRoom();
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Players with an open connection; `closing` is a connection that is going away */
  connectedIds(closing = null) {
    const ids = new Set();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === closing || ws.readyState !== WebSocket.OPEN) continue;
      const a = ws.deserializeAttachment();
      if (a?.id) ids.add(a.id);
    }
    return ids;
  }

  broadcastRoom(closing = null) {
    const online = this.connectedIds(closing);
    const message = JSON.stringify({
      type: 'room',
      host: this.room.host,
      players: this.room.players.map((p) => ({ id: p.id, name: p.name, vehicle: p.vehicle, online: online.has(p.id) })),
      race: this.room.race || null
    });
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === closing) continue;
      try {
        ws.send(message);
      } catch {
        // closing; the close handler deals with it
      }
    }
  }

  /** Sends a message to everyone but the player it came from */
  passOn(from, message) {
    const out = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === from) continue;
      try {
        ws.send(out);
      } catch {
        // closing
      }
    }
  }

  async webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > MAX_MESSAGE) return;
    let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }
    const id = ws.deserializeAttachment()?.id;
    if (!id) return;
    if (msg.type === 'state') {
      // Where this player is: pass it straight on to the others
      this.passOn(ws, {
        type: 'state', id, t: +msg.t || 0, x: +msg.x || 0, y: +msg.y || 0, a: +msg.a || 0, s: +msg.s || 0, d: +msg.d || 0,
        v: VEHICLES.includes(msg.v) ? msg.v : 'bike',
        h: +msg.h || 0, w: msg.w ? 1 : 0 // height in metres, and whether it has wings
      });
      return;
    }
    if (msg.type === 'hit') {
      // This player ran into the other one: how that changes the other's speed (x, y) and turning (r)
      const limit = (n) => Math.max(-MAX_HIT, Math.min(MAX_HIT, +n || 0));
      this.passOn(ws, { type: 'hit', id, x: limit(msg.x), y: limit(msg.y), r: limit(msg.r) });
      return;
    }
    const room = await this.load();
    if (!room) return;
    const player = room.players.find((p) => p.id === id);
    if (!player) return;
    room.active = Date.now();
    if (msg.type === 'hello') {
      player.name = cleanName(msg.name);
      if (VEHICLES.includes(msg.vehicle)) player.vehicle = msg.vehicle;
      await this.save();
      this.broadcastRoom();
    } else if (msg.type === 'race') {
      // The host starts a race: every device starts its countdown when this arrives
      if (room.host !== id || typeof msg.sprint !== 'string' || !/^[a-z0-9-]{1,40}$/.test(msg.sprint)) return;
      room.race = { n: (room.race?.n || 0) + 1, sprint: msg.sprint, finish: {} };
      await this.save();
      this.broadcastRoom();
    } else if (msg.type === 'finish') {
      const race = room.race;
      const time = +msg.time;
      if (!race || msg.n !== race.n || race.finish[id] !== undefined || !(time > 0 && time < MAX_RACE_TIME)) return;
      race.finish[id] = Math.round(time * 100) / 100;
      await this.save();
      this.broadcastRoom();
    } else if (msg.type === 'leave') {
      room.players = room.players.filter((p) => p.id !== id);
      if (room.host === id) room.host = room.players[0]?.id || null;
      await this.save();
      ws.close(1000, 'left');
      this.broadcastRoom();
    }
  }

  async webSocketClose(ws, code, reason) {
    // Finish the closing handshake, so the player's browser knows at once and can reconnect
    try {
      ws.close(code >= 1000 && code < 5000 && code !== 1005 && code !== 1006 ? code : 1000, reason);
    } catch {
      // already closed
    }
    await this.dropped(ws);
  }

  async webSocketError(ws) {
    await this.dropped(ws);
  }

  /** The connection is gone, but the player keeps their place for a while */
  async dropped(ws) {
    const id = ws.deserializeAttachment()?.id;
    const room = await this.load();
    if (!room || !id) return;
    if (this.ctx.getWebSockets(id).some((other) => other !== ws)) return; // reconnected already
    const player = room.players.find((p) => p.id === id);
    if (player) player.left = Date.now();
    room.active = Date.now();
    await this.save();
    await this.ctx.storage.setAlarm(Date.now() + SEAT_KEPT_MS + 1000);
    this.broadcastRoom(ws);
  }

  async alarm() {
    const room = await this.load();
    if (!room) return;
    const now = Date.now();
    const online = this.connectedIds();
    const before = room.players.length;
    room.players = room.players.filter((p) => online.has(p.id) || !p.left || now - p.left < SEAT_KEPT_MS);
    if (!room.players.some((p) => p.id === room.host)) room.host = room.players[0]?.id || null;
    if (online.size === 0 && now - room.active >= IDLE_MS) {
      this.room = null;
      await this.ctx.storage.deleteAll();
      return;
    }
    await this.save();
    if (room.players.length !== before) this.broadcastRoom();
    const waiting = room.players.some((p) => p.left && !online.has(p.id));
    await this.ctx.storage.setAlarm(now + (waiting ? SEAT_KEPT_MS / 2 : IDLE_MS));
  }
}

export default {
  fetch() {
    return new Response('Not found', { status: 404 });
  }
};
