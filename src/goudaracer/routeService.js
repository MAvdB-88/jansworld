/**
 * Asks the route worker for routes. Finding the nearest road for the start and end happens here (it is
 * cheap and needs the map's spatial grid); the search itself runs in the worker. Without worker support,
 * routes are found on the main thread instead.
 */

export class RouteService {
  constructor(map) {
    this.map = map;
    this.pending = new Map();
    this.nextId = 1;
    this.worker = null;
    try {
      this.worker = new Worker(new URL('./routeWorker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = (event) => {
        const { id, points, length } = event.data;
        const resolve = this.pending.get(id);
        this.pending.delete(id);
        resolve?.(points ? { points, length } : null);
      };
      this.worker.onerror = () => this.useMainThread();
      this.worker.postMessage({ type: 'init', graph: map.graph });
    } catch {
      this.worker = null;
    }
  }

  useMainThread() {
    this.worker?.terminate();
    this.worker = null;
    // Answer the requests that were still waiting
    for (const [id, resolve] of this.pending) {
      this.pending.delete(id);
      resolve(null);
    }
  }

  /** Promise of { points, length } or null; level0 and level1: see GoudaMap.routeEnds */
  request(x0, y0, x1, y1, mode, level0, level1) {
    const ends = this.map.routeEnds(x0, y0, x1, y1, mode, level0, level1);
    if (!ends) return Promise.resolve(null);
    if (!this.worker) return Promise.resolve(this.map.router(mode, ends.start, ends.end));
    const id = this.nextId++;
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      this.worker.postMessage({ id, mode, start: ends.start, end: ends.end });
    });
  }
}
