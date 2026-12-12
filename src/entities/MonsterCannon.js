import Phaser from 'phaser';
import { SlimeMonster } from './Monster.js';

const BARREL_LENGTH = 96;

/**
 * A slime that is fired out of a MonsterCannon. It tumbles through the air as a
 * cannonball (and hurts the player when it hits them), and once it lands it walks up
 * and down the platform it landed on like any other slime.
 */
export class CannonSlime extends SlimeMonster {
  /**
   * @param {Phaser.Scene} scene - The GameScene
   * @param {number} x - Muzzle position
   * @param {number} y - Muzzle position
   * @param {number} velocityX - Launch speed
   * @param {number} velocityY - Launch speed (negative is up)
   */
  constructor(scene, x, y, velocityX, velocityY) {
    // The platform it patrols is only known once it lands
    super(scene, x, y, 70);
    this.launchVelocity = { x: velocityX, y: velocityY };
    this.flying = true;
    this.launchedAt = 0;
    this.groundedSince = null;  // When it first touched ground it could not land on
    this.onDeath = null;        // Called once when it is killed
  }

  die() {
    const wasAlive = this.isAlive;
    super.die();
    if (wasAlive && this.onDeath) this.onDeath(this);
  }

  create() {
    super.create();
    this.sprite.setDepth(15);
    this.sprite.body.setVelocity(this.launchVelocity.x, this.launchVelocity.y);
    this.sprite.setCollideWorldBounds(true);
    this.direction = this.launchVelocity.x < 0 ? -1 : 1;
    this.launchedAt = this.scene.time.now;
    this.scene.physics.add.collider(this.sprite, this.scene.platforms);
  }

  update() {
    if (!this.sprite || !this.isAlive) return;

    if (this.flying) {
      // Tumble like a cannonball. The physics body does not rotate, only the picture.
      this.sprite.angle += this.direction * 12;
      // Ignore the first moments so it cannot "land" on the cannon's own platform edge
      if (this.sprite.body.blocked.down && this.scene.time.now - this.launchedAt > 150) {
        // Only land on a known platform or the floor. Touching a platform corner can
        // count as standing for a moment; then it keeps falling and lands below.
        const range = findSurfaceRange(this.scene, this.sprite.x, this.sprite.body.bottom);
        this.groundedSince ??= this.scene.time.now;
        if (range) {
          this.land(range);
        } else if (this.scene.time.now - this.groundedSince > 500) {
          // Standing still on something unexpected: walk a little around this spot
          this.land({ left: this.sprite.x - 60, right: this.sprite.x + 60 });
        }
      } else {
        this.groundedSince = null;
      }
      return;
    }

    super.update();
  }

  /** Stand up and start walking the platform below, from range.left to range.right */
  land(range) {
    this.flying = false;
    this.sprite.angle = 0;
    this.sprite.body.setVelocityX(0);

    this.platformStartX = range.left;
    this.platformEndX = range.right;

    // A small squash so the landing is visible
    this.scene.tweens.add({
      targets: this.sprite,
      scaleY: 0.55,
      scaleX: 1,
      duration: 90,
      yoyo: true,
      onComplete: () => { if (this.sprite) this.sprite.setScale(0.8); }
    });
  }
}

/**
 * The horizontal extent of the platform (or the floor) whose top is at bottomY under x,
 * or null if there is none.
 * Platforms are built from whole 70-pixel tiles centred on platform.x, see LevelBuilder.
 */
function findSurfaceRange(scene, x, bottomY) {
  const geometry = scene.levelGeometry;
  const tolerance = 16;

  for (const p of geometry.getPlatforms()) {
    const halfWidth = Math.floor(p.width / 70) * 35;
    const left = p.x - halfWidth;
    const right = p.x + halfWidth;
    const top = p.y - 35;
    if (Math.abs(bottomY - top) <= tolerance && x >= left - 20 && x <= right + 20) {
      return { left, right };
    }
  }

  const floorTop = geometry.floorY - 35;
  if (Math.abs(bottomY - floorTop) <= tolerance) {
    return { left: 0, right: geometry.worldWidth };
  }

  return null;
}

/**
 * A cannon that fires a slime into the level every few seconds, until maxMonsters of
 * its slimes are alive in the level. Then it rests; as soon as the player kills one,
 * it starts again and fires the next slime one interval later. It aims left and right
 * in turn, with a little randomness, so the slimes land all over the level. The cannon
 * itself cannot be hurt or touched.
 *
 * Level data (levelGeometry.monsterCannons):
 *   { x, y, interval: ms between shots, maxMonsters, firstShotDelay: ms }
 * where (x, y) is the point the cannon stands on (the top of its platform).
 *
 * GameScene wiring: create() when the monsters are created, destroy() when the level
 * restarts. Fired slimes are added to scene.monsters, so the scene updates them, the
 * player's shots can hit them and touching them hurts.
 */
