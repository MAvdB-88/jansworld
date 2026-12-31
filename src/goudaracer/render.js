/**
 * Paints the static map of Gouda in square chunks (tiles; tiles.js decides which and when), and keeps a
 * coarse terrain grid per chunk for collisions: what is road, water, or blocked (buildings, railway).
 * Also runs in a worker (tileWorker.js), so nothing here may use the page.
 */

import { F, SIDE } from './map.js';
import {
  createCanvas, INK, ROOF_DECK, GROUND_COLOR, AREA_COLOR, GREEN_AREAS, hash, tracePath, traceRings, pointInRings, makePatterns, drawBuilding,
  drawBuildingShadow, drawTree, drawTreeShadow, drawDuck, drawBikeSymbol, drawTurnArrow, drawNoEntrySign
} from './style.js';
import { noEntrySigns } from './oneway.js';
import { buildRoadShapes, offsetLine, shapeAt, shapeLine, shapePieces, traceBand } from './roadShape.js';
import { CELL, Levels, REACH, isSlim, rampWalls, strip } from './levels.js';

export const CHUNK = 80; // metres per chunk side
const PPM = 12; // texture pixels per metre
export const TILE_PX = CHUNK * PPM;
const TERRAIN_PPM = 2; // terrain cells per metre
const MAX_TERRAIN = 400;
const WALL_CELLS = 1.1; // metres: the walls along a ramp are wide enough here to have no holes
// Trees and ducks: metres between the points where one can be, and how many of those have a tree
const SPACING = 6;
const DENSITY = { terrace: 0, wood: 0.8, park: 0.35, cemetery: 0.3, allotments: 0.12, residential: 0.12, grass: 0.1, wetland: 0.08, sports: 0.05, commercial: 0.03, industrial: 0.03, farmland: 0.006 };

export const TERRAIN = { GROUND: 0, ROAD: 1, WATER: 2, BLOCKED: 3 };

// Draw order of roads, lowest first; major roads are drawn over minor ones at junctions
const ROAD_ORDER = ['steps', 'path', 'footway', 'bridleway', 'track', 'pedestrian', 'cycleway', 'service', 'busway',
  'living_street', 'residential', 'unclassified', 'tertiary_link', 'tertiary', 'secondary_link', 'secondary',
  'primary_link', 'primary', 'trunk_link', 'trunk', 'motorway_link', 'motorway'];
const CAR_ROAD_MIN = ROAD_ORDER.indexOf('service');

