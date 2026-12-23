/**
 * Controls. Touch: put a finger anywhere on the map and drag the way you want to go (a joystick appears
 * under your finger); the further you drag, the faster you go. Hold the reverse button to back up (with a finger
 * on the map as well, the front swings round that way). Keys: arrows or WASD, space to brake.
 */

const RADIUS = 60;

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.stick = null; // { id, ox, oy, x, y }
    this.brakeButton = false;
    this.reverseButton = false;

    window.addEventListener('keydown', (e) => {
      if (e.target.closest?.('input, textarea')) return; // typing in a form, e.g. the login
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointerdown', (e) => {
      if (this.stick) return;
      canvas.setPointerCapture(e.pointerId);
      this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.stick || e.pointerId !== this.stick.id) return;
      this.stick.x = e.clientX;
      this.stick.y = e.clientY;
      // Let the joystick follow a finger that drags far away
      const dx = this.stick.x - this.stick.ox;
      const dy = this.stick.y - this.stick.oy;
      const d = Math.hypot(dx, dy);
      if (d > RADIUS * 1.6) {
        this.stick.ox = this.stick.x - (dx / d) * RADIUS * 1.6;
        this.stick.oy = this.stick.y - (dy / d) * RADIUS * 1.6;
      }
    });
    const release = (e) => {
      if (this.stick && e.pointerId === this.stick.id) this.stick = null;
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }

  bindHoldButton(el, onDown, onUp) {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('down');
      onDown();
    });
    const up = () => {
      el.classList.remove('down');
      onUp?.();
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  /** viewAngle: how far the map is turned on screen, so dragging up always means "up on the screen" */
  control(viewAngle = 0) {
    const k = this.keys;
    const brake = this.brakeButton || k.has(' ');
    const reverse = this.reverseButton;
    if (this.stick) {
      const dx = this.stick.x - this.stick.ox;
      const dy = this.stick.y - this.stick.oy;
      const d = Math.hypot(dx, dy);
      if (d > 8) return { targetAngle: Math.atan2(dy, dx) - viewAngle, throttle: Math.min(1, (d - 8) / RADIUS), brake, reverse };
      return { throttle: 0, brake, reverse };
    }
    const steer = (k.has('arrowright') || k.has('d') ? 1 : 0) - (k.has('arrowleft') || k.has('a') ? 1 : 0);
    return {
      steer,
      gas: k.has('arrowup') || k.has('w'),
      back: k.has('arrowdown') || k.has('s'),
      brake,
      reverse
    };
  }

  /** On foot: you walk the way you push, with the keys too (arrow up is up on the screen) */
  walk(viewAngle = 0) {
    const ctrl = this.control(viewAngle);
    if (this.stick) return ctrl;
    const dx = ctrl.steer;
    const dy = (ctrl.back ? 1 : 0) - (ctrl.gas ? 1 : 0);
    return dx || dy ? { targetAngle: Math.atan2(dy, dx) - viewAngle, throttle: 1 } : { throttle: 0 };
  }

  /** Draws the joystick in screen pixels */
  draw(ctx) {
    if (!this.stick) return;
    const { ox, oy, x, y } = this.stick;
    const dx = x - ox;
    const dy = y - oy;
    const d = Math.hypot(dx, dy);
    const k = d > RADIUS ? RADIUS / d : 1;
    ctx.beginPath();
    ctx.arc(ox, oy, RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ox + dx * k, oy + dy * k, 26, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fill();
  }
}
