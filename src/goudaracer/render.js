/**
 * Draws the static map of Gouda in square chunks (canvas tiles), on demand, and keeps a coarse terrain
 * grid per chunk for collisions: what is road, water, or blocked (buildings, railway).
 */

import { F, SIDE } from './map.js';
import {
  INK, ROOF_DECK, GROUND_COLOR, AREA_COLOR, GREEN_AREAS, hash, tracePath, traceRings, pointInRings, makePatterns, drawBuilding,
  drawBuildingShadow, drawTree, drawTreeShadow, drawDuck, drawBikeSymbol, drawTurnArrow, drawNoEntrySign
} from './style.js';
import { noEntrySigns } from './oneway.js';
import { buildRoadShapes, offsetLine, shapeAt, shapeLine, shapePieces, traceBand } from './roadShape.js';

export const CHUNK = 80; // metres per chunk side
const PPM = 12; // texture pixels per metre
const TERRAIN_PPM = 2; // terrain cells per metre
const MAX_TILES = 32;
const TILE_BUDGET_MS = 6; // time per frame for drawing new map tiles
const MAX_TERRAIN = 400;

export const TERRAIN = { GROUND: 0, ROAD: 1, WATER: 2, BLOCKED: 3 };

// Draw order of roads, lowest first; major roads are drawn over minor ones at junctions
const ROAD_ORDER = ['steps', 'path', 'footway', 'bridleway', 'track', 'pedestrian', 'cycleway', 'service', 'busway',
  'living_street', 'residential', 'unclassified', 'tertiary_link', 'tertiary', 'secondary_link', 'secondary',
  'primary_link', 'primary', 'trunk_link', 'trunk', 'motorway_link', 'motorway'];
const CAR_ROAD_MIN = ROAD_ORDER.indexOf('service');

function roadFill(road) {
  switch (road.kind) {
    case 'cycleway': return '#dc5040';
    case 'footway': case 'path': case 'bridleway': return '#eadfc8';
    case 'steps': return '#cfc6b6';
    case 'track': return '#d2b47c';
    case 'pedestrian': return '#f0ddb4';
    default:
      if (road.flags & F.STONES) return road.kind === 'living_street' || road.kind === 'residential' || road.kind === 'service' ? '#c9876a' : '#a88676';
      return '#5f6573';
  }
}

