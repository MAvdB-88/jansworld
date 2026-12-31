/**
 * Which parts of the town you have been to: the map divided into square cells, one bit each, kept as hexadecimal
 * text (progress.explored). The grid lies fixed on the map's coordinates (metres from its origin), so building the
 * map again does not move it: never change these numbers. Used by the API too, so no browser objects here.
 */

export const CELL = 150; // metres
export const COLS = 64;
export const ROWS = 48;
export const LEFT = -4800; // metres, the corner of the first cell
export const TOP = -3600;
const DIGITS = (COLS * ROWS) / 4;
const VALID = new RegExp(`^[0-9a-f]{${DIGITS}}$`);
const EMPTY = '0'.repeat(DIGITS);
const BITS = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];

/** Valid text, or '' when nothing was explored */
export const cleanExplored = (hex) => (typeof hex === 'string' && VALID.test(hex) && hex !== EMPTY ? hex : '');

function combine(a, b, join) {
  let out = '';
  for (let i = 0; i < DIGITS; i++) out += join(parseInt(a[i], 16), parseInt(b[i], 16)).toString(16);
  return out;
}

/** Everything that is in either */
export const mergeExplored = (a, b) => (!a || !b || a === b ? a || b : combine(a, b, (x, y) => x | y));

/** How many cells there are in hex, counting only those that are in mask too */
export function countCells(hex, mask = hex) {
  if (!hex || !mask) return 0;
  let n = 0;
  for (let i = 0; i < DIGITS; i++) n += BITS[parseInt(hex[i], 16) & parseInt(mask[i], 16)];
  return n;
}

/** The number of the cell at this place on the map, or -1 */
export function cellAt(x, y) {
  const col = Math.floor((x - LEFT) / CELL);
  const row = Math.floor((y - TOP) / CELL);
  return col < 0 || col >= COLS || row < 0 || row >= ROWS ? -1 : row * COLS + col;
}

export const hasCell = (hex, cell) => !!hex && cell >= 0 && !!(parseInt(hex[cell >> 2], 16) & (8 >> (cell & 3)));

/** hex with this cell added */
export function addCell(hex, cell) {
  if (cell < 0 || hasCell(hex, cell)) return hex;
  const from = hex || EMPTY;
  const i = cell >> 2;
  return from.slice(0, i) + (parseInt(from[i], 16) | (8 >> (cell & 3))).toString(16) + from.slice(i + 1);
}
