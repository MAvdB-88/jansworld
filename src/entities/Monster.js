/**
 * Base Monster class for enemies that patrol platforms
 */
export class Monster {
  constructor(scene, x, y, platformWidth, config = {}) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.platformWidth = platformWidth;
    this.sprite = null;
    
    this.speed = config.speed || 100; // pixels per second
    this.direction = 1; // 1 = right, -1 = left
    this.platformStartX = x - (platformWidth / 2);
    this.platformEndX = x + (platformWidth / 2);
    
    this.isAlive = true;
  }

  /**
   * Walk between these world x positions instead of platformWidth around the spawn point
   * (used by levels from the level builder, where a monster can stand anywhere on its blocks)
   */
  setPatrol(minX, maxX) {
    this.platformStartX = minX;
    this.platformEndX = maxX;
  }

  /** Turn around when walking into a wall, e.g. a block on the floor */
  turnAtWalls() {
    const blocked = this.sprite.body.blocked;
    if ((this.direction === 1 && blocked.right) || (this.direction === -1 && blocked.left)) {
      this.reverseDirection();
    }
  }

  /**
   * Create the sprite and setup physics
   */
  create() {
    // Override in subclass
  }

  /**
   * Update movement AI
   */
  update() {
    if (!this.sprite || !this.isAlive) return;

    this.turnAtWalls();

    // Move in current direction
    this.sprite.body.setVelocityX(this.direction * this.speed);

    // Check platform edges - turn around before falling off
    const edgeMargin = 20;
    if (this.direction === 1 && this.sprite.x > this.platformEndX - edgeMargin) {
      this.reverseDirection();
    } else if (this.direction === -1 && this.sprite.x < this.platformStartX + edgeMargin) {
      this.reverseDirection();
    }

    // Flip sprite based on direction
    this.sprite.flipX = this.direction === -1;
  }

  /**
   * Reverse movement direction
   */
  reverseDirection() {
    this.direction *= -1;
  }

  /**
   * Check collision with player
   * @returns {boolean} true if player should take damage
   */
  checkPlayerCollision(player) {
    if (!this.sprite || !this.isAlive) return false;
    
    return this.scene.physics.overlap(this.sprite, player);
  }

  /**
   * Called when hit by projectile
   * @returns {boolean} true if monster was killed
   */
  takeDamage() {
    // Override in subclass
    return false;
  }

  /**
   * Death sequence
   */
  die() {
    if (!this.isAlive) return;
    
    this.isAlive = false;
    this.scene.tally?.count('monsters');
    this.sprite.body.setVelocity(0, 0);
    this.sprite.setTint(0xff0000);
    
    // Fade out and destroy
    this.scene.tweens.add({
      targets: this.sprite,
      alpha: 0,
      duration: 300,
      onComplete: () => {
        if (this.sprite) {
          this.sprite.destroy();
          this.sprite = null;
        }
      }
    });
  }

  /**
   * Clean up sprite
   */
  destroy() {
    if (this.sprite) {
      this.sprite.destroy();
      this.sprite = null;
    }
  }
}

/**
 * SlimeMonster - Can be killed by projectiles
 */
export class SlimeMonster extends Monster {
  create() {
    this.speed = 150; // Faster than default
    this.sprite = this.scene.physics.add.sprite(this.x, this.y, 'slimeWalk1');
    this.sprite.setScale(0.8);
    this.sprite.body.setGravityY(800);
    
    // Create walk animation
    if (!this.scene.anims.exists('slime-walk')) {
      this.scene.anims.create({
        key: 'slime-walk',
        frames: [
          { key: 'slimeWalk1' },
          { key: 'slimeWalk2' }
        ],
        frameRate: 8,
        repeat: -1
      });
    }
    
    this.sprite.play('slime-walk');
  }

  takeDamage() {
    this.die();
    return true; // Was killed
  }
}

/**
 * SpiderMonster - Cannot be killed (immortal)
 */
export class SpiderMonster extends Monster {
  create() {
    this.sprite = this.scene.physics.add.sprite(this.x, this.y, 'spiderWalk1');
    this.sprite.setScale(0.8);
    this.sprite.body.setGravityY(800);
    this.sprite.setTint(0x8800ff); // Purple tint to distinguish from slimes
    
    // Adjust body size to match actual sprite
    this.sprite.body.setSize(this.sprite.width * 0.7, this.sprite.height * 0.8);
    this.sprite.body.setOffset(this.sprite.width * 0.15, this.sprite.height * 0.2);
    
    // Create walk animation
    if (!this.scene.anims.exists('spider-walk')) {
      this.scene.anims.create({
        key: 'spider-walk',
        frames: [
          { key: 'spiderWalk1' },
          { key: 'spiderWalk2' }
        ],
        frameRate: 8,
        repeat: -1
      });
    }
    
    this.sprite.play('spider-walk');
  }

