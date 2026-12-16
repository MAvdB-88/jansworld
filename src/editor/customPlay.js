import { h, openOverlay, focusIfKeyboard } from '../ui/dom.js';
import './editor.css';

/**
 * Playing a level from the level builder in GameScene: a button to go back, and a finish screen
 * instead of the leaderboard (custom levels unlock nothing and have no high scores).
 *
 * scene.customLevel is { id, name, data, fromEditor, maker?, tab? }: maker is set for a level
 * another player shares, tab is the tab of the level list it was started from.
 */

/**
 * Where to go when the player stops: the builder when testing, otherwise the list of levels the
 * level was picked from. Also used by the pause menu.
 * @returns {{ key: string, data?: Object, label: string }}
 */
export function customLevelExit(customLevel) {
  if (customLevel.fromEditor) return { key: 'EditorScene', label: '🛠️ Verder bouwen' };
  return customLevel.tab === 'shared'
    ? { key: 'MyLevelsScene', data: { tab: 'shared' }, label: '🌍 Levels van anderen' }
    : { key: 'MyLevelsScene', data: { tab: 'mine' }, label: '📋 Mijn levels' };
}

function leave(scene) {
  const exit = customLevelExit(scene.customLevel);
  scene.scene.start(exit.key, exit.data);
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
  const exit = customLevelExit(scene.customLevel);
  const buttons = [
    h('button', { class: 'ui-btn ui-btn-green', type: 'button',
      onclick: () => go('GameScene', { customLevel: scene.customLevel }) }, '🔁 Nog een keer'),
    h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => go(exit.key, exit.data) }, exit.label),
    scene.customLevel.fromEditor
      ? h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => go('MyLevelsScene') }, '📋 Mijn levels')
      : null
  ].filter(Boolean);
  const maker = scene.customLevel.maker;

  overlay.card.append(...[
    h('div', { class: 'ed-trophy', 'aria-hidden': 'true' }, '🏆'),
    h('h1', { class: 'ui-title', style: 'color:#44ff44' }, 'Gehaald!'),
    h('p', { class: 'ui-subtitle' }, maker
      ? `Je hebt "${scene.customLevel.name}" van ${maker} uitgespeeld!`
      : `Je hebt "${scene.customLevel.name}" uitgespeeld!`),
    time ? h('p', { class: 'lb-time' }, `Tijd: ${time}`) : null,
    h('div', { class: 'ui-row' }, buttons)
  ].filter(Boolean));
  focusIfKeyboard(buttons[0]);
}
