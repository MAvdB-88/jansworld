/**
 * Levels that players build themselves.
 * POST /jansworld/api/customLevels
 * Body: { action, playerName, dateOfBirth, id?, name?, data?, shared? }
 *   list       - the player's own levels
 *   listShared - levels other players chose to share
 *   get        - one level: the player's own, or one that another player shares
 *   save       - create or overwrite one of the player's own levels
 *   share      - share one of the player's own levels with everyone, or stop sharing it
 *   delete     - delete one of the player's own levels
 *
 * Every action checks the player's name and date of birth (as saveProgress does). A level is
 * private to the account that made it until that account shares it; other players can then play
 * it, but only its maker can change, share or delete it.
 */

const MAX_LEVELS_PER_PLAYER = 100;
const MAX_NAME_LENGTH = 40;
const MAX_DATA_LENGTH = 200000;
const MAX_ITEMS = 2500;
const MAX_SHARED_LISTED = 100;

// The table is created on first use, so no manual migration is needed (see also schema.sql)
let tableReady = false;
async function ensureTable(DB) {
  if (tableReady) return;
  await DB.prepare(`CREATE TABLE IF NOT EXISTS custom_levels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_name TEXT NOT NULL,
    name TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    shared INTEGER NOT NULL DEFAULT 0
  )`).run();
  // Tables made before sharing existed lack the column
  const { results: columns } = await DB.prepare('PRAGMA table_info(custom_levels)').all();
  if (!columns.some(c => c.name === 'shared')) {
    await DB.prepare('ALTER TABLE custom_levels ADD COLUMN shared INTEGER NOT NULL DEFAULT 0').run();
  }
  await DB.prepare('CREATE INDEX IF NOT EXISTS idx_custom_levels_player ON custom_levels(player_name)').run();
  tableReady = true;
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store'
    }
  });
}

const fail = (error, status) => json({ success: false, error }, status);

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function onRequestPost(context) {
  try {
    const { DB } = context.env;
    if (!DB) return fail('Database not configured.', 500);

    let body;
    try {
      body = await context.request.json();
    } catch {
      return fail('Ongeldig verzoek.', 400);
    }
    const { action, playerName, dateOfBirth } = body || {};

    if (typeof playerName !== 'string' || !playerName.trim() || typeof dateOfBirth !== 'string' || !dateOfBirth) {
      return fail('Je bent niet ingelogd.', 401);
    }
    const name = playerName.trim();

    const player = await DB.prepare(
      'SELECT date_of_birth FROM player_progress WHERE player_name = ?'
    ).bind(name).first();
    if (!player || player.date_of_birth !== dateOfBirth) {
      return fail('Je bent niet goed ingelogd. Log opnieuw in.', 401);
    }

    await ensureTable(DB);

    if (action === 'list') {
      const { results } = await DB.prepare(
        'SELECT id, name, updated_at, shared FROM custom_levels WHERE player_name = ? ORDER BY updated_at DESC, id DESC'
      ).bind(name).all();
      return json({
        success: true,
        levels: results.map(r => ({ id: r.id, name: r.name, updatedAt: r.updated_at, shared: r.shared === 1 }))
      });
    }

    if (action === 'listShared') {
      const { results } = await DB.prepare(
        'SELECT id, name, player_name, updated_at FROM custom_levels WHERE shared = 1 AND player_name != ? ' +
        'ORDER BY updated_at DESC, id DESC LIMIT ?'
      ).bind(name, MAX_SHARED_LISTED).all();
      return json({
        success: true,
        levels: results.map(r => ({ id: r.id, name: r.name, maker: r.player_name, updatedAt: r.updated_at }))
      });
    }

    if (action === 'get') {
      const id = parseId(body.id);
      if (!id) return fail('Level niet gevonden.', 404);
      // The player's own level, or one its maker shares
      const row = await DB.prepare(
        'SELECT id, name, data, player_name, shared FROM custom_levels WHERE id = ? AND (player_name = ? OR shared = 1)'
      ).bind(id, name).first();
      if (!row) return fail('Level niet gevonden.', 404);
      let data;
      try {
        data = JSON.parse(row.data);
      } catch {
        data = null;
      }
      return json({
        success: true,
        level: { id: row.id, name: row.name, data, maker: row.player_name, mine: row.player_name === name, shared: row.shared === 1 }
      });
    }

    if (action === 'save') {
      const levelName = typeof body.name === 'string' ? body.name.trim().slice(0, MAX_NAME_LENGTH) : '';
      if (!levelName) return fail('Geef je level een naam.', 400);

      const data = body.data;
      if (!data || typeof data !== 'object' || !Array.isArray(data.items) || data.items.length > MAX_ITEMS) {
        return fail('Dit level kan niet worden opgeslagen.', 400);
      }
      const dataText = JSON.stringify(data);
      if (dataText.length > MAX_DATA_LENGTH) {
        return fail('Je level is te groot om op te slaan.', 400);
      }

      const id = body.id === null || body.id === undefined ? null : parseId(body.id);
      if (id) {
        const result = await DB.prepare(
          'UPDATE custom_levels SET name = ?, data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND player_name = ?'
        ).bind(levelName, dataText, id, name).run();
        if (!result.meta || result.meta.changes === 0) return fail('Level niet gevonden.', 404);
        return json({ success: true, id });
      }

      const count = await DB.prepare(
        'SELECT COUNT(*) AS n FROM custom_levels WHERE player_name = ?'
      ).bind(name).first();
      if (count && count.n >= MAX_LEVELS_PER_PLAYER) {
        return fail(`Je hebt al ${MAX_LEVELS_PER_PLAYER} levels. Gooi er eerst een weg.`, 400);
      }
      const result = await DB.prepare(
        'INSERT INTO custom_levels (player_name, name, data) VALUES (?, ?, ?)'
      ).bind(name, levelName, dataText).run();
      return json({ success: true, id: result.meta.last_row_id }, 201);
    }

    if (action === 'share') {
      const id = parseId(body.id);
      if (!id) return fail('Level niet gevonden.', 404);
      const shared = body.shared === true ? 1 : 0;
      const result = await DB.prepare(
        'UPDATE custom_levels SET shared = ? WHERE id = ? AND player_name = ?'
      ).bind(shared, id, name).run();
      if (!result.meta || result.meta.changes === 0) return fail('Level niet gevonden.', 404);
      return json({ success: true, shared: shared === 1 });
    }

    if (action === 'delete') {
      const id = parseId(body.id);
      if (!id) return fail('Level niet gevonden.', 404);
      await DB.prepare('DELETE FROM custom_levels WHERE id = ? AND player_name = ?').bind(id, name).run();
      return json({ success: true });
    }

    return fail('Onbekende actie.', 400);
  } catch (error) {
    console.error('customLevels error:', error);
    return fail('Er ging iets mis op de server.', 500);
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }
  });
}
