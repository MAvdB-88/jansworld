/**
 * Keeps GoudaRacer progress in the cloud with the player's account, so missions, stars and the
 * driving licence survive a browser that forgets its storage and can be taken to another device.
 * Logging in and out happens on the landing page (src/landing/), which keeps the login in localStorage
 * for all games (they share one origin).
 */

const SESSION_KEY = 'jansworld_session';
const API = import.meta.env.BASE_URL + 'api/';
const TIMEOUT = 15000; // ms; saves wait for each other, so one without an answer may not hold up the rest

function readSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY));
    return s && s.playerName && s.dateOfBirth ? s : null;
  } catch {
    return null;
  }
}

async function post(path, body) {
  const res = await fetch(API + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout?.(TIMEOUT)
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    // no JSON: handled below
  }
  if (!res.ok) throw new Error(data.error || 'Er ging iets mis.');
  return data;
}

export class CloudSave {
  constructor() {
    this.session = readSession();
  }

  get playerName() {
    return this.session?.playerName ?? null;
  }

  /**
   * Who is logged in now (may have logged in or out in another tab), or null
   */
  refresh() {
    this.session = readSession();
    return this.playerName;
  }

  /**
   * Sends progress and gets back the combination with what was saved before (best stars, every
   * unlock). Returns that progress, or null when not logged in or offline.
   */
  async sync(progress) {
    if (!this.refresh()) return null;
    try {
      const data = await post('goudaracer/progress', {
        playerName: this.session.playerName,
        dateOfBirth: this.session.dateOfBirth,
        progress
      });
      return data.progress;
    } catch (e) {
      console.warn('GoudaRacer: progress not saved in the cloud', e);
      return null;
    }
  }
}
