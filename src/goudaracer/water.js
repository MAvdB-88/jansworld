/** Where boats can be */

import { TERRAIN } from './render.js';

const EDGE = 12; // metres to stay away from the edge of the map

/** Can a boat be at this point: on the water, or on it under a bridge? */
export const canFloat = (world, x, y) => world.map.inBounds(x, y, EDGE) && (world.terrainOn(0, x, y) === TERRAIN.WATER || world.bridgeAt(x, y));
