/**
 * What you see on the way to the vaults (ride.js): the walls of five caves under Gouda, what stands on the rails and hangs
 * over them, who lives there, and the molkar itself. The walls are painted once and go round: what sticks out on the right comes
 * back in on the left.
 */

import {
  INK, alpha, at, box, bricks, clipped, dark, disc, flame, garland, glow, gradient, leaf, letters, light, oval, planks, poly, rng, rounded, shape,
  star, stroke, tube, twinkle
} from './brush.js';
import { GOLD } from './parts.js';
import { drawCritter } from './folk.js';
import { drawHero } from './hero.js';
import { coin } from './wares.js';

const TAU = Math.PI * 2;
export const CAVE = { w: 18, h: 13 }; // the size of a painted wall, in units

/** Draws at x, and again a whole wall further on when it is near an edge */
const around = (ctx, x, y, reach, draw, turn = 0, s = 1) => {
  for (const d of [-CAVE.w, 0, CAVE.w]) if (x + d > -reach && x + d < CAVE.w + reach) at(ctx, x + d, y, draw, turn, s);
};

/** The same, but also over the top and the bottom: for rock that goes round in both directions */
const everywhere = (ctx, x, y, reach, draw, turn) => {
  for (const d of [-CAVE.h, 0, CAVE.h]) if (y + d > -reach && y + d < CAVE.h + reach) around(ctx, x, y + d, reach, draw, turn);
};

/** Layers of earth with stones in them */
function earth(ctx, r, colors, stones) {
  const { w, h } = CAVE;
  ctx.fillStyle = gradient(ctx, 0, 0, 0, h, ...colors);
  ctx.fillRect(0, 0, w, h);
  // The line between two layers
  const line = Array.from({ length: 10 }, (_, i) => {
    const [wave, turn] = [0.2 + r() * 0.35, r() * 6];
    return (x) => (i + 0.4) * (h / 9) + Math.sin((x / w) * TAU * 2 + turn) * wave + Math.sin((x / w) * TAU * 5 + turn * 2) * 0.12;
  });
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    for (let x = 0; x <= w + 0.01; x += 0.5) ctx.lineTo(x, line[i](x));
    for (let x = w; x >= -0.01; x -= 0.5) ctx.lineTo(x, line[i + 1](x));
    ctx.closePath();
    ctx.fillStyle = i % 2 ? 'rgba(20,8,24,0.17)' : 'rgba(255,220,170,0.07)';
    ctx.fill();
  }
  for (let i = 0; i < 70; i++) {
    const s = 0.08 + r() * r() * 0.5;
    const c = stones[Math.floor(r() * stones.length)];
    around(ctx, r() * w, r() * h, 1, () => {
      oval(ctx, 0, 0, s, s * 0.68, gradient(ctx, 0, -s, 0, s, light(c, 0.12), dark(c, 0.3)), 0.03, 0, 'rgba(20,10,30,0.6)');
      oval(ctx, -s * 0.3, -s * 0.28, s * 0.3, s * 0.12, 'rgba(255,240,214,0.18)', 0);
    }, r() * 3);
  }
}

/** Points of rock from above or below */
function spikes(ctx, r, y, size, color, up, n = 12) {
  for (let i = 0; i < n; i++) {
    const s = size * (0.45 + r() * 0.75);
    const w = 0.3 + s * 0.24;
    around(ctx, ((i + r() * 0.8) / n) * CAVE.w, y, 2, () => poly(ctx, [-w, 0, w, 0, w * 0.35, (up ? -s : s) * 0.6, 0.05, up ? -s : s, -w * 0.4, (up ? -s : s) * 0.55], gradient(ctx, -w, 0, w, 0, light(color, 0.12), color, dark(color, 0.35)), 0.05));
  }
}

const crystal = (ctx, s, color) => {
  for (const [x, k, t] of [[-0.3, 0.7, -0.35], [0.3, 0.6, 0.4], [0, 1, 0.04]]) at(ctx, x * s, 0, () => {
    poly(ctx, [-0.17 * s, 0, -0.2 * s, -k * s * 0.75, 0, -k * s, 0.2 * s, -k * s * 0.72, 0.17 * s, 0], gradient(ctx, -0.2 * s, 0, 0.2 * s, 0, light(color, 0.55), color, dark(color, 0.35)), 0.05);
    poly(ctx, [-0.02 * s, 0, -0.06 * s, -k * s * 0.7, 0, -k * s, 0.05 * s, -k * s * 0.7], 'rgba(255,255,255,0.35)', 0);
  }, t);
};

function cheese(ctx, r, turn = 0) {
  at(ctx, 0, 0, () => {
    disc(ctx, 0, 0, r, gradient(ctx, -r, -r, r, r, '#ffe98a', '#f2bd3a', '#c9861e'), 0.05);
    disc(ctx, 0, 0, r * 0.78, null, 0.03, 'rgba(160,96,20,0.45)');
    for (const [x, y, k] of [[-0.35, -0.2, 0.15], [0.3, -0.35, 0.1], [0.1, 0.35, 0.18], [0.42, 0.18, 0.08], [-0.3, 0.38, 0.09]]) disc(ctx, x * r, y * r, k * r, '#cf9526', 0.02);
    letters(ctx, 'GOUDA', 0, -0.02 * r, r * 0.3, { fill: '#8a4a14' });
  }, turn);
}

