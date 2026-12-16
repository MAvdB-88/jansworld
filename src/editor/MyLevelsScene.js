import Phaser from 'phaser';
import { h, openOverlay, setLandscapeOnly, focusIfKeyboard } from '../ui/dom.js';
import { ProgressManager } from '../ProgressManager.js';
import { listLevels, listSharedLevels, loadLevel, deleteLevel, shareLevel } from './customLevelApi.js';
import { getDraft, hasUnsavedDraft, setDraft, startNewDraft, clearDraft } from './draft.js';
import { openDialog } from './dialog.js';
import './editor.css';

/**
 * Levels from the level builder, in two tabs:
 * - "Mijn levels": the player's own levels. Play them, build on them, share them, throw them
 *   away, or start a new one. A level is private until the player shares it.
 * - "Van anderen": levels other players share, to play.
 *
 * Start data: { tab: 'mine' | 'shared' } (default 'mine').
 */
export class MyLevelsScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MyLevelsScene' });
  }

  create(data) {
    if (!new ProgressManager().isLoggedIn()) {
      this.scene.start('LoginScene');
      return;
    }
    // A list of buttons works upright too
    setLandscapeOnly(false);

    this.overlay = openOverlay(this, { className: 'ui-solid', cardClass: 'ml-card', label: 'Levels bouwen en spelen' });
    this.tabButtons = {
      mine: h('button', { class: 'ml-tab', type: 'button', role: 'tab', onclick: () => this.showTab('mine') }, '🛠️ Mijn levels'),
      shared: h('button', { class: 'ml-tab', type: 'button', role: 'tab', onclick: () => this.showTab('shared') }, '🌍 Van anderen')
    };
    this.body = h('div', { class: 'ml-body' });

    this.overlay.card.append(
      h('div', { class: 'ml-tabs', role: 'tablist' }, this.tabButtons.mine, this.tabButtons.shared),
      this.body,
      h('div', { class: 'ui-row' },
        h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => this.scene.start('LevelSelectScene') }, '⬅ Terug'))
    );
    this.showTab(data?.tab === 'shared' ? 'shared' : 'mine');
  }

  showTab(tab) {
    this.tab = tab;
    for (const [name, button] of Object.entries(this.tabButtons)) {
      button.classList.toggle('is-active', name === tab);
      button.setAttribute('aria-selected', String(name === tab));
    }
    this.listEl = h('div', { class: 'ml-list' }, h('p', { class: 'ui-muted' }, 'Laden...'));

    if (tab === 'mine') {
      const newButton = h('button', { class: 'ui-btn ui-btn-green ml-new', type: 'button',
        onclick: () => this.confirmLeaveDraft(() => { startNewDraft(); this.openEditor(); }) }, '➕ Nieuw level bouwen');
      const draft = getDraft();
      const resume = hasUnsavedDraft()
        ? h('div', { class: 'ml-resume' },
          h('span', {}, `Je was nog aan het bouwen aan "${draft.name || 'Naamloos level'}".`),
          h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => this.openEditor() }, '⏪ Verder bouwen'))
        : null;
      this.body.replaceChildren(...[
        h('p', { class: 'ui-subtitle' },
          'Bouw je eigen level en speel het! Je levels zijn geheim, tot je op 🔒 tikt om ze te delen.'),
        resume,
        newButton,
        this.listEl
      ].filter(Boolean));
      focusIfKeyboard(resume ? resume.querySelector('button') : newButton);
    } else {
      this.body.replaceChildren(
        h('p', { class: 'ui-subtitle' }, 'Levels die andere spelers met iedereen delen. Kun jij ze uitspelen?'),
        this.listEl
      );
    }
    this.refresh();
  }

  async refresh() {
    const tab = this.tab;
    const listEl = this.listEl;
    const result = tab === 'mine' ? await listLevels() : await listSharedLevels();
    // The player may have switched tabs or left in the meantime
    if (!this.sys.isActive() || this.listEl !== listEl) return;
    if (!result.success) {
      listEl.replaceChildren(
        h('p', { class: 'ui-error' }, result.error),
        h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => this.refresh() }, '🔄 Nog een keer'));
      return;
    }
    if (result.levels.length === 0) {
      listEl.replaceChildren(h('p', { class: 'ml-empty' }, tab === 'mine'
        ? 'Je hebt nog geen levels opgeslagen. Tik op "➕ Nieuw level bouwen" om te beginnen!'
        : 'Er zijn nog geen gedeelde levels. Deel jij als eerste een level?'));
      return;
    }
    listEl.replaceChildren(h('ul', { class: 'ml-levels' },
      result.levels.map(level => tab === 'mine' ? this.ownRow(level) : this.sharedRow(level))));
  }

  ownRow(level) {
    return h('li', { class: 'ml-level' },
      h('span', { class: 'ml-level-name' }, level.name),
      h('span', { class: 'ml-level-buttons' },
        h('button', { class: 'ui-btn ui-btn-green', type: 'button', onclick: () => this.play(level) }, '▶ Spelen'),
        h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => this.edit(level) }, '✏️ Bouwen'),
        h('button', {
          class: `ui-btn ml-share${level.shared ? ' is-shared' : ''}`, type: 'button',
          'aria-label': level.shared ? `${level.name} wordt gedeeld. Tik om te stoppen met delen.` : `${level.name} delen`,
          onclick: () => this.toggleShare(level)
        }, level.shared ? '🌍 Gedeeld' : '🔒 Geheim'),
        h('button', { class: 'ui-btn ui-btn-red', type: 'button', 'aria-label': `${level.name} weggooien`,
          onclick: () => this.remove(level) }, '🗑️'))
    );
  }

  sharedRow(level) {
    return h('li', { class: 'ml-level' },
      h('span', { class: 'ml-level-name' },
        level.name,
        h('span', { class: 'ml-level-maker' }, `gemaakt door ${level.maker}`)),
      h('span', { class: 'ml-level-buttons' },
        h('button', { class: 'ui-btn ui-btn-green', type: 'button', onclick: () => this.play(level) }, '▶ Spelen'))
    );
  }

  /** Fetch a level; shows what went wrong and returns null if that fails */
  async fetchLevel(level) {
    this.body.inert = true;
    const result = await loadLevel(level.id);
    if (!this.sys.isActive()) return null;
    this.body.inert = false;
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
      customLevel: {
        id: loaded.id, name: loaded.name, data: loaded.data, fromEditor: false,
        maker: loaded.mine ? null : loaded.maker,
        tab: this.tab
      }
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

  toggleShare(level) {
    const name = new ProgressManager().getPlayerName();
    const change = async (shared) => {
      const result = await shareLevel(level.id, shared);
      if (!this.sys.isActive()) return;
      if (!result.success) {
        openDialog(this, { title: 'Oeps', body: h('p', {}, result.error), buttons: [{ label: '👍 Oké' }] });
        return;
      }
      this.refresh();
    };
    if (level.shared) {
      openDialog(this, {
        title: 'Stoppen met delen?',
        body: h('p', {}, `Dan kunnen andere spelers "${level.name}" niet meer spelen. Jij kunt het gewoon blijven spelen en bouwen.`),
        buttons: [
          { label: '🔒 Ja, maak geheim', className: 'ui-btn-green', onClick: () => change(false) },
          { label: 'Nee, blijf delen', className: 'ui-btn-blue' }
        ]
      });
      return;
    }
    openDialog(this, {
      title: '🌍 Level delen?',
      body: [
        h('p', {}, `Als je "${level.name}" deelt, kunnen alle spelers van Jan's World het spelen.`),
        h('p', {}, `Ze zien dat ${name} het gemaakt heeft. Alleen jij kunt het veranderen of weggooien.`),
        h('p', {}, 'Je kunt altijd weer stoppen met delen.')
      ],
      buttons: [
        { label: '🌍 Ja, delen!', className: 'ui-btn-green', onClick: () => change(true) },
        { label: 'Nee, geheim houden', className: 'ui-btn-blue' }
      ]
    });
  }

  remove(level) {
    openDialog(this, {
      title: 'Weggooien?',
      body: h('p', {}, `Weet je zeker dat je "${level.name}" wilt weggooien? Dat kun je niet meer terughalen.` +
        (level.shared ? ' Andere spelers kunnen het dan ook niet meer spelen.' : '')),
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
          this.refresh();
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