export class MapRenderer {
  constructor(map) {
    this.map = map;
    const b = map.bounds;
    this.cols = Math.ceil((b.maxX - b.minX) / CHUNK);
    this.rows = Math.ceil((b.maxY - b.minY) / CHUNK);
    this.buckets = new Map();
    this.tiles = new Map();
    this.terrain = new Map();
    this.frame = 0;
    this.stats = { tiles: 0, ms: 0 }; // tile drawing time, for testing

    const add = (list, item, bbox) => {
      const cx0 = Math.max(0, Math.floor((bbox.minX - b.minX) / CHUNK));
      const cx1 = Math.min(this.cols - 1, Math.floor((bbox.maxX - b.minX) / CHUNK));
      const cy0 = Math.max(0, Math.floor((bbox.minY - b.minY) / CHUNK));
      const cy1 = Math.min(this.rows - 1, Math.floor((bbox.maxY - b.minY) / CHUNK));
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) this.bucket(cy * this.cols + cx)[list].push(item);
      }
    };
    const pointBox = (x, y, r) => ({ minX: x - r, maxX: x + r, minY: y - r, maxY: y + r });
    map.areas.forEach((a) => add('areas', a, a.bbox));
    map.lines.forEach((l) => add('lines', l, l.bbox));
    const roads = [...map.roads].sort((r1, r2) => ROAD_ORDER.indexOf(r1.kind) - ROAD_ORDER.indexOf(r2.kind));
    roads.forEach((r) => add('roads', r, r.bbox));
    const joints = buildRoadShapes(map, (r) => ROAD_ORDER.indexOf(r.kind) >= CAR_ROAD_MIN);
    joints.forEach((j) => add('joints', j, pointBox(j.x, j.y, j.r + 1)));
    // Where traffic stops on each road, as distances along the road, for the lane arrows
    this.stopsOn = new Map();
    for (const stop of map.stops) {
      const shape = stop.road.shape;
      if (!shape) continue;
      let best = 0;
      let bestDist = Infinity;
      for (let i = 0; i < shape.cum.length; i++) {
        const d = (shape.pts[i * 2] - stop.x) ** 2 + (shape.pts[i * 2 + 1] - stop.y) ** 2;
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
      if (!this.stopsOn.has(stop.road)) this.stopsOn.set(stop.road, []);
      this.stopsOn.get(stop.road).push({ fwd: stop.fwd, along: shape.cum[best] });
    }
    map.buildings.forEach((bld) => add('buildings', bld, bld.bbox));
    map.crossings.forEach((c) => add('crossings', c, pointBox(c.x, c.y, c.width)));
    map.stops.forEach((s) => add('stops', s, pointBox(s.x, s.y, 12)));
    noEntrySigns(map).forEach((s) => add('signs', s, pointBox(s.x, s.y, 1.5)));

    this.terrainCanvas = document.createElement('canvas');
    this.terrainCanvas.width = this.terrainCanvas.height = CHUNK * TERRAIN_PPM;
    this.terrainCtx = this.terrainCanvas.getContext('2d', { willReadFrequently: true });
  }

  bucket(key) {
    if (!this.buckets.has(key)) this.buckets.set(key, { areas: [], lines: [], roads: [], buildings: [], crossings: [], stops: [], joints: [], signs: [] });
    return this.buckets.get(key);
  }

  chunkOrigin(key) {
    const cx = key % this.cols;
    const cy = Math.floor(key / this.cols);
    return { x: this.map.bounds.minX + cx * CHUNK, y: this.map.bounds.minY + cy * CHUNK, cx, cy };
  }

  // ---------- Visible map ----------

  /**
   * Draws the visible part of the map; ctx is already transformed to world metres. ahead is where the player
   * will be in a few seconds: map tiles there are prepared in advance, a little each frame.
   */
  draw(ctx, view, ahead) {
    this.frame++;
    const started = performance.now();
    const b = this.map.bounds;
    const cx0 = Math.max(0, Math.floor((view.minX - b.minX) / CHUNK));
    const cx1 = Math.min(this.cols - 1, Math.floor((view.maxX - b.minX) / CHUNK));
    const cy0 = Math.max(0, Math.floor((view.minY - b.minY) / CHUNK));
    const cy1 = Math.min(this.rows - 1, Math.floor((view.maxY - b.minY) / CHUNK));

    ctx.fillStyle = '#2d4f2a';
    ctx.fillRect(view.minX, view.minY, view.maxX - view.minX, view.maxY - view.minY);

    // Missing tiles on screen: at least one per frame, more only while within the time budget
    let drawn = 0;
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const key = cy * this.cols + cx;
        let tile = this.tiles.get(key);
        if (!tile && (drawn === 0 || performance.now() - started < TILE_BUDGET_MS)) {
          tile = this.renderTile(key);
          drawn++;
        }
        const o = this.chunkOrigin(key);
        if (tile) {
          tile.used = this.frame;
          ctx.drawImage(tile.canvas, o.x, o.y, CHUNK + 0.06, CHUNK + 0.06);
        } else {
          ctx.fillStyle = GROUND_COLOR;
          ctx.fillRect(o.x, o.y, CHUNK, CHUNK);
        }
      }
    }

    // In quiet frames, prepare one tile just off screen, preferring the direction the player is heading
    if (drawn === 0 && performance.now() - started < TILE_BUDGET_MS / 2) {
      const cxMid = (view.minX + view.maxX) / 2;
      const cyMid = (view.minY + view.maxY) / 2;
      const target = ahead || { x: cxMid, y: cyMid };
      const shiftX = Math.max(-CHUNK, Math.min(CHUNK, target.x - cxMid));
      const shiftY = Math.max(-CHUNK, Math.min(CHUNK, target.y - cyMid));
      const px0 = Math.max(0, Math.floor((Math.min(view.minX, view.minX + shiftX) - CHUNK / 2 - b.minX) / CHUNK));
      const px1 = Math.min(this.cols - 1, Math.floor((Math.max(view.maxX, view.maxX + shiftX) + CHUNK / 2 - b.minX) / CHUNK));
      const py0 = Math.max(0, Math.floor((Math.min(view.minY, view.minY + shiftY) - CHUNK / 2 - b.minY) / CHUNK));
      const py1 = Math.min(this.rows - 1, Math.floor((Math.max(view.maxY, view.maxY + shiftY) + CHUNK / 2 - b.minY) / CHUNK));
      let best = -1;
      let bestDist = Infinity;
      for (let cy = py0; cy <= py1; cy++) {
        for (let cx = px0; cx <= px1; cx++) {
          const key = cy * this.cols + cx;
          if (this.tiles.has(key)) continue;
          const d = Math.abs(b.minX + (cx + 0.5) * CHUNK - target.x) + Math.abs(b.minY + (cy + 0.5) * CHUNK - target.y);
          if (d < bestDist) {
            bestDist = d;
            best = key;
          }
        }
      }
      if (best >= 0) this.renderTile(best);
    }
    // Tiles drawn off screen this frame count as used, so they are not evicted straight away
    this.evict(this.tiles, MAX_TILES, (t) => {
      t.canvas.width = t.canvas.height = 0; // frees the memory right away in Safari
    });
  }

  evict(cache, max, dispose) {
    if (cache.size <= max) return;
    const entries = [...cache.entries()].sort((a, b) => a[1].used - b[1].used);
    for (let i = 0; i < entries.length - max; i++) {
      dispose?.(entries[i][1]);
      cache.delete(entries[i][0]);
    }
  }

  renderTile(key) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = CHUNK * PPM;
    const ctx = canvas.getContext('2d');
    const o = this.chunkOrigin(key);
    ctx.setTransform(PPM, 0, 0, PPM, -o.x * PPM, -o.y * PPM);
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    const t0 = performance.now();
    this.paint(ctx, this.buckets.get(key), o);
    this.stats.tiles++;
    this.stats.ms += performance.now() - t0;
    const tile = { canvas, used: this.frame };
    this.tiles.set(key, tile);
    return tile;
  }

  paint(ctx, bucket, o) {
    const pat = this.patterns || (this.patterns = makePatterns(ctx));
    ctx.fillStyle = GROUND_COLOR;
    ctx.fillRect(o.x, o.y, CHUNK, CHUNK);
    ctx.fillStyle = pat.grass;
    ctx.fillRect(o.x, o.y, CHUNK, CHUNK);
    if (!bucket) return;
    const { areas, lines, roads, buildings, crossings, stops, joints, signs } = bucket;

    for (const a of areas) {
      if (a.type === 'bridge' || a.type === 'water') continue;
      this.fillArea(ctx, a, AREA_COLOR[a.type]);
      if (GREEN_AREAS.has(a.type)) {
        ctx.fillStyle = pat.grass;
        ctx.fill('evenodd');
      } else if (a.type === 'plaza' || a.type === 'platform') {
        ctx.fillStyle = pat.tiles;
        ctx.fill('evenodd');
      } else if (a.type === 'terrace') {
        ctx.fillStyle = pat.bricks;
        ctx.fill('evenodd');
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.4;
        ctx.stroke();
      }
      if (a.type === 'pitch' || a.type === 'playground' || a.type === 'parking') {
        ctx.strokeStyle = a.type === 'pitch' ? 'rgba(255,255,255,0.8)' : INK;
        ctx.lineWidth = a.type === 'pitch' ? 0.3 : 0.25;
        ctx.stroke();
      }
    }
    this.paintWater(ctx, areas, lines, pat);

    ctx.lineCap = 'butt';
    for (const l of lines) {
      if (l.type !== 'rail') continue;
      ctx.beginPath();
      tracePath(ctx, l.pts, false);
      ctx.strokeStyle = INK;
      ctx.lineWidth = l.width + 0.5;
      ctx.stroke();
      ctx.strokeStyle = '#b3a593';
      ctx.lineWidth = l.width;
      ctx.stroke();
      ctx.setLineDash([0.3, 0.5]);
      ctx.strokeStyle = '#7a5a40';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.setLineDash([]);
      for (const off of [-0.72, 0.72]) {
        ctx.beginPath();
        tracePath(ctx, offsetLine(l.pts, off), false);
        ctx.strokeStyle = '#555a66';
        ctx.lineWidth = 0.18;
        ctx.stroke();
      }
    }

    this.paintBuildings(ctx, buildings.filter((bld) => bld.style === ROOF_DECK));
    const ground = roads.filter((r) => !(r.flags & F.BRIDGE));
    this.paintRoads(ctx, ground, pat, joints.filter((j) => !(j.road.flags & F.BRIDGE)));
    this.paintCrossings(ctx, crossings);
    this.paintStopLines(ctx, stops, false);
    this.paintBuildings(ctx, buildings.filter((bld) => bld.style !== ROOF_DECK));
    for (const l of lines) if (l.type === 'slide') this.paintSlide(ctx, l);
    // Covered roads run under a large building: shown on top of it, so you can see where you drive
    const covered = roads.filter((r) => r.flags & F.COVERED && !(r.flags & F.BRIDGE));
    if (covered.length) this.paintRoads(ctx, covered, pat);
    for (const sign of signs) drawNoEntrySign(ctx, sign.x, sign.y, sign.dx, sign.dy);

    // Bridges go over water and buildings
    for (const a of areas) {
      if (a.type !== 'bridge') continue;
      this.fillArea(ctx, a, AREA_COLOR.bridge);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }
    const bridges = roads.filter((r) => r.flags & F.BRIDGE);
    if (bridges.length) {
      for (const r of bridges) {
        this.pave(ctx, r, this.totalWidth(r) - r.width + 1.4, INK);
        this.pave(ctx, r, this.totalWidth(r) - r.width + 0.8, '#d9d2c4');
      }
      this.paintRoads(ctx, bridges, pat, joints.filter((j) => j.road.flags & F.BRIDGE));
      this.paintCrossings(ctx, crossings);
      this.paintStopLines(ctx, stops, true);
    }
    this.paintNature(ctx, o);
  }

  paintWater(ctx, areas, lines, pat) {
    const shapes = [];
    for (const a of areas) {
      if (a.type !== 'water') continue;
      shapes.push(() => {
        ctx.beginPath();
        for (const ring of a.rings) tracePath(ctx, ring, true);
      });
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const waterLines = lines.filter((l) => l.type === 'water');
    // Dark bank, then water, then waves and a light shore line just inside the edge
    ctx.strokeStyle = INK;
    for (const draw of shapes) {
      draw();
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
    for (const l of waterLines) {
      ctx.beginPath();
      tracePath(ctx, l.pts, false);
      ctx.lineWidth = l.width + 0.7;
      ctx.stroke();
    }
    ctx.fillStyle = AREA_COLOR.water;
    ctx.strokeStyle = AREA_COLOR.water;
    for (const draw of shapes) {
      draw();
      ctx.fill('evenodd');
    }
    for (const l of waterLines) {
      ctx.beginPath();
      tracePath(ctx, l.pts, false);
      ctx.lineWidth = l.width;
      ctx.stroke();
    }
    for (const draw of shapes) {
      draw();
      ctx.save();
      ctx.clip('evenodd');
      ctx.fillStyle = pat.waves;
      ctx.fill('evenodd');
      ctx.strokeStyle = 'rgba(200,240,255,0.75)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
    ctx.lineCap = 'butt';
  }

  /** Trees in parks, woods and gardens, and ducks on the water, scattered the same way in every tile */
  paintNature(ctx, o) {
    const SPACING = 6;
    const MARGIN = 5; // trees near the tile edge are drawn in both tiles, so they are never cut off
    const trees = [];
    const ducks = [];
    const gx0 = Math.floor((o.x - MARGIN) / SPACING);
    const gx1 = Math.floor((o.x + CHUNK + MARGIN) / SPACING);
    const gy0 = Math.floor((o.y - MARGIN) / SPACING);
    const gy1 = Math.floor((o.y + CHUNK + MARGIN) / SPACING);
    const DENSITY = { terrace: 0, wood: 0.8, park: 0.35, cemetery: 0.3, allotments: 0.12, residential: 0.12, grass: 0.1, wetland: 0.08, sports: 0.05, commercial: 0.03, industrial: 0.03, farmland: 0.006 };
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const r = hash(gx, gy, 1);
        if (r > 0.8) continue;
        const x = (gx + 0.15 + hash(gx, gy, 2) * 0.7) * SPACING;
        const y = (gy + 0.15 + hash(gx, gy, 3) * 0.7) * SPACING;
        const kind = this.areaTypeAt(x, y);
        if (kind === 'water') {
          if (hash(gx, gy, 9) < 0.012 && this.clearOf(x, y, 1.5, 2)) ducks.push({ x, y, angle: hash(gx, gy, 4) * Math.PI * 2 });
          continue;
        }
        const density = DENSITY[kind] ?? 0.04;
        if (r > density) continue;
        const radius = (kind === 'wood' ? 2.6 : 1.8) + hash(gx, gy, 5) * 1.6;
        if (!this.clearOf(x, y, Math.min(2.2, radius * 0.7), 0)) continue;
        trees.push({ x, y, r: radius, kind: Math.floor(hash(gx, gy, 6) * 3), spin: hash(gx, gy, 7) * 6 });
      }
    }
    for (const d of ducks) drawDuck(ctx, d.x, d.y, d.angle);
    ctx.fillStyle = 'rgba(20,50,10,0.28)';
    for (const t of trees) drawTreeShadow(ctx, t);
    for (const t of trees) drawTree(ctx, t);
  }

  /** Is the terrain at (x, y) and r metres around it of this type? */
  clearOf(x, y, r, type) {
    for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
      if (this.terrainAt(x + dx, y + dy) !== type) return false;
    }
    return true;
  }

  /** The topmost area type at a point (using the bucket of the chunk the point is in) */
  areaTypeAt(x, y) {
    const b = this.map.bounds;
    const key = Math.floor((y - b.minY) / CHUNK) * this.cols + Math.floor((x - b.minX) / CHUNK);
    const bucket = this.buckets.get(key);
    if (!bucket) return null;
    for (let i = bucket.areas.length - 1; i >= 0; i--) {
      const a = bucket.areas[i];
      const bb = a.bbox;
      if (x < bb.minX || x > bb.maxX || y < bb.minY || y > bb.maxY) continue;
      if (pointInRings(a.rings, x, y)) return a.type;
    }
    return null;
  }

  fillArea(ctx, a, color) {
    ctx.beginPath();
    for (const ring of a.rings) tracePath(ctx, ring, true);
    ctx.fillStyle = color;
    ctx.fill('evenodd');
  }

  totalWidth(r) {
    let w = r.width;
    if (r.sides & SIDE.CYCLE_LEFT) w += 1.6;
    if (r.sides & SIDE.CYCLE_RIGHT) w += 1.6;
    if (r.sides & SIDE.WALK_LEFT) w += 1.8;
    if (r.sides & SIDE.WALK_RIGHT) w += 1.8;
    return w;
  }

  /** Paints a road's carriageway, pad metres wider in all, in a colour or pattern */
  pave(ctx, r, pad, style) {
    ctx.beginPath();
    if (r.shape?.tapered) {
      traceBand(ctx, r.shape, pad / 2);
      ctx.fillStyle = style;
      ctx.fill();
    } else {
      tracePath(ctx, r.pts, false);
      ctx.lineWidth = r.width + pad;
      ctx.strokeStyle = style;
      ctx.stroke();
    }
  }

  paintRoads(ctx, roads, pat, joints = []) {
    // Line along the side of a road: side -1 left, 1 right, extra metres beyond the edge of the carriageway
    const sideLine = (r, side, extra) => (r.shape ? shapeLine(r.shape, side, side * extra) : offsetLine(r.pts, side * (r.width / 2 + extra)));
    const cycleWidth = (r, side) => (r.sides & (side < 0 ? SIDE.CYCLE_LEFT : SIDE.CYCLE_RIGHT) ? 1.6 : 0);
    const minor = (r) => ROAD_ORDER.indexOf(r.kind) < CAR_ROAD_MIN && r.kind !== 'cycleway';
    const disc = (j, extra) => {
      ctx.beginPath();
      ctx.arc(j.x, j.y, j.r + extra, 0, Math.PI * 2);
    };
    // 1. Ink outline around everything paved (carriageway, cycle lanes, sidewalks), like a cartoon drawing
    ctx.strokeStyle = INK;
    for (const r of roads) {
      const pad = minor(r) ? 0.35 : 0.6;
      this.pave(ctx, r, pad, INK);
      ctx.strokeStyle = INK;
      for (const side of [-1, 1]) {
        if (r.sides & (side < 0 ? SIDE.CYCLE_LEFT : SIDE.CYCLE_RIGHT)) {
          ctx.beginPath();
          tracePath(ctx, sideLine(r, side, 0.8), false);
          ctx.lineWidth = 1.7 + pad;
          ctx.stroke();
        }
        if (r.sides & (side < 0 ? SIDE.WALK_LEFT : SIDE.WALK_RIGHT)) {
          ctx.beginPath();
          tracePath(ctx, sideLine(r, side, cycleWidth(r, side) + 0.9), false);
          ctx.lineWidth = 1.9 + pad;
          ctx.stroke();
        }
      }
    }
    ctx.fillStyle = INK;
    for (const j of joints) {
      disc(j, 0.3);
      ctx.fill();
    }
    // 2. Sidewalks with tiles
    for (const r of roads) {
      for (const side of [-1, 1]) {
        if (!(r.sides & (side < 0 ? SIDE.WALK_LEFT : SIDE.WALK_RIGHT))) continue;
        ctx.beginPath();
        tracePath(ctx, sideLine(r, side, cycleWidth(r, side) + 0.9), false);
        ctx.lineWidth = 1.9;
        ctx.strokeStyle = '#e4dccd';
        ctx.stroke();
        ctx.strokeStyle = pat.tiles;
        ctx.stroke();
      }
    }
    // 3. Cycle lanes (red strips beside the carriageway)
    for (const r of roads) {
      for (const side of [-1, 1]) {
        if (!(r.sides & (side < 0 ? SIDE.CYCLE_LEFT : SIDE.CYCLE_RIGHT))) continue;
        ctx.beginPath();
        tracePath(ctx, sideLine(r, side, 0.8), false);
        ctx.strokeStyle = '#dc5040';
        ctx.lineWidth = 1.7;
        ctx.stroke();
      }
    }
    // 4. Kerbs between carriageway and the rest
    for (const r of roads) {
      if (minor(r) || !(r.sides & (SIDE.WALK_LEFT | SIDE.WALK_RIGHT | SIDE.CYCLE_LEFT | SIDE.CYCLE_RIGHT))) continue;
      this.pave(ctx, r, 0.3, INK);
    }
    // 5. Surfaces, with bricks for klinker streets and speckles for asphalt
    const surface = (r) => (r.flags & F.STONES ? pat.bricks
      : !minor(r) && r.kind !== 'cycleway' ? pat.asphalt
        : r.kind === 'footway' || r.kind === 'pedestrian' ? pat.tiles : null);
    for (const r of roads) {
      this.pave(ctx, r, 0, roadFill(r));
      if (surface(r)) this.pave(ctx, r, 0, surface(r));
    }
    for (const j of joints) {
      disc(j, 0);
      ctx.fillStyle = roadFill(j.road);
      ctx.fill();
      if (surface(j.road)) {
        ctx.fillStyle = surface(j.road);
        ctx.fill();
      }
    }
    // 6. Markings, which stop at junctions
    ctx.strokeStyle = '#fbfbf5';
    ctx.lineCap = 'round';
    for (const r of roads) {
      const s = r.shape;
      const major = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'motorway_link', 'primary_link', 'secondary_link'].includes(r.kind);
      if (!s || r.flags & F.STONES) continue;
      if (major && !(r.flags & F.ONEWAY) && r.width >= 5.5) {
        ctx.lineWidth = 0.25;
        ctx.setLineDash([2.5, 4]);
        for (const piece of shapePieces(s, s.trim0, s.len - s.trim1)) {
          ctx.beginPath();
          tracePath(ctx, shapeLine(piece, 0), false);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      // No edge lines on short pieces of road inside a junction
      const insideJunction = s.trim0 && s.trim1 && s.len < 25;
      if (major && r.width >= 6 && !insideJunction) {
        ctx.lineWidth = 0.18;
        for (const piece of shapePieces(s, s.trim0, s.len - s.trim1, s.gaps)) {
          for (const side of [-1, 1]) {
            ctx.beginPath();
            tracePath(ctx, shapeLine(piece, side, -side * 0.4), false);
            ctx.stroke();
          }
        }
      }
      if (r.lanes) this.paintLanes(ctx, r);
    }
    for (const r of roads) {
      if (r.shape && r.flags & F.ONEWAY) this.paintOnewayArrows(ctx, r);
    }
    ctx.lineCap = 'butt';
    // Dashed line between carriageway and cycle lane
    ctx.setLineDash([1, 1]);
    for (const r of roads) {
      for (const side of [-1, 1]) {
        if (!(r.sides & (side < 0 ? SIDE.CYCLE_LEFT : SIDE.CYCLE_RIGHT))) continue;
        ctx.beginPath();
        tracePath(ctx, sideLine(r, side, 0), false);
        ctx.lineWidth = 0.22;
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    // Centre line on two-way cycle paths, and painted bike symbols
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.setLineDash([1, 2]);
    for (const r of roads) {
      if (r.kind !== 'cycleway' || r.flags & F.ONEWAY || r.width < 2.5) continue;
      ctx.beginPath();
      tracePath(ctx, r.pts, false);
      ctx.lineWidth = 0.12;
      ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const r of roads) {
      if (r.kind === 'cycleway' && r.width >= 2) this.paintBikeSymbols(ctx, r);
    }
  }

  /**
   * Lane lines and turn arrows. Lane lines are dashed, and solid for the last stretch before the stop line
   * where the lanes go different ways; arrows show which way each lane goes.
   */
  paintLanes(ctx, r) {
    const s = r.shape;
    const lanes = r.lanes;
    const groups = r.flags & F.ONEWAY
      ? [{ n: lanes.fwd, turns: lanes.turnFwd, a: -1, b: 1, fwd: true }]
      : [{ n: lanes.fwd, turns: lanes.turnFwd, a: 0, b: 1, fwd: true }, { n: lanes.bwd, turns: lanes.turnBwd, a: 0, b: -1, fwd: false }];
    // Lane lines only where the road has its full width and away from junctions
    const s0 = Math.max(s.trim0, s.taper0);
    const s1 = s.len - Math.max(s.trim1, s.taper1);
    const stops = (this.stopsOn.get(r) || []);
    for (const g of groups) {
      if (!g.n) continue;
      const laneWidth = (r.width / 2) * Math.abs(g.b - g.a) / g.n;
      if (laneWidth < 2.2) continue;
      // Where traffic in this direction stops: its stop line, or else the end of the road
      const here = stops.filter((st) => st.fwd === g.fwd).map((st) => st.along);
      const anchor = here.length ? (g.fwd ? Math.max(...here) : Math.min(...here)) : g.fwd ? s.len - s.trim1 : s.trim0;
      const turns = g.turns && g.turns.length === g.n && g.turns.some((t) => t.length) ? g.turns : null;
      const solid = turns ? 20 : 0;
      ctx.lineWidth = 0.16;
      ctx.lineCap = 'butt';
      for (let k = 1; k < g.n; k++) {
        const f = g.a + ((g.b - g.a) * k) / g.n;
        const dashed = g.fwd ? [s0, anchor - solid] : [anchor + solid, s1];
        const full = g.fwd ? [anchor - solid, Math.min(anchor, s1)] : [Math.max(anchor, s0), anchor + solid];
        for (const [range, dash] of [[dashed, [3, 4]], [full, []]]) {
          ctx.setLineDash(dash);
          for (const piece of shapePieces(s, Math.max(range[0], s0), Math.min(range[1], s1), s.gaps)) {
            ctx.beginPath();
            tracePath(ctx, shapeLine(piece, f), false);
            ctx.stroke();
          }
        }
      }
      ctx.setLineDash([]);
      if (!turns) continue;
      const size = Math.min(1, laneWidth / 3.1);
      for (const dist of [6, 26]) {
        const at = g.fwd ? anchor - dist : anchor + dist;
        if (at - 2.6 < s.taper0 || at + 2.6 > s.len - s.taper1) continue;
        const p = shapeAt(s, at);
        const dir = g.fwd ? 1 : -1;
        turns.forEach((laneTurns, k) => {
          const off = p.sh + (g.a + ((g.b - g.a) * (k + 0.5)) / g.n) * p.hw;
          drawTurnArrow(ctx, p.x - p.dy * off, p.y + p.dx * off, p.dx * dir, p.dy * dir, laneTurns, size);
        });
      }
    }
    ctx.lineCap = 'round';
  }

  /**
   * Straight arrows in the direction of travel on one-way roads, every 40 metres, in each lane; not in
   * junctions and not where the lanes already have turn arrows.
   */
  paintOnewayArrows(ctx, r) {
    const s = r.shape;
    const s0 = s.trim0 + 6;
    const s1 = s.len - s.trim1 - 6;
    if (s1 <= s0) return;
    const lanes = r.lanes?.fwd >= 2 && r.width / r.lanes.fwd >= 2.2 ? r.lanes.fwd : r.width > 6 ? 2 : 1;
    const size = Math.min(1, r.width / lanes / 3.1);
    // Keep clear of the turn arrows before a stop line or the end of the road
    const turnArrows = r.lanes?.turnFwd?.some((t) => t.length);
    const stops = (this.stopsOn.get(r) || []).filter((st) => st.fwd).map((st) => st.along);
    const anchor = stops.length ? Math.max(...stops) : s.len - s.trim1;
    const step = 40;
    const count = Math.max(1, Math.floor((s1 - s0) / step) + 1);
    const first = (s0 + s1) / 2 - ((count - 1) * step) / 2;
    for (let k = 0; k < count; k++) {
      const at = first + k * step;
      if (at - 2.6 < s.taper0 || at + 2.6 > s.len - s.taper1) continue;
      if (turnArrows && at > anchor - 32 && at < anchor + 3) continue;
      if (s.gaps.some(([g0, g1]) => at + 3 > g0 && at - 3 < g1)) continue;
      const p = shapeAt(s, at);
      for (let lane = 0; lane < lanes; lane++) {
        const off = p.sh + (-1 + (2 * (lane + 0.5)) / lanes) * p.hw;
        drawTurnArrow(ctx, p.x - p.dy * off, p.y + p.dx * off, p.dx, p.dy, ['through'], size);
      }
    }
  }

  /** A painted bike every 30 metres along a cycle path, measured from the start of the path */
  paintBikeSymbols(ctx, r) {
    const pts = r.pts;
    let next = 12;
    let walked = 0;
    const off = r.flags & F.ONEWAY ? 0 : r.width / 4;
    for (let i = 0; i < pts.length - 2; i += 2) {
      const dx = pts[i + 2] - pts[i];
      const dy = pts[i + 3] - pts[i + 1];
      const len = Math.hypot(dx, dy);
      if (!len) continue;
      while (next <= walked + len) {
        const t = (next - walked) / len;
        const ux = dx / len;
        const uy = dy / len;
        // One symbol per direction on two-way paths, each on its own side
        drawBikeSymbol(ctx, pts[i] + dx * t - uy * off, pts[i + 1] + dy * t + ux * off, ux, uy);
        if (off) drawBikeSymbol(ctx, pts[i] + dx * t + uy * off, pts[i + 1] + dy * t - ux * off, -ux, -uy);
        else if (r.flags & F.ONEWAY && next + 3 <= walked + len) {
          // One-way cycle path: an arrow just after the bike shows which way to ride
          drawTurnArrow(ctx, pts[i] + dx * t + ux * 2.4, pts[i + 1] + dy * t + uy * 2.4, ux, uy, ['through'], 0.4);
        }
        next += 30;
      }
      walked += len;
    }
  }

  paintCrossings(ctx, crossings) {
    for (const c of crossings) {
      const nx = -c.dy;
      const ny = c.dx;
      const half = c.width / 2;
      ctx.save();
      ctx.transform(c.dx, c.dy, nx, ny, c.x, c.y); // u along the road, v across it
      ctx.fillStyle = '#f4f4f0';
      if (c.type === 1) {
        for (let v = -half + 0.3; v < half - 0.3; v += 1) ctx.fillRect(-1.5, v, 3, 0.5);
      } else {
        for (const u of [-1.6, 1.4]) {
          for (let v = -half + 0.2; v < half - 0.2; v += 0.8) ctx.fillRect(u, v, 0.2, 0.4);
        }
      }
      ctx.restore();
    }
  }

  /** A blue water slide, high above the ground */
  paintSlide(ctx, l) {
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [off, width, color] of [[0.8, l.width, 'rgba(20, 40, 10, 0.3)'], [0, l.width + 0.6, INK], [0, l.width, '#2f86e8'], [0, l.width * 0.35, '#a8dcff']]) {
      ctx.beginPath();
      ctx.moveTo(l.pts[0] + off, l.pts[1] + off);
      // Smooth curve through the middles of the pieces
      for (let i = 2; i < l.pts.length - 2; i += 2) {
        ctx.quadraticCurveTo(l.pts[i] + off, l.pts[i + 1] + off, (l.pts[i] + l.pts[i + 2]) / 2 + off, (l.pts[i + 1] + l.pts[i + 3]) / 2 + off);
      }
      ctx.lineTo(l.pts[l.pts.length - 2] + off, l.pts[l.pts.length - 1] + off);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    ctx.restore();
  }

  paintStopLines(ctx, stops, bridges) {
    ctx.fillStyle = '#f4f4f0';
    for (const s of stops) {
      if (!!(s.road.flags & F.BRIDGE) !== bridges) continue;
      ctx.save();
      ctx.transform(s.dx, s.dy, -s.dy, s.dx, s.x, s.y);
      ctx.fillRect(-0.9, s.from, 0.35, s.to - s.from);
      ctx.restore();
    }
  }

  paintBuildings(ctx, buildings) {
    ctx.fillStyle = 'rgba(20, 40, 10, 0.3)';
    for (const bld of buildings) drawBuildingShadow(ctx, bld);
    for (const bld of buildings) drawBuilding(ctx, bld);
  }

  // ---------- Terrain for collisions ----------

  terrainAt(x, y) {
    const b = this.map.bounds;
    if (x <= b.minX || y <= b.minY || x >= b.maxX || y >= b.maxY) return TERRAIN.BLOCKED;
    const cx = Math.floor((x - b.minX) / CHUNK);
    const cy = Math.floor((y - b.minY) / CHUNK);
    const key = cy * this.cols + cx;
    let t = this.terrain.get(key);
    if (!t) {
      t = { cells: this.buildTerrain(key), used: 0 };
      this.terrain.set(key, t);
      this.evict(this.terrain, MAX_TERRAIN);
    }
    t.used = this.frame;
    const size = CHUNK * TERRAIN_PPM;
    const ix = Math.min(size - 1, Math.floor((x - b.minX - cx * CHUNK) * TERRAIN_PPM));
    const iy = Math.min(size - 1, Math.floor((y - b.minY - cy * CHUNK) * TERRAIN_PPM));
    return t.cells[iy * size + ix];
  }

  buildTerrain(key) {
    const ctx = this.terrainCtx;
    const size = CHUNK * TERRAIN_PPM;
    const o = this.chunkOrigin(key);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, size, size);
    const bucket = this.buckets.get(key);
    const cells = new Uint8Array(size * size);
    if (!bucket) return cells;
    ctx.setTransform(TERRAIN_PPM, 0, 0, TERRAIN_PPM, -o.x * TERRAIN_PPM, -o.y * TERRAIN_PPM);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const WATER = '#00ff00';
    const ROAD = '#0000ff';
    const WALL = '#ff0000';
    const paved = ['plaza', 'terrace', 'parking', 'platform'];
    for (const a of bucket.areas) {
      if (a.type === 'water' || paved.includes(a.type)) this.fillArea(ctx, a, a.type === 'water' ? WATER : ROAD);
    }
    for (const l of bucket.lines) {
      ctx.beginPath();
      tracePath(ctx, l.pts, false);
      ctx.strokeStyle = l.type === 'water' ? WATER : WALL;
      ctx.lineWidth = l.type === 'water' ? l.width : 2.6;
      ctx.stroke();
    }
    const strokeRoads = (roads) => {
      for (const r of roads) this.pave(ctx, r, this.totalWidth(r) - r.width, ROAD);
    };
    strokeRoads(bucket.roads.filter((r) => !(r.flags & F.BRIDGE)));
    for (const bld of bucket.buildings) {
      traceRings(ctx, bld.rings);
      ctx.fillStyle = bld.style === ROOF_DECK ? ROAD : WALL;
      ctx.fill('evenodd');
    }
    strokeRoads(bucket.roads.filter((r) => r.flags & F.COVERED));
    for (const a of bucket.areas) if (a.type === 'bridge') this.fillArea(ctx, a, ROAD);
    strokeRoads(bucket.roads.filter((r) => r.flags & F.BRIDGE));

    const data = ctx.getImageData(0, 0, size, size).data;
    for (let i = 0; i < cells.length; i++) {
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const bl = data[i * 4 + 2];
      cells[i] = r > 127 ? TERRAIN.BLOCKED : bl > 127 ? TERRAIN.ROAD : g > 127 ? TERRAIN.WATER : TERRAIN.GROUND;
    }
    return cells;
  }

  // ---------- Minimap ----------

  /** Whole-town overview at a small scale, drawn once */
  buildMinimap(scale) {
    const b = this.map.bounds;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil((b.maxX - b.minX) * scale);
    canvas.height = Math.ceil((b.maxY - b.minY) * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#5f8a46';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, -b.minX * scale, -b.minY * scale);
    for (const a of this.map.areas) {
      if (['water', 'residential', 'commercial', 'industrial', 'wood', 'park'].includes(a.type)) {
        const color = { water: '#3f80c2', residential: '#7d9566', commercial: '#8d8f84', industrial: '#8a8780', wood: '#3e6f37', park: '#6aa04c' }[a.type];
        this.fillArea(ctx, a, color);
      }
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const l of this.map.lines) {
      if (l.type !== 'water') continue;
      ctx.beginPath();
      tracePath(ctx, l.pts, false);
      ctx.strokeStyle = '#3f80c2';
      ctx.lineWidth = Math.max(l.width, 2 / scale);
      ctx.stroke();
    }
    ctx.fillStyle = '#6b6560';
    for (const bld of this.map.buildings) {
      traceRings(ctx, bld.rings);
      ctx.fill('evenodd');
    }
    const sorted = [...this.map.roads].sort((r1, r2) => ROAD_ORDER.indexOf(r1.kind) - ROAD_ORDER.indexOf(r2.kind));
    for (const r of sorted) {
      if (['footway', 'path', 'steps', 'bridleway', 'track'].includes(r.kind)) continue;
      ctx.beginPath();
      tracePath(ctx, r.pts, false);
      ctx.strokeStyle = r.kind === 'cycleway' ? '#c8574a' : r.kind === 'pedestrian' ? '#d8cdb5' : ROAD_ORDER.indexOf(r.kind) >= ROAD_ORDER.indexOf('tertiary') ? '#f3e3a0' : '#e9e6df';
      ctx.lineWidth = Math.max(r.width * 1.3, (r.kind === 'cycleway' ? 1.2 : 2) / scale);
      ctx.stroke();
    }
    return canvas;
  }
}
