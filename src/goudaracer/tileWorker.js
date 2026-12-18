/**
 * Web Worker that paints the map tiles off the main thread, so driving fast through new parts of town never
 * stutters. Messages in: { type: 'init', url } once, then { key }. Out: { type: 'ready' } or
 * { type: 'failed' }, then for every key { key, bitmap, cells } (cells: the chunk's terrain for collisions).
 */

import { loadMap } from './map.js';
import { MapRenderer, TILE_PX } from './render.js';

let renderer = null;
let canvas = null;
let ctx = null;

async function init(url) {
  canvas = new OffscreenCanvas(TILE_PX, TILE_PX);
  // willReadFrequently: painted by the processor and not the graphics chip, which is busy drawing the game
  ctx = canvas.getContext('2d', { willReadFrequently: true });
  renderer = new MapRenderer(await loadMap(url, { cache: 'force-cache' })); // the page has just loaded it
  self.postMessage({ type: 'ready' });
}

self.onmessage = (event) => {
  const msg = event.data;
  if (msg.type === 'init') {
    init(msg.url).catch(() => self.postMessage({ type: 'failed' }));
    return;
  }
  renderer.paintTile(ctx, msg.key);
  const bitmap = canvas.transferToImageBitmap();
  const cells = renderer.terrainOf(msg.key).slice();
  self.postMessage({ key: msg.key, bitmap, cells }, [bitmap, cells.buffer]);
};