export const CAVES = {
  vleermuis: {
    rail: '#c8a0e8', deep: '#150b28', light: '#c8a0ff',
    paint(ctx, r) {
      const { w, h } = CAVE;
      earth(ctx, r, ['#3a2a66', '#4a2f70', '#2a1a4a'], ['#6a5a9a', '#5a4a8a', '#7a5a9a', '#4a3f7a']);
      // A hole in the roof, with the moon in it
      around(ctx, 5.2, 2.7, 3, () => {
        glow(ctx, 0, 0, 3.6, '#cfd8ff', 0.55);
        oval(ctx, 0, 0, 1.75, 1.35, gradient(ctx, 0, -1.3, 0, 1.3, '#1a2560', '#4a5ab0'), 0.1);
        disc(ctx, 0.35, -0.15, 0.62, '#fff3c4', 0.04);
        disc(ctx, 0.62, -0.28, 0.5, '#2a3880', 0);
        for (const [x, y] of [[-0.9, -0.5], [-0.6, 0.55], [-1.1, 0.2]]) twinkle(ctx, x, y, 0.16, '#ffffff');
      });
      spikes(ctx, r, 0, 2.6, '#54408a', false, 15);
      spikes(ctx, r, h, 1.8, '#41306e', true, 13);
      // Who sleeps upside down: small and far away, not like the ones that fly over the rails
      for (let i = 0; i < 9; i++) around(ctx, 0.9 + i * 2 + r() * 0.7, (i % 2 ? 1.9 : 3) + r() * 0.8, 1.4, () => {
        ctx.globalAlpha = 0.5;
        const c = ['#8f6ad0', '#6a78c8', '#a86ab0'][i % 3];
        stroke(ctx, [0, -2.4, 0, -0.62], INK, 0.05);
        for (const d of [-1, 1]) stroke(ctx, [d * 0.1, -0.7, d * 0.08, -0.4], INK, 0.07);
        shape(ctx, () => {
          ctx.moveTo(-0.26, -0.45);
          ctx.quadraticCurveTo(-0.5, 0.2, -0.05, 0.42);
          ctx.lineTo(0.05, 0.42);
          ctx.quadraticCurveTo(0.5, 0.2, 0.26, -0.45);
          ctx.closePath();
        }, gradient(ctx, 0, -0.5, 0, 0.5, light(c, 0.2), dark(c, 0.25)), 0.05);
        stroke(ctx, [0, -0.4, 0, 0.36], alpha('#1c1230', 0.5), 0.03);
        disc(ctx, 0, 0.55, 0.25, light(c, 0.15), 0.045);
        for (const d of [-1, 1]) {
          poly(ctx, [d * 0.08, 0.76, d * 0.22, 1, d * 0.24, 0.66], c, 0.035);
          stroke(ctx, [d * 0.15, 0.53, d * 0.06, 0.53], INK, 0.03);
        }
        if (i % 3 === 0) letters(ctx, 'z', 0.42, 0.1, 0.36, { fill: '#d8c8ff' });
      }, 0, 0.7);
      // Toadstools that give light
      for (let i = 0; i < 8; i++) around(ctx, r() * w, 9.6 + r() * 2.3, 1.4, () => {
        const c = ['#7ae8d8', '#ff9ad8', '#b8f07a'][i % 3];
        glow(ctx, 0, -0.3, 1.1, c, 0.5);
        box(ctx, -0.07, -0.3, 0.14, 0.4, 0.05, '#efe6ff', 0.03);
        shape(ctx, () => {
          ctx.moveTo(-0.36, -0.26);
          ctx.quadraticCurveTo(0, -0.88, 0.36, -0.26);
          ctx.closePath();
        }, c, 0.045);
        for (const x of [-0.13, 0.1]) disc(ctx, x, -0.4, 0.05, '#ffffff', 0);
      }, 0, 0.8 + r() * 0.6);
    }
  },
  klei: {
    rail: '#c9a06a', deep: '#1c1018', light: '#ffb45a',
    paint(ctx, r) {
      const { w, h } = CAVE;
      earth(ctx, r, ['#7a4f34', '#6b3f30', '#4a2a2c'], ['#9a7a5c', '#7a5a4a', '#8a6a6a', '#b08a64']);
      // Roots from above, with the cellars of the Markt over them
      for (let i = 0; i < 26; i++) {
        const l = 0.8 + r() * 2.6;
        around(ctx, r() * w, -0.2, 2, () => tube(ctx, () => {
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(0.4 - r() * 0.8, l * 0.4, 0.4 - r() * 0.8, l * 0.7, 0.7 - r() * 1.4, l);
        }, '#5a3a24', 0.05 + r() * 0.09, 0.025));
      }
      // What got lost in a thousand years: a clay pipe, a pot, a boot, a tile, a clog, and who lived here first
      around(ctx, 2.6, 4.1, 2, () => {
        stroke(ctx, [-0.8, 0, 0.55, 0.05], INK, 0.16);
        stroke(ctx, [-0.8, 0, 0.55, 0.05], '#f6efe0', 0.09);
        shape(ctx, () => {
          ctx.moveTo(0.42, 0.1);
          ctx.quadraticCurveTo(0.45, -0.38, 0.5, -0.42);
          ctx.lineTo(0.86, -0.42);
          ctx.quadraticCurveTo(0.9, 0.12, 0.6, 0.14);
          ctx.closePath();
        }, '#f6efe0', 0.045);
      }, 0.35);
      around(ctx, 6.4, 9.6, 2, () => {
        shape(ctx, () => {
          ctx.moveTo(-0.3, -0.6);
          ctx.bezierCurveTo(-0.95, -0.2, -0.7, 0.6, 0, 0.6);
          ctx.bezierCurveTo(0.7, 0.6, 0.95, -0.2, 0.3, -0.6);
          ctx.closePath();
        }, gradient(ctx, -0.7, 0, 0.7, 0, '#e0a070', '#a8603c'), 0.055);
        for (const [x, y] of [[-0.25, -0.62], [0.05, -0.7], [0.28, -0.6], [0.55, -0.55], [0.75, -0.2]]) coin(ctx, x, y, 0.16, 0.5);
      }, -0.4);
      around(ctx, 10.9, 3.4, 1, () => {
        box(ctx, -0.45, -0.45, 0.9, 0.9, 0.05, '#f4f8ff', 0.045);
        for (const a of [0, 1, 2, 3]) at(ctx, 0, 0, () => leaf(ctx, 0.22, 0, 0.16, 0, '#3a63c0'), a * 1.571);
        disc(ctx, 0, 0, 0.1, '#3a63c0', 0);
        for (const [x, y] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) disc(ctx, x, y, 0.08, '#3a63c0', 0);
      }, 0.3);
      around(ctx, 15.8, 9.2, 2, () => shape(ctx, () => {
        ctx.moveTo(-0.75, -0.05);
        ctx.quadraticCurveTo(-0.7, 0.35, 0, 0.32);
        ctx.quadraticCurveTo(0.7, 0.3, 0.95, -0.25);
        ctx.quadraticCurveTo(0.5, -0.05, 0.3, -0.2);
        ctx.quadraticCurveTo(-0.1, -0.45, -0.75, -0.3);
        ctx.closePath();
      }, '#e8c060', 0.055), 0.25);
      // A dinosaur, fast asleep for 66 million years
      around(ctx, 13.2, 6.4, 4, () => {
        const bone = '#f4ead0';
        for (let i = 0; i < 9; i++) {
          const x = -1.2 + i * 0.32;
          const y = -Math.sin((i / 8) * Math.PI) * 0.35;
          if (i > 1 && i < 7) tube(ctx, () => {
            ctx.moveTo(x, y);
            ctx.quadraticCurveTo(x + 0.22, y + 0.4, x + 0.02, y + 0.72);
          }, bone, 0.06, 0.025);
          disc(ctx, x, y, 0.11, bone, 0.035);
        }
        for (let i = 0; i < 6; i++) disc(ctx, 1.65 + i * 0.27, 0.05 + i * i * 0.028, 0.095 - i * 0.012, bone, 0.03);
        shape(ctx, () => {
          ctx.moveTo(-1.25, -0.35);
          ctx.bezierCurveTo(-1.6, -0.85, -2.3, -0.7, -2.65, -0.15);
          ctx.lineTo(-2.5, 0.08);
          ctx.lineTo(-1.6, 0.12);
          ctx.closePath();
        }, bone, 0.05);
        disc(ctx, -1.75, -0.3, 0.13, '#4a2a2c', 0.03);
        for (let i = 0; i < 6; i++) poly(ctx, [-2.5 + i * 0.15, 0.07, -2.4 + i * 0.15, 0.07, -2.45 + i * 0.15, 0.24], '#ffffff', 0.02);
        for (const [x, d] of [[-0.8, -0.25], [0.95, 0.3]]) tube(ctx, () => {
          ctx.moveTo(x, 0.1);
          ctx.lineTo(x + d, 0.75);
          ctx.lineTo(x + d * 0.2, 1.25);
        }, bone, 0.11, 0.035);
      }, 0.05);
      ctx.fillStyle = gradient(ctx, 0, 0, 0, h, 'rgba(28,10,40,0.35)', 'rgba(28,10,40,0.05)', 'rgba(20,8,30,0.55)');
      ctx.fillRect(0, 0, w, h);
    }
  },
  kaas: {
    rail: '#d9a94a', deep: '#241208', light: '#ffc45c',
    paint(ctx, r) {
      const { w, h } = CAVE;
      bricks(ctx, 0, 0, w, h, '#9a6242', r, { h: 0.32, w: 0.75 });
      // Three vaults with shelves full of cheese
      for (let i = 0; i < 3; i++) {
        const x = i * 6 + 0.25;
        const arch = () => {
          ctx.moveTo(x, h);
          ctx.lineTo(x, 4.2);
          ctx.bezierCurveTo(x, 0.4, x + 4.9, 0.4, x + 4.9, 4.2);
          ctx.lineTo(x + 4.9, h);
          ctx.closePath();
        };
        shape(ctx, arch, gradient(ctx, 0, 1, 0, h, '#5a3020', '#3a1c1a'), 0.14);
        clipped(ctx, arch, () => {
          for (let y = 3; y < h; y += 1.65) {
            for (let cx = x + 0.62; cx < x + 4.8; cx += 1.06) if (r() < 0.86) {
              const s = 0.4 + r() * 0.08;
              at(ctx, cx, y - s - 0.05, () => {
                box(ctx, -s, -s * 0.52, s * 2, s * 1.5, s * 0.46, gradient(ctx, 0, -s, 0, s, ...(r() < 0.18 ? ['#ff8a70', '#d8402e', '#8a2030'] : ['#ffe98a', '#f2b52e', '#b8741c'])), 0.045);
                oval(ctx, -s * 0.3, -s * 0.28, s * 0.36, s * 0.1, 'rgba(255,255,240,0.5)', 0);
              });
            }
            box(ctx, x - 0.2, y, 5.3, 0.16, 0.02, '#a86a3a', 0.045);
          }
          ctx.fillStyle = gradient(ctx, x, 0, x + 4.9, 0, 'rgba(24,8,20,0.55)', 'rgba(24,8,20,0)', 'rgba(24,8,20,0.55)');
          ctx.fillRect(x, 0, 4.9, h);
        });
        shape(ctx, arch, null, 0.14);
        flame(ctx, x + 5.45, 4.5, 0.6, 1, i);
        box(ctx, x + 5.3, 4.5, 0.3, 0.7, 0.04, '#f6e3b4', 0.045);
      }
      ctx.fillStyle = gradient(ctx, 0, 0, 0, h, 'rgba(40,14,40,0.4)', 'rgba(60,20,20,0.05)', 'rgba(30,10,24,0.5)');
      ctx.fillRect(0, 0, w, h);
    }
  },
  meer: {
    rail: '#8fd0e8', deep: '#08163a', light: '#7ae0ff',
    paint(ctx, r) {
      const { w, h } = CAVE;
      earth(ctx, r, ['#1c3a5a', '#234a78', '#16294f'], ['#3a6a8a', '#2f5a7a', '#4a7a9a']);
      spikes(ctx, r, -0.1, 3.2, '#2c5a7c', false, 13);
      spikes(ctx, r, -0.1, 1.8, '#3f7a9a', false, 9);
      // The lake
      const y = 8.2;
      ctx.fillStyle = gradient(ctx, 0, y, 0, h, '#5ad8e8', [0.12, '#2a8ac0'], '#0c2a5c');
      ctx.fillRect(0, y, w, h - y);
      for (let i = 0; i < 44; i++) {
        const wy = y + 0.12 + r() * r() * 4;
        around(ctx, r() * w, wy, 1.5, () => oval(ctx, 0, 0, 0.3 + r() * 0.7, 0.03, `rgba(214,255,255,${0.12 + r() * 0.3})`, 0));
      }
      spikes(ctx, r, y + 0.1, 1.3, '#2a5474', true, 8);
      // Mushrooms that give light
      for (let i = 0; i < 9; i++) {
        const s = 0.5 + r() * 0.9;
        const c = ['#ff8ad8', '#8affd0', '#b89aff'][i % 3];
        around(ctx, ((i + r() * 0.6) / 9) * w, y + 0.16, 2.5, () => {
          glow(ctx, 0, -s * 0.9, s * 1.9, c, 0.5);
          shape(ctx, () => {
            ctx.moveTo(-0.09 * s, 0);
            ctx.quadraticCurveTo(-0.03, -s * 0.5, -0.09 * s, -s);
            ctx.lineTo(0.09 * s, -s);
            ctx.quadraticCurveTo(0.15 * s, -s * 0.5, 0.11 * s, 0);
          }, '#e8fff8', 0.045);
          shape(ctx, () => {
            ctx.moveTo(-0.52 * s, -s * 0.9);
            ctx.bezierCurveTo(-0.45 * s, -s * 1.55, 0.45 * s, -s * 1.55, 0.52 * s, -s * 0.9);
            ctx.quadraticCurveTo(0, -s * 0.75, -0.52 * s, -s * 0.9);
          }, gradient(ctx, 0, -s * 1.5, 0, -s * 0.8, light(c, 0.5), c), 0.05);
          for (const [x, d] of [[-0.24, 1.08], [0.05, 1.24], [0.26, 1.05]]) disc(ctx, x * s, -s * d, 0.06 * s, 'rgba(255,255,255,0.85)', 0);
        });
      }
      // Glow-worms on the ceiling
      for (let i = 0; i < 60; i++) {
        const big = 0.22 + r() * 0.2;
        around(ctx, r() * w, r() * 4.6, 0.5, () => {
          glow(ctx, 0, 0, big, '#a0ffe8', 0.8);
          disc(ctx, 0, 0, 0.025, '#ffffff', 0);
        });
      }
    }
  },
  disco: {
    rail: '#ff9ad8', deep: '#1a0834', light: '#ff7ae0',
    paint(ctx, r) {
      const { w, h } = CAVE;
      earth(ctx, r, ['#4a1f6a', '#5a2a80', '#2c1250'], ['#7a4aa8', '#6a3a90', '#8a5ab8']);
      // Beams of light
      for (let i = 0; i < 7; i++) {
        const x = ((i + 0.5) / 7) * w;
        around(ctx, x, -0.3, 6, () => {
          ctx.globalCompositeOperation = 'lighter';
          poly(ctx, [-0.1, 0, 0.1, 0, 2.2, h + 1, 0.2, h + 1], gradient(ctx, 0, 0, 0, h, alpha(['#ff4ad0', '#4ad8ff', '#ffe04a', '#7aff8a'][i % 4], 0.5), alpha(['#ff4ad0', '#4ad8ff', '#ffe04a', '#7aff8a'][i % 4], 0)), 0);
          ctx.globalCompositeOperation = 'source-over';
        }, (r() - 0.5) * 0.9);
      }
      // Loudspeakers in the wall, and spots from the ball
      for (const [x, y, s] of [[3, 5.4, 1.2], [11.8, 4.6, 1.35], [7.4, 9.8, 1]]) around(ctx, x, y, 2, () => {
        box(ctx, -0.8, -1.3, 1.6, 2.6, 0.12, gradient(ctx, -0.8, 0, 0.8, 0, '#4a3a5c', '#241a38'), 0.07);
        for (const [cy, cr] of [[0.45, 0.6], [-0.72, 0.35]]) {
          disc(ctx, 0, cy, cr, '#171024', 0.05);
          disc(ctx, 0, cy, cr * 0.75, gradient(ctx, 0, cy - cr, 0, cy + cr, '#6a5a80', '#2c2040'), 0.03);
          disc(ctx, 0, cy, cr * 0.28, '#ff7ae0', 0.03);
        }
      }, (r() - 0.5) * 0.12, s);
      for (let i = 0; i < 80; i++) around(ctx, r() * w, r() * h, 1, () => oval(ctx, 0, 0, 0.12, 0.09, ['rgba(255,220,255,0.4)', 'rgba(140,230,255,0.35)', 'rgba(255,240,140,0.35)'][i % 3], 0), 0.4);
      spikes(ctx, r, -0.1, 1.7, '#3a1a5c', false, 11);
    }
  },
  kristal: {
    rail: '#c8f0ff', deep: '#0c1238', light: '#b8f0ff',
    paint(ctx, r) {
      const { w, h } = CAVE;
      earth(ctx, r, ['#1c4a5c', '#2a5f7a', '#1c2f5c'], ['#4a8a9a', '#3a6a90', '#5a9ab0']);
      const colors = ['#ff8ad0', '#7ae8ff', '#ffe07a', '#b08aff', '#8affc0'];
      for (let i = 0; i < 30; i++) {
        const s = 0.7 + r() * 1.7;
        const c = colors[i % 5];
        const up = i % 3;
        const x = ((i * 0.618) % 1) * w;
        const y = up ? 3 + r() * (h - 3) : -0.1;
        around(ctx, x, y, 3, () => {
          glow(ctx, 0, -s * 0.5, s * 1.6, c, 0.4);
          crystal(ctx, s, c);
        }, up ? (r() - 0.5) * 1.3 : Math.PI + (r() - 0.5) * 0.6);
      }
      ctx.fillStyle = gradient(ctx, 0, 0, 0, h, 'rgba(12,10,50,0.3)', 'rgba(12,10,50,0)', 'rgba(12,10,50,0.45)');
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 50; i++) twinkle(ctx, r() * w, r() * h, 0.06 + r() * 0.13, '#ffffff', 0.5 + r() * 0.5);
    }
  }
};

