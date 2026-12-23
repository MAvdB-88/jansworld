/**
 * The secret of Klein Elfhoeven: a dragon egg on the island in the lake east of Gouda. Whoever takes it has
 * endless dragons to spend from then on (progress.endlessDragons; see wallet() in garage.js). Only the monster
 * truck with wings can get there. It is a secret: never show it on the minimap or in the menu.
 */

const SPOT = { lat: 52.02572, lon: 4.741841 };
const PICKUP = 5.5; // metres
const SIZE = 9; // metres, the egg in its nest
const POP = 2.2; // seconds the dragons fly out of the egg

const INK = '#2a2230';
const RAINBOW = ['#ff4b4b', '#ffa531', '#ffe14a', '#4fd65a', '#3d9bff', '#a45cff'];

/** A rainbow egg with scales in a nest, drawn once into a small canvas */
function makeSprite() {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 192;
  const g = c.getContext('2d');
  g.scale(3, 3);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const egg = () => {
    g.beginPath();
    g.moveTo(32, 5);
    g.bezierCurveTo(44, 5, 51, 24, 51, 36);
    g.bezierCurveTo(51, 48, 42, 55, 32, 55);
    g.bezierCurveTo(22, 55, 13, 48, 13, 36);
    g.bezierCurveTo(13, 24, 20, 5, 32, 5);
    g.closePath();
  };
  const fill = g.createLinearGradient(16, 8, 48, 54);
  RAINBOW.forEach((col, i) => fill.addColorStop(i / (RAINBOW.length - 1), col));
  egg();
  g.fillStyle = fill;
  g.fill();
  // Scales, and a shine at the top left
  g.save();
  g.clip();
  g.strokeStyle = 'rgba(42,34,48,0.4)';
  g.lineWidth = 1.3;
  for (let row = 0; row < 8; row++) {
    for (let x = row % 2 ? 4 : 0; x < 68; x += 8) {
      g.beginPath();
      g.arc(x, 4 + row * 6.5, 4, 0, Math.PI);
      g.stroke();
    }
  }
  g.beginPath();
  g.ellipse(24, 19, 3.5, 7.5, 0.45, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.fill();
  g.restore();
  egg();
  g.strokeStyle = INK;
  g.lineWidth = 2.2;
  g.stroke();
  // The nest in front of it
  g.beginPath();
  g.moveTo(5, 43);
  g.quadraticCurveTo(32, 54, 59, 43);
  g.quadraticCurveTo(56, 61, 32, 61);
  g.quadraticCurveTo(8, 61, 5, 43);
  g.closePath();
  g.fillStyle = '#b98246';
  g.fill();
  g.stroke();
  g.strokeStyle = '#7c5226';
  g.lineWidth = 1.5;
  g.beginPath();
  for (const [x0, y0, x1, y1] of [[11, 49, 25, 56], [20, 50, 35, 58], [33, 57, 46, 50], [42, 57, 53, 48], [26, 52, 38, 53]]) {
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
  }
  g.stroke();
  return c;
}

export class Treasure {
  /** dragonSprites: pictures of the dragons that fly out of the egg */
  constructor(map, progress, dragonSprites) {
    const { x, y } = map.project(SPOT.lat, SPOT.lon);
    this.x = x;
    this.y = y;
    this.progress = progress;
    this.dragons = Object.values(dragonSprites);
    this.sprite = makeSprite();
    this.pop = -1; // seconds since it was taken, or -1
  }

  /** Takes the egg when the player touches it; returns true at that moment */
  update(dt, player) {
    if (this.pop >= 0) {
      this.pop += dt;
      if (this.pop > POP) this.pop = -1;
    }
    if (this.progress.endlessDragons) return false;
    if (Math.hypot(this.x - player.x, this.y - player.y) > PICKUP + player.spec.length / 3) return false;
    this.progress.endlessDragons = true;
    this.pop = 0;
    return true;
  }

  /** Upright when the map is turned (angle is the map's turn) */
  draw(ctx, view, time, angle) {
    const { x, y } = this;
    if (this.progress.endlessDragons && this.pop < 0) return;
    const pad = SIZE * 4;
    if (x < view.minX - pad || x > view.maxX + pad || y < view.minY - pad || y > view.maxY + pad) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-angle);
    if (this.pop >= 0) this.drawPop(ctx, this.pop / POP);
    else this.drawEgg(ctx, time);
    ctx.restore();
  }

  drawEgg(ctx, time) {
    // Turning rays of light
    ctx.save();
    ctx.rotate(time * 0.5);
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - 0.16) * SIZE * 0.95, Math.sin(a - 0.16) * SIZE * 0.95);
      ctx.lineTo(Math.cos(a + 0.16) * SIZE * 0.95, Math.sin(a + 0.16) * SIZE * 0.95);
    }
    ctx.fill();
    ctx.restore();
    // Something inside wants to get out: now and then the egg wobbles
    const wobble = Math.sin(time * 1.3) > 0.4 ? Math.sin(time * 24) * 0.05 : 0;
    ctx.rotate(wobble);
    ctx.drawImage(this.sprite, -SIZE / 2, -SIZE / 2, SIZE, SIZE);
  }

  /** Taken: dragons in every colour fly out around a big infinity sign (low, clear of the message); k goes from 0 to 1 */
  drawPop(ctx, k) {
    const out = k * (2 - k);
    ctx.globalAlpha = Math.min(1, (1 - k) * 2);
    const n = this.dragons.length * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 1.5;
      const d = 3 + out * SIZE * 2.2;
      const w = 4 + out * 3;
      ctx.save();
      ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
      if (Math.cos(a) < 0) ctx.scale(-1, 1);
      ctx.drawImage(this.dragons[i % this.dragons.length], -w / 2, -w / 2, w, w);
      ctx.restore();
    }
    ctx.font = '900 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = INK;
    ctx.strokeText('∞', 0, 6 + out * 4);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('∞', 0, 6 + out * 4);
  }
}