  /**
   * Override update to use larger edge margin for spiders
   */
  update() {
    if (!this.sprite || !this.isAlive) return;

    this.turnAtWalls();

    // Move in current direction
    this.sprite.body.setVelocityX(this.direction * this.speed);

    // Check platform edges - larger margin for spiders due to body offset
    const edgeMargin = 50;
    if (this.direction === 1 && this.sprite.x > this.platformEndX - edgeMargin) {
      this.reverseDirection();
    } else if (this.direction === -1 && this.sprite.x < this.platformStartX + edgeMargin) {
      this.reverseDirection();
    }

    // Flip sprite based on direction
    this.sprite.flipX = this.direction === -1;
  }

  takeDamage() {
    // Spiders are immortal - show hit effect but don't die
    this.sprite.setTint(0xff0000);
    this.scene.time.delayedCall(100, () => {
      if (this.sprite) {
        this.sprite.setTint(0x8800ff); // Back to purple
      }
    });
    return false; // Not killed
  }
}

/**
 * BossSlime - A giant slime that slides from one edge of its platform to the other.
 * It takes many hits to kill and gets faster as it loses health.
 */
export class BossSlime extends SlimeMonster {
  constructor(scene, x, y, platformWidth, config = {}) {
    super(scene, x, y, platformWidth, config);
    this.maxHealth = config.maxHealth ?? 30;
    this.health = this.maxHealth;
    this.minSpeed = config.minSpeed ?? 90;    // A normal slime walks at 150
    this.maxSpeed = config.maxSpeed ?? 170;
    this.bossScale = config.scale ?? 3.2;
  }

  create() {
    super.create();
    // Anchor at the feet: the two walk frames differ in height, and at this scale a
    // centred sprite would shift its hitbox several pixels into the platform on every
    // frame change and sink through it.
    this.sprite.setOrigin(0.5, 1);
    this.sprite.setScale(this.bossScale);
    this.sprite.setDepth(20);

    // Slightly smaller hitbox than the picture so touching the edge feels fair.
    // Keep it bottom-centred on whatever frame is showing.
    const bodyWidth = this.sprite.width * 0.85;
    const bodyHeight = this.sprite.height * 0.8;
    this.sprite.body.setSize(bodyWidth, bodyHeight, false);
    const alignBody = () => {
      if (!this.sprite || !this.sprite.body) return;
      this.sprite.body.setOffset((this.sprite.width - bodyWidth) / 2, this.sprite.height - bodyHeight);
    };
    alignBody();
    this.sprite.on('animationupdate', alignBody);

    this.speed = this.minSpeed;
  }

  update() {
    if (!this.sprite || !this.isAlive) return;

    // Faster when hurt
    const damageFraction = 1 - this.health / this.maxHealth;
    this.speed = this.minSpeed + (this.maxSpeed - this.minSpeed) * damageFraction;

    this.sprite.body.setVelocityX(this.direction * this.speed);

    // Slide all the way to the platform edge, so the player has to jump over it
    const edgeMargin = this.sprite.displayWidth / 2;
    if (this.direction === 1 && this.sprite.x > this.platformEndX - edgeMargin) {
      this.reverseDirection();
    } else if (this.direction === -1 && this.sprite.x < this.platformStartX + edgeMargin) {
      this.reverseDirection();
    }

    this.sprite.flipX = this.direction === -1;
  }

  /**
   * @returns {boolean} true if this hit killed the boss
   */
  takeDamage() {
    if (!this.isAlive) return false;

    this.health = Math.max(0, this.health - 1);

    if (this.health === 0) {
      this.die();
      return true;
    }

    // Flash white
    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => {
      if (this.sprite && this.isAlive) this.sprite.clearTint();
    });
    return false;
  }

  die() {
    if (!this.isAlive) return;

    this.isAlive = false;
    this.sprite.body.setVelocity(0, 0);
    this.sprite.body.enable = false;
    this.sprite.anims.stop();
    this.sprite.setTint(0xff4444);

    // Squash flat onto the platform (origin is at the feet) and fade away
    this.scene.tweens.add({
      targets: this.sprite,
      scaleX: this.bossScale * 1.4,
      scaleY: this.bossScale * 0.15,
      alpha: 0,
      duration: 900,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (this.sprite) {
          this.sprite.destroy();
          this.sprite = null;
        }
      }
    });
  }
}
