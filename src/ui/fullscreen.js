/**
 * Fullscreen that also works in Safari, shared by all games.
 *
 * Phaser's ScaleManager.startFullscreen() passes Element.ALLOW_KEYBOARD_INPUT (the number 1) to
 * requestFullscreen() whenever that constant exists. Safari defines it, but its unprefixed
 * requestFullscreen() only accepts an options object, so the call throws and nothing happens.
 * Here we call the browser API ourselves: Phaser's own fullscreenchange listener still notices the
 * change and emits ENTER_FULLSCREEN / LEAVE_FULLSCREEN as usual.
 *
 * On the iPad the button still did nothing when the request came from Phaser's touchend handler.
 * iPad Safari is known to accept the request from a pointerup, so buttons drawn on a canvas use
 * onFullscreenTap() (the browser's own pointerup), and HTML buttons a click listener.
 */

/** True when this page may go fullscreen (false on iPhone, and in a web app started from the home screen) */
export function fullscreenEnabled() {
  const el = document.documentElement;
  const api = !!(el.requestFullscreen || el.webkitRequestFullscreen);
  return api && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
}

export function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

/**
 * Enter fullscreen on the given element. Must be called from inside a user gesture.
 * @param {HTMLElement} [target]
 */
export function requestFullscreen(target = document.documentElement) {
  const prefixed = () => {
    // Older Safari: no arguments, the keyboard flag is not needed for touch play
    if (target.webkitRequestFullscreen) target.webkitRequestFullscreen();
  };
  try {
    if (target.requestFullscreen) {
      const result = target.requestFullscreen({ navigationUI: 'hide' });
      if (result && typeof result.catch === 'function') {
        result.catch(err => {
          console.warn('Fullscreen request refused:', err);
          // Some Safari versions refuse the unprefixed call but accept the prefixed one
          if (!isFullscreen()) prefixed();
        });
      }
    } else {
      prefixed();
    }
  } catch (err) {
    console.warn('Fullscreen request failed:', err);
    try { prefixed(); } catch { /* nothing more to try */ }
  }
}

export function exitFullscreen() {
  try {
    const result = document.exitFullscreen ? document.exitFullscreen()
      : document.webkitExitFullscreen ? document.webkitExitFullscreen() : null;
    if (result && typeof result.catch === 'function') result.catch(() => {});
  } catch (err) {
    console.warn('Leaving fullscreen failed:', err);
  }
}

/** Switch fullscreen on or off. Must be called from inside a user gesture. */
export function toggleFullscreen(target = document.documentElement) {
  if (isFullscreen()) exitFullscreen();
  else requestFullscreen(target);
}

/**
 * Toggle fullscreen when a tap on `element` (a game canvas) ends where `isHit(event)` says the
 * button is. Listens to the browser's own pointerup instead of Phaser's touch events.
 * @param {HTMLElement} element
 * @param {(event: PointerEvent) => boolean} isHit
 * @param {HTMLElement} [target] what goes fullscreen
 * @returns {() => void} removes the listener
 */
export function onFullscreenTap(element, isHit, target = document.documentElement) {
  const handler = (event) => {
    if (isHit(event)) toggleFullscreen(target);
  };
  element.addEventListener('pointerup', handler);
  return () => element.removeEventListener('pointerup', handler);
}
