/**
 * Keeps count of everything you do, for the statistics screen (src/stats/): how far you travelled on what, how often
 * you did something, your records, and what you have discovered. It is all part of the progress (stats, times, seen and
 * explored; see progressMerge.js), so it is saved on this device and in the cloud with the rest.
 *
 * Names in stats: m_<vehicle type> are metres, n_<mission or sprint> is how often you finished it, won_<sprint> how often
 * you won it. In seen: places on the map (placeId), in_<building>, room_<building>_<room>, find_<building>_<number>, book_<id>
 * and role_<id>.
 */

import { addCell, cellAt } from './explored.js';

const JUMP = 25; // metres in one frame: you were put somewhere else, that is not travelling
const LOOK_EVERY = 0.4; // seconds between looks at what is around you
const KEEP_EVERY = 20; // seconds between saves
const PASS_DIST = 22; // metres from the edge of an emblem, as in emblems.js
const VIEW = 60; // metres around you that you see something of

/** The id of a place on the map: what it is and where, in tens of metres */
export const placeId = ({ kind, x, y }) => `${kind}_${Math.round(x / 10)}_${Math.round(y / 10)}`;

/** A name as part of an id */
export const slug = (name) => name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** The id of something small you find inside a building (indoors/building.js) */
export const treasureId = (building, level, i) => `find_${building}_${level}${i}`;

export class Tally {
  /** progress: the game's live copy; keep() saves it on this device, store() in the cloud too */
  constructor(progress, { keep, store }) {
    this.progress = progress;
    this.keep = keep;
    this.places = [];
    this.last = null; // where you were in the last frame
    this.wait = 0;
    this.unsaved = 0; // seconds since the last save
    // Leaving the page: what you did since the last save must not be lost
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden || !this.unsaved) return;
      this.unsaved = 0;
      store();
    });
  }

  /** The places on the map there are to discover: { kind, x, y, r } */
  watch(places) {
    this.places = places.map((p) => ({ id: placeId(p), x: p.x, y: p.y, reach: p.r + PASS_DIST }));
  }

  count(name, n = 1) {
    const { stats } = this.progress;
    stats[name] = (stats[name] || 0) + n;
  }

  /** A record: the highest counts */
  best(name, value) {
    const { stats } = this.progress;
    if (value > (stats[name] || 0)) stats[name] = value;
  }

  /** A best time in seconds, kept in tenths */
  time(name, seconds) {
    const { times } = this.progress;
    const tenths = Math.max(1, Math.round(seconds * 10));
    if (!times[name] || tenths < times[name]) times[name] = tenths;
  }

  see(id) {
    if (!this.progress.seen.includes(id)) this.progress.seen.push(id);
  }

  /** Time you play */
  play(dt) {
    this.count('play', dt);
    this.unsaved += dt;
  }

  /** Every frame. player: what you steer, outside; inside: the building you are in, or null; room: { building, name } or null */
  update(dt, player, inside, room = null) {
    this.play(dt);
    if (this.unsaved > KEEP_EVERY) {
      this.unsaved = 0;
      this.keep();
    }
    if (room) this.see(`room_${room.building}_${slug(room.name)}`);
    if (inside) {
      this.last = null;
      return;
    }
    const { last } = this;
    if (last?.player === player) {
      const d = Math.hypot(player.x - last.x, player.y - last.y);
      if (d > 0 && d < JUMP) this.count(`m_${player.type}`, d);
    }
    this.last = { player, x: player.x, y: player.y };
    this.best('topspeed', Math.round(Math.abs(player.speed) * 3.6));
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = LOOK_EVERY;
    for (const p of this.places) if (Math.hypot(p.x - player.x, p.y - player.y) < p.reach) this.see(p.id);
    let { explored } = this.progress;
    for (const dx of [-VIEW, VIEW]) for (const dy of [-VIEW, VIEW]) explored = addCell(explored, cellAt(player.x + dx, player.y + dy));
    this.progress.explored = explored;
  }
}
