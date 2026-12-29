/**
 * Crashes between vehicles. Both get pushed apart and knocked away, the lighter one the most: a bike bounces
 * off a car, a car hardly moves a bus. The momentum is shared with a little bounce, and a hit off the
 * middle sets the other vehicle spinning.
 *
 * Both sides are "bodies": { x, y, angle, length, width, radius, centres, mass, vx, vy, move(dx, dy),
 * push(dvx, dvy, spin) }; move returns false when a wall is in the way. Body a is a row of circles (radius,
 * at the offsets in centres along its length), body b a rectangle. Vehicle.body() and Traffic.body() make
 * them.
 */

const BOUNCE = 0.3;
const MAX_SPIN = 2.5; // rad/s

/** Offsets along the length for a row of circles of radius r that covers a vehicle */
export function circleRow(length, r) {
  const half = Math.max(0, length / 2 - r);
  const n = half > 0 ? Math.ceil((2 * half) / r) + 1 : 1;
  const row = [];
  for (let i = 0; i < n; i++) row.push(n === 1 ? 0 : -half + (2 * half * i) / (n - 1));
  return row;
}

/** Deepest overlap of a's circles with b's rectangle: normal (from b towards a), depth and contact point */
function contact(a, b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const ca = Math.cos(a.angle);
  const sa = Math.sin(a.angle);
  const hl = b.length / 2;
  const hw = b.width / 2;
  let best = null;
  for (const off of a.centres) {
    const px = a.x + ca * off;
    const py = a.y + sa * off;
    const lx = (px - b.x) * c + (py - b.y) * s;
    const ly = -(px - b.x) * s + (py - b.y) * c;
    const cx = Math.max(-hl, Math.min(hl, lx));
    const cy = Math.max(-hw, Math.min(hw, ly));
    const dx = lx - cx;
    const dy = ly - cy;
    const d = Math.hypot(dx, dy);
    if (d >= a.radius) continue;
    let nx;
    let ny;
    let depth;
    if (d > 1e-3) {
      nx = dx / d;
      ny = dy / d;
      depth = a.radius - d;
    } else {
      // Centre inside the other vehicle: out along the shortest side
      const ex = hl - Math.abs(lx);
      const ey = hw - Math.abs(ly);
      if (ex < ey) {
        nx = Math.sign(lx) || 1;
        ny = 0;
        depth = ex + a.radius;
      } else {
        nx = 0;
        ny = Math.sign(ly) || 1;
        depth = ey + a.radius;
      }
    }
    if (best && depth <= best.depth) continue;
    best = {
      nx: nx * c - ny * s, ny: nx * s + ny * c, depth,
      px: b.x + cx * c - cy * s, py: b.y + cx * s + cy * c
    };
  }
  return best;
}

/** Do a and b touch? (Without moving or pushing them) */
export function touching(a, b) {
  return !!contact(a, b);
}

/** How deep two rectangles { x, y, angle, length, width } are into each other (m); 0 or less: they are apart */
export function overlap(a, b) {
  let depth = Infinity;
  for (const angle of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const reach = (o) => {
      const u = Math.cos(o.angle) * c + Math.sin(o.angle) * s;
      const v = Math.cos(o.angle) * s - Math.sin(o.angle) * c;
      return (Math.abs(u) * o.length + Math.abs(v) * o.width) / 2;
    };
    depth = Math.min(depth, reach(a) + reach(b) - Math.abs((a.x - b.x) * c + (a.y - b.y) * s));
    if (depth <= 0) break;
  }
  return depth;
}

const inertia = (body) => (body.mass * (body.length * body.length + body.width * body.width)) / 12;
const clampSpin = (w) => Math.max(-MAX_SPIN, Math.min(MAX_SPIN, w));

/**
 * Collide a with b. Returns null when they do not touch, else { impact }: the speed (m/s) at which they
 * ran into each other, 0 when they only touched.
 */
export function collide(a, b) {
  const hit = contact(a, b);
  if (!hit) return null;
  const { nx, ny, depth } = hit;
  const invA = 1 / a.mass;
  const invB = 1 / b.mass;
  const inv = invA + invB;

  // Push apart, the lighter one the most; when one is against a wall, the other one moves all the way
  const shareA = invA / inv;
  if (!b.move(-nx * depth * (1 - shareA), -ny * depth * (1 - shareA))) a.move(nx * depth, ny * depth);
  else a.move(nx * depth * shareA, ny * depth * shareA);

  const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (vn >= 0) return { impact: 0 }; // already moving apart

  // Share the momentum, with a little bounce; a hit off the middle makes a vehicle spin
  const j = (-(1 + BOUNCE) * vn) / inv;
  const spinA = ((hit.px - a.x) * j * ny - (hit.py - a.y) * j * nx) / inertia(a);
  const spinB = (-(hit.px - b.x) * j * ny + (hit.py - b.y) * j * nx) / inertia(b);
  a.push(j * nx * invA, j * ny * invA, clampSpin(spinA));
  b.push(-j * nx * invB, -j * ny * invB, clampSpin(spinB));
  return { impact: -vn };
}
