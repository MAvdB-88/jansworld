/**
 * Going on where you were after the page was loaded again (a refresh, or an iPad that threw the page away to save
 * memory). While you play, a small description of the game is kept on this device: where you are and in what, your
 * mission or sprint and its clock. What it holds is decided by snapshot() in main.js, and comeBack() there makes a
 * running game of it again; the menu then has "Verder spelen". Stars, dragons and what you own are not in it: those
 * are progress (progressKeeper.js).
 */

import { SPECS, Vehicle } from './vehicle.js';
import { Person } from './person.js';
import { Yacht } from './yacht.js';
import { JetSki } from './boats.js';
import { Helicopter } from './helicopter.js';
import { Lelievlet } from './lelievlet.js';

export const RESUME_KEY = 'goudaracer.resume'; // also forgotten when logging out (src/landing/main.js)
const KEEP_EVERY = 2000; // ms
const SEAT_KEPT = 60000; // ms: how long a race room keeps your place (workers/goudaracer-race)

export class Resume {
  /** name: the account the page was loaded with, or null (someone else may log in in another tab); snapshot(): the game as plain data, null when there is none, undefined to leave the last one */
  constructor(name, snapshot) {
    this.name = name;
    this.snapshot = snapshot;
  }

  /** From now on the game is kept: now and then, and when the page goes away */
  watch() {
    const keep = () => this.keep();
    setInterval(keep, KEEP_EVERY);
    window.addEventListener('pagehide', keep);
    document.addEventListener('visibilitychange', () => document.hidden && keep());
  }

  keep() {
    try {
      const game = this.snapshot();
      if (game) localStorage.setItem(RESUME_KEY, JSON.stringify({ ...game, name: this.name, at: Date.now() }));
      else if (game === null) localStorage.removeItem(RESUME_KEY);
    } catch (err) {
      console.warn('GoudaRacer: the game is not kept', err); // storage full or disabled
    }
  }

  /** The game to go on with, or null. Someone else's is not yours; what you did before logging in is */
  load() {
    try {
      const game = JSON.parse(localStorage.getItem(RESUME_KEY));
      if (!game || (game.name && game.name !== this.name) || !isPose(game.player)) return null;
      if (Date.now() - game.at > SEAT_KEPT) game.room = null;
      return game;
    } catch {
      return null;
    }
  }
}

const isPose = (p) => !!p && !!SPECS[p.type] && [p.x, p.y, p.angle].every(Number.isFinite);

/** A vehicle, or you on foot, as plain data */
export function pose(v) {
  if (!v) return null;
  const { type, x, y, level, angle, afloat, robot, jetski, helicopter } = v;
  return { type, x, y, level, angle, afloat, robot, jetski, helicopter };
}

/** ... and back; world: the MapRenderer; yacht: the one that a jet ski belongs to */
export function revive(p, world, yacht = null) {
  if (!isPose(p)) return null;
  const { type, x, y, angle } = p;
  const level = p.level || 0;
  if (type === 'walker') return Object.assign(new Person(x, y, angle), { level });
  if (type === 'yacht') return Object.assign(new Yacht(world, x, y, angle), { jetski: p.jetski !== false, helicopter: p.helicopter !== false });
  if (type === 'lelievlet') return new Lelievlet(x, y, angle);
  // These two are nothing without the yacht that waits for them
  if (type === 'jetski') return yacht && new JetSki(x, y, angle, yacht);
  if (type === 'helicopter') return yacht && Object.assign(new Helicopter(x, y, angle), { z: 22 });
  return Object.assign(new Vehicle(type, x, y, angle), { level, afloat: !!p.afloat, robot: !!p.robot, morph: p.robot ? 1 : 0 });
}