/** The rock around the tunnels: with shells of long ago, a bit of gold, and somebody who lives there */
function paintRock(ctx, r) {
  const { w, h } = CAVE;
  ctx.fillStyle = '#4a3448';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const [a, b] = [0.8 + r() * 1.8, 0.4 + r() * 0.9];
    everywhere(ctx, r() * w, r() * h, 3, () => oval(ctx, 0, 0, a, b, i % 2 ? 'rgba(24,10,36,0.13)' : 'rgba(255,206,170,0.06)', 0), r() * 3);
  }
  for (let i = 0; i < 95; i++) {
    const s = 0.1 + r() * r() * 0.55;
    const c = ['#6a5068', '#5a4060', '#7a5c68', '#5c4a72'][i % 4];
    const pts = Array.from({ length: 7 }, (_, j) => [Math.cos(j * 0.898) * s * (0.75 + r() * 0.4), Math.sin(j * 0.898) * s * (0.55 + r() * 0.3)]).flat();
    everywhere(ctx, r() * w, r() * h, 1, () => {
      poly(ctx, pts, gradient(ctx, 0, -s, 0, s, light(c, 0.16), dark(c, 0.25)), 0.035, 'rgba(24,12,36,0.75)');
      oval(ctx, -s * 0.25, -s * 0.26, s * 0.3, s * 0.09, 'rgba(255,236,214,0.2)', 0, -0.2);
    }, r() * 0.8);
  }
  for (const [x, y, s] of [[3.4, 2.6, 0.62], [12.6, 6.2, 0.8], [7.2, 10.6, 0.55]]) everywhere(ctx, x, y, 1.5, () => {
    disc(ctx, 0, 0, s, '#d9c0a0', 0.05);
    ctx.beginPath();
    for (let a = 0; a < 15; a += 0.3) ctx.lineTo(Math.cos(a) * s * (1 - a / 16) * 0.86, Math.sin(a) * s * (1 - a / 16) * 0.86);
    ctx.lineWidth = 0.05;
    ctx.strokeStyle = '#7a5a48';
    ctx.stroke();
  }, x);
  for (let i = 0; i < 16; i++) everywhere(ctx, r() * w, r() * h, 1, () => {
    poly(ctx, [-0.16, 0.02, -0.05, -0.13, 0.12, -0.09, 0.17, 0.06, 0, 0.14], '#f2bd3a', 0.03);
    twinkle(ctx, 0.05, -0.05, 0.14, '#fff8d0');
  }, r() * 6);
  // A small door with light behind it
  for (const [x, y, c] of [[9.6, 3.1, '#5a8a3a'], [1.6, 8.4, '#a8433f'], [15.6, 10.4, '#3f6fc0']]) everywhere(ctx, x, y, 2, () => {
    glow(ctx, 0.62, -0.5, 1.1, '#ffc45c', 0.6);
    shape(ctx, () => {
      ctx.moveTo(-0.32, 0.1);
      ctx.lineTo(-0.32, -0.5);
      ctx.arc(0, -0.5, 0.32, Math.PI, 0);
      ctx.lineTo(0.32, 0.1);
      ctx.closePath();
    }, c, 0.06);
    disc(ctx, 0.17, -0.25, 0.045, GOLD, 0.015);
    disc(ctx, 0.66, -0.52, 0.17, '#ffe9a0', 0.045);
    stroke(ctx, [0.5, -0.52, 0.82, -0.52], INK, 0.03);
    stroke(ctx, [0.66, -0.68, 0.66, -0.36], INK, 0.03);
    box(ctx, -0.45, 0.08, 0.9, 0.12, 0.03, '#a8909c', 0.04);
  });
}

