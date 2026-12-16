import { h } from './dom.js';

/** The landing page "Jan's spellen", where you pick a game */
export const GAME_PICKER_URL = import.meta.env.BASE_URL; // /jansworld/
export const OTHER_GAMES_LABEL = '🎮 Andere spellen';

/** Leaves Jan's World for the game picker */
export function goToOtherGames() {
  window.location.assign(GAME_PICKER_URL);
}

/** An HTML link styled as a button, for the HTML screens (login) */
export function otherGamesLink() {
  return h('a', { class: 'ui-btn ui-btn-other-games', href: GAME_PICKER_URL }, OTHER_GAMES_LABEL);
}
