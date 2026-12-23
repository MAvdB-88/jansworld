/**
 * Emblems on the roofs of special buildings: a green heart on the Groene Hart Ziekenhuis, a swimmer on the
 * Groenhovenbad, a shopping cart on supermarkets, turning sails on windmills. They are drawn over the map
 * every frame, so they stay upright when the map is turned. Come close and the emblem jumps up and shows the name.
 *
 * The places come from the map file (map.places, found by scripts/goudaracer/places.mjs). Every picture is
 * drawn on a 100 x 100 field with its centre at (0, 0).
 */

import { INK } from './style.js';
import { roundRect } from './vehicle.js';

const SPRITE_PX = 256;
const POP_DIST = 22; // metres from the edge of the emblem

// Draws a shape with fill and ink outline
function shape(g, fill, draw, line = 4) {
  g.beginPath();
  draw();
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (line) {
    g.lineWidth = line;
    g.strokeStyle = INK;
    g.stroke();
  }
}

const circle = (g, x, y, r, fill, line) => shape(g, fill, () => g.arc(x, y, r, 0, Math.PI * 2), line);
const box = (g, x, y, w, h, r, fill, line) => shape(g, fill, () => roundRect(g, x, y, w, h, r), line);
const poly = (g, pts, fill, line) => shape(g, fill, () => {
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
}, line);

