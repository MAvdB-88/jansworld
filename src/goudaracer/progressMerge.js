/**
 * Combining two copies of GoudaRacer progress (this device and the cloud save). Nothing is ever lost:
 * the best stars of each mission, every dragon found and every unlock from either copy are kept. Used by the browser and
 * by the API (functions/jansworld/api/goudaracer/progress.js), so it must not touch browser objects.
 */

const FLAGS = ['license', 'licenseShown', 'hintShown'];
const MAX_MISSIONS = 100;
const MAX_DRAGONS = 300;
const ID = /^[a-z0-9_-]{1,40}$/i;

/** Turns anything into valid progress: unknown fields dropped, stars 1 to 3 */
export function cleanProgress(p) {
  const out = { stars: {} };
  const stars = p && typeof p.stars === 'object' && p.stars ? p.stars : {};
  for (const [id, n] of Object.entries(stars).slice(0, MAX_MISSIONS)) {
    const v = Math.floor(Number(n));
    if (ID.test(id) && v >= 1) out.stars[id] = Math.min(3, v);
  }
  const dragons = Array.isArray(p?.dragons) ? p.dragons : [];
  out.dragons = [...new Set(dragons.filter((d) => typeof d === 'string' && ID.test(d)))].sort().slice(0, MAX_DRAGONS);
  for (const f of FLAGS) out[f] = !!p?.[f];
  return out;
}

export function mergeProgress(a, b) {
  const x = cleanProgress(a);
  const y = cleanProgress(b);
  const out = { stars: { ...x.stars } };
  for (const [id, n] of Object.entries(y.stars)) out.stars[id] = Math.max(out.stars[id] || 0, n);
  out.dragons = [...new Set([...x.dragons, ...y.dragons])].sort().slice(0, MAX_DRAGONS);
  for (const f of FLAGS) out[f] = x[f] || y[f];
  return out;
}

export function sameProgress(a, b) {
  return JSON.stringify(cleanProgress(a)) === JSON.stringify(cleanProgress(b));
}
