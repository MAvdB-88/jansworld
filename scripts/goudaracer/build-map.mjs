// Turns raw OpenStreetMap data for Gouda (from fetch-osm.mjs) into the compact map the game loads.
//
//   node scripts/goudaracer/build-map.mjs <raw.json> [public/goudaracer/gouda-map.json]
//
// Road entries: [kind, width (dm), flags, maxspeed, name, sides, ...nodes]; sides bits: 1 cycle lane left,
// 2 cycle lane right, 4 sidewalk left, 8 sidewalk right (relative to the stored node order).
// Lanes: flat [road, lanes forward, lanes backward, turn forward, turn backward, ...]; turn values index
// `turns`, which holds OSM turn:lanes strings ("left|through|through;right"), lanes listed left to right.
// Buildings: [style * 16 + levels, ...outline]; courtyards: [building index, ...outline of the hole].
// Solar panels on roofs: [building index, ...outline].
// Decks: flat [road, left, right, closed, ...]: for the bridges, how far (dm) the edges of the deck are from the middle
// of the road; closed: 1 when it starts with a jetty in the water, 2 when it ends with one, 3 both; 4 more when it is made
// of wood.
// Bridges and tunnels start and end exactly where you change from one level to the other (structures.mjs).
// Lines rail1 and rail2 are railways on a viaduct at that level.
// Places (special buildings with an emblem): [kind, x, y, emblem radius, building index or -1, name].
// Coordinates are projected to metres around ORIGIN (x east, y south, so north is up on screen) and
// stored as whole decimetres. Polygons and lines are delta-encoded: [x0, y0, dx1, dy1, ...].
// Map data © OpenStreetMap contributors, available under the Open Database Licence (ODbL).

import { readFile, writeFile } from 'node:fs/promises';
import { PLACE_KINDS, placeKind, locatePlaces, pointInRing, ringArea } from './places.mjs';
import { BUILDING_CORRECTIONS } from './corrections.mjs';
import { F_BRIDGE, F_TUNNEL, F_PASSAGE, fitStructures, sortTunnels, waterMap, waterUnder } from './structures.mjs';
import { dropStubs, evenSides, joinDoubles, tidyPieces, tidyStreams, unhook, withoutThinParts } from './tidy.mjs';

const [input, output = 'public/goudaracer/gouda-map.json'] = process.argv.slice(2);
if (!input) {
  console.error('Usage: node scripts/goudaracer/build-map.mjs <raw.json> [output.json]');
  process.exit(1);
}

// Keep in step with BBOX in fetch-osm.mjs
const BBOX = { south: 51.993, west: 4.655, north: 52.043, east: 4.762 };
const ORIGIN = { lat: 52.018, lon: 4.7085 };
const KY = 111132.954 - 559.822 * Math.cos(2 * ORIGIN.lat * Math.PI / 180);
const KX = 111412.84 * Math.cos(ORIGIN.lat * Math.PI / 180);
const project = (lat, lon) => [Math.round((lon - ORIGIN.lon) * KX * 10), Math.round((ORIGIN.lat - lat) * KY * 10)];

const raw = JSON.parse(await readFile(input, 'utf8'));
const nodes = new Map();
const ways = new Map();
const relations = [];
for (const e of raw.elements) {
  if (e.type === 'node') {
    const prev = nodes.get(e.id);
    nodes.set(e.id, { xy: project(e.lat, e.lon), tags: e.tags || prev?.tags });
  } else if (e.type === 'way') {
    // Ways that are part of a relation come a second time, without their tags
    if (!ways.get(e.id)?.tags) ways.set(e.id, e);
  } else if (e.type === 'relation') {
    relations.push(e);
  }
}

// ---------- Helpers ----------

const table = () => {
  const list = [];
  const index = new Map();
  return {
    list,
    id(value) {
      if (!index.has(value)) {
        index.set(value, list.length);
        list.push(value);
      }
      return index.get(value);
    }
  };
};

function deltaEncode(points) {
  const out = [];
  let px = 0;
  let py = 0;
  points.forEach(([x, y], i) => {
    out.push(i === 0 ? x : x - px, i === 0 ? y : y - py);
    px = x;
    py = y;
  });
  return out;
}

