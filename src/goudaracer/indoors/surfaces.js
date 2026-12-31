/**
 * What floors are made of: planks, tiles, grass, water, ... Every surface fills a rectangle p = { x, y, w, h } in metres.
 * The pattern depends only on the place, so the picture tiles (stills.js) fit together without seams.
 */

/** A number from 0 to 1 that is always the same for the same place */
export function chance(a, b = 0, c = 0) {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

const fill = (ctx, p, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(p.x, p.y, p.w, p.h);
};

/** Calls each(i, j, x, y) for every square of size s that touches p */
function squares(p, s, each) {
  for (let i = Math.floor(p.x / s); i * s < p.x + p.w; i++) for (let j = Math.floor(p.y / s); j * s < p.y + p.h; j++) each(i, j, i * s, j * s);
}

/** Straight lines every s metres */
function lines(ctx, p, s, color, width, across = true, down = true) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  if (down) for (let x = Math.ceil(p.x / s) * s; x < p.x + p.w; x += s) ctx.moveTo(x, p.y), ctx.lineTo(x, p.y + p.h);
  if (across) for (let y = Math.ceil(p.y / s) * s; y < p.y + p.h; y += s) ctx.moveTo(p.x, y), ctx.lineTo(p.x + p.w, y);
  ctx.stroke();
}

/** Boards next to each other; upright: they run from top to bottom */
function boards(ctx, p, base, { wide = 0.42, long = 3.2, dark = 'rgba(50,25,10,0.28)', upright = false, shades = 0.1 } = {}) {
  fill(ctx, p, base);
  const [from, to, side0, side1] = upright ? [p.y, p.y + p.h, p.x, p.x + p.w] : [p.x, p.x + p.w, p.y, p.y + p.h];
  const rect = (u, v, w, h) => (upright ? ctx.fillRect(v, u, h, w) : ctx.fillRect(u, v, w, h));
  for (let j = Math.floor(side0 / wide); j * wide < side1; j++) {
    const v = j * wide;
    const shift = chance(j, 7) * long;
    for (let i = Math.floor((from - shift) / long); i * long + shift < to; i++) {
      const u = i * long + shift;
      const c = chance(i, j, 3);
      ctx.fillStyle = c < 0.5 ? `rgba(0,0,0,${c * shades})` : `rgba(255,255,255,${(c - 0.5) * shades * 1.6})`;
      rect(u, v, long, wide);
      ctx.fillStyle = dark;
      rect(u, v, 0.03, wide);
    }
    rect(from, v, to - from, 0.03);
  }
}

