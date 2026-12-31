/**
 * The map on screen: square pictures (tiles) of the town, painted a little before they come into view.
 * A worker (tileWorker.js) paints them, so the game only has to copy finished pictures. Without worker
 * support, or while the worker is still loading, tiles are painted here, a few milliseconds per frame.
 *
 * There are more pictures (VIEW in render.js) of the same part of town where you can be under something: below.js asks for
 * those with prepare(). The id of a tile is the number of its chunk, plus that of the view times all chunks.
 */

import { CHUNK, TILE_PX, VIEW } from './render.js';

const TILE_BUDGET_MS = 6; // time per frame for painting tiles here, without the worker
const MIN_TILES = 32; // tiles to keep, at least ...
const SPARE_TILES = 8; // ... and this many more than are wanted now, so none is thrown away too soon
const MARGIN = 24; // metres around the view where tiles are prepared
const IN_FLIGHT = 2; // tiles asked from the worker at a time: few, so that the next one is always the most urgent

export class MapTiles {
  /** overview: the whole town on one small canvas, at overviewScale pixels per metre */
  constructor(renderer, mapUrl, overview, overviewScale) {
    this.renderer = renderer;
    this.overview = overview;
    this.overviewScale = overviewScale;
    this.count = renderer.cols * renderer.rows; // chunks
    this.tiles = new Map(); // id -> { canvas, used }
    this.extra = []; // ids of what has to be made of what is under something, the most urgent first
    this.free = []; // canvases of thrown-away tiles, to use again
    this.max = MIN_TILES;
    this.frame = 0;
    this.worker = null;
    this.ready = false; // is the worker painting?
    this.pending = new Set();
    this.arrived = [];
    try {
      this.worker = new Worker(new URL('./tileWorker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }) => {
        if (data.type === 'ready') this.ready = true;
        else if (data.type === 'failed') this.useMainThread();
        else this.arrived.push(data);
      };
      this.worker.onerror = () => this.useMainThread();
      this.worker.postMessage({ type: 'init', url: new URL(mapUrl, location.href).href });
    } catch {
      this.worker = null;
    }
  }

  useMainThread() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = false;
    this.pending.clear();
  }

  /**
   * Draws the visible part of the map; ctx is already transformed to world metres. ahead is where the player
   * will be in a few seconds: tiles there are prepared in advance.
   */
  draw(ctx, view, ahead) {
    this.frame++;
    const started = performance.now();
    this.receive();

    ctx.fillStyle = '#2d4f2a';
    ctx.fillRect(view.minX, view.minY, view.maxX - view.minX, view.maxY - view.minY);

    // Missing tiles on screen: from the worker, or else at least one per frame and more within the time budget
    const { cols } = this.renderer;
    const visible = this.chunksIn(view.minX, view.minY, view.maxX, view.maxY);
    let painted = 0;
    for (let cy = visible.cy0; cy <= visible.cy1; cy++) {
      for (let cx = visible.cx0; cx <= visible.cx1; cx++) {
        const key = cy * cols + cx;
        let tile = this.tiles.get(key);
        if (!tile && !this.ready && (painted === 0 || performance.now() - started < TILE_BUDGET_MS)) {
          tile = this.paintHere(key);
          painted++;
        }
        const o = this.renderer.chunkOrigin(key);
        if (tile) {
          tile.used = this.frame;
          ctx.drawImage(tile.canvas, o.x, o.y, CHUNK + 0.06, CHUNK + 0.06);
        } else {
          // Not painted yet: for a moment, a rough picture from the overview
          const size = CHUNK * this.overviewScale;
          ctx.drawImage(this.overview, o.cx * size, o.cy * size, size, size, o.x, o.y, CHUNK, CHUNK);
        }
      }
    }

    // Tiles just off screen, mostly in the direction the player is heading
    const midX = (view.minX + view.maxX) / 2;
    const midY = (view.minY + view.maxY) / 2;
    const shiftX = Math.max(-CHUNK, Math.min(CHUNK, ahead.x - midX));
    const shiftY = Math.max(-CHUNK, Math.min(CHUNK, ahead.y - midY));
    const wanted = this.chunksIn(Math.min(view.minX, view.minX + shiftX) - MARGIN, Math.min(view.minY, view.minY + shiftY) - MARGIN,
      Math.max(view.maxX, view.maxX + shiftX) + MARGIN, Math.max(view.maxY, view.maxY + shiftY) + MARGIN);
    // On a big screen, or with the map turned, more tiles are in use. Throwing away tiles that are still wanted
    // would mean painting the same ones over and over.
    let count = this.extra.length;
    for (const id of this.extra) {
      const tile = this.tiles.get(id);
      if (tile) tile.used = this.frame;
    }
    for (let cy = wanted.cy0; cy <= wanted.cy1; cy++) {
      for (let cx = wanted.cx0; cx <= wanted.cx1; cx++) {
        const tile = this.tiles.get(cy * cols + cx);
        if (tile) tile.used = this.frame;
        count++;
      }
    }
    this.max = Math.max(this.max, count + SPARE_TILES);
    if (this.ready) {
      while (this.pending.size < IN_FLIGHT) {
        const id = this.nextMissing(visible, midX, midY) ?? this.nextExtra() ?? this.nextMissing(wanted, ahead.x, ahead.y);
        if (id === undefined) break;
        this.pending.add(id);
        this.worker.postMessage({ id, key: id % this.count, view: Math.floor(id / this.count) });
      }
    } else if (painted === 0 && performance.now() - started < TILE_BUDGET_MS / 2) {
      const id = this.nextExtra() ?? this.nextMissing(wanted, ahead.x, ahead.y);
      if (id !== undefined) this.paintHere(id);
    }
    this.evict();
  }

