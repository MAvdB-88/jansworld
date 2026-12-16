/**
 * Coloured dragons to collect, hidden all over Gouda. Every player finds them in the same places: they are
 * placed on the roads with a fixed random seed. A dragon's colour says what it is worth. Dragons also come
 * from stars: every star earned in a mission or sprint is worth one dragon. Dragons pay for the cars in the
 * garage.
 *
 * Found dragons are kept in progress.dragons as ids like "red-7": the colour is in the id, so the worth
 * of a saved dragon is known without the map.
 */

export const KINDS = {
  green: { value: 1, name: 'groene', body: '#46b84f', dark: '#257a2e', belly: '#c6f2a4' },
  blue: { value: 2, name: 'blauwe', body: '#3586e8', dark: '#1d4f9a', belly: '#b9dcff' },
  red: { value: 3, name: 'rode', body: '#e8443a', dark: '#982019', belly: '#ffc4a8' },
  gold: { value: 5, name: 'gouden', body: '#f5c22e', dark: '#a8780a', belly: '#fff1b0' },
  rainbow: { value: 10, name: 'regenboog', body: '#b05ce8', dark: '#5b2a8a', belly: '#ffffff', rainbow: true }
};

const COUNT = 45;
const SPACING = 220; // metres between dragons, at least
const EDGE_MARGIN = 250; // keep away from the edge of the map
const PICKUP = 5.5; // metres
const SIZE = 8; // metres from wing tip to tail
const SEED = 20261216;
// Small paths are better hiding places: the dragons there are worth more
const HIDDEN = new Set(['footway', 'path', 'cycleway', 'track', 'pedestrian', 'bridleway']);
const SKIP = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link', 'steps']);

/** Worth of a found dragon from its id, e.g. "red-7" is worth 3 */
export function dragonValue(id) {
  return KINDS[String(id).split('-')[0]]?.value || 0;
}

/** Dragons from stars, found on the map, and in all */
export function dragonCount(progress) {
  const fromStars = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  const found = (progress.dragons || []).reduce((a, id) => a + dragonValue(id), 0);
  return { fromStars, found, total: fromStars + found };
}

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickKind(rnd, hidden) {
  const r = rnd();
  if (hidden) return r < 0.25 ? 'green' : r < 0.5 ? 'blue' : r < 0.75 ? 'red' : r < 0.95 ? 'gold' : 'rainbow';
  return r < 0.5 ? 'green' : r < 0.78 ? 'blue' : r < 0.93 ? 'red' : 'gold';
}

/** The dragons' places: always the same for the same map */
function placeDragons(map) {
  const rnd = random(SEED);
  const b = map.bounds;
  const edges = map.edges.filter((e) => e.len > 15 && e.road.bikeOK && !SKIP.has(e.road.kind) &&
    e.pts[0] > b.minX + EDGE_MARGIN && e.pts[0] < b.maxX - EDGE_MARGIN &&
    e.pts[1] > b.minY + EDGE_MARGIN && e.pts[1] < b.maxY - EDGE_MARGIN);
  const total = edges.reduce((a, e) => a + e.len, 0);
  const spots = [];
  const counts = {};
  for (let attempt = 0; attempt < 4000 && spots.length < COUNT; attempt++) {
    // A random point along all roads together, so busy parts of town do not get more than their share
    let r = rnd() * total;
    let edge = edges[edges.length - 1];
    for (const e of edges) {
      r -= e.len;
      if (r <= 0) {
        edge = e;
        break;
      }
    }
    const p = map.pointAt(edge, edge.len * (0.2 + rnd() * 0.6));
    if (spots.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < SPACING)) continue;
    const kind = pickKind(rnd, HIDDEN.has(edge.road.kind));
    counts[kind] = (counts[kind] || 0) + 1;
    spots.push({ id: `${kind}-${counts[kind]}`, kind, x: p.x, y: p.y, phase: rnd() * Math.PI * 2 });
  }
  return spots;
}

