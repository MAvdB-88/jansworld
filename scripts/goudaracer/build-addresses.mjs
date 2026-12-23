// Makes the address book of GoudaRacer (every street with its house numbers) from OpenStreetMap, for the
// drone buddy that shows you the way to an address.
//
//   node scripts/goudaracer/build-addresses.mjs [raw.csv]
//
// Without a file it downloads the addresses from the Overpass API first (about 2 MB). Run it after build-map.mjs:
// it uses that map's projection and box.
//
// Output: { attribution, towns: [name], streets: [[name, town, "1 3 5a ...", [x, y, dx, dy, ...]]] }, with the
// house numbers separated by spaces and their places in whole metres (delta-encoded), in the map's coordinates.
// Map data © OpenStreetMap contributors, available under the Open Database Licence (ODbL).

import { readFile, writeFile } from 'node:fs/promises';

const MAP = 'public/goudaracer/gouda-map.json';
const OUT = 'public/goudaracer/addresses.json';

// Keep in step with BBOX in fetch-osm.mjs: south, west, north, east
const BBOX = '51.993,4.655,52.043,4.762';
const query = `[out:csv(::type,::lat,::lon,"addr:street","addr:housenumber","addr:city";true;"|")][timeout:180][bbox:${BBOX}];
nwr["addr:housenumber"]["addr:street"];
out center;`;
const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter'
];

async function download() {
  for (const url of MIRRORS) {
    try {
      const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(query) });
      const text = await res.text();
      if (!res.ok || !text.startsWith('@type')) throw new Error(`HTTP ${res.status}: ${text.slice(0, 120)}`);
      return text;
    } catch (err) {
      console.warn(`${url} failed: ${err.message}`);
    }
  }
  console.error('All Overpass mirrors failed; try again later.');
  process.exit(1);
}

const csv = process.argv[2] ? await readFile(process.argv[2], 'utf8') : await download();
const { origin, k, bounds } = JSON.parse(await readFile(MAP, 'utf8'));

const streets = new Map(); // "town|street" -> { name, town, numbers: Map(number -> [x, y]) }
for (const line of csv.split(/\r?\n/).slice(1)) {
  const [, lat, lon, street, number, city] = line.split('|');
  if (!street || !number || !lat) continue;
  const x = (lon - origin[1]) * k[0];
  const y = (origin[0] - lat) * k[1];
  if (x < bounds[0] || y < bounds[1] || x > bounds[2] || y > bounds[3]) continue;
  const town = city || 'Gouda';
  const key = `${town}|${street}`;
  if (!streets.has(key)) streets.set(key, { name: street, town, numbers: new Map() });
  const nr = number.toLowerCase().replace(/\s+/g, '');
  const { numbers } = streets.get(key);
  if (!numbers.has(nr)) numbers.set(nr, [Math.round(x), Math.round(y)]);
}

const byName = new Intl.Collator('nl', { numeric: true }).compare;
const list = [...streets.values()].sort((a, b) => byName(a.name, b.name) || byName(a.town, b.town));
const towns = [...new Set(list.map((s) => s.town))].sort((a, b) => (b === 'Gouda') - (a === 'Gouda') || byName(a, b));
let count = 0;
const out = list.map((s) => {
  const entries = [...s.numbers].sort(([a], [b]) => byName(a, b));
  count += entries.length;
  const deltas = [];
  let px = 0;
  let py = 0;
  for (const [, [x, y]] of entries) {
    deltas.push(x - px, y - py);
    px = x;
    py = y;
  }
  return [s.name, towns.indexOf(s.town), entries.map(([nr]) => nr).join(' '), deltas];
});
const json = JSON.stringify({ attribution: '© OpenStreetMap contributors (ODbL)', towns, streets: out });
await writeFile(OUT, json);
console.log(`Wrote ${OUT}: ${(json.length / 1e6).toFixed(2)} MB, ${list.length} streets, ${count} addresses`);
