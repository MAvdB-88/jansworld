import Phaser from 'phaser';
import { h, isTouchDevice, setLandscapeOnly } from '../ui/dom.js';
import {
  TILE, COLS, ROWS, FLOOR_ROW, ITEM_TYPES, MAX_ITEMS, WORLD_TOP, WORLD_BOTTOM, WORLD_RIGHT,
  cellAt, cellCenter, cellTopLeft, playProblems
} from './levelFormat.js';
import { getDraft, startNewDraft, persist, clearDraft } from './draft.js';
import { saveLevel } from './customLevelApi.js';
import { openQuizEditor } from './QuizEditor.js';
import { openDialog, askLevelName } from './dialog.js';
import './editor.css';

/** Images the builder shows; the same files the game uses */
const TEXTURES = {
  alienStand: 'sprites/Extra animations and enemies/Alien sprites/alienBeige_stand.png',
  platform: 'sprites/Base pack/Tiles/grassMid.png',
  doorClosed: 'sprites/Base pack/Tiles/door_closedMid.png',
  doorTop: 'sprites/Base pack/Tiles/door_closedTop.png',
  teleporter: 'sprites/Base pack/Items/switchMid.png',
  keyYellow: 'sprites/Base pack/Items/keyYellow.png',
  star: 'sprites/Base pack/Items/star.png',
  slimeWalk1: 'sprites/Extra animations and enemies/Enemy sprites/slimeGreen.png',
  spiderWalk1: 'sprites/Extra animations and enemies/Enemy sprites/spider_walk1.png',
  projectile: 'sprites/Base pack/Items/fireball.png'
};

/** The toolbar, left to right. hint: what the tool does, in words for a child. */
const TOOLS = [
  { id: 'block', texture: 'platform', label: 'Blok',
    hint: 'Tik in het veld om een blok gras neer te zetten. Sleep met je vinger om een heel pad te tekenen.' },
  { id: 'gum', emoji: '🧽', label: 'Gum',
    hint: 'Tik op iets om het weg te halen. Sleep om veel tegelijk weg te gummen.' },
  { id: 'hand', emoji: '✋', label: 'Schuiven',
    hint: 'Sleep het veld om naar een ander stuk van je level te kijken. Met twee vingers kun je altijd schuiven.' },
  { id: 'start', texture: 'alienStand', label: 'Start',
    hint: 'Tik waar je poppetje moet beginnen. Er is maar één start: tik ergens anders om hem te verplaatsen.' },
  { id: 'exit', texture: 'doorClosed', label: 'Uitgang',
    hint: 'Tik waar de uitgang komt. Met de sleutel loop je hier naar binnen en dan heb je gewonnen!' },
  { id: 'star', texture: 'star', label: 'Ster',
    hint: 'Tik om sterren neer te zetten. De speler moet alle sterren pakken om de sleutel te krijgen.' },
  { id: 'slime', texture: 'slimeWalk1', label: 'Slijm',
    hint: 'Een slijm loopt heen en weer over de blokken eronder. Met een vuurbal schiet je hem weg.' },
  { id: 'spider', texture: 'spiderWalk1', label: 'Spin', tint: 'spider',
    hint: 'Een spin loopt heen en weer en kan NIET dood. De speler moet eroverheen springen!' },
  { id: 'quiz', texture: 'doorClosed', label: 'Quizdeur', badge: '❓', tint: 'quiz',
    hint: 'Tik om een quizdeur neer te zetten en bedenk de vragen. Tik er nog een keer op om de vragen te veranderen.' },
  { id: 'key', texture: 'keyYellow', label: 'Sleutel',
    hint: 'Hier verschijnt de sleutel als alle sterren, quizdeuren en de baas klaar zijn. Geen sleutel neergezet? Dan komt hij bij de uitgang.' },
  { id: 'tpIn', texture: 'teleporter', label: 'Teleport in', badge: 'IN',
    hint: 'Loop je hierin, dan flits je naar "Teleport uit". Zet ze allebei neer!' },
  { id: 'tpOut', texture: 'teleporter', label: 'Teleport uit', badge: 'UIT',
    hint: 'Hier kom je uit als je in "Teleport in" loopt.' },
  { id: 'boss', texture: 'doorClosed', label: 'Baas', badge: '👾', tint: 'boss',
    hint: 'Achter deze deur wacht de reuzenslijm! De deur verschijnt als alle quizdeuren klaar zijn en gaat open als alle sterren gepakt zijn.' }
];