// Douglas-Peucker on [x, y] points (decimetres)
function simplify(points, tolerance) {
  if (points.length <= 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a];
    const [bx, by] = points[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    let worst = -1;
    let worstDist = tolerance;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((points[i][0] - ax) * dy - (points[i][1] - ay) * dx) / len;
      if (d > worstDist) {
        worst = i;
        worstDist = d;
      }
    }
    if (worst >= 0) {
      keep[worst] = 1;
      stack.push([a, worst], [worst, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

// Simplifies a closed ring (first point equals last) by splitting it at the point farthest from the start
function simplifyRing(points, tolerance) {
  let far = 0;
  let farDist = -1;
  points.forEach(([x, y], i) => {
    const d = (x - points[0][0]) ** 2 + (y - points[0][1]) ** 2;
    if (d > farDist) {
      far = i;
      farDist = d;
    }
  });
  if (far === 0) return points;
  return [...simplify(points.slice(0, far + 1), tolerance).slice(0, -1), ...simplify(points.slice(far), tolerance)];
}

const wayPoints = (way) => way.nodes.map((id) => nodes.get(id).xy);
const isClosed = (way) => way.nodes.length > 3 && way.nodes[0] === way.nodes[way.nodes.length - 1];

// Joins the member ways of a multipolygon into closed rings
function assembleRings(memberWays) {
  const pending = memberWays.map((w) => [...w.nodes]);
  const rings = [];
  while (pending.length) {
    let ring = pending.shift();
    let grown = true;
    while (ring[0] !== ring[ring.length - 1] && grown) {
      grown = false;
      for (let i = 0; i < pending.length; i++) {
        const seg = pending[i];
        const end = ring[ring.length - 1];
        if (seg[0] === end) ring = ring.concat(seg.slice(1));
        else if (seg[seg.length - 1] === end) ring = ring.concat([...seg].reverse().slice(1));
        else if (seg[seg.length - 1] === ring[0]) ring = seg.concat(ring.slice(1));
        else if (seg[0] === ring[0]) ring = [...seg].reverse().concat(ring.slice(1));
        else continue;
        pending.splice(i, 1);
        grown = true;
        break;
      }
    }
    if (ring.length > 3) rings.push(ring.map((id) => nodes.get(id).xy));
  }
  return rings;
}

// ---------- Areas ----------

function areaType(tags) {
  if (!tags) return null;
  if (tags.leisure === 'swimming_pool') return 'water';
  if (tags.natural === 'water' || tags.waterway === 'riverbank' || ['basin', 'reservoir'].includes(tags.landuse)) return 'water';
  if (tags.man_made === 'bridge') return 'bridge';
  if (tags.amenity === 'parking') return 'parking';
  if (tags.highway && tags.area === 'yes' && ['pedestrian', 'footway', 'service', 'living_street'].includes(tags.highway)) return 'plaza';
  if (tags.railway === 'platform' || tags.highway === 'platform') return 'platform';
  if (['pitch', 'track'].includes(tags.leisure)) return 'pitch';
  if (tags.leisure === 'playground') return 'playground';
  if (tags.leisure === 'park' || tags.leisure === 'garden' || tags.leisure === 'golf_course') return 'park';
  if (tags.leisure === 'sports_centre') return 'sports';
  if (['wood', 'scrub'].includes(tags.natural) || tags.landuse === 'forest') return 'wood';
  if (tags.natural === 'wetland') return 'wetland';
  if (['grass', 'village_green', 'recreation_ground', 'flowerbed'].includes(tags.landuse) || tags.natural === 'grassland') return 'grass';
  if (['farmland', 'meadow', 'orchard', 'plant_nursery', 'greenhouse_horticulture'].includes(tags.landuse)) return 'farmland';
  if (tags.landuse === 'allotments') return 'allotments';
  if (tags.landuse === 'cemetery') return 'cemetery';
  if (['residential', 'farmyard'].includes(tags.landuse)) return 'residential';
  if (['commercial', 'retail'].includes(tags.landuse)) return 'commercial';
  if (['industrial', 'railway', 'construction', 'brownfield', 'depot', 'garages'].includes(tags.landuse)) return 'industrial';
  return null;
}

// Draw order of areas, lowest first
const AREA_ORDER = ['residential', 'commercial', 'industrial', 'farmland', 'allotments', 'cemetery', 'grass', 'wetland',
  'park', 'wood', 'sports', 'pitch', 'playground', 'terrace', 'water', 'parking', 'plaza', 'platform'];

const areas = [];
for (const way of ways.values()) {
  const type = areaType(way.tags);
  if (!type || !isClosed(way) || way.tags.building) continue;
  if (type === 'plaza' || type === 'water' || type === 'bridge' ? false : way.tags.highway) continue;
  areas.push({ type, rings: [wayPoints(way)] });
}
for (const rel of relations) {
  const type = areaType(rel.tags);
  if (!type || rel.tags.type !== 'multipolygon') continue;
  const members = (role) => rel.members.filter((m) => m.type === 'way' && m.role === role && ways.has(m.ref)).map((m) => ways.get(m.ref));
  const rings = [...assembleRings(members('outer')), ...assembleRings(members('inner'))];
  if (rings.length) areas.push({ type, rings });
}
for (const rel of relations) {
  if (!BUILDING_CORRECTIONS[rel.id]) continue;
  const outer = rel.members.filter((m) => m.type === 'way' && m.role === 'outer' && ways.has(m.ref)).map((m) => ways.get(m.ref));
  areas.push({ type: 'terrace', rings: assembleRings(outer) });
}
areas.sort((a, b) => AREA_ORDER.indexOf(a.type) - AREA_ORDER.indexOf(b.type));
const areaTypes = table();
AREA_ORDER.forEach((t) => areaTypes.id(t));
// The outlines of bridges only tell how wide their decks are: the game draws the decks along the roads
const bridgeOutlines = areas.filter((a) => a.type === 'bridge').map((a) => a.rings[0]);
const areaOut = areas.filter((a) => a.type !== 'bridge').map((a) => [areaTypes.id(a.type), ...a.rings.map((r) => deltaEncode(simplifyRing(r, 3).slice(0, -1)))]);

// ---------- Buildings ----------

// Building style: 0 house (tiled roof), 1 flats, 2 shop/office/industry, 3 church/monument, 4 shed/garage, 5 school,
// 6 building with a car park on the roof (set below)
function buildingStyle(tags) {
  const b = tags.building;
  if (['church', 'cathedral', 'chapel'].includes(b) || tags.amenity === 'place_of_worship' || tags.historic) return 3;
  if (['school', 'university', 'college', 'kindergarten'].includes(b) || tags.amenity === 'school') return 5;
  if (['shed', 'garage', 'garages', 'carport', 'hut', 'greenhouse', 'roof', 'kiosk'].includes(b)) return 4;
  if (['apartments', 'residential', 'dormitory'].includes(b)) return 1;
  if (tags.amenity === 'parking') return 2;
  if (['industrial', 'commercial', 'retail', 'office', 'warehouse', 'supermarket', 'public', 'civic', 'hospital', 'train_station', 'transportation', 'sports_hall', 'parking'].includes(b)) return 2;
  return 0;
}

// A building that is up in the air (an overpass, a canopy) would block the road beneath it, so it is left out:
// building=bridge, or a building that a car road tagged covered=yes runs through (such as the overpass over
// Schielands Hoge Zeedijk). layer=1 alone is not enough: in Gouda it is also on houses and a windmill.
const isElevated = (tags) => tags.building === 'bridge';

// A large building with a short covered road under it, such as the hospital, stays: that road is a passage.
const KEEP_OVER_ROAD = 1000; // square metres

// Roads at layer 1 or higher that are not bridges are on a roof: the car park on the Bloemendaal shopping centre.
// Such a building does not block: the game draws it under the roads and you can drive on it.
const ROOF_DECK = 6;

const coveredRoadSegments = [];
const roofRoadSegments = [];
for (const way of ways.values()) {
  const tags = way.tags || {};
  if (!tags.highway || (tags.tunnel && tags.tunnel !== 'no')) continue;
  const onRoof = tags.layer > 0 && (!tags.bridge || tags.bridge === 'no');
  if (tags.covered !== 'yes' && !onRoof) continue;
  if (!['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link',
    'tertiary', 'tertiary_link', 'unclassified', 'residential', 'living_street', 'service'].includes(tags.highway)) continue;
  const pts = wayPoints(way);
  for (let i = 1; i < pts.length; i++) (tags.covered === 'yes' ? coveredRoadSegments : roofRoadSegments).push([pts[i - 1], pts[i]]);
}

function segmentsCross(a, b, c, d) {
  const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Whether one of these road segments runs through the building outline (ring: closed list of points) */
function overRoad(ring, segments) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of ring) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  for (const [a, b] of segments) {
    if (Math.max(a[0], b[0]) < minX || Math.min(a[0], b[0]) > maxX || Math.max(a[1], b[1]) < minY || Math.min(a[1], b[1]) > maxY) continue;
    if (pointInRing(a, ring) || pointInRing(b, ring)) return true;
    for (let i = 1; i < ring.length; i++) if (segmentsCross(a, b, ring[i - 1], ring[i])) return true;
  }
  return false;
}

// Large buildings with courtyards (the hospital, the swimming pool, schools) are multipolygon relations
const toDm = (pts) => pts.map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)]);
const buildingShapes = [];
for (const way of ways.values()) {
  if (way.tags?.building && isClosed(way)) buildingShapes.push({ tags: way.tags, rings: [wayPoints(way)] });
}
for (const rel of relations) {
  if (!rel.tags?.building || rel.tags.type !== 'multipolygon' || rel.tags.building === 'wall') continue;
  const correction = BUILDING_CORRECTIONS[rel.id];
  if (correction) {
    const ring = toDm(correction.outline);
    buildingShapes.push({ tags: rel.tags, rings: [[...ring, ring[0]]], solar: correction.solar?.map(toDm) });
    continue;
  }
  const members = (role) => rel.members.filter((m) => m.type === 'way' && m.role === role && ways.has(m.ref)).map((m) => ways.get(m.ref));
  const holes = assembleRings(members('inner'));
  for (const outer of assembleRings(members('outer'))) {
    buildingShapes.push({ tags: rel.tags, rings: [outer, ...holes.filter((h) => pointInRing(h[0], outer) || pointInRing(h[1], outer))] });
  }
}

