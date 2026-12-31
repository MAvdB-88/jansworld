import { h, openOverlay, focusIfKeyboard } from './dom.js';
import { customLevelExit } from '../editor/customPlay.js';

/**
 * Pause button for the game scene (top left of the screen). Tapping it, or pressing Escape, pauses
 * the level and opens a menu to keep playing or to go back to the level select screen.
 *
 * The scene must have `releaseStuckTouchButtons()`; `levelFinished` and `challengeActive` block
 * the menu while the level end screen or a quiz is open, and `leaderboardManager` has its timer
 * moved on so the paused time does not count.
 *
 * @param {Phaser.Scene} scene
 * @param {number} x - centre of the button in screen (camera) coordinates
 * @param {number} y
 * @param {number} size
 */
export function addPauseButton(scene, x, y, size) {
  const bg = scene.add.rectangle(x, y, size, size, 0x000000, 0.45)
    .setStrokeStyle(2, 0xffffff, 0.5)
    .setScrollFactor(0)
    .setDepth(400)
    .setInteractive({ useHandCursor: true });

  // Two vertical bars
  const icon = scene.add.graphics().setScrollFactor(0).setDepth(401);
  const barW = size * 0.14;
  const barH = size * 0.46;
  const gap = size * 0.12;
  icon.fillStyle(0xffffff, 1);
  icon.fillRect(x - gap / 2 - barW, y - barH / 2, barW, barH);
  icon.fillRect(x + gap / 2, y - barH / 2, barW, barH);

  bg.on('pointerover', () => bg.setFillStyle(0x000000, 0.7));
  bg.on('pointerout', () => bg.setFillStyle(0x000000, 0.45));
  bg.on('pointerdown', () => openPauseMenu(scene));
  scene.input.keyboard.on('keydown-ESC', () => openPauseMenu(scene));
  return bg;
}

function openPauseMenu(scene) {
  if (scene.levelFinished || scene.challengeActive || !scene.scene.isActive()) return;

  const pausedAt = Date.now();
  scene.pausedAt = pausedAt; // the clock stands still, also when the page is refreshed now
  scene.scene.pause();
  scene.input.keyboard.enabled = false;

  const overlay = openOverlay(scene, { cardClass: 'pause-card', label: 'Pauze' });

  let done = false;
  const leave = (action) => {
    if (done) return;
    done = true;
    scene.pausedAt = null;
    overlay.close();
    scene.input.keyboard.enabled = true;
    scene.scene.resume();
    action();
  };

  const resume = () => leave(() => {
    // The paused time does not count for the top scores
    const timer = scene.leaderboardManager;
    if (timer && timer.startTime) timer.startTime += Date.now() - pausedAt;
    // Fingers lifted on top of the menu never reached the touch buttons
    scene.releaseStuckTouchButtons();
  });
  // A level from the level builder goes back to the builder or to the player's own levels
  const exit = scene.customLevel ? customLevelExit(scene.customLevel) : { key: 'LevelSelectScene', label: '🏠 Naar levels' };
  const toLevels = () => leave(() => scene.scene.start(exit.key, exit.data));

  const resumeBtn = h('button', { class: 'ui-btn ui-btn-green', type: 'button', onclick: resume }, '▶ Verder spelen');
  const levelsBtn = h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: toLevels }, exit.label);

  overlay.card.append(
    h('h1', { class: 'ui-title' }, '⏸ Pauze'),
    h('div', { class: 'ui-stack' }, resumeBtn, levelsBtn)
  );
  overlay.root.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    // Keep it from reaching Phaser, which would open the menu again right away
    e.stopPropagation();
    resume();
  });
  focusIfKeyboard(resumeBtn);
}