const ZOOMS = [0.3, 0.4, 0.55, 0.75, 1];
const TAP_SLOP = 12;          // pixels a finger may move and still count as a tap
const UNDO_LIMIT = 60;
const HELP_SEEN_KEY = 'jansworld_editor_help_seen';

const QUIZ_TINT = 0x44aaff;
const BOSS_TINT = 0xcc44ff;
const SPIDER_TINT = 0x8800ff;

/**
 * The level builder: a grid over the level world where a child taps to place blocks, stars,
 * monsters, doors and more. Toolbars are HTML on top of the canvas; the level itself is drawn
 * with the game's own sprites, so it looks like it will in the game.
 */
export class EditorScene extends Phaser.Scene {
  constructor() {
    super({ key: 'EditorScene' });
  }

  preload() {
    for (const [key, path] of Object.entries(TEXTURES)) {
      if (!this.textures.exists(key)) this.load.image(key, path);
    }
  }

  create() {
    setLandscapeOnly(true);
    this.draft = getDraft() || startNewDraft();
    this.items = new Map();      // "c,r" -> item
    this.visuals = new Map();    // "c,r" -> game objects drawn for that item
    this.undoStack = [];
    this.tool = 'block';
    this.gesture = null;
    this.zoomIndex = 2;
    this.dom = [];

    this.drawWorld();
    for (const item of this.draft.data.items) this.addItem(item, false);

    this.highlight = this.add.rectangle(0, 0, TILE, TILE)
      .setStrokeStyle(4, 0xffdd00, 0.9).setDepth(20).setVisible(false);

    const camera = this.cameras.main;
    camera.setBackgroundColor('#15151f');
    camera.setBounds(-TILE * 3, WORLD_TOP - TILE * 4, WORLD_RIGHT + TILE * 6, WORLD_BOTTOM - WORLD_TOP + TILE * 8);
    camera.setZoom(ZOOMS[this.zoomIndex]);
    const start = [...this.items.values()].find(i => i.t === 'start');
    const focus = start ? cellCenter(start.c, start.r) : { x: WORLD_RIGHT / 2, y: WORLD_BOTTOM - 400 };
    camera.centerOn(focus.x + 300, focus.y - 150);

    this.buildHtml();
    this.setTool('block');
    this.setupInput();

    this.events.once('shutdown', () => {
      this.dom.forEach(el => el.remove());
      this.dom = [];
    });

    let helpSeen = false;
    try { helpSeen = localStorage.getItem(HELP_SEEN_KEY) === '1'; } catch { /* ignore */ }
    if (!helpSeen) {
      this.showHelp();
      try { localStorage.setItem(HELP_SEEN_KEY, '1'); } catch { /* ignore */ }
    }
  }

  // ---------------------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------------------

  drawWorld() {
    // The area of the level, a little lighter than the space around it
    this.add.rectangle(0, WORLD_TOP, WORLD_RIGHT, WORLD_BOTTOM - WORLD_TOP, 0x22223a)
      .setOrigin(0, 0).setDepth(-10);

    const grid = this.add.graphics().setDepth(-5);
    grid.lineStyle(2, 0xffffff, 0.1);
    for (let c = 0; c <= COLS; c++) {
      grid.lineBetween(c * TILE, WORLD_TOP, c * TILE, WORLD_TOP + ROWS * TILE);
    }
    for (let r = 0; r <= ROWS; r++) {
      const y = cellTopLeft(0, r).y;
      grid.lineBetween(0, y, WORLD_RIGHT, y);
    }
    grid.lineStyle(4, 0xffffff, 0.35);
    grid.strokeRect(0, WORLD_TOP, WORLD_RIGHT, WORLD_BOTTOM - WORLD_TOP);

    // The floor every level has; it cannot be changed
    for (let c = 0; c < COLS; c++) {
      const pos = cellCenter(c, FLOOR_ROW);
      this.add.image(pos.x, pos.y, 'platform').setDisplaySize(TILE, TILE).setDepth(1);
    }
  }

