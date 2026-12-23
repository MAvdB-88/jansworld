// Finds the special buildings (hospital, schools, supermarkets, ...) in the OpenStreetMap data and decides
// where on the roof their emblem goes. Used by build-map.mjs; the emblems are drawn by
// src/goudaracer/emblems.js. All coordinates are decimetres.

// In order of importance: when two emblems would overlap, the later kind moves the most
export const PLACE_KINDS = ['hospital', 'pool', 'station', 'police', 'fire', 'church', 'cheese', 'townhall', 'museum',
  'theatre', 'cinema', 'windmill', 'library', 'school', 'garage', 'supermarket', 'pharmacy', 'doctor', 'dentist', 'vet', 'diy',
  'toys', 'bakery', 'icecream', 'cheeseshop'];

// Kinds that usually have a whole building: one big emblem in the middle of the roof, and their own roof colour.
// The others are often a shop in a larger block: a smaller emblem where the shop is.
const WHOLE = new Set(['hospital', 'pool', 'station', 'police', 'fire', 'church', 'cheese', 'townhall', 'museum',
  'theatre', 'cinema', 'windmill', 'library', 'school']);

// Between emblems on the same large roof (a phone shows about 600 across), and on a very large one
const EMBLEM_SPACING = 280;
const EMBLEM_SPACING_HUGE = 380;
const HUGE = 1000000; // 10,000 square metres

export function placeKind(tags) {
  if (!tags) return null;
  const is = (key, ...values) => (tags[key] || '').split(';').some((v) => values.includes(v.trim()));
  // Two Gouda landmarks with an emblem of their own
  if (tags.tourism === 'museum' && /Goudse Waag/.test(tags.name)) return 'cheese';
  if (tags.tourism === 'museum' && /Sint-Janskerk/.test(tags.name)) return 'church';
  if (is('amenity', 'hospital') || is('healthcare', 'hospital')) return 'hospital';
  if (is('leisure', 'water_park')) return 'pool';
  if (is('railway', 'station')) return 'station';
  if (is('amenity', 'police')) return 'police';
  if (is('amenity', 'fire_station')) return 'fire';
  if (is('amenity', 'townhall')) return 'townhall';
  if (is('tourism', 'museum')) return 'museum';
  if (is('amenity', 'theatre')) return 'theatre';
  if (is('amenity', 'cinema')) return 'cinema';
  if (is('man_made', 'windmill')) return 'windmill';
  if (is('amenity', 'library')) return 'library';
  if (is('amenity', 'school', 'college')) return 'school';
  // A shop with parts only is no garage
  if (is('shop', 'car', 'car_repair', 'tyres') && !/automaterialen/i.test(tags.name)) return 'garage';
  if (is('shop', 'supermarket')) return 'supermarket';
  if (is('amenity', 'pharmacy') || is('healthcare', 'pharmacy')) return 'pharmacy';
  if (is('amenity', 'doctors', 'clinic') || is('healthcare', 'doctor', 'clinic')) return 'doctor';
  if (is('amenity', 'dentist') || is('healthcare', 'dentist')) return 'dentist';
  if (is('amenity', 'veterinary')) return 'vet';
  if (is('shop', 'doityourself')) return 'diy';
  if (is('shop', 'toys')) return 'toys';
  if (is('shop', 'bakery')) return 'bakery';
  if (is('amenity', 'ice_cream')) return 'icecream';
  if (is('shop', 'cheese')) return 'cheeseshop';
  return null;
}

export function pointInRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const inRings = (p, rings) => rings.reduce((inside, r) => inside !== pointInRing(p, r), false);

function edgeDistance([x, y], rings) {
  let best = Infinity;
  for (const ring of rings) {
    for (let i = 1; i < ring.length; i++) {
      const [ax, ay] = ring[i - 1];
      const dx = ring[i][0] - ax;
      const dy = ring[i][1] - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
    }
  }
  return best;
}

/** Metres of roof (in dm) around a point; negative outside the building */
const clearance = (p, rings) => (inRings(p, rings) ? 1 : -1) * edgeDistance(p, rings);

