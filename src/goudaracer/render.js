/**
 * Draws the static map of Gouda in square chunks (canvas tiles), on demand, and keeps a coarse terrain
 * grid per chunk for collisions: what is road, water, or blocked (buildings, railway).
 */

import { F, SIDE } from './map.js';

export const CHUNK = 80; // metres per chunk side
const PPM = 12; // texture pixels per metre
const TERRAIN_PPM = 2; // terrain cells per metre
const MAX_TILES = 26;
const MAX_TERRAIN = 400;

export const TERRAIN = { GROUND: 0, ROAD: 1, WATER: 2, BLOCKED: 3 };

const GROUND_COLOR = '#93b96a';
const AREA_COLOR = {
  residential: '#a9bd86', commercial: '#c9c2b3', industrial: '#bdb7ad', farmland: '#a6c56f', allotments: '#8fb35f',
  cemetery: '#86a96a', grass: '#8cc063', wetland: '#7fae78', park: '#7fbf5a', wood: '#4f8a43', sports: '#b9c49a',
  pitch: '#6fae4f', playground: '#c9b98f', water: '#3f80c2', parking: '#8a8d91', plaza: '#cfc2a8', platform: '#b7b2a8',
  bridge: '#8c8984'
};

const ROOF_COLORS = [
  ['#a8553b', '#97463a', '#7a4636', '#8a5a45', '#b0653f', '#6a5b58', '#5e5f66'], // houses: tiles
  ['#9ca1a6', '#8b9198', '#a7a192', '#b0aaa0'], // flats
  ['#b9bdc1', '#a7aeb4', '#c5bfb2', '#9fa6a0'], // shops, offices, industry
  ['#566070', '#5d6672'], // church, monument
  ['#6d6257', '#7b7267', '#5f625f'], // sheds
  ['#c49a62', '#b78c58'] // schools
];

// Draw order of roads, lowest first; major roads are drawn over minor ones at junctions
const ROAD_ORDER = ['steps', 'path', 'footway', 'bridleway', 'track', 'pedestrian', 'cycleway', 'service', 'busway',
  'living_street', 'residential', 'unclassified', 'tertiary_link', 'tertiary', 'secondary_link', 'secondary',
  'primary_link', 'primary', 'trunk_link', 'trunk', 'motorway_link', 'motorway'];
const CAR_ROAD_MIN = ROAD_ORDER.indexOf('service');