  /** Draw one item; returns the game objects so they can be removed again */
  drawItem(item) {
    const { x, y } = cellCenter(item.c, item.r);
    const objs = [];
    const img = (key, ix, iy, scale = 1) => {
      const o = this.add.image(ix, iy, key).setScale(scale).setDepth(item.t === 'block' ? 1 : 3);
      objs.push(o);
      return o;
    };
    const label = (text, ly, color, size = 26) => {
      objs.push(this.add.text(x, ly, text, {
        fontSize: `${size}px`, fill: color, fontStyle: 'bold', stroke: '#000000', strokeThickness: 4
      }).setOrigin(0.5).setDepth(6));
    };
    const door = (tint) => {
      const top = img('doorTop', x, y - TILE);
      const bottom = img('doorClosed', x, y);
      if (tint) { top.setTint(tint); bottom.setTint(tint); }
    };

    switch (item.t) {
      case 'block':
        img('platform', x, y).setDisplaySize(TILE, TILE);
        break;
      case 'start':
        img('alienStand', x, y - 5, 0.8);
        label('START', y - 60, '#88ff88');
        break;
      case 'exit':
        door(null);
        label('UITGANG', y - TILE - 55, '#ffffff');
        break;
      case 'star':
        img('star', x, y, 0.9);
        break;
      case 'slime':
        img('slimeWalk1', x, y + 10, 0.8);
        break;
      case 'spider':
        img('spiderWalk1', x, y + 5, 0.8).setTint(SPIDER_TINT);
        break;
      case 'quiz':
        door(QUIZ_TINT);
        label(`❓ ${item.questions?.length || 0}`, y - TILE - 55, '#44aaff', 30);
        break;
      case 'key':
        img('keyYellow', x, y, 0.9);
        label('SLEUTEL', y - 45, '#ffdd00', 20);
        break;
      case 'tpIn':
        img('teleporter', x, y);
        label('IN', y - 45, '#ff8800');
        break;
      case 'tpOut':
        img('teleporter', x, y);
        label('UIT', y - 45, '#00ff00');
        break;
      case 'boss':
        door(BOSS_TINT);
        label('👾 BAAS', y - TILE - 55, '#dd88ff', 30);
        break;
    }
    return objs;
  }

  // ---------------------------------------------------------------------------
  // The level data
  // ---------------------------------------------------------------------------

  addItem(item, save = true) {
    const key = `${item.c},${item.r}`;
    this.removeAt(item.c, item.r, false);
    this.items.set(key, item);
    this.visuals.set(key, this.drawItem(item));
    if (save) this.changed();
  }

  removeAt(c, r, save = true) {
    const key = `${c},${r}`;
    if (!this.items.has(key)) return false;
    this.items.delete(key);
    (this.visuals.get(key) || []).forEach(o => o.destroy());
    this.visuals.delete(key);
    if (save) this.changed();
    return true;
  }

  redraw(item) {
    const key = `${item.c},${item.r}`;
    (this.visuals.get(key) || []).forEach(o => o.destroy());
    this.visuals.set(key, this.drawItem(item));
  }

  /** The item in a cell, or the door whose top half is in that cell */
  itemAt(c, r) {
    const here = this.items.get(`${c},${r}`);
    if (here) return here;
    const below = this.items.get(`${c},${r + 1}`);
    return below && ITEM_TYPES[below.t].door ? below : null;
  }

  findType(t) {
    for (const item of this.items.values()) if (item.t === t) return item;
    return null;
  }

  snapshot() {
    return JSON.stringify([...this.items.values()]);
  }

  /** Remember the level before a change so ↩️ can bring it back */
  pushUndo(before) {
    if (before === this.snapshot()) return;
    this.undoStack.push(before);
    if (this.undoStack.length > UNDO_LIMIT) this.undoStack.shift();
    this.updateButtons();
  }

  undo() {
    const before = this.undoStack.pop();
    if (!before) {
      this.toast('Er is niets meer om terug te doen.');
      return;
    }
    [...this.items.values()].forEach(i => this.removeAt(i.c, i.r, false));
    JSON.parse(before).forEach(i => this.addItem(i, false));
    this.changed();
  }

  /** Store the draft after every change */
  changed() {
    this.draft.data = { v: 1, items: [...this.items.values()] };
    this.draft.dirty = true;
    persist();
    this.updateButtons();
  }

  // ---------------------------------------------------------------------------
  // Placing things
  // ---------------------------------------------------------------------------

