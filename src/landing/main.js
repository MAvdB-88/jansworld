import { h, openOverlay } from '../ui/dom.js';
import '../ui/noZoom.js';
import { ProgressManager } from '../ProgressManager.js';
import { openLoginForm } from './loginForm.js';
import { CloudSave } from '../goudaracer/cloudSave.js';
import { emptyProgress, loadProgress } from '../goudaracer/missions.js';
import { ProgressKeeper } from '../goudaracer/progressKeeper.js';
import { putAwayAliens } from '../AliensTally.js';
import { sameProgress } from '../goudaracer/progressMerge.js';

/**
 * The landing page "Jan's spellen": pick a game, and log in or out for all games together.
 * A game sends players here to log in with ?login=<game> (see src/account.js).
 */

const GAMES = {
  aliens: { url: `${import.meta.env.BASE_URL}aliens/`, subtitle: "Log in om Jan's World te spelen" },
  goudaracer: { url: `${import.meta.env.BASE_URL}goudaracer/`, subtitle: 'Log in om je voortgang in GoudaRacer te bewaren' }
};
const SUBTITLE = 'Je voortgang wordt bewaard in alle spellen';

const bar = document.getElementById('account');
let progressManager;

/** Shows who is logged in; also after coming back from a game */
function refresh() {
  progressManager = new ProgressManager();
  if (progressManager.isLoggedIn()) {
    bar.replaceChildren(
      h('span', { class: 'account-name' }, `👋 Hoi, ${progressManager.getPlayerName()}!`),
      h('button', { class: 'ui-btn ui-btn-blue', id: 'logout', type: 'button', onclick: logout }, 'Uitloggen')
    );
  } else {
    bar.replaceChildren(
      h('button', { class: 'ui-btn ui-btn-green', id: 'login', type: 'button', onclick: () => login() }, '👤 Inloggen')
    );
  }
}

/** Opens the login form; with a game, the player goes on to that game after logging in */
function login(game = null) {
  openLoginForm(progressManager, {
    subtitle: game ? game.subtitle : SUBTITLE,
    onLogin: () => {
      refresh();
      if (game) window.location.assign(game.url);
    }
  });
}

/**
 * GoudaRacer also keeps progress on this device. Save it in the cloud and forget it here, so the
 * next player starts with their own. When saving fails the player chooses.
 */
async function logout() {
  const button = document.getElementById('logout');
  button.disabled = true;
  button.textContent = 'Even bewaren…';
  const progress = loadProgress();
  const keeper = new ProgressKeeper(progress, new CloudSave(), () => {});
  const nothingToSave = sameProgress({ ...progress, hintShown: false }, emptyProgress());
  if (nothingToSave || (await keeper.sync())) {
    keeper.reset(); // open GoudaRacer tabs go along with it
    await putAwayAliens(progressManager);
    localStorage.removeItem('goudaracer.rocket'); // the rocket you were building (gamma.js)
    localStorage.removeItem('goudaracer.resume'); // where you were (resume.js)
    localStorage.removeItem('goudaracer.alley'); // what you wear in the Kaarslichtsteeg (alley/index.js)
    progressManager.logout();
    refresh();
    return;
  }
  refresh();
  askLogoutAnyway();
}

function askLogoutAnyway() {
  const overlay = openOverlay(null, { cardClass: 'login-card', label: 'Bewaren lukt niet' });
  const button = (label, color, onClick) => h('button', {
    class: `ui-btn ${color}`, type: 'button', onclick: () => { overlay.close(); onClick(); }
  }, label);
  overlay.card.append(
    h('h1', { class: 'ui-heading' }, 'Bewaren lukt niet'),
    h('p', { class: 'ui-subtitle' },
      'Je voortgang in GoudaRacer kon niet worden bewaard. Heb je wel internet? ' +
      'Als je toch uitlogt, blijft die voortgang op dit apparaat staan.'),
    h('div', { class: 'ui-row' },
      button('Ingelogd blijven', 'ui-btn-green', () => {}),
      button('Toch uitloggen', 'ui-btn-red', () => {
        progressManager.logout();
        refresh();
      }))
  );
}

/** What you have done and discovered in the games, with what was saved in the cloud from another device */
async function showStats() {
  const button = document.getElementById('stats');
  button.disabled = true;
  try {
    const stats = await import('../stats/showStats.js');
    await stats.showStats();
  } catch (err) {
    console.warn('Statistics:', err);
    button.textContent = '📊 Laden lukt niet. Heb je wel internet?';
  }
  button.disabled = false;
}
document.getElementById('stats').addEventListener('click', showStats);

refresh();
window.addEventListener('pageshow', (e) => { if (e.persisted) refresh(); });

// Jan's World needs an account: ask for it here instead of loading the game first
document.querySelector('.game.jansworld').addEventListener('click', (e) => {
  if (progressManager.isLoggedIn()) return;
  e.preventDefault();
  login(GAMES.aliens);
});

// Sent here by a game to log in
const wanted = new URLSearchParams(window.location.search).get('login');
if (wanted !== null) {
  window.history.replaceState(null, '', window.location.pathname);
  if (!progressManager.isLoggedIn()) login(Object.hasOwn(GAMES, wanted) ? GAMES[wanted] : null);
}
