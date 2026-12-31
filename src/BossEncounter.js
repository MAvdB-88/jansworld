import Phaser from 'phaser';
import { BossDoor } from './entities/BossDoor.js';
import { BossSlime } from './entities/Monster.js';

const BOSS_MAX_HEALTH = 30;
const FIGHT_LIVES = 5;

// Arena layout, relative to the arena's top-left corner. The platform stays above the
// touch buttons, which cover the bottom 200 pixels of the screen.
const PLATFORM_TILES = 10;               // 700 px: a smallish platform for a giant slime
const PLATFORM_Y = 520;

/**
 * The boss door of a level and the boss fight behind it.
 *
 * The door appears once every challenge door of the level is completed, and stays locked
 * until every star is collected as well, so the boss is always the last challenge.
 * Walking into the open door moves the player to the arena: a screen-sized part of the same level world that the
 * player cannot reach otherwise, with one platform above a pit and a giant slime on it.
 * Because it is the same scene, the player keeps the normal keyboard and touch controls.
 *
 * In the fight the player has FIGHT_LIVES lives of their own; losing them all restarts
 * the fight. Hitting the slime BOSS_MAX_HEALTH times brings the player back to the door
 * and counts the boss as one completed challenge; as the last one, the key then appears
 * in the level for the player to pick up.
 *
 * GameScene wiring: challengeCount() in the challenge total, checkUnlock() when a challenge
 * door is completed, update() each frame while the player can move, handlePlayerDamage()
 * at the start of damagePlayer(), reset() when the level restarts.
 */
export class BossEncounter {
  /**
   * @param {Phaser.Scene} scene - The GameScene
   * @param {Object|null} doorData - levelGeometry.bossDoor, or null if the level has no boss
   */
  constructor(scene, doorData) {
    this.scene = scene;
    this.doorData = doorData;
    this.door = null;
    this.boss = null;
    this.active = false;       // The player is in the arena
    this.finishing = false;    // Won or lost, waiting for what comes next
    this.lives = FIGHT_LIVES;
    this.arenaObjects = [];
    this.hudObjects = [];
    this.heartIcons = [];
    this.timers = [];
  }

  /** Number of challenges the boss adds to the level total (0 or 1) */
  challengeCount() {
    return this.doorData ? 1 : 0;
  }

  /** Show the boss door once every challenge door is completed */
  checkUnlock() {
    if (!this.doorData || this.door) return;
    if (!this.scene.challengeDoors.every(cd => cd.challenge.isCompleted)) return;

    this.door = new BossDoor(this.scene, this.doorData, this.scene.platforms).create();
    const appeared = this.doorData.appearMessage || '🚪 Er is een nieuwe deur verschenen boven de blokken!';
    if (this.otherChallengesDone()) {
      this.showMessage(this.doorData.appearMessage || '🚪 Er is een nieuwe deur verschenen\nboven de blokken!', '#dd88ff', 2500);
    } else {
      this.door.setLocked(true);
      this.showMessage(`${appeared}\nVerzamel eerst alle sterren om erin te kunnen.`, '#dd88ff', 3500);
    }
  }

  /**
   * After a refresh (levelResume.js): the door as it was, without announcing it again.
   * @param {{ beaten: boolean, fighting: boolean }} state - fighting: the player stands in the door, and the fight starts again
   */
  resume({ beaten, fighting }) {
    if (!this.doorData || !this.scene.challengeDoors.every(cd => cd.challenge.isCompleted)) return;
    this.door = new BossDoor(this.scene, this.doorData, this.scene.platforms).create(false);
    this.door.playerWasOverlapping = !fighting;
    if (beaten) this.door.markCompleted();
    else this.door.setLocked(!this.otherChallengesDone());
  }

  /** Every challenge of the level except the boss itself is completed (all quizzes and stars) */
  otherChallengesDone() {
    return this.scene.completedChallenges >= this.scene.totalChallenges - this.challengeCount();
  }

