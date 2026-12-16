/**
 * The map of Gouda: decodes public/goudaracer/gouda-map.json (built from OpenStreetMap by
 * scripts/goudaracer/build-map.mjs) and builds the road graph that traffic, police and missions use.
 *
 * World units are metres; x points east, y points south (north is up on screen).
 */

export const F = {
  ONEWAY: 1,
  BRIDGE: 2,
  ROUNDABOUT: 4,
  BIKE_CONTRAFLOW: 8,
  STONES: 16,
  NO_CARS: 32,
  NO_BIKES: 64,
  TUNNEL: 128,
  SERVICE_MINOR: 256
};

export const SIDE = { CYCLE_LEFT: 1, CYCLE_RIGHT: 2, WALK_LEFT: 4, WALK_RIGHT: 8 };

// Speed limits (km/h) when a road has no maxspeed tag; Dutch defaults inside town
const KIND_LIMIT = {
  motorway: 100, motorway_link: 70, trunk: 80, trunk_link: 60, primary: 50, primary_link: 50, secondary: 50,
  secondary_link: 50, tertiary: 50, tertiary_link: 50, unclassified: 50, residential: 30, living_street: 15,
  service: 30, busway: 50, pedestrian: 15, track: 30, cycleway: 30, footway: 15, path: 15, bridleway: 15, steps: 5
};

// Kinds where computer cars drive around (and how much they like them)
const TRAFFIC_WEIGHT = {
  motorway: 0.6, motorway_link: 0.3, trunk: 1, trunk_link: 0.5, primary: 1, primary_link: 0.6, secondary: 1,
  secondary_link: 0.6, tertiary: 0.8, tertiary_link: 0.5, unclassified: 0.5, residential: 0.3, living_street: 0.1
};

const GRID = 40; // metres per spatial grid cell for edge lookups

