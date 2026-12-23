/** The landing page "Jan's spellen", where you pick a game */
export const GAME_PICKER_URL = import.meta.env.BASE_URL; // /jansworld/
export const OTHER_GAMES_LABEL = '🎮 Andere spellen';

/** Leaves Jan's World for the game picker */
export function goToOtherGames() {
  window.location.assign(GAME_PICKER_URL);
}
