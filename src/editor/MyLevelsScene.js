import Phaser from 'phaser';
import { h, openOverlay, setLandscapeOnly, focusIfKeyboard } from '../ui/dom.js';
import { ProgressManager } from '../ProgressManager.js';
import { listLevels, loadLevel, deleteLevel } from './customLevelApi.js';
import { getDraft, hasUnsavedDraft, setDraft, startNewDraft, clearDraft } from './draft.js';
import { openDialog } from './dialog.js';
import './editor.css';

/**
 * The list of levels the player built: play them, build on them, throw them away, or start a
 * new one. Only the player's own levels are shown; the server never returns anyone else's.
 */
export class MyLevelsScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MyLevelsScene' });
  }

  create() {
    if (!new ProgressManager().isLoggedIn()) {
      this.scene.start('LoginScene');
      return;
    }
    // A list of buttons works upright too
    setLandscapeOnly(false);

    this.overlay = openOverlay(this, { className: 'ui-solid', cardClass: 'ml-card', label: 'Mijn levels' });
    this.listEl = h('div', { class: 'ml-list' }, h('p', { class: 'ui-muted' }, 'Laden...'));

    const newButton = h('button', { class: 'ui-btn ui-btn-green ml-new', type: 'button',
      onclick: () => this.confirmLeaveDraft(() => { startNewDraft(); this.openEditor(); }) }, '➕ Nieuw level bouwen');

    const draft = getDraft();
    const resume = hasUnsavedDraft()
      ? h('div', { class: 'ml-resume' },
        h('span', {}, `Je was nog aan het bouwen aan "${draft.name || 'Naamloos level'}".`),
        h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => this.openEditor() }, '⏪ Verder bouwen'))
      : null;

    this.overlay.card.append(...[
      h('h1', { class: 'ui-title' }, '🛠️ Mijn levels'),
      h('p', { class: 'ui-subtitle' }, 'Bouw je eigen level en speel het! Alleen jij kunt jouw levels zien.'),
      resume,
      newButton,
      this.listEl,
      h('div', { class: 'ui-row' },
        h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => this.scene.start('LevelSelectScene') }, '⬅ Terug'))
    ].filter(Boolean));
    focusIfKeyboard(resume ? resume.querySelector('button') : newButton);
    this.refresh();
  }

  async refresh() {
    const result = await listLevels();
    if (!this.sys.isActive()) return;
    if (!result.success) {
      this.listEl.replaceChildren(
        h('p', { class: 'ui-error' }, result.error),
        h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => this.refresh() }, '🔄 Nog een keer'));
      return;
    }
    if (result.levels.length === 0) {
      this.listEl.replaceChildren(h('p', { class: 'ml-empty' },
        'Je hebt nog geen levels opgeslagen. Tik op "➕ Nieuw level bouwen" om te beginnen!'));
      return;
    }
    this.listEl.replaceChildren(h('ul', { class: 'ml-levels' }, result.levels.map(level =>
      h('li', { class: 'ml-level' },
        h('span', { class: 'ml-level-name' }, level.name),
        h('span', { class: 'ml-level-buttons' },
          h('button', { class: 'ui-btn ui-btn-green', type: 'button', onclick: () => this.play(level) }, '▶ Spelen'),
          h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => this.edit(level) }, '✏️ Bouwen'),
          h('button', { class: 'ui-btn ui-btn-red', type: 'button', 'aria-label': `${level.name} weggooien`,
            onclick: () => this.remove(level) }, '🗑️'))
      ))));
  }

  /** Fetch a level; shows what went wrong and returns null if that fails */
  async fetchLevel(level) {
    this.listEl.inert = true;
    const result = await loadLevel(level.id);
    if (!this.sys.isActive()) return null;
    this.listEl.inert = false;
    if (!result.success) {
      openDialog(this, { title: 'Oeps', body: h('p', {}, result.error), buttons: [{ label: '👍 Oké' }] });
      return null;
    }
    return result.level;
  }

  async play(level) {
    const loaded = await this.fetchLevel(level);
    if (!loaded) return;
    this.overlay.close();
    this.scene.start('GameScene', {
      customLevel: { id: loaded.id, name: loaded.name, data: loaded.data, fromEditor: false }
    });
  }

  edit(level) {
    this.confirmLeaveDraft(async () => {
      const loaded = await this.fetchLevel(level);
      if (!loaded) return;
      setDraft({ id: loaded.id, name: loaded.name, data: loaded.data, dirty: false });
      this.openEditor();
    });
  }

  remove(level) {
    openDialog(this, {
      title: 'Weggooien?',
      body: h('p', {}, `Weet je zeker dat je "${level.name}" wilt weggooien? Dat kun je niet meer terughalen.`),
      buttons: [
        { label: 'Nee, bewaren', className: 'ui-btn-blue' },
        { label: '🗑️ Ja, weggooien', className: 'ui-btn-red', onClick: async () => {
          const result = await deleteLevel(level.id);
          if (!this.sys.isActive()) return;
          if (!result.success) {
            openDialog(this, { title: 'Oeps', body: h('p', {}, result.error), buttons: [{ label: '👍 Oké' }] });
            return;
          }
          const draft = getDraft();
          if (draft && draft.id === level.id) clearDraft();
          this.scene.restart();
        } }
      ]
    });
  }

  /** Starting on another level replaces unsaved work: ask first */
  confirmLeaveDraft(onGo) {
    if (!hasUnsavedDraft()) {
      onGo();
      return;
    }
    const draft = getDraft();
    openDialog(this, {
      title: 'Niet opgeslagen',
      body: h('p', {}, `"${draft.name || 'Naamloos level'}" is nog niet opgeslagen. Als je verder gaat, ben je die veranderingen kwijt.`),
      buttons: [
        { label: '⏪ Eerst verder bouwen', className: 'ui-btn-green', onClick: () => this.openEditor() },
        { label: '🗑️ Weggooien en verder', className: 'ui-btn-red', onClick: () => { clearDraft(); onGo(); } }
      ]
    });
  }

  openEditor() {
    this.overlay.close();
    this.scene.start('EditorScene');
  }
}