  /** Before draw: more pictures that are needed soon ([{ key: chunk, view }], the most urgent first) */
  prepare(list) {
    this.extra = list.map(({ key, view }) => this.idOf(key, view));
  }

  idOf(key, view) {
    return key + view * this.count;
  }

  /** Are the pictures of these chunks ready, as far as those are in a box? */
  has(chunks, view, box) {
    const { cols } = this.renderer;
    const { cx0, cx1, cy0, cy1 } = this.chunksIn(box.minX, box.minY, box.maxX, box.maxY);
    return chunks.every((key) => {
      const [cx, cy] = [key % cols, Math.floor(key / cols)];
      return cx < cx0 || cx > cx1 || cy < cy0 || cy > cy1 || this.tiles.has(this.idOf(key, view));
    });
  }

  /** Draws the map in a box again, from the pictures of a view that are ready (after draw) */
  drawPart(ctx, box, view = VIEW.ABOVE) {
    const { cx0, cx1, cy0, cy1 } = this.chunksIn(box.minX, box.minY, box.maxX, box.maxY);
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const key = cy * this.renderer.cols + cx;
        const tile = this.tiles.get(this.idOf(key, view));
        if (!tile) continue;
        tile.used = this.frame;
        const o = this.renderer.chunkOrigin(key);
        ctx.drawImage(tile.canvas, o.x, o.y, CHUNK + 0.06, CHUNK + 0.06);
      }
    }
  }

  /** The chunks that cover a box, within the map */
  chunksIn(minX, minY, maxX, maxY) {
    const { cols, rows, map: { bounds: b } } = this.renderer;
    return {
      cx0: Math.max(0, Math.floor((minX - b.minX) / CHUNK)),
      cx1: Math.min(cols - 1, Math.floor((maxX - b.minX) / CHUNK)),
      cy0: Math.max(0, Math.floor((minY - b.minY) / CHUNK)),
      cy1: Math.min(rows - 1, Math.floor((maxY - b.minY) / CHUNK))
    };
  }

  /** The chunk without a tile that is closest to (x, y), or undefined */
  nextMissing(range, x, y) {
    const { cols, map: { bounds: b } } = this.renderer;
    let best;
    let bestDist = Infinity;
    for (let cy = range.cy0; cy <= range.cy1; cy++) {
      for (let cx = range.cx0; cx <= range.cx1; cx++) {
        const key = cy * cols + cx;
        if (this.tiles.has(key) || this.pending.has(key)) continue;
        const d = Math.abs(b.minX + (cx + 0.5) * CHUNK - x) + Math.abs(b.minY + (cy + 0.5) * CHUNK - y);
        if (d < bestDist) {
          bestDist = d;
          best = key;
        }
      }
    }
    return best;
  }

  /** The most urgent picture of what is under something that is not there yet, or undefined */
  nextExtra() {
    return this.extra.find((id) => !this.tiles.has(id) && !this.pending.has(id));
  }

  /** Copies the tiles that the worker has finished */
  receive() {
    for (const { id, key, bitmap, cells } of this.arrived) {
      this.pending.delete(id);
      const tile = this.newTile(id);
      tile.ctx.setTransform(1, 0, 0, 1, 0, 0);
      tile.ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      if (cells) this.renderer.keepTerrain(key, cells);
    }
    this.arrived.length = 0;
  }

  paintHere(id) {
    const tile = this.newTile(id);
    this.renderer.paintTile(tile.ctx, id % this.count, Math.floor(id / this.count));
    return tile;
  }

  newTile(id) {
    let canvas = this.free.pop();
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = canvas.height = TILE_PX;
    }
    // Tiles made off screen this frame count as used, so they are not thrown away straight away
    const tile = { canvas, ctx: canvas.getContext('2d'), used: this.frame };
    this.tiles.set(id, tile);
    return tile;
  }

  /** Throws away the tiles that were not used for the longest time; their canvases are used again */
  evict() {
    const extra = this.tiles.size - this.max;
    if (extra > 0) {
      const oldest = [...this.tiles.entries()].sort((a, b) => a[1].used - b[1].used);
      for (const [id, tile] of oldest.slice(0, extra)) {
        this.tiles.delete(id);
        this.free.push(tile.canvas);
      }
    }
    while (this.free.length > IN_FLIGHT) {
      const canvas = this.free.pop();
      canvas.width = canvas.height = 0; // frees the memory right away in Safari
    }
  }
}
