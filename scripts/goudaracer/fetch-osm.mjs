// Downloads the OpenStreetMap data for Gouda from the Overpass API.
//
//   node scripts/goudaracer/fetch-osm.mjs <raw-output.json>
//
// The result is large (about 60 MB) and is not committed. Turn it into the game's map with
// scripts/goudaracer/build-map.mjs.

import { writeFile } from 'node:fs/promises';

const out = process.argv[2];
if (!out) {
  console.error('Usage: node scripts/goudaracer/fetch-osm.mjs <raw-output.json>');
  process.exit(1);
}

// Keep in step with BBOX in build-map.mjs: south, west, north, east
const BBOX = '51.993,4.655,52.043,4.762';

const query = `[out:json][timeout:240][bbox:${BBOX}];
(
 way["highway"];
 way["building"];
 rel["building"];
 way["natural"~"water|wood|grassland|scrub|wetland"];
 rel["natural"~"water|wood|grassland"];
 way["waterway"];
 rel["waterway"="riverbank"];
 way["landuse"];
 rel["landuse"];
 way["leisure"~"park|pitch|playground|garden|sports_centre|golf_course|track"];
 rel["leisure"~"park|pitch|garden"];
 way["railway"~"rail|platform"];
 way["amenity"="parking"];
 way["man_made"="bridge"];
 node["highway"~"traffic_signals|crossing|stop|give_way"];
 node["crossing"];
 nwr["amenity"~"^(hospital|doctors|clinic|dentist|pharmacy|veterinary|school|college|police|fire_station|townhall|library|cinema|theatre|ice_cream)"];
 nwr["healthcare"~"^(hospital|doctor|clinic|dentist|pharmacy)"];
 nwr["shop"~"^(supermarket|bakery|cheese|toys|doityourself|car|car_repair|tyres)$"];
 nwr["tourism"="museum"];
 nwr["railway"="station"];
 nwr["leisure"~"^(water_park|swimming_pool)$"];
 nwr["man_made"="windmill"];
);
out body qt;
>;
out skel qt;`;

const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter'
];

for (const url of MIRRORS) {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'goudaracer-map-builder' },
      body: 'data=' + encodeURIComponent(query)
    });
    const text = await res.text();
    if (!res.ok || !text.trimStart().startsWith('{')) throw new Error(`HTTP ${res.status}: ${text.slice(0, 120)}`);
    await writeFile(out, text);
    console.log(`Saved ${(text.length / 1e6).toFixed(1)} MB from ${url} to ${out}`);
    process.exit(0);
  } catch (err) {
    console.warn(`${url} failed: ${err.message}`);
  }
}
console.error('All Overpass mirrors failed; try again later.');
process.exit(1);
