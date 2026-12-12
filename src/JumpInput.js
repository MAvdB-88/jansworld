/**
 * Decides when a jump press turns into a jump, so a press is not lost because it came a moment
 * too early or too late:
 *  - a press made just before landing jumps on landing (jump buffer), and while the jump key or
 *    button is still held it keeps waiting until the player lands;
 *  - a press made just after walking off an edge still jumps (coyote time).
 */
const BUFFER_MS = 150;
const COYOTE_MS = 100;

export class JumpInput {
  /** @param {Phaser.Scene} scene */
  constructor(scene) {
    this.scene = scene;
    this.pending = false;
    this.pressedAt = -Infinity;
    this.lastGroundedAt = -Infinity;
  }

  /** Call when the jump key or button goes down. Works for taps shorter than a frame. */
  press() {
    this.pending = true;
    this.pressedAt = this.scene.time.now;
  }

  /** Forget any press and ground contact, e.g. when the level restarts. */
  reset() {
    this.pending = false;
    this.lastGroundedAt = -Infinity;
  }

  /**
   * Call once per frame.
   * @param {Phaser.Physics.Arcade.Body} body - the player's body
   * @param {boolean} held - whether the jump key or button is held down right now
   * @returns {boolean} true if the player should jump now
   */
  update(body, held) {
    const now = this.scene.time.now;

    // blocked.down is only set by colliding with the (static) platforms. touching.down is also set
    // by the overlap checks against monsters, doors and the key, which would allow jumps in mid-air.
    // Moving up means we just jumped and the flag is from before the jump.
    if (body.blocked.down && body.velocity.y >= 0) {
      this.lastGroundedAt = now;
    }

    if (!this.pending) return false;

    if (!held && now - this.pressedAt > BUFFER_MS) {
      this.pending = false;
      return false;
    }

    if (now - this.lastGroundedAt <= COYOTE_MS) {
      this.pending = false;
      this.lastGroundedAt = -Infinity;  // one jump per ground contact
      return true;
    }
    return false;
  }
}
