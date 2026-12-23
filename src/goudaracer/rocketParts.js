/**
 * The rocket you build at the Gamma, and what it is made of. Sizes are in rocket units: the rocket is 9.1 high,
 * with (0, 0) in the middle above the tip of the nose. The same drawings are used on the shelves (gammaStore.js),
 * on the workbench (rocketBuild.js), on the street (gamma.js) and in the air (rocketLaunch.js).
 */

const INK = '#2a2230';
export const ROCKET = { w: 4.8, h: 9.1 };

const polygon = (points) => (ctx) => {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
};

function box(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The grain of the wood, on a fin that leans to the side s */
const grain = (s) => (ctx) => {
  ctx.strokeStyle = '#a56b32';
  ctx.lineWidth = 0.09;
  ctx.beginPath();
  for (const d of [0, 0.5, 1]) {
    ctx.moveTo(s * -0.62, -0.75 + d);
    ctx.lineTo(s * 0.62, 0.75 + d * 0.7);
  }
  ctx.stroke();
};

/**
 * x, y: the middle of the part in the rocket; w, h: its size. trace makes its outline and detail draws what is on
 * it, both around (0, 0).
 */
export const PARTS = {
  finL: {
    name: 'Vin links', x: -1.7, y: 6.95, w: 1.4, h: 3.5, color: '#d99a5b',
    trace: polygon([[0.7, -1.75], [-0.7, 0.35], [-0.7, 1.75], [0.7, 0.65]]), detail: grain(-1)
  },
  finR: {
    name: 'Vin rechts', x: 1.7, y: 6.95, w: 1.4, h: 3.5, color: '#d99a5b',
    trace: polygon([[-0.7, -1.75], [0.7, 0.35], [0.7, 1.75], [-0.7, 0.65]]), detail: grain(1)
  },
  nozzle: {
    name: 'Trechter', x: 0, y: 8.4, w: 2.1, h: 1.4, color: '#4a90d9',
    trace: polygon([[-0.5, -0.7], [0.5, -0.7], [1.05, 0.7], [-1.05, 0.7]]),
    detail: (ctx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      polygon([[-0.3, -0.5], [-0.08, -0.5], [-0.35, 0.5], [-0.7, 0.5]])(ctx);
      ctx.fill();
    }
  },
  body: {
    name: 'Buis', x: 0, y: 5.1, w: 2, h: 5.2, color: '#e9edf2',
    trace: (ctx) => box(ctx, -1, -2.6, 2, 5.2, 0.12),
    detail: (ctx) => {
      ctx.fillStyle = 'rgba(42,34,48,0.13)';
      ctx.fillRect(0.45, -2.5, 0.48, 5);
      ctx.fillStyle = '#e8443a';
      ctx.fillRect(-0.95, 2.05, 1.9, 0.32);
      ctx.fillRect(-0.95, -2.35, 1.9, 0.32);
    }
  },
  nose: {
    name: 'Pion', x: 0, y: 1.25, w: 2.4, h: 2.5, color: '#ff7a1a',
    trace: polygon([[-0.16, -1.25], [0.16, -1.25], [0.9, 0.95], [1.2, 0.95], [1.2, 1.25], [-1.2, 1.25], [-1.2, 0.95], [-0.9, 0.95]]),
    detail: (ctx) => {
      ctx.fillStyle = '#ffffff';
      polygon([[-0.43, -0.45], [0.43, -0.45], [0.63, 0.15], [-0.63, 0.15]])(ctx);
      ctx.fill();
    }
  },
  window: {
    name: 'Raampje', x: 0, y: 3.95, w: 1.36, h: 1.36, color: '#8b93a1',
    trace: (ctx) => {
      ctx.beginPath();
      ctx.arc(0, 0, 0.68, 0, Math.PI * 2);
    },
    detail: (ctx) => {
      ctx.beginPath();
      ctx.arc(0, 0, 0.47, 0, Math.PI * 2);
      ctx.fillStyle = '#7fd4ff';
      ctx.fill();
      ctx.lineWidth = 0.08;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-0.16, -0.16, 0.13, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fill();
    }
  },
  tank: {
    name: 'Drakenvuur', x: 0, y: 6.15, w: 1.3, h: 1.7, color: '#2f8f3a',
    trace: (ctx) => box(ctx, -0.65, -0.85, 1.3, 1.7, 0.2),
    detail: (ctx) => {
      // A flame on a green tin
      ctx.beginPath();
      ctx.moveTo(0, -0.58);
      ctx.bezierCurveTo(0.5, -0.1, 0.45, 0.55, 0, 0.55);
      ctx.bezierCurveTo(-0.45, 0.55, -0.5, -0.05, -0.2, -0.2);
      ctx.bezierCurveTo(-0.12, -0.05, 0, -0.2, 0, -0.58);
      ctx.fillStyle = '#ffb52e';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0.3, 0.16, 0.22, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ff4b2b';
      ctx.fill();
    }
  }
};

/** From the back to the front */
export const ORDER = ['finL', 'finR', 'nozzle', 'body', 'nose', 'window', 'tank'];

/** What you look for in the shop, and the parts of the rocket it becomes */
export const MATERIALS = [
  { id: 'body', name: 'een buis', parts: ['body'] },
  { id: 'nose', name: 'een pion', parts: ['nose'] },
  { id: 'fins', name: 'houten vinnen', parts: ['finL', 'finR'] },
  { id: 'window', name: 'een raampje', parts: ['window'] },
  { id: 'nozzle', name: 'een trechter', parts: ['nozzle'] },
  { id: 'tank', name: 'een blik drakenvuur', parts: ['tank'] }
];

/** One part around (0, 0), in rocket units */
export function drawPart(ctx, id) {
  const p = PARTS[id];
  p.trace(ctx);
  ctx.fillStyle = p.color;
  ctx.fill();
  p.detail(ctx);
  p.trace(ctx);
  ctx.lineWidth = 0.14;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.stroke();
}

/** The whole rocket, with the middle of its bottom at (x, y) and this high */
export function drawRocket(ctx, x, y, height, angle = 0) {
  const s = height / ROCKET.h;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(s, s);
  for (const id of ORDER) {
    ctx.save();
    ctx.translate(PARTS[id].x, PARTS[id].y - ROCKET.h);
    drawPart(ctx, id);
    ctx.restore();
  }
  ctx.restore();
}

/** Something from the shop around (x, y), as large as fits in a square of this size */
export function drawMaterial(ctx, material, x, y, size) {
  const parts = material.parts.map((id) => ({ id, ...PARTS[id] }));
  const left = Math.min(...parts.map((p) => p.x - p.w / 2));
  const right = Math.max(...parts.map((p) => p.x + p.w / 2));
  const h = parts[0].h;
  const s = size / Math.max(right - left, h);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  for (const p of parts) {
    ctx.save();
    ctx.translate(p.x - (left + right) / 2, 0);
    drawPart(ctx, p.id);
    ctx.restore();
  }
  ctx.restore();
}
