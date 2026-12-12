import { h, openOverlay, focusIfKeyboard, keepVisibleOnFocus, nudge } from '../ui/dom.js';
import './editor.css';

/**
 * A small dialog with a title, some text and buttons.
 * @param {Phaser.Scene} scene
 * @param {{ title: string, body?: (Node|string)[]|Node|string, buttons: {label: string, className?: string, onClick?: () => void}[] }} options
 *   A button closes the dialog and then calls onClick.
 */
export function openDialog(scene, { title, body = [], buttons }) {
  const overlay = openOverlay(scene, { cardClass: 'ed-dialog', label: title });
  const buttonEls = buttons.map(b => h('button', {
    class: `ui-btn ${b.className || 'ui-btn-blue'}`,
    type: 'button',
    onclick: () => {
      overlay.close();
      if (b.onClick) b.onClick();
    }
  }, b.label));
  overlay.card.append(
    h('h1', { class: 'ui-title ed-dialog-title' }, title),
    h('div', { class: 'ed-dialog-body' }, body),
    h('div', { class: 'ui-row' }, buttonEls)
  );
  focusIfKeyboard(buttonEls[0]);
  return overlay;
}

/**
 * Ask for a name for a level.
 * @param {(name: string) => void} onOk
 */
export function askLevelName(scene, currentName, onOk, { title = 'Hoe heet je level?', okLabel = '✅ Klaar' } = {}) {
  const overlay = openOverlay(scene, { cardClass: 'ed-dialog', label: title });
  const input = h('input', {
    class: 'ui-input', id: 'ed-level-name', type: 'text', maxlength: '40', autocomplete: 'off',
    autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done',
    placeholder: 'Bijvoorbeeld: Het spinnenkasteel', value: currentName || ''
  });
  keepVisibleOnFocus(input);
  const form = h('form', { class: 'ui-stack', novalidate: true },
    h('div', { class: 'ui-field' }, h('label', { class: 'ui-label', for: 'ed-level-name' }, 'Naam van je level'), input),
    h('div', { class: 'ui-row' },
      h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => overlay.close() }, 'Annuleren'),
      h('button', { class: 'ui-btn ui-btn-green', type: 'submit' }, okLabel))
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) { nudge(input); return; }
    overlay.close();
    onOk(name);
  });
  overlay.card.append(h('h1', { class: 'ui-title ed-dialog-title' }, title), form);
  focusIfKeyboard(input);
  return overlay;
}