/** The wall of a cave as a canvas, or the rock around the tunnels; px: pixels in a unit */
export function paintCave(id, px) {
  const c = document.createElement('canvas');
  c.width = Math.round(CAVE.w * px);
  c.height = Math.round(CAVE.h * px);
  const ctx = c.getContext('2d');
  ctx.setTransform(px, 0, 0, px, 0, 0);
  ctx.lineCap = 'round';
  const r = rng(id.length * 13 + 5);
  if (CAVES[id]) CAVES[id].paint(ctx, r);
  else paintRock(ctx, r);
  return c;
}

// ---------- On the rails and over them. (0, 0) is on the rails ----------

/** Yellow and black stripes: careful! */
const stripes = (ctx, x, y, w, h) => {
  clipped(ctx, () => rounded(ctx, x, y, w, h, 0.05), () => {
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(x, y, w, h);
    for (let d = -h; d < w; d += h * 1.5) poly(ctx, [x + d, y + h, x + d + h * 0.75, y + h, x + d + h * 1.75, y, x + d + h, y], INK, 0);
  });
  shape(ctx, () => rounded(ctx, x, y, w, h, 0.05), null, 0.055);
};
const chains = (ctx, xs, y0, y1) => {
  for (const x of xs) {
    stroke(ctx, [x, y0, x, y1], INK, 0.13);
    for (let y = y1; y > y0; y -= 0.24) oval(ctx, x, y, 0.045, 0.1, '#b0b6c4', 0.018);
  }
};

