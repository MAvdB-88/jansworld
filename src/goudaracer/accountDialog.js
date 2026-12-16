/**
 * The "Voortgang bewaren" screens: log in with the Jan's World account (or make one) so progress is
 * kept in the cloud, see who you are logged in as, and log out.
 */

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * game: { cloud, showDialog, back, syncNow, resetLocal, summary }
 *   syncNow()    - sends local progress, merges the answer in; resolves true when it worked
 *   resetLocal() - forgets the progress on this device (after logging out)
 *   summary()    - short text of what has been earned, e.g. "⭐ 7 sterren · 🪪 rijbewijs"
 */
export function showAccount(game) {
  if (game.cloud.playerName) loggedIn(game);
  else loginForm(game);
}

function loggedIn(game) {
  game.showDialog(`
    <div class="big">☁️</div>
    <h2>Bewaard als ${esc(game.cloud.playerName)}</h2>
    <p>${game.summary()}</p>
    <p>Na elke missie wordt je voortgang bewaard. Speel je op een andere iPad of computer?
    Log daar in met dezelfde naam en geboortedatum, en je gaat verder waar je was.</p>
    <div class="form-error" id="acc-error"></div>
    <button class="btn primary" id="back">Terug</button>
    <button class="btn small" id="acc-logout">Uitloggen</button>
  `, {
    back: game.back,
    'acc-logout': async () => {
      const button = document.getElementById('acc-logout');
      button.disabled = true;
      button.textContent = 'Even bewaren…';
      // Only forget this device's progress once the cloud surely has it
      if (!(await game.syncNow())) {
        document.getElementById('acc-error').textContent =
          'Geen verbinding, dus uitloggen kan nu even niet. Anders raak je voortgang kwijt!';
        button.disabled = false;
        button.textContent = 'Uitloggen';
        return;
      }
      game.cloud.logout();
      game.resetLocal();
      game.back();
    }
  });
}

function loginForm(game) {
  const submit = async (register) => {
    const name = document.getElementById('acc-name').value.trim();
    const dob = document.getElementById('acc-dob').value;
    const error = document.getElementById('acc-error');
    if (!name) {
      error.textContent = 'Vul je naam in.';
      return;
    }
    if (!dob) {
      error.textContent = 'Vul je geboortedatum in.';
      return;
    }
    const buttons = [...document.querySelectorAll('#dialog-panel button')];
    buttons.forEach((b) => (b.disabled = true));
    error.textContent = '';
    const result = await game.cloud.login(name, dob, register);
    if (!result.ok) {
      error.textContent = result.error;
      buttons.forEach((b) => (b.disabled = false));
      return;
    }
    const saved = await game.syncNow();
    game.showDialog(`
      <div class="big">${saved ? '✅' : '☁️'}</div>
      <h2>Hoi ${esc(game.cloud.playerName)}!</h2>
      <p>${saved
        ? 'Je voortgang is bewaard. Op een ander apparaat log je in met dezelfde naam en geboortedatum.'
        : 'Je bent ingelogd, maar bewaren lukte nog niet. Dat proberen we na de volgende missie opnieuw.'}</p>
      <p>${game.summary()}</p>
      <button class="btn primary" id="back">Naar de missies 🧀</button>
    `, { back: game.back });
  };

  game.showDialog(`
    <div class="big">💾</div>
    <h2>Voortgang bewaren</h2>
    <p>Log in met je account van Jan's World. Dan blijven je missies, sterren en rijbewijs bewaard,
    ook op een andere iPad of computer.</p>
    <label class="field">Naam
      <input id="acc-name" type="text" maxlength="30" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="next">
    </label>
    <label class="field">Geboortedatum
      <input id="acc-dob" type="date" enterkeyhint="go">
    </label>
    <div class="form-error" id="acc-error"></div>
    <button class="btn primary" id="acc-login">Inloggen</button>
    <button class="btn small" id="acc-register">Nieuw account maken</button>
    <button class="btn small" id="back">Terug</button>
  `, {
    'acc-login': () => submit(false),
    'acc-register': () => submit(true),
    back: game.back
  });
  document.getElementById('acc-dob').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submit(false);
  });
}