const buildings = [];
const keptShapes = []; // same order as buildings
const courtyards = [];
const solar = [];
let overhead = 0;
let walls = 0;
for (const shape of buildingShapes) {
  const { tags, rings } = shape;
  // layer=-1 means underground, except with location=surface (the Bloemendaal shopping centre)
  if (tags.building === 'construction' || (tags.layer < 0 && tags.location !== 'surface')) continue;
  const small = tags.building === 'roof' || ringArea(rings[0]) < KEEP_OVER_ROAD * 100;
  if (isElevated(tags) || (small && overRoad(rings[0], coveredRoadSegments))) {
    overhead++;
    continue;
  }
  const pts = simplifyRing(rings[0], 2.5);
  if (pts.length < 4) continue;
  const solid = withoutThinParts(pts);
  if (!solid) {
    walls++;
    continue;
  }
  const levels = Math.max(1, Math.min(12, Math.round(parseFloat(tags['building:levels']) || (buildingStyle(tags) === 4 ? 1 : 2))));
  const deck = overRoad(rings[0], roofRoadSegments);
  if (deck) console.log(`Car park on the roof: ${tags.name || tags['ref:bag']}`);
  for (const hole of rings.slice(1)) {
    const inner = simplifyRing(hole, 2.5);
    if (inner.length >= 4) courtyards.push([buildings.length, ...deltaEncode(inner.slice(0, -1))]);
  }
  for (const panels of shape.solar || []) solar.push([buildings.length, ...deltaEncode(panels)]);
  buildings.push([(deck ? ROOF_DECK : buildingStyle(tags)) * 16 + levels, ...deltaEncode(solid.slice(0, -1))]);
  keptShapes.push(shape);
}
console.log(`Buildings that are only a wall: ${walls} left out`);