function stroke(g, color, width, draw) {
  g.beginPath();
  draw();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

/** A line with an ink edge */
function tube(g, color, width, draw) {
  stroke(g, INK, width + 6, draw);
  stroke(g, color, width, draw);
}

function cross(g, r, arm, fill, line) {
  poly(g, [-arm, -r, arm, -r, arm, -arm, r, -arm, r, arm, arm, arm, arm, r, -arm, r, -arm, arm, -r, arm, -r, -arm, -arm, -arm], fill, line);
}

function smile(g, x, y, s = 1) {
  circle(g, x - 8 * s, y, 2.8 * s, INK, 0);
  circle(g, x + 8 * s, y, 2.8 * s, INK, 0);
  stroke(g, INK, 2.8 * s, () => g.arc(x, y + 3 * s, 7 * s, 0.15 * Math.PI, 0.85 * Math.PI));
}

function cheese(g) {
  // A Gouda cheese with a wedge cut out and a happy face
  circle(g, 0, 2, 32, '#ffc22e');
  circle(g, 0, 2, 25, '#ffd964', 0);
  poly(g, [0, 2, 10, -33, 36, -14], '#fff3b8');
  circle(g, 16, 18, 4, '#e8a51c', 0);
  circle(g, -14, -18, 4.5, '#e8a51c', 0);
  smile(g, -10, 8);
}

// Background colour of the badge and the picture on it
const EMBLEMS = {
  hospital: ['#ffffff', (g) => {
    shape(g, '#2fb457', () => {
      g.moveTo(0, 36);
      g.bezierCurveTo(-52, 2, -38, -36, -16, -32);
      g.bezierCurveTo(-6, -31, -1, -24, 0, -18);
      g.bezierCurveTo(1, -24, 6, -31, 16, -32);
      g.bezierCurveTo(38, -36, 52, 2, 0, 36);
    });
    g.translate(0, -3);
    cross(g, 16, 5.5, '#fff', 0);
  }],
  pool: ['#e9fbff', (g) => {
    // A swimmer with a red cap in the waves, and a rubber duck
    tube(g, '#ffc49a', 8, () => {
      g.moveTo(-6, 6);
      g.lineTo(-18, -14);
      g.lineTo(-32, -4);
    });
    circle(g, 6, -4, 12, '#ffc49a');
    shape(g, '#f0433a', () => {
      g.arc(6, -4, 12, Math.PI * 1.02, Math.PI * 1.98);
      g.closePath();
    });
    circle(g, 10, 0, 2, INK, 0);
    g.save();
    g.beginPath();
    g.arc(0, 0, 41, 0, Math.PI * 2);
    g.clip();
    for (const [y, color] of [[10, '#38aef0'], [23, '#1e86d4']]) {
      shape(g, color, () => {
        g.moveTo(-50, y);
        for (let x = -50; x < 50; x += 20) g.quadraticCurveTo(x + 10, y - 10, x + 20, y);
        g.lineTo(50, 60);
        g.lineTo(-50, 60);
      }, 3);
    }
    g.restore();
    shape(g, '#ffd92e', () => g.ellipse(22, 20, 11, 7, 0, 0, Math.PI * 2), 3);
    circle(g, 28, 10, 6, '#ffd92e', 3);
    poly(g, [33, 8, 40, 11, 33, 13], '#ff8a1f', 2);
    circle(g, 29, 9, 1.5, INK, 0);
  }],
  garage: ['#ffb84d', (g) => {
    // A car on a bridge lift, with a spanner over it
    g.fillStyle = '#5b6472';
    g.fillRect(-32, 24, 64, 7);
    g.fillRect(-4, 24, 8, 14);
    shape(g, '#2f8fe0', () => {
      g.moveTo(-34, 14);
      g.lineTo(-33, 2);
      g.lineTo(-20, -2);
      g.lineTo(-11, -15);
      g.lineTo(12, -15);
      g.lineTo(22, -2);
      g.lineTo(34, 3);
      g.lineTo(34, 14);
      g.closePath();
    });
    poly(g, [-13, -2, -7, -10, 0, -10, 0, -2], '#dff3ff', 2.5);
    poly(g, [5, -2, 5, -10, 10, -10, 16, -2], '#dff3ff', 2.5);
    for (const x of [-19, 19]) {
      circle(g, x, 15, 8.5, '#39404c');
      circle(g, x, 15, 3, '#dfe5ec', 0);
    }
    g.save();
    g.translate(0, -28);
    g.rotate(-0.35);
    tube(g, '#e9eef4', 6, () => {
      g.moveTo(-13, 0);
      g.lineTo(13, 0);
    });
    for (const x of [-16, 16]) {
      circle(g, x, 0, 7, '#e9eef4', 3);
      circle(g, x * 1.25, 0, 3.4, '#ffb84d', 0);
    }
    g.restore();
  }],
  station: ['#bfe3ff', (g) => {
    // The front of a yellow and blue train
    stroke(g, '#6b5a4c', 5, () => {
      g.moveTo(-14, 26);
      g.lineTo(-24, 38);
      g.moveTo(14, 26);
      g.lineTo(24, 38);
      g.moveTo(-20, 34);
      g.lineTo(20, 34);
    });
    box(g, -24, -32, 48, 60, 12, '#ffcf1f');
    box(g, -18, -24, 36, 22, 5, '#27407c');
    poly(g, [-12, -22, -4, -22, -12, -8], 'rgba(255,255,255,0.55)', 0);
    g.fillStyle = '#1f4fb0';
    g.fillRect(-22, 5, 44, 8);
    circle(g, -15, 19, 4, '#fff', 3);
    circle(g, 15, 19, 4, '#fff', 3);
  }],
  police: ['#e6eeff', (g) => {
    // A police cap
    shape(g, '#274690', () => {
      g.moveTo(-36, -10);
      g.quadraticCurveTo(-30, -30, 0, -30);
      g.quadraticCurveTo(30, -30, 36, -10);
      g.quadraticCurveTo(30, 2, 22, 6);
      g.lineTo(-22, 6);
      g.quadraticCurveTo(-30, 2, -36, -10);
    });
    g.fillStyle = '#ffe14a';
    g.fillRect(-22, 2, 44, 7);
    shape(g, '#16203f', () => {
      g.moveTo(-24, 10);
      g.lineTo(24, 10);
      g.quadraticCurveTo(22, 27, 0, 28);
      g.quadraticCurveTo(-22, 27, -24, 10);
    });
    star(g, 0, -12, 12, '#ffd92e');
  }],
  fire: ['#fff0c8', (g) => {
    shape(g, '#f2542d', () => {
      g.moveTo(2, -38);
      g.bezierCurveTo(6, -20, 28, -14, 27, 10);
      g.bezierCurveTo(26, 28, 12, 36, 0, 36);
      g.bezierCurveTo(-14, 36, -27, 27, -27, 8);
      g.bezierCurveTo(-27, -4, -19, -10, -17, -20);
      g.bezierCurveTo(-10, -17, -8, -12, -8, -8);
      g.bezierCurveTo(0, -16, 3, -26, 2, -38);
    });
    shape(g, '#ffd23e', () => {
      g.moveTo(1, -8);
      g.bezierCurveTo(4, 2, 16, 6, 15, 18);
      g.bezierCurveTo(14, 29, 6, 32, 0, 32);
      g.bezierCurveTo(-8, 32, -15, 27, -15, 17);
      g.bezierCurveTo(-15, 8, -2, 4, 1, -8);
    }, 0);
    smile(g, 0, 18);
  }],
  church: ['#eef0ff', (g) => {
    // A stained-glass window, for the famous Goudse Glazen
    const arch = () => {
      g.moveTo(-24, 36);
      g.lineTo(-24, -6);
      g.quadraticCurveTo(-22, -28, 0, -38);
      g.quadraticCurveTo(22, -28, 24, -6);
      g.lineTo(24, 36);
      g.closePath();
    };
    g.save();
    g.beginPath();
    arch();
    g.clip();
    const colors = ['#e8443a', '#3d9bff', '#ffd23e', '#2fb457', '#a45cff', '#ff8a1f'];
    for (let j = 0; j < 5; j++) {
      for (let i = 0; i < 3; i++) {
        g.fillStyle = colors[(i * 2 + j * 5 + (j >> 1)) % 6];
        g.fillRect(-24 + i * 16, -38 + j * 15, 16, 15);
        g.strokeStyle = INK;
        g.lineWidth = 2.5;
        g.strokeRect(-24 + i * 16, -38 + j * 15, 16, 15);
      }
    }
    g.restore();
    circle(g, 0, -8, 12, '#ffd23e', 3);
    circle(g, 0, -8, 5, '#e8443a', 2.5);
    shape(g, null, arch, 5);
  }],
  cheese: ['#fff', cheese],
  cheeseshop: ['#fff', cheese],
  townhall: ['#fff3d6', (g) => {
    // A fairy-tale town hall with towers and red and white shutters
    for (const x of [-30, 16]) {
      box(g, x, -8, 14, 40, 0, '#d8d2c6', 3);
      poly(g, [x - 3, -8, x + 7, -27, x + 17, -8], '#4a6fb5', 3);
    }
    poly(g, [-18, 32, -18, -10, -10, -10, -10, -20, -4, -20, 0, -32, 4, -20, 10, -20, 10, -10, 18, -10, 18, 32], '#efe8da', 3);
    for (const x of [-12, 4]) {
      g.fillStyle = '#e23b32';
      g.fillRect(x, -4, 8, 11);
      g.fillStyle = '#fff';
      g.fillRect(x + 2.5, -4, 3, 11);
    }
    shape(g, '#8a4b2c', () => {
      g.moveTo(-6, 32);
      g.lineTo(-6, 20);
      g.arc(0, 20, 6, Math.PI, 0);
      g.lineTo(6, 32);
    }, 3);
  }],
  museum: ['#fff6e0', (g) => {
    // A smiling painting in a golden frame
    stroke(g, INK, 3, () => {
      g.moveTo(-16, -24);
      g.lineTo(0, -38);
      g.lineTo(16, -24);
    });
    box(g, -32, -25, 64, 54, 4, '#f0b429');
    box(g, -24, -17, 48, 38, 2, '#8fd3f5', 3);
    g.save();
    g.beginPath();
    g.rect(-22.5, -15.5, 45, 35);
    g.clip();
    circle(g, 0, 26, 17, '#7a3f98', 3);
    circle(g, 0, 0, 12, '#5a3522', 3);
    circle(g, 0, 2, 9, '#ffd2a8', 0);
    smile(g, 0, 1, 0.5);
    g.restore();
  }],
  theatre: ['#ffe3ec', (g) => {
    const mask = (x, y, turn, color, happy) => {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      shape(g, color, () => {
        g.moveTo(-17, -18);
        g.quadraticCurveTo(0, -12, 17, -18);
        g.bezierCurveTo(20, 8, 12, 22, 0, 24);
        g.bezierCurveTo(-12, 22, -20, 8, -17, -18);
      });
      circle(g, -7, -4, 3, INK, 0);
      circle(g, 7, -4, 3, INK, 0);
      stroke(g, INK, 4, () => (happy ? g.arc(0, 5, 8, 0.1 * Math.PI, 0.9 * Math.PI) : g.arc(0, 16, 8, 1.15 * Math.PI, 1.85 * Math.PI)));
      g.restore();
    };
    mask(14, -8, 0.22, '#7fb8ff', false);
    mask(-12, 6, -0.18, '#ffd23e', true);
  }],
  cinema: ['#e8e2ff', (g) => {
    // Popcorn
    for (const [x, y, r] of [[-15, -14, 9], [15, -14, 9], [-7, -24, 9], [8, -24, 9], [0, -13, 10]]) circle(g, x, y, r, '#fff3c4', 3);
    const bucket = [-25, -8, 25, -8, 18, 34, -18, 34];
    poly(g, bucket, '#fff');
    poly(g, [-25, -8, -15, -8, -11, 34, -18, 34], '#ee3b36', 0);
    poly(g, [-5, -8, 5, -8, 4, 34, -4, 34], '#ee3b36', 0);
    poly(g, [25, -8, 15, -8, 11, 34, 18, 34], '#ee3b36', 0);
    poly(g, bucket, null);
  }],
  library: ['#e5f8e9', (g) => {
    // An open book
    shape(g, '#c0392b', () => roundRect(g, -37, -18, 74, 46, 4));
    for (const s of [-1, 1]) {
      shape(g, '#fffdf2', () => {
        g.moveTo(0, -16);
        g.quadraticCurveTo(s * 16, -28, s * 33, -20);
        g.lineTo(s * 33, 20);
        g.quadraticCurveTo(s * 16, 13, 0, 23);
        g.closePath();
      }, 3);
      for (const y of [-11, -2, 7]) {
        stroke(g, '#8b93a5', 2.6, () => {
          g.moveTo(s * 7, y - 2);
          g.quadraticCurveTo(s * 16, y - 7, s * 27, y - 3);
        });
      }
    }
  }],
  school: ['#fff0b8', (g) => {
    // A big pencil and an apple
    g.save();
    g.translate(-5, -2);
    g.rotate(-Math.PI / 4);
    box(g, -34, -9, 10, 18, 4, '#ff8fb0');
    g.fillStyle = '#c9d0da';
    box(g, -25, -9, 7, 18, 0, '#c9d0da', 3);
    box(g, -18, -9, 38, 18, 0, '#ffb21a');
    stroke(g, 'rgba(150,80,0,0.5)', 2.5, () => {
      g.moveTo(-16, 3);
      g.lineTo(18, 3);
    });
    poly(g, [20, -9, 38, 0, 20, 9], '#ffe3bd');
    poly(g, [31, -3.5, 38, 0, 31, 3.5], INK, 2);
    g.restore();
    stroke(g, '#6b4226', 4, () => {
      g.moveTo(17, 12);
      g.quadraticCurveTo(17, 5, 21, 2);
    });
    shape(g, '#ea3a32', () => {
      g.moveTo(17, 12);
      g.bezierCurveTo(24, 6, 35, 12, 31, 24);
      g.bezierCurveTo(28, 34, 21, 35, 17, 32);
      g.bezierCurveTo(13, 35, 6, 34, 3, 24);
      g.bezierCurveTo(-1, 12, 10, 6, 17, 12);
    }, 3.5);
    shape(g, '#4fc04a', () => g.ellipse(26, 4, 6, 3, -0.5, 0, Math.PI * 2), 2.5);
  }],
  supermarket: ['#dff6d8', (g) => {
    // A full shopping cart
    circle(g, -4, -14, 9, '#ea3a32', 3);
    shape(g, '#ff9a2e', () => g.ellipse(21, -20, 5, 14, 0.35, 0, Math.PI * 2), 3);
    circle(g, 10, -15, 9, '#57bd45', 3);
    stroke(g, INK, 5.5, () => {
      g.moveTo(-38, -24);
      g.lineTo(-28, -24);
      g.lineTo(-16, 22);
      g.lineTo(25, 22);
    });
    poly(g, [-25, -10, 34, -10, 27, 13, -18, 13], '#5aa7f5');
    stroke(g, '#fff', 2.5, () => {
      for (const x of [-9, 4, 17]) {
        g.moveTo(x, -6);
        g.lineTo(x + 1, 9);
      }
    });
    circle(g, -11, 30, 5.5, '#fff');
    circle(g, 19, 30, 5.5, '#fff');
  }],
  pharmacy: ['#ffffff', (g) => {
    // A green cross with a pill
    cross(g, 34, 13, '#1fae54');
    g.rotate(-Math.PI / 4);
    box(g, -17, -7.5, 34, 15, 7.5, '#fff', 3);
    shape(g, '#ee3b36', () => {
      g.moveTo(0, -7.5);
      g.lineTo(9.5, -7.5);
      g.arc(9.5, 0, 7.5, -Math.PI / 2, Math.PI / 2);
      g.lineTo(0, 7.5);
      g.closePath();
    }, 3);
  }],
  doctor: ['#dff3ff', (g) => {
    // A stethoscope
    tube(g, '#3b82d6', 5, () => {
      g.moveTo(-22, -26);
      g.bezierCurveTo(-26, 8, 4, 8, 2, -26);
      g.moveTo(-10, 0);
      g.bezierCurveTo(-12, 40, 24, 40, 23, 10);
    });
    circle(g, -22, -29, 5, '#e7ebf0', 3);
    circle(g, 2, -29, 5, '#e7ebf0', 3);
    circle(g, 23, 4, 12, '#e7ebf0');
    circle(g, 23, 4, 5.5, '#ee3b36', 2.5);
  }],
  dentist: ['#c9f3f0', (g) => {
    // A happy tooth
    shape(g, '#ffffff', () => {
      g.moveTo(0, -24);
      g.bezierCurveTo(12, -36, 32, -28, 28, -4);
      g.bezierCurveTo(26, 10, 22, 34, 14, 34);
      g.bezierCurveTo(7, 34, 8, 14, 0, 14);
      g.bezierCurveTo(-8, 14, -7, 34, -14, 34);
      g.bezierCurveTo(-22, 34, -26, 10, -28, -4);
      g.bezierCurveTo(-32, -28, -12, -36, 0, -24);
    });
    smile(g, 0, -7, 1.2);
  }],
  vet: ['#ffe8cf', (g) => {
    // A paw
    const brown = '#b5713c';
    shape(g, brown, () => {
      g.moveTo(0, -2);
      g.bezierCurveTo(14, -2, 26, 16, 20, 26);
      g.bezierCurveTo(14, 34, 8, 27, 0, 27);
      g.bezierCurveTo(-8, 27, -14, 34, -20, 26);
      g.bezierCurveTo(-26, 16, -14, -2, 0, -2);
    });
    for (const [x, y, a] of [[-27, -5, -0.45], [-11, -22, -0.12], [11, -22, 0.12], [27, -5, 0.45]]) {
      shape(g, brown, () => g.ellipse(x, y, 7.5, 11, a, 0, Math.PI * 2));
    }
  }],
  diy: ['#ffe9a8', (g) => {
    // A hammer and a screwdriver
    g.save();
    g.rotate(Math.PI / 4);
    box(g, -4, -8, 8, 44, 3, '#c98243', 3.5);
    box(g, -18, -30, 34, 17, 4, '#8b97a8');
    g.restore();
    g.rotate(-Math.PI / 4);
    box(g, -3, -36, 6, 38, 1, '#d7dde6', 3);
    box(g, -7.5, 2, 15, 32, 6, '#ee3b36');
  }],
  toys: ['#e6f0ff', (g) => {
    // A teddy bear
    const fur = '#c88a4e';
    for (const s of [-1, 1]) {
      circle(g, s * 22, -20, 11, fur);
      circle(g, s * 22, -20, 5, '#f2c79a', 0);
    }
    circle(g, 0, 3, 30, fur);
    shape(g, '#f6dcb8', () => g.ellipse(0, 13, 14, 11, 0, 0, Math.PI * 2), 2.5);
    circle(g, -11, -3, 3.6, INK, 0);
    circle(g, 11, -3, 3.6, INK, 0);
    shape(g, INK, () => g.ellipse(0, 8, 5, 3.5, 0, 0, Math.PI * 2), 0);
    stroke(g, INK, 2.8, () => g.arc(0, 11, 6, 0.1 * Math.PI, 0.9 * Math.PI));
  }],
  bakery: ['#fff1d6', (g) => {
    // A loaf of bread
    shape(g, '#d98a3d', () => {
      g.moveTo(-32, 24);
      g.lineTo(-32, 0);
      g.bezierCurveTo(-46, -22, -22, -30, 0, -28);
      g.bezierCurveTo(22, -30, 46, -22, 32, 0);
      g.lineTo(32, 24);
      g.closePath();
    });
    shape(g, '#ffdf9e', () => {
      g.moveTo(-25, 18);
      g.lineTo(-25, -2);
      g.bezierCurveTo(-36, -18, -18, -23, 0, -21);
      g.bezierCurveTo(18, -23, 36, -18, 25, -2);
      g.lineTo(25, 18);
      g.closePath();
    }, 0);
    smile(g, 0, 0, 1.2);
  }],
  icecream: ['#ffe0ee', (g) => {
    poly(g, [-17, 2, 17, 2, 0, 40], '#e8a552');
    stroke(g, '#a8682a', 2.2, () => {
      g.moveTo(-9, 5);
      g.lineTo(6, 24);
      g.moveTo(9, 5);
      g.lineTo(-6, 24);
    });
    circle(g, -12, -6, 13, '#ff9cc2');
    circle(g, 12, -6, 13, '#8be0b5');
    circle(g, 0, -20, 14, '#fff3c4');
    circle(g, 3, -36, 5, '#ee3b36', 3);
  }]
};

function star(g, x, y, r, fill) {
  shape(g, fill, () => {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
  }, 2.5);
}

/** A round badge with the picture of this kind, as a canvas */
export function makeEmblem(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = SPRITE_PX;
  const g = c.getContext('2d');
  g.translate(SPRITE_PX / 2, SPRITE_PX / 2);
  g.scale(SPRITE_PX / 100, SPRITE_PX / 100);
  g.lineJoin = g.lineCap = 'round';
  const [back, picture] = EMBLEMS[kind];
  circle(g, 0, 0, 48, INK, 0);
  circle(g, 0, 0, 45, '#fff', 0);
  circle(g, 0, 0, 42, back, 0);
  g.scale(0.94, 0.94);
  picture(g);
  return c;
}

export class Emblems {
  constructor(map) {
    this.places = map.places.map((p) => ({ ...p, pop: 0 }));
    // All made in advance: drawing one while you drive past it would cost time
    this.sprites = {};
    for (const p of this.places) if (p.kind !== 'windmill') this.sprites[p.kind] ||= makeEmblem(p.kind);
  }

  /** Draws the emblems in view; angle is the map's turn, player the one who makes them jump up */
  draw(ctx, view, time, dt, angle, player) {
    const near = [];
    for (const p of this.places) {
      const reach = p.r * 1.7;
      if (p.x < view.minX - reach || p.x > view.maxX + reach || p.y < view.minY - reach || p.y > view.maxY + reach) {
        p.pop = 0;
        continue;
      }
      const close = Math.hypot(p.x - player.x, p.y - player.y) < p.r + POP_DIST;
      p.pop += ((close ? 1 : 0) - p.pop) * Math.min(1, dt * 6);
      if (p.kind === 'windmill') this.drawWindmill(ctx, p, time, angle);
      else this.drawBadge(ctx, p, time, angle);
      if (p.name && p.pop > 0.3) near.push(p);
    }
    for (const p of near) this.drawName(ctx, p, angle);
  }

  drawBadge(ctx, p, time, angle) {
    const size = p.r * 2 * (1 + p.pop * 0.18);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-angle);
    ctx.beginPath();
    ctx.arc(p.r * 0.1 + p.pop * 0.5, p.r * 0.14 + p.pop * 0.8, size * 0.48, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20,10,30,0.3)';
    ctx.fill();
    ctx.rotate(Math.sin(time * 5) * 0.09 * p.pop); // a happy wiggle when you are close
    ctx.drawImage(this.sprites[p.kind], -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  /** The round cap of a windmill with four turning sails, which turn faster when you are close */
  drawWindmill(ctx, p, time, angle) {
    const span = Math.max(8, p.r * 1.7);
    p.turn = (p.turn ?? p.x) + (time - (p.last ?? time)) * (0.7 + p.pop * 2.5);
    p.last = time;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-angle);
    for (const shadow of [true, false]) {
      ctx.save();
      if (shadow) ctx.translate(0.9, 1.3);
      ctx.rotate(p.turn);
      ctx.lineWidth = 0.3;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        if (shadow) {
          ctx.fillStyle = 'rgba(20,10,30,0.3)';
          ctx.fillRect(0, -0.3, span, 2.3);
          continue;
        }
        ctx.fillStyle = '#fdf6e3';
        ctx.strokeStyle = INK;
        ctx.fillRect(span * 0.22, 0, span * 0.78, 1.9);
        ctx.strokeRect(span * 0.22, 0, span * 0.78, 1.9);
        ctx.beginPath();
        for (let k = 1; k < 6; k++) {
          const u = span * (0.22 + 0.13 * k);
          ctx.moveTo(u, 0);
          ctx.lineTo(u, 1.9);
        }
        ctx.lineWidth = 0.14;
        ctx.stroke();
        ctx.lineWidth = 0.3;
        ctx.fillStyle = '#9b4a2c';
        ctx.fillRect(0, -0.3, span, 0.6);
        ctx.strokeRect(0, -0.3, span, 0.6);
      }
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 1.3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd23e';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.35;
    ctx.stroke();
    ctx.restore();
  }

  /** The name on a small plate below the emblem */
  drawName(ctx, p, angle) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (p.pop - 0.3) * 2);
    ctx.translate(p.x, p.y);
    ctx.rotate(-angle);
    ctx.font = 'bold 2px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(p.name).width + 1.8;
    const y = p.r * 1.18 + 1.6;
    ctx.beginPath();
    roundRect(ctx, -w / 2, y - 1.6, w, 3.2, 1.2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 0.35;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillText(p.name, 0, y + 0.1);
    ctx.restore();
  }
}
