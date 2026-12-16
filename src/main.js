import Phaser from 'phaser';
import { LevelGeometry } from './LevelGeometry.js';
import { FirstLevel } from './FirstLevel.js';
import { SecondLevel } from './SecondLevel.js';
import { ThirdLevel } from './ThirdLevel.js';
import { RandomLevelBuilder } from './RandomLevelBuilder.js';
import { ChallengeDoor } from './entities/ChallengeDoor.js';
import { BossEncounter } from './BossEncounter.js';
import { QuizChallenge } from './challenges/QuizChallenge.js';
import { MultipleChoiceQuestion } from './challenges/questions/MultipleChoiceQuestion.js';
import { CalculationQuestion } from './challenges/questions/CalculationQuestion.js';
import { ClockQuestion } from './challenges/questions/ClockQuestion.js';
import { SpellingQuestion } from './challenges/questions/SpellingQuestion.js';
import { SlimeMonster, SpiderMonster } from './entities/Monster.js';
import { MonsterCannon } from './entities/MonsterCannon.js';
import { Projectile } from './entities/Projectile.js';
import { LeaderboardManager } from './LeaderboardManager.js';
import { showHighscores } from './ui/HighscoreOverlay.js';
import { addPauseButton } from './ui/PauseMenu.js';
import { goToOtherGames, otherGamesLink, OTHER_GAMES_LABEL } from './ui/otherGames.js';
import { requestFullscreen } from './ui/fullscreen.js';
import { ProgressManager } from './ProgressManager.js';
import { JumpInput } from './JumpInput.js';
import { h, openOverlay, isTouchDevice, focusIfKeyboard, keepVisibleOnFocus, setLandscapeOnly } from './ui/dom.js';
import { CustomLevel } from './editor/CustomLevel.js';
import { EditorScene } from './editor/EditorScene.js';
import { MyLevelsScene } from './editor/MyLevelsScene.js';
import { addCustomLevelHud, showCustomLevelComplete } from './editor/customPlay.js';

// Shared ProgressManager instance
const progressManager = new ProgressManager();

// ---------------------------------------------------------------------------
// LoginScene
// ---------------------------------------------------------------------------
class LoginScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LoginScene' });
  }

  create() {
    // The login form is HTML and works upright too
    setLandscapeOnly(false);

    // If already logged in, skip straight to level select
    if (progressManager.isLoggedIn()) {
      this.scene.start('LevelSelectScene');
      return;
    }

    this._buildLoginUI();
  }

  _buildLoginUI() {
    // Removed automatically when this scene shuts down
    const overlay = openOverlay(this, { className: 'ui-solid', cardClass: 'login-card', label: 'Inloggen' });

    const nameInput = h('input', {
      class: 'ui-input', id: 'login-name', type: 'text', maxlength: '30',
      autocomplete: 'off', autocorrect: 'off',
      autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'next'
    });
    const dobInput = h('input', { class: 'ui-input', id: 'login-dob', type: 'date', enterkeyhint: 'go' });

    // Autocomplete dropdown; mousedown keeps the focus in the name field on desktop
    const dropdown = h('div', { class: 'ui-suggestions', role: 'listbox', hidden: true,
      onmousedown: (e) => e.preventDefault() });

    const errText = h('div', { class: 'ui-error', role: 'alert' });
    const loginBtn = h('button', { class: 'ui-btn ui-btn-green', type: 'submit' }, 'Inloggen');
    const regBtn = h('button', { class: 'ui-btn ui-btn-blue', type: 'button' }, 'Nieuw account');

    const form = h('form', { class: 'ui-stack', novalidate: true },
      h('div', { class: 'ui-field' },
        h('label', { class: 'ui-label', for: 'login-name' }, 'Gebruikersnaam'), nameInput, dropdown),
      h('div', { class: 'ui-field' },
        h('label', { class: 'ui-label', for: 'login-dob' }, 'Geboortedatum'), dobInput),
      errText,
      h('div', { class: 'ui-row' }, loginBtn, regBtn)
    );

    overlay.card.append(
      h('h1', { class: 'ui-title' }, "Jan's World"),
      h('p', { class: 'ui-subtitle' }, 'Inloggen of registreren'),
      form,
      otherGamesLink()
    );
    keepVisibleOnFocus(nameInput);
    keepVisibleOnFocus(dobInput);
    focusIfKeyboard(nameInput);

    let searchTimeout = null;
    nameInput.addEventListener('input', () => {
      clearTimeout(searchTimeout);
      const q = nameInput.value.trim();
      if (!q) { dropdown.hidden = true; return; }
      searchTimeout = setTimeout(async () => {
        const names = await progressManager.searchPlayers(q);
        if (nameInput.value.trim() !== q) return; // the player kept typing
        dropdown.replaceChildren(...names.map(name => h('button', {
          class: 'ui-suggestion', type: 'button', role: 'option',
          onclick: () => {
            nameInput.value = name;
            dropdown.hidden = true;
            focusIfKeyboard(dobInput);
          }
        }, name)));
        dropdown.hidden = names.length === 0;
      }, 250);
    });
    nameInput.addEventListener('blur', () => setTimeout(() => { dropdown.hidden = true; }, 200));
    // Enter in the name field moves on to the date when that is still empty
    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !dobInput.value) {
        e.preventDefault();
        dropdown.hidden = true;
        dobInput.focus();
      }
    });

    const getFields = () => ({
      name: nameInput.value.trim(),
      dob: dobInput.value
    });

    const validate = ({ name, dob }) => {
      if (!name) { errText.textContent = 'Vul een gebruikersnaam in.'; return false; }
      if (!dob)  { errText.textContent = 'Vul je geboortedatum in.'; return false; }
      errText.textContent = '';
      return true;
    };

    const submit = async (button, action, busyText, failText) => {
      const fields = getFields();
      if (!validate(fields)) return;
      const label = button.textContent;
      loginBtn.disabled = regBtn.disabled = true;
      button.textContent = busyText;
      const result = await action(fields.name, fields.dob);
      if (result.success) {
        overlay.close();
        this.scene.start('LevelSelectScene');
      } else {
        errText.textContent = result.error || failText;
        loginBtn.disabled = regBtn.disabled = false;
        button.textContent = label;
      }
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      submit(loginBtn, (n, d) => progressManager.login(n, d), 'Bezig...', 'Inloggen mislukt.');
    });
    regBtn.addEventListener('click', () => {
      submit(regBtn, (n, d) => progressManager.register(n, d), 'Bezig...', 'Registratie mislukt.');
    });
  }
}

// ---------------------------------------------------------------------------
// Shared UI helpers
// ---------------------------------------------------------------------------

/**
 * Fullscreen toggle for devices that support it (Android, iPad, desktop; iPhone Safari does not
 * allow fullscreen for web pages). x/y is the centre of the button in screen (camera) coordinates.
 * @returns {Phaser.GameObjects.Rectangle|null}
 */
