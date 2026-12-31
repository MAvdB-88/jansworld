import { h, openOverlay } from '../ui/dom.js';
import { goudaracerSections } from './goudaracerStats.js';
import { aliensSections } from './aliensStats.js';

/**
 * The screen "Mijn voortgang": everything a player has done and discovered. It opens over the landing page and over
 * the games (see showStats.js), with a tab for each game and for each part of it.
 *
 * @param {{ game: string, scene?: Phaser.Scene, progress: object, map?: { picture: HTMLCanvasElement, bounds: object }, aliens: object | null }} options
 *   game: the one to show first; progress of GoudaRacer; map: the picture of the town, only there in the game itself;
 *   aliens: see aliensStats.js
 */
export function openStats({ game, scene = null, progress, map = null, aliens }) {
  const overlay = openOverlay(scene, { cardClass: 'st-card', label: 'Mijn voortgang' });
  const games = [
    { id: 'aliens', name: "👽 Jan's World", sections: aliensSections(aliens) },
    { id: 'goudaracer', name: '🧀 GoudaRacer', sections: goudaracerSections(progress, map) }
  ];
  const body = h('div', { class: 'st-body', role: 'tabpanel' });
  const tabBar = h('div', { class: 'st-tabs', role: 'tablist' });
  const gameTabs = games.map((g) => h('button', { class: 'st-tab st-game', type: 'button', role: 'tab', onclick: () => choose(g) }, g.name));
  const mark = (tabs, chosen) => tabs.forEach((tab, i) => tab.setAttribute('aria-selected', String(i === chosen)));

  function choose(g) {
    mark(gameTabs, games.indexOf(g));
    const tabs = g.sections.map(({ emoji, title }, i) => h('button', {
      class: 'st-tab', type: 'button', role: 'tab', onclick: () => select(i)
    }, h('span', { class: 'st-emoji' }, emoji), title));
    const select = (i) => {
      mark(tabs, i);
      body.replaceChildren(...g.sections[i].render().filter(Boolean));
      overlay.root.scrollTop = 0;
    };
    tabBar.replaceChildren(...tabs);
    tabBar.classList.toggle('few', tabs.length <= 3);
    select(0);
  }

  overlay.card.append(
    h('h1', { class: 'ui-title' }, '📊 Mijn voortgang'),
    h('div', { class: 'st-games', role: 'tablist' }, gameTabs),
    h('div', { class: 'st-bar' }, // stays at the top while you scroll
      tabBar,
      h('button', { class: 'ui-btn', type: 'button', 'aria-label': 'Sluiten', onclick: overlay.close }, '✕')),
    body,
    h('button', { class: 'ui-btn ui-btn-green', type: 'button', onclick: overlay.close }, 'Sluiten')
  );
  // Tap next to the card to close; the tap must also start there (see HighscoreOverlay.js)
  let down = false;
  overlay.root.addEventListener('pointerdown', (e) => { down = e.target === overlay.root; });
  overlay.root.addEventListener('click', (e) => { if (down && e.target === overlay.root) overlay.close(); });
  overlay.root.tabIndex = -1;
  overlay.root.focus({ preventScroll: true });
  overlay.root.addEventListener('keydown', (e) => {
    e.stopPropagation(); // not for the game behind it
    if (e.key === 'Escape') overlay.close();
  });
  choose(games.find((g) => g.id === game) || games[0]);
  return overlay;
}
