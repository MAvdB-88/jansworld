/**
 * Fast route finding (A*) on a compact copy of the road graph made of typed arrays, so it can run in a
 * Web Worker as well as on the main thread. Build the graph with buildGraph(map) and pass it to
 * createRouter(graph).
 */

// Travel modes
export const MODE = { car: 0, bike: 1, 'police-car': 2, 'police-bike': 3, walk: 3 }; // 3: both ways through one-way streets

const CAR_OK = 1;
const BIKE_OK = 2;
const ONEWAY = 4;
const CONTRAFLOW = 8;
const LEAVES = 16; // goes over the edge of the map: only for whoever starts or ends on it

/** Copies the road graph of a GoudaMap into typed arrays (structured-clone friendly) */
export function buildGraph(map, F) {
  const index = new Map(); // map node id -> compact index
  for (const node of map.adj.keys()) index.set(node, index.size);
  const n = index.size;
  const e = map.edges.length;
  const nodeX = new Float32Array(n);
  const nodeY = new Float32Array(n);
  for (const [node, i] of index) {
    nodeX[i] = map.nx[node];
    nodeY[i] = map.ny[node];
  }
  const edgeA = new Int32Array(e);
  const edgeB = new Int32Array(e);
  const edgeLen = new Float32Array(e);
  const edgeFlags = new Uint8Array(e);
  const ptsStart = new Int32Array(e + 1);
  let total = 0;
  for (const edge of map.edges) total += edge.pts.length;
  const pts = new Float32Array(total);
  let offset = 0;
  map.edges.forEach((edge, i) => {
    edgeA[i] = index.get(edge.a);
    edgeB[i] = index.get(edge.b);
    edgeLen[i] = edge.len;
    const r = edge.road;
    edgeFlags[i] = (r.carOK ? CAR_OK : 0) | (r.bikeOK ? BIKE_OK : 0) | (r.flags & F.ONEWAY ? ONEWAY : 0) |
      (r.flags & F.BIKE_CONTRAFLOW ? CONTRAFLOW : 0) | (edge.leaves ? LEAVES : 0);
    ptsStart[i] = offset;
    pts.set(edge.pts, offset);
    offset += edge.pts.length;
  });
  ptsStart[e] = offset;
  // Adjacency in compressed rows: for node i, entries adjStart[i] .. adjStart[i + 1] - 1
  const adjStart = new Int32Array(n + 1);
  for (let i = 0; i < e; i++) {
    adjStart[edgeA[i] + 1]++;
    adjStart[edgeB[i] + 1]++;
  }
  for (let i = 0; i < n; i++) adjStart[i + 1] += adjStart[i];
  const fill = adjStart.slice(0, n);
  const adjEdge = new Int32Array(adjStart[n]);
  const adjFwd = new Uint8Array(adjStart[n]);
  for (let i = 0; i < e; i++) {
    adjEdge[fill[edgeA[i]]] = i;
    adjFwd[fill[edgeA[i]]++] = 1;
    adjEdge[fill[edgeB[i]]] = i;
    adjFwd[fill[edgeB[i]]++] = 0;
  }
  return { nodeX, nodeY, edgeA, edgeB, edgeLen, edgeFlags, ptsStart, pts, adjStart, adjEdge, adjFwd };
}

function canTravel(flags, fwd, mode) {
  if (mode === 0 || mode === 2) {
    if (!(flags & CAR_OK)) return false;
    return fwd || mode === 2 || !(flags & ONEWAY);
  }
  if (!(flags & BIKE_OK)) return false;
  if (mode === 3 || fwd || !(flags & ONEWAY)) return true;
  return !!(flags & CONTRAFLOW);
}

/**
 * Returns route(mode, start, end): start and end are { edge, along, x, y } (the nearest point on an edge,
 * from GoudaMap.nearestEdge). The result is { points: Float32Array [x, y, ...], length } or null.
 */
