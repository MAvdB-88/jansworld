/**
 * Jan's World goes on where you were after a refresh, or after an iPad threw the page away to save memory: in the
 * level, with your stars, quizzes, key, lives and time, or in the level builder. It is kept for this browser tab
 * only (sessionStorage), so opening the game later starts at the level menu as always.
 */

const KEY = 'jansworld_resume';
const KEEP_EVERY = 2000; // ms
const MAX_TRIES = 3; // when going on fails again and again: back to the level menu
const SAFE_TIME = 2000; // ms without damage after going on

const read = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
};

function write(value) {
  try {
    if (value) sessionStorage.setItem(KEY, JSON.stringify(value));
    else sessionStorage.removeItem(KEY);
  } catch {
    // storage full or disabled: it just isn't kept
  }
}

/** Keeps where the player is, now and then and when the page goes away */
export function watchGame(game, progressManager) {
  const keep = () => {
    const open = (key) => game.scene.isActive(key) || game.scene.isPaused(key);
    const name = progressManager.getPlayerName();
    if (open('GameScene')) {
      const data = describeLevel(game.scene.getScene('GameScene'));
      write(data && { name, scene: 'GameScene', data });
    } else if (open('EditorScene')) write({ name, scene: 'EditorScene' }); // the level itself is in editor/draft.js
    else if (open('MyLevelsScene')) write({ name, scene: 'MyLevelsScene', data: { tab: game.scene.getScene('MyLevelsScene').tab } });
    else if (open('LevelSelectScene')) write(null);
    // else: still loading, leave it
  };
  setInterval(keep, KEEP_EVERY);
  window.addEventListener('pagehide', keep);
  document.addEventListener('visibilitychange', () => document.hidden && keep());
}

/** The scene to go on in: { scene, data }, or null for the level menu */
export function keptScene(progressManager) {
  const kept = read();
  const tries = (kept?.tries || 0) + 1;
  const level = kept?.data?.level;
  if (!kept || kept.name !== progressManager.getPlayerName() || tries > MAX_TRIES || level > progressManager.getHighestUnlockedLevel()) {
    write(null);
    return null;
  }
  write({ ...kept, tries }); // written again without tries as soon as the game runs
  return kept;
}

/** Start data for the GameScene with everything done so far, or null when the level is finished */
function describeLevel(scene) {
  if (scene.levelFinished) return null;
  const start = scene.customLevel ? { customLevel: scene.customLevel } : { level: scene.currentLevel };
  if (scene.isDying) return start; // the level was about to start again
  const boss = scene.bossEncounter;
  const { x, y } = boss.active ? boss.returnPosition : scene.player;
  const timer = scene.leaderboardManager;
  return {
    ...start,
    kept: {
      x, y, left: scene.player.flipX,
      lives: scene.playerLives,
      quizzes: scene.challengeDoors.map((d) => d.challenge.isCompleted),
      inQuiz: scene.challengeDoors.some((d) => d.challenge.isActive),
      stars: scene.tokensGroup.getChildren().map((t) => !t.active), // true: picked up
      monsters: scene.monsters.slice(0, scene.levelGeometry.getMonsters().length).map((m) => m.isAlive), // not those of a cannon
      hasKey: scene.hasKey,
      boss: { beaten: !!boss.door?.isCompleted || (boss.active && !!boss.boss && !boss.boss.isAlive), fighting: boss.active },
      time: (scene.pausedAt || Date.now()) - timer.startTime
    }
  };
}

/** At the end of GameScene.create: brings a fresh level to where it was */
export function restoreLevel(scene, kept) {
  scene.challengeDoors.forEach((door, i) => {
    // Standing in a door you had closed does not open the quiz again; when you were busy with it, it does
    door.playerWasOverlapping = !kept.inQuiz;
    if (!kept.quizzes[i]) return;
    door.challenge.isCompleted = true;
    door.updateVisuals();
    scene.completedChallenges++;
  });
  scene.tokensGroup.getChildren().forEach((star, i) => {
    if (!kept.stars[i]) return;
    scene.tweens.killTweensOf(star);
    star.disableBody(true, true);
    scene.completedChallenges++;
  });
  scene.monsters.forEach((monster, i) => {
    if (kept.monsters[i] !== false) return;
    monster.isAlive = false;
    monster.destroy();
  });
  if (kept.boss.beaten) scene.completedChallenges++;
  scene.bossEncounter.resume(kept.boss);
  if (kept.hasKey) scene.hasKey = true;
  else if (!scene.hasKey && scene.completedChallenges >= scene.totalChallenges) scene.spawnKey();

  scene.playerLives = kept.lives;
  scene.player.setPosition(kept.x, kept.y).setFlipX(kept.left);
  scene.cameras.main.centerOn(kept.x, kept.y);
  scene.leaderboardManager.startTime = Date.now() - kept.time;
  scene.updateProgressUI();
  scene.updateHealthUI();

  // A monster may be right here: a moment to look around first
  scene.invulnerable = true;
  scene.player.alpha = 0.5;
  scene.time.delayedCall(SAFE_TIME, () => {
    if (scene.bossEncounter.active) return; // the fight looks after this itself
    scene.invulnerable = false;
    scene.player.alpha = 1;
  });
}