// ---------- Places: special buildings with an emblem on the roof ----------

const placesFound = [];
const middle = (ring) => {
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
};
const addPlace = (tags, at, ring) => {
  const kind = placeKind(tags);
  if (kind) placesFound.push({ kind, name: tags.name || '', at, ring });
};
for (const node of nodes.values()) if (node.tags) addPlace(node.tags, node.xy);
for (const way of ways.values()) {
  if (way.tags && isClosed(way)) addPlace(way.tags, middle(wayPoints(way)), wayPoints(way));
}
for (const rel of relations) {
  if (!placeKind(rel.tags)) continue;
  const outer = assembleRings(rel.members.filter((m) => m.type === 'way' && m.role !== 'inner' && ways.has(m.ref)).map((m) => ways.get(m.ref)));
  if (outer.length) addPlace(rel.tags, middle(outer[0]), outer[0]);
}
const places = locatePlaces(placesFound, keptShapes);

// ---------- Roads ----------

const ROAD_KINDS = ['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link',
  'tertiary', 'tertiary_link', 'unclassified', 'residential', 'living_street', 'service', 'busway', 'pedestrian', 'track',
  'cycleway', 'bridleway', 'footway', 'path', 'steps'];
const kindTable = table();
ROAD_KINDS.forEach((k) => kindTable.id(k));
const names = table();
names.id('');

