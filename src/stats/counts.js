/** Counts by name, as the statistics keep them: whole numbers from 1 up. Used by the API too, so no browser objects here */

const ID = /^[a-z0-9_-]{1,40}$/i;
const MAX_COUNTS = 400;
const MAX_VALUE = 1e10;

/** The valid counts in an object, sorted by name */
export function cleanCounts(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const id of Object.keys(o).sort().slice(0, MAX_COUNTS)) {
    const v = Math.round(Number(o[id]));
    if (ID.test(id) && v >= 1) out[id] = Math.min(MAX_VALUE, v);
  }
  return out;
}

/** Both together; pick chooses when both have a count: Math.max, or Math.min for best times */
export function mergeCounts(a, b, pick = Math.max) {
  const out = cleanCounts(a);
  for (const [id, v] of Object.entries(cleanCounts(b))) out[id] = id in out ? pick(out[id], v) : v;
  return cleanCounts(out);
}
