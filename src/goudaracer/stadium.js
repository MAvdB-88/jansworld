/**
 * The stadium around the athletics events (athletics.js), seen from the side: sky, trees, a stand full of people
 * who jump up and down when something happens, and the boards along the track.
 *
 * A view says what is on screen: { x (metres at the left edge), s (pixels per metre), w, h, ground (pixels from
 * the top to the far edge of the track), u (size of texts), time, cheer (0 to 1) }.
 */

const INK = '#2a2230';
const SHIRTS = ['#e8443a', '#3586e8', '#46b84f', '#f5c22e', '#b05ce8', '#ff8a3d', '#1f8a8a', '#f2f2f2', '#ff6fae'];
const SKIN = ['#f3c9a5', '#d9a071', '#8d5a3b', '#f7d7bd'];
const HAIR = ['#3b2414', '#6b4226', '#e8b04a', '#1d1d1d', '#a3522a'];
const BOARDS = [['AV GOUDA', '#f28c28'], ['🧀 GOUDSE KAAS', '#ffd23f'], ['HUP HUP HUP!', '#3586e8'], ['STROOPWAFELS', '#e8443a']];
const ROWS = 3;
const TILE = 12; // metres of stand that repeat
const BOARD = 5; // metres per board

export function text(ctx, s, x, y, size, color = '#fff', edge = INK) {
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (edge) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.2;
    ctx.strokeStyle = edge;
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

/** A row of people, drawn once into a picture that is repeated */
function crowdRow(row, s, dpr) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(TILE * s * dpr);
  canvas.height = Math.ceil(1.1 * s * dpr);
  const c = canvas.getContext('2d');
  c.scale(canvas.width / TILE, s * dpr);
  c.lineWidth = 0.04;
  c.strokeStyle = INK;
  const count = 18;
  for (let k = -1; k <= count; k++) {
    const i = (k + count) % count; // the ones at the ends are drawn on both sides, so the pictures fit together
    const n = i * 7 + row * 5;
    const x = ((k + 0.5 + (row % 2) * 0.35) * TILE) / count - 0.05;
    c.fillStyle = SHIRTS[n % SHIRTS.length];
    c.beginPath();
    c.ellipse(x, 0.92, 0.24, 0.36, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = SKIN[(n * 3 + row) % SKIN.length];
    c.beginPath();
    c.arc(x, 0.42, 0.18, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = HAIR[(n + i) % HAIR.length];
    c.beginPath();
    c.arc(x, 0.38, 0.19, Math.PI, Math.PI * 2);
    c.fill();
  }
  return canvas;
}

export class Stadium {
  constructor() {
    this.key = '';
    this.rows = [];
  }

  prepare(s, dpr) {
    const key = `${s.toFixed(2)}/${dpr}`;
    if (key === this.key) return;
    this.key = key;
    this.rows = Array.from({ length: ROWS }, (_, i) => crowdRow(i, s, dpr));
  }

  draw(ctx, view, dpr) {
    const { w, h, s, x, ground, time, cheer } = view;
    this.prepare(s, dpr);
    const sky = ctx.createLinearGradient(0, 0, 0, ground);
    sky.addColorStop(0, '#5db8f5');
    sky.addColorStop(1, '#d9f2ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, ground);
    // Things far away move slower: each has its own share of the camera's movement
    const each = (share, step, draw) => {
      const offset = x * share;
      for (let i = Math.floor(offset / step) - 1; i * step < offset + w / s + step; i++) draw((i * step - offset) * s, i);
    };
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    each(0.06, 7, (px, i) => {
      const y = ground - (5.4 + (Math.abs(i * 37) % 5) * 0.35) * s;
      ctx.beginPath();
      for (const [dx, dy, r] of [[0, 0, 0.45], [0.5, -0.2, 0.55], [1.1, 0, 0.42]]) {
        ctx.moveTo(px + (dx + r) * s, y + dy * s);
        ctx.arc(px + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
      }
      ctx.fill();
    });
    each(0.25, 1.7, (px, i) => {
      const r = 0.95 + (Math.abs(i * 13) % 4) * 0.13;
      ctx.fillStyle = i % 2 ? '#3f9a45' : '#4fae52';
      ctx.beginPath();
      ctx.arc(px, ground - 3.3 * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    });
    // The stand: steps with people, who jump when they cheer
    ctx.fillStyle = '#8b95a3';
    ctx.fillRect(0, ground - 3.5 * s, w, 3.5 * s);
    for (let row = ROWS - 1; row >= 0; row--) {
      const base = ground - (0.75 + row * 0.78) * s;
      ctx.fillStyle = row % 2 ? '#a9b3c0' : '#bcc5d0';
      ctx.fillRect(0, base, w, 0.8 * s);
      const hop = Math.abs(Math.sin(time * 8 + row * 1.7)) * 0.22 * cheer + Math.sin(time * 2 + row) * 0.02;
      each(0.8, TILE, (px) => ctx.drawImage(this.rows[row], px, base - (0.98 + hop) * s, TILE * s + 0.5, 1.1 * s));
    }
    // Boards along the track
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, ground - 0.8 * s, w, 0.8 * s);
    each(1, BOARD, (px, i) => {
      const [words, color] = BOARDS[((i % BOARDS.length) + BOARDS.length) % BOARDS.length];
      ctx.fillStyle = color;
      ctx.fillRect(px + 0.06 * s, ground - 0.75 * s, (BOARD - 0.12) * s, 0.65 * s);
      text(ctx, words, px + (BOARD / 2) * s, ground - 0.41 * s, 0.4 * s, color === '#ffd23f' ? INK : '#fff', null);
    });
    ctx.fillStyle = '#62c64c';
    ctx.fillRect(0, ground, w, h - ground);
    // Mown strips in the grass
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    each(1, 6, (px) => ctx.fillRect(px, ground, 3 * s, h - ground));
  }
}
