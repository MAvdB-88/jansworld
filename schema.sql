-- Leaderboard table for Jan's World
CREATE TABLE IF NOT EXISTS leaderboard (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_name TEXT,
  completion_time INTEGER NOT NULL,
  level INTEGER NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Index for faster queries on completion time
CREATE INDEX IF NOT EXISTS idx_completion_time ON leaderboard(completion_time);
CREATE INDEX IF NOT EXISTS idx_leaderboard_level ON leaderboard(level);

-- Player progress table
CREATE TABLE IF NOT EXISTS player_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_name TEXT NOT NULL UNIQUE,
  date_of_birth TEXT NOT NULL,
  highest_unlocked_level INTEGER NOT NULL DEFAULT 1,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_player_name ON player_progress(player_name);

-- Levels that players build in the level builder. Only the player who made a level can see it,
-- until that player shares it (shared = 1); then every player can play it.
-- The API (functions/api/customLevels.js) also creates this table on first use, and adds the
-- shared column to tables made before sharing existed.
CREATE TABLE IF NOT EXISTS custom_levels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_name TEXT NOT NULL,
  name TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  shared INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_custom_levels_player ON custom_levels(player_name);

-- GoudaRacer progress (stars per mission, driving licence) per Jan's World account, as JSON.
-- The API (functions/jansworld/api/goudaracer/progress.js) also creates this table on first use.
CREATE TABLE IF NOT EXISTS goudaracer_progress (
  player_name TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- What each player did in Jan's World (counts, as JSON), for the statistics screen.
-- The API (functions/jansworld/api/stats.js) also creates this table on first use.
CREATE TABLE IF NOT EXISTS aliens_stats (
  player_name TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