  /**
   * Use the current tool on a cell.
   * @param {boolean} painting - part of a drag: stay quiet about cells that cannot be changed
   */
  applyTool(c, r, painting = false) {
    const tool = this.tool;
    const existing = this.itemAt(c, r);

    if (tool === 'gum') {
      if (!existing) return;
      if (ITEM_TYPES[existing.t].keep) {
        if (!painting) this.toast(`De ${ITEM_TYPES[existing.t].label.toLowerCase()} kun je niet weggummen. Kies de ${ITEM_TYPES[existing.t].label.toLowerCase()} onderaan en tik ergens anders om hem te verplaatsen.`);
        return;
      }
      this.removeAt(existing.c, existing.r);
      return;
    }

    // Tapping a quiz door again opens its questions
    if (tool === 'quiz' && existing && existing.t === 'quiz') {
      if (!painting) this.editQuiz(existing, false);
      return;
    }

    const here = this.items.get(`${c},${r}`);
    if (here && here.t === tool) return;

    if (here && ITEM_TYPES[here.t].keep) {
      if (!painting) this.toast(`Hier staat de ${ITEM_TYPES[here.t].label.toLowerCase()}. Zet iets anders op een ander vakje.`);
      return;
    }

    const type = ITEM_TYPES[tool];
    if (type.door && r === 0) {
      this.toast('Een deur past hier niet: dat is te hoog. Zet hem een vakje lager.');
      return;
    }
    if (!here && this.items.size >= MAX_ITEMS) {
      if (!painting) this.toast('Je level is vol! Gum eerst iets weg.');
      return;
    }

    if (type.unique) {
      const old = this.findType(tool);
      if (old) this.removeAt(old.c, old.r, false);
    }

    const item = { t: tool, c, r };
    if (tool === 'quiz') item.questions = [];
    this.addItem(item);

    if (tool === 'quiz') this.editQuiz(item, true);
  }

  /** @param {boolean} isNew - a door that was just placed: no questions means no door */
  editQuiz(item, isNew) {
    const before = isNew ? null : this.snapshot();
    this.cancelGesture();
    openQuizEditor(this, item.questions || [], (questions) => {
      if (questions.length === 0) {
        if (this.items.get(`${item.c},${item.r}`) === item) {
          this.removeAt(item.c, item.r);
          // Placing it and taking it away again is not worth an undo step
          if (isNew) this.undoStack.pop();
          this.updateButtons();
        }
        this.toast('Een quizdeur zonder vragen kan niet, dus die is weer weg.');
        return;
      }
      item.questions = questions;
      this.redraw(item);
      if (before) this.pushUndo(before);
      this.changed();
    });
  }

  // ---------------------------------------------------------------------------
  // Touch and mouse
  // ---------------------------------------------------------------------------

