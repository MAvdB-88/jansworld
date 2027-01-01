/**
 * Bridges, tunnels and gates through buildings on the screen. Whoever is under something is hidden from above: the
 * picture of the bridge, of the ground over the tunnel or of the roof goes over them again. Is the player there, then you
 * look through it: the town gets dark around a tunnel with its lamps on, and a bridge or roof over the road is like
 * glass. What is above what comes from levels.js (covers), and the pictures from tiles.js (VIEW in render.js).
 */

import { CHUNK, VIEW } from './render.js';
import { halfWidth, strip } from './levels.js';
import { INK, pointInRings, tracePath, traceRings } from './style.js';

const FADE = 0.25; // seconds until you look through something
const GLASS = 0.2; // how much you still see then of a bridge over the road
const DARK = 0.55; // how dark the town is around a tunnel
const SOON = 0.35; // seconds: what you will be under by then counts too
const AROUND = 12; // metres around the player: a bridge that close is like glass too, when you are under the one next to it
const SIGHT = 45; // metres of road that you see under a bridge
const ROADSIDE = 0.8; // ... with this many metres beside it
const APPROACH = 14; // metres before the start of a bridge or tunnel: whoever is there goes onto or into it
const STEP = 3; // metres between the points where we look what a road goes under
// Metres from the player where the pictures of what is under something are made
const PREPARE = { bridge: 110, tunnel: 110, gate: 40 };

const kindOf = (cover) => (cover.over < 0 ? 'tunnel' : cover.building ? 'gate' : 'bridge');
const viewOf = (kind) => (kind === 'tunnel' ? VIEW.TUNNEL : VIEW.GROUND);
const isIn = ({ minX, minY, maxX, maxY }, x, y) => x > minX && x < maxX && y > minY && y < maxY;
const touches = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
const isUnder = (cover, x, y) => isIn(cover.bbox, x, y) && cover.outline.some((polygon) => pointInRings([polygon], x, y));

export class Below {
  constructor(renderer, tiles) {
    this.renderer = renderer;
    this.tiles = tiles;
    this.open = { bridge: 0, gate: 0, tunnel: 0 }; // 0 to 1: how well you look through them
    this.veiled = false; // is the player under something that you cannot look through?
  }