  /** Each frame while the player can move */
  update() {
    if (!this.doorData) return;

    if (!this.active) {
      // A level without quiz doors (possible in the level builder) shows the door right away
      if (!this.door && this.scene.challengeDoors.length === 0) this.checkUnlock();
      if (!this.door) return;

      if (this.door.locked && this.otherChallengesDone()) {
        this.door.setLocked(false);
        this.showMessage('🔓 De deur naar de reuzenslijm is open!', '#dd88ff', 2500);
      }

      if (this.door.checkOverlap(this.scene.player)) {
        if (this.door.locked) {
          const missing = this.scene.totalChallenges - this.challengeCount() - this.scene.completedChallenges;
          this.showMessage(`🔒 Verzamel eerst alle sterren!\nNog ${missing} ⭐ te gaan.`, '#ffdd00', 2000);
        } else {
          this.enter();
        }
      }
      return;
    }

    if (this.finishing) return;

    this.updateBossBar();

    if (!this.boss.isAlive) {
      this.win();
      return;
    }

    // Falling off the platform costs a life
    const arena = this.doorData.arena;
    if (this.scene.player.y > arena.y + arena.height + 100) {
      this.loseLife(true);
    }
  }

  /**
   * Called at the start of GameScene.damagePlayer.
   * @returns {boolean} true if the fight took the damage, so the level's lives are untouched
   */
  handlePlayerDamage() {
    if (!this.active) return false;
    if (!this.scene.invulnerable) {
      this.loseLife(false);
      // Small bounce so the player can get away from the slime
      this.scene.player.body.setVelocityY(-350);
    }
    return true;
  }

