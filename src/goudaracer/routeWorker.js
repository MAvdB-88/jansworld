/**
 * Web Worker that finds routes off the main thread, so the game never stutters while route finding.
 * Messages in: { type: 'init', graph } once, then { id, mode, start, end }. Out: { id, points, length }.
 */

import { createRouter } from './routing.js';

let route = null;

self.onmessage = (event) => {
  const msg = event.data;
  if (msg.type === 'init') {
    route = createRouter(msg.graph);
    return;
  }
  const result = route ? route(msg.mode, msg.start, msg.end) : null;
  if (result) self.postMessage({ id: msg.id, points: result.points, length: result.length }, [result.points.buffer]);
  else self.postMessage({ id: msg.id, points: null, length: 0 });
};
