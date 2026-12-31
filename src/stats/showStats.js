import { ProgressManager } from '../ProgressManager.js';
import { readAliens, syncAliens } from '../AliensTally.js';
import { CloudSave } from '../goudaracer/cloudSave.js';
import { loadProgress } from '../goudaracer/missions.js';
import { ProgressKeeper } from '../goudaracer/progressKeeper.js';
import { openStats } from './openStats.js';

const PATIENCE = 4000; // ms to wait for the cloud; after that you see what is on this device

/**
 * Gathers what the player did in all games, also on other devices, and opens the statistics screen.
 *
 * @param {{ game?: 'aliens' | 'goudaracer', scene?: Phaser.Scene, progress?: object, map?: object }} options
 *   game: which one to show first; progress and map: from a running GoudaRacer, which keeps its own progress up to date
 */
export async function showStats({ game = 'goudaracer', scene = null, progress = null, map = null } = {}) {
  const player = new ProgressManager();
  const mine = progress || loadProgress();
  const inTime = (promise) => Promise.race([promise, new Promise((r) => setTimeout(r, PATIENCE, null))]);
  const [cloud] = await Promise.all([
    inTime(syncAliens(player)),
    progress ? null : inTime(new ProgressKeeper(mine, new CloudSave(), () => {}).sync())
  ]);
  const name = player.getPlayerName();
  const aliens = name && (cloud || { stats: readAliens(name), levels: null, custom: null, unlocked: player.getHighestUnlockedLevel() });
  if (scene && !scene.scene.isActive()) return; // you went on to a level
  openStats({ game, scene, progress: mine, map, aliens });
}
