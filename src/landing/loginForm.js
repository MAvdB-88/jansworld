import { h, openOverlay, focusIfKeyboard, keepVisibleOnFocus } from '../ui/dom.js';

/**
 * The login form: name and date of birth, to log in or to make a new account.
 * @param {import('../ProgressManager.js').ProgressManager} progressManager
 * @param {{ subtitle: string, onLogin: () => void }} options
 */
export function openLoginForm(progressManager, { subtitle, onLogin }) {
  const overlay = openOverlay(null, { cardClass: 'login-card', label: 'Inloggen' });

  const nameInput = h('input', {
    class: 'ui-input', id: 'login-name', type: 'text', maxlength: '30',
    autocomplete: 'off', autocorrect: 'off',
    autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'next'
  });
  const dobInput = h('input', { class: 'ui-input', id: 'login-dob', type: 'date', enterkeyhint: 'go' });

  // Autocomplete dropdown; mousedown keeps the focus in the name field on desktop
  const dropdown = h('div', { class: 'ui-suggestions', role: 'listbox', hidden: true,
    onmousedown: (e) => e.preventDefault() });

  const errText = h('div', { class: 'ui-error', role: 'alert' });
  const loginBtn = h('button', { class: 'ui-btn ui-btn-green', type: 'submit' }, 'Inloggen');
  const regBtn = h('button', { class: 'ui-btn ui-btn-blue', type: 'button' }, 'Nieuw account');
  const closeBtn = h('button', { class: 'ui-btn ui-close', type: 'button', 'aria-label': 'Sluiten',
    onclick: overlay.close }, '✕');

  const form = h('form', { class: 'ui-stack', novalidate: true },
    h('div', { class: 'ui-field' },
      h('label', { class: 'ui-label', for: 'login-name' }, 'Gebruikersnaam'), nameInput, dropdown),
    h('div', { class: 'ui-field' },
      h('label', { class: 'ui-label', for: 'login-dob' }, 'Geboortedatum'), dobInput),
    errText,
    h('div', { class: 'ui-row' }, loginBtn, regBtn)
  );

  overlay.card.append(
    closeBtn,
    h('h1', { class: 'ui-title' }, 'Inloggen'),
    h('p', { class: 'ui-subtitle' }, subtitle),
    form
  );
  keepVisibleOnFocus(nameInput);
  keepVisibleOnFocus(dobInput);
  focusIfKeyboard(nameInput);

  let searchTimeout = null;
  nameInput.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    const q = nameInput.value.trim();
    if (!q) { dropdown.hidden = true; return; }
    searchTimeout = setTimeout(async () => {
      const names = await progressManager.searchPlayers(q);
      if (nameInput.value.trim() !== q) return; // the player kept typing
      dropdown.replaceChildren(...names.map(name => h('button', {
        class: 'ui-suggestion', type: 'button', role: 'option',
        onclick: () => {
          nameInput.value = name;
          dropdown.hidden = true;
          focusIfKeyboard(dobInput);
        }
      }, name)));
      dropdown.hidden = names.length === 0 || document.activeElement !== nameInput;
    }, 250);
  });
  nameInput.addEventListener('blur', () => setTimeout(() => { dropdown.hidden = true; }, 200));
  // Enter in the name field moves on to the date when that is still empty
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !dobInput.value) {
      e.preventDefault();
      dropdown.hidden = true;
      dobInput.focus();
    }
  });

  const submit = async (button, action) => {
    const name = nameInput.value.trim();
    const dob = dobInput.value;
    if (!name) { errText.textContent = 'Vul een gebruikersnaam in.'; return; }
    if (!dob) { errText.textContent = 'Vul je geboortedatum in.'; return; }
    errText.textContent = '';
    const label = button.textContent;
    // No closing while busy: the player would be logged in after all
    loginBtn.disabled = regBtn.disabled = closeBtn.disabled = true;
    button.textContent = 'Bezig...';
    const result = await action(name, dob);
    if (result.success) {
      overlay.close();
      onLogin();
      return;
    }
    errText.textContent = result.error;
    loginBtn.disabled = regBtn.disabled = closeBtn.disabled = false;
    button.textContent = label;
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submit(loginBtn, (n, d) => progressManager.login(n, d));
  });
  regBtn.addEventListener('click', () => submit(regBtn, (n, d) => progressManager.register(n, d)));
}
