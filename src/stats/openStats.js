import { h, openOverlay } from '../ui/dom.js';
import { goudaracerSections } from './goudaracerStats.js';

/**
 * The screen "Mijn voortgang": everything a player has done and discovered. It opens over the landing page and over
 * GoudaRacer, with a tab for each part.
 *
 * @param {{ progress: object, map?: { picture: HTMLCanvasElement, bounds: object } }} options
 *   progress of GoudaRacer; map: the picture of the town, only there in the game itself
 */
export function openStats({ progress, map = null }) {
  const overlay = openOverlay(null, { cardClass: 'st-card', label: 'Mijn voortgang' });
  const sections = goudaracerSections(progress, map);
  const body = h('div', { class: 'st-body', role: 'tabpanel' });
  const tabs = sections.map(({ emoji, title }, i) => h('button', {
    class: 'st-tab', type: 'button', role: 'tab', onclick: () => select(i)
  }, h('span', { class: 'st-emoji' }, emoji), title));

  function select(i) {
    tabs.forEach((tab, t) => tab.setAttribute('aria-selected', String(t === i)));
    body.replaceChildren(...sections[i].render().filter(Boolean));
    overlay.root.scrollTop = 0;
  }

  overlay.card.append(
    h('h1', { class: 'ui-title' }, '📊 Mijn voortgang'),
    h('div', { class: 'st-bar' }, // stays at the top while you scroll
      h('div', { class: 'st-tabs', role: 'tablist' }, tabs),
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
  select(0);
  return overlay;
}