export class MonsterCannon {
  constructor(scene, data) {
    this.scene = scene;
    this.x = data.x;
    this.y = data.y;
    this.interval = data.interval ?? 10000;
    this.maxMonsters = data.maxMonsters ?? 10;
    this.firstShotDelay = data.firstShotDelay ?? this.interval;
    this.slimes = [];    // Every slime it fired, dead ones too
    this.resting = false; // maxMonsters of its slimes are alive
    this.nextSide = 1;   // 1 = fire to the right, -1 = to the left
    this.objects = [];
    this.timers = [];
    this.barrel = null;
    this.counter = null;
  }

  create() {
    createTextures(this.scene);

    // Barrel pivots around its back end, which sits on top of the carriage
    this.pivotY = this.y - 46;
    this.barrel = this.scene.add.image(this.x, this.pivotY, 'cannonBarrel')
      .setOrigin(0.2, 0.5)
      .setDepth(11)
      .setAngle(-90);
    const carriage = this.scene.add.image(this.x, this.y, 'cannonCarriage')
      .setOrigin(0.5, 1)
      .setDepth(12);
    this.counter = this.scene.add.text(this.x, this.y - 150, '', {
      fontSize: '22px',
      fill: '#ffdd00',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 4
    }).setOrigin(0.5).setDepth(12);
    this.objects.push(this.barrel, carriage, this.counter);
    this.updateCounter();

    this.schedule(this.firstShotDelay);
    return this;
  }

  /** Number of its slimes alive in the level, including ones still flying */
  aliveCount() {
    return this.slimes.filter(s => s.isAlive).length;
  }

  /** Aim, warn, then fire, `delay` ms from now */
  schedule(delay) {
    if (this.resting) return;
    const aimTime = 1400;
    const warnTime = 600;
    this.timers.push(
      this.scene.time.delayedCall(Math.max(0, delay - aimTime), () => this.aim()),
      this.scene.time.delayedCall(Math.max(0, delay - warnTime), () => this.warn()),
      this.scene.time.delayedCall(delay, () => this.fire())
    );
  }

  aim() {
    // Pick this shot now, so the barrel points where the slime will go
    const side = this.nextSide;
    const vx = side * Phaser.Math.Between(260, 480);
    const vy = -Phaser.Math.Between(300, 520);
    this.shot = { vx, vy };
    const angle = Phaser.Math.RadToDeg(Math.atan2(vy, vx));
    this.scene.tweens.add({ targets: this.barrel, angle, duration: 700, ease: 'Sine.easeInOut' });
  }

  warn() {
    // Swell and glow red: something is coming!
    this.barrel.setTint(0xff6666);
    this.scene.tweens.add({
      targets: this.barrel,
      scaleX: 1.15,
      scaleY: 1.25,
      duration: 150,
      yoyo: true,
      repeat: 1
    });
  }

  fire() {
    if (!this.barrel || this.resting) return;
    if (this.scene.levelFinished) return;
    if (this.aliveCount() >= this.maxMonsters) {
      this.rest();
      return;
    }

    if (!this.shot) this.aim();
    const { vx, vy } = this.shot;
    this.shot = null;
    this.nextSide *= -1;

    const rad = Phaser.Math.DegToRad(this.barrel.angle);
    const muzzleX = this.barrel.x + Math.cos(rad) * BARREL_LENGTH * 0.8;
    const muzzleY = this.barrel.y + Math.sin(rad) * BARREL_LENGTH * 0.8;

    const slime = new CannonSlime(this.scene, muzzleX, muzzleY, vx, vy);
    slime.create();
    slime.onDeath = () => this.onSlimeDied();
    this.scene.monsters.push(slime);
    this.slimes.push(slime);
    this.updateCounter();

    this.barrel.clearTint();
    this.puff(muzzleX, muzzleY);
    // Recoil: the barrel kicks back along its own direction
    this.scene.tweens.add({
      targets: this.barrel,
      x: this.x - Math.cos(rad) * 14,
      y: this.barrel.y - Math.sin(rad) * 14,
      duration: 70,
      yoyo: true,
      ease: 'Quad.easeOut'
    });
    if (this.isOnScreen()) {
      this.scene.cameras.main.shake(150, 0.004);
    }

    if (this.aliveCount() >= this.maxMonsters) {
      this.rest();
    } else {
      this.schedule(this.interval);
    }
  }

