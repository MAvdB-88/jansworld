/**
 * Paints the roads of the map: ink around everything paved, pavements, cycle lanes, surfaces and markings. Where roads
 * start, end and meet, their shapes come from roadLook.js. Used by render.js, also in a worker: nothing here may use
 * the page.
 */

import { F, SIDE } from './map.js';
import { INK, drawBikeSymbol, drawTurnArrow, tracePath, traceRings } from './style.js';
import { shapeAt, shapeLine, shapePieces } from './roadShape.js';
import { CYCLE_WIDTH, KERB, LAYER, RoadLook, WALK_WIDTH, inkPad, isStreet } from './roadLook.js';
import { islandsAt, stripsOf } from './roadGaps.js';

// Draw order of roads, lowest first; major roads are drawn over minor ones at junctions
export const ROAD_ORDER = ['steps', 'path', 'footway', 'bridleway', 'track', 'pedestrian', 'cycleway', 'service', 'busway',
  'living_street', 'residential', 'unclassified', 'tertiary_link', 'tertiary', 'secondary_link', 'secondary',
  'primary_link', 'primary', 'trunk_link', 'trunk', 'motorway_link', 'motorway'];
export const CAR_ROAD_MIN = ROAD_ORDER.indexOf('service');
/** A cycle path goes on over the exits of car parks and yards that it crosses */
export const paintOrder = ({ kind }) => (kind === 'cycleway' ? CAR_ROAD_MIN + 0.5 : ROAD_ORDER.indexOf(kind));

const MAJOR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'motorway_link', 'primary_link', 'secondary_link']);
const CYCLE_RED = '#dc5040';
const PAVEMENT = '#e4dccd';
const WHITE = '#fbfbf5';
const CYCLES = SIDE.CYCLE_LEFT | SIDE.CYCLE_RIGHT;
const WALKS = SIDE.WALK_LEFT | SIDE.WALK_RIGHT;
const OVER = 0.1;
const BOX_MARGIN = 12; // metres outside a tile where a junction can still have a corner in it
// Bays in a car park: metres wide, long, and from a junction
const BAY = 2.5;
const BAY_LENGTH = 4.6;
const BAY_CLEAR = 3.5;

function roadFill(road) {
  switch (road.kind) {
    case 'cycleway': return CYCLE_RED;
    case 'footway': case 'path': case 'bridleway': return '#eadfc8';
    case 'steps': return '#cfc6b6';
    case 'track': return '#d2b47c';
    case 'pedestrian': return '#f0ddb4';
    default:
      return road.flags & F.STONES ? '#c9876a' : '#5f6573';
  }
}

/** Bricks for klinker streets, speckles for asphalt, tiles for people; or null */
const texture = (road, pat) => (road.flags & F.STONES ? pat.bricks
  : road.kind === 'footway' || road.kind === 'pedestrian' ? pat.tiles
    : isStreet(road) && road.kind !== 'track' ? pat.asphalt : null);

