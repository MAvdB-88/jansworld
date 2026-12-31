import { cleanCounts, mergeCounts } from './stats/counts.js';

/**
 * Keeps count of what a player does in Jan's World, for the statistics screen (src/stats/): kept on this device per
 * player, and in the cloud (functions/jansworld/api/stats.js). Best times and finished levels are not here: those come
 * from the leaderboard.
 */

const keyFor = (name) => `aliens.stats.${name}`;
const KEEP_EVERY = 20; // seconds between saves

function read(name) {
  try {
    return cleanCounts(JSON.parse(localStorage.getItem(keyFor(name))));
  } catch {
    return {};
  }
}

function write(name, stats) {
  try {
    localStorage.setItem(keyFor(name), JSON.stringify(stats));
  } catch {
    // storage full or disabled: it just isn't kept
  }
}

/**
 * Combines the counts on this device with the cloud. Resolves to { stats, levels, custom, unlocked } (see the API),
 * or null when that did not work.
 * @param {ProgressManager} player - who is logged in
 */
export async function syncAliens(player) {
  const name = player.getPlayerName();
  if (!name) return null;
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}api/stats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: name, dateOfBirth: player.getDateOfBirth(), stats: read(name) }),
      signal: AbortSignal.timeout?.(10000)
    });
    if (!res.ok) throw new Error(`stats ${res.status}`);
    const data = await res.json();
    write(name, mergeCounts(read(name), data.stats)); // you may have played on in the meantime
    return data;
  } catch (err) {
    console.warn("Jan's World: statistics not saved in the cloud", err);
    return null;
  }
}

/** The counts on this device */
export const readAliens = read;

/** Logging out: in the cloud, and then gone from this device. Without internet they wait here for this player */
export async function putAwayAliens(player) {
  const name = player.getPlayerName();
  if (Object.keys(read(name)).length && (await syncAliens(player))) localStorage.removeItem(keyFor(name));
}

export class AliensTally {
  constructor(player) {
    this.player = player;
    this.added = {}; // since the last save
    this.unsaved = 0; // seconds
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && Object.keys(this.added).length) this.store();
    });
  }

  count(what, n = 1) {
    this.added[what] = (this.added[what] || 0) + n;
  }

  /** Time you play, in seconds */
  play(seconds) {
    this.count('play', seconds);
    this.unsaved += seconds;
    if (this.unsaved > KEEP_EVERY) this.keep();
  }

  /** Saves on this device */
  keep() {
    this.unsaved = 0;
    const name = this.player.getPlayerName();
    if (!name) return;
    const stats = read(name);
    const rest = {}; // parts of a second
    for (const [what, n] of Object.entries(this.added)) {
      stats[what] = (stats[what] || 0) + Math.floor(n);
      if (n % 1) rest[what] = n % 1;
    }
    this.added = rest;
    write(name, cleanCounts(stats));
  }

  /** Saves on this device and in the cloud */
  store() {
    this.keep();
    return syncAliens(this.player);
  }
}
