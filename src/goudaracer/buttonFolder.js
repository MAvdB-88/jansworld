/**
 * The buttons you do not need all the time, together in one round button at the bottom right, like a folder of
 * apps on a phone: the closed folder shows their pictures in small. A tap opens it, with the real buttons above.
 *
 * Braking and backing up take several presses while the other hand steers, so touching the map does not close it.
 * It closes by a tap on the folder, or by itself when none of its buttons was used for a while.
 */

const OPEN_MS = 5000;

export class ButtonFolder {
  constructor(input, folder, panel) {
    this.folder = folder;
    this.panel = panel;
    this.holding = new Set(); // the fingers on its buttons
    this.timer = 0;

    input.bindHoldButton(folder, () => (this.isOpen ? this.close() : this.open()));
    panel.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('button')) return;
      this.holding.add(e.pointerId);
      clearTimeout(this.timer);
    });
    const up = (e) => {
      if (this.holding.delete(e.pointerId)) this.closeLater();
    };
    // On the window: it also hears a finger that is lifted after the panel went out of sight. And before the buttons
    // do (capture), so a button can close the folder when it is let go
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
  }

  get isOpen() {
    return this.folder.classList.contains('open');
  }

  open() {
    this.folder.classList.add('open');
    this.folder.setAttribute('aria-expanded', 'true');
    this.panel.classList.remove('hidden');
    this.closeLater();
  }

  /** Not while a finger holds one of its buttons: the brake would stay on */
  close() {
    if (this.holding.size) return;
    clearTimeout(this.timer);
    this.folder.classList.remove('open');
    this.folder.setAttribute('aria-expanded', 'false');
    this.panel.classList.add('hidden');
  }

  closeLater() {
    clearTimeout(this.timer);
    if (this.isOpen) this.timer = setTimeout(() => this.close(), OPEN_MS);
  }

  /** Shows or hides one of its buttons, and its small picture on the folder */
  show(id, visible) {
    this.panel.querySelector(`#${id}`).classList.toggle('hidden', !visible);
    this.folder.querySelector(`[data-for="${id}"]`).classList.toggle('hidden', !visible);
  }
}