/** Strokes a line in dashes of about this length, with a whole one at both ends */
function strokeDashed(ctx, line, dash, gap) {
  let length = 0;
  for (let i = 2; i < line.length; i += 2) length += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
  if (length < dash / 2) return;
  const n = Math.max(1, Math.round((length + gap) / (dash + gap)));
  const scale = length / (n * dash + (n - 1) * gap);
  ctx.setLineDash(n > 1 ? [dash * scale, gap * scale] : []);
  ctx.beginPath();
  tracePath(ctx, line, false);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Do two lines [x0, y0, x1, y1] cross? */
function isAcross([ax, ay, bx, by], [cx, cy, dx, dy]) {
  const side = (px, py, qx, qy, x, y) => (qx - px) * (y - py) - (qy - py) * (x - px);
  return side(ax, ay, bx, by, cx, cy) * side(ax, ay, bx, by, dx, dy) < 0 && side(cx, cy, dx, dy, ax, ay) * side(cx, cy, dx, dy, bx, by) < 0;
}

export class RoadPainter {
  /** areaTypeAt(x, y): the kind of area there (render.js) */
  constructor(map, areaTypeAt) {
    this.map = map;
    this.areaTypeAt = areaTypeAt;
    this.look = new RoadLook(map, paintOrder, roadFill, (x, y) => areaTypeAt(x, y) === 'water');
    this.lots = new Map(); // road -> its bays in a car park (rowsOf), or null when it is not in one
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
  }

  /**
   * Paints roads that are all on the same level, sorted by ROAD_ORDER; box: the part of the map that is painted; lots: the
   * car parks there, and repaint(): paints the ground again
   */
  paint(ctx, roads, box, pat, { lots = [], repaint } = {}) {
    if (!roads.length) return;
    const { look } = this;
    look.tidy();
    const { level } = roads[0];
    const around = { minX: box.minX - BOX_MARGIN, minY: box.minY - BOX_MARGIN, maxX: box.maxX + BOX_MARGIN, maxY: box.maxY + BOX_MARGIN };
    const nodes = [...look.nodesIn(roads, around)];
    const corners = nodes.flatMap((node) => look.cornersAt(node)).filter((c) => c.road.level === level);
    // What is left over between roads on the ground (on a bridge that is air)
    const plain = (road) => !!this.baysOf(road);
    const islands = level ? [] : [...new Set(nodes.flatMap((node) => islandsAt(look, node)))];
    const strips = level ? [] : roads.flatMap((road) => stripsOf(look, road, plain, (x, y) => this.isLot(x, y)));
    // over: how wide a line goes round it, over what is next to it, so nothing is seen between them
    const fill = (shape, over = 0) => {
      if (!shape) return;
      ctx.beginPath();
      tracePath(ctx, shape, true);
      ctx.fill();
      if (!over) return;
      ctx.lineWidth = over;
      ctx.stroke();
    };
    const band = (road, edge, pad, twice = true) => {
      const { polygon, line, width } = look.band(road, edge, pad);
      fill(polygon);
      if (!line || !twice) return;
      ctx.beginPath();
      tracePath(ctx, line, false);
      ctx.lineWidth = width;
      ctx.stroke();
    };
    const use = (style) => (ctx.fillStyle = ctx.strokeStyle = style);
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    /** Paints the surface of a road, or something with that surface */
    const paveIt = (road, shape) => {
      [roadFill(road), texture(road, pat)].forEach((style, i) => {
        if (!style) return;
        use(style);
        if (shape) fill(shape, i ? 0 : OVER);
        else band(road, LAYER.CAR, 0, !i); // (a pattern gets darker when it is painted twice)
      });
      if (road.kind === 'steps' && !shape) this.paintTreads(ctx, road);
    };
    // 1. Ink around everything paved, like a cartoon drawing. The ways in a car park are part of it, and so is the end of
    // its exits
    const inked = roads.filter((r) => !plain(r));
    const touches = (r) => lots.some(({ bbox }) => bbox.minX < r.bbox.maxX && bbox.maxX > r.bbox.minX && bbox.minY < r.bbox.maxY && bbox.maxY > r.bbox.minY);
    const exits = inked.filter((r) => r.kind === 'service' && touches(r));
    use(INK);
    if (exits.length) {
      for (const r of exits) band(r, LAYER.OUTER, inkPad(r));
      ctx.save();
      traceRings(ctx, lots.flatMap((lot) => lot.rings));
      ctx.clip('evenodd');
      traceRings(ctx, exits.map((r) => look.band(r, LAYER.OUTER, inkPad(r) + 0.15).polygon));
      ctx.clip();
      repaint();
      ctx.restore();
    }
    for (const r of inked) if (!exits.includes(r)) band(r, LAYER.OUTER, inkPad(r));
    const edged = corners.filter((c) => !c.roads.some(plain) && !(c.ink && c.roads.every((r) => exits.includes(r)) && this.isLot(c.ink[0], c.ink[1])));
    for (const c of edged) fill(c.ink);
    this.paintGaps(ctx, [...strips, ...islands.filter((island) => island.paved)], edged, fill, pat);
    // (A path that is so short that it does not come out from under a road lies under its cycle lane and pavement too)
    const hidden = (r) => !isStreet(r) && r.kind !== 'cycleway' && look.band(r, LAYER.CAR).under;
    for (const r of roads) if (hidden(r)) paveIt(r);
    // 2. Pavements with tiles
    const walks = roads.filter((r) => r.sides & WALKS);
    for (const style of [PAVEMENT, pat.tiles]) {
      use(style);
      for (const r of walks) band(r, LAYER.OUTER, 0, style === PAVEMENT);
      for (const c of [...corners, ...islands]) fill(c.pavement, style === PAVEMENT ? OVER : 0);
    }
    // 3. Kerbs between the pavement and the rest
    use(INK);
    for (const r of roads) if (r.sides & (WALKS | CYCLES)) band(r, LAYER.CYCLE, KERB);
    for (const c of corners) fill(c.kerb);
    // 4. Cycle lanes: red strips beside the carriageway
    use(CYCLE_RED);
    for (const r of roads) if (r.sides & CYCLES) band(r, LAYER.CYCLE, 0);
    for (const c of corners) fill(c.cycle, OVER);
    // 5. Surfaces, the most important road on top; what lies between roads belongs under those
    const surfaces = [...islands, ...corners].filter((c) => c.surface).map(({ road, surface, under }) => ({ road, surface, order: under ?? paintOrder(road) }));
    surfaces.push(...roads.filter((r) => !hidden(r)).map((road) => ({ road, order: look.band(road, LAYER.CAR).under ? -1 : paintOrder(road) })));
    surfaces.sort((a, b) => a.order - b.order);
    for (const { road, surface } of surfaces) paveIt(road, surface);
    this.paintBays(ctx, roads);
    this.paintMarkings(ctx, roads);
  }

  /** Where a road goes on on a bridge: no line is seen between the two */
  paintSeams(ctx, mouths) {
    ctx.lineWidth = 0.14;
    for (const { road, x, y, dx, dy, level, side, end } of mouths) {
      if (level < 0 || side || road.deck?.wood) continue;
      // (Not where a path comes out on the middle of a street)
      const node = road.nodes[end ? road.nodes.length - 1 : 0];
      if (!isStreet(road) && this.map.roadsAtNode.get(node).some(isStreet)) continue;
      const line = (from, to, color) => {
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(x - dy * from, y + dx * from);
        ctx.lineTo(x - dy * to, y + dx * to);
        ctx.stroke();
      };
      const w = road.width / 2;
      line(0.05 - w, w - 0.05, roadFill(road));
      for (const right of [-1, 1]) {
        const k = end ? -right : right; // (seen from the end, left and right change places)
        const lane = road.sides & (right < 0 ? SIDE.CYCLE_LEFT : SIDE.CYCLE_RIGHT) ? CYCLE_WIDTH : 0;
        if (lane) line(k * (w + 0.05), k * (w + lane - 0.05), CYCLE_RED);
        if (road.sides & (right < 0 ? SIDE.WALK_LEFT : SIDE.WALK_RIGHT)) line(k * (w + lane + 0.2), k * (w + lane + WALK_WIDTH - 0.1), PAVEMENT);
      }
    }
  }

  /**
   * Narrow strips and small islands between roads: paved, with a thin line along those roads and round their corners, but
   * not along a pavement (roadGaps.js)
   */
  paintGaps(ctx, gaps, corners, fill, pat) {
    if (!gaps.length) return;
    const stroke = (lines) => {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2 * KERB;
      ctx.beginPath();
      for (const line of lines) tracePath(ctx, line, false);
      ctx.stroke();
    };
    stroke(gaps.flatMap((gap) => gap.ends || []));
    ctx.fillStyle = ctx.strokeStyle = PAVEMENT;
    for (const { polygon } of gaps) fill(polygon, 2 * KERB);
    ctx.fillStyle = pat.tiles;
    for (const { polygon } of gaps) fill(polygon);
    stroke([...new Set(gaps.flatMap((gap) => gap.roads))].flatMap((road) => {
      const { left, right } = this.look.band(road, LAYER.OUTER);
      return [road.sides & SIDE.WALK_LEFT ? [] : left, road.sides & SIDE.WALK_RIGHT ? [] : right].filter((line) => line.length);
    }));
    ctx.fillStyle = INK;
    for (const c of corners) if (!c.pavement) fill(c.thin?.());
  }

  /** The steps of a staircase */
  paintTreads(ctx, road) {
    ctx.strokeStyle = 'rgba(70, 60, 60, 0.55)';
    ctx.lineWidth = 0.09;
    ctx.beginPath();
    for (const line of this.look.openLines(road)) {
      this.walk(line, 0.4, 0.25, 0, (x, y, dx, dy) => {
        const w = road.width / 2;
        ctx.moveTo(x - dy * w, y + dx * w);
        ctx.lineTo(x + dy * w, y - dx * w);
      });
    }
    ctx.stroke();
  }

  /** Calls fn(x, y, dx, dy) every step metres along a line, from first metres after its start to last metres before its end */
  walk(line, step, first, last, fn) {
    let total = 0;
    for (let i = 2; i < line.length; i += 2) total += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
    let next = first;
    let walked = 0;
    for (let i = 2; i < line.length; i += 2) {
      const dx = line[i] - line[i - 2];
      const dy = line[i + 1] - line[i - 1];
      const l = Math.hypot(dx, dy);
      for (; l && next <= walked + l && next <= total - last; next += step) {
        const t = (next - walked) / l;
        fn(line[i - 2] + dx * t, line[i - 1] + dy * t, dx / l, dy / l);
      }
      walked += l;
    }
  }

  // ---------- Markings ----------

  paintMarkings(ctx, roads) {
    // (They stop at junctions)
    ctx.strokeStyle = WHITE;
    ctx.lineCap = 'round';
    for (const r of roads) {
      const s = r.shape;
      const major = MAJOR.has(r.kind);
      if (!s || r.flags & F.STONES) continue;
      if (major && !(r.flags & F.ONEWAY) && r.width >= 5.5) {
        ctx.lineWidth = 0.25;
        for (const piece of shapePieces(s, s.trim0, s.len - s.trim1)) strokeDashed(ctx, shapeLine(piece, 0), 2.5, 4);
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
      if (r.flags & F.ONEWAY && ROAD_ORDER.indexOf(r.kind) >= CAR_ROAD_MIN) this.paintOnewayArrows(ctx, r);
    }
    ctx.lineCap = 'butt';
    // Dashed line between carriageway and cycle lane
    ctx.lineWidth = 0.22;
    for (const r of roads) {
      if (!(r.sides & CYCLES)) continue;
      const s = r.shape;
      const { stops } = this.look.entry(r);
      for (const side of [-1, 1]) {
        if (!(r.sides & (side < 0 ? SIDE.CYCLE_LEFT : SIDE.CYCLE_RIGHT))) continue;
        const [from, to] = [0, 1].map((end) => Math.max(end ? s.trim1 : s.trim0, stops?.[`${side},${end}`] || 0));
        for (const piece of shapePieces(s, from, s.len - to)) strokeDashed(ctx, shapeLine(piece, side), 1, 1);
      }
    }
    // Centre line on two-way cycle paths, and painted bike symbols
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 0.12;
    for (const r of roads) {
      if (r.kind !== 'cycleway' || r.flags & F.ONEWAY || r.width < 2.5) continue;
      for (const line of this.look.openLines(r, 0.6)) strokeDashed(ctx, line, 1, 2);
    }
    for (const r of roads) if (r.kind === 'cycleway' && r.width >= 2) this.paintBikeSymbols(ctx, r);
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

  /** A painted bike every 30 metres along a cycle path; one per direction on two-way paths, each on its own side */
  paintBikeSymbols(ctx, r) {
    const oneway = r.flags & F.ONEWAY;
    const off = oneway ? 0 : r.width / 4;
    for (const line of this.look.openLines(r, 1.2)) {
      this.walk(line, 30, 12, oneway ? 3 : 0.8, (x, y, dx, dy) => {
        drawBikeSymbol(ctx, x - dy * off, y + dx * off, dx, dy);
        if (off) drawBikeSymbol(ctx, x + dy * off, y - dx * off, -dx, -dy);
        else drawTurnArrow(ctx, x + dx * 2.4, y + dy * 2.4, dx, dy, ['through'], 0.4); // which way to ride
      });
    }
  }

  /** level: only those on roads on this level */
  paintCrossings(ctx, crossings, level) {
    for (const c of crossings) {
      if (c.level !== level) continue;
      const half = c.width / 2;
      ctx.save();
      ctx.transform(c.dx, c.dy, -c.dy, c.dx, c.x, c.y); // u along the road, v across it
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

  paintStopLines(ctx, stops, level) {
    ctx.fillStyle = '#f4f4f0';
    for (const s of stops) {
      if (s.level !== level) continue;
      ctx.save();
      ctx.transform(s.dx, s.dy, -s.dy, s.dx, s.x, s.y);
      ctx.fillRect(-0.9, s.from, 0.35, s.to - s.from);
      ctx.restore();
    }
  }

  // ---------- Car parks ----------

  isLot(x, y) {
    return this.areaTypeAt(x, y) === 'parking';
  }

  /** The lines between the bays along a way in a car park: [x0, y0, x1, y1], or null when this is no such way */
  baysOf(road) {
    const lot = this.rowsOf(road);
    if (!lot || lot.bays) return lot && lot.bays;
    // Where the bays of two ways would lie over each other, the way with the most of them has them
    const count = ({ rows }) => rows.reduce((n, row) => n + row.length, 0);
    const mine = count(lot);
    const isTaken = (bay) => {
      let taken = false;
      this.map.forEdgesNear((bay[0] + bay[2]) / 2, (bay[1] + bay[3]) / 2, BAY_LENGTH * 2 + 3, ({ road: other }) => {
        if (taken || other === road) return;
        const theirs = this.rowsOf(other);
        const more = theirs ? count(theirs) - mine || road.id - other.id : 0;
        taken = more > 0 && theirs.rows.some((row) => row.some((b) => isAcross(bay, b)));
      });
      return taken;
    };
    return (lot.bays = lot.rows.map((row) => row.filter((bay) => !isTaken(bay))).filter((row) => row.length > 2).flat());
  }

  /** ... before we look at the ways beside it: { rows: lists of those lines } */
  rowsOf(road) {
    if (!(road.flags & F.SERVICE_MINOR) || road.level) return null;
    const known = this.lots.get(road);
    if (known !== undefined) return known;
    const inside = (x, y) => this.isLot(x, y);
    let points = 0;
    let parked = 0;
    this.walk(road.pts, 3, 1.5, 0, (x, y) => {
      points++;
      if (inside(x, y)) parked++;
    });
    const lot = points && parked / points > 0.6 ? { rows: this.findRows(road, inside) } : null;
    this.lots.set(road, lot);
    return lot;
  }

  findRows(road, inside) {
    const { map } = this;
    const { nodes, pts } = road;
    const rows = [];
    const free = (x, y) => inside(x, y) && !map.nearestEdge(x, y, 6, (e) => e.road !== road && e.road.level === 0 && isStreet(e.road))?.edge;
    let line = [pts[0], pts[1]];
    for (let i = 1; i < nodes.length; i++) {
      line.push(pts[i * 2], pts[i * 2 + 1]);
      if (i < nodes.length - 1 && map.roadsAtNode.get(nodes[i]).length < 2) continue;
      for (const side of [-1, 1]) {
        let row = [];
        const end = () => {
          if (row.length > 2) rows.push(row);
          row = [];
        };
        // (On the inside of a bend they come close to each other)
        const crowded = (bay) => row.some((b) => Math.hypot(b[2] - bay[2], b[3] - bay[3]) < BAY * 0.7) || [...rows, row].some((other) => other.some((b) => isAcross(b, bay)));
        this.walk(line, BAY, BAY_CLEAR, BAY_CLEAR, (x, y, dx, dy) => {
          const [nx, ny] = [-dy * side, dx * side];
          const w = road.width / 2;
          const ok = [0.6, BAY_LENGTH / 2, BAY_LENGTH].every((d) => inside(x + nx * (w + d), y + ny * (w + d))) && free(x + nx * (w + BAY_LENGTH), y + ny * (w + BAY_LENGTH));
          const bay = [x + nx * (w + 0.1), y + ny * (w + 0.1), x + nx * (w + BAY_LENGTH), y + ny * (w + BAY_LENGTH)];
          if (ok && !crowded(bay)) row.push(bay);
          else end();
        });
        end();
      }
      line = [pts[i * 2], pts[i * 2 + 1]];
    }
    return rows;
  }

  paintBays(ctx, roads) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 0.14;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    for (const r of roads) {
      for (const [x0, y0, x1, y1] of this.baysOf(r) || []) {
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
      }
    }
    ctx.stroke();
  }
}