// What a terrain cell is seen from above
const FROM_ABOVE = Uint8Array.from({ length: 256 }, (_, cell) => (cell & CELL.DECK ? TERRAIN.ROAD : cell & CELL.ROOF ? TERRAIN.BLOCKED : cell & CELL.GROUND));
const LOOK = 0.4; // metres between the points where levelAfter looks
const TIGHT = 5; // metres: how wide the road is on a bridge that is tight for a truck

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
    this.terrain = new Map();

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
    this.levels = new Levels(map);
    for (const list of ['mouths', 'ramps', 'covers']) this.levels[list].forEach((item) => add(list, item, item.bbox));

    this.terrainCanvas = createCanvas(CHUNK * TERRAIN_PPM, CHUNK * TERRAIN_PPM);
    this.terrainCtx = this.terrainCanvas.getContext('2d', { willReadFrequently: true });
  }

  bucket(key) {
    if (!this.buckets.has(key)) this.buckets.set(key, { areas: [], lines: [], roads: [], buildings: [], crossings: [], stops: [], joints: [], signs: [], mouths: [], ramps: [], covers: [] });
    return this.buckets.get(key);
  }

  chunkOrigin(key) {
    const cx = key % this.cols;
    const cy = Math.floor(key / this.cols);
    return { x: this.map.bounds.minX + cx * CHUNK, y: this.map.bounds.minY + cy * CHUNK, cx, cy };
  }

  // ---------- Map tiles ----------

  /** Paints the tile of a chunk on a canvas of TILE_PX by TILE_PX pixels */
  paintTile(ctx, key) {
    const o = this.chunkOrigin(key);
    ctx.setTransform(PPM, 0, 0, PPM, -o.x * PPM, -o.y * PPM);
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    this.paint(ctx, this.buckets.get(key), o);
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
    const MARGIN = 5; // trees near the tile edge are drawn in both tiles, so they are never cut off
    const trees = [];
    const ducks = [];
    const gx0 = Math.floor((o.x - MARGIN) / SPACING);
    const gx1 = Math.floor((o.x + CHUNK + MARGIN) / SPACING);
    const gy0 = Math.floor((o.y - MARGIN) / SPACING);
    const gy1 = Math.floor((o.y + CHUNK + MARGIN) / SPACING);
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const { tree, duck } = this.natureAt(gx, gy);
        if (tree) trees.push(tree);
        else if (duck) ducks.push(duck);
      }
    }
    for (const d of ducks) drawDuck(ctx, d.x, d.y, d.angle);
    ctx.fillStyle = 'rgba(20,50,10,0.28)';
    for (const t of trees) drawTreeShadow(ctx, t);
    for (const t of trees) drawTree(ctx, t);
  }

  /** What stands at a point of the grid the trees and ducks are scattered over: { tree } or { duck }, or {} */
  natureAt(gx, gy) {
    const r = hash(gx, gy, 1);
    if (r > 0.8) return {};
    const x = (gx + 0.15 + hash(gx, gy, 2) * 0.7) * SPACING;
    const y = (gy + 0.15 + hash(gx, gy, 3) * 0.7) * SPACING;
    const kind = this.areaTypeAt(x, y);
    if (kind === 'water') {
      return hash(gx, gy, 9) < 0.012 && this.clearOf(x, y, 1.5, 2) ? { duck: { x, y, angle: hash(gx, gy, 4) * Math.PI * 2 } } : {};
    }
    if (r > (DENSITY[kind] ?? 0.04)) return {};
    const radius = (kind === 'wood' ? 2.6 : 1.8) + hash(gx, gy, 5) * 1.6;
    if (!this.clearOf(x, y, Math.min(2.2, radius * 0.7), 0)) return {};
    return { tree: { id: `${gx},${gy}`, x, y, r: radius, kind: Math.floor(hash(gx, gy, 6) * 3), spin: hash(gx, gy, 7) * 6 } };
  }

  /** The trees within about r metres of (x, y) */
  treesNear(x, y, r) {
    const trees = [];
    for (let gy = Math.floor((y - r) / SPACING); gy <= (y + r) / SPACING; gy++) {
      for (let gx = Math.floor((x - r) / SPACING); gx <= (x + r) / SPACING; gx++) {
        const { tree } = this.natureAt(gx, gy);
        if (tree) trees.push(tree);
      }
    }
    return trees;
  }

  /** Is the terrain at (x, y) and r metres around it of this type? */
  clearOf(x, y, r, type) {
    for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
      if (this.terrainAt(x + dx, y + dy) !== type) return false;
    }
    return true;
  }

  /** Can a boat go here, though it is no open water: under a bridge for the road or the railway? */
  bridgeAt(x, y) {
    const cell = this.cellAt(x, y);
    if (cell < 0 || (cell & CELL.GROUND) !== TERRAIN.BLOCKED) return false;
    if (cell & (CELL.DECK | CELL.ROOF)) return true;
    if (this.areaTypeAt(x, y) !== 'water') return false;
    // The railway over the water; a building in the water is not a bridge
    return !this.bucketAt(x, y).buildings.some((bld) => pointInRings(bld.rings, x, y));
  }

  /** The topmost area type at a point (using the bucket of the chunk the point is in) */
  areaTypeAt(x, y) {
    const bucket = this.bucketAt(x, y);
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

  /** What is at a point on every level (CELL in levels.js), or -1 outside the map */
  cellAt(x, y) {
    const b = this.map.bounds;
    if (x <= b.minX || y <= b.minY || x >= b.maxX || y >= b.maxY) return -1;
    const cx = Math.floor((x - b.minX) / CHUNK);
    const cy = Math.floor((y - b.minY) / CHUNK);
    const key = cy * this.cols + cx;
    const cells = this.terrainOf(key);
    const size = CHUNK * TERRAIN_PPM;
    const ix = Math.min(size - 1, Math.floor((x - b.minX - cx * CHUNK) * TERRAIN_PPM));
    const iy = Math.min(size - 1, Math.floor((y - b.minY - cy * CHUNK) * TERRAIN_PPM));
    return cells[iy * size + ix];
  }

  /** The terrain seen from above: on a bridge that is the bridge, not what is under it */
  terrainAt(x, y) {
    const cell = this.cellAt(x, y);
    return cell < 0 ? TERRAIN.BLOCKED : FROM_ABOVE[cell];
  }

  /** The terrain for someone on a level (levels.js); slim: on foot or on two wheels */
  terrainOn(level, x, y, slim = true) {
    const cell = this.cellAt(x, y);
    if (cell < 0) return TERRAIN.BLOCKED;
    if (cell & CELL.MOUTH && (slim || !(cell & (CELL.SLIM | CELL.SLIM_TUNNEL)))) return TERRAIN.ROAD;
    if (level > 0) return cell & CELL.DECK && (slim || !(cell & CELL.SLIM)) ? TERRAIN.ROAD : TERRAIN.BLOCKED;
    if (level < 0) return cell & CELL.TUNNEL && (slim || !(cell & CELL.SLIM_TUNNEL)) ? TERRAIN.ROAD : TERRAIN.BLOCKED;
    return !slim && cell & CELL.SLIM && !(cell & CELL.DECK) ? TERRAIN.BLOCKED : cell & CELL.GROUND;
  }

  bucketAt(x, y) {
    const b = this.map.bounds;
    return this.buckets.get(Math.floor((y - b.minY) / CHUNK) * this.cols + Math.floor((x - b.minX) / CHUNK));
  }

  /** Is there an entrance of a bridge or tunnel near a point? */
  nearMouth(x, y) {
    const mouths = this.bucketAt(x, y)?.mouths;
    if (!mouths) return false;
    for (const m of mouths) if (Math.abs(m.x - x) < REACH && Math.abs(m.y - y) < REACH) return true;
    return false;
  }

  /** Is this on or near a bridge or tunnel where a truck only just fits? */
  isTight(x, y) {
    return !!this.bucketAt(x, y)?.roads.some(({ level, width, bbox }) => level && width < TIGHT
      && x > bbox.minX - 6 && x < bbox.maxX + 6 && y > bbox.minY - 6 && y < bbox.maxY + 6);
  }

  /** The level you are on after going straight from (x0, y0) to (x1, y1): another one when you go through a mouth */
  levelAfter(level, x0, y0, x1, y1) {
    if (!this.nearMouth(x0, y0)) return level;
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / LOOK) || 1;
    let mouth = false;
    for (let i = 0; i <= n; i++) {
      const cell = this.cellAt(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
      if (cell < 0) break;
      if (cell & CELL.MOUTH) mouth = true;
      else if (mouth) {
        level = cell & CELL.DECK ? 1 : cell & CELL.TUNNEL ? -1 : 0;
        mouth = false;
      }
    }
    return level;
  }

  /** Can a touch b (each { x, y, level }): are they on the same level, or is there only an entrance between them? */
  meets(a, b) {
    const [p, q] = [a.level || 0, b.level || 0];
    return p === q || this.levelAfter(p, a.x, a.y, b.x, b.y) === q || this.levelAfter(q, b.x, b.y, a.x, a.y) === p;
  }

  /** The level of what you see at a point from above */
  levelAt(x, y) {
    return this.cellAt(x, y) & CELL.DECK ? 1 : 0;
  }

  /** The level to go on with at a point, when that can be another place than before: put down there, say */
  settleLevel(level, x, y, floats = false) {
    const cell = this.cellAt(x, y);
    if (cell < 0) return 0;
    if (level < 0 && cell & CELL.TUNNEL) return level;
    if (!(cell & CELL.DECK)) return 0;
    if (cell & CELL.MOUTH) return Math.max(0, level);
    const ground = cell & CELL.GROUND;
    return level > 0 || ground === TERRAIN.BLOCKED || (ground === TERRAIN.WATER && !floats) ? 1 : 0;
  }

  /** Is there something above someone on this level? */
  isUnder(level, x, y) {
    if (level < 0) return true;
    if (level > 0) return !!this.bucketAt(x, y)?.covers.some((c) => c.over > 0 && pointInRings(c.outline, x, y));
    const cell = this.cellAt(x, y);
    return cell >= 0 && !(cell & CELL.MOUTH) && !!(cell & (CELL.DECK | CELL.ROOF));
  }

  /** Is what is in the way at (x, y) low, so that a big vehicle at (x0, y0) can stick out over it: a railing, a wall along a ramp, or water next to a bridge? */
  isRailing(level, x, y, x0, y0) {
    if (level) return true;
    const cell = this.cellAt(x, y);
    if (cell < 0) return false;
    const wall = (cell & CELL.GROUND) === TERRAIN.BLOCKED;
    if (wall && !(cell & (CELL.DECK | CELL.SLIM))) return false;
    return this.nearMouth(x0, y0);
  }

  /** The terrain grid of a chunk */
  terrainOf(key) {
    return this.terrain.get(key) || this.keepTerrain(key, this.buildTerrain(key));
  }

  /** Remembers the terrain grid of a chunk, and forgets the oldest one when there are very many */
  keepTerrain(key, cells) {
    this.terrain.delete(key);
    this.terrain.set(key, cells);
    if (this.terrain.size > MAX_TERRAIN) this.terrain.delete(this.terrain.keys().next().value);
    return cells;
  }

  /** Paints something in terrain cells instead of pixels; fn(ctx) paints it. Returns its red, green, blue values */
  paintCells(o, fn) {
    const ctx = this.terrainCtx;
    const size = CHUNK * TERRAIN_PPM;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, size, size);
    ctx.setTransform(TERRAIN_PPM, 0, 0, TERRAIN_PPM, -o.x * TERRAIN_PPM, -o.y * TERRAIN_PPM);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    fn(ctx);
    return ctx.getImageData(0, 0, size, size).data;
  }

  buildTerrain(key) {
    const size = CHUNK * TERRAIN_PPM;
    const o = this.chunkOrigin(key);
    const bucket = this.buckets.get(key);
    const cells = new Uint8Array(size * size);
    if (!bucket) return cells;
    const [RED, GREEN, BLUE] = ['#ff0000', '#00ff00', '#0000ff'];
    const line = (ctx, pts, width, color) => {
      ctx.beginPath();
      tracePath(ctx, pts, false);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    const shape = (ctx, polygons, color) => {
      ctx.fillStyle = color;
      for (const polygon of polygons) {
        ctx.beginPath();
        tracePath(ctx, polygon, true);
        ctx.fill();
      }
    };
    const walls = (ctx, color) => {
      ctx.lineCap = 'butt';
      for (const ramp of bucket.ramps) for (const wall of rampWalls(ramp, offsetLine, WALL_CELLS)) line(ctx, wall, WALL_CELLS, color);
    };
    const pave = (ctx, roads, pad, color, round = false) => {
      ctx.lineCap = 'butt';
      for (const r of roads) {
        const width = this.totalWidth(r) + pad;
        this.pave(ctx, r, width - r.width, color);
        if (!round) continue;
        ctx.beginPath();
        [0, r.pts.length - 2].forEach((i, end) => {
          if (r.flat?.[end]) return;
          ctx.moveTo(r.pts[i], r.pts[i + 1]);
          ctx.arc(r.pts[i], r.pts[i + 1], width / 2, 0, Math.PI * 2);
        });
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.lineCap = 'round';
    };
    const ground = bucket.roads.filter((r) => !r.level);
    const passages = ground.filter((r) => r.flags & F.PASSAGE);

    // On the ground: red is a wall, green water and blue road
    const paved = ['plaza', 'terrace', 'parking', 'platform'];
    let data = this.paintCells(o, (ctx) => {
      for (const a of bucket.areas) {
        if (a.type === 'water' || paved.includes(a.type)) this.fillArea(ctx, a, a.type === 'water' ? GREEN : BLUE);
      }
      for (const l of bucket.lines) if (!l.level) line(ctx, l.pts, l.type === 'water' ? l.width : 2.6, l.type === 'water' ? GREEN : RED);
      walls(ctx, RED);
      pave(ctx, ground, 0, BLUE, true);
      for (const bld of bucket.buildings) {
        traceRings(ctx, bld.rings);
        ctx.fillStyle = bld.style === ROOF_DECK ? BLUE : RED;
        ctx.fill('evenodd');
      }
      pave(ctx, ground.filter((r) => r.flags & F.COVERED), 0, BLUE, true);
      pave(ctx, passages, 0.4, BLUE);
      shape(ctx, bucket.mouths.map((mouth) => mouth.apron), BLUE);
      shape(ctx, bucket.mouths.filter((mouth) => mouth.head).map((mouth) => mouth.head), RED);
    });
    for (let i = 0; i < cells.length; i++) {
      cells[i] = data[i * 4] > 127 ? TERRAIN.BLOCKED : data[i * 4 + 2] > 127 ? TERRAIN.ROAD : data[i * 4 + 1] > 127 ? TERRAIN.WATER : TERRAIN.GROUND;
    }

    // Bridges, tunnels and what else is above the ground
    const decks = bucket.roads.filter((r) => r.level > 0);
    const tunnels = bucket.roads.filter((r) => r.level < 0);
    const rails = bucket.lines.filter((l) => l.type === 'rail' && l.level);
    if (decks.length || tunnels.length || rails.length || passages.length || bucket.ramps.length) {
      const mark = (fn, red, green, blue) => {
        data = this.paintCells(o, (ctx) => {
          ctx.globalCompositeOperation = 'lighter';
          fn(ctx);
          ctx.globalCompositeOperation = 'source-over';
        });
        for (let i = 0; i < cells.length; i++) cells[i] |= (data[i * 4] > 127 ? red : 0) | (data[i * 4 + 1] > 127 ? green : 0) | (data[i * 4 + 2] > 127 ? blue : 0);
      };
      mark((ctx) => {
        for (const r of decks) shape(ctx, r.floor, RED);
        for (const r of tunnels) shape(ctx, r.floor, GREEN);
        for (const l of rails) shape(ctx, l.outline, BLUE);
        for (const r of passages) {
          ctx.save();
          ctx.beginPath();
          tracePath(ctx, r.outline[0], true);
          ctx.clip();
          for (const bld of bucket.buildings) {
            traceRings(ctx, bld.rings);
            ctx.fillStyle = BLUE;
            ctx.fill('evenodd');
          }
          ctx.restore();
        }
      }, CELL.DECK, CELL.TUNNEL, CELL.ROOF);
      mark((ctx) => {
        pave(ctx, passages.filter(isSlim), 0.4, RED);
        for (const r of decks) if (isSlim(r)) shape(ctx, r.floor, RED);
        for (const r of tunnels) if (isSlim(r)) shape(ctx, r.floor, GREEN);
        // Where a path comes onto a wide bridge, that is wide
        ctx.globalCompositeOperation = 'multiply';
        for (const r of decks) if (!isSlim(r)) shape(ctx, r.floor, '#00ffff');
        for (const r of tunnels) if (!isSlim(r)) shape(ctx, r.floor, '#ff00ff');
        ctx.globalCompositeOperation = 'lighter';
        shape(ctx, bucket.mouths.flatMap((mouth) => mouth.zone), BLUE);
      }, CELL.SLIM, CELL.SLIM_TUNNEL, CELL.MOUTH);
      // Red: under a bridge you can only go where a road or water goes, the rest is wall. Green: the walls of ramps,
      // blue: a ramp to a narrow tunnel is narrow too
      data = this.paintCells(o, (ctx) => {
        for (const r of decks) shape(ctx, r.outline, RED);
        for (const l of rails) shape(ctx, l.outline, RED);
        pave(ctx, ground, 2, '#000');
        ctx.globalCompositeOperation = 'lighter';
        walls(ctx, GREEN);
        for (const ramp of bucket.ramps) if (ramp.slim) shape(ctx, [strip(ramp.pts, ramp.left, ramp.right)], BLUE);
        ctx.globalCompositeOperation = 'source-over';
      });
      for (let i = 0; i < cells.length; i++) {
        const [under, wall, ramp] = [data[i * 4] > 127, data[i * 4 + 1] > 127, data[i * 4 + 2] > 127];
        const side = under && (cells[i] & CELL.GROUND) === TERRAIN.GROUND;
        if (side) cells[i] |= TERRAIN.BLOCKED;
        if (!(cells[i] & CELL.DECK)) {
          // (the railing of a bridge is a low wall)
          if ((cells[i] & CELL.GROUND) === TERRAIN.BLOCKED ? wall || (side && !(cells[i] & CELL.ROOF)) : ramp) cells[i] |= CELL.SLIM;
          else if (!(cells[i] & CELL.ROOF)) cells[i] &= ~CELL.SLIM; // before a narrow passage there is room
        }
        // A mouth is where both levels are
        if (!(cells[i] & (CELL.DECK | CELL.TUNNEL))) cells[i] &= ~CELL.MOUTH;
      }
    }
    return cells;
  }

  // ---------- Minimap ----------

  /** Whole-town overview at a small scale, drawn once */
  buildMinimap(scale) {
    const b = this.map.bounds;
    const canvas = createCanvas(Math.ceil((b.maxX - b.minX) * scale), Math.ceil((b.maxY - b.minY) * scale));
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
