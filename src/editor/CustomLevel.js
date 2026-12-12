import { LevelBuilder } from '../LevelBuilder.js';
import { fillGeometry, sanitizeLevel } from './levelFormat.js';

/**
 * A level made by a player in the level builder.
 */
export class CustomLevel extends LevelBuilder {
  /**
   * @param {Phaser.Scene} scene
   * @param {Object} levelData - level builder data, see levelFormat.js
   */
  constructor(scene, levelData) {
    super(scene);
    this.levelData = sanitizeLevel(levelData);
  }

  generateGeometry(levelGeometry) {
    fillGeometry(this.levelData, levelGeometry);
  }
}