  setupInput() {
    const camera = this.cameras.main;
    const downPointers = () => this.input.manager.pointers.filter(p => p.isDown);

    this.input.on('pointerdown', (pointer) => {
      if (this.isOverlayOpen()) return;
      const down = downPointers();
      if (down.length >= 2) {
        // Two fingers: move the view, whatever tool is chosen
        this.finishGesture();
        const mid = midpoint(down[0], down[1]);
        this.gesture = { mode: 'pan2', startX: mid.x, startY: mid.y, scrollX: camera.scrollX, scrollY: camera.scrollY };
        return;
      }
      const base = { pointerId: pointer.id, startX: pointer.x, startY: pointer.y, scrollX: camera.scrollX, scrollY: camera.scrollY };
      if (this.tool === 'hand' || pointer.rightButtonDown() || pointer.middleButtonDown()) {
        this.gesture = { ...base, mode: 'pan' };
      } else if (this.tool === 'block' || this.tool === 'gum') {
        const cell = this.cellUnder(pointer);
        this.gesture = { ...base, mode: 'paint', before: this.snapshot(), lastCell: cell };
        if (cell) this.applyTool(cell.c, cell.r, false);
      } else {
        this.gesture = { ...base, mode: 'tap' };
      }
    });

    this.input.on('pointermove', (pointer) => {
      this.updateHighlight(pointer);
      const g = this.gesture;
      if (!g) return;
      const zoom = camera.zoom;
      if (g.mode === 'pan2') {
        const down = downPointers();
        if (down.length < 2) return;
        const mid = midpoint(down[0], down[1]);
        camera.setScroll(g.scrollX - (mid.x - g.startX) / zoom, g.scrollY - (mid.y - g.startY) / zoom);
        return;
      }
      if (pointer.id !== g.pointerId) return;
      if (g.mode === 'tap' && Math.hypot(pointer.x - g.startX, pointer.y - g.startY) > TAP_SLOP) {
        g.mode = 'pan';   // a drag with a "put one down" tool moves the view
      }
      if (g.mode === 'pan') {
        camera.setScroll(g.scrollX - (pointer.x - g.startX) / zoom, g.scrollY - (pointer.y - g.startY) / zoom);
      } else if (g.mode === 'paint') {
        const cell = this.cellUnder(pointer);
        if (!cell) return;
        const from = g.lastCell || cell;
        for (const step of cellsBetween(from, cell)) this.applyTool(step.c, step.r, true);
        g.lastCell = cell;
      }
    });

    const end = (pointer) => {
      const g = this.gesture;
      if (!g) return;
      if (g.mode === 'pan2') {
        if (downPointers().length === 0) this.gesture = null;
        return;
      }
      if (pointer.id !== g.pointerId) return;
      if (g.mode === 'tap') {
        const cell = this.cellUnder(pointer);
        this.gesture = null;
        if (cell) {
          const before = this.snapshot();
          this.applyTool(cell.c, cell.r, false);
          this.pushUndo(before);
        }
        return;
      }
      this.finishGesture();
    };
    this.input.on('pointerup', end);
    this.input.on('pointerupoutside', end);

    // Mouse wheel zooms on a computer
    this.input.on('wheel', (pointer, objects, dx, dy) => {
      if (this.isOverlayOpen()) return;
      this.zoom(dy > 0 ? -1 : 1);
    });

    // Arrow keys move the view on a computer
    this.cursors = this.input.keyboard.createCursorKeys();
  }

  finishGesture() {
    const g = this.gesture;
    this.gesture = null;
    if (g && g.mode === 'paint') this.pushUndo(g.before);
  }

  cancelGesture() {
    this.finishGesture();
  }

  cellUnder(pointer) {
    const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    return cellAt(p.x, p.y);
  }

  updateHighlight(pointer) {
    // Only for a mouse: on a touch screen the finger is in the way anyway
    if (pointer.wasTouch || this.tool === 'hand') {
      this.highlight.setVisible(false);
      return;
    }
    const cell = this.cellUnder(pointer);
    if (!cell) {
      this.highlight.setVisible(false);
      return;
    }
    const { x, y } = cellCenter(cell.c, cell.r);
    this.highlight.setPosition(x, y).setVisible(true)
      .setStrokeStyle(4, this.tool === 'gum' ? 0xff5555 : 0xffdd00, 0.9);
  }

  isOverlayOpen() {
    return !!document.querySelector('.ui-overlay');
  }

  update(time, delta) {
    if (this.isOverlayOpen() || !this.cursors) return;
    const speed = (900 * delta) / 1000 / this.cameras.main.zoom;
    const camera = this.cameras.main;
    if (this.cursors.left.isDown) camera.scrollX -= speed;
    if (this.cursors.right.isDown) camera.scrollX += speed;
    if (this.cursors.up.isDown) camera.scrollY -= speed;
    if (this.cursors.down.isDown) camera.scrollY += speed;
  }

  zoom(step) {
    const index = Phaser.Math.Clamp(this.zoomIndex + step, 0, ZOOMS.length - 1);
    if (index === this.zoomIndex) return;
    const camera = this.cameras.main;
    const center = { x: camera.midPoint.x, y: camera.midPoint.y };
    this.zoomIndex = index;
    camera.setZoom(ZOOMS[index]);
    camera.centerOn(center.x, center.y);
    this.updateButtons();
  }

  // ---------------------------------------------------------------------------
  // HTML toolbars
  // ---------------------------------------------------------------------------