export function createRouter(g) {
  const n = g.nodeX.length;
  const dist = new Float64Array(n);
  const seen = new Int32Array(n); // search number in which dist[i] was set
  const prevEdge = new Int32Array(n);
  const prevNode = new Int32Array(n);
  const prevFwd = new Uint8Array(n);
  let search = 0;
  let heapKeys = new Float64Array(1024);
  let heapVals = new Int32Array(1024);
  let heapSize = 0;

  const push = (key, val) => {
    if (heapSize === heapKeys.length) {
      const k = new Float64Array(heapSize * 2);
      k.set(heapKeys);
      heapKeys = k;
      const v = new Int32Array(heapSize * 2);
      v.set(heapVals);
      heapVals = v;
    }
    let i = heapSize++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapKeys[p] <= key) break;
      heapKeys[i] = heapKeys[p];
      heapVals[i] = heapVals[p];
      i = p;
    }
    heapKeys[i] = key;
    heapVals[i] = val;
  };
  let popKey = 0;
  const pop = () => {
    const top = heapVals[0];
    popKey = heapKeys[0];
    const key = heapKeys[--heapSize];
    const val = heapVals[heapSize];
    let i = 0;
    for (;;) {
      let c = i * 2 + 1;
      if (c >= heapSize) break;
      if (c + 1 < heapSize && heapKeys[c + 1] < heapKeys[c]) c++;
      if (heapKeys[c] >= key) break;
      heapKeys[i] = heapKeys[c];
      heapVals[i] = heapVals[c];
      i = c;
    }
    heapKeys[i] = key;
    heapVals[i] = val;
    return top;
  };

  const edgePoint = (edge, k) => g.pts[g.ptsStart[edge] + k];

  /** Straight along one edge, from one point on it to another */
  const alongEdge = (start, end) => {
    const fwd = end.along >= start.along;
    const between = [];
    const first = g.ptsStart[start.edge];
    let d = 0;
    for (let k = first; k < g.ptsStart[start.edge + 1]; k += 2) {
      if (k > first) d += Math.hypot(g.pts[k] - g.pts[k - 2], g.pts[k + 1] - g.pts[k - 1]);
      if (d > Math.min(start.along, end.along) && d < Math.max(start.along, end.along)) between.push([g.pts[k], g.pts[k + 1]]);
    }
    if (!fwd) between.reverse();
    return { points: new Float32Array([start.x, start.y, ...between.flat(), end.x, end.y]), length: Math.abs(end.along - start.along) };
  };

  return function route(modeName, start, end) {
    const mode = MODE[modeName] ?? 1;
    search++;
    heapSize = 0;
    const tx = end.x;
    const ty = end.y;
    const h = (i) => {
      const dx = g.nodeX[i] - tx;
      const dy = g.nodeY[i] - ty;
      return Math.sqrt(dx * dx + dy * dy); // much faster than Math.hypot
    };
    const seed = (node, cost) => {
      if (seen[node] === search && dist[node] <= cost) return;
      seen[node] = search;
      dist[node] = cost;
      prevEdge[node] = -1;
      push(cost + h(node), node);
    };
    const sFlags = g.edgeFlags[start.edge];
    const sLen = g.edgeLen[start.edge];
    if (canTravel(sFlags, false, mode)) seed(g.edgeA[start.edge], start.along);
    if (canTravel(sFlags, true, mode)) seed(g.edgeB[start.edge], sLen - start.along);

    // Reaching the end point: enter its edge at a (going forward) or at b (going backward)
    const eFlags = g.edgeFlags[end.edge];
    const goalA = canTravel(eFlags, true, mode) ? g.edgeA[end.edge] : -1;
    const goalB = canTravel(eFlags, false, mode) ? g.edgeB[end.edge] : -1;
    const toGoalA = end.along;
    const toGoalB = g.edgeLen[end.edge] - end.along;

    let best = -1;
    // On the same edge already, and allowed to go that way: no need to go by way of a junction, unless that is shorter
    const direct = start.edge === end.edge && canTravel(sFlags, end.along >= start.along, mode);
    let bestCost = direct ? Math.abs(end.along - start.along) : Infinity;
    let expanded = 0;
    while (heapSize && expanded < 200000) {
      const node = pop();
      const d = dist[node];
      if (popKey - h(node) > d + 1e-6) continue; // stale entry
      if (d >= bestCost) break;
      expanded++;
      if (node === goalA && d + toGoalA < bestCost) {
        bestCost = d + toGoalA;
        best = node;
      }
      if (node === goalB && d + toGoalB < bestCost) {
        bestCost = d + toGoalB;
        best = node;
      }
      for (let k = g.adjStart[node]; k < g.adjStart[node + 1]; k++) {
        const edge = g.adjEdge[k];
        const fwd = g.adjFwd[k] === 1;
        if (g.edgeFlags[edge] & LEAVES || !canTravel(g.edgeFlags[edge], fwd, mode)) continue;
        const next = fwd ? g.edgeB[edge] : g.edgeA[edge];
        const cost = d + g.edgeLen[edge];
        if (seen[next] !== search || cost < dist[next]) {
          seen[next] = search;
          dist[next] = cost;
          prevEdge[next] = edge;
          prevNode[next] = node;
          prevFwd[next] = fwd ? 1 : 0;
          push(cost + h(next), next);
        }
      }
    }
    if (best < 0) {
      return start.edge === end.edge ? alongEdge(start, end) : null;
    }

    // Walk back from the goal to the start
    const steps = [];
    let node = best;
    while (prevEdge[node] >= 0) {
      steps.push(prevEdge[node], prevFwd[node]);
      node = prevNode[node];
    }
    let count = 4;
    for (let s = 0; s < steps.length; s += 2) count += g.ptsStart[steps[s] + 1] - g.ptsStart[steps[s]];
    const points = new Float32Array(count + 2);
    let o = 0;
    points[o++] = start.x;
    points[o++] = start.y;
    points[o++] = g.nodeX[node]; // where the route leaves the start edge
    points[o++] = g.nodeY[node];
    for (let s = steps.length - 2; s >= 0; s -= 2) {
      const edge = steps[s];
      const fwd = steps[s + 1] === 1;
      const m = (g.ptsStart[edge + 1] - g.ptsStart[edge]) >> 1;
      for (let k = 0; k < m; k++) {
        const idx = fwd ? k : m - 1 - k;
        points[o++] = edgePoint(edge, idx * 2);
        points[o++] = edgePoint(edge, idx * 2 + 1);
      }
    }
    points[o++] = end.x;
    points[o++] = end.y;
    return { points: o === points.length ? points : points.slice(0, o), length: bestCost };
  };
}
