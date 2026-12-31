/**
 * One floor of a building (building.js), put together from rooms, doors, walls and things. You give rooms, doors and
 * walls in real metres, as on a ground plan or in the land register; everything becomes `scale` times larger, because
 * people in the game are larger than life too. The walls come by themselves: around every room, and one between two
 * neighbours. Things (furniture.js, folk.js) are placed in metres of the game, measured from the corner of a room.
 *
 * It is drawn as if you look from the south: of a wall that runs from left to right you see the front, FACE high.
 */

const CELL = 2; // metres: what stands in the way is kept per square of this size
const SAME = 0.02; // metres: closer than this is the same place
export const FACE = 1.15; // how much you see of the front of a wall
export const THICK = { fence: 0.14, rail: 0.14, low: 0.3, glass: 0.16, wall: 0.3, outer: 0.55 };
const RANK = Object.keys(THICK); // where two rooms disagree about the wall between them, the strongest wins

const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export function inRing(ring, x, y) {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) within = !within;
  }
  return within;
}

const distanceToLine = (x, y, x0, y0, x1, y1) => {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - x0 - t * dx, y - y0 - t * dy);
};

export class Floor {
  /**
   * look: { name: 'begane grond', short: 'BG' (in the lift), scale, width and height (real metres), origin: how far the
   * corner of the picture is from the (0, 0) of your plan, wallpaper, brick, trim (window frames), ground: the surface
   * around the building, groundColors }
   */
  constructor(look) {
    this.scale = 1;
    this.origin = [0, 0];
    this.wallpaper = '#f4ead8';
    this.brick = '#a8583f';
    this.trim = '#ffffff';
    this.ground = 'grass';
    Object.assign(this, look);
    this.width = look.width * this.scale;
    this.height = look.height * this.scale;
    this.rooms = [];
    this.doors = [];
    this.loose = []; // walls that do not come from a room
    this.things = [];
    this.people = [];
    this.walls = null; // made by finish()
  }

  /** From real metres on the plan to metres of the game */
  at(x, y) {
    return [(x + this.origin[0]) * this.scale, (y + this.origin[1]) * this.scale];
  }

  /**
   * A room from corner (x0, y0) to (x1, y1). look: { surface, colors (surfaces.js), wall: colour of the wallpaper,
   * outdoor, edges: { n, e, s, w, all }: a kind of wall (THICK) or false for none, sign: false for no name at the
   * door, windows: false, dark: 0 to 1, water, and anything else that a building wants to remember }
   */
  room(name, x0, y0, x1, y1, look = {}) {
    const [x, y] = this.at(x0, y0);
    return this.keepRoom({ name, x, y, w: (x1 - x0) * this.scale, h: (y1 - y0) * this.scale, surface: 'lino', ...look });
  }

  /** A room of any shape: corners [x, y] in real metres. It has no walls of its own; see wall() */
  shape(name, corners, look = {}) {
    const poly = corners.map(([x, y]) => this.at(x, y));
    const xs = poly.map((p) => p[0]);
    const ys = poly.map((p) => p[1]);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return this.keepRoom({ name, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, poly, surface: 'lino', ...look });
  }

  keepRoom(r) {
    Object.assign(r, { cx: r.x + r.w / 2, cy: r.y + r.h / 2, right: r.x + r.w, bottom: r.y + r.h, floor: this });
    this.rooms.push(r);
    return r;
  }

  /**
   * An opening in a wall, with its middle at (x, y) in real metres. dir: 'h' in a wall from left to right, 'v' in one
   * from top to bottom; width in metres of the game. look: { kind: 'door', 'double', 'slide', 'glass' or 'open' (no
   * door in it), color, locked }
   */
  door(x, y, dir, width = 1.8, look = {}) {
    const [u, v] = this.at(x, y);
    const d = { x: u, y: v, dir, w: width, kind: 'door', color: '#c98a4b', open: 0, ...look };
    this.doors.push(d);
    return d;
  }

  passage(x, y, dir, width) {
    return this.door(x, y, dir, width, { kind: 'open' });
  }

  /** A wall of its own, in real metres; slanted ones too */
  wall(x0, y0, x1, y1, look = 'wall') {
    const [a, b] = this.at(x0, y0);
    const [c, d] = this.at(x1, y1);
    this.loose.push({ x0: a, y0: b, x1: c, y1: d, look });
  }

