/**
 * The supermarket of the first mission: the Jumbo on the Sportlaan. Find what is on your shopping list on the
 * shelves and pay at the till. The list is another one every time. Made up, not the real shop.
 */

import { ShopFloor, INK, shuffle } from './shopFloor.js';
import { drawWalker } from './figures.js';
import { roundRect } from './vehicle.js';
import { text, plate } from './interior.js';

/** Where the front door is on the map: in the wall along the footpath */
export const SUPERMARKET = {
  id: 'shop', name: 'Jumbo', emoji: '🛒', sign: '🛒',
  lat: 52.010494, lon: 4.731489,
  angle: 3.025 // the way you walk out of the door
};

const LIST_LENGTH = 4;
const GROCERIES = [
  { id: 'milk', emoji: '🥛', name: 'melk' },
  { id: 'bread', emoji: '🍞', name: 'brood' },
  { id: 'cheese', emoji: '🧀', name: 'Goudse kaas' },
  { id: 'apples', emoji: '🍎', name: 'appels' },
  { id: 'eggs', emoji: '🥚', name: 'eieren' },
  { id: 'bananas', emoji: '🍌', name: 'bananen' },
  { id: 'carrots', emoji: '🥕', name: 'wortels' },
  { id: 'cookies', emoji: '🍪', name: 'koekjes' }
];

const WIDTH = 25; // metres
const HEIGHT = 20;
const TILL = { x: 3, y: 15.4, w: 5, h: 1.3 };

const PLAN = {
  width: WIDTH,
  height: HEIGHT,
  exit: { x: 11.3, y: HEIGHT - 0.5, w: 2.4, h: 0.5 },
  desk: TILL,
  things: [{ x: 16, y: 15, w: 1.2, h: 2.6 }, { x: 19.5, y: 15, w: 1.2, h: 2.6 }], // the other tills
  shelves: [3.2, 7.2, 11.2].flatMap((y) => [2.5, 14.5].map((x) => ({ x, y, w: 8, h: 1.4 }))),
  aisles: ['🥬 Groente en fruit', '🥖 Bakker', '🧀 Zuivel', '🥫 Blikken', '🍬 Snoep', '🧻 Huishouden'],
  other: ['🥬', '🥖', '🥫', '🍬', '🧻', '🍅', '🧃', '🍇', '🧴', '🥦', '🍫', '🌽', '🥨', '🧼'],
  customers: [
    { y: 6, from: 2, to: 23, speed: 1, shirt: '#3586e8', hair: '#1d1d1d' },
    { y: 10, from: 23, to: 2, speed: 0.8, shirt: '#b05ce8', hair: '#e8b04a', longHair: true }
  ],
  colors: { wall: '#f2c200', shelf: '#8a6a4a', boards: '#e9d9bf' }
};

export class Supermarket extends ShopFloor {
  /** events: found(item, complete), pay(), exit() */
  constructor(events) {
    super(PLAN, [], [], events);
  }

  /** A new shopping list, with nothing on it found yet */
  newList() {
    this.goods = shuffle(GROCERIES).slice(0, LIST_LENGTH);
    this.have.length = 0;
  }

  /** The list as plain data, and back: to go on with it after the page was loaded again */
  get list() {
    return { goods: this.goods.map((g) => g.id), have: [...this.have] };
  }

  set list({ goods, have }) {
    this.goods = GROCERIES.filter((g) => goods.includes(g.id));
    this.have.splice(0, Infinity, ...have);
  }

  get label() {
    return this.complete ? '🛒 Naar de kassa!' : `🛒 Boodschappen · ${this.have.length} van ${this.goods.length}`;
  }

  ready() {
    this.events.pay();
  }

  drawGood(ctx, item, x, y, size) {
    text(ctx, item.emoji, x, y, size);
  }

  drawThings(ctx) {
    for (const o of PLAN.things) {
      roundRect(ctx, o.x, o.y, o.w, o.h, 0.15);
      ctx.fillStyle = '#5b6472';
      ctx.fill();
      ctx.lineWidth = 0.1;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = '#2f353f';
      ctx.fillRect(o.x + 0.2, o.y + 0.9, o.w - 0.4, o.h - 1.1);
    }
    plate(ctx, 'Gesloten', 18.35, 18.4, '#d5d8dd', 0.55);
  }

  drawDesk(ctx) {
    const { x, y, w, h } = TILL;
    // The cashier, behind the belt
    ctx.save();
    ctx.translate(x + w / 2, y + h + 0.8);
    ctx.rotate(-Math.PI / 2 + Math.sin(this.time) * 0.2);
    ctx.scale(2.3, 2.3);
    drawWalker(ctx, { shirt: '#f2c200', hair: '#6b4226', longHair: true });
    ctx.restore();
    roundRect(ctx, x, y, w, h, 0.15);
    ctx.fillStyle = '#5b6472';
    ctx.fill();
    ctx.lineWidth = 0.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = '#2f353f';
    ctx.fillRect(x + 0.2, y + 0.2, w - 1.5, h - 0.4);
    text(ctx, '💶', x + w - 0.65, y + h / 2 + 0.05, 0.8);
    plate(ctx, '🛒 Kassa', x + w / 2, y + h + 2, '#ffd23f', 0.62);
  }
}
