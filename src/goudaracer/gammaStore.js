/**
 * Walking around inside the Gamma (shopFloor.js): find the things you need for your rocket on the shelves, and build
 * it at the workbench (rocketBuild.js). Made up, not the real shop.
 */

import { ShopFloor, INK } from './shopFloor.js';
import { drawWalker } from './figures.js';
import { roundRect } from './vehicle.js';
import { text, plate } from './interior.js';
import { MATERIALS, drawMaterial } from './rocketParts.js';

const WIDTH = 34; // metres
const HEIGHT = 24;
const BENCH = { x: 3, y: 19.6, w: 6, h: 1.5 };
const TILLS = [23, 26.5, 30].map((x) => ({ x, y: 19, w: 1.2, h: 2.6 }));

const PLAN = {
  width: WIDTH,
  height: HEIGHT,
  exit: { x: 16, y: HEIGHT - 0.5, w: 2.4, h: 0.5 },
  desk: BENCH,
  things: TILLS,
  shelves: [3.2, 7.2, 11.2, 15.2].flatMap((y) => [2.5, 13, 23.5].map((x) => ({ x, y, w: 8, h: 1.4 }))),
  aisles: ['🎨 Verf', '🚽 Badkamer', '💡 Lampen', '🌻 Tuin', '🔨 Gereedschap', '🧱 Stenen', '🔑 Sloten', '🧹 Schoonmaak', '🔩 Schroeven', '🚪 Deuren', '🔌 Stroom', '🧰 Klussen'],
  other: ['🎨', '🛁', '💡', '🌵', '🔨', '🧱', '🔑', '🧹', '🔩', '🚽', '🔌', '🧰', '🌻', '🚿', '🧽', '🔧'],
  customers: [
    { y: 6, from: 2, to: 31, speed: 1.1, shirt: '#3586e8', hair: '#1d1d1d' },
    { y: 14, from: 31, to: 2, speed: 0.8, shirt: '#b05ce8', hair: '#e8b04a', longHair: true },
    { y: 18, from: 11, to: 21, speed: 1, shirt: '#46b84f', hair: '#a3522a' }
  ],
  colors: { wall: '#2b5fa8', shelf: '#ff9d3b', boards: '#ffd9ae' }
};

export class GammaStore extends ShopFloor {
  /** have: the ids of what you found already (changed in place); events: found(material, complete), build(), exit() */
  constructor(have, events) {
    super(PLAN, MATERIALS, have, events);
  }

  /** For the bar at the top of the screen */
  get label() {
    return this.complete ? '🔨 Naar de werkbank!' : `🔨 Gamma · ${this.have.length} van ${MATERIALS.length}`;
  }

  ready() {
    this.events.build();
  }

  drawGood(ctx, material, x, y, size) {
    drawMaterial(ctx, material, x, y, size);
  }

  drawThings(ctx) {
    for (const o of TILLS) {
      roundRect(ctx, o.x, o.y, o.w, o.h, 0.15);
      ctx.fillStyle = '#5b6472';
      ctx.fill();
      ctx.lineWidth = 0.1;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = '#2f353f';
      ctx.fillRect(o.x + 0.2, o.y + 0.9, o.w - 0.4, o.h - 1.1);
      ctx.fillStyle = '#7fd4ff';
      ctx.fillRect(o.x + 0.3, o.y + 0.25, o.w - 0.6, 0.45);
    }
    plate(ctx, 'Kassa', TILLS[1].x + 0.6, 22.4, '#ffffff', 0.6);
  }

  drawDesk(ctx) {
    const { x, y, w, h } = BENCH;
    // Someone from the shop behind it
    ctx.save();
    ctx.translate(x + w / 2, y + h + 0.8);
    ctx.rotate(-Math.PI / 2 + Math.sin(this.time) * 0.2);
    ctx.scale(2.3, 2.3);
    drawWalker(ctx, { shirt: '#2b5fa8', hair: '#6b4226' });
    ctx.restore();
    roundRect(ctx, x, y, w, h, 0.15);
    ctx.fillStyle = '#b98650';
    ctx.fill();
    ctx.lineWidth = 0.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // A blueprint with the tools beside it
    ctx.fillStyle = '#2f6fd0';
    ctx.fillRect(x + 2, y + 0.25, 2, 1);
    text(ctx, '🚀', x + 3, y + 0.78, 0.75);
    text(ctx, '🔨', x + 1, y + 0.78, 0.85);
    text(ctx, '🔧', x + 5, y + 0.78, 0.85);
    plate(ctx, '🚀 Werkbank', x + w / 2, y + h + 2, '#ffd23f', 0.62);
  }
}