const LOW = -1.42; // how low something hangs that you have to duck for

export const THINGS = {
  bat(ctx, time) {
    const flap = Math.sin(time * 14);
    at(ctx, 0, -3.1 + Math.sin(time * 3) * 0.12, () => {
      glow(ctx, 0, 0, 1.5, '#ff7a6a', 0.6);
      for (const d of [-1, 1]) at(ctx, d * 0.16, 0, () => shape(ctx, () => {
        ctx.moveTo(0, -0.12);
        ctx.quadraticCurveTo(0.45, -0.5 - flap * 0.35, 0.95, -0.2 - flap * 0.45);
        ctx.quadraticCurveTo(0.8, 0.02 - flap * 0.2, 0.62, 0.14 - flap * 0.22);
        ctx.quadraticCurveTo(0.48, 0, 0.36, 0.2 - flap * 0.1);
        ctx.quadraticCurveTo(0.2, 0.06, 0, 0.2);
        ctx.closePath();
      }, '#d9405a', 0.05), 0, d, 1);
      for (const d of [-1, 1]) poly(ctx, [d * 0.06, -0.24, d * 0.26, -0.52, d * 0.28, -0.12], '#f0647a', 0.045);
      oval(ctx, 0, 0, 0.31, 0.33, gradient(ctx, 0, -0.3, 0, 0.3, '#ff8a92', '#c4304e'), 0.05);
      for (const d of [-1, 1]) {
        disc(ctx, d * 0.12, -0.06, 0.095, '#fff', 0.025);
        disc(ctx, d * 0.1, -0.04, 0.045, INK, 0);
        poly(ctx, [d * 0.04, 0.12, d * 0.11, 0.12, d * 0.075, 0.21], '#fff', 0.015);
      }
    });
  },
  crate(ctx) {
    clipped(ctx, () => ctx.rect(-0.45, -0.86, 0.9, 0.86), () => planks(ctx, -0.45, -0.86, 0.9, 0.86, '#c98a4c', rng(5), 0.24, false));
    shape(ctx, () => ctx.rect(-0.45, -0.86, 0.9, 0.86), null, 0.06);
    stroke(ctx, [-0.4, -0.06, 0.4, -0.8], '#8a5430', 0.1);
    letters(ctx, 'SOKKEN', 0, -0.43, 0.2, { fill: '#fff3c4', edge: INK, line: 0.2 });
  },
  cheese(ctx, time) {
    at(ctx, 0, -0.52, () => cheese(ctx, 0.52, -time * 5));
  },
  beam(ctx) {
    chains(ctx, [-0.7, 0.7], LOW - 7, LOW - 0.4);
    stripes(ctx, -1.05, LOW - 0.5, 2.1, 0.5);
    letters(ctx, 'AU!', 0, LOW - 0.72, 0.3, { fill: '#ffe9a0', edge: INK, line: 0.24 });
  },
  shelf(ctx) {
    chains(ctx, [-0.95, 0.95], LOW - 7, LOW - 0.1);
    for (const x of [-0.75, 0, 0.75]) at(ctx, x, LOW - 0.52, () => cheese(ctx, 0.36, x));
    stripes(ctx, -1.25, LOW - 0.2, 2.5, 0.2);
  },
  rock(ctx) {
    for (const [x, l, w] of [[-0.75, 0.35, 0.5], [0.72, 0.5, 0.5], [0, 0, 0.7]]) {
      poly(ctx, [x - w, LOW - 7, x + w, LOW - 7, x + w * 0.5, LOW - 2.4 - l, x + 0.12, LOW - l, x - 0.1, LOW - l, x - w * 0.55, LOW - 2.2 - l], gradient(ctx, x - w, 0, x + w, 0, '#6ab0d0', '#3a7aa0', '#1f4a70'), 0.06);
    }
    for (const y of [-1.2, -2.2]) stroke(ctx, [-0.3, LOW + y, 0.3, LOW + y + 0.12], 'rgba(255,255,255,0.3)', 0.05);
  },
  ball(ctx, time) {
    chains(ctx, [0], LOW - 7, LOW - 1.6);
    const y = LOW - 0.82;
    glow(ctx, 0, y, 2.6, '#ffffff', 0.45 + Math.sin(time * 6) * 0.1);
    disc(ctx, 0, y, 0.82, gradient(ctx, -0.6, y - 0.6, 0.6, y + 0.6, '#ffffff', '#c0b0e0', '#6a5a9a'), 0.06);
    clipped(ctx, () => ctx.arc(0, y, 0.79, 0, TAU), () => {
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
        const on = (i * 7 + j * 3 + Math.floor(time * 6)) % 5;
        ctx.fillStyle = ['#ffffff', '#ff9ae0', '#8ae8ff', '#ffe98a', '#c8b8f0'][on];
        ctx.fillRect(-0.8 + i * 0.18, y - 0.8 + j * 0.18, 0.15, 0.15);
      }
      const g = ctx.createRadialGradient(-0.25, y - 0.3, 0.1, 0, y, 0.85);
      g.addColorStop(0, 'rgba(255,255,255,0.6)');
      g.addColorStop(1, 'rgba(40,10,80,0.55)');
      ctx.fillStyle = g;
      ctx.fillRect(-1, y - 1, 2, 2);
    });
    shape(ctx, () => ctx.arc(0, y, 0.82, 0, TAU), null, 0.06);
  },
  crystal(ctx, time) {
    for (const [x, s, c] of [[-0.6, 2.1, '#ff8ad0'], [0.6, 1.9, '#ffe07a'], [0, 2.9, '#7ae8ff']]) at(ctx, x, LOW - s, () => {
      glow(ctx, 0, -s * 0.5, s * 1.1, c, 0.5 + Math.sin(time * 4 + x) * 0.1);
      poly(ctx, [-0.35, 0, -0.42, -s * 0.72, 0, -s, 0.42, -s * 0.72, 0.35, 0], gradient(ctx, -0.4, 0, 0.4, 0, light(c, 0.6), c, dark(c, 0.3)), 0.06);
      poly(ctx, [-0.05, 0, -0.1, -s * 0.7, 0, -s, 0.12, -s * 0.7, 0.08, 0], 'rgba(255,255,255,0.4)', 0);
    }, Math.PI);
    chains(ctx, [0], LOW - 7, LOW - 2.9);
  }
};

