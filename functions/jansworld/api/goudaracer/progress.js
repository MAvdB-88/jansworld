/**
 * GoudaRacer progress in the cloud, so it is kept when the browser forgets it and can be taken to
 * another device. Uses the Jan's World account (player name and date of birth).
 * POST /jansworld/api/goudaracer/progress
 * Body: { playerName, dateOfBirth, progress? }
 * The progress sent along is merged with the saved progress (best stars, every unlock); the answer
 * is the merged progress. Without progress it only reads.
 */

import { cleanProgress, mergeProgress, sameProgress } from '../../../../src/goudaracer/progressMerge.js';

// The table is created on first use, so no manual migration is needed (see also schema.sql)
let tableReady = false;
async function ensureTable(DB) {
  if (tableReady) return;
  await DB.prepare(`CREATE TABLE IF NOT EXISTS goudaracer_progress (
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
    const { playerName, dateOfBirth, progress } = body || {};
    if (typeof playerName !== 'string' || !playerName.trim() || typeof dateOfBirth !== 'string' || !dateOfBirth) {
      return fail('Je bent niet ingelogd.', 401);
    }
    const name = playerName.trim();

    const player = await DB.prepare('SELECT date_of_birth FROM player_progress WHERE player_name = ?').bind(name).first();
    if (!player) return fail('Gebruiker niet gevonden.', 404);
    if (player.date_of_birth !== dateOfBirth) return fail('Geboortedatum klopt niet.', 401);

    await ensureTable(DB);
    const row = await DB.prepare('SELECT data FROM goudaracer_progress WHERE player_name = ?').bind(name).first();
    let saved = null;
    if (row) {
      try {
        saved = cleanProgress(JSON.parse(row.data));
      } catch {
        saved = null;
      }
    }
    const merged = progress ? mergeProgress(saved, progress) : cleanProgress(saved);
    if (progress && (!saved || !sameProgress(saved, merged))) {
      await DB.prepare(`INSERT INTO goudaracer_progress (player_name, data, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(player_name) DO UPDATE SET data = excluded.data, updated_at = CURRENT_TIMESTAMP`)
        .bind(name, JSON.stringify(merged)).run();
    }
    return json({ success: true, playerName: name, progress: merged });
  } catch (error) {
    console.error('Error with GoudaRacer progress:', error);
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
