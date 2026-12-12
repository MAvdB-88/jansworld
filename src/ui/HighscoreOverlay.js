import { h, openOverlay, focusIfKeyboard } from './dom.js';
import { LeaderboardManager } from '../LeaderboardManager.js';

/**
 * Show the top 10 of any level, without having to play it first. The player switches between
 * levels with the tabs at the top.
 *
 * @param {Phaser.Scene} scene - the scene the overlay belongs to (closed when it shuts down)
 * @param {{ level?: number, maxLevels: number, playerName?: string }} options
 */
export function showHighscores(scene, { level = 1, maxLevels, playerName = '' }) {
  const leaderboardManager = new LeaderboardManager(scene);
  const overlay = openOverlay(scene, { cardClass: 'lb-card hs-card', label: 'Topscores' });

  const tabs = h('div', { class: 'hs-tabs ui-row', role: 'tablist' });
  const board = h('div', { class: 'lb-board', role: 'tabpanel' });
  const closeBtn = h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => overlay.close() }, 'Sluiten');

  overlay.card.append(
    h('div', { class: 'lb-head' },
      h('h1', { class: 'ui-title' }, '🏆 Topscores'),
      tabs
    ),
    board,
    h('div', { class: 'lb-actions ui-row' }, closeBtn)
  );

  // Tap next to the card or press Escape to close. The tap must also start there: the click of the
  // tap that opened the overlay arrives after it is open and must not close it again.
  let downOnBackdrop = false;
  overlay.root.addEventListener('pointerdown', (e) => { downOnBackdrop = e.target === overlay.root; });
  overlay.root.addEventListener('click', (e) => {
    if (downOnBackdrop && e.target === overlay.root) overlay.close();
    downOnBackdrop = false;
  });
  overlay.root.addEventListener('keydown', (e) => { if (e.key === 'Escape') overlay.close(); });

  const tabButtons = [];
  for (let lvl = 1; lvl <= maxLevels; lvl++) {
    const tab = h('button', {
      class: 'ui-btn hs-tab',
      type: 'button',
      role: 'tab',
      onclick: () => select(lvl)
    }, `Level ${lvl}`);
    tabButtons.push(tab);
  }
  tabs.append(...tabButtons);

  // Only the answer for the last tab tapped is shown, even when an earlier one arrives later
  let request = 0;
  async function select(lvl) {
    const current = ++request;
    tabButtons.forEach((tab, i) => {
      const active = i + 1 === lvl;
      tab.classList.toggle('ui-btn-green', active);
      tab.setAttribute('aria-selected', String(active));
    });
    board.replaceChildren(h('p', { class: 'ui-muted' }, 'Laden...'));

    let leaderboard;
    try {
      leaderboard = await leaderboardManager.getLeaderboard(10, lvl);
    } catch (error) {
      if (current === request) {
        board.replaceChildren(h('p', { class: 'ui-error' }, 'Fout bij laden leaderboard'));
      }
      return;
    }
    if (current !== request) return;
    board.replaceChildren(...leaderboardManager.renderLeaderboard(leaderboard, lvl, playerName));
  }

  select(Math.min(Math.max(1, level), maxLevels));
  focusIfKeyboard(closeBtn);
  return overlay;
}
