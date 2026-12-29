/**
 * Keeps the page from zooming in, on every page of the site: import this file once per page.
 *
 * iPad Safari ignores "user-scalable=no", so two fingers on a menu or button could zoom the page in. The games
 * themselves block touch gestures (touch-action: none), so once back in the game you could not zoom out again.
 *
 * - touch-action on <html> counts for everything in it: scrolling stays possible, pinching and double-tapping do not.
 * - Safari's own gesture events are stopped too, for the elements where touch-action does not apply.
 * - Should the page be zoomed in anyway, both are lifted and a hint covers the game. The hint does not block
 *   touches, so pinching on it zooms out.
 */
const ZOOMED = 1.05; // a little more than 1, for rounding

const style = document.createElement('style');
style.textContent = `
  html { touch-action: pan-x pan-y; }
  html.zoomed-in { touch-action: auto; }
  #zoom-hint {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 3000000;
    transform-origin: 0 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 20px;
    padding: 24px;
    background: rgba(17, 17, 34, 0.88);
    color: #ffffff;
    font: 700 24px/1.35 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    text-align: center;
  }
  #zoom-hint .zoom-hint-icon { font-size: 72px; line-height: 1; }
  #zoom-hint button {
    min-height: 48px;
    padding: 8px 20px;
    border: 2px solid rgba(255, 255, 255, 0.6);
    border-radius: 12px;
    background: none;
    color: inherit;
    font: inherit;
    font-size: 18px;
  }
`;
document.head.append(style);

const viewport = window.visualViewport;
const isZoomed = () => !!viewport && viewport.scale > ZOOMED;

let hint = null;
let dismissed = false; // closed by the player; comes back the next time the page zooms in

function makeHint() {
  const el = document.createElement('div');
  el.id = 'zoom-hint';
  el.setAttribute('role', 'alert');
  el.innerHTML = `
    <div class="zoom-hint-icon" aria-hidden="true">🤏</div>
    <div>Het scherm is ingezoomd.<br>Zet twee vingers op het scherm en knijp ze naar elkaar toe.</div>
    <button type="button">Toch verder spelen</button>`;
  el.querySelector('button').addEventListener('click', () => {
    dismissed = true;
    update();
  });
  return el;
}

function update() {
  const zoomed = isZoomed();
  document.documentElement.classList.toggle('zoomed-in', zoomed);
  if (!zoomed) dismissed = false;
  if (!zoomed || dismissed) {
    hint?.remove();
    hint = null;
    return;
  }
  if (!hint) {
    hint = makeHint();
    document.body.append(hint);
  }
  // Exactly over the part of the page that is in view, at its normal size
  const { scale, width, height, offsetLeft, offsetTop } = viewport;
  hint.style.width = `${width * scale}px`;
  hint.style.height = `${height * scale}px`;
  hint.style.transform = `translate(${offsetLeft}px, ${offsetTop}px) scale(${1 / scale})`;
}

// Safari only. A pinch that starts while the page is zoomed in may go on: that is how you zoom out.
let allowPinch = false;
document.addEventListener('gesturestart', (e) => {
  allowPinch = isZoomed();
  if (!allowPinch) e.preventDefault();
}, { passive: false });
document.addEventListener('gesturechange', (e) => {
  if (!allowPinch) e.preventDefault();
}, { passive: false });

viewport?.addEventListener('resize', update);
viewport?.addEventListener('scroll', update);
update();