  /** Enough slimes in the level: the barrel droops until one is killed */
  rest() {
    this.resting = true;
    this.updateCounter();
    this.scene.tweens.add({
      targets: this.barrel,
      // Droop down on the side it last fired to. -195 is 165 degrees, reached without
      // swinging the barrel through the carriage.
      angle: this.barrel.angle > -90 ? 15 : -195,
      duration: 900,
      delay: 300,
      ease: 'Bounce.easeOut'
    });
    this.barrel.setTint(0x777777);
  }

  /** One of its slimes was killed: start firing again if it was resting */
  onSlimeDied() {
    if (!this.barrel) return;   // The level restarted
    this.updateCounter();
    if (!this.resting || this.aliveCount() >= this.maxMonsters) return;

    this.resting = false;
    this.updateCounter();
    // Raise the barrel again. A barrel drooped to the left reads as 165 degrees:
    // turn it on to 270 (straight up) instead of back through the carriage.
    this.scene.tweens.killTweensOf(this.barrel);
    this.barrel.setPosition(this.x, this.pivotY).setScale(1).clearTint();
    this.scene.tweens.add({
      targets: this.barrel,
      angle: this.barrel.angle > 90 ? 270 : -90,
      duration: 600,
      ease: 'Back.easeOut'
    });
    this.schedule(this.interval);
  }

  updateCounter() {
    if (!this.counter) return;
    const alive = this.aliveCount();
    if (this.resting) {
      this.counter.setText(`👾 ${alive}/${this.maxMonsters} VOL!`);
      this.counter.setColor('#88ff88');
    } else {
      this.counter.setText(`👾 ${alive}/${this.maxMonsters}`);
      this.counter.setColor('#ffdd00');
    }
  }

  /** A puff of smoke at the muzzle */
  puff(x, y) {
    for (let i = 0; i < 6; i++) {
      const cloud = this.scene.add.circle(x, y, Phaser.Math.Between(10, 18), 0xdddddd, 0.9).setDepth(13);
      this.scene.tweens.add({
        targets: cloud,
        x: x + Phaser.Math.Between(-40, 40),
        y: y + Phaser.Math.Between(-50, 10),
        scale: 2,
        alpha: 0,
        duration: Phaser.Math.Between(400, 700),
        onComplete: () => cloud.destroy()
      });
    }
  }

  isOnScreen() {
    const view = this.scene.cameras.main.worldView;
    return view.contains(this.x, this.y);
  }

  destroy() {
    this.timers.forEach(t => t.remove(false));
    this.timers = [];
    this.objects.forEach(o => {
      this.scene.tweens.killTweensOf(o);
      o.destroy();
    });
    this.objects = [];
    this.barrel = null;
    this.counter = null;
  }
}

/** Draw the cannon pictures once; there is no cannon sprite in the asset packs */
function createTextures(scene) {
  if (!scene.textures.exists('cannonBarrel')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    // Barrel: dark iron tube, wider at the back, with a rim at the muzzle
    g.fillStyle(0x2b2b33);
    g.fillRoundedRect(0, 4, BARREL_LENGTH - 10, 36, 14);
    g.fillStyle(0x45454f);
    g.fillRoundedRect(4, 8, BARREL_LENGTH - 20, 10, 5);   // shine
    g.fillStyle(0x1a1a20);
    g.fillRect(BARREL_LENGTH - 16, 0, 16, 44);              // muzzle rim
    g.fillStyle(0xffcc00);
    g.fillRect(30, 4, 8, 36);                               // yellow band
    g.generateTexture('cannonBarrel', BARREL_LENGTH, 44);
    g.destroy();
  }

  if (!scene.textures.exists('cannonCarriage')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    // Wooden carriage with two big wheels
    g.fillStyle(0x8b5a2b);
    g.fillRoundedRect(14, 14, 92, 30, 8);
    g.fillStyle(0x6b4423);
    g.fillRect(14, 36, 92, 8);
    for (const wx of [30, 90]) {
      g.fillStyle(0x3a2410);
      g.fillCircle(wx, 44, 20);
      g.fillStyle(0xa0703a);
      g.fillCircle(wx, 44, 13);
      g.fillStyle(0x3a2410);
      g.fillCircle(wx, 44, 5);
    }
    // A skull-ish face so it reads as a monster cannon
    g.fillStyle(0xffffff);
    g.fillCircle(60, 26, 9);
    g.fillStyle(0x000000);
    g.fillCircle(57, 25, 2.5);
    g.fillCircle(63, 25, 2.5);
    g.generateTexture('cannonCarriage', 120, 64);
    g.destroy();
  }
}
