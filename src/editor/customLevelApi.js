import { ProgressManager } from '../ProgressManager.js';

/**
 * Saving and loading the levels a player built, and sharing them. The server returns the levels of
 * the logged-in account and levels that other players chose to share; only the maker can change,
 * share or delete a level. Every call sends the player's name and date of birth, like saveProgress.
 */

async function call(action, extra = {}) {
  const session = new ProgressManager();
  if (!session.isLoggedIn()) {
    return { success: false, error: 'Je bent niet ingelogd.' };
  }
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}api/customLevels`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        playerName: session.getPlayerName(),
        dateOfBirth: session.getDateOfBirth(),
        ...extra
      })
    });
    let data = {};
    try { data = await res.json(); } catch { /* not JSON */ }
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Er ging iets mis. Probeer het nog eens.' };
    }
    return data;
  } catch (e) {
    console.error(`customLevels ${action} failed:`, e);
    return { success: false, error: 'Geen verbinding met de server.' };
  }
}

/** @returns {Promise<{success: boolean, levels?: {id: number, name: string, updatedAt: string}[], error?: string}>} */
export function listLevels() {
  return call('list');
}

/** @returns {Promise<{success: boolean, level?: {id: number, name: string, data: Object}, error?: string}>} */
export function loadLevel(id) {
  return call('get', { id });
}

/**
 * Save a level: a new one without id, otherwise overwrite it.
 * @returns {Promise<{success: boolean, id?: number, error?: string}>}
 */
export function saveLevel(id, name, data) {
  return call('save', { id: id ?? null, name, data });
}

export function deleteLevel(id) {
  return call('delete', { id });
}

/** Levels other players share. @returns {Promise<{success: boolean, levels?: {id: number, name: string, maker: string}[], error?: string}>} */
export function listSharedLevels() {
  return call('listShared');
}

/** Share one of your own levels with every player, or stop sharing it. */
export function shareLevel(id, shared) {
  return call('share', { id, shared });
}
