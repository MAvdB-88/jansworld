import { ProgressManager } from './ProgressManager.js';

/**
 * Logging in and out happens on the landing page (src/landing/); every game uses the same account.
 * These helpers are for the games.
 */

/** The landing page with the login form open; after logging in the player goes (back) to the game */
export function loginUrl(game) {
  return `${import.meta.env.BASE_URL}?login=${game}`;
}

/**
 * The browser's back button can bring back a game exactly as it was left. Start it afresh when
 * someone else has logged in (or out) on the landing page since, so players never mix.
 */
export function reloadWhenPlayerChanged() {
  const name = new ProgressManager().getPlayerName();
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && new ProgressManager().getPlayerName() !== name) window.location.reload();
  });
}
