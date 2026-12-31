// Makes the list of everything there is to discover on GoudaRacer's map, for the statistics screen: that screen also
// opens on the landing page, where the big map file is not loaded.
//
//   node scripts/goudaracer/build-catalog.mjs
//
// Run it after build-map.mjs (it reads that map) and when the shelves of books.json change.
// Output: { cells, places: [[id, kind, name]], books: [[id, emoji, title]] }. cells: the parts of the town
// (src/goudaracer/explored.js) with a road in them. Map data © OpenStreetMap contributors (ODbL).

import { readFile, writeFile } from 'node:fs/promises';
import { GoudaMap } from '../../src/goudaracer/map.js';
import { addCell, cellAt, countCells } from '../../src/goudaracer/explored.js';
import { placeId } from '../../src/goudaracer/tally.js';

const read = async (name) => JSON.parse(await readFile(`public/goudaracer/${name}.json`, 'utf8'));
const map = new GoudaMap(await read('gouda-map'));

let cells = '';
for (const road of map.roads) {
  if (!road.bikeOK) continue;
  for (let i = 0; i < road.pts.length - 2; i += 2) {
    const [x0, y0, x1, y1] = road.pts.slice(i, i + 4);
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 20));
    for (let s = 0; s <= steps; s++) {
      const x = x0 + ((x1 - x0) * s) / steps;
      const y = y0 + ((y1 - y0) * s) / steps;
      if (map.inBounds(x, y, 5)) cells = addCell(cells, cellAt(x, y));
    }
  }
}
const places = map.places.map((p) => [placeId(p), p.kind, p.name || '']);
if (new Set(places.map(([id]) => id)).size < places.length) throw new Error('Two places have the same id');
const books = (await read('books')).map((b) => [b.id, b.emoji, b.title]);
const lines = (list) => list.map((x) => `    ${JSON.stringify(x)}`).join(',\n');
await writeFile('src/goudaracer/catalog.json', `{
  "cells": "${cells}",
  "places": [
${lines(places)}
  ],
  "books": [
${lines(books)}
  ]
}
`);
console.log(`${countCells(cells)} parts of the town, ${places.length} places, ${books.length} books`);