  buildHtml() {
    const button = (label, className, onclick, aria) =>
      h('button', { class: `ui-btn ed-btn ${className}`, type: 'button', onclick, 'aria-label': aria || null }, label);

    this.nameButton = button('', 'ed-name', () => this.rename(), 'Naam van je level veranderen');
    this.undoButton = button('↩️', 'ed-icon-btn', () => this.undo(), 'Terug doen');
    this.zoomOutButton = button('➖', 'ed-icon-btn', () => this.zoom(-1), 'Uitzoomen');
    this.zoomInButton = button('➕', 'ed-icon-btn', () => this.zoom(1), 'Inzoomen');
    this.saveButton = button('💾 Opslaan', 'ui-btn-green', () => this.save());

    const top = h('div', { class: 'ed-top' },
      button('⬅', 'ed-icon-btn ui-btn-blue', () => this.leave(), 'Stoppen met bouwen'),
      this.nameButton,
      h('div', { class: 'ed-spacer' }),
      this.undoButton,
      this.zoomOutButton,
      this.zoomInButton,
      button('❓', 'ed-icon-btn ui-btn-blue', () => this.showHelp(), 'Uitleg'),
      this.saveButton,
      button('▶ Testen', 'ed-play', () => this.testPlay())
    );

    this.hintText = h('div', { class: 'ed-hint-text' });
    const hint = h('div', { class: 'ed-hint', role: 'status' }, this.hintText);

    this.toolButtons = new Map();
    const tools = h('div', { class: 'ed-tools', role: 'toolbar', 'aria-label': 'Wat wil je neerzetten?' },
      TOOLS.map(tool => {
        let icon;
        if (tool.texture && this.textures.exists(tool.texture)) {
          icon = h('img', { class: `ed-tool-img${tool.tint ? ` tint-${tool.tint}` : ''}`,
            src: this.textures.getBase64(tool.texture), alt: '', draggable: 'false' });
        } else {
          icon = h('span', { class: 'ed-tool-emoji' }, tool.emoji || '?');
        }
        const el = h('button', { class: 'ed-tool', type: 'button', 'aria-pressed': 'false',
          onclick: () => this.setTool(tool.id) },
          h('span', { class: 'ed-tool-icon', 'aria-hidden': 'true' }, icon,
            tool.badge ? h('span', { class: 'ed-tool-badge' }, tool.badge) : null),
          h('span', { class: 'ed-tool-label' }, tool.label));
        this.toolButtons.set(tool.id, el);
        return el;
      }));

    this.toastEl = h('div', { class: 'ed-toast', role: 'alert', hidden: true });

    this.dom = [top, hint, tools, this.toastEl];
    this.dom.forEach(el => document.body.appendChild(el));
    this.updateButtons();
  }

  setTool(id) {
    this.tool = id;
    for (const [toolId, el] of this.toolButtons) {
      el.classList.toggle('is-active', toolId === id);
      el.setAttribute('aria-pressed', String(toolId === id));
    }
    const tool = TOOLS.find(t => t.id === id);
    this.hintText.textContent = tool.hint;
    this.highlight.setVisible(false);
  }

  updateButtons() {
    if (!this.nameButton) return;
    this.nameButton.textContent = `✏️ ${this.draft.name || 'Naamloos level'}`;
    this.undoButton.disabled = this.undoStack.length === 0;
    this.zoomOutButton.disabled = this.zoomIndex === 0;
    this.zoomInButton.disabled = this.zoomIndex === ZOOMS.length - 1;
    this.saveButton.textContent = this.draft.dirty || !this.draft.id ? '💾 Opslaan' : '✅ Opgeslagen';
  }

