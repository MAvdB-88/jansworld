import { ProgressManager } from '../ProgressManager.js';
import { newLevel, sanitizeLevel } from './levelFormat.js';

/**
 * The level that is open in the level builder. It stays here while the level is being tested,
 * and a copy is kept in localStorage so nothing is lost when the page reloads.
 *
 * { id: number|null (null = never saved), name: string, data: level, dirty: boolean }
 */
let current = null;

function storageKey() {
  const name = new ProgressManager().getPlayerName() || 'anon';
  return `jansworld_editor_draft_${name}`;
}

export function getDraft() {
  if (current) return current;
  try {
    const raw = localStorage.getItem(storageKey());
    if (raw) {
      const stored = JSON.parse(raw);
      current = { id: stored.id ?? null, name: stored.name || '', data: sanitizeLevel(stored.data), dirty: !!stored.dirty };
    }
  } catch {
    current = null;
  }
  return current;
}

export function setDraft(draft) {
  current = { id: draft.id ?? null, name: draft.name || '', data: sanitizeLevel(draft.data), dirty: !!draft.dirty };
  persist();
  return current;
}

export function startNewDraft() {
  return setDraft({ id: null, name: '', data: newLevel(), dirty: false });
}

/** Store the draft after a change */
export function persist() {
  if (!current) return;
  try {
    localStorage.setItem(storageKey(), JSON.stringify(current));
  } catch (e) {
    console.error('Level builder: could not keep a copy of the level', e);
  }
}

/** Unsaved work worth offering to continue */
export function hasUnsavedDraft() {
  const draft = getDraft();
  return !!draft && draft.dirty;
}

export function clearDraft() {
  current = null;
  try {
    localStorage.removeItem(storageKey());
  } catch { /* ignore */ }
}
