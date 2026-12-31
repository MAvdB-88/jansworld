/**
 * Pictures of what does not move in a building: floors, walls and furniture. They are painted once, on square tiles, and then
 * only copied to the screen. That is why a building can be full of details and still run smoothly on an iPad.
 * All buildings share one set, because you are in one building at a time.
 */

const TILE = 8; // metres per side
const AHEAD = 2.5; // metres around the screen where pictures are made in advance
const SPARE = 4; // tiles to remember besides those; many more would take too much memory on an iPad

class Stills {
  constructor() {
    this.tiles = new Map(); // key -> { canvas, used }
    this.free = [];
    this.count = 0;
    this.ppm = 0;
    this.keep = SPARE;
  }

  /** Forgets all pictures, for instance when you go outside */
  clear() {
    for (const { canvas } of this.tiles.values()) this.free.push(canvas);
    for (const canvas of this.free) canvas.width = canvas.height = 0; // Safari only gives the memory back like this
    this.tiles.clear();
    this.free = [];
    this.ppm = 0;
  }

  /** Pixels per metre close to what is asked for, so that a tile is a whole number of pixels */
  fit(ppm) {
    return Math.max(1, Math.round((ppm * TILE) / 8) * 8) / TILE;
  }

  /**
   * Copies the part of the floor that is on the screen. left and top: the pixels of the floor in the corner of the screen
   * (whole numbers); width and height in pixels; paint(ctx, box) paints a box of the floor, in metres.
   */
  draw(ctx, key, ppm, left, top, width, height, paint) {
    this.count++;
    const size = Math.round(ppm * TILE);
    if (this.ppm !== ppm) {
      this.clear();
      this.ppm = ppm;
    }
    const span = (more) => [(left - more) / size, (left + width + more - 1) / size, (top - more) / size, (top + height + more - 1) / size].map(Math.floor);
    const [i0, i1, j0, j1] = span(0);
    const [a0, a1, b0, b1] = span(Math.round(AHEAD * ppm));
    this.keep = (a1 - a0 + 1) * (b1 - b0 + 1) + SPARE;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) ctx.drawImage(this.tile(key, i, j, size, paint), i * size - left, j * size - top);
    // One a frame just outside the screen, so walking on never waits for a whole row of them
    for (let j = b0; j <= b1; j++) {
      for (let i = a0; i <= a1; i++) {
        if (this.tiles.has(`${key}:${i}:${j}`)) continue;
        this.tile(key, i, j, size, paint);
        return;
      }
    }
  }

  tile(key, i, j, size, paint) {
    const name = `${key}:${i}:${j}`;
    let tile = this.tiles.get(name);
    if (!tile) {
      const canvas = this.free.pop() || document.createElement('canvas');
      if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d', { alpha: false });
      const ppm = size / TILE;
      ctx.setTransform(ppm, 0, 0, ppm, -i * size, -j * size);
      paint(ctx, { x: i * TILE, y: j * TILE, w: TILE, h: TILE });
      tile = { canvas };
      this.tiles.set(name, tile);
    }
    tile.used = this.count;
    if (this.tiles.size > this.keep) this.drop();
    return tile.canvas;
  }

  /** Throws away the tile that was not needed for the longest time */
  drop() {
    let oldest = null;
    for (const [name, tile] of this.tiles) if (!oldest || tile.used < oldest.tile.used) oldest = { name, tile };
    if (oldest.tile.used === this.count) return; // all of them are on the screen now
    this.tiles.delete(oldest.name);
    this.free.push(oldest.tile.canvas);
  }
}

export const stills = new Stills();