  /**
   * Things that stand on this floor. A thing: { x, y (its middle), a (turned, radians), box: [w, h] or r: what you
   * cannot walk through, reach: how far around (x, y) it is drawn, layer: 'floor', 'wall', 'stuff' or 'top',
   * paint(ctx): the picture that stays the same, draw(ctx, building): what moves, over(ctx, building): the same, but
   * above the people, far(ctx): what more you see of it from a floor upstairs, update(dt, building), spot: { r, icon, label, run(building, thing), when(building) } }
   */
  add(...things) {
    for (const t of things.flat(3)) {
      if (!t) continue;
      t.a ||= 0;
      t.layer ||= 'stuff';
      t.reach ||= (t.box ? Math.hypot(...t.box) / 2 : t.r || 1) + 0.7;
      this.things.push(t);
    }
    return things.length === 1 ? things[0] : things;
  }

  /** Something on the wall at the top of a room, u metres from its left side; paint gets (0, 0) at the top of the wall */
  hang(room, u, width, paint, more = {}) {
    const x = room.x + (u < 0 ? room.w + u : u);
    return this.add({ x, y: room.y + 0.15, layer: 'wall', wide: width, reach: width / 2 + FACE, paint, ...more });
  }

  greet(...people) {
    for (const p of people.flat(3)) if (p) this.people.push(p);
    return people[0];
  }

  // ---------- Putting it together ----------

  /** Makes the walls and sorts out what is in the way. Afterwards you cannot add rooms or doors any more */
  finish() {
    if (this.walls) return this;
    const lines = new Map();
    for (const r of this.rooms) {
      if (r.poly) continue;
      const sides = { n: ['h', r.y, r.x, r.right], s: ['h', r.bottom, r.x, r.right], w: ['v', r.x, r.y, r.bottom], e: ['v', r.right, r.y, r.bottom] };
      for (const [side, [dir, at, from, to]] of Object.entries(sides)) {
        const look = r.edges?.[side] ?? r.edges?.all ?? (r.outdoor ? null : 'wall');
        if (!look) continue;
        const key = dir + at.toFixed(1);
        if (!lines.has(key)) lines.set(key, { dir, at, parts: [] });
        lines.get(key).parts.push({ from, to, look });
      }
    }
    this.walls = [];
    for (const line of lines.values()) this.layWall(line);
    for (const w of this.loose) this.addLoose(w);
    this.sortOut();
    return this;
  }

