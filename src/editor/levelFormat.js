/**
 * The format of a level made in the level builder, and how it turns into LevelGeometry.
 *
 * A custom level is a grid of 70x70 cells over the normal 3200x2400 level world. Each cell holds
 * at most one thing. Stored as JSON:
 *
 *   { v: 1, items: [{ t: 'block', c: 3, r: 30 }, { t: 'quiz', c: 5, r: 29, questions: [...] }, ...] }
 *
 * c is the column (0 = left), r the row (0 = top). Row FLOOR_ROW is the grass floor that every
 * level has; it cannot be edited.
 */

export const TILE = 70;
export const COLS = 46;              // 46 * 70 = 3220: the floor tiles of the normal levels
export const ROWS = 32;              // editable rows 0..31
export const FLOOR_ROW = 32;         // y centre 2300, like LevelGeometry.floorY
const ORIGIN_Y = 25;                 // top of row 0, so that the floor row is centred on y 2300

/** Where the boss fight of a custom level takes place: above the level, out of reach. */
export const BOSS_ARENA = { x: 0, y: -1000, width: 1600, height: 800 };

/**
 * Everything that can be placed, in the order of the toolbar.
 * unique: only one per level (placing it again moves it). keep: cannot be erased, only moved.
 * door: occupies this cell and the one above it.
 */
export const ITEM_TYPES = {
  block:  { label: 'Blok' },
  start:  { label: 'Start', unique: true, keep: true },
  exit:   { label: 'Uitgang', unique: true, keep: true, door: true },
  star:   { label: 'Ster' },
  slime:  { label: 'Slijm' },
  spider: { label: 'Spin' },
  quiz:   { label: 'Quizdeur', door: true },
  key:    { label: 'Sleutel', unique: true },
  tpIn:   { label: 'Teleport in', unique: true },
  tpOut:  { label: 'Teleport uit', unique: true },
  boss:   { label: 'Baasdeur', unique: true, door: true }
};

export const MAX_ITEMS = 2500;
export const MAX_QUESTIONS = 10;

export function cellCenter(c, r) {
  return { x: c * TILE + TILE / 2, y: ORIGIN_Y + r * TILE + TILE / 2 };
}

/** The cell under a world position, or null outside the editable grid. */
export function cellAt(x, y) {
  const c = Math.floor(x / TILE);
  const r = Math.floor((y - ORIGIN_Y) / TILE);
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return null;
  return { c, r };
}

/** Top-left corner of a cell, for drawing the grid. */
export function cellTopLeft(c, r) {
  return { x: c * TILE, y: ORIGIN_Y + r * TILE };
}

export const WORLD_TOP = ORIGIN_Y;
export const WORLD_BOTTOM = ORIGIN_Y + (FLOOR_ROW + 1) * TILE;   // bottom of the floor row
export const WORLD_RIGHT = COLS * TILE;

/** A fresh level: start bottom left, exit bottom right. It can be played straight away. */
export function newLevel() {
  return {
    v: 1,
    items: [
      { t: 'start', c: 1, r: ROWS - 1 },
      { t: 'exit', c: COLS - 2, r: ROWS - 1 }
    ]
  };
}

/**
 * Clean up level data from storage: drop anything unknown, out of range or doubled.
 * Never throws; a broken level becomes a fresh one.
 */
export function sanitizeLevel(level) {
  const items = Array.isArray(level?.items) ? level.items : [];
  const seenCells = new Set();
  const seenUnique = new Set();
  const clean = [];
  for (const item of items) {
    if (!item || !ITEM_TYPES[item.t]) continue;
    const c = Number(item.c);
    const r = Number(item.r);
    if (!Number.isInteger(c) || !Number.isInteger(r) || c < 0 || c >= COLS || r < 0 || r >= ROWS) continue;
    const key = `${c},${r}`;
    if (seenCells.has(key)) continue;
    if (ITEM_TYPES[item.t].unique) {
      if (seenUnique.has(item.t)) continue;
      seenUnique.add(item.t);
    }
    seenCells.add(key);
    const cleanItem = { t: item.t, c, r };
    if (item.t === 'quiz') cleanItem.questions = sanitizeQuestions(item.questions);
    clean.push(cleanItem);
    if (clean.length >= MAX_ITEMS) break;
  }
  const result = { v: 1, items: clean };
  const fresh = newLevel();
  for (const required of fresh.items) {
    if (!seenUnique.has(required.t)) {
      // Put it back where it starts in a new level, or anywhere free
      const spot = seenCells.has(`${required.c},${required.r}`) ? findFreeCell(seenCells) : required;
      if (spot) {
        result.items.push({ t: required.t, c: spot.c, r: spot.r });
        seenCells.add(`${spot.c},${spot.r}`);
      }
    }
  }
  return result;
}