function boxOf(ring) {
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** The point in box with the highest score, searched on a grid that is refined around the best point */
function bestPoint([x0, y0, x1, y1], score) {
  let best = null;
  for (let round = 0; round < 4; round++) {
    const N = 20;
    const stepX = (x1 - x0) / N;
    const stepY = (y1 - y0) / N;
    for (let i = 0; i <= N; i++) {
      for (let j = 0; j <= N; j++) {
        const p = [x0 + i * stepX, y0 + j * stepY];
        const s = score(p);
        if (!best || s > best.s) best = { p, s };
      }
    }
    [x0, y0, x1, y1] = [best.p[0] - stepX, best.p[1] - stepY, best.p[0] + stepX, best.p[1] + stepY];
  }
  return best.p;
}

export function ringArea(ring) {
  let a = 0;
  for (let i = 1; i < ring.length; i++) a += ring[i - 1][0] * ring[i][1] - ring[i][0] * ring[i - 1][1];
  return Math.abs(a) / 2;
}

/**
 * places: [{ kind, name, at: [x, y], ring? }] (ring: the outline of the grounds, for places mapped as an area)
 * buildings: [{ rings: [outer, ...courtyards], tags }], rings closed
 * Returns the emblems: [{ kind, name, x, y, r, building }], building only on the emblem that also colours the
 * roof, and -1 on the others.
 */
export function locatePlaces(places, buildings) {
  const info = buildings.map((b, index) => ({ index, ...b, box: boxOf(b.rings[0]), area: ringArea(b.rings[0]) }));
  const mainBuilding = (b) => !['roof', 'shed', 'garage', 'garages', 'parking', 'carport', 'hut', 'service'].includes(b.tags.building)
    && b.tags.amenity !== 'parking';
  const nearest = ([x, y], max, accept) => {
    let best = null;
    for (const b of info) {
      const boxDist = Math.hypot(Math.max(b.box[0] - x, 0, x - b.box[2]), Math.max(b.box[1] - y, 0, y - b.box[3]));
      if (boxDist > (best ? best.d : max) || !accept(b)) continue;
      const d = Math.max(0, -clearance([x, y], b.rings));
      if (d <= max && (!best || d < best.d)) best = { b, d };
    }
    return best?.b;
  };

  const found = [];
  for (const p of places) {
    let b;
    if (p.kind === 'station') {
      b = nearest(p.at, 1000, (o) => o.tags.building === 'train_station');
    } else if (p.ring) {
      // The largest building on the grounds
      const [x0, y0, x1, y1] = boxOf(p.ring);
      b = info.filter((o) => {
        if (!mainBuilding(o)) return false;
        if (o.box[2] < x0 || o.box[0] > x1 || o.box[3] < y0 || o.box[1] > y1) return false;
        const outline = o.rings[0];
        return outline.filter((q) => pointInRing(q, p.ring)).length > outline.length / 2;
      }).sort((o1, o2) => o2.area - o1.area)[0];
    }
    if (!b && p.kind !== 'station') b = nearest(p.at, WHOLE.has(p.kind) || p.kind === 'garage' ? 600 : 250, mainBuilding);
    // A station without a building has its emblem on the platforms; anything else needs a roof
    if (!b && p.kind !== 'station') continue;
    found.push({ ...p, b });
  }

  // The same place is often mapped twice, as a point and as an area: keep one, preferably with a name
  found.sort((p1, p2) => PLACE_KINDS.indexOf(p1.kind) - PLACE_KINDS.indexOf(p2.kind) || !!p2.name - !!p1.name);
  const kept = [];
  for (const p of found) {
    const same = kept.some((q) => {
      if (q.kind !== p.kind) return false;
      const d = Math.hypot(q.at[0] - p.at[0], q.at[1] - p.at[1]);
      return (q.name === p.name && d < 800) || (q.b && q.b === p.b && (WHOLE.has(p.kind) || d < 250));
    });
    if (!same) kept.push(p);
  }

  const out = kept.map((p) => {
    const whole = WHOLE.has(p.kind);
    const alone = kept.every((q) => q === p || q.b !== p.b);
    if (!p.b) return { ...p, x: p.at[0], y: p.at[1], r: 50 };
    const { rings, box } = p.b;
    const [maxR, minR] = whole ? [80, 30] : [p.kind === 'supermarket' || p.kind === 'garage' ? 42 : 30, 23];
    const at = whole && (alone || p.ring)
      ? bestPoint(box, (q) => clearance(q, rings))
      // Close to where the shop is, but on the roof
      : bestPoint([p.at[0] - 120, p.at[1] - 120, p.at[0] + 120, p.at[1] + 120],
        (q) => Math.min(clearance(q, rings), maxR) - 0.25 * Math.hypot(q[0] - p.at[0], q[1] - p.at[1]));
    const r = Math.max(minR, Math.min(maxR, clearance(at, rings) * 0.85));
    return { ...p, x: at[0], y: at[1], r };
  });

  // Push overlapping emblems apart; the more important one (earlier in the list) hardly moves
  for (let round = 0; round < 40; round++) {
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const c = out[j];
        const dx = c.x - a.x || 0.1;
        const dy = c.y - a.y;
        const d = Math.hypot(dx, dy);
        const gap = a.r + c.r + 4 - d;
        if (gap <= 0) continue;
        const share = a.kind === c.kind ? 0.5 : 0.2;
        a.x -= (dx / d) * gap * share;
        a.y -= (dy / d) * gap * share;
        c.x += (dx / d) * gap * (1 - share);
        c.y += (dy / d) * gap * (1 - share);
      }
    }
  }
  const owners = new Set();
  const all = out.map((p) => {
    // The roof gets the colour of the most important place: the one with its own grounds around the building, or
    // else one that does not share the building with shops
    const owns = p.b && WHOLE.has(p.kind) && !owners.has(p.b)
      && (p.ring || !kept.some((q) => q !== p && q.b === p.b && (q.ring || !WHOLE.has(q.kind))));
    if (owns) owners.add(p.b);
    return { kind: p.kind, name: p.name || '', x: Math.round(p.x), y: Math.round(p.y), r: Math.round(p.r), building: owns ? p.b.index : -1 };
  });

  // On a large building more of the same emblems, so there is one in sight from every side
  for (const p of all.filter((q) => q.building >= 0)) {
    const { rings, box, area } = info[p.building];
    const spots = [];
    for (let x = box[0]; x < box[2]; x += 25) {
      for (let y = box[1]; y < box[3]; y += 25) {
        const room = clearance([x, y], rings);
        if (room > 45) spots.push({ x, y, r: Math.min(p.r, 60, room * 0.85) });
      }
    }
    for (;;) {
      let best = null;
      for (const s of spots) {
        const d = Math.min(...all.map((q) => Math.hypot(q.x - s.x, q.y - s.y)));
        if (!best || d > best.d) best = { s, d };
      }
      if (!best || best.d < (area > HUGE ? EMBLEM_SPACING_HUGE : EMBLEM_SPACING)) break;
      all.push({ kind: p.kind, name: p.name, x: Math.round(best.s.x), y: Math.round(best.s.y), r: Math.round(best.s.r), building: -1 });
    }
  }
  return all;
}
