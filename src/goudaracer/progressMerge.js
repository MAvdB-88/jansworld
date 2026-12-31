/**
 * Combining two copies of GoudaRacer progress (this device and the cloud save). Nothing is ever lost:
 * the best stars of each mission, every dragon found, every car bought and every unlock from either copy
 * are kept; of everything that is counted (flight distance bought and flown, dragons won in lessons and lost
 * to an angry teacher or a thief, how often each dragon was caught) the highest count of either. (What you ride on is not merged: that stays on each device.) Used by the browser and
 * by the API (functions/jansworld/api/goudaracer/progress.js), so it must not touch browser objects.
 *
 * What the statistics screen shows (tally.js) is in four fields: stats (counts and records: the highest counts),
 * times (best times: the lowest counts), seen (ids of what was discovered) and explored (parts of the town).
 */

import { cleanExplored, mergeExplored } from './explored.js';

const FLAGS = ['license', 'licenseShown', 'hintShown', 'endlessDragons'];
const MAX_MISSIONS = 100;
const MAX_DRAGONS = 600;
const MAX_CARS = 20;
// With their maximum. The last three are records on the athletics track: mm/s, cm and cm
const COUNTERS = {
  flightPacks: 1000, flightUsed: 1000000, quizDragons: 1000000, lostDragons: 1000000, rocketBest: 1e12,
  runBest: 20000, jumpBest: 2000, putBest: 5000
};
const MAX_CATCHES = 100000; // of one dragon
const MAX_STATS = 400;
const MAX_SEEN = 1000;
const MAX_VALUE = 1e10;
const ID = /^[a-z0-9_-]{1,40}$/i;
const DRAGON_ID = /^[a-z]{1,20}-\d{1,4}$/;

/** The whole numbers from 1 up in an object, sorted by name */
function cleanNumbers(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const id of Object.keys(o).sort().slice(0, MAX_STATS)) {
    const v = Math.round(Number(o[id]));
    if (ID.test(id) && v >= 1) out[id] = Math.min(MAX_VALUE, v);
  }
  return out;
}

function mergeNumbers(a, b, pick) {
  const out = { ...a };
  for (const [id, v] of Object.entries(b)) out[id] = id in out ? pick(out[id], v) : v;
  return cleanNumbers(out);
}

const cleanIds = (list, max) => [...new Set((Array.isArray(list) ? list : []).filter((d) => typeof d === 'string' && ID.test(d)))].sort().slice(0, max);

/** Turns anything into valid progress: unknown fields dropped, stars 1 to 3 */
export function cleanProgress(p) {
  const out = { stars: {} };
  const stars = p && typeof p.stars === 'object' && p.stars ? p.stars : {};
  // Sorted, so the same stars earned in another order are still the same progress
  for (const [id, n] of Object.entries(stars).sort(([a], [b]) => (a < b ? -1 : 1)).slice(0, MAX_MISSIONS)) {
    const v = Math.floor(Number(n));
    if (ID.test(id) && v >= 1) out.stars[id] = Math.min(3, v);
  }
  const dragons = Array.isArray(p?.dragons) ? p.dragons : [];
  out.dragons = [...new Set(dragons.filter((d) => typeof d === 'string' && ID.test(d)))].sort().slice(0, MAX_DRAGONS);
  out.catches = {};
  const now = Date.now();
  for (const id of out.dragons) {
    const c = DRAGON_ID.test(id) ? p.catches?.[id] : null;
    const n = Math.floor(Number(c?.n));
    // Never in the future (from a device with a wrong clock): that dragon would stay away too long
    if (n >= 1) out.catches[id] = { n: Math.min(MAX_CATCHES, n), t: Math.min(now, Math.max(0, Math.round(Number(c.t)) || 0)) };
  }
  const cars = Array.isArray(p?.cars) ? p.cars : [];
  out.cars = [...new Set(cars.filter((c) => typeof c === 'string' && ID.test(c)))].sort().slice(0, MAX_CARS);
  for (const f of FLAGS) out[f] = !!p?.[f];
  for (const [f, max] of Object.entries(COUNTERS)) out[f] = Math.min(max, Math.max(0, Math.round(Number(p?.[f])) || 0));
  out.stats = cleanNumbers(p?.stats);
  out.times = cleanNumbers(p?.times);
  out.seen = cleanIds(p?.seen, MAX_SEEN);
  out.explored = cleanExplored(p?.explored);
  return out;
}

export function mergeProgress(a, b) {
  const x = cleanProgress(a);
  const y = cleanProgress(b);
  const out = { stars: { ...x.stars } };
  for (const [id, n] of Object.entries(y.stars)) out.stars[id] = Math.max(out.stars[id] || 0, n);
  out.dragons = [...new Set([...x.dragons, ...y.dragons])].sort().slice(0, MAX_DRAGONS);
  out.catches = { ...x.catches };
  for (const [id, c] of Object.entries(y.catches)) {
    const d = out.catches[id];
    out.catches[id] = d ? { n: Math.max(d.n, c.n), t: Math.max(d.t, c.t) } : c;
  }
  out.cars = [...new Set([...x.cars, ...y.cars])].sort().slice(0, MAX_CARS);
  for (const f of FLAGS) out[f] = x[f] || y[f];
  for (const f of Object.keys(COUNTERS)) out[f] = Math.max(x[f], y[f]);
  out.stats = mergeNumbers(x.stats, y.stats, Math.max);
  out.times = mergeNumbers(x.times, y.times, Math.min);
  out.seen = cleanIds([...x.seen, ...y.seen], MAX_SEEN);
  out.explored = mergeExplored(x.explored, y.explored);
  return out;
}

export function sameProgress(a, b) {
  return JSON.stringify(cleanProgress(a)) === JSON.stringify(cleanProgress(b));
}
