/**
 * Fullscreen requests that also work in Safari.
 *
 * Phaser's ScaleManager.startFullscreen() passes Element.ALLOW_KEYBOARD_INPUT (the number 1) to
 * requestFullscreen() whenever that constant exists. Safari defines it, but its unprefixed
 * requestFullscreen() only accepts an options object, so the call throws and nothing happens.
 * Here we call the browser API ourselves: Phaser's own fullscreenchange listener still notices the
 * change and emits ENTER_FULLSCREEN / LEAVE_FULLSCREEN as usual.
 */

/**
 * Enter fullscreen on the given element. Must be called from inside a user gesture.
 * @param {HTMLElement} target
 */
export function requestFullscreen(target) {
  try {
    let result;
    if (target.requestFullscreen) {
      result = target.requestFullscreen({ navigationUI: 'hide' });
    } else if (target.webkitRequestFullscreen) {
      // Older Safari: no arguments, the keyboard flag is not needed for touch play
      result = target.webkitRequestFullscreen();
    } else if (target.msRequestFullscreen) {
      result = target.msRequestFullscreen();
    } else if (target.mozRequestFullScreen) {
      result = target.mozRequestFullScreen();
    }
    if (result && typeof result.catch === 'function') {
      result.catch(err => console.warn('Fullscreen request refused:', err));
    }
  } catch (err) {
    console.warn('Fullscreen request failed:', err);
  }
}
