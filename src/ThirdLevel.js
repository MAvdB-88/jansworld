import { LevelBuilder } from './LevelBuilder.js';

/**
 * Third level: the monster fort. A zigzag of platforms climbs up on both sides of a
 * monster cannon in the middle, which fires a slime into the level every 10 seconds
 * until 10 of its slimes are in the level, and fires again when the player kills
 * one. The key appears top right, the exit is top left.
 *
 * Platform rows are 150 pixels apart, and neighbouring platforms leave a gap of about
 * 115 pixels: a jump reaches 225 high and about 230 across when going 150 up.
 */
export class ThirdLevel extends LevelBuilder {
  generateGeometry(levelGeometry) {
    // Floor tiles spanning the whole world
    levelGeometry.floorTiles = [];
    for (let x = 0; x < levelGeometry.worldWidth; x += levelGeometry.tileWidth) {
      levelGeometry.floorTiles.push({
        x: x + levelGeometry.tileWidth / 2,
        y: levelGeometry.floorY
      });
    }

    levelGeometry.platforms = [
      // Row 1: three long platforms just above the floor
      { x: 600, y: 2150, width: 560 },
      { x: 1600, y: 2150, width: 560 },
      { x: 2600, y: 2150, width: 560 },

      // Row 2
      { x: 1100, y: 2000, width: 350 },
      { x: 2100, y: 2000, width: 350 },

      // Row 3
      { x: 600, y: 1850, width: 420 },
      { x: 1600, y: 1850, width: 420 },
      { x: 2600, y: 1850, width: 420 },

      // Row 4
      { x: 1100, y: 1700, width: 350 },
      { x: 2100, y: 1700, width: 350 },

      // Row 5: open in the middle, under the cannon
      { x: 600, y: 1550, width: 420 },
      { x: 2600, y: 1550, width: 420 },

      // Row 6
      { x: 1100, y: 1400, width: 350 },
      { x: 2100, y: 1400, width: 350 },

      // Row 7: the cannon's platform
      { x: 1600, y: 1250, width: 420 },

      // Row 8
      { x: 1100, y: 1100, width: 350 },
      { x: 2100, y: 1100, width: 350 },

      // Row 9: exit top left, key top right
      { x: 600, y: 950, width: 420 },
      { x: 2600, y: 950, width: 420 },
    ];

    // Stars
    [
      [450, 2100], [750, 2100], [1500, 2100], [1700, 2100], [2500, 2100], [2700, 2100],
      [1100, 1950], [2100, 1950],
      [1100, 1650], [2100, 1650],
      [1100, 1350], [2100, 1350],
      [1100, 1050], [2100, 1050],
    ].forEach(([x, y]) => levelGeometry.addToken(x, y));

    // A few monsters to start with; the cannon brings the rest
    levelGeometry.monsters = [
      { type: 'slime', x: 1600, y: 2100, platformWidth: 560 },
      { type: 'slime', x: 2600, y: 1800, platformWidth: 420 },
      { type: 'spider', x: 2600, y: 1500, platformWidth: 420 },
    ];

    // The monster cannon stands on the top of its platform (y 1250 - 35)
    levelGeometry.monsterCannons = [
      { x: 1600, y: 1215, interval: 10000, maxMonsters: 10, firstShotDelay: 5000 }
    ];

    // Player starts bottom-left
    levelGeometry.startX = 50;
    levelGeometry.startY = 2200;

    // Exit door on the top left platform
    levelGeometry.doorX = 450;
    levelGeometry.doorY = 875;

    // Key on the top right platform
    levelGeometry.keyX = 2650;
    levelGeometry.keyY = 880;

    levelGeometry.teleporters = [];

    levelGeometry.challengeDoors = [
      {
        x: 2700,
        y: 1750, // On the row 3 platform on the right
        challengeType: 'quiz',
        challengeData: {
          questions: [
            {
              type: 'multipleChoice',
              question: 'Hoeveel armen heeft een octopus?',
              options: ['6', '8', '10', '12'],
              correctIndex: 1
            },
            {
              type: 'calculation',
              question: 'Het kanon schiet elke 10 seconden een monster. Hoeveel monsters schiet het in 1 minuut?',
              answer: 6
            },
            {
              type: 'multipleChoice',
              question: 'Wat is het snelste landdier?',
              options: ['Leeuw', 'Paard', 'Jachtluipaard', 'Struisvogel'],
              correctIndex: 2
            }
          ]
        }
      },
      {
        x: 450,
        y: 1450, // On the row 5 platform on the left
        challengeType: 'quiz',
        challengeData: {
          questions: [
            {
              type: 'multipleChoice',
              question: 'Wat is het grootste dier dat ooit heeft geleefd?',
              options: ['Olifant', 'T-rex', 'Blauwe vinvis', 'Giraffe'],
              correctIndex: 2
            },
            {
              type: 'multipleChoice',
              question: 'Wat is de hoogste berg ter wereld?',
              options: ['Kilimanjaro', 'Mount Everest', 'Mont Blanc', 'Vaalserberg'],
              correctIndex: 1
            },
            {
              type: 'calculation',
              question: 'Hoeveel is 12 × 12?',
              answer: 144
            }
          ]
        }
      }
    ];
  }
}
