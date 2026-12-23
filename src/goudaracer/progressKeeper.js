/**
 * Keeps the progress of the running game, the save on this device and the cloud save the same. Every page
 * holds its own copy of the progress, so this takes care that:
 * - two open tabs add up what they earned, instead of the last one to save wiping out the other;
 * - progress stays with its own account (progress.player), also when someone else logs in on the
 *   landing page: the progress of the account before is set aside on this device until that player is back;
 * - cloud saves go one at a time, so an older one never arrives last.
 */

import { emptyProgress, readProgress, saveProgress } from './missions.js';
import { mergeProgress, sameProgress } from './progressMerge.js';

export class ProgressKeeper {
  /** progress: the game's live copy, changed in place; onNews() is called when something came in from elsewhere */
  constructor(progress, cloud, onNews) {
    this.progress = progress;
    this.cloud = cloud;
    this.onNews = onNews;
    this.last = Promise.resolve(); // the latest cloud save
    this.queued = null; // a cloud save that has not started yet: it will send everything earned until then
  }

  /** Saves on this device and, when logged in, in the cloud */
  store() {
    this.keep();
    this.sync();
  }

  /** Saves on this device only, for what changes all the time */
  keep() {
    const news = this.pull();
    saveProgress(this.progress);
    if (news) this.onNews();
  }

  /** Brings in what another tab saved on this device; returns true when that changed anything */
  pull() {
    const stored = readProgress();
    if (!stored) return false; // nothing saved, or the browser forgot it: keep what we have
    const p = this.progress;
    // Another tab logged out or changed accounts: go along with it. (Without an account, what you
    // earned goes with you when you log in.)
    if (p.player && p.player !== stored.player) {
      Object.assign(p, stored);
      return true;
    }
    p.player = stored.player;
    if (sameProgress(p, stored)) return false;
    const merged = mergeProgress(p, stored);
    const news = !sameProgress(p, merged);
    Object.assign(p, merged);
    return news;
  }

  /** Combines the progress with the cloud save; resolves true when that worked */
  sync() {
    if (!this.queued) {
      this.queued = this.last.then(() => {
        this.queued = null;
        return this.syncNow();
      });
      this.last = this.queued.catch(() => false);
    }
    return this.queued;
  }

  async syncNow() {
    const p = this.progress;
    let news = this.pull();
    const name = this.cloud.refresh();
    if (name && p.player !== name) {
      if (p.player) {
        saveProgress(p, p.player);
        Object.assign(p, readProgress(name) || emptyProgress());
        news = true;
      }
      p.player = name;
      saveProgress(p);
    }
    if (news) this.onNews();
    if (!name) return false;
    const saved = await this.cloud.sync(p);
    if (!saved || p.player !== name) return false; // no connection, or someone else plays by now
    if (!sameProgress(p, saved)) {
      Object.assign(p, mergeProgress(p, saved));
      saveProgress(p);
      this.onNews();
    }
    return true;
  }

  /** Forgets the progress on this device (after logging out) */
  reset() {
    Object.assign(this.progress, emptyProgress(), { hintShown: this.progress.hintShown });
    saveProgress(this.progress);
  }

  /** Stays up to date with other tabs, and with other devices when you come back to the game */
  watch() {
    window.addEventListener('storage', () => {
      if (this.pull()) this.onNews();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.sync();
    });
  }
}