/** A cute dragon seen from the side, drawn once per colour into a small canvas */
function makeSprite(kind) {
  const k = KINDS[kind];
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  g.scale(2, 2);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = '#2a2230';
  g.lineWidth = 2.2;
  let body = k.body;
  if (k.rainbow) {
    body = g.createLinearGradient(8, 10, 56, 56);
    ['#ff4b4b', '#ffa531', '#ffe14a', '#4fd65a', '#3d9bff', '#a45cff'].forEach((col, i) => body.addColorStop(i / 5, col));
  }
  const shape = (draw, fill) => {
    g.beginPath();
    draw();
    g.fillStyle = fill;
    g.fill();
    g.stroke();
  };
  // Tail with an arrow tip
  shape(() => {
    g.moveTo(20, 42);
    g.quadraticCurveTo(6, 46, 5, 34);
    g.lineTo(1, 30);
    g.lineTo(9, 29);
    g.quadraticCurveTo(12, 38, 22, 36);
    g.closePath();
  }, body);
  // Back wing
  shape(() => {
    g.moveTo(26, 30);
    g.quadraticCurveTo(20, 8, 10, 6);
    g.quadraticCurveTo(18, 16, 16, 22);
    g.quadraticCurveTo(24, 22, 34, 30);
    g.closePath();
  }, k.dark);
  // Legs
  shape(() => g.ellipse(22, 50, 4, 5, 0, 0, Math.PI * 2), k.dark);
  shape(() => g.ellipse(36, 50, 4, 5, 0, 0, Math.PI * 2), k.dark);
  // Body and belly
  shape(() => g.ellipse(29, 39, 15, 11, -0.15, 0, Math.PI * 2), body);
  g.beginPath();
  g.ellipse(32, 43, 9, 6, -0.15, 0, Math.PI * 2);
  g.fillStyle = k.belly;
  g.fill();
  // Spikes on the back
  for (const [x, y] of [[18, 30], [24, 27], [30, 26]]) {
    shape(() => {
      g.moveTo(x - 3, y + 2);
      g.lineTo(x, y - 4);
      g.lineTo(x + 3, y + 2);
      g.closePath();
    }, k.belly);
  }
  // Front wing
  shape(() => {
    g.moveTo(28, 32);
    g.quadraticCurveTo(30, 6, 20, 2);
    g.quadraticCurveTo(28, 14, 22, 20);
    g.quadraticCurveTo(32, 18, 38, 30);
    g.closePath();
  }, k.dark);
  // Neck and head with horns
  shape(() => {
    g.moveTo(37, 37);
    g.quadraticCurveTo(42, 30, 42, 24);
    g.lineTo(48, 26);
    g.quadraticCurveTo(46, 34, 42, 41);
    g.closePath();
  }, body);
  shape(() => {
    g.moveTo(41, 14);
    g.lineTo(39, 6);
    g.lineTo(45, 12);
    g.closePath();
  }, k.belly);
  shape(() => {
    g.moveTo(46, 13);
    g.lineTo(47, 5);
    g.lineTo(50, 13);
    g.closePath();
  }, k.belly);
  shape(() => g.ellipse(46, 20, 9, 8, 0, 0, Math.PI * 2), body);
  shape(() => g.ellipse(54, 23, 7, 5, 0.1, 0, Math.PI * 2), body);
  // Eye, nostril and smile
  g.beginPath();
  g.arc(46, 18, 3.6, 0, Math.PI * 2);
  g.fillStyle = '#fff';
  g.fill();
  g.lineWidth = 1.4;
  g.stroke();
  g.beginPath();
  g.arc(47, 18.5, 1.8, 0, Math.PI * 2);
  g.fillStyle = '#2a2230';
  g.fill();
  g.beginPath();
  g.arc(57, 21.5, 0.9, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(51, 26);
  g.quadraticCurveTo(55, 28.5, 59, 25.5);
  g.lineWidth = 1.3;
  g.stroke();
  // Pink cheek
  g.beginPath();
  g.arc(50, 22, 2, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,120,150,0.6)';
  g.fill();
  return c;
}

export class Dragons {
  constructor(map, progress) {
    this.progress = progress;
    this.spots = placeDragons(map);
    this.sprites = {};
    for (const kind of Object.keys(KINDS)) this.sprites[kind] = makeSprite(kind);
    this.pops = []; // dragons just caught: a short animation
  }

  get found() {
    return new Set(this.progress.dragons);
  }

  /** How many of each colour there are, and how many of them are found */
  book() {
    const found = this.found;
    const book = {};
    for (const kind of Object.keys(KINDS)) book[kind] = { found: 0, total: 0 };
    for (const s of this.spots) {
      book[s.kind].total++;
      if (found.has(s.id)) book[s.kind].found++;
    }
    return book;
  }

  /** Picks up a dragon the player touches; returns its spot, or null */
  update(dt, player) {
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < 1.2);
    const reach = PICKUP + (player.isBike ? 0 : player.spec.length / 3);
    for (const s of this.spots) {
      if (Math.abs(s.x - player.x) > reach || Math.abs(s.y - player.y) > reach) continue;
      if (Math.hypot(s.x - player.x, s.y - player.y) > reach) continue;
      if (this.progress.dragons.includes(s.id)) continue;
      this.progress.dragons.push(s.id);
      this.pops.push({ spot: s, t: 0 });
      return s;
    }
    return null;
  }

  /** Draws the dragons in view, upright when the map is turned (angle is the map's turn) */
  draw(ctx, view, time, angle) {
    const found = this.found;
    // lift: metres up the screen, label: text above the dragon
    const sprite = (s, scale, alpha, lift = 0, label = '') => {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(-angle);
      ctx.translate(0, -lift);
      ctx.globalAlpha = alpha;
      const bob = Math.sin(time * 3 + s.phase) * 0.35;
      // Shadow and a soft glow in the dragon's colour
      ctx.beginPath();
      ctx.ellipse(0, SIZE * 0.42 + lift, SIZE * 0.32 * scale, SIZE * 0.1 * scale, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, bob, SIZE * 0.62 * scale * (1 + Math.sin(time * 4 + s.phase) * 0.06), 0, Math.PI * 2);
      ctx.fillStyle = KINDS[s.kind].body;
      ctx.globalAlpha = alpha * 0.28;
      ctx.fill();
      ctx.globalAlpha = alpha;
      if (label) {
        ctx.font = 'bold 4px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 0.5;
        ctx.strokeStyle = '#2a2230';
        ctx.strokeText(label, 0, -SIZE * scale * 0.75);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, 0, -SIZE * scale * 0.75);
      }
      const w = SIZE * scale;
      // Facing left or right, and flapping a little
      ctx.scale(Math.sin(s.phase) > 0 ? 1 : -1, 1 + Math.sin(time * 6 + s.phase) * 0.04);
      ctx.drawImage(this.sprites[s.kind], -w / 2, -w / 2 + bob, w, w);
      ctx.restore();
    };
    for (const s of this.spots) {
      if (found.has(s.id)) continue;
      if (s.x < view.minX - SIZE || s.x > view.maxX + SIZE || s.y < view.minY - SIZE || s.y > view.maxY + SIZE) continue;
      sprite(s, 1, 1);
    }
    // Caught: the dragon grows, flies up and fades, with its worth above it
    for (const p of this.pops) {
      const k = p.t / 1.2;
      sprite(p.spot, 1 + k * 0.8, 1 - k, k * 6, `+${KINDS[p.spot.kind].value}`);
    }
  }

  /** Coloured dots on the minimap for dragons close by; toMini turns world into screen positions */
  drawOnMinimap(ctx, toMini, cx, cy, radius, time) {
    const found = this.found;
    for (const s of this.spots) {
      if (found.has(s.id)) continue;
      const [x, y] = toMini(s.x, s.y);
      if (Math.hypot(x - cx, y - cy) > radius - 6) continue;
      const r = 4.5 + Math.sin(time * 5 + s.phase) * 1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = KINDS[s.kind].rainbow ? `hsl(${(time * 200) % 360}, 90%, 60%)` : KINDS[s.kind].body;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    }
  }
}