function addFullscreenButton(scene, x, y, size) {
  if (!scene.sys.game.device.fullscreen.available) return null;

  const bg = scene.add.rectangle(x, y, size, size, 0x000000, 0.45)
    .setStrokeStyle(2, 0xffffff, 0.5)
    .setScrollFactor(0)
    .setDepth(400)
    .setInteractive({ useHandCursor: true });

  // Four corner brackets
  const icon = scene.add.graphics().setScrollFactor(0).setDepth(401);
  const a = size * 0.27;   // distance from centre to the corners
  const l = size * 0.15;   // length of each bracket arm
  icon.lineStyle(Math.max(3, Math.round(size * 0.07)), 0xffffff, 1);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    icon.strokePoints([
      { x: x + sx * a, y: y + sy * (a - l) },
      { x: x + sx * a, y: y + sy * a },
      { x: x + sx * (a - l), y: y + sy * a }
    ]);
  }

  bg.on('pointerover', () => bg.setFillStyle(0x000000, 0.7));
  bg.on('pointerout', () => bg.setFillStyle(0x000000, 0.45));
  // Browsers only allow fullscreen from a user gesture; Phaser handles pointerup inside the DOM event
  bg.on('pointerup', () => {
    if (scene.scale.isFullscreen) {
      scene.scale.stopFullscreen();
    } else {
      // Not scene.scale.startFullscreen(): that fails in Safari, see ui/fullscreen.js
      requestFullscreen(scene.scale.fullscreenTarget || document.documentElement);
    }
  });
  return bg;
}

/**
 * A rectangle button with a label. Returns the rectangle (interactive).
 */
function addTextButton(scene, x, y, width, height, label, { fontSize, fill = 0x335588, hover = 0x4477aa } = {}) {
  const bg = scene.add.rectangle(x, y, width, height, fill)
    .setStrokeStyle(2, 0xffffff, 0.35)
    .setInteractive({ useHandCursor: true });
  scene.add.text(x, y, label, { fontSize, fill: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
  bg.on('pointerover', () => bg.setFillStyle(hover));
  bg.on('pointerout', () => bg.setFillStyle(fill));
  return bg;
}

// ---------------------------------------------------------------------------
// LevelSelectScene
// ---------------------------------------------------------------------------
const MAX_LEVELS = 3;

class LevelSelectScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LevelSelectScene' });
  }

  create() {
    if (!progressManager.isLoggedIn()) {
      this.scene.start('LoginScene');
      return;
    }

    setLandscapeOnly(true);

    const w = this.cameras.main.width;
    const h = this.cameras.main.height;
    const cx = w / 2;
    // Text is drawn at game size and shrinks with the canvas: make it bigger on phones
    const s = isTouchDevice() ? 1.35 : 1;
    const px = (size) => `${Math.round(size * s)}px`;

    const name = progressManager.getPlayerName();
    const highestLevel = progressManager.getHighestUnlockedLevel();

    // Background
    this.add.rectangle(cx, h / 2, w, h, 0x111122);

    this.add.text(cx, 80, "Jan's World", {
      fontSize: px(56), fill: '#ffdd00', fontStyle: 'bold',
      stroke: '#000000', strokeThickness: 5
    }).setOrigin(0.5);

    this.add.text(cx, 80 + 85 * s, `Welkom, ${name}!`, {
      fontSize: px(30), fill: '#aaddff'
    }).setOrigin(0.5);

    this.add.text(cx, 80 + 145 * s, 'Kies een level', {
      fontSize: px(26), fill: '#ffffff'
    }).setOrigin(0.5);

    // Level buttons
    const buttonSize = Math.round(190 * s);
    const buttonY = 80 + 145 * s + 40 + buttonSize / 2;
    const buttonSpacing = buttonSize + 40;
    for (let lvl = 1; lvl <= MAX_LEVELS; lvl++) {
      const bx = cx + (lvl - 1 - (MAX_LEVELS - 1) / 2) * buttonSpacing;
      const unlocked = lvl <= highestLevel;
      const color = unlocked ? 0x226622 : 0x333333;
      const textColor = unlocked ? '#ffffff' : '#666666';

      const btn = this.add.rectangle(bx, buttonY, buttonSize, buttonSize, color)
        .setStrokeStyle(3, unlocked ? 0x44ff44 : 0x444444);

      this.add.text(bx, buttonY - buttonSize * 0.17, `Level ${lvl}`, {
        fontSize: px(28), fill: textColor, fontStyle: 'bold'
      }).setOrigin(0.5);

      this.add.text(bx, buttonY + buttonSize * 0.17, unlocked ? '▶ Spelen' : '🔒', {
        fontSize: px(24), fill: textColor
      }).setOrigin(0.5);

      if (unlocked) {
        btn.setInteractive({ useHandCursor: true });
        btn.on('pointerover', () => btn.setFillStyle(0x338833));
        btn.on('pointerout', () => btn.setFillStyle(0x226622));
        btn.on('pointerdown', () => this.scene.start('GameScene', { level: lvl }));
      }

      // Top scores of this level, also for levels that are still locked
      const hsH = Math.round(56 * s);
      const hs = addTextButton(this, bx, buttonY + buttonSize / 2 + 20 + hsH / 2, buttonSize, hsH, '🏆 Topscores', {
        fontSize: px(22), fill: 0x554411, hover: 0x776622
      });
      hs.on('pointerdown', () => showHighscores(this, { level: lvl, maxLevels: MAX_LEVELS, playerName: name }));
    }

    // Level builder: build and play your own levels (below the top scores buttons)
    const buildW = Math.round(380 * s);
    const buildH = Math.round(56 * s);
    const buildY = buttonY + buttonSize / 2 + 20 + Math.round(56 * s) + 20 + buildH / 2;
    const build = addTextButton(this, cx, buildY, buildW, buildH, '🛠️ Bouw je eigen level', {
      fontSize: px(26), fill: 0xb35c00, hover: 0xd97000
    });
    build.on('pointerdown', () => this.scene.start('MyLevelsScene'));

    // Logout button (bottom right), big enough to hit with a thumb
    const logoutW = Math.round(170 * s);
    const logoutH = Math.round(56 * s);
    const logout = addTextButton(this, w - 20 - logoutW / 2, h - 20 - logoutH / 2, logoutW, logoutH, 'Uitloggen', {
      fontSize: px(22), fill: 0x333344, hover: 0x555566
    });
    logout.on('pointerdown', () => {
      progressManager.logout();
      this.scene.start('LoginScene');
    });

    // Back to the game picker (bottom left), mirrors the logout button
    const otherW = Math.round(260 * s);
    const other = addTextButton(this, 20 + otherW / 2, h - 20 - logoutH / 2, otherW, logoutH, OTHER_GAMES_LABEL, {
      fontSize: px(22), fill: 0x553388, hover: 0x7744aa
    });
    other.on('pointerdown', goToOtherGames);

    const fsSize = Math.round(56 * s);
    addFullscreenButton(this, 20 + fsSize / 2, 20 + fsSize / 2, fsSize);
  }
}