const F_ONEWAY = 1;
const F_ROUNDABOUT = 4;
const F_BIKE_CONTRAFLOW = 8;
const F_STONES = 16;
const F_NO_CARS = 32;
const F_NO_BIKES = 64;
const F_SERVICE_MINOR = 256;

function defaultWidth(kind, tags, oneway) {
  const turnLanes = (key) => (tags[key] ? tags[key].split('|').length : 0);
  const lanes = parseInt(tags.lanes, 10) || (oneway ? turnLanes('turn:lanes') : turnLanes('turn:lanes:forward') + turnLanes('turn:lanes:backward'));
  const perLane = { motorway: 3.6, motorway_link: 3.8, trunk: 3.5, trunk_link: 3.6, primary: 3.3, primary_link: 3.5, secondary: 3.2, secondary_link: 3.4, tertiary: 3.0, tertiary_link: 3.2 }[kind];
  if (perLane) {
    const n = lanes > 0 ? lanes : (oneway || kind.endsWith('_link') ? 1 : 2);
    return n * perLane + (kind.startsWith('motorway') ? 1.5 : 0.4);
  }
  if (kind === 'unclassified' || kind === 'residential') return oneway ? 3.8 : 5.2;
  if (kind === 'living_street') return 4.6;
  if (kind === 'service') return ['driveway', 'alley'].includes(tags.service) ? 3 : tags.service === 'parking_aisle' ? 5 : 3.8;
  if (kind === 'busway') return 3.5;
  if (kind === 'pedestrian') return 4.5;
  if (kind === 'track') return 3;
  if (kind === 'cycleway') return oneway ? 2.1 : 2.8;
  if (kind === 'bridleway') return 2;
  if (kind === 'footway') return 1.7;
  return 1.5; // path, steps
}

const isNo = (v) => ['no', 'private', 'agricultural', 'forestry', 'delivery'].includes(v);
const isLane = (v) => v === 'lane' || v === 'shared_lane';

const roadNodeIndex = new Map();
const roadNodes = [];
const nodeIdx = (id) => {
  if (!roadNodeIndex.has(id)) {
    roadNodeIndex.set(id, roadNodes.length / 2);
    roadNodes.push(...nodes.get(id).xy);
  }
  return roadNodeIndex.get(id);
};

// Lanes per direction and their turn arrows (turn:lanes), relative to the stored node order
const turnTable = table();
turnTable.id('');
const laneInfo = [];
function addLanes(roadIndex, tags, oneway, reversed) {
  const count = (v) => parseInt(v, 10) || 0;
  const turnCount = (v) => (v ? v.split('|').length : 0);
  let fwd;
  let bwd;
  let turnFwd;
  let turnBwd;
  if (oneway) {
    turnFwd = tags['turn:lanes'] || tags['turn:lanes:forward'] || '';
    fwd = turnCount(turnFwd) || count(tags.lanes);
    bwd = 0;
    turnBwd = '';
  } else {
    turnFwd = tags['turn:lanes:forward'] || '';
    turnBwd = tags['turn:lanes:backward'] || '';
    fwd = turnCount(turnFwd) || count(tags['lanes:forward']);
    bwd = turnCount(turnBwd) || count(tags['lanes:backward']);
    const total = count(tags.lanes);
    if (!fwd && !bwd && total >= 2 && total % 2 === 0) fwd = bwd = total / 2;
    else if (!fwd && bwd && total > bwd) fwd = total - bwd;
    else if (fwd && !bwd && total > fwd) bwd = total - fwd;
    if (reversed) {
      [fwd, bwd] = [bwd, fwd];
      [turnFwd, turnBwd] = [turnBwd, turnFwd];
    }
  }
  // One lane per direction needs no lane lines and no arrows
  if (fwd < 2 && bwd < 2 && !/[a-z]/.test(turnFwd + turnBwd)) return;
  laneInfo.push(roadIndex, Math.min(fwd, 8), Math.min(bwd, 8), turnTable.id(turnFwd), turnTable.id(turnBwd));
}