  /** The level restarts: remove the door and, if needed, leave the arena */
  reset() {
    if (this.active) {
      this.leaveArena();
    }
    this.clearTimers();
    if (this.door) {
      this.door.destroy();
      this.door = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Entering and leaving the arena
  // ---------------------------------------------------------------------------

  enter() {
    const scene = this.scene;
    scene.challengeActive = true;  // Freeze controls and monster damage during the fade
    scene.player.body.setVelocity(0, 0);
    scene.player.anims.play('idle', true);

    this.fade(() => {
      this.returnPosition = { x: scene.player.x, y: scene.player.y };
      this.buildArena();
      this.startFight();
      this.showMessage('Versla de reuzenslijm!\nRaak hem ' + BOSS_MAX_HEALTH + ' keer.', '#dd88ff', 2500);
    });
  }

  buildArena() {
    const scene = this.scene;
    const arena = this.doorData.arena;
    const camera = scene.cameras.main;

    this.active = true;
    this.savedCameraBounds = camera.getBounds();
    camera.setBounds(arena.x, arena.y, arena.width, arena.height);
    // Fireballs disappear outside the physics world: make the arena the world during the fight
    const world = scene.physics.world.bounds;
    this.savedWorldBounds = { x: world.x, y: world.y, width: world.width, height: world.height };
    scene.physics.world.setBounds(arena.x, arena.y, arena.width, arena.height);
    camera.centerOn(arena.x + arena.width / 2, arena.y + arena.height / 2);

    // Background: dark sky with faint stars and a glowing pit
    const add = (obj) => { this.arenaObjects.push(obj); return obj; };
    const cx = arena.x + arena.width / 2;
    add(scene.add.rectangle(cx, arena.y + arena.height / 2, arena.width, arena.height, 0x1a1030).setDepth(-10));
    add(scene.add.rectangle(cx, arena.y + arena.height - 60, arena.width, 120, 0x551133, 0.6).setDepth(-9));
    add(scene.add.rectangle(cx, arena.y + arena.height - 20, arena.width, 40, 0x882244, 0.6).setDepth(-9));
    for (let i = 0; i < 40; i++) {
      add(scene.add.circle(
        arena.x + Phaser.Math.Between(0, arena.width),
        arena.y + Phaser.Math.Between(0, PLATFORM_Y - 150),
        Phaser.Math.Between(1, 2), 0xffffff, Phaser.Math.FloatBetween(0.2, 0.6)
      ).setDepth(-9));
    }

    // The platform, part of the level's platforms so the player and the boss stand on it
    this.platformX = cx;
    this.platformY = arena.y + PLATFORM_Y;
    this.platformWidth = PLATFORM_TILES * 70;
    this.platformLeft = cx - this.platformWidth / 2;
    this.platformRight = cx + this.platformWidth / 2;
    for (let t = 0; t < PLATFORM_TILES; t++) {
      const tile = scene.platforms.create(this.platformLeft + t * 70 + 35, this.platformY, 'platform');
      tile.refreshBody();
      add(tile);
    }

    this.createHud();
  }

  /** (Re)start the fight: fresh boss, full lives, player on the left of the platform */
  startFight() {
    const scene = this.scene;
    this.removeBoss();

    // Spawned at the platform centre (its patrol range is computed from that), then moved right
    this.boss = new BossSlime(scene, this.platformX, this.platformY - 150, this.platformWidth, {
      maxHealth: BOSS_MAX_HEALTH
    });
    this.boss.create();
    this.boss.sprite.x = this.platformRight - 150;
    this.boss.direction = -1;
    scene.physics.add.collider(this.boss.sprite, scene.platforms);
    // In the level's monster list: its projectiles and touch checks then work as for any monster
    scene.monsters.push(this.boss);

    this.lives = FIGHT_LIVES;
    this.updateHearts();
    this.updateBossBar();

    scene.player.setPosition(this.platformLeft + 70, this.platformY - 100);
    scene.player.body.setVelocity(0, 0);
    scene.player.clearTint();
    scene.player.alpha = 1;
    scene.invulnerable = false;
    scene.lastHitMonster = null;

    this.finishing = false;
    scene.challengeActive = false;
  }

  leaveArena() {
    const scene = this.scene;
    this.clearTimers();
    this.removeBoss();
    this.arenaObjects.forEach(obj => obj.destroy());
    this.arenaObjects = [];
    this.hudObjects.forEach(obj => obj.destroy());
    this.hudObjects = [];
    this.heartIcons = [];
    (scene.heartIcons || []).forEach(heart => heart.setVisible(true));

    const b = this.savedCameraBounds;
    scene.cameras.main.setBounds(b.x, b.y, b.width, b.height);
    const w = this.savedWorldBounds;
    if (w) scene.physics.world.setBounds(w.x, w.y, w.width, w.height);

    if (this.returnPosition) {
      scene.player.setPosition(this.returnPosition.x, this.returnPosition.y);
    }
    scene.player.body.setVelocity(0, 0);
    scene.player.clearTint();
    scene.player.alpha = 1;
    scene.cameras.main.centerOn(scene.player.x, scene.player.y);
    scene.invulnerable = false;
    scene.lastHitMonster = null;

    this.active = false;
    this.finishing = false;
  }

  removeBoss() {
    if (!this.boss) return;
    const index = this.scene.monsters.indexOf(this.boss);
    if (index !== -1) this.scene.monsters.splice(index, 1);
    this.boss.destroy();
    this.boss = null;
  }

  // ---------------------------------------------------------------------------
  // The fight
  // ---------------------------------------------------------------------------

  /** @param {boolean} fell - Fell off the platform (respawn) rather than touched the slime */
  loseLife(fell) {
    const scene = this.scene;
    if (this.finishing) return;

    this.lives--;
    this.updateHearts();
    scene.cameras.main.shake(200, 0.01);

    if (fell) {
      // Back on the platform, on the side away from the slime
      const bossX = this.boss.sprite ? this.boss.sprite.x : this.platformX;
      const x = bossX > this.platformX ? this.platformLeft + 70 : this.platformRight - 70;
      scene.player.setPosition(x, this.platformY - 100);
      scene.player.body.setVelocity(0, 0);
    }

    if (this.lives <= 0) {
      this.lose();
      return;
    }

    // Invulnerability with flashing, as in GameScene.damagePlayer
    this.clearTimers();
    scene.invulnerable = true;
    scene.player.setTint(0xff0000);
    this.timers.push(scene.time.addEvent({
      delay: 100,
      repeat: 15,
      callback: () => {
        scene.player.alpha = scene.player.alpha === 1 ? 0.5 : 1;
      }
    }));
    this.timers.push(scene.time.delayedCall(1500, () => {
      scene.invulnerable = false;
      scene.player.clearTint();
      scene.player.alpha = 1;
    }));
  }

  lose() {
    const scene = this.scene;
    scene.tally?.count('bosslosses');
    this.finishing = true;
    this.clearTimers();
    scene.challengeActive = true;  // Freeze the player
    scene.player.body.setVelocityX(0);
    scene.player.setTint(0xff0000);
    this.showMessage('Oei! De reuzenslijm heeft gewonnen.\nProbeer het nog eens!', '#ff6666', 2500);
    this.timers.push(scene.time.delayedCall(2500, () => {
      this.fade(() => this.startFight());
    }));
  }

  win() {
    const scene = this.scene;
    scene.tally?.count('bosswins');
    this.finishing = true;
    this.clearTimers();
    scene.invulnerable = true;
    scene.player.clearTint();
    scene.player.alpha = 1;
    this.showMessage('🎉 Je hebt de reuzenslijm verslagen! 🎉', '#ffdd00', 2500);

    this.timers.push(scene.time.delayedCall(2500, () => {
      scene.challengeActive = true;
      this.fade(() => {
        this.leaveArena();
        scene.challengeActive = false;
        this.door.markCompleted();
        this.giveReward();
      });
    }));
  }

  /**
   * The boss counts as one completed challenge. As the last one, this makes the key appear
   * somewhere in the level, like after any other last challenge; the player still has to fetch it.
   */
  giveReward() {
    this.scene.onChallengeCompleted();
  }

  // ---------------------------------------------------------------------------
  // HUD and helpers
  // ---------------------------------------------------------------------------

  createHud() {
    const scene = this.scene;
    const px = (size) => scene.uiPx(size);
    const add = (obj) => { this.hudObjects.push(obj); return obj.setScrollFactor(0); };
    const width = scene.cameras.main.width;

    // Boss health bar, top centre below the level text
    const barWidth = px(500);
    const barHeight = px(26);
    const barX = width / 2;
    const barY = 70 + px(50);
    this.bossBarWidth = barWidth - 6;
    this.bossBarHeight = barHeight - 6;

    add(scene.add.text(barX, barY - barHeight / 2 - px(16), '👾 Reuzenslijm', {
      fontSize: scene.fontPx(22),
      fill: '#ffffff',
      stroke: '#000000',
      strokeThickness: 3
    }).setOrigin(0.5).setDepth(200));
    add(scene.add.rectangle(barX, barY, barWidth, barHeight, 0x000000, 0.8)
      .setStrokeStyle(3, 0xffffff).setDepth(200));
    this.bossBarFill = add(scene.add.rectangle(barX - this.bossBarWidth / 2, barY,
      this.bossBarWidth, this.bossBarHeight, 0x44dd44).setOrigin(0, 0.5).setDepth(201));
    this.bossBarText = add(scene.add.text(barX, barY, '', {
      fontSize: scene.fontPx(18),
      fill: '#ffffff',
      stroke: '#000000',
      strokeThickness: 3
    }).setOrigin(0.5).setDepth(202));
    this.shownHealth = null;

    // The fight's own lives, in place of the level's hearts
    (scene.heartIcons || []).forEach(heart => heart.setVisible(false));
    const spacing = px(45);
    const startX = width - FIGHT_LIVES * spacing - 10;
    const startY = 25 + px(28) + px(40);  // where GameScene.createHealthUI puts the level's hearts
    this.heartIcons = [];
    for (let i = 0; i < FIGHT_LIVES; i++) {
      this.heartIcons.push(add(scene.add.text(startX + i * spacing, startY, '❤️', {
        fontSize: scene.fontPx(32)
      }).setDepth(200)));
    }
  }

  updateBossBar() {
    if (!this.boss || !this.bossBarFill || this.shownHealth === this.boss.health) return;
    this.shownHealth = this.boss.health;
    const fraction = this.boss.health / this.boss.maxHealth;
    this.bossBarFill.setSize(this.bossBarWidth * fraction, this.bossBarHeight);
    this.bossBarFill.setVisible(fraction > 0);
    this.bossBarFill.setFillStyle(fraction > 0.5 ? 0x44dd44 : fraction > 0.25 ? 0xffcc00 : 0xff4444);
    this.bossBarText.setText(`${this.boss.health} / ${this.boss.maxHealth}`);
  }

  updateHearts() {
    this.heartIcons.forEach((heart, i) => heart.setAlpha(i < this.lives ? 1 : 0.2));
  }

  /** Fade the camera out, run the callback, fade back in */
  fade(callback) {
    const camera = this.scene.cameras.main;
    camera.fadeOut(400, 0, 0, 0);
    camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      callback();
      camera.fadeIn(400, 0, 0, 0);
    });
  }

  clearTimers() {
    this.timers.forEach(timer => timer.remove(false));
    this.timers = [];
  }

  showMessage(message, color, duration) {
    const scene = this.scene;
    const text = scene.add.text(scene.cameras.main.width / 2, scene.cameras.main.height / 2 - 100, message, {
      fontSize: scene.fontPx(26),
      fill: color,
      backgroundColor: '#000000aa',
      padding: { x: 20, y: 15 },
      align: 'center',
      stroke: '#000000',
      strokeThickness: 2
    }).setOrigin(0.5).setScrollFactor(0).setDepth(600);

    scene.tweens.add({
      targets: text,
      alpha: 0,
      duration: 500,
      delay: duration - 500,
      onComplete: () => text.destroy()
    });
  }
}
