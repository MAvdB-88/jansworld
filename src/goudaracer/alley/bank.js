/**
 * De Mollenbank from the inside: the moles keep the dukaten of all wizards of Gouda, deep under the city. The molkar to the
 * vaults (ride.js) stands ready beside the counter.
 */

import { INK, at, box, clamp, clipped, dark, disc, flame, glow, gradient, letters, poly, shape, smooth, stroke } from './brush.js';
import { drawCart } from './caves.js';
import { vaultOpened } from './goods.js';
import { opening } from './parts.js';
import { Shop } from './shop.js';

export class Bank extends Shop {
  /** game: as for a shop, and ride() */
  constructor(house, game) {
    super(house, game);
    this.goods = [];
    this.say(vaultOpened(this.p)
      ? 'Je kluis is leeg. Maar in de mijn ligt altijd wel wat kleingeld! Nog een ritje?'
      : 'Goedenavond! Naam? Laat maar, ik ruik het al. Kluis 1272! De molkar staat klaar.');
  }

  drawGoods(ctx, R) {
    const { x, y, w, h } = R.area;
    const { time } = this;
    const cx = x + w / 2;
    const floor = R.tall ? y + h - 1.4 : R.desk - 0.05;
    const high = Math.min(floor - y - 0.7, 5.2);
    const wide = Math.min(w * 0.94, 8.4, high * 1.9);
    const mouth = () => opening(ctx, cx - wide / 2, floor - high, wide, high, 'round');
    // The mouth of the tunnel, with stones around it
    shape(ctx, mouth, '#140c1c', 0.7, '#6b5a70');
    clipped(ctx, mouth, () => {
      ctx.fillStyle = gradient(ctx, 0, floor - high, 0, floor, '#1c1026', '#3a2030');
      ctx.fillRect(cx - wide / 2, floor - high, wide, high);
      for (let i = 4; i > 0; i--) {
        const k = i / 4;
        shape(ctx, () => opening(ctx, cx - (wide / 2) * k * 0.86, floor - 0.6 - (high - 0.9) * k * 0.9, wide * k * 0.86, high, 'round'), null, 0.1, `rgba(200,140,90,${0.1 + k * 0.22})`);
      }
      for (const s of [-1, 1]) {
        flame(ctx, cx + s * wide * 0.32, floor - high * 0.5, 0.42, time, s);
        glow(ctx, cx + s * wide * 0.32, floor - high * 0.5, 2.6, '#ffa04a', 0.5);
      }
      for (let d = cx - wide / 2; d < cx + wide / 2; d += 0.6) box(ctx, d, floor - 0.24, 0.32, 0.22, 0.03, '#8a5a3a', 0.035);
      stroke(ctx, [cx - wide / 2, floor - 0.28, cx + wide / 2, floor - 0.28], INK, 0.17);
      stroke(ctx, [cx - wide / 2, floor - 0.28, cx + wide / 2, floor - 0.28], '#d9c9a0', 0.09);
      const go = this.going ? smooth(clamp((time - this.going) / 0.9)) * wide : 0;
      const big = Math.min(1.75, high / 2.6);
      this.cartAt = { x: cx - 1.6 * big, y: floor - 2.2 * big, w: 3.4 * big, h: 2.3 * big };
      at(ctx, cx - 0.1 + go, floor - 0.32, () => drawCart(ctx, { time, empty: !this.going, roll: go / big, hero: this.game.hero(), wow: true }), Math.sin(time * 1.4) * 0.008, big);
    });
    shape(ctx, mouth, null, 0.09);
    // Its name, on a board over it
    const by = floor - high - 0.32;
    at(ctx, cx, by, () => {
      poly(ctx, [-2.5, -0.42, 2.3, -0.46, 2.75, 0, 2.3, 0.46, -2.5, 0.42], gradient(ctx, 0, -0.45, 0, 0.45, '#e8b87a', '#b07a44'), 0.065);
      letters(ctx, 'NAAR DE KLUIZEN', -0.05, 0.03, 0.44, { fill: '#4a2412' });
      for (const s of [-2.3, 2.2]) disc(ctx, s, 0, 0.06, dark('#b07a44', 0.5), 0.02);
    }, 0.015);
    if (this.going) return;
    const bh = Math.max(1, 48 / this.s);
    const b = R.tall ? { x: cx - 2.4, y: floor + 0.25, w: 4.8, h: bh } : { x: cx - 2.4, y: R.desk + 0.62, w: 4.8, h: bh };
    glow(ctx, b.x + b.w / 2, b.y + b.h / 2, 3.2, '#ffe27a', 0.35 + Math.sin(time * 4) * 0.15);
    this.button(ctx, b, 'Instappen!', () => this.go(), { color: '#d9543f' });
  }

  /** You are in the cart in front of the tunnel, not at the counter any more */
  drawYou(ctx, R) {
    if (!this.going) super.drawYou(ctx, R);
  }

  go() {
    if (this.going) return;
    this.going = this.time;
    this.sound.whistle();
    this.say('Hou je hoed vast!');
    this.later(1.15, () => {
      this.free();
      this.game.ride();
    });
  }

  tap(x, y) {
    const c = this.cartAt;
    if (c && x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h) this.go();
    else super.tap(x, y);
  }

  joke() {
    this.told = (this.told ?? -1) + 1;
    this.say(['Wij tellen alles drie keer. Dat komt door onze ogen.', 'Een bank? Nee, je kunt hier niet zitten.', 'Diep in de grond is geld het veiligst. En aardappels ook.'][this.told % 3]);
    this.sound.pop();
  }
}