// Buildings by the squares of 40 m they are in; without those you drive on top of
const SQUARE = 400;
const shapesIn = new Map();
keptShapes.forEach((shape, i) => {
  if (buildings[i][0] >> 4 === ROOF_DECK) return;
  const [xs, ys] = [0, 1].map((k) => shape.rings[0].map((p) => Math.floor(p[k] / SQUARE)));
  for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) (shapesIn.get(`${x},${y}`) || shapesIn.set(`${x},${y}`, []).get(`${x},${y}`)).push(shape);
  }
});
/** Metres that a line (points in dm) runs through buildings */
function metresIndoors(pts) {
  const STEP = 5;
  let steps = 0;
  for (let i = 1; i < pts.length; i++) {
    const [[x0, y0], [x1, y1]] = [pts[i - 1], pts[i]];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / STEP));
    for (let k = 0; k < n; k++) {
      const p = [x0 + ((x1 - x0) * (k + 0.5)) / n, y0 + ((y1 - y0) * (k + 0.5)) / n];
      const near = shapesIn.get(`${Math.floor(p[0] / SQUARE)},${Math.floor(p[1] / SQUARE)}`) || [];
      if (near.some((shape) => shape.rings.filter((ring) => pointInRing(p, ring)).length % 2 === 1)) steps++;
    }
  }
  return (steps * STEP) / 10;
}

const roadList = [];
for (const way of ways.values()) {
  const tags = way.tags || {};
  let kind = tags.highway;
  if (!ROAD_KINDS.includes(kind) || tags.area === 'yes' || way.nodes.length < 2) continue;
  if (kind === 'steps' && tags.indoor === 'yes') continue; // to another floor
  if (kind === 'path' && tags.bicycle === 'designated') kind = 'cycleway';
  let ids = [...way.nodes];
  const oneway = tags.oneway === 'yes' || tags.oneway === '1' || tags.oneway === '-1' || tags.junction === 'roundabout' || (kind.startsWith('motorway') && tags.oneway !== 'no');
  let left = isLane(tags['cycleway:left']) || isLane(tags['cycleway:both']) || isLane(tags.cycleway);
  let right = isLane(tags['cycleway:right']) || isLane(tags['cycleway:both']) || isLane(tags.cycleway);
  const walk = (side) => tags[`sidewalk:${side}`] === 'yes' || tags['sidewalk:both'] === 'yes' || tags.sidewalk === side || tags.sidewalk === 'both';
  let walkLeft = walk('left');
  let walkRight = walk('right');
  if (tags.oneway === '-1') {
    ids.reverse();
    [left, right] = [right, left];
    [walkLeft, walkRight] = [walkRight, walkLeft];
  }
  let flags = 0;
  if (oneway) flags |= F_ONEWAY;
  if (tags.bridge && tags.bridge !== 'no') flags |= F_BRIDGE;
  // A passage goes through a building at street level: a gate, or a gallery. (On top of the car parks it is a road)
  const indoors = metresIndoors(wayPoints(way));
  if (tags.tunnel && !['no', 'building_passage'].includes(tags.tunnel)) flags |= F_TUNNEL;
  else if (tags.tunnel === 'building_passage' || (indoors > 1.5 && !(flags & F_BRIDGE))) flags |= F_PASSAGE;
  if (tags.junction === 'roundabout') flags |= F_ROUNDABOUT;
  if (tags['oneway:bicycle'] === 'no') flags |= F_BIKE_CONTRAFLOW;
  if (['sett', 'paving_stones', 'cobblestone', 'unhewn_cobblestone', 'bricks', 'paving_stones:30'].includes(tags.surface)) flags |= F_STONES;
  const carKind = ROAD_KINDS.indexOf(kind) <= ROAD_KINDS.indexOf('service');
  if (!carKind || kind === 'busway' || isNo(tags.motor_vehicle) || isNo(tags.motorcar) || isNo(tags.vehicle) || isNo(tags.access)) flags |= F_NO_CARS;
  if (kind.startsWith('motorway') || kind.startsWith('trunk') || tags.bicycle === 'no' || kind === 'steps') flags |= F_NO_BIKES;
  if (kind === 'service' && ['driveway', 'parking_aisle', 'drive-through', 'alley'].includes(tags.service)) flags |= F_SERVICE_MINOR;
  const w = parseFloat(String(tags.width || '').replace(',', '.'));
  const width = w >= 1 && w <= 30 ? w : defaultWidth(kind, tags, oneway);
  const maxspeed = parseInt(tags.maxspeed, 10) || 0;
  const name = names.id(tags.name || tags['bridge:name'] || '');
  roadList.push({
    kind, width: Math.round(width * 10), flags, maxspeed, name, ids, reversed: tags.oneway === '-1',
    layer: parseInt(tags.layer, 10) || (flags & F_BRIDGE ? 1 : 0), indoors: indoors > 0,
    sides: (left ? 1 : 0) | (right ? 2 : 0) | (walkLeft ? 4 : 0) | (walkRight ? 8 : 0),
    wood: tags.surface === 'wood' ? 2 : !tags.surface && ['footway', 'path', 'bridleway', 'steps'].includes(kind) ? 1 : 0,
    laneTags: carKind && !(flags & F_NO_CARS) ? tags : null
  });
}