export async function loadMap(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Kaart laden mislukt (${res.status})`);
  return new GoudaMap(await res.json());
}

function decodeDelta(list, start) {
  const n = (list.length - start) >> 1;
  const pts = new Float32Array(n * 2);
  let x = 0;
  let y = 0;
  for (let i = 0; i < n; i++) {
    x += list[start + i * 2];
    y += list[start + i * 2 + 1];
    pts[i * 2] = x / 10;
    pts[i * 2 + 1] = y / 10;
  }
  return pts;
}

function bboxOf(pts, pad = 0) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    if (pts[i] < minX) minX = pts[i];
    if (pts[i] > maxX) maxX = pts[i];
    if (pts[i + 1] < minY) minY = pts[i + 1];
    if (pts[i + 1] > maxY) maxY = pts[i + 1];
  }
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

export class GoudaMap {
  constructor(d) {
    const [minX, minY, maxX, maxY] = d.bounds;
    this.bounds = { minX, minY, maxX, maxY };
    this.origin = d.origin;
    this.k = d.k;
    this.attribution = d.attribution;

    const n = d.nodes.length >> 1;
    this.nx = new Float32Array(n);
    this.ny = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.nx[i] = d.nodes[i * 2] / 10;
      this.ny[i] = d.nodes[i * 2 + 1] / 10;
    }

    this.roads = d.roads.map((r, id) => {
      const [kindIndex, width, flags, maxspeed, nameIndex, sides, ...nodes] = r;
      const kind = d.kinds[kindIndex];
      const pts = new Float32Array(nodes.length * 2);
      nodes.forEach((ni, i) => {
        pts[i * 2] = this.nx[ni];
        pts[i * 2 + 1] = this.ny[ni];
      });
      const road = {
        id, kind, width: width / 10, flags, sides, nodes, pts,
        name: d.names[nameIndex],
        limit: maxspeed || KIND_LIMIT[kind] || 30,
        carOK: !(flags & F.NO_CARS),
        bikeOK: !(flags & F.NO_BIKES),
        trafficWeight: flags & (F.NO_CARS | F.SERVICE_MINOR) ? 0 : TRAFFIC_WEIGHT[kind] || 0
      };
      road.bbox = bboxOf(pts, road.width / 2 + 4);
      return road;
    });

    this.areas = d.areas.map(([type, ...rings]) => {
      const decoded = rings.map((r) => decodeDelta(r, 0));
      return { type: d.areaTypes[type], rings: decoded, bbox: bboxOf(decoded[0]) };
    });

    this.lines = d.lines.map((l) => {
      const pts = decodeDelta(l, 2);
      const width = l[1] / 10;
      return { type: d.lineTypes[l[0]], width, pts, bbox: bboxOf(pts, width) };
    });

    this.buildings = d.buildings.map((b, i) => {
      const pts = decodeDelta(b, 1);
      return { style: b[0] >> 4, levels: b[0] & 15, pts, bbox: bboxOf(pts, 4), seed: (i * 2654435761) >>> 0 };
    });

    this.buildGraph();
    this.buildStops(d.signals);
    this.crossings = [];
    for (let i = 0; i < d.crossings.length; i += 2) this.addCrossing(d.crossings[i], d.crossings[i + 1]);
  }

  project(lat, lon) {
    return { x: (lon - this.origin[1]) * this.k[0], y: (this.origin[0] - lat) * this.k[1] };
  }

  inBounds(x, y, margin = 0) {
    const b = this.bounds;
    return x > b.minX + margin && x < b.maxX - margin && y > b.minY + margin && y < b.maxY - margin;
  }

  // ---------- Road graph ----------

  buildGraph() {
    const useCount = new Uint16Array(this.nx.length);
    const endpoint = new Uint8Array(this.nx.length);
    for (const road of this.roads) {
      for (const ni of road.nodes) useCount[ni]++;
      endpoint[road.nodes[0]] = 1;
      endpoint[road.nodes[road.nodes.length - 1]] = 1;
    }
    this.edges = [];
    this.adj = new Map(); // node -> [{ edge, fwd }]
    this.segments = new Map(); // "a,b" for consecutive nodes -> { edge, i }
    this.roadsAtNode = new Map();

    for (const road of this.roads) {
      let start = 0;
      for (let i = 0; i < road.nodes.length; i++) {
        const ni = road.nodes[i];
        if (!this.roadsAtNode.has(ni)) this.roadsAtNode.set(ni, []);
        this.roadsAtNode.get(ni).push(road);
        if (i > 0 && (useCount[ni] > 1 || endpoint[ni] || i === road.nodes.length - 1)) {
          this.addEdge(road, road.nodes.slice(start, i + 1));
          start = i;
        }
      }
    }

    this.grid = new Map();
    for (const edge of this.edges) {
      const pts = edge.pts;
      for (let i = 0; i < pts.length - 2; i += 2) {
        const x0 = Math.floor((Math.min(pts[i], pts[i + 2]) - this.bounds.minX) / GRID);
        const x1 = Math.floor((Math.max(pts[i], pts[i + 2]) - this.bounds.minX) / GRID);
        const y0 = Math.floor((Math.min(pts[i + 1], pts[i + 3]) - this.bounds.minY) / GRID);
        const y1 = Math.floor((Math.max(pts[i + 1], pts[i + 3]) - this.bounds.minY) / GRID);
        for (let cy = y0; cy <= y1; cy++) {
          for (let cx = x0; cx <= x1; cx++) {
            const key = cy * 4096 + cx;
            if (!this.grid.has(key)) this.grid.set(key, []);
            this.grid.get(key).push(edge, i >> 1);
          }
        }
      }
    }
  }

  addEdge(road, nodes) {
    const pts = new Float32Array(nodes.length * 2);
    const cum = new Float32Array(nodes.length);
    nodes.forEach((ni, i) => {
      pts[i * 2] = this.nx[ni];
      pts[i * 2 + 1] = this.ny[ni];
      if (i > 0) cum[i] = cum[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
    });
    const edge = {
      id: this.edges.length, road, nodes, pts, cum, len: cum[cum.length - 1],
      a: nodes[0], b: nodes[nodes.length - 1], stops: []
    };
    if (edge.len < 0.01) return;
    this.edges.push(edge);
    for (const [node, fwd] of [[edge.a, true], [edge.b, false]]) {
      if (!this.adj.has(node)) this.adj.set(node, []);
      this.adj.get(node).push({ edge, fwd });
    }
    for (let i = 0; i < nodes.length - 1; i++) {
      this.segments.set(`${nodes[i]},${nodes[i + 1]}`, { edge, i });
      this.segments.set(`${nodes[i + 1]},${nodes[i]}`, { edge, i });
    }
  }

  /** May a vehicle travel along this edge in this direction? mode: car, bike, police-car, police-bike */
  canTravel(edge, fwd, mode) {
    const road = edge.road;
    if (mode === 'car' || mode === 'police-car') {
      if (!road.carOK) return false;
      return fwd || mode === 'police-car' || !(road.flags & F.ONEWAY);
    }
    if (!road.bikeOK) return false;
    if (mode === 'police-bike' || fwd || !(road.flags & F.ONEWAY)) return true;
    return !!(road.flags & F.BIKE_CONTRAFLOW);
  }

  /** Position and unit direction at distance d along an edge (in the edge's own direction) */
  pointAt(edge, d) {
    const { pts, cum } = edge;
    if (d <= 0) d = 0;
    if (d >= edge.len) d = edge.len;
    let lo = 0;
    let hi = cum.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= d) lo = mid;
      else hi = mid;
    }
    const segLen = cum[hi] - cum[lo] || 1;
    const t = (d - cum[lo]) / segLen;
    const x0 = pts[lo * 2];
    const y0 = pts[lo * 2 + 1];
    const dx = pts[hi * 2] - x0;
    const dy = pts[hi * 2 + 1] - y0;
    const l = Math.hypot(dx, dy) || 1;
    return { x: x0 + dx * t, y: y0 + dy * t, dx: dx / l, dy: dy / l };
  }

  /** Point at distance s travelled along the edge in the given direction; dx/dy point in travel direction */
  travelPoint(edge, fwd, s) {
    const p = this.pointAt(edge, fwd ? s : edge.len - s);
    if (!fwd) {
      p.dx = -p.dx;
      p.dy = -p.dy;
    }
    return p;
  }

  /** Calls fn(edge, segIndex) for edge segments in grid cells within r metres of (x, y) */
  forEdgesNear(x, y, r, fn) {
    const cx0 = Math.floor((x - r - this.bounds.minX) / GRID);
    const cx1 = Math.floor((x + r - this.bounds.minX) / GRID);
    const cy0 = Math.floor((y - r - this.bounds.minY) / GRID);
    const cy1 = Math.floor((y + r - this.bounds.minY) / GRID);
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const list = this.grid.get(cy * 4096 + cx);
        if (!list) continue;
        for (let i = 0; i < list.length; i += 2) fn(list[i], list[i + 1]);
      }
    }
  }

  /** Closest point on any edge passing filter(edge), within maxDist. Returns { edge, along, x, y, dist, dx, dy } */
  nearestEdge(x, y, maxDist, filter = () => true) {
    let best = null;
    this.forEdgesNear(x, y, maxDist, (edge, i) => {
      if (!filter(edge)) return;
      const pts = edge.pts;
      const ax = pts[i * 2];
      const ay = pts[i * 2 + 1];
      const dx = pts[i * 2 + 2] - ax;
      const dy = pts[i * 2 + 3] - ay;
      const l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
      const px = ax + dx * t;
      const py = ay + dy * t;
      const dist = Math.hypot(x - px, y - py);
      if (dist <= maxDist && (!best || dist < best.dist)) {
        const l = Math.sqrt(l2);
        best = { edge, along: edge.cum[i] + t * l, x: px, y: py, dist, dx: dx / l, dy: dy / l };
      }
    });
    return best;
  }

  /** Edges whose paved surface covers (x, y) */
  edgesAt(x, y) {
    const found = new Set();
    this.forEdgesNear(x, y, 1, (edge, i) => {
      if (found.has(edge)) return;
      const pts = edge.pts;
      const ax = pts[i * 2];
      const ay = pts[i * 2 + 1];
      const dx = pts[i * 2 + 2] - ax;
      const dy = pts[i * 2 + 3] - ay;
      const l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
      if (Math.hypot(x - ax - dx * t, y - ay - dy * t) <= edge.road.width / 2 + 0.3) found.add(edge);
    });
    return [...found];
  }

  // ---------- Traffic lights ----------

  buildStops(signals) {
    this.stops = [];
    for (let i = 0; i < signals.length; i += 2) {
      const node = signals[i];
      const from = signals[i + 1];
      const seg = this.segments.get(`${node},${from}`);
      if (!seg) continue;
      const { edge } = seg;
      const fwd = edge.nodes[seg.i] === from;
      const along = fwd ? edge.cum[seg.i + 1] : edge.len - edge.cum[seg.i];
      const x = this.nx[node];
      const y = this.ny[node];
      const l = Math.hypot(x - this.nx[from], y - this.ny[from]) || 1;
      const stop = {
        id: this.stops.length, edge, fwd, along, x, y,
        dx: (x - this.nx[from]) / l, dy: (y - this.ny[from]) / l,
        road: edge.road, light: null
      };
      // Area of the road this stop line covers, measured to the right of the travel direction
      const half = edge.road.width / 2;
      const cycle = edge.road.sides & (fwd ? SIDE.CYCLE_RIGHT : SIDE.CYCLE_LEFT) ? 1.6 : 0;
      stop.from = edge.road.flags & F.ONEWAY ? -half : 0;
      stop.to = half + cycle;
      edge.stops.push(stop);
      this.stops.push(stop);
    }
  }

  addCrossing(node, type) {
    const roads = (this.roadsAtNode.get(node) || []).filter((r) => r.carOK || r.kind === 'cycleway');
    if (!roads.length) return;
    const road = roads.reduce((a, b) => (b.width > a.width ? b : a));
    const i = road.nodes.indexOf(node);
    const j = i < road.nodes.length - 1 ? i + 1 : i - 1;
    const dx = this.nx[road.nodes[j]] - this.nx[node];
    const dy = this.ny[road.nodes[j]] - this.ny[node];
    const l = Math.hypot(dx, dy) || 1;
    this.crossings.push({ x: this.nx[node], y: this.ny[node], dx: dx / l, dy: dy / l, width: road.width, type });
  }

  // ---------- Route finding ----------

  /**
   * Shortest route over the road graph from (x0, y0) to (x1, y1) for a travel mode.
   * Returns { points: [x, y, ...], length } or null.
   */
  route(x0, y0, x1, y1, mode) {
    const allowed = (e) => (mode === 'car' || mode === 'police-car' ? e.road.carOK : e.road.bikeOK);
    const startHit = this.nearestEdge(x0, y0, 80, allowed);
    const endHit = this.nearestEdge(x1, y1, 80, allowed);
    if (!startHit || !endHit) return null;

    // Dijkstra/A* from both ends of the start edge
    const dist = new Map();
    const prev = new Map();
    const heap = new MinHeap();
    const h = (node) => Math.hypot(this.nx[node] - x1, this.ny[node] - y1);
    const seed = (node, cost) => {
      if (cost < (dist.get(node) ?? Infinity)) {
        dist.set(node, cost);
        prev.set(node, null);
        heap.push(cost + h(node), node);
      }
    };
    if (this.canTravel(startHit.edge, false, mode)) seed(startHit.edge.a, startHit.along);
    if (this.canTravel(startHit.edge, true, mode)) seed(startHit.edge.b, startHit.edge.len - startHit.along);
    const goals = new Map();
    if (this.canTravel(endHit.edge, true, mode)) goals.set(endHit.edge.a, endHit.along);
    if (this.canTravel(endHit.edge, false, mode)) goals.set(endHit.edge.b, endHit.edge.len - endHit.along);

    let bestGoal = null;
    let bestCost = Infinity;
    let expanded = 0;
    while (heap.size && expanded < 60000) {
      const [f, node] = heap.pop();
      const g = dist.get(node);
      if (f - h(node) > g + 1e-6) continue;
      if (g >= bestCost) break;
      expanded++;
      if (goals.has(node) && g + goals.get(node) < bestCost) {
        bestCost = g + goals.get(node);
        bestGoal = node;
      }
      for (const { edge, fwd } of this.adj.get(node) || []) {
        if (!this.canTravel(edge, fwd, mode)) continue;
        const next = fwd ? edge.b : edge.a;
        const cost = g + edge.len;
        if (cost < (dist.get(next) ?? Infinity)) {
          dist.set(next, cost);
          prev.set(next, { edge, fwd, from: node });
          heap.push(cost + h(next), next);
        }
      }
    }
    if (bestGoal === null) {
      if (startHit.edge === endHit.edge) {
        return { points: [startHit.x, startHit.y, endHit.x, endHit.y], length: Math.abs(startHit.along - endHit.along) };
      }
      return null;
    }

    const steps = [];
    for (let node = bestGoal; prev.get(node); node = prev.get(node).from) steps.unshift(prev.get(node));
    // Through the node where the route leaves the start edge, also when that node is already the goal
    const first = steps.length ? steps[0].from : bestGoal;
    const points = [startHit.x, startHit.y, this.nx[first], this.ny[first]];
    for (const { edge, fwd } of steps) {
      const n = edge.pts.length >> 1;
      for (let k = 0; k < n; k++) {
        const idx = fwd ? k : n - 1 - k;
        points.push(edge.pts[idx * 2], edge.pts[idx * 2 + 1]);
      }
    }
    points.push(endHit.x, endHit.y);
    return { points, length: bestCost };
  }
}

class MinHeap {
  constructor() {
    this.keys = [];
    this.vals = [];
  }

  get size() {
    return this.keys.length;
  }

  push(key, val) {
    const { keys, vals } = this;
    let i = keys.length;
    keys.push(key);
    vals.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      keys[i] = keys[p];
      vals[i] = vals[p];
      i = p;
    }
    keys[i] = key;
    vals[i] = val;
  }

  pop() {
    const { keys, vals } = this;
    const top = [keys[0], vals[0]];
    const key = keys.pop();
    const val = vals.pop();
    if (keys.length) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= keys.length) break;
        if (c + 1 < keys.length && keys[c + 1] < keys[c]) c++;
        if (keys[c] >= key) break;
        keys[i] = keys[c];
        vals[i] = vals[c];
        i = c;
      }
      keys[i] = key;
      vals[i] = val;
    }
    return top;
  }
}