export const SURFACES = {
  plain: (ctx, p, [a = '#dddddd']) => fill(ctx, p, a),
  planks: (ctx, p, [a = '#d9a566']) => boards(ctx, p, a),
  oldplanks: (ctx, p, [a = '#b9814a']) => boards(ctx, p, a, { wide: 0.6, long: 4.5, shades: 0.2, dark: 'rgba(40,20,8,0.45)' }),
  deck: (ctx, p, [a = '#c99a62']) => boards(ctx, p, a, { wide: 0.36, long: 60, upright: true, shades: 0.14 }),
  stage: (ctx, p, [a = '#5a3a26']) => boards(ctx, p, a, { wide: 0.7, long: 5, shades: 0.12, dark: 'rgba(0,0,0,0.4)' }),

  /** Herringbone parquet, as in old schools and halls */
  parquet(ctx, p, [a = '#c98f52']) {
    fill(ctx, p, a);
    const s = 0.62;
    squares(p, s, (i, j, x, y) => {
      const flat = (i + j) % 2 === 0;
      for (let k = 0; k < 3; k++) {
        const c = chance(i, j, k);
        ctx.fillStyle = c < 0.5 ? `rgba(40,15,0,${0.05 + c * 0.16})` : `rgba(255,235,200,${(c - 0.5) * 0.24})`;
        if (flat) ctx.fillRect(x, y + (k * s) / 3, s, s / 3 - 0.02);
        else ctx.fillRect(x + (k * s) / 3, y, s / 3 - 0.02, s);
      }
    });
  },

  /** Large tiles in two colours, like a draughtboard */
  checker(ctx, p, [a = '#f1e7d3', b = '#e3d5ba', size = 1]) {
    fill(ctx, p, a);
    ctx.fillStyle = b;
    squares(p, size, (i, j, x, y) => (i + j) % 2 && ctx.fillRect(x, y, size, size));
    lines(ctx, p, size, 'rgba(60,40,30,0.12)', 0.03);
  },

  tiles(ctx, p, [a = '#e9eef2', line = 'rgba(60,60,80,0.18)', size = 0.6]) {
    fill(ctx, p, a);
    squares(p, size, (i, j, x, y) => {
      const c = chance(i, j);
      if (c > 0.3) return;
      ctx.fillStyle = `rgba(255,255,255,${0.1 + c * 0.6})`;
      ctx.fillRect(x, y, size, size);
    });
    lines(ctx, p, size, line, 0.04);
  },

  /** Smooth floors with specks: school and office */
  lino(ctx, p, [a = '#dfe3d6', speck = 'rgba(255,255,255,0.4)']) {
    fill(ctx, p, a);
    squares(p, 0.8, (i, j, x, y) => {
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = k ? speck : 'rgba(60,40,30,0.12)';
        const d = 0.04 + chance(i, j, k + 5) * 0.05;
        ctx.fillRect(x + chance(i, j, k) * 0.8, y + chance(i, j, k + 9) * 0.8, d * 1.6, d);
      }
    });
    lines(ctx, p, 4, 'rgba(60,40,30,0.08)', 0.04);
  },

  carpet(ctx, p, [a = '#8a9bb5', b = 'rgba(255,255,255,0.12)']) {
    fill(ctx, p, a);
    ctx.fillStyle = b;
    squares(p, 0.3, (i, j, x, y) => ctx.fillRect(x + (j % 2) * 0.15, y, 0.09, 0.09));
  },

  concrete(ctx, p, [a = '#c7c5c0']) {
    fill(ctx, p, a);
    squares(p, 1.3, (i, j, x, y) => {
      const c = chance(i, j, 2);
      ctx.fillStyle = c < 0.5 ? `rgba(0,0,0,${c * 0.05})` : `rgba(255,255,255,${(c - 0.5) * 0.12})`;
      ctx.beginPath();
      ctx.ellipse(x + chance(i, j) * 1.3, y + chance(j, i) * 1.3, 0.5 + c * 0.7, 0.35 + c * 0.4, c * 3, 0, Math.PI * 2);
      ctx.fill();
    });
    lines(ctx, p, 5, 'rgba(0,0,0,0.12)', 0.05);
  },

  grass(ctx, p, [a = '#7fb65a']) {
    fill(ctx, p, a);
    squares(p, 1.1, (i, j, x, y) => {
      const c = chance(i, j);
      ctx.fillStyle = c < 0.5 ? 'rgba(40,90,20,0.10)' : 'rgba(255,255,160,0.10)';
      ctx.beginPath();
      ctx.ellipse(x + c, y + chance(j, i) * 1.1, 0.75, 0.5, c * 3, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.strokeStyle = 'rgba(40,90,30,0.4)';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    squares(p, 1.1, (i, j, x, y) => {
      if (chance(i, j, 4) < 0.45) return;
      const u = x + chance(i, j, 6);
      const v = y + chance(i, j, 8);
      ctx.moveTo(u - 0.1, v - 0.16);
      ctx.lineTo(u, v);
      ctx.lineTo(u + 0.12, v - 0.2);
    });
    ctx.stroke();
  },

  /** Paving stones in the street and on the playground */
  paving(ctx, p, [a = '#c9b7a3', size = 0.62]) {
    fill(ctx, p, a);
    squares(p, size, (i, j, x, y) => {
      const c = chance(i, j);
      ctx.fillStyle = c < 0.5 ? `rgba(70,40,30,${c * 0.16})` : `rgba(255,255,255,${(c - 0.5) * 0.24})`;
      ctx.fillRect(x + (j % 2) * size * 0.5, y, size, size);
    });
    ctx.strokeStyle = 'rgba(70,50,40,0.22)';
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    squares(p, size, (i, j, x, y) => {
      ctx.moveTo(x, y);
      ctx.lineTo(x + size, y);
      ctx.moveTo(x + (j % 2) * size * 0.5, y);
      ctx.lineTo(x + (j % 2) * size * 0.5, y + size);
    });
    ctx.stroke();
  },

  sand(ctx, p, [a = '#ecd49a']) {
    fill(ctx, p, a);
    squares(p, 0.5, (i, j, x, y) => {
      ctx.fillStyle = chance(i, j) < 0.5 ? 'rgba(150,100,40,0.22)' : 'rgba(255,255,255,0.4)';
      ctx.fillRect(x + chance(i, j, 1) * 0.5, y + chance(i, j, 2) * 0.5, 0.07, 0.07);
    });
  },

  /** Soft rubber tiles under a climbing frame, in cheerful colours */
  rubber(ctx, p, [a = '#d9604a', b = '#e98a3c']) {
    fill(ctx, p, a);
    ctx.fillStyle = b;
    squares(p, 1.5, (i, j, x, y) => chance(i, j) < 0.4 && ctx.fillRect(x, y, 1.5, 1.5));
    lines(ctx, p, 1.5, 'rgba(60,20,20,0.25)', 0.05);
  },

  /** The bottom of a pool; building.js draws the waves on it */
  water(ctx, p, [a = '#4fc3ea']) {
    fill(ctx, p, a);
    lines(ctx, p, 0.8, 'rgba(255,255,255,0.18)', 0.05);
  },

  /** Clouds and roofs far below, around a floor upstairs */
  below(ctx, p, [a = '#9fc7b0']) {
    fill(ctx, p, a);
    squares(p, 5, (i, j, x, y) => {
      const c = chance(i, j);
      ctx.fillStyle = c < 0.5 ? 'rgba(60,120,70,0.35)' : c < 0.7 ? 'rgba(190,90,70,0.3)' : 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      if (c >= 0.5 && c < 0.7) ctx.rect(x + 0.5, y + 1, 3.2, 2.4);
      else ctx.arc(x + 2.5 + c * 2, y + 2.5 - c, 1.2 + chance(j, i) * 1.1, 0, Math.PI * 2);
      ctx.fill();
    });
    fill(ctx, p, 'rgba(200,225,240,0.35)');
  },

  /** A flat roof from above: strips of roofing felt with gravel on it */
  roof(ctx, p, [a = '#8d8f98']) {
    fill(ctx, p, a);
    lines(ctx, p, 3, 'rgba(0,0,0,0.14)', 0.08, false);
    squares(p, 1.1, (i, j, x, y) => {
      ctx.fillStyle = chance(i, j) < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + chance(i, j, 1), y + chance(i, j, 2), 0.12, 0.1);
    });
  }
};

/** Paints a surface on p, cut off at a room's own shape */
export function paintSurface(ctx, p, surface, colors = []) {
  const list = Array.isArray(colors) ? colors : [colors];
  ctx.save();
  ctx.beginPath();
  ctx.rect(p.x, p.y, p.w, p.h);
  ctx.clip();
  (SURFACES[surface] || SURFACES.plain)(ctx, p, list.length ? list : [undefined]);
  ctx.restore();
}