  /** What there is to be under in a box */
  coversIn(box) {
    const { cols, buckets } = this.renderer;
    const { cx0, cx1, cy0, cy1 } = this.tiles.chunksIn(box.minX, box.minY, box.maxX, box.maxY);
    const found = new Set();
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        for (const cover of buckets.get(cy * cols + cx)?.covers || []) if (touches(cover.bbox, box)) found.add(cover);
      }
    }
    return [...found];
  }

  /**
   * More about a cover, worked out when someone comes near: { roads: that go under it, chunks: where, mouths: where you go
   * onto that bridge or into that tunnel, roofs: the buildings over a gate, as lists of rings }
   */
  partsOf(cover) {
    if (cover.parts) return cover.parts;
    const { renderer } = this;
    const { bbox, road } = cover;
    const roads = new Set();
    const chunks = new Set();
    const follow = (r, isThere) => {
      const { pts } = r;
      for (let i = 2; i < pts.length; i += 2) {
        const [dx, dy] = [pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]];
        const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / STEP));
        for (let k = 0; k <= n; k++) {
          const [x, y] = [pts[i - 2] + (dx * k) / n, pts[i - 1] + (dy * k) / n];
          if (!isThere(x, y)) continue;
          roads.add(r);
          // (The edges of the road can be in the next picture)
          const w = r.width / 2 + 3;
          for (const [u, v] of [[-w, -w], [w, -w], [-w, w], [w, w]]) {
            const chunk = renderer.chunkAt(x + u, y + v);
            if (chunk >= 0) chunks.add(chunk);
          }
        }
      }
    };
    let roofs = [];
    if (cover.over < 0 || cover.building) follow(road, () => true);
    else for (const other of this.around(bbox, 'roads')) if (!other.level && touches(other.bbox, bbox)) follow(other, (x, y) => isUnder(cover, x, y));
    if (cover.building) roofs = [...this.around(bbox, 'buildings')].filter((bld) => touches(bld.bbox, road.bbox)).map((bld) => bld.rings);
    const mouths = road && !cover.building ? renderer.levels.mouths.filter((m) => m.road === road && !m.side) : [];
    return (cover.parts = { roads: [...roads], chunks: [...chunks], mouths, roofs });
  }

  /** The things of a kind (a list in the buckets of render.js) in a box */
  around(box, list) {
    const { cols, buckets } = this.renderer;
    const { cx0, cx1, cy0, cy1 } = this.tiles.chunksIn(box.minX, box.minY, box.maxX, box.maxY);
    const found = new Set();
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) for (const item of buckets.get(cy * cols + cx)?.[list] || []) found.add(item);
    }
    return found;
  }

  /** Has the pictures made of what the player may look through soon; ahead: where that is in a few seconds */
  prepare(player, ahead) {
    const most = Math.max(...Object.values(PREPARE));
    const places = [player, ahead];
    const box = { minX: Math.min(player.x, ahead.x) - most, minY: Math.min(player.y, ahead.y) - most, maxX: Math.max(player.x, ahead.x) + most, maxY: Math.max(player.y, ahead.y) + most };
    const wanted = new Map();
    for (const cover of this.coversIn(box)) {
      if (cover.over > 0) continue;
      const kind = kindOf(cover);
      const view = viewOf(kind);
      for (const key of this.partsOf(cover).chunks) {
        const o = this.renderer.chunkOrigin(key);
        const far = Math.min(...places.map(({ x, y }) => Math.hypot(Math.max(o.x - x, 0, x - o.x - CHUNK), Math.max(o.y - y, 0, y - o.y - CHUNK))));
        if (far > PREPARE[kind]) continue;
        const name = `${key},${view}`;
        if (!(wanted.get(name)?.far <= far)) wanted.set(name, { key, view, far });
      }
    }
    this.tiles.prepare([...wanted.values()].sort((a, b) => a.far - b.far));
  }

  /** Is someone ({ x, y, level }) just before the start of the bridge or tunnel of this cover, or just out of it? */
  isAtStart(cover, { x, y }) {
    return this.partsOf(cover).mouths.some((m) => {
      const [u, v] = [(x - m.x) * m.dx + (y - m.y) * m.dy, (y - m.y) * m.dx - (x - m.x) * m.dy];
      return u > -APPROACH && u < 1 && v > -m.left - 0.5 && v < m.right + 0.5;
    });
  }

  /** The things that someone ({ x, y, level }) is under, or close to */
  over(covers, who) {
    const level = who.level || 0;
    const found = [];
    for (const cover of covers) {
      if (!isIn(cover.bbox, who.x, who.y)) continue;
      const atStart = !level && cover.over < 1 && !cover.building && !!cover.road && this.isAtStart(cover, who);
      if (atStart && cover.over === 0) return []; // about to go over it, or just down from it
      if (cover.over >= level || atStart) found.push(cover);
    }
    return found;
  }

  /** Draws those who are under something, right after the map; actors(shown) draws those for whom shown({ x, y, level }) is true */
  drawUnder(ctx, view, actors) {
    this.covers = this.coversIn(view);
    if (!this.covers.length) return;
    const hiding = new Set();
    actors((who) => {
      const found = this.over(this.covers, who);
      for (const cover of found) hiding.add(cover);
      return found.length > 0;
    });
    // The map over them again
    const covers = [...hiding];
    for (const isGate of [false, true]) {
      const some = covers.filter((cover) => !!cover.building === isGate);
      if (!some.length) continue;
      ctx.save();
      this.clipTo(ctx, some, isGate);
      this.tiles.drawPart(ctx, this.boxOf(some, view), VIEW.ABOVE);
      ctx.restore();
    }
  }

  /**
   * Draws everyone else, and what the player is under. player: null when nothing is over them (in the air) or when we do not
   * look through it (on the water). Draw the player after this. actors(shown, true): on the picture of what is under something
   */
  drawRest(ctx, view, dt, player, actors) {
    actors((who) => !this.covers.length || !this.over(this.covers, who).length);
    this.veiled = false;
    const kinds = player && this.covers.length ? this.kindsOver(player) : new Set();
    for (const kind of Object.keys(this.open)) {
      const covers = this.open[kind] || kinds.has(kind) ? this.covers.filter((c) => c.over < 1 && kindOf(c) === kind && player && (kind === 'tunnel' || this.isClose(c, player))) : [];
      const chunks = new Set(covers.flatMap((c) => this.partsOf(c).chunks));
      const ready = covers.length && this.tiles.has([...chunks], viewOf(kind), view);
      const step = dt / FADE;
      this.open[kind] = covers.length ? Math.max(0, Math.min(1, this.open[kind] + (kinds.has(kind) && ready ? step : -step))) : 0;
      if (this.open[kind]) this.lookThrough(ctx, view, kind, covers, player, actors);
    }
  }

  /** What the player is under, or will be in a moment: a set of kinds */
  kindsOver(player) {
    const { renderer } = this;
    const { x, y, angle, speed = 0, level = 0 } = player;
    const half = (player.spec?.length || 1) / 2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const kinds = new Set();
    for (const d of [half + Math.max(0, speed) * SOON, 0, -half + Math.min(0, speed) * SOON]) {
      const [px, py] = [x + cos * d, y + sin * d];
      const there = d ? renderer.levelAfter(level, x, y, px, py) : level;
      if (there < 0) kinds.add('tunnel');
      for (const cover of this.covers) {
        if (cover.over < there || cover.over < 0 || !isUnder(cover, px, py) || (cover.building && !renderer.isUnder(0, px, py))) continue;
        if (there > 0) this.veiled ||= !d;
        else if (!there) kinds.add(kindOf(cover));
      }
    }
    return kinds;
  }

  isClose(cover, { x, y }) {
    if (!isIn({ minX: cover.bbox.minX - AROUND, minY: cover.bbox.minY - AROUND, maxX: cover.bbox.maxX + AROUND, maxY: cover.bbox.maxY + AROUND }, x, y)) return false;
    if (isUnder(cover, x, y)) return true;
    return cover.outline.some((pts) => {
      for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
        const [dx, dy] = [pts[i] - pts[j], pts[i + 1] - pts[j + 1]];
        const t = Math.max(0, Math.min(1, ((x - pts[j]) * dx + (y - pts[j + 1]) * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(x - pts[j] - dx * t, y - pts[j + 1] - dy * t) < AROUND) return true;
      }
      return false;
    });
  }

  /** The part of the view with these covers in it */
  boxOf(covers, view) {
    const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    for (const { bbox } of covers) {
      box.minX = Math.min(box.minX, bbox.minX);
      box.minY = Math.min(box.minY, bbox.minY);
      box.maxX = Math.max(box.maxX, bbox.maxX);
      box.maxY = Math.max(box.maxY, bbox.maxY);
    }
    return { minX: Math.max(view.minX, box.minX), minY: Math.max(view.minY, box.minY), maxX: Math.min(view.maxX, box.maxX), maxY: Math.min(view.maxY, box.maxY) };
  }

  /** From now on only within these bridges and tunnels, or (roofs) within the buildings over these gates */
  clipTo(ctx, covers, roofs) {
    if (roofs) {
      traceRings(ctx, [...new Set(covers.flatMap((cover) => this.partsOf(cover).roofs))].flat());
      ctx.clip('evenodd');
      return;
    }
    ctx.beginPath();
    for (const cover of covers) for (const polygon of cover.outline) tracePath(ctx, polygon, true);
    ctx.clip();
  }

  /** The picture of what is under these covers, with everyone there, and over that what is left of the covers themselves */
  lookThrough(ctx, view, kind, covers, player, actors) {
    const open = this.open[kind];
    const box = this.boxOf(covers, view);
    if (box.minX >= box.maxX || box.minY >= box.maxY) return;
    if (kind === 'tunnel') {
      ctx.fillStyle = `rgba(10, 10, 26, ${DARK * open})`;
      ctx.fillRect(view.minX - 1, view.minY - 1, view.maxX - view.minX + 2, view.maxY - view.minY + 2);
      // Its walls, not across the entrance
      ctx.save();
      ctx.globalAlpha = open;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (const { outline: [walls] } of covers) {
        tracePath(ctx, walls.slice(0, walls.length / 2), false);
        tracePath(ctx, walls.slice(walls.length / 2), false);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    this.clipTo(ctx, covers, kind === 'gate');
    if (kind !== 'tunnel') {
      // Only the roads that go under it
      ctx.beginPath();
      for (const road of new Set(covers.flatMap((cover) => this.partsOf(cover).roads))) {
        const { bbox } = road;
        if (player.x < bbox.minX - SIGHT || player.x > bbox.maxX + SIGHT || player.y < bbox.minY - SIGHT || player.y > bbox.maxY + SIGHT) continue;
        road.lane ||= kind === 'gate' ? road.outline[0] : strip(road.pts, halfWidth(road, -1) + ROADSIDE, halfWidth(road, 1) + ROADSIDE);
        tracePath(ctx, road.lane, true);
      }
      ctx.clip();
    }
    this.tiles.drawPart(ctx, box, viewOf(kind));
    const level = kind === 'tunnel' ? -1 : 0;
    actors((who) => (level < 0 ? this.over(covers, who).length > 0 : !who.level && covers.some((cover) => isIn(cover.bbox, who.x, who.y))), true);
    const left = 1 - open * (kind === 'bridge' ? 1 - GLASS : 1);
    if (left > 0.01) {
      ctx.globalAlpha = left;
      this.tiles.drawPart(ctx, box, VIEW.ABOVE);
    }
    ctx.restore();
  }
}
