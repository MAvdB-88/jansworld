import { h, openOverlay, focusIfKeyboard } from '../ui/dom.js';
import './editor.css';

/**
 * Playing a level from the level builder in GameScene: a button to go back, and a finish screen
 * instead of the leaderboard (custom levels unlock nothing and have no high scores).
 *
 * scene.customLevel is { id, name, data, fromEditor }.
 */

/** Where the back button goes: the builder when testing, otherwise the list of levels */
function leave(scene) {
  scene.scene.start(scene.customLevel.fromEditor ? 'EditorScene' : 'MyLevelsScene');
}

/** A button at the top centre of the screen to stop playing */
export function addCustomLevelHud(scene) {
  const fromEditor = scene.customLevel.fromEditor;
  const label = fromEditor ? '🛠️ Verder bouwen' : '⬅ Stoppen';
  const height = scene.uiPx(46);
  const x = scene.cameras.main.width / 2;
  const y = 12 + height / 2;
  const text = scene.add.text(x, y, label, {
    fontSize: scene.fontPx(22), fill: '#ffffff', fontStyle: 'bold'
  }).setOrigin(0.5).setScrollFactor(0).setDepth(402);
  const bg = scene.add.rectangle(x, y, text.width + scene.uiPx(36), height, fromEditor ? 0x2e6b2e : 0x333344, 0.85)
    .setStrokeStyle(2, 0xffffff, 0.5)
    .setScrollFactor(0)
    .setDepth(401)
    .setInteractive({ useHandCursor: true });
  bg.on('pointerup', () => {
    if (scene.levelFinished) return;
    leave(scene);
  });
}

/** The level is won: show the time and what to do next */
export function showCustomLevelComplete(scene) {
  const lm = scene.leaderboardManager;
  const time = lm ? lm.formatTime(lm.stopTimer()) : null;
  scene.scene.pause();

  const overlay = openOverlay(scene, { cardClass: 'ed-dialog', label: 'Level gehaald' });
  const go = (key, data) => {
    overlay.close();
    scene.scene.resume();
    scene.scene.start(key, data);
  };
  const buttons = [
    h('button', { class: 'ui-btn ui-btn-green', type: 'button',
      onclick: () => go('GameScene', { customLevel: scene.customLevel }) }, '🔁 Nog een keer'),
    scene.customLevel.fromEditor
      ? h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => go('EditorScene') }, '🛠️ Verder bouwen')
      : null,
    h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => go('MyLevelsScene') }, '📋 Mijn levels')
  ].filter(Boolean);

  overlay.card.append(...[
    h('div', { class: 'ed-trophy', 'aria-hidden': 'true' }, '🏆'),
    h('h1', { class: 'ui-title', style: 'color:#44ff44' }, 'Gehaald!'),
    h('p', { class: 'ui-subtitle' }, `Je hebt "${scene.customLevel.name}" uitgespeeld!`),
    time ? h('p', { class: 'lb-time' }, `Tijd: ${time}`) : null,
    h('div', { class: 'ui-row' }, buttons)
  ].filter(Boolean));
  focusIfKeyboard(buttons[0]);
}
