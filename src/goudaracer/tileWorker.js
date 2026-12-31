/**
 * Web Worker that paints the map tiles off the main thread, so driving fast through new parts of town never
 * stutters. Messages in: { type: 'init', url } once, then { id, key, view } (tiles.js). Out: { type: 'ready' } or
 * { type: 'failed' }, then for every tile { id, key, bitmap, cells } (cells: the chunk's terrain for collisions, only
 * with the view from above).
 */

import { loadMap } from './map.js';
import { MapRenderer, TILE_PX, VIEW } from './render.js';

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
  const { id, key, view } = msg;
  renderer.paintTile(ctx, key, view);
  const bitmap = canvas.transferToImageBitmap();
  if (view !== VIEW.ABOVE) {
    self.postMessage({ id, key, bitmap }, [bitmap]);
    return;
  }
  const cells = renderer.terrainOf(key).slice();
  self.postMessage({ id, key, bitmap, cells }, [bitmap, cells.buffer]);
};