  toast(message, duration = 3500) {
    if (!this.toastEl) return;
    this.toastEl.textContent = message;
    this.toastEl.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { if (this.toastEl) this.toastEl.hidden = true; }, duration);
  }

  // ---------------------------------------------------------------------------
  // Buttons
  // ---------------------------------------------------------------------------

  rename(then) {
    this.cancelGesture();
    askLevelName(this, this.draft.name, (name) => {
      this.draft.name = name;
      this.draft.dirty = true;
      persist();
      this.updateButtons();
      if (then) then();
    });
  }

  async save(then) {
    this.cancelGesture();
    if (!this.draft.name) {
      this.rename(() => this.save(then));
      return;
    }
    if (this.saving) return;
    this.saving = true;
    this.saveButton.disabled = true;
    this.saveButton.textContent = '⏳ Bezig...';
    const result = await saveLevel(this.draft.id, this.draft.name, { v: 1, items: [...this.items.values()] });
    this.saving = false;
    if (!this.sys.isActive()) return;   // left the builder in the meantime
    this.saveButton.disabled = false;
    if (result.success) {
      this.draft.id = result.id;
      this.draft.dirty = false;
      persist();
      this.updateButtons();
      this.toast('✅ Opgeslagen! Alleen jij kunt dit level zien.');
      if (then) then();
    } else {
      this.updateButtons();
      this.toast(`😕 Opslaan lukte niet. ${result.error || ''}`, 5000);
    }
  }

  testPlay() {
    this.cancelGesture();
    const level = { v: 1, items: [...this.items.values()] };
    const problems = playProblems(level);
    if (problems.length > 0) {
      openDialog(this, {
        title: 'Bijna klaar!',
        body: [h('p', {}, 'Voordat je kunt testen:'), h('ul', { class: 'ed-problems' }, problems.map(p => h('li', {}, p)))],
        buttons: [{ label: '👍 Oké', className: 'ui-btn-green' }]
      });
      return;
    }
    this.scene.start('GameScene', {
      customLevel: { id: this.draft.id, name: this.draft.name || 'Mijn level', data: level, fromEditor: true }
    });
  }

  leave() {
    this.cancelGesture();
    const exit = () => this.scene.start('MyLevelsScene');
    if (!this.draft.dirty) {
      clearDraft();
      exit();
      return;
    }
    openDialog(this, {
      title: 'Opslaan?',
      body: h('p', {}, 'Je level is nog niet opgeslagen. Wil je het bewaren?'),
      buttons: [
        { label: '💾 Ja, opslaan', className: 'ui-btn-green', onClick: () => this.save(() => { clearDraft(); exit(); }) },
        { label: '🗑️ Nee, weggooien', className: 'ui-btn-red', onClick: () => { clearDraft(); exit(); } },
        { label: '🛠️ Verder bouwen', className: 'ui-btn-blue' }
      ]
    });
  }

  showHelp() {
    this.cancelGesture();
    const touch = isTouchDevice();
    const step = (icon, text) => h('li', {}, h('span', { class: 'ed-help-icon', 'aria-hidden': 'true' }, icon), h('span', {}, text));
    openDialog(this, {
      title: '🛠️ Zo bouw je een level',
      body: [
        h('ol', { class: 'ed-help' },
          step('👇', 'Kies onderaan wat je wilt neerzetten: een blok, een ster, een monster of een deur.'),
          step('👆', touch
            ? 'Tik in het veld om het neer te zetten. Blokken kun je ook tekenen door met je vinger te slepen.'
            : 'Klik in het veld om het neer te zetten. Blokken kun je ook tekenen door de muis ingedrukt te slepen.'),
          step('✋', touch
            ? 'Schuif met twee vingers om de rest van je level te zien. Met ➖ en ➕ zie je meer of minder.'
            : 'Schuif met de pijltjestoetsen of de rechter muisknop. Met ➖ en ➕ (of het muiswieltje) zoom je.'),
          step('🧽', 'Foutje? Kies de gum, of tik op ↩️ om je laatste stap terug te doen.'),
          step('▶', 'Tik op Testen om je level zelf te spelen. Met 💾 Opslaan bewaar je het. Alleen jij kunt jouw levels zien.')
        ),
        h('div', { class: 'ed-help-box' },
          h('strong', {}, '🏆 Hoe win je een level?'),
          h('p', {}, 'Pak alle ⭐ sterren, los alle ❓ quizdeuren op en versla de 👾 baas. Dan verschijnt de 🔑 sleutel. Breng die naar de 🚪 uitgang!')),
        h('div', { class: 'ed-help-box' },
          h('strong', {}, '💡 Tip'),
          h('p', {}, 'Je poppetje springt ongeveer 3 blokken hoog en 4 blokken ver. Test je level vaak, dan weet je of alles te halen is.'))
      ],
      buttons: [{ label: '👍 Ik snap het!', className: 'ui-btn-green' }]
    });
  }
}

function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** The cells on a straight line from one cell to another, so a fast swipe leaves no gaps */
function cellsBetween(from, to) {
  const cells = [];
  const steps = Math.max(Math.abs(to.c - from.c), Math.abs(to.r - from.r));
  for (let i = 1; i <= steps; i++) {
    cells.push({
      c: Math.round(from.c + ((to.c - from.c) * i) / steps),
      r: Math.round(from.r + ((to.r - from.r) * i) / steps)
    });
  }
  if (steps === 0) cells.push(to);
  return cells;
}
