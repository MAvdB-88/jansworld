/**
 * The supermarket of the first mission: the Jumbo on the Sportlaan (indoors/jumboPlan.js). Find what is on your shopping list on
 * the shelves and pay at the till. The list is another one every time. After that mission you can go in whenever you like.
 */

import { Shop, shuffle } from './indoors/shop.js';
import { jumboPlan, JUMBO_PLACES } from './indoors/jumboPlan.js';
import { scan } from './indoors/jumboThings.js';
import { text } from './interior.js';

/** Where the front door is on the map: in the wall along the footpath */
export const SUPERMARKET = {
  id: 'shop', name: 'Jumbo', emoji: '🛒', the: 'de supermarkt', sign: '🛒',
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
].map((g) => ({ ...g, place: JUMBO_PLACES[g.id][1] }));

export class Supermarket extends Shop {
  /** events: those of a building, and found(item, complete) and pay(): true when you stay in the shop */
  constructor(events) {
    super(jumboPlan, [], [], events);
  }

  /** A new shopping list, with nothing on it found yet */
  newList() {
    this.goods = shuffle(GROCERIES).slice(0, LIST_LENGTH);
    this.have.length = 0;
    this.paid = false;
  }

  /** The list as plain data, and back: to go on with it after the page was loaded again */
  get list() {
    return { goods: this.goods.map((g) => g.id), have: [...this.have] };
  }

  set list({ goods, have }) {
    this.goods = GROCERIES.filter((g) => goods.includes(g.id));
    this.have.splice(0, Infinity, ...have);
    this.paid = false;
  }

  enter() {
    if (!this.goods.length || this.paid) this.newList();
    super.enter();
  }

  /** Once more, from the desk with the information */
  another() {
    this.newList();
    this.tips.clear();
    this.stockUp();
    this.events.sound.page();
    this.events.toast('📝 Een nieuw boodschappenlijstje!', 2.5);
  }

  get label() {
    if (!this.busy) return super.label;
    return this.complete ? '🛒 Naar de kassa!' : `🛒 Boodschappen · ${this.have.length} van ${this.goods.length}`;
  }

  ready() {
    const { desk } = this.plan;
    scan(this, this.goods, (ctx, item, x, y, size) => this.drawGood(ctx, item, x, y, size), [desk.x, desk.y], () => {
      this.paid = true;
      if (this.events.pay()) this.goods = [];
    });
  }

  drawGood(ctx, item, x, y, size) {
    text(ctx, item.emoji, x, y, size);
  }
}
