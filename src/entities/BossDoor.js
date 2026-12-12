/**
 * A door, standing on its own platform, that leads to a boss fight.
 * It appears during the level (see GameScene.checkBossDoorUnlock) and
 * shows 🎉 instead of the door once the boss has been defeated.
 */
export class BossDoor {
  /**
   * @param {Phaser.Scene} scene
   * @param {Object} data - {x, y, label, platform: {x, y, width}}
   * @param {Phaser.Physics.Arcade.StaticGroup} platforms - Group the door's platform tiles are added to
   */
  constructor(scene, data, platforms) {
    this.scene = scene;
    this.x = data.x;
    this.y = data.y;
    this.labelText = data.label || '👾 BAAS';
    this.platformData = data.platform;
    this.platforms = platforms;

    this.isCompleted = false;
    this.locked = false;
    this.playerWasOverlapping = false;
    this.platformTiles = [];
    this.sprite = null;
    this.topSprite = null;
    this.label = null;
    this.completionSymbol = null;
  }

  /**
   * Create the door and its platform.
   * @param {boolean} animate - Pop the door in with an animation
   */
  create(animate = true) {
    if (this.platformData) {
      const numTiles = Math.max(1, Math.floor(this.platformData.width / 70));
      for (let t = 0; t < numTiles; t++) {
        const tileX = this.platformData.x - (numTiles * 35) + (t * 70) + 35;
        const tile = this.platforms.create(tileX, this.platformData.y, 'platform');
        tile.refreshBody();
        this.platformTiles.push(tile);
      }
    }

    this.topSprite = this.scene.physics.add.sprite(this.x, this.y - 35, 'doorTop');
    this.topSprite.body.setAllowGravity(false);
    this.topSprite.body.setImmovable(true);
    this.topSprite.setTint(0xcc44ff);  // Purple tint for the boss door

    this.sprite = this.scene.physics.add.sprite(this.x, this.y + 35, 'doorClosed');
    this.sprite.body.setAllowGravity(false);
    this.sprite.body.setImmovable(true);
    this.sprite.setTint(0xcc44ff);

    this.label = this.scene.add.text(this.x, this.y - 95, this.labelText, {
      fontSize: '18px',
      fill: '#dd88ff',
      stroke: '#000000',
      strokeThickness: 3
    }).setOrigin(0.5);

    if (animate) {
      const visuals = [this.topSprite, this.sprite, this.label, ...this.platformTiles];
      visuals.forEach(v => v.setAlpha(0));
      this.scene.tweens.add({
        targets: visuals,
        alpha: 1,
        duration: 800,
        ease: 'Sine.easeOut'
      });
      // Gentle pulse on the label to draw attention
      this.scene.tweens.add({
        targets: this.label,
        scale: 1.2,
        duration: 600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }

    return this;
  }

  /**
   * A locked door is grey with a lock; the player cannot go through it.
   */
  setLocked(locked) {
    this.locked = locked;
    const tint = locked ? 0x777777 : 0xcc44ff;
    if (this.sprite) this.sprite.setTint(tint);
    if (this.topSprite) this.topSprite.setTint(tint);
    if (this.label) {
      this.label.setText(locked ? '🔒 ' + this.labelText : this.labelText);
      this.label.setColor(locked ? '#aaaaaa' : '#dd88ff');
    }
  }

  /**
   * Check whether the player walks into the door.
   * Like ChallengeDoor, the player must step away before the door triggers again.
   * @returns {boolean} true if the player just entered the door
   */
  checkOverlap(player) {
    if (this.isCompleted || !this.sprite) return false;

    if (this.scene.physics.overlap(player, this.sprite)) {
      if (!this.playerWasOverlapping) {
        this.playerWasOverlapping = true;
        return true;
      }
    } else {
      this.playerWasOverlapping = false;
    }
    return false;
  }

  /**
   * Boss defeated: replace the door with a celebration symbol. The platform stays.
   */
  markCompleted() {
    this.isCompleted = true;
    [this.sprite, this.topSprite].forEach(s => {
      if (s) {
        s.setVisible(false);
        s.body.enable = false;
      }
    });
    if (this.label) this.label.setVisible(false);
    if (!this.completionSymbol) {
      this.completionSymbol = this.scene.add.text(this.x, this.y, '🎉', {
        fontSize: '64px'
      }).setOrigin(0.5).setDepth(10);
    }
  }

  destroy() {
    this.platformTiles.forEach(tile => tile.destroy());
    this.platformTiles = [];
    if (this.sprite) this.sprite.destroy();
    if (this.topSprite) this.topSprite.destroy();
    if (this.label) this.label.destroy();
    if (this.completionSymbol) this.completionSymbol.destroy();
    this.sprite = this.topSprite = this.label = this.completionSymbol = null;
  }
}