// ---------- Lines: waterways and railways ----------

const lineTypes = table();
const lines = [];
const canals = [];
const rails = [];
for (const way of ways.values()) {
  const tags = way.tags || {};
  if (tags.tunnel && tags.tunnel !== 'no') continue;
  if (tags.railway === 'rail') {
    const level = tags.bridge && tags.bridge !== 'no' ? Math.max(1, Math.min(2, parseInt(tags.layer, 10) || 1)) : 0;
    // (Sidings and yards are left out, except on a viaduct)
    if (tags.service && tags.service !== 'main' && !level) continue;
    rails.push({ level, points: wayPoints(way) });
  } else if (['river', 'canal', 'stream', 'ditch', 'drain'].includes(tags.waterway)) {
    const width = parseFloat(tags.width) || { river: 25, canal: 8, stream: 3, ditch: 2, drain: 2 }[tags.waterway];
    canals.push({ points: wayPoints(way), width });
  }
}
const water = areas.filter((a) => a.type === 'water').map((a) => a.rings);
const streams = tidyStreams(canals, water);
for (const { points, width } of streams) lines.push([lineTypes.id('water'), Math.round(width * 10), ...deltaEncode(simplify(points, 3))]);

// ---------- Bridges and tunnels ----------

let newNode = 0;
const at = (id) => nodes.get(id).xy;
const waterNear = waterMap(water, streams);
sortTunnels(roadList, at, [...rails.map((r) => r.points), ...streams.map((s) => s.points), ...water.flat()]);
const rules = {
  at,
  hasTags: (id) => ['highway', 'crossing'].some((tag) => nodes.get(id).tags?.[tag]),
  isFixed: (road) => !!road.deck || !!(road.flags & (F_BRIDGE | F_TUNNEL))
};
const fitted = joinDoubles(dropStubs(tidyPieces(fitStructures(roadList, {
  at,
  addNode: (x, y) => {
    nodes.set(--newNode, { xy: [x, y] });
    return newNode;
  },
  rails, outlines: bridgeOutlines, waterNear
}), rules), rules), rules, F_ONEWAY);
unhook(fitted, rules);
evenSides(fitted, { at, isStreet: (road) => ROAD_KINDS.indexOf(road.kind) <= ROAD_KINDS.indexOf('busway') });
const roads = [];
const decks = [];
for (const r of fitted) {
  if (r.laneTags) addLanes(roads.length, r.laneTags, !!(r.flags & F_ONEWAY), r.reversed);
  if (r.deck) decks.push(roads.length, Math.round(r.deck.left * 10), Math.round(r.deck.right * 10), r.deck.closed + (r.deck.wood ? 4 : 0));
  roads.push([kindTable.id(r.kind), r.width, r.flags, r.maxspeed, r.name, r.sides, ...r.ids.map(nodeIdx)]);
}
const patches = waterUnder(fitted.filter((r) => r.deck), at, waterNear);
const dryFrom = areaOut.findIndex((a) => AREA_ORDER.indexOf(areaTypes.list[a[0]]) > AREA_ORDER.indexOf('water'));
areaOut.splice(dryFrom, 0, ...patches.map((ring) => [areaTypes.id('water'), deltaEncode(simplifyRing([...ring, ring[0]], 2).slice(0, -1))]));
console.log(`Water under bridges filled in: ${patches.length}`);
for (const { level, points } of rails) {
  lines.push([lineTypes.id(level ? `rail${level}` : 'rail'), 32, ...deltaEncode(simplify(points, 3))]);
}
for (const { slide } of Object.values(BUILDING_CORRECTIONS)) {
  if (slide) lines.push([lineTypes.id('slide'), 13, ...deltaEncode(toDm(slide))]);
}

