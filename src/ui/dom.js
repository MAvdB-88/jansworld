import './ui.css';

/**
 * Small helpers for the HTML overlays (login, quiz, leaderboard).
 *
 * Forms and menus are plain HTML on top of the canvas instead of elements pinned to canvas
 * coordinates, so they stay readable, follow the on-screen keyboard and survive rotation.
 */

/**
 * Create an element.
 * Props: `class`, `text`, `on<event>` listeners; booleans toggle attributes; everything else is set
 * as an attribute. Children may be nodes, strings, arrays or null.
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') {
      el.className = value;
    } else if (key === 'text') {
      el.textContent = value;
    } else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2), value);
    } else {
      el.setAttribute(key, value === true ? '' : String(value));
    }
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : String(child));
  }
  return el;
}

/**
 * Open a full-screen overlay with a centred card. It is removed when `close()` is called or when
 * the scene shuts down. While it is open Phaser no longer swallows arrow keys and space, so
 * they can be typed into inputs.
 *
 * @param {Phaser.Scene|null} scene  null on a page without Phaser (the landing page)
 * @param {{ className?: string, cardClass?: string, label?: string }} options
 * @returns {{ root: HTMLElement, card: HTMLElement, close: () => void }}
 */
export function openOverlay(scene, { className = '', cardClass = '', label } = {}) {
  const card = h('div', { class: `ui-card ${cardClass}`.trim() });
  const root = h('div', {
    class: `ui-overlay ${className}`.trim(),
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': label
  }, card);
  document.body.appendChild(root);

  const keyboard = scene?.input?.keyboard;
  if (keyboard) keyboard.disableGlobalCapture();

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    root.remove();
    if (keyboard) keyboard.enableGlobalCapture();
    scene?.events.off('shutdown', close);
  };
  scene?.events.once('shutdown', close);

  return { root, card, close };
}

/** True on phones and tablets: touch is the main way to play. */
export function isTouchDevice() {
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  return coarse || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

/** Focus an element right away on devices with a keyboard; on touch screens let the player tap it. */
export function focusIfKeyboard(el) {
  if (isTouchDevice()) return;
  setTimeout(() => el.isConnected && el.focus({ preventScroll: true }), 50);
}

/** Keep a focused input in view once the on-screen keyboard has opened. */
export function keepVisibleOnFocus(input) {
  input.addEventListener('focus', () => {
    setTimeout(() => {
      if (document.activeElement === input) input.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 300);
  });
}

/** Briefly shake an element, e.g. an empty answer field. */
export function nudge(el) {
  el.classList.remove('ui-shake');
  void el.offsetWidth; // restart the animation
  el.classList.add('ui-shake');
  if (!isTouchDevice()) el.focus({ preventScroll: true });
}

/**
 * Screens that only work in landscape show a "turn your phone" hint when a touch device is held
 * upright (see #rotate-hint in jansworld/index.html).
 */
export function setLandscapeOnly(enabled) {
  document.body.classList.toggle('landscape-only', enabled);
}