/** A sign beside the rails: an arrow up (jump) or down (duck); up is null: do not jump here */
export function drawSign(ctx, up, time) {
  stroke(ctx, [0, 0.4, 0, -1.5], INK, 0.16);
  stroke(ctx, [0, 0.4, 0, -1.5], '#c98a4c', 0.09);
  at(ctx, 0, -1.95, () => {
    glow(ctx, 0, 0, 1.3, up ? '#7aff9a' : '#ffb45a', 0.4 + Math.sin(time * 6) * 0.15);
    if (up === null) disc(ctx, 0, 0, 0.6, '#d8303a', 0.06);
    else box(ctx, -0.52, -0.52, 1.04, 1.04, 0.16, up ? '#3fae5a' : '#e8803a', 0.06);
    at(ctx, 0, 0, () => poly(ctx, [0, -0.36, 0.36, 0.04, 0.14, 0.04, 0.14, 0.34, -0.14, 0.34, -0.14, 0.04, -0.36, 0.04], '#ffffff', 0.04), up === false ? Math.PI : 0, up === null ? 0.85 : 1);
    if (up === null) for (const [w, c] of [[0.24, INK], [0.14, '#ffd23f']]) stroke(ctx, [-0.4, 0.4, 0.4, -0.4], c, w);
  }, 0.05);
}