function findFreeCell(taken) {
  for (let r = ROWS - 1; r >= 0; r--) {
    for (let c = 0; c < COLS; c++) {
      if (!taken.has(`${c},${r}`)) return { c, r };
    }
  }
  return null;
}

const str = (value, max = 200) => (typeof value === 'string' ? value.slice(0, max) : '');

/** Keep only complete questions of the types the game knows. */
export function sanitizeQuestions(questions) {
  if (!Array.isArray(questions)) return [];
  const clean = [];
  for (const q of questions) {
    if (!q) continue;
    if (q.type === 'multipleChoice') {
      const options = Array.isArray(q.options) ? q.options.map(o => str(o, 80)).filter(o => o.trim()) : [];
      const correctIndex = Number(q.correctIndex);
      if (str(q.question).trim() && options.length >= 2 && Number.isInteger(correctIndex) &&
          correctIndex >= 0 && correctIndex < options.length) {
        clean.push({ type: 'multipleChoice', question: str(q.question), options: options.slice(0, 4), correctIndex });
      }
    } else if (q.type === 'calculation') {
      const answer = Number(q.answer);
      if (str(q.question).trim() && Number.isInteger(answer)) {
        clean.push({ type: 'calculation', question: str(q.question), answer });
      }
    } else if (q.type === 'clock') {
      const hours = Number(q.hours);
      const minutes = Number(q.minutes);
      if (Number.isInteger(hours) && hours >= 0 && hours <= 23 && Number.isInteger(minutes) && minutes >= 0 && minutes <= 59) {
        clean.push({ type: 'clock', hours, minutes });
      }
    } else if (q.type === 'spelling') {
      if (str(q.answer, 40).trim()) {
        clean.push({ type: 'spelling', image: str(q.image, 40), answer: str(q.answer, 40).trim(), hint: str(q.hint) });
      }
    }
    if (clean.length >= MAX_QUESTIONS) break;
  }
  return clean;
}

/**
 * Problems that keep the level from being played, in words for a child.
 * @returns {string[]} empty when the level can be played
 */
export function playProblems(level) {
  const problems = [];
  const has = (t) => level.items.some(i => i.t === t);
  if (!has('start')) problems.push('Zet de start 🙂 neer: daar begint je poppetje.');
  if (!has('exit')) problems.push('Zet een uitgang 🚪 neer: daar moet je naartoe.');
  if (has('tpIn') && !has('tpOut')) problems.push('Je teleport heeft een ingang, maar nog geen uitgang. Zet "Teleport uit" ergens neer.');
  if (has('tpOut') && !has('tpIn')) problems.push('Je teleport heeft een uitgang, maar nog geen ingang. Zet "Teleport in" ergens neer.');
  for (const quiz of level.items.filter(i => i.t === 'quiz')) {
    if (!quiz.questions || quiz.questions.length === 0) {
      problems.push('Een quizdeur heeft nog geen vragen. Tik er met de quizdeur op om vragen te maken.');
      break;
    }
  }
  return problems;
}

/**
 * Fill a LevelGeometry from a custom level.
 * @param {Object} level - sanitized level data
 * @param {LevelGeometry} geometry
 */