// ---------- Traffic lights and crossings ----------

// A signal is stored as [node, fromNode]: traffic arriving at node from fromNode stops there.
const signals = [];
const crossings = [];
const signalSeen = new Set();
for (const { ids, reversed } of fitted) {
  ids.forEach((nid, i) => {
    const tags = nodes.get(nid).tags;
    if (!tags) return;
    if (tags.highway === 'traffic_signals') {
      // traffic_signals:direction is relative to the OSM way's direction; ids may have been reversed
      let dir = tags['traffic_signals:direction'];
      if (reversed && dir === 'forward') dir = 'backward';
      else if (reversed && dir === 'backward') dir = 'forward';
      const from = [];
      if (dir !== 'backward' && i > 0) from.push(ids[i - 1]);
      if (dir !== 'forward' && i < ids.length - 1) from.push(ids[i + 1]);
      for (const f of from) {
        const key = `${nid}:${f}`;
        if (signalSeen.has(key)) continue;
        signalSeen.add(key);
        signals.push(nodeIdx(nid), nodeIdx(f));
      }
    }
    if ((tags.highway === 'crossing' || tags.crossing) && !crossings.includes(nodeIdx(nid))) {
      const marks = tags['crossing:markings'];
      const type = marks === 'zebra' || tags.crossing === 'zebra' || tags.crossing_ref === 'zebra' ? 1
        : tags.crossing === 'traffic_signals' || marks === 'dashes' || marks === 'dots' ? 2 : 0;
      if (type) crossings.push(nodeIdx(nid), type);
    }
  });
}

// ---------- Output ----------

const [minX, maxY] = project(BBOX.south, BBOX.west);
const [maxX, minY] = project(BBOX.north, BBOX.east);
const map = {
  v: 1,
  attribution: '© OpenStreetMap contributors (ODbL)',
  origin: [ORIGIN.lat, ORIGIN.lon],
  k: [KX, KY],
  bounds: [minX / 10, minY / 10, maxX / 10, maxY / 10],
  kinds: kindTable.list,
  names: names.list,
  areaTypes: areaTypes.list,
  lineTypes: lineTypes.list,
  nodes: roadNodes,
  roads,
  signals,
  crossings,
  turns: turnTable.list,
  lanes: laneInfo,
  decks,
  areas: areaOut,
  lines,
  buildings,
  courtyards,
  solar,
  placeKinds: PLACE_KINDS,
  places: places.map((p) => [PLACE_KINDS.indexOf(p.kind), p.x, p.y, p.r, p.building, p.name])
};
const json = JSON.stringify(map);
await writeFile(output, json);
console.log(`Wrote ${output}: ${(json.length / 1e6).toFixed(2)} MB, ${roads.length} roads, ${signals.length / 2} traffic lights, ` +
  `${buildings.length} buildings (${overhead} over a road left out), ${places.length} special buildings, ${areaOut.length} areas, ${lines.length} lines`);