// ---------- Who lives there. (0, 0) is on the ground beside the rails ----------

/** In front of the rails, in the water; the others are behind them */
export const IN_WATER = ['fish', 'frogs'];

export const SIGHTS = {
  digger(ctx, time) {
    disc(ctx, 0, -1.1, 1.15, '#1c1018', 0.08);
    at(ctx, 0, -0.35, () => drawCritter(ctx, 'mole', { bust: true, time, seed: 1, hat: 'cap' }), 0, 1.25);
    at(ctx, 0.75, -1.1, () => {
      stroke(ctx, [0, 0.8, 0, -0.6], INK, 0.13);
      stroke(ctx, [0, 0.8, 0, -0.6], '#c98a4c', 0.07);
      poly(ctx, [-0.22, -0.6, 0.22, -0.6, 0.16, -1.05, 0, -1.2, -0.16, -1.05], '#c0c6d2', 0.05);
    }, Math.sin(time * 3) * 0.25);
    ctx.fillStyle = '#5a3828';
    shape(ctx, () => ctx.ellipse(0, 0, 1.5, 0.42, 0, Math.PI, TAU), '#6b4532', 0.06);
  },
  bone(ctx) {
    at(ctx, 0, -0.5, () => {
      stroke(ctx, [-0.6, 0, 0.6, 0], INK, 0.32);
      for (const x of [-0.6, 0.6]) for (const y of [-0.13, 0.13]) disc(ctx, x, y, 0.19, '#f4ead0', 0.05);
      stroke(ctx, [-0.6, 0, 0.6, 0], '#f4ead0', 0.22);
    }, -0.5);
  },
  mice(ctx, time) {
    for (const [x, y, s] of [[-0.7, 0, 0.62], [0.65, 0, 0.62], [0, -1.02, 0.62]]) at(ctx, x, y - s, () => cheese(ctx, s, x * 0.4));
    for (const [x, y, k] of [[-0.95, -1.2, 1], [0.1, -2.2, 2], [0.95, -1.2, 3]]) at(ctx, x, y - Math.abs(Math.sin(time * 5 + k * 2)) * 0.35, () => drawCritter(ctx, 'mouse', { time, seed: k, style: { coat: ['#3f6fc0', '#c4405e', '#2f8f6a'][k - 1] } }), 0, k % 2 ? 0.8 : -0.8, 0.8);
  },
  fish(ctx, time) {
    const k = (time * 0.42) % 1;
    if (k < 0.7) {
      const j = k / 0.7;
      at(ctx, -2 + j * 4, 1 - Math.sin(j * Math.PI) * 3.6, () => {
        glow(ctx, 0, 0, 1.7, '#ffb45a', 0.6);
        poly(ctx, [-0.62, 0, -1.15, -0.4, -1, 0, -1.15, 0.4], '#ff9a4a', 0.05);
        shape(ctx, () => {
          ctx.moveTo(0.85, 0);
          ctx.bezierCurveTo(0.4, -0.55, -0.4, -0.5, -0.75, 0);
          ctx.bezierCurveTo(-0.4, 0.5, 0.4, 0.55, 0.85, 0);
        }, gradient(ctx, 0, -0.5, 0, 0.5, '#ffd98a', '#ff8a4a'), 0.055);
        for (const x of [-0.25, 0.05]) stroke(ctx, [x, -0.32, x + 0.12, 0, x, 0.32], 'rgba(255,255,255,0.6)', 0.06);
        disc(ctx, 0.48, -0.08, 0.1, '#fff', 0.03);
        disc(ctx, 0.51, -0.08, 0.05, INK, 0);
      }, -1 + j * 2.1);
    }
    for (const x of [-2, 2]) for (let i = 0; i < 3; i++) oval(ctx, x, 1, 0.3 + i * 0.3 + ((time * 0.6) % 0.3), 0.08 + i * 0.05, null, 0.035, 0, 'rgba(200,255,255,0.5)');
  },
  frogs(ctx, time) {
    for (const [x, y, k] of [[-1.5, 0.9, 1], [0, 1.15, 2], [1.5, 0.9, 3]]) {
      oval(ctx, x, y, 0.75, 0.2, '#3f9a5a', 0.05);
      at(ctx, x, y, () => drawCritter(ctx, 'frog', { time, talk: true, seed: k, hat: 'bowl' }), 0, k < 3 ? 0.95 : -0.95, 0.95);
      for (let i = 0; i < 2; i++) {
        const q = (time * 0.5 + i * 0.5 + k * 0.2) % 1;
        letters(ctx, i ? '♪' : '♫', x + 0.4 + Math.sin(time * 2 + k) * 0.15, y - 1.7 - q * 1.2, 0.42, { fill: alpha('#c8fff0', 1 - q), font: 'system-ui, sans-serif' });
      }
    }
  },
  dancers(ctx, time) {
    box(ctx, -2.4, -0.1, 4.8, 0.5, 0.08, '#4a2a6a', 0.06);
    for (let i = 0; i < 8; i++) {
      const on = (i + Math.floor(time * 4)) % 3;
      box(ctx, -2.3 + i * 0.58, -0.04, 0.5, 0.36, 0.04, ['#ff7ae0', '#7ae8ff', '#ffe04a'][on], 0.03);
    }
    for (const [x, k] of [[-1.5, 1], [0, 2], [1.5, 3]]) at(ctx, x + Math.sin(time * 5 + k) * 0.18, -0.1 - Math.abs(Math.sin(time * 6 + k)) * 0.3, () => drawCritter(ctx, 'mole', { time, seed: k, walk: time * 9 + k, hat: ['bowl', 'cap', 'point'][k - 1], coat: ['#ffd23f', '#35b0a8', '#e2557f'][k - 1] }), Math.sin(time * 6 + k) * 0.22, k % 2 ? 1.05 : -1.05, 1.05);
    garland(ctx, -2.6, -2.9, 2.6, -2.9, 0.35, time, ['#ffd23f', '#ff7ac0', '#7ad8ff', '#a8e85a'], 10);
  }
};

