/**
 * What a player did in Jan's World, for the statistics screen.
 * POST /jansworld/api/stats
 * Body: { playerName, dateOfBirth, stats? }
 * The counts sent along are merged with the saved ones (the highest of each). The answer:
 *   stats    - the merged counts (src/AliensTally.js)
 *   levels   - per level the player finished: { level, time (best, ms), finished, place, players }, from the leaderboard
 *   custom   - { made, shared }: levels the player built
 *   unlocked - the highest unlocked level
 */

import { cleanCounts, mergeCounts } from '../../../src/stats/counts.js';

// The table is created on first use, so no manual migration is needed (see also schema.sql)
let tableReady = false;
async function ensureTable(DB) {
  if (tableReady) return;
  await DB.prepare(`CREATE TABLE IF NOT EXISTS aliens_stats (
    player_name TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`).run();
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
    const { playerName, dateOfBirth, stats } = body || {};
    if (typeof playerName !== 'string' || !playerName.trim() || typeof dateOfBirth !== 'string' || !dateOfBirth) {
      return fail('Je bent niet ingelogd.', 401);
    }
    const name = playerName.trim();
    const player = await DB.prepare('SELECT date_of_birth, highest_unlocked_level FROM player_progress WHERE player_name = ?').bind(name).first();
    if (!player || player.date_of_birth !== dateOfBirth) return fail('Je bent niet goed ingelogd. Log opnieuw in.', 401);

    await ensureTable(DB);
    const row = await DB.prepare('SELECT data FROM aliens_stats WHERE player_name = ?').bind(name).first();
    let saved = {};
    try {
      saved = cleanCounts(JSON.parse(row?.data ?? '{}'));
    } catch {
      // a broken save: start again
    }
    const merged = mergeCounts(saved, stats);
    if (JSON.stringify(merged) !== JSON.stringify(saved)) {
      await DB.prepare(`INSERT INTO aliens_stats (player_name, data, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(player_name) DO UPDATE SET data = excluded.data, updated_at = CURRENT_TIMESTAMP`)
        .bind(name, JSON.stringify(merged)).run();
    }

    // The place among all players, each with their best time
    const { results: levels } = await DB.prepare(`
      WITH best AS (
        SELECT level, player_name, MIN(completion_time) AS time, COUNT(*) AS finished FROM leaderboard GROUP BY level, player_name
      ), ranked AS (
        SELECT *, RANK() OVER (PARTITION BY level ORDER BY time) AS place, COUNT(*) OVER (PARTITION BY level) AS players FROM best
      )
      SELECT level, time, finished, place, players FROM ranked WHERE player_name = ? ORDER BY level`).bind(name).all();

    let custom = { made: 0, shared: 0 };
    try {
      const n = await DB.prepare('SELECT COUNT(*) AS made, SUM(shared) AS shared FROM custom_levels WHERE player_name = ?').bind(name).first();
      custom = { made: n.made, shared: n.shared || 0 };
    } catch {
      // nobody has built a level yet, so there is no table (customLevels.js makes it)
    }
    return json({ success: true, stats: merged, levels, custom, unlocked: player.highest_unlocked_level });
  } catch (error) {
    console.error('Error with statistics:', error);
    return fail('Opslaan mislukt.', 500);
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