  /** The walls along one line: joined where rooms meet, open where the doors are */
  layWall({ dir, at, parts }) {
    const flat = dir === 'h';
    const holes = this.doors.filter((d) => d.dir === dir && Math.abs((flat ? d.y : d.x) - at) < 0.2)
      .map((d) => (flat ? [d.x - d.w / 2, d.x + d.w / 2] : [d.y - d.w / 2, d.y + d.w / 2]));
    const cuts = [...parts.flatMap((p) => [p.from, p.to]), ...holes.flat()];
    const [least, most] = [Math.min(...cuts), Math.max(...cuts)];
    for (const r of this.rooms) {
      if (r.poly || !(flat ? [r.y, r.bottom] : [r.x, r.right]).some((v) => Math.abs(v - at) < SAME)) continue;
      cuts.push(...(flat ? [r.x, r.right] : [r.y, r.bottom]).filter((v) => v > least && v < most));
    }
    cuts.sort((a, b) => a - b);
    let last = null;
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [from, to] = [cuts[i], cuts[i + 1]];
      if (to - from < SAME) continue;
      const mid = (from + to) / 2;
      const here = holes.some(([a, b]) => mid > a && mid < b) ? [] : parts.filter((p) => p.from < mid && p.to > mid);
      if (!here.length) {
        last = null;
        continue;
      }
      const wall = this.between(dir, at, from, to, here.map((p) => p.look).sort((a, b) => RANK.indexOf(b) - RANK.indexOf(a))[0]);
      if (last && last.look === wall.look && last.before === wall.before && last.after === wall.after && from - last.to < SAME) {
        last.to = to;
        last.endsAtDoor = holes.some((h) => h.some((v) => Math.abs(v - to) < SAME));
        continue;
      }
      wall.startsAtDoor = holes.some((h) => h.some((v) => Math.abs(v - from) < SAME));
      wall.endsAtDoor = holes.some((h) => h.some((v) => Math.abs(v - to) < SAME));
      this.walls.push(wall);
      last = wall;
    }
  }

  /** A straight piece of wall, with the rooms before it (north or west) and after it (south or east) */
  between(dir, at, from, to, look) {
    const mid = (from + to) / 2;
    const [before, after] = [-0.25, 0.25].map((d) => (dir === 'h' ? this.roomAt(mid, at + d) : this.roomAt(at + d, mid)));
    if (look === 'wall' && (!before || !after || before.outdoor || after.outdoor)) look = 'outer';
    return { dir, at, from, to, look, before, after, t: THICK[look] };
  }

  addLoose({ x0, y0, x1, y1, look }) {
    if (Math.abs(y1 - y0) < SAME) this.walls.push(this.between('h', y0, Math.min(x0, x1), Math.max(x0, x1), look));
    else if (Math.abs(x1 - x0) < SAME) this.walls.push(this.between('v', x0, Math.min(y0, y1), Math.max(y0, y1), look));
    else this.walls.push({ dir: 'slant', x0, y0, x1, y1, look, t: THICK[look] });
  }

  sortOut() {
    this.grid = new Map();
    this.roomGrid = new Map();
    const put = (grid, box, what) => {
      for (let i = Math.floor(box.x0 / CELL); i <= Math.floor(box.x1 / CELL); i++) {
        for (let j = Math.floor(box.y0 / CELL); j <= Math.floor(box.y1 / CELL); j++) {
          const key = i * 4096 + j;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(what);
        }
      }
    };
    for (const r of this.rooms) put(this.roomGrid, { x0: r.x, y0: r.y, x1: r.right, y1: r.bottom }, r);
    for (const w of this.walls) {
      const hit = wallBox(w);
      put(this.grid, hit, hit);
    }
    for (const t of this.things) for (const hit of thingBoxes(t)) put(this.grid, hit, hit);
  }

  // ---------- Asking about it ----------

  /** The room at a place: of rooms on top of each other the last one */
  roomAt(x, y) {
    const list = this.roomGrid ? this.roomGrid.get(Math.floor(x / CELL) * 4096 + Math.floor(y / CELL)) : this.rooms;
    if (list) {
      for (let i = list.length - 1; i >= 0; i--) {
        const r = list[i];
        if (inRect(r, x, y) && (!r.poly || inRing(r.poly, x, y))) return r;
      }
    }
    return null;
  }

  /** Can you not stand here? */
  solid(x, y) {
    if (!this.roomAt(x, y)) return true;
    const list = this.grid.get(Math.floor(x / CELL) * 4096 + Math.floor(y / CELL));
    if (list) for (const h of list) if (x > h.x0 && x < h.x1 && y > h.y0 && y < h.y1 && (!h.test || h.test(x, y))) return true;
    return false;
  }

  find(name) {
    return this.rooms.find((r) => r.name === name);
  }
}

/** The box around a piece of wall; it runs on around a corner, but not into a door */
export function wallBox(w, more = 0) {
  const half = w.t / 2 + more;
  if (w.dir === 'slant') {
    return {
      x0: Math.min(w.x0, w.x1) - half, y0: Math.min(w.y0, w.y1) - half, x1: Math.max(w.x0, w.x1) + half, y1: Math.max(w.y0, w.y1) + half,
      test: (x, y) => distanceToLine(x, y, w.x0, w.y0, w.x1, w.y1) < half
    };
  }
  const from = w.from - (w.startsAtDoor ? more : half);
  const to = w.to + (w.endsAtDoor ? more : half);
  return w.dir === 'h' ? { x0: from, y0: w.at - half, x1: to, y1: w.at + half } : { x0: w.at - half, y0: from, x1: w.at + half, y1: to };
}

function thingBoxes(t) {
  if (t.boxes) return t.boxes.map(([dx, dy, w, h]) => ({ x0: t.x + dx, y0: t.y + dy, x1: t.x + dx + w, y1: t.y + dy + h }));
  if (t.r) return [{ x0: t.x - t.r, y0: t.y - t.r, x1: t.x + t.r, y1: t.y + t.r, test: (x, y) => Math.hypot(x - t.x, y - t.y) < t.r }];
  if (!t.box) return [];
  const [w, h] = t.box;
  const c = Math.cos(t.a);
  const s = Math.sin(t.a);
  const hw = (Math.abs(c) * w + Math.abs(s) * h) / 2;
  const hh = (Math.abs(s) * w + Math.abs(c) * h) / 2;
  const box = { x0: t.x - hw, y0: t.y - hh, x1: t.x + hw, y1: t.y + hh };
  if (Math.abs(c * s) > 0.01) {
    box.test = (x, y) => Math.abs((x - t.x) * c + (y - t.y) * s) < w / 2 && Math.abs((y - t.y) * c - (x - t.x) * s) < h / 2;
  }
  return [box];
}