export function fillGeometry(level, geometry) {
  geometry.floorTiles = [];
  for (let c = 0; c < COLS; c++) {
    geometry.floorTiles.push({ x: c * TILE + TILE / 2, y: geometry.floorY });
  }

  const blocks = new Set(level.items.filter(i => i.t === 'block').map(i => `${i.c},${i.r}`));
  const isBlock = (c, r) => r === FLOOR_ROW || blocks.has(`${c},${r}`);

  // Neighbouring blocks in a row become one platform, so monsters walk across all of it
  geometry.platforms = [];
  for (let r = 0; r < ROWS; r++) {
    let c = 0;
    while (c < COLS) {
      if (!blocks.has(`${c},${r}`)) { c++; continue; }
      const first = c;
      while (c < COLS && blocks.has(`${c},${r}`)) c++;
      const width = (c - first) * TILE;
      geometry.platforms.push({ x: first * TILE + width / 2, y: cellCenter(0, r).y, width });
    }
  }

  /** The stretch of blocks a monster in cell (c, r) lands on, in world x */
  const groundRun = (c, r) => {
    for (let row = r + 1; row <= FLOOR_ROW; row++) {
      if (!isBlock(c, row)) continue;
      let left = c;
      let right = c;
      while (left > 0 && isBlock(left - 1, row)) left--;
      while (right < COLS - 1 && isBlock(right + 1, row)) right++;
      return { minX: left * TILE, maxX: (right + 1) * TILE };
    }
    return { minX: 0, maxX: COLS * TILE };
  };

  const at = (t) => level.items.find(i => i.t === t);

  const start = at('start') || newLevel().items[0];
  const startPos = cellCenter(start.c, start.r);
  geometry.startX = startPos.x;
  geometry.startY = startPos.y;

  const exit = at('exit') || newLevel().items[1];
  const exitPos = cellCenter(exit.c, exit.r);
  geometry.doorX = exitPos.x;
  geometry.doorY = exitPos.y;

  // Without a key spot the key appears at the exit
  const key = at('key');
  const keyPos = key ? cellCenter(key.c, key.r) : exitPos;
  geometry.keyX = keyPos.x;
  geometry.keyY = keyPos.y;

  geometry.tokens = level.items.filter(i => i.t === 'star').map(i => cellCenter(i.c, i.r));

  geometry.monsters = level.items
    .filter(i => i.t === 'slime' || i.t === 'spider')
    .map(i => {
      const pos = cellCenter(i.c, i.r);
      const patrol = groundRun(i.c, i.r);
      return { type: i.t, x: pos.x, y: pos.y, platformWidth: patrol.maxX - patrol.minX, patrol };
    });

  geometry.challengeDoors = level.items
    .filter(i => i.t === 'quiz' && i.questions && i.questions.length > 0)
    .map(i => {
      const pos = cellCenter(i.c, i.r);
      return { x: pos.x, y: pos.y - TILE / 2, challengeType: 'quiz', challengeData: { questions: i.questions } };
    });

  const tpIn = at('tpIn');
  const tpOut = at('tpOut');
  geometry.teleporters = tpIn && tpOut
    ? [{ ...cellCenter(tpIn.c, tpIn.r), type: 'from' }, { ...cellCenter(tpOut.c, tpOut.r), type: 'to' }]
    : [];

  const boss = at('boss');
  if (boss) {
    const pos = cellCenter(boss.c, boss.r);
    geometry.bossDoor = {
      x: pos.x,
      y: pos.y - TILE / 2,
      label: '👾 BAAS',
      platform: null,
      arena: { ...BOSS_ARENA },
      appearMessage: '🚪 De baasdeur is verschenen!'
    };
  } else {
    geometry.bossDoor = null;
  }
}

/**
 * Work out the answer of a simple sum such as "7 x 8" or "12 + 30 - 2", for the quiz editor.
 * Supports + - x × * : / ÷ and brackets. Returns null when it is not a whole number.
 */
export function solveSum(text) {
  const tokens = String(text)
    .replace(/[×xX*]/g, '*')
    .replace(/[:÷/]/g, '/')
    .replace(/=|\?/g, '')
    .replace(/(hoeveel|is|wat)/gi, '')
    .match(/\d+|[-+*/()]/g);
  if (!tokens || tokens.length === 0) return null;
  // Only digits, operators and brackets may be in the text (besides spaces and the words above)
  const leftover = String(text).replace(/[×xX*:÷/=?+\-()\d\s]|hoeveel|is|wat/gi, '');
  if (leftover.trim()) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];
  const expr = () => {
    let value = term();
    while (peek() === '+' || peek() === '-') {
      const op = next();
      const rhs = term();
      value = op === '+' ? value + rhs : value - rhs;
    }
    return value;
  };
  const term = () => {
    let value = factor();
    while (peek() === '*' || peek() === '/') {
      const op = next();
      const rhs = factor();
      value = op === '*' ? value * rhs : value / rhs;
    }
    return value;
  };
  const factor = () => {
    const token = next();
    if (token === '-') return -factor();
    if (token === '(') {
      const value = expr();
      if (next() !== ')') throw new Error('bracket');
      return value;
    }
    if (token !== undefined && /^\d+$/.test(token)) return Number(token);
    throw new Error('token');
  };
  try {
    const value = expr();
    if (pos !== tokens.length || !Number.isFinite(value) || !Number.isInteger(value)) return null;
    // A sum needs an operator; a bare number is not worth filling in
    if (!tokens.some(t => /[-+*/]/.test(t))) return null;
    return value;
  } catch {
    return null;
  }
}
