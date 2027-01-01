/**
 * A canvas over the whole screen for a small game of its own (building and launching the rocket), above the HUD
 * and under the dialogs. The scene that is on it draws itself and hears about fingers, in CSS pixels:
 * draw(ctx, width, height, dt), and if it wants down(x, y, id, touch), move(x, y, id), up(x, y, id), key() for the
 * space bar and close() for the ✕ (which is only there when the scene has a close). So a scene must not use these names
 * for anything else: a move(dt) would get the place of a finger as its seconds.
 */

export class Stage {
  /** el: the element with a canvas and the ✕ button in it */
  constructor(el) {
    this.el = el;
    this.canvas = el.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.scene = null;
    const { canvas } = this;
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      this.scene?.down?.(e.clientX, e.clientY, e.pointerId, e.pointerType !== 'mouse');
    });
    canvas.addEventListener('pointermove', (e) => this.scene?.move?.(e.clientX, e.clientY, e.pointerId));
    for (const name of ['pointerup', 'pointercancel']) {
      canvas.addEventListener(name, (e) => this.scene?.up?.(e.clientX, e.clientY, e.pointerId));
    }
    // iPad Safari: fast tapping must not zoom in or select anything
    canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    window.addEventListener('keydown', (e) => {
      if (this.scene && !e.repeat && (e.key === ' ' || e.key === 'Enter')) this.scene.key?.();
    });
    this.button = el.querySelector('button');
    this.button.addEventListener('click', () => this.scene?.close?.());
  }

  get open() {
    return !!this.scene;
  }

  show(scene) {
    this.scene = scene;
    this.button.classList.toggle('hidden', !scene.close);
    this.el.classList.remove('hidden');
  }

  hide() {
    this.scene = null;
    this.el.classList.add('hidden');
  }

  draw(dt) {
    const { canvas, ctx } = this;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = window.innerWidth;
    const height = window.innerHeight;
    const w = Math.round(width * dpr);
    const h = Math.round(height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.scene.draw(ctx, width, height, dt);
  }
}
