import { h, openOverlay, focusIfKeyboard } from './ui/dom.js';

const MAX_LEVELS = 3;

/**
 * LeaderboardManager handles timer, score submission, and leaderboard display
 */
export class LeaderboardManager {
  constructor(scene) {
    this.scene = scene;
    this.startTime = null;
    this.endTime = null;
    this.completionTime = null;
  }

  /**
   * Start the timer when level begins
   */
  startTimer() {
    this.startTime = Date.now();
    this.endTime = null;
    this.completionTime = null;
  }

  /**
   * Stop the timer when level is completed
   * @returns {number} Completion time in milliseconds
   */
  stopTimer() {
    if (!this.startTime) return 0;
    
    this.endTime = Date.now();
    this.completionTime = this.endTime - this.startTime;
    return this.completionTime;
  }

  /**
   * Format time as MM:SS.mmm
   * @param {number} milliseconds - Time in milliseconds
   * @returns {string} Formatted time string
   */
  formatTime(milliseconds) {
    const totalSeconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const ms = milliseconds % 1000;
    
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${Math.floor(ms / 10).toString().padStart(2, '0')}`;
  }

  /**
   * Save score to leaderboard via backend API
   * @param {string} playerName
   * @param {number} completionTime - milliseconds
   * @param {number} level
   */
  async saveScore(playerName, completionTime, level = 1) {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}api/saveScore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerName: playerName || 'Anonymous',
          completionTime: completionTime,
          level: level
        })
      });

      if (!response.ok) {
        throw new Error('Failed to save score');
      }

      return await response.json();
    } catch (error) {
      console.error('Error saving score:', error);
      throw error;
    }
  }

  /**
   * Fetch leaderboard from backend API
   * @param {number} limit
   * @param {number|null} level - filter by level, or null for all
   */
  async getLeaderboard(limit = 10, level = null) {
    try {
      const params = new URLSearchParams({ limit: String(limit) });
      if (level !== null) params.set('level', String(level));
      const response = await fetch(`${import.meta.env.BASE_URL}api/getLeaderboard?${params}`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch leaderboard');
      }

      const data = await response.json();
      return data.leaderboard;
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
      throw error;
    }
  }

  /**
   * Show completion UI: auto-saves score using logged-in player name, then shows leaderboard.
   * @param {number} level - The level that was just completed
   */
  async showCompletionUI(level = 1) {
    const completionTime = this.completionTime;

    // Get player name from ProgressManager (always logged in at this point)
    const progressManager = this.scene.progressManager;
    const playerName = progressManager ? progressManager.getPlayerName() : 'Anonymous';

    // Pause the scene; the overlay covers the game
    this.scene.scene.pause();
    this.scene.input.keyboard.enabled = false;

    const overlay = openOverlay(this.scene, { cardClass: 'lb-card', label: `Level ${level} voltooid` });
    const board = h('div', { class: 'lb-board' }, h('p', { class: 'ui-muted' }, 'Score opslaan...'));
    const actions = h('div', { class: 'lb-actions ui-row' });
    overlay.card.append(
      h('div', { class: 'lb-head' },
        h('h1', { class: 'ui-title', style: 'color:#44ff44' }, `Level ${level} voltooid!`),
        h('p', { class: 'lb-time' }, `Tijd: ${this.formatTime(completionTime)}`)
      ),
      board,
      actions
    );

    // Auto-save score then show leaderboard
    try {
      await this.saveScore(playerName, completionTime, level);
    } catch (e) {
      // Non-fatal: continue to show leaderboard even if save failed
      console.error('Score save failed:', e);
    }

    this.scene.input.keyboard.enabled = true;
    await this.showLeaderboard(overlay, board, actions, level, playerName);

    return overlay;
  }

  /**
   * Build the heading and the list of scores for one level.
   * @param {Array<{ player_name: string, completion_time: number }>} leaderboard
   * @param {number} level
   * @param {string} playerName - highlighted in the list
   * @returns {HTMLElement[]}
   */
  renderLeaderboard(leaderboard, level, playerName = '') {
    const rows = leaderboard.map((entry, i) => {
      const name = entry.player_name || 'Anonymous';
      return h('li', { class: name === playerName ? 'me' : null },
        h('span', { class: 'lb-rank' }, `${i + 1}.`),
        h('span', { class: 'lb-name' }, name),
        h('span', { class: 'lb-score' }, this.formatTime(entry.completion_time))
      );
    });

    return [
      h('h2', { class: 'ui-heading', style: 'color:#ffff00' }, `Top 10 — Level ${level}`),
      rows.length > 0
        ? h('ol', { class: 'lb-list' }, rows)
        : h('p', { class: 'ui-muted' }, '(nog geen scores)')
    ];
  }

  /**
   * Display the leaderboard for the given level, with navigation buttons.
   * @param {{ close: () => void }} overlay - from openOverlay
   * @param {HTMLElement} board - element the leaderboard goes in
   * @param {HTMLElement} actions - element the buttons go in
   * @param {number} level
   * @param {string} playerName - highlighted in the list
   */
  async showLeaderboard(overlay, board, actions, level = 1, playerName = '') {
    let leaving = false;
    const leave = (sceneKey, data) => {
      if (leaving) return;
      leaving = true;
      overlay.close();
      this.scene.input.keyboard.enabled = true;
      this.scene.scene.resume();
      this.scene.scene.start(sceneKey, data);
    };

    const button = (text, className, onclick) =>
      h('button', { class: `ui-btn ${className}`, type: 'button', onclick }, text);

    board.replaceChildren(h('p', { class: 'ui-muted' }, 'Laden...'));

    let leaderboard;
    try {
      leaderboard = await this.getLeaderboard(10, level);
    } catch (error) {
      board.replaceChildren(h('p', { class: 'ui-error' }, 'Fout bij laden leaderboard'));
      const levelSelectBtn = button('Level kiezen', 'ui-btn-blue', () => leave('LevelSelectScene'));
      actions.replaceChildren(levelSelectBtn);
      focusIfKeyboard(levelSelectBtn);
      return;
    }

    board.replaceChildren(...this.renderLeaderboard(leaderboard, level, playerName));

    // --- Navigation buttons ---
    const buttons = [];
    if (level < MAX_LEVELS) {
      buttons.push(button(`Level ${level + 1} spelen ▶`, 'ui-btn-green',
        () => leave('GameScene', { level: level + 1 })));
    }
    buttons.push(button('Level kiezen', 'ui-btn-blue', () => leave('LevelSelectScene')));
    actions.replaceChildren(...buttons);
    focusIfKeyboard(buttons[0]);
  }
}