// ---------------------------------------------------------------------------
// GameScene
// ---------------------------------------------------------------------------
class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
    this.currentLevel = 1;
  }

  preload() {
    // Load alien character sprites
    this.load.image('alienStand', 'sprites/Extra animations and enemies/Alien sprites/alienBeige_stand.png');
    this.load.image('alienWalk1', 'sprites/Extra animations and enemies/Alien sprites/alienBeige_walk1.png');
    this.load.image('alienWalk2', 'sprites/Extra animations and enemies/Alien sprites/alienBeige_walk2.png');
    this.load.image('alienJump', 'sprites/Extra animations and enemies/Alien sprites/alienBeige_jump.png');
    
    // Load platform and door tiles
    this.load.image('platform', 'sprites/Base pack/Tiles/grassMid.png');
    this.load.image('floor', 'sprites/Base pack/Tiles/grassMid.png');
    this.load.image('doorClosed', 'sprites/Base pack/Tiles/door_closedMid.png');
    this.load.image('doorTop', 'sprites/Base pack/Tiles/door_closedTop.png');
    
    // Load teleporter sprites
    this.load.image('teleporter', 'sprites/Base pack/Items/switchMid.png');
    
    // Load key sprite
    this.load.image('keyYellow', 'sprites/Base pack/Items/keyYellow.png');
    this.load.image('star', 'sprites/Base pack/Items/star.png');
    
    // Load monster sprites
    this.load.image('slimeWalk1', 'sprites/Extra animations and enemies/Enemy sprites/slimeGreen.png');
    this.load.image('slimeWalk2', 'sprites/Extra animations and enemies/Enemy sprites/slimeGreen_walk.png');
    this.load.image('spiderWalk1', 'sprites/Extra animations and enemies/Enemy sprites/spider_walk1.png');
    this.load.image('spiderWalk2', 'sprites/Extra animations and enemies/Enemy sprites/spider_walk2.png');
    
    // Load projectile sprite
    this.load.image('projectile', 'sprites/Base pack/Items/fireball.png');
  }

  create() {
    // Read the level to play from scene start data
    this.currentLevel = this.scene.settings.data?.level ?? 1;
    // A level from the level builder: { id, name, data, fromEditor }
    this.customLevel = this.scene.settings.data?.customLevel ?? null;

    // The scene object is reused when the level starts again: clear flags that timers would have
    // reset, because the timers of the previous run are gone
    this.teleportCooldown = false;
    this.doorHintActive = false;
    this.finishedShowing = false;
    this.levelFinished = false;
    this.isDying = false;
    this.hitFlashEvent = null;
    this.tokensGroup = null;
    this.tokensOverlap = null;

    // Attach shared ProgressManager so LeaderboardManager can access it
    this.progressManager = progressManager;

    // Detect touch devices (phones and tablets, including iPads that report themselves as a Mac)
    this.isMobile = isTouchDevice();
    // The game is drawn at 1600x800 and shrinks to about half that on a phone: enlarge HUD text there
    this.uiScale = this.isMobile ? 1.5 : 1;
    setLandscapeOnly(true);

    // Generate level
    this.levelGeometry = new LevelGeometry();
    
    if (this.customLevel) {
      this.levelBuilder = new CustomLevel(this, this.customLevel.data);
    } else if (this.currentLevel === 1) {
      this.levelBuilder = new FirstLevel(this);
    } else if (this.currentLevel === 2) {
      this.levelBuilder = new SecondLevel(this);
    } else if (this.currentLevel === 3) {
      this.levelBuilder = new ThirdLevel(this);
    } else {
      this.levelBuilder = new RandomLevelBuilder(this);
    }
    
    this.levelBuilder.generateGeometry(this.levelGeometry);
    const levelObjects = this.levelBuilder.build(this.levelGeometry);
    this.platforms = levelObjects.platforms;
    this.door = levelObjects.door;
    this.teleporters = levelObjects.teleporters || [];

    // Challenge state
    this.challengeActive = false;
    this.challengeDoors = [];
    this.hasKey = false;
    this.completedChallenges = 0;
    this.totalChallenges = 0;
    this.keySprite = null;  // Physical key sprite in the level
    this.bossEncounter = new BossEncounter(this, this.levelGeometry.getBossDoor());
    
    // Player lives system
    this.playerLives = 3;
    this.playerMaxLives = 3;
    this.invulnerable = false;
    this.lastHitMonster = null;
    
    // Monsters and projectiles
    this.monsters = [];
    this.projectiles = [];
    this.monsterCannons = [];

    // Create challenge doors and stars
    this.createChallengeDoors();

    // Create progress UI (after challenge doors are created so we know total)
    this.createProgressUI();

    // Create player character (alien sprite)
    const startPos = this.levelGeometry.getPlayerStartPosition();
    this.player = this.physics.add.sprite(startPos.x, startPos.y, 'alienStand');
    this.player.body.setGravityY(800);
    this.player.setScale(0.8); // Adjust size if needed

    // Create animations for the player (only if they don't exist yet)
    if (!this.anims.exists('walk')) {
      this.anims.create({
        key: 'walk',
        frames: [
          { key: 'alienWalk1' },
          { key: 'alienWalk2' }
        ],
        frameRate: 10,
        repeat: -1
      });
    }

    if (!this.anims.exists('idle')) {
      this.anims.create({
        key: 'idle',
        frames: [{ key: 'alienStand' }],
        frameRate: 10
      });
    }

    if (!this.anims.exists('jump')) {
      this.anims.create({
        key: 'jump',
        frames: [{ key: 'alienJump' }],
        frameRate: 10
      });
    }

    // Add collision between player and platforms
    this.physics.add.collider(this.player, this.platforms);

    // Pick up stars
    this.watchTokens();

    // Expand world bounds to allow camera scrolling
    const worldWidth = 3200;
    const worldHeight = 2400;
    this.physics.world.setBounds(0, 0, worldWidth, worldHeight);
    this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
    
    // Setup camera to follow player smoothly
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.setDeadzone(100, 100);

    // Pause button (top left) with the way back to the level menu, then the fullscreen toggle
    // where the browser supports it
    const fsSize = this.uiPx(48);
    addPauseButton(this, 12 + fsSize / 2, 12 + fsSize / 2, fsSize);
    const fsX = 12 + fsSize + 10;
    const fsButton = addFullscreenButton(this, fsX + fsSize / 2, 12 + fsSize / 2, fsSize);
    const textX = (fsButton ? fsX + fsSize : 12 + fsSize) + 14;

    // Add level counter and instructional text (the on-screen buttons speak for themselves on touch)
    // A long level name would run under the stop button in the middle
    const customName = this.customLevel && this.customLevel.name.length > 16
      ? `${this.customLevel.name.slice(0, 15)}…` : this.customLevel?.name;
    const levelTitle = !this.customLevel ? `Level ${this.currentLevel}`
      : `${this.customLevel.maker ? '🌍' : '🛠️'} ${customName}`;
    const helpText = this.isMobile
      ? levelTitle
      : `${levelTitle}\nPijltjestoetsen = bewegen, Spatie = springen, X = schieten`;
    this.text = this.add.text(textX, 12, helpText, {
      fontSize: this.fontPx(24),
      fill: '#ffffff',
      stroke: '#000000',
      strokeThickness: 3
    });
    this.text.setScrollFactor(0).setDepth(101); // Keep text fixed to camera

    // Setup keyboard controls
    this.cursors = this.input.keyboard.createCursorKeys();
    this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.shootKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.X);

    this.moveSpeed = 200;
    this.jumpVelocity = -600;

    // Jump presses from the keyboard and the jump button. The keydown event also catches taps that
    // are released before the next frame, which polling spaceKey.isDown would miss.
    this.jumpInput = new JumpInput(this);
    this.input.keyboard.on('keydown-SPACE', () => this.jumpInput.press());

    // Mobile touch controls
    this.mobileControls = {
      left: false,
      right: false,
      jump: false,
      shoot: false
    };

    // Track active pointers for each button to handle multi-touch properly
    this.activePointers = {
      left: new Set(),
      right: new Set(),
      jump: new Set(),
      shoot: new Set()
    };

    // On-screen buttons by name, filled in by createTouchButton (the scene object is reused on restart)
    this.touchButtons = {};

    if (this.isMobile) {
      this.createMobileButtons();
    }
    
    // Create monsters
    this.createMonsters();
    
    // Create health UI
    this.createHealthUI();
    
    if (this.customLevel) addCustomLevelHud(this);

    // Initialize leaderboard manager and start timer
    this.leaderboardManager = new LeaderboardManager(this);
    this.leaderboardManager.startTimer();
  }

  nextLevel() {
    // Only once, even if the player stays in the door
    if (this.levelFinished) return;
    this.levelFinished = true;
    this.challengeActive = true;  // Disable controls
    this.player.body.setVelocity(0, 0);

    // A self-built level unlocks nothing and has no leaderboard
    if (this.customLevel) {
      showCustomLevelComplete(this);
      return;
    }

    // Unlock the next level in the player's progress
    progressManager.unlockLevel(this.currentLevel + 1);

    // Stop timer and show completion UI for this level
    if (this.leaderboardManager) {
      this.leaderboardManager.stopTimer();
      this.leaderboardManager.showCompletionUI(this.currentLevel);
    }
    return;
    
    /* Original nextLevel code - temporarily disabled
    this.currentLevel++;
    
    // Clean up old objects
    if (this.platforms) {
      this.platforms.clear(true, true);
    }
    if (this.door) {
      this.door.destroy();
    }
    if (this.teleporters) {
      this.teleporters.forEach(t => t.destroy());
      this.teleporters = [];
    }
    if (this.challengeDoors) {
      this.challengeDoors.forEach(cd => cd.destroy());
      this.challengeDoors = [];
    }
    if (this.keySprite) {
      this.keySprite.destroy();
      this.keySprite = null;
    }
    
    // Regenerate level - use RandomLevelBuilder for level 2+
    this.levelGeometry = new LevelGeometry();
    this.levelBuilder = new RandomLevelBuilder(this);
    this.levelBuilder.generateGeometry(this.levelGeometry);
    const levelObjects = this.levelBuilder.build(this.levelGeometry);
    this.platforms = levelObjects.platforms;
    this.door = levelObjects.door;
    this.teleporters = levelObjects.teleporters || [];

    // Create challenge doors for new level (this resets key state)
    this.createChallengeDoors();
    
    // Update progress UI for new level
    this.updateProgressUI();
    
    // Reset player position
    const startPos = this.levelGeometry.getPlayerStartPosition();
    this.player.x = startPos.x;
    this.player.y = startPos.y;
    this.player.body.setVelocity(0, 0);
    
    // Update text
    this.text.setText(this.isMobile ? 
      `Level ${this.currentLevel}\nGebruik de knoppen om te spelen` : 
      `Level ${this.currentLevel}\nPijltjestoetsen om te bewegen, Spatiebalk om te springen`);
    
    // Re-add collision
    this.physics.add.collider(this.player, this.platforms);
    */
  }
  
  /**
   * Show a finished/victory animation
   */
  showFinishedAnimation() {
    // Prevent multiple triggers
    if (this.finishedShowing) return;
    this.finishedShowing = true;
    
    // Freeze player
    this.player.body.setVelocity(0, 0);
    this.challengeActive = true;  // Disable controls
    
    const centerX = this.cameras.main.centerX;
    const centerY = this.cameras.main.centerY;
    
    // Dark overlay
    const overlay = this.add.rectangle(
      centerX, centerY,
      this.cameras.main.width, this.cameras.main.height,
      0x000000, 0
    ).setScrollFactor(0).setDepth(700);
    
    // Fade in overlay
    this.tweens.add({
      targets: overlay,
      alpha: 0.8,
      duration: 500
    });
    
    // Victory elements (start invisible)
    const trophy = this.add.text(centerX, centerY - 80, '🏆', {
      fontSize: '120px'
    }).setOrigin(0.5).setScrollFactor(0).setDepth(701).setAlpha(0).setScale(0);
    
    const title = this.add.text(centerX, centerY + 50, 'Gefeliciteerd!', {
      fontSize: '64px',
      fill: '#ffdd00',
      stroke: '#000000',
      strokeThickness: 6
    }).setOrigin(0.5).setScrollFactor(0).setDepth(701).setAlpha(0);
    
    const subtitle = this.add.text(centerX, centerY + 130, 'Je hebt het level voltooid!', {
      fontSize: '32px',
      fill: '#ffffff',
      stroke: '#000000',
      strokeThickness: 4
    }).setOrigin(0.5).setScrollFactor(0).setDepth(701).setAlpha(0);
    
    // Animate trophy pop-in
    this.time.delayedCall(300, () => {
      this.tweens.add({
        targets: trophy,
        alpha: 1,
        scale: 1,
        duration: 500,
        ease: 'Back.easeOut'
      });
    });
    
    // Animate title
    this.time.delayedCall(600, () => {
      this.tweens.add({
        targets: title,
        alpha: 1,
        duration: 400
      });
    });
    
    // Animate subtitle
    this.time.delayedCall(900, () => {
      this.tweens.add({
        targets: subtitle,
        alpha: 1,
        duration: 400
      });
    });
    
    // Add confetti-like particles
    this.time.delayedCall(400, () => {
      this.createConfetti();
    });
  }
  
  /**
   * Create confetti particle effect
   */
  createConfetti() {
    const colors = ['🎉', '🎊', '⭐', '✨', '🌟'];
    const centerX = this.cameras.main.centerX;
    
    for (let i = 0; i < 20; i++) {
      const emoji = colors[Math.floor(Math.random() * colors.length)];
      const x = centerX + (Math.random() - 0.5) * 600;
      const startY = -50;
      
      const particle = this.add.text(x, startY, emoji, {
        fontSize: `${24 + Math.random() * 24}px`
      }).setScrollFactor(0).setDepth(702);
      
      this.tweens.add({
        targets: particle,
        y: this.cameras.main.height + 50,
        x: x + (Math.random() - 0.5) * 200,
        rotation: Math.random() * 6,
        duration: 2000 + Math.random() * 2000,
        delay: Math.random() * 1000,
        ease: 'Quad.easeIn',
        onComplete: () => particle.destroy()
      });
    }
  }

  update() {
    this.releaseStuckTouchButtons();

    // Update monsters (always, even during challenges)
    for (const monster of this.monsters) {
      monster.update();
      
      // Check monster collision with player (only if not in challenge and not invulnerable)
      if (!this.challengeActive && !this.invulnerable && monster.checkPlayerCollision(this.player)) {
        // Only damage if this is a different monster than last time
        if (this.lastHitMonster !== monster) {
          this.lastHitMonster = monster;
          this.damagePlayer();
        }
      } else if (this.lastHitMonster === monster && !monster.checkPlayerCollision(this.player)) {
        // Reset tracking when no longer touching this monster
        this.lastHitMonster = null;
      }
    }
    
    // Update projectiles (always, even during challenges)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const projectile = this.projectiles[i];
      projectile.update(this.platforms);
      
      // Check collision with monsters
      projectile.checkMonsterCollision(this.monsters);
      
      // Remove inactive projectiles
      if (!projectile.isActive) {
        this.projectiles.splice(i, 1);
      }
    }
    
    // Skip player control when challenge is active
    if (this.challengeActive) {
      return;
    }

    // Standing on a platform. Not touching.down: the overlap checks above (monsters) set that too.
    const onGround = this.player.body.blocked.down;

    // Horizontal movement - keyboard or mobile
    if (this.cursors.left.isDown || this.mobileControls.left) {
      this.player.body.setVelocityX(-this.moveSpeed);
      this.player.setFlipX(true); // Face left
      if (onGround) {
        this.player.anims.play('walk', true);
      }
    } else if (this.cursors.right.isDown || this.mobileControls.right) {
      this.player.body.setVelocityX(this.moveSpeed);
      this.player.setFlipX(false); // Face right
      if (onGround) {
        this.player.anims.play('walk', true);
      }
    } else {
      this.player.body.setVelocityX(0);
      if (onGround) {
        this.player.anims.play('idle', true);
      }
    }

    // Jump - a press just before landing or just after leaving an edge still counts
    const jumpHeld = this.spaceKey.isDown || this.mobileControls.jump;
    if (this.jumpInput.update(this.player.body, jumpHeld)) {
      this.player.body.setVelocityY(this.jumpVelocity);
      this.player.anims.play('jump', true);
    }

    // Play jump animation when in air
    if (!onGround && this.player.anims.currentAnim?.key !== 'jump') {
      this.player.anims.play('jump', true);
    }
    
    // Handle shooting - keyboard or mobile
    if (Phaser.Input.Keyboard.JustDown(this.shootKey) || this.mobileControls.shoot) {
      this.shootProjectile();
      this.mobileControls.shoot = false; // Reset to prevent continuous fire
    }

    // Check for door collision - only proceed if player has key
    if (this.door && this.physics.overlap(this.player, this.door)) {
      if (this.hasKey) {
        this.nextLevel();
      } else {
        // Show hint that key is needed
        this.showDoorLockedHint();
      }
    }

    // Check for key pickup
    if (this.keySprite && this.physics.overlap(this.player, this.keySprite)) {
      this.collectKey();
    }

    // Check for challenge door collision
    for (const challengeDoor of this.challengeDoors) {
      if (challengeDoor.checkOverlap(this.player)) {
        break;  // Only one challenge at a time
      }
    }

    // Boss door and boss fight
    this.bossEncounter.update();

    // Check for teleporter collision - one-way only from 'from' to 'to'
    if (this.teleporters && this.teleporters.length >= 2) {
      const fromTeleporter = this.teleporters.find(t => t.teleporterType === 'from');
      const toTeleporter = this.teleporters.find(t => t.teleporterType === 'to');
      
      if (fromTeleporter && toTeleporter && this.physics.overlap(this.player, fromTeleporter)) {
        if (!this.teleportCooldown) {
          this.player.x = toTeleporter.x;
          this.player.y = toTeleporter.y - 50;
          this.player.body.setVelocity(0, 0);
          this.teleportCooldown = true;
          this.time.delayedCall(1000, () => { this.teleportCooldown = false; });
        }
      }
    }

    // Keep player within horizontal world bounds
    const worldWidth = 3200;
    if (this.player.x < 0) {
      this.player.x = 0;
      this.player.body.setVelocityX(0);
    } else if (this.player.x > worldWidth) {
      this.player.x = worldWidth;
      this.player.body.setVelocityX(0);
    }
  }

  /**
   * HUD size in game pixels, enlarged on touch devices where the canvas is shown at about half size
   */
  uiPx(size) {
    return Math.round(size * this.uiScale);
  }

  fontPx(size) {
    return `${this.uiPx(size)}px`;
  }

  /**
   * Maakt challenge deuren aan op basis van level geometry
   */
  createChallengeDoors() {
    const challengeDoorData = this.levelGeometry.getChallengeDoors();
    const tokenData = this.levelGeometry.getTokens ? this.levelGeometry.getTokens() : [];
    
    this.totalChallenges = challengeDoorData.length + tokenData.length + this.bossEncounter.challengeCount();
    this.completedChallenges = 0;
    this.hasKey = false;
    
    for (const doorData of challengeDoorData) {
      let challenge;
      
      if (doorData.challengeType === 'quiz') {
        // Maak Question objecten van de data
        const questions = doorData.challengeData.questions.map(qData => {
          switch (qData.type) {
            case 'multipleChoice':
              return new MultipleChoiceQuestion({
                question: qData.question,
                options: qData.options,
                correctIndex: qData.correctIndex
              });
            case 'calculation':
              return new CalculationQuestion({
                question: qData.question,
                answer: qData.answer
              });
            case 'clock':
              return new ClockQuestion({
                hours: qData.hours,
                minutes: qData.minutes
              });
            case 'spelling':
              return new SpellingQuestion({
                image: qData.image,
                answer: qData.answer,
                hint: qData.hint
              });
            default:
              console.warn(`Onbekend vraagtype: ${qData.type}`);
              return null;
          }
        }).filter(q => q !== null);

        challenge = new QuizChallenge(this, questions);
      }
      
      if (challenge) {
        const challengeDoor = new ChallengeDoor(this, doorData.x, doorData.y, challenge);
        
        // Add callback for when challenge is completed
        const originalCallback = challenge.onCompleteCallback;
        challenge.onCompleteCallback = () => {
          if (originalCallback) originalCallback();
          this.onChallengeCompleted();
          this.bossEncounter.checkUnlock();
        };
        
        challengeDoor.create();
        this.challengeDoors.push(challengeDoor);
      }
    }
    
    // Create tokens (stars), replacing those of a previous try
    this.destroyTokens();
    this.tokensGroup = this.physics.add.group({ allowGravity: false, immovable: true });
    for (const star of tokenData) {
      const token = this.tokensGroup.create(star.x, star.y, 'star');
      this.tweens.add({
        targets: token,
        y: token.y - 15,
        duration: 1000,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }

    // If no challenges and no tokens, player starts with key
    if (this.totalChallenges === 0) {
      this.hasKey = true;
    }
  }

  /**
   * Let the player pick up the stars in tokensGroup. Call again whenever the group is replaced:
   * an overlap only watches the group it was made with.
   */
  watchTokens() {
    if (this.tokensOverlap) this.tokensOverlap.destroy();
    this.tokensOverlap = this.physics.add.overlap(this.player, this.tokensGroup, this.collectToken, null, this);
  }

  destroyTokens() {
    if (this.tokensOverlap) {
      this.tokensOverlap.destroy();
      this.tokensOverlap = null;
    }
    if (this.tokensGroup) {
      this.tweens.killTweensOf(this.tokensGroup.getChildren());
      this.tokensGroup.destroy(true);
      this.tokensGroup = null;
    }
  }

  /**
   * Create the progress UI showing challenges completed and key status
   */
  createProgressUI() {
    const padding = 15;
    const x = this.cameras.main.width - padding;
    const y = padding + 10;  // Moved down a bit
    
    // Challenge progress text (right-aligned)
    this.progressText = this.add.text(x, y, '', {
      fontSize: this.fontPx(20),
      fill: '#ffffff',
      align: 'right',
      stroke: '#000000',
      strokeThickness: 3
    }).setScrollFactor(0).setDepth(101).setOrigin(1, 0);
    
    // Key status text (right-aligned, below progress)
    this.keyStatusText = this.add.text(x, y + this.uiPx(28), '', {
      fontSize: this.fontPx(22),
      fill: '#ffdd00',
      align: 'right',
      stroke: '#000000',
      strokeThickness: 3
    }).setScrollFactor(0).setDepth(101).setOrigin(1, 0);
    
    this.updateProgressUI();
  }
  
  /**
   * Update the progress UI display
   */
  updateProgressUI() {
    if (this.progressText) {
      if (this.totalChallenges > 0) {
        this.progressText.setText(`⭐ ${this.completedChallenges} / ${this.totalChallenges}`);
      } else {
        this.progressText.setText('Geen uitdagingen');
      }
    }
    
    if (this.keyStatusText) {
      if (this.hasKey) {
        this.keyStatusText.setText('🔑 Sleutel!');
        this.keyStatusText.setFill('#44ff44');
      } else if (this.keySprite) {
        // Key has spawned but not collected yet
        this.keyStatusText.setText('🔑 Zoek de sleutel!');
        this.keyStatusText.setFill('#ffdd00');
      } else {
        this.keyStatusText.setText('🔒 Nodig: sleutel');
        this.keyStatusText.setFill('#ff6666');
      }
    }
  }
  
  collectToken(player, token) {
    if (!token.active) return;  // already picked up
    this.tweens.killTweensOf(token);
    token.disableBody(true, true);
    
    // Add small visual effect
    const scoreText = this.add.text(token.x, token.y - 20, '+1', {
      fontSize: '20px',
      fill: '#ffff00',
      stroke: '#000000',
      strokeThickness: 3
    });
    
    this.tweens.add({
      targets: scoreText,
      y: scoreText.y - 30,
      alpha: 0,
      duration: 800,
      onComplete: () => scoreText.destroy()
    });

    this.onChallengeCompleted();
  }

  /**
   * Called when a challenge is completed
   */
  onChallengeCompleted() {
    this.completedChallenges++;
    
    // Check if all challenges are done - spawn key in level
    if (this.completedChallenges >= this.totalChallenges && !this.keySprite && !this.hasKey) {
      this.spawnKey();
    }
    
    this.updateProgressUI();
  }
  
  /**
   * Spawn the key sprite in the level
   */
  spawnKey() {
    const keyPos = this.levelGeometry.getKeyPosition();
    const keyX = keyPos.x;
    const keyY = keyPos.y;
    
    // Create key sprite
    this.keySprite = this.physics.add.sprite(keyX, keyY, 'keyYellow');
    this.keySprite.body.setAllowGravity(false);
    this.keySprite.setDepth(50);
    
    // Add floating animation
    this.tweens.add({
      targets: this.keySprite,
      y: keyY - 15,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    
    // Add glow/scale pulse
    this.tweens.add({
      targets: this.keySprite,
      scale: 1.2,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    
    // Show message that key appeared
    this.showKeySpawned();
  }
  
  /**
   * Collect the key when player touches it
   */
  collectKey() {
    if (!this.keySprite) return;
    
    // Destroy key sprite
    this.keySprite.destroy();
    this.keySprite = null;
    
    // Give player the key
    this.hasKey = true;
    this.updateProgressUI();
    
    // Show obtained message
    this.showKeyObtained();
  }
  
  /**
   * Show message that key has appeared in the level
   */
  showKeySpawned() {
    const centerX = this.cameras.main.centerX;
    const centerY = this.cameras.main.centerY - 100;
    
    const text = this.add.text(centerX, centerY, '🔑 Een sleutel is verschenen!\nZoek en pak de sleutel!', {
      fontSize: this.fontPx(26),
      fill: '#ffdd00',
      backgroundColor: '#000000aa',
      padding: { x: 20, y: 15 },
      align: 'center',
      stroke: '#000000',
      strokeThickness: 2
    }).setOrigin(0.5).setScrollFactor(0).setDepth(600);
    
    // Fade out after 2.5 seconds
    this.tweens.add({
      targets: text,
      alpha: 0,
      duration: 500,
      delay: 2000,
      onComplete: () => text.destroy()
    });
  }
  
  /**
   * Show key obtained animation/message
   */
  showKeyObtained() {
    const centerX = this.cameras.main.centerX;
    const centerY = this.cameras.main.centerY;
    
    // Key obtained popup
    const popup = this.add.rectangle(centerX, centerY, this.uiPx(350), this.uiPx(150), 0x225522, 0.95)
      .setScrollFactor(0)
      .setDepth(600);
    
    const border = this.add.rectangle(centerX, centerY, this.uiPx(350) + 4, this.uiPx(150) + 4, 0x44ff44, 1)
      .setScrollFactor(0)
      .setDepth(599);
    
    const keyIcon = this.add.text(centerX, centerY - this.uiPx(25), '🔑', {
      fontSize: this.fontPx(48)
    }).setOrigin(0.5).setScrollFactor(0).setDepth(601);
    
    const text = this.add.text(centerX, centerY + this.uiPx(30), 'Sleutel verkregen!\nGa naar de deur!', {
      fontSize: this.fontPx(24),
      fill: '#ffffff',
      align: 'center'
    }).setOrigin(0.5).setScrollFactor(0).setDepth(601);
    
    // Auto-dismiss after 2 seconds
    this.time.delayedCall(2000, () => {
      popup.destroy();
      border.destroy();
      keyIcon.destroy();
      text.destroy();
    });
  }
  
  /**
   * Show hint that door is locked
   */
  showDoorLockedHint() {
    // Only show if not already showing
    if (this.doorHintActive) return;
    this.doorHintActive = true;
    
    const centerX = this.cameras.main.centerX;
    const centerY = this.cameras.main.centerY - 100;
    
    const hint = this.add.text(centerX, centerY, '🔒 Voltooi alle uitdagingen voor de sleutel!', {
      fontSize: this.fontPx(24),
      align: 'center',
      wordWrap: { width: this.cameras.main.width - 100 },
      fill: '#ff6666',
      backgroundColor: '#000000aa',
      padding: { x: 15, y: 10 }
    }).setOrigin(0.5).setScrollFactor(0).setDepth(600);
    
    // Fade out and remove after 1.5 seconds
    this.tweens.add({
      targets: hint,
      alpha: 0,
      duration: 500,
      delay: 1000,
      onComplete: () => {
        hint.destroy();
        this.doorHintActive = false;
      }
    });
  }

  /**
   * On-screen controls: left, right and shoot in a row bottom left, jump bottom right.
   */
  createMobileButtons() {
    const gameWidth = this.scale.width;
    const gameHeight = this.scale.height;
    const margin = 28;
    const gap = 24;
    const moveSize = 150;
    const jumpSize = 170;

    // Bottom left: left, right and shoot next to each other
    const moveY = gameHeight - margin - moveSize / 2;
    const leftX = margin + moveSize / 2;
    const rightX = leftX + moveSize + gap;
    const shootX = rightX + moveSize + gap;
    this.createTouchButton('left', leftX, moveY, moveSize, 0x444444, (g, r) => this.drawArrow(g, r, -1, 0));
    this.createTouchButton('right', rightX, moveY, moveSize, 0x444444, (g, r) => this.drawArrow(g, r, 1, 0));
    this.createTouchButton('shoot', shootX, moveY, moveSize, 0xcc4422, null, 'projectile');

    // Bottom right: big jump button in the corner
    const jumpX = gameWidth - margin - jumpSize / 2;
    const jumpY = gameHeight - margin - jumpSize / 2;
    this.createTouchButton('jump', jumpX, jumpY, jumpSize, 0x2266aa, (g, r) => this.drawArrow(g, r, 0, -1));
  }

  /** Filled triangle pointing in direction (dx, dy), centred on the button. */
  drawArrow(graphics, radius, dx, dy) {
    const tip = radius * 0.45;
    const back = radius * 0.25;
    const half = radius * 0.38;
    graphics.fillStyle(0xffffff, 0.95);
    graphics.fillTriangle(
      dx * tip, dy * tip,
      -dx * back - dy * half, -dy * back - dx * half,
      -dx * back + dy * half, -dy * back + dx * half
    );
  }

  /**
   * A round touch button. The hit area is larger than the circle so near misses still count,
   * and left/right react when a thumb slides onto them.
   * @param {'left'|'right'|'jump'|'shoot'} name
   * @param {function|null} drawIcon - (graphics, radius) => void, drawn around (0, 0)
   * @param {string} [iconTexture] - texture key to use as icon instead
   */
  createTouchButton(name, x, y, size, color, drawIcon, iconTexture) {
    const radius = size / 2;
    const idleAlpha = 0.45;
    const pressedAlpha = 0.85;

    const bg = this.add.circle(x, y, radius, color, idleAlpha)
      .setStrokeStyle(4, 0xffffff, 0.6)
      .setScrollFactor(0)
      .setDepth(300);

    let icon;
    if (iconTexture) {
      icon = this.add.image(x, y, iconTexture).setScrollFactor(0).setDepth(301);
      icon.setScale((size * 0.55) / Math.max(icon.width, icon.height));
    } else {
      icon = this.add.graphics({ x, y }).setScrollFactor(0).setDepth(301);
      drawIcon(icon, radius);
    }
    const iconScale = icon.scale;

    const hitArea = this.add.zone(x, y, size * 1.15, size * 1.3)
      .setScrollFactor(0)
      .setDepth(302)
      .setInteractive();

    const pointers = this.activePointers[name];
    const controls = this.mobileControls;
    const setPressed = (pressed) => {
      bg.setFillStyle(color, pressed ? pressedAlpha : idleAlpha);
      bg.setScale(pressed ? 0.93 : 1);
      icon.setScale(iconScale * (pressed ? 0.93 : 1));
    };

    const press = (pointer) => {
      if (pointers.has(pointer.id)) return;
      pointers.add(pointer.id);
      if (name === 'jump') {
        controls.jump = true;
        this.jumpInput.press();
      } else {
        controls[name] = true;           // shoot is reset once a projectile is fired
      }
      setPressed(true);
    };
    const release = (pointer) => {
      if (!pointers.delete(pointer.id)) return;
      if (pointers.size === 0) {
        if (name !== 'shoot') controls[name] = false;
        setPressed(false);
      }
    };

    hitArea.on('pointerdown', press);
    // Sliding a thumb from one arrow to the other switches direction without lifting it
    if (name === 'left' || name === 'right') {
      hitArea.on('pointerover', (pointer) => { if (pointer.isDown) press(pointer); });
    }
    hitArea.on('pointerup', release);
    hitArea.on('pointerout', release);
    hitArea.on('pointerupoutside', release);

    this.touchButtons[name] = { release };
  }

  /**
   * Release touch buttons whose finger is gone without Phaser telling the button, e.g. when the
   * finger was lifted on top of the quiz overlay. Prevents the player from walking on by itself.
   */
  releaseStuckTouchButtons() {
    const pointers = this.input.manager.pointers;
    for (const [name, button] of Object.entries(this.touchButtons)) {
      for (const id of [...this.activePointers[name]]) {
        const pointer = pointers.find(p => p.id === id);
        if (!pointer || !pointer.isDown) button.release(pointer || { id });
      }
    }
  }

  /**
   * Create monsters from level geometry
   */
  createMonsters() {
    const monsterData = this.levelGeometry.getMonsters();
    this.monsters = [];
    
    for (const data of monsterData) {
      let monster;
      if (data.type === 'slime') {
        monster = new SlimeMonster(this, data.x, data.y, data.platformWidth);
      } else if (data.type === 'spider') {
        monster = new SpiderMonster(this, data.x, data.y, data.platformWidth);
      }
      
      if (monster) {
        // Custom levels say exactly which blocks a monster walks on
        if (data.patrol) monster.setPatrol(data.patrol.minX, data.patrol.maxX);
        monster.create();
        this.monsters.push(monster);
        
        // Add collision with platforms
        this.physics.add.collider(monster.sprite, this.platforms);
      }
    }

    // Cannons that fire more monsters into the level (also restarts them on a level restart)
    this.monsterCannons.forEach(c => c.destroy());
    this.monsterCannons = this.levelGeometry.getMonsterCannons()
      .map(data => new MonsterCannon(this, data).create());
  }
  
  /**
   * Create health UI showing player lives
   */
  createHealthUI() {
    this.heartIcons = [];
    const spacing = this.uiPx(45);
    const startX = this.cameras.main.width - (this.playerMaxLives * spacing) - 10;
    const startY = 25 + this.uiPx(28) + this.uiPx(40);  // below the key status
    
    for (let i = 0; i < this.playerMaxLives; i++) {
      const heart = this.add.text(startX + (i * spacing), startY, '❤️', {
        fontSize: this.fontPx(32)
      });
      heart.setScrollFactor(0);
      heart.setDepth(200);
      this.heartIcons.push(heart);
    }
    
    this.updateHealthUI();
  }
  
  /**
   * Update health UI to reflect current lives
   */
  updateHealthUI() {
    for (let i = 0; i < this.heartIcons.length; i++) {
      if (i < this.playerLives) {
        this.heartIcons[i].setAlpha(1);
      } else {
        this.heartIcons[i].setAlpha(0.2);
      }
    }
  }
  
  /**
   * Shoot a projectile from player position
   */
  shootProjectile() {
    const direction = this.player.flipX ? -1 : 1;
    const offsetX = direction * 30; // Spawn bullet in front of player
    
    const projectile = new Projectile(
      this,
      this.player.x + offsetX,
      this.player.y,
      direction
    );
    projectile.create();
    this.projectiles.push(projectile);
  }
  
  /**
   * Player takes damage
   */
  damagePlayer() {
    // In the boss fight the fight has lives of its own
    if (this.bossEncounter.handlePlayerDamage()) return;
    if (this.invulnerable || this.isDying) return;

    this.playerLives--;
    this.updateHealthUI();

    // Flash red
    this.player.setTint(0xff0000);

    if (this.playerLives <= 0) {
      // Game over - freeze the player so no second monster or quiz door can get in the way, then
      // restart the level
      this.isDying = true;
      this.challengeActive = true;
      this.player.body.setVelocity(0, 0);
      this.player.anims.play('idle', true);
      this.time.delayedCall(500, () => {
        this.restartLevel();
      });
    } else {
      // Invulnerability frames
      this.invulnerable = true;

      // Flash effect
      this.stopHitFlash();
      this.hitFlashEvent = this.time.addEvent({
        delay: 100,
        repeat: 15,
        callback: () => {
          this.player.alpha = this.player.alpha === 1 ? 0.5 : 1;
        }
      });

      this.time.delayedCall(1500, () => {
        if (this.isDying) return;  // restartLevel resets the player
        this.invulnerable = false;
        // Stop the flashing first: a flash after this point left the player half transparent
        this.stopHitFlash();
        this.player.clearTint();
        this.player.alpha = 1;
        // Don't reset lastHitMonster here - it will reset when player stops touching the monster
      });
    }
  }

  stopHitFlash() {
    if (this.hitFlashEvent) {
      this.hitFlashEvent.remove(false);
      this.hitFlashEvent = null;
    }
  }
  
  /**
   * Restart the entire game from level 1 - complete reset
   */
  restartFromBeginning() {
    // Reset to level 1
    this.currentLevel = 1;
    
    // Restart the timer
    if (this.leaderboardManager) {
      this.leaderboardManager.startTimer();
    }
    
    // Call the existing restart logic
    this.restartLevel();
  }
  
  /**
   * Restart the current level - reset all progress
   */
  restartLevel() {
    // Freeze player during restart
    this.player.body.setVelocity(0, 0);
    this.challengeActive = true;
    
    // Clean up challenge doors
    if (this.challengeDoors) {
      this.challengeDoors.forEach(cd => cd.destroy());
      this.challengeDoors = [];
    }

    // Destroy key sprite if it exists
    if (this.keySprite) {
      this.keySprite.destroy();
      this.keySprite = null;
    }
    
    // Clean up monsters
    if (this.monsters) {
      this.monsters.forEach(m => m.destroy());
      this.monsters = [];
    }
    
    // Clean up projectiles
    if (this.projectiles) {
      this.projectiles.forEach(p => p.destroy());
      this.projectiles = [];
    }
    
    // Reset player state
    this.playerLives = this.playerMaxLives;
    this.invulnerable = false;
    this.isDying = false;
    this.lastHitMonster = null;
    this.stopHitFlash();
    this.player.clearTint();
    this.player.alpha = 1;
    // A quiz turns gravity off while it is open; without it the player floats and cannot jump
    this.player.body.setAllowGravity(true);
    this.jumpInput.reset();

    // Remove the boss door; it appears again after the challenge doors
    this.bossEncounter.reset();

    // Recreate challenge doors (fresh Challenge instances) and stars
    this.createChallengeDoors();
    this.watchTokens();

    // Recreate monsters
    this.createMonsters();
    
    // Reset player position
    const startPos = this.levelGeometry.getPlayerStartPosition();
    this.player.x = startPos.x;
    this.player.y = startPos.y;
    this.player.body.setVelocity(0, 0);
    this.player.anims.play('idle', true);
    
    // Re-enable controls
    this.challengeActive = false;
    
    // Update UI
    this.updateProgressUI();
    this.updateHealthUI();
  }
}

const config = {
  type: Phaser.AUTO,
  backgroundColor: '#222222',
  // The game lives at /jansworld/; asset paths like 'sprites/...' are relative to the site root
  loader: { baseURL: import.meta.env.BASE_URL },
  scene: [LoginScene, LevelSelectScene, GameScene, MyLevelsScene, EditorScene],
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 0 },
      debug: false
    }
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 1600,
    height: 800,
    // #game fills the screen inside the safe area (notch, home indicator), see jansworld/index.html
    parent: 'game',
    expandParent: false,
    // Fullscreen the whole page so the HTML overlays (quiz, leaderboard) stay visible
    fullscreenTarget: document.documentElement
  },
  input: {
    activePointers: 4 // Up to 4 simultaneous touch points (move, jump and shoot at once)
  }
};

const game = new Phaser.Game(config);

// Phaser handles the orientation event before the page has its new size, which can leave the
// canvas sized for the previous orientation. Refresh once the new layout has settled.
const refreshScale = () => requestAnimationFrame(() => {
  game.scale.getParentBounds();
  game.scale.refresh();
});
window.addEventListener('resize', refreshScale);
window.addEventListener('orientationchange', refreshScale);
if (screen.orientation && screen.orientation.addEventListener) {
  screen.orientation.addEventListener('change', refreshScale);
}

// Keep the phone in landscape while in fullscreen (Android; ignored where not supported)
game.scale.on(Phaser.Scale.Events.ENTER_FULLSCREEN, () => {
  if (screen.orientation && screen.orientation.lock) {
    screen.orientation.lock('landscape').catch(() => {});
  }
});