// ---------- The molkar ----------

/**
 * The cart, with a mole at the front and you behind it; (0, 0) is on the rails, under its middle. o: time, roll (how far its wheels have
 * turned), duck (0 to 1), hero (for drawHero), wow, dizzy, empty (nobody in it)
 */
export function drawCart(ctx, o = {}) {
  const { time = 0, roll = 0, duck = 0 } = o;
  const low = duck * 0.8;
  if (!o.empty) {
    // You, with your arms up when it goes fast
    ctx.save();
    ctx.beginPath();
    ctx.rect(-3, -6, 6, 5.45);
    ctx.clip();
    at(ctx, -0.5, -0.46 + low, () => drawHero(ctx, { ...o.hero, time, floating: true, cheer: o.wow && !duck, wow: o.wow || o.dizzy }), 0, 0.98);
    at(ctx, 0.52, -0.8 + low * 0.75, () => drawCritter(ctx, 'mole', { bust: true, time, talk: o.talk, hat: 'cap', style: { trim: GOLD } }), 0, 0.98);
    ctx.restore();
    if (o.dizzy) for (let i = 0; i < 5; i++) {
      const a = time * 7 + i * 1.257;
      at(ctx, -0.45 + Math.cos(a) * 0.6, -2.3 + low + Math.sin(a) * 0.17, () => shape(ctx, () => star(ctx, 0, 0, 0.15), '#ffe27a', 0.025));
    }
  }
  // The body: planks with iron
  const body = () => {
    ctx.moveTo(-1.22, -1.02);
    ctx.lineTo(1.2, -1.02);
    ctx.quadraticCurveTo(1.42, -0.7, 1.05, -0.3);
    ctx.lineTo(-1, -0.3);
    ctx.quadraticCurveTo(-1.35, -0.7, -1.22, -1.02);
    ctx.closePath();
  };
  shape(ctx, body, gradient(ctx, 0, -1.05, 0, -0.25, '#d9543f', '#b0332e', '#7a1f2a'), 0.07);
  clipped(ctx, body, () => {
    for (const y of [-0.8, -0.55]) stroke(ctx, [-1.4, y, 1.5, y], 'rgba(50,10,20,0.4)', 0.03);
    for (const x of [-0.95, 0.95]) stroke(ctx, [x, -1.1, x, -0.2], GOLD, 0.09);
  });
  shape(ctx, () => rounded(ctx, -1.3, -1.12, 2.58, 0.19, 0.08), GOLD, 0.05);
  at(ctx, 0, -0.62, () => {
    disc(ctx, 0, 0, 0.25, '#fff3cf', 0.04);
    letters(ctx, '1272', 0, 0.01, 0.185, { fill: '#7a1f2a' });
  });
  // Lantern on the front
  stroke(ctx, [1.24, -0.85, 1.52, -0.95], INK, 0.09);
  disc(ctx, 1.6, -0.95, 0.17, '#fff3b0', 0.045);
  glow(ctx, 1.65, -0.95, 1.5, '#ffd98a', 0.75 + Math.sin(time * 9) * 0.06);
  for (const x of [-0.72, 0.72]) at(ctx, x, -0.2, () => {
    disc(ctx, 0, 0, 0.27, '#5a5268', 0.055);
    disc(ctx, 0, 0, 0.17, '#a8a4b8', 0.025);
    for (let i = 0; i < 3; i++) stroke(ctx, [Math.cos(i * 1.047) * 0.2, Math.sin(i * 1.047) * 0.2, -Math.cos(i * 1.047) * 0.2, -Math.sin(i * 1.047) * 0.2], '#4a4258', 0.04);
    disc(ctx, 0, 0, 0.06, GOLD, 0.02);
  }, roll / 0.27);
}

/** A mole under a bunch of balloons who lifts the cart back on the rails; (0, 0) is the top of the cart */
export function drawRescue(ctx, time) {
  for (const [x, y, c] of [[-0.5, -3.1, '#ff6a8a'], [0.45, -3.2, '#ffd23f'], [0, -3.6, '#5ac8ff'], [-0.15, -2.75, '#8ae06a']]) {
    stroke(ctx, [x, y + 0.4, 0, -1.7], INK, 0.03);
    oval(ctx, x, y, 0.36, 0.44, gradient(ctx, x - 0.3, y - 0.3, x + 0.3, y + 0.4, light(c, 0.5), c, dark(c, 0.2)), 0.045);
    oval(ctx, x - 0.13, y - 0.18, 0.07, 0.12, 'rgba(255,255,255,0.75)', 0, 0.4);
  }
  at(ctx, 0, -0.55, () => drawCritter(ctx, 'mole', { bust: true, time, talk: true, hat: 'bowl' }), 0, 0.85);
  stroke(ctx, [-0.35, -0.55, -0.7, 0], INK, 0.06);
  stroke(ctx, [0.35, -0.55, 0.7, 0], INK, 0.06);
}