function roadFill(road) {
  switch (road.kind) {
    case 'cycleway': return '#b5483d';
    case 'footway': case 'path': case 'bridleway': return '#d3cbbb';
    case 'steps': return '#b9b3a7';
    case 'track': return '#b8a47d';
    case 'pedestrian': return '#d6c9ae';
    default:
      if (road.flags & F.STONES) return road.kind === 'living_street' || road.kind === 'residential' || road.kind === 'service' ? '#9c8476' : '#7c7470';
      return '#575b61';
  }
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

function tracePath(ctx, pts, close) {
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  if (close) ctx.closePath();
}

/** Polyline shifted sideways by off metres (positive = right of the direction of travel) */
function offsetLine(pts, off) {
  const n = pts.length >> 1;
  const out = new Float32Array(pts.length);
  for (let i = 0; i < n; i++) {
    let nx = 0;
    let ny = 0;
    for (const j of [i - 1, i]) {
      if (j < 0 || j >= n - 1) continue;
      const dx = pts[j * 2 + 2] - pts[j * 2];
      const dy = pts[j * 2 + 3] - pts[j * 2 + 1];
      const l = Math.hypot(dx, dy) || 1;
      nx += -dy / l;
      ny += dx / l;
    }
    const l = Math.hypot(nx, ny) || 1;
    // Inner points: the summed normals have length 2cos(a/2); the miter needs 1/cos(a/2), capped at sharp corners
    const inner = i > 0 && i < n - 1;
    const scale = inner ? Math.min(2.5, 2 / l) : 1;
    out[i * 2] = pts[i * 2] + (nx / l) * off * scale;
    out[i * 2 + 1] = pts[i * 2 + 1] + (ny / l) * off * scale;
  }
  return out;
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

    const add = (list, item, bbox) => {
      const cx0 = Math.max(0, Math.floor((bbox.minX - b.minX) / CHUNK));
      const cx1 = Math.min(this.cols - 1, Math.floor((bbox.maxX - b.minX) / CHUNK));
      const cy0 = Math.max(0, Math.floor((bbox.minY - b.minY) / CHUNK));
      const cy1 = Math.min(this.rows - 1, Math.floor((bbox.maxY - b.minY) / CHUNK));
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) this.bucket(cy * this.cols + cx)[list].push(item);
      }
    };
    map.areas.forEach((a) => add('areas', a, a.bbox));
    map.lines.forEach((l) => add('lines', l, l.bbox));
    const roads = [...map.roads].sort((r1, r2) => ROAD_ORDER.indexOf(r1.kind) - ROAD_ORDER.indexOf(r2.kind));
    roads.forEach((r) => add('roads', r, r.bbox));
    map.buildings.forEach((bld) => add('buildings', bld, bld.bbox));
    const pointBox = (x, y, r) => ({ minX: x - r, maxX: x + r, minY: y - r, maxY: y + r });
    map.crossings.forEach((c) => add('crossings', c, pointBox(c.x, c.y, c.width)));
    map.stops.forEach((s) => add('stops', s, pointBox(s.x, s.y, 12)));

    this.terrainCanvas = document.createElement('canvas');
    this.terrainCanvas.width = this.terrainCanvas.height = CHUNK * TERRAIN_PPM;
    this.terrainCtx = this.terrainCanvas.getContext('2d', { willReadFrequently: true });
  }

  bucket(key) {
    if (!this.buckets.has(key)) this.buckets.set(key, { areas: [], lines: [], roads: [], buildings: [], crossings: [], stops: [] });
    return this.buckets.get(key);
  }

  chunkOrigin(key) {
    const cx = key % this.cols;
    const cy = Math.floor(key / this.cols);
    return { x: this.map.bounds.minX + cx * CHUNK, y: this.map.bounds.minY + cy * CHUNK, cx, cy };
  }

  // ---------- Visible map ----------

  /** Draws the visible part of the map; ctx is already transformed to world metres */
  draw(ctx, view) {
    this.frame++;
    const b = this.map.bounds;
    const cx0 = Math.max(0, Math.floor((view.minX - b.minX) / CHUNK));
    const cx1 = Math.min(this.cols - 1, Math.floor((view.maxX - b.minX) / CHUNK));
    const cy0 = Math.max(0, Math.floor((view.minY - b.minY) / CHUNK));
    const cy1 = Math.min(this.rows - 1, Math.floor((view.maxY - b.minY) / CHUNK));

    ctx.fillStyle = '#2d4f2a';
    ctx.fillRect(view.minX, view.minY, view.maxX - view.minX, view.maxY - view.minY);

    let budget = 3; // new chunk textures per frame, so moving never stalls for long
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const key = cy * this.cols + cx;
        let tile = this.tiles.get(key);
        if (!tile && budget > 0) {
          budget--;
          tile = this.renderTile(key);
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
    // Prepare one chunk just outside the view
    if (budget > 0) {
      for (let cy = cy0 - 1; cy <= cy1 + 1 && budget > 0; cy++) {
        for (let cx = cx0 - 1; cx <= cx1 + 1 && budget > 0; cx++) {
          if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) continue;
          const key = cy * this.cols + cx;
          if (!this.tiles.has(key)) {
            budget = 0;
            this.renderTile(key).used = this.frame;
          }
        }
      }
    }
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
    this.paint(ctx, this.buckets.get(key), o);
    const tile = { canvas, used: this.frame };
    this.tiles.set(key, tile);
    return tile;
  }

  paint(ctx, bucket, o) {
    ctx.fillStyle = GROUND_COLOR;
    ctx.fillRect(o.x, o.y, CHUNK, CHUNK);
    if (!bucket) return;
    const { areas, lines, roads, buildings, crossings, stops } = bucket;

    for (const a of areas) {
      if (a.type === 'bridge') continue;
      this.fillArea(ctx, a, AREA_COLOR[a.type]);
      if (a.type === 'water') {
        ctx.strokeStyle = '#356fa9';
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
    }

    ctx.lineCap = 'round';
    for (const l of lines) {
      if (l.type !== 'water') continue;
      ctx.beginPath();
      tracePath(ctx, l.pts, false);
      ctx.strokeStyle = AREA_COLOR.water;
      ctx.lineWidth = l.width;
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    for (const l of lines) {
      if (l.type !== 'rail') continue;
      ctx.beginPath();
      tracePath(ctx, l.pts, false);
      ctx.strokeStyle = '#8f877b';
      ctx.lineWidth = l.width;
      ctx.stroke();
      ctx.setLineDash([0.25, 0.45]);
      ctx.strokeStyle = '#6b5a4a';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.setLineDash([]);
      for (const off of [-0.72, 0.72]) {
        ctx.beginPath();
        tracePath(ctx, offsetLine(l.pts, off), false);
        ctx.strokeStyle = '#4a4a4f';
        ctx.lineWidth = 0.14;
        ctx.stroke();
      }
    }

    const ground = roads.filter((r) => !(r.flags & F.BRIDGE));
    this.paintRoads(ctx, ground);
    this.paintCrossings(ctx, crossings, false);
    this.paintStopLines(ctx, stops, false);
    this.paintBuildings(ctx, buildings);

    // Bridges go over water and buildings
    for (const a of areas) {
      if (a.type !== 'bridge') continue;
      this.fillArea(ctx, a, AREA_COLOR.bridge);
      ctx.strokeStyle = '#4b4945';
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }
    const bridges = roads.filter((r) => r.flags & F.BRIDGE);
    if (bridges.length) {
      for (const r of bridges) {
        ctx.beginPath();
        tracePath(ctx, r.pts, false);
        ctx.strokeStyle = '#3f3d3a';
        ctx.lineWidth = this.totalWidth(r) + 1.2;
        ctx.stroke();
      }
      this.paintRoads(ctx, bridges);
      this.paintCrossings(ctx, crossings, true);
      this.paintStopLines(ctx, stops, true);
    }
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

  paintRoads(ctx, roads) {
    const sideOffset = (r, side, extra) => {
      const left = side < 0;
      const cycle = r.sides & (left ? SIDE.CYCLE_LEFT : SIDE.CYCLE_RIGHT) ? 1.6 : 0;
      return side * (r.width / 2 + cycle + extra);
    };
    // 1. Sidewalks
    for (const r of roads) {
      for (const side of [-1, 1]) {
        if (!(r.sides & (side < 0 ? SIDE.WALK_LEFT : SIDE.WALK_RIGHT))) continue;
        ctx.beginPath();
        tracePath(ctx, offsetLine(r.pts, sideOffset(r, side, 0.9)), false);
        ctx.strokeStyle = '#c9c3b6';
        ctx.lineWidth = 1.9;
        ctx.stroke();
      }
    }
    // 2. Cycle lanes (red strips beside the carriageway)
    for (const r of roads) {
      for (const side of [-1, 1]) {
        if (!(r.sides & (side < 0 ? SIDE.CYCLE_LEFT : SIDE.CYCLE_RIGHT))) continue;
        ctx.beginPath();
        tracePath(ctx, offsetLine(r.pts, side * (r.width / 2 + 0.8)), false);
        ctx.strokeStyle = '#b5483d';
        ctx.lineWidth = 1.7;
        ctx.stroke();
      }
    }
    // 3. Kerbs, then 4. surfaces
    for (const r of roads) {
      if (ROAD_ORDER.indexOf(r.kind) < CAR_ROAD_MIN && r.kind !== 'cycleway') continue;
      ctx.beginPath();
      tracePath(ctx, r.pts, false);
      ctx.strokeStyle = r.kind === 'cycleway' ? '#8e3a31' : '#3c3f44';
      ctx.lineWidth = r.width + 0.35;
      ctx.stroke();
    }
    for (const r of roads) {
      ctx.beginPath();
      tracePath(ctx, r.pts, false);
      ctx.strokeStyle = roadFill(r);
      ctx.lineWidth = r.width;
      ctx.stroke();
    }
    // 5. Markings
    ctx.strokeStyle = '#f2f2ee';
    for (const r of roads) {
      const major = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'motorway_link', 'primary_link', 'secondary_link'].includes(r.kind);
      if (!major || r.flags & F.STONES) continue;
      if (!(r.flags & F.ONEWAY) && r.width >= 5.5) {
        ctx.beginPath();
        tracePath(ctx, r.pts, false);
        ctx.lineWidth = 0.15;
        ctx.setLineDash([3, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (r.width >= 6) {
        for (const side of [-1, 1]) {
          ctx.beginPath();
          tracePath(ctx, offsetLine(r.pts, side * (r.width / 2 - 0.35)), false);
          ctx.lineWidth = 0.12;
          ctx.stroke();
        }
      }
    }
    // Dashed line between carriageway and cycle lane
    ctx.setLineDash([1, 1]);
    for (const r of roads) {
      for (const side of [-1, 1]) {
        if (!(r.sides & (side < 0 ? SIDE.CYCLE_LEFT : SIDE.CYCLE_RIGHT))) continue;
        ctx.beginPath();
        tracePath(ctx, offsetLine(r.pts, side * (r.width / 2)), false);
        ctx.lineWidth = 0.18;
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    // Centre line on two-way cycle paths
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.setLineDash([1, 2]);
    for (const r of roads) {
      if (r.kind !== 'cycleway' || r.flags & F.ONEWAY || r.width < 2.5) continue;
      ctx.beginPath();
      tracePath(ctx, r.pts, false);
      ctx.lineWidth = 0.1;
      ctx.stroke();
    }
    ctx.setLineDash([]);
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
    ctx.fillStyle = 'rgba(20, 30, 20, 0.28)';
    for (const bld of buildings) {
      const off = Math.min(4, 0.4 + bld.levels * 0.45);
      ctx.save();
      ctx.translate(off, off);
      ctx.beginPath();
      tracePath(ctx, bld.pts, true);
      ctx.fill();
      ctx.restore();
    }
    for (const bld of buildings) {
      const palette = ROOF_COLORS[bld.style] || ROOF_COLORS[0];
      const color = palette[bld.seed % palette.length];
      ctx.beginPath();
      tracePath(ctx, bld.pts, true);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = shade(color, 0.7);
      ctx.lineWidth = 0.35;
      ctx.stroke();
    }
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
    const paved = ['plaza', 'parking', 'platform'];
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
      for (const r of roads) {
        ctx.beginPath();
        tracePath(ctx, r.pts, false);
        ctx.strokeStyle = ROAD;
        ctx.lineWidth = this.totalWidth(r);
        ctx.stroke();
      }
    };
    strokeRoads(bucket.roads.filter((r) => !(r.flags & F.BRIDGE)));
    ctx.fillStyle = WALL;
    for (const bld of bucket.buildings) {
      ctx.beginPath();
      tracePath(ctx, bld.pts, true);
      ctx.fill();
    }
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
      ctx.beginPath();
      tracePath(ctx, bld.pts, true);
      ctx.fill();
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
