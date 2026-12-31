/**
 * A shop of the Kaarslichtsteeg from the inside, a scene on the stage: who works there stands behind the counter and always
 * has something to say, the goods are on the shelves with their price, and you stand in front. Tap something to look at it
 * and to buy it. The wand shop (wandShop.js) and the bank (bank.js) are shops with something else than goods.
 */

import { INK, SANS, at, box, clamp, disc, glow, gradient, lerp, letters, pick, poly, smooth } from './brush.js';
import { GOLD } from './parts.js';
import { liveRoom, paintRoom } from './rooms.js';
import { drawCritter } from './folk.js';
import { drawHero } from './hero.js';
import { Scene, cornerSize } from './scene.js';
import { OWL_NAMES, PURSE, goodsOf, listCost, listDone, listLeft, nameOwl, owlName, pay, purse, remember, vaultOpened, whyNot } from './goods.js';
import { bubble, hit, paragraph, parchment } from './ui.js';
import { coin, drawWare } from './wares.js';

/** Who works where. first: what they say when you come in for the first time, then one of hello; jokes: when you tap them */
export const KEEPERS = {
  bakery: {
    kind: 'bear', name: 'Bakker Bruin',
    first: 'Welkom! Hier zweven de stroopwafels. Je eerste snoepje krijg je van mij!',
    hello: ['Daar ben je weer! Trek?', 'Ruik je dat? Verse zweefwafels!'],
    jokes: ['Mijn oven is een draak. Nee hoor, grapje. Of toch?', 'Ik bak ze heel laag bij de grond. En toch zweven ze weg!', 'Een wafel met gaten? Dat is een net, dat kun je niet eten.']
  },
  books: {
    kind: 'worm', name: 'Meester Kronkel',
    first: 'Ssst… welkom. Ik lees hier alles. En daarna eet ik het op.',
    hello: ['Ssst… daar ben je weer.', 'Kom maar kijken. Vandaag heb ik nog niks opgegeten.'],
    jokes: ['Dit boek was zó spannend, ik had het in één hap uit.', 'Kookboeken zijn het lekkerst. Vooral de toetjes.', 'Ezelsoren? Hier krijgen boeken wormgaatjes.']
  },
  robes: {
    kind: 'spider', name: 'Madame Spinsel',
    first: 'Lieverd! Wat een mooie schouders! Welke kleur zal het worden?',
    hello: ['Daar is mijn mooiste klant!', 'Draai eens rond, lieverd. Ja, prachtig!'],
    jokes: ['Ik naai met acht poten tegelijk. Dat scheelt een hoop tijd.', 'Zwart? Nee schat, dat draagt iederéén hier al.', 'Er zit altijd een hoed bij. Anders vat je hoofd kou.']
  },
  cauldrons: {
    kind: 'frog', name: 'Kok Kwaak',
    first: 'Kwaak! Soep of een ketel? De soep is op. Wees maar blij.',
    hello: ['Kwaak! Even roeren… ja, zeg het maar!', 'Pas op, hij is heet! En die daar zingt.'],
    jokes: ['Er zat een vlieg in mijn soep. Heerlijk!', 'Altijd blijven roeren. Ook als je arm al slaapt.', 'De soep van de dag is altijd die van gisteren.']
  },
  owls: {
    kind: 'mouse', name: 'Muis Miep',
    first: 'Welkom! Ja, een muis in een uilenwinkel. We hebben goede afspraken gemaakt.',
    hello: ['Zachtjes, de helft slaapt nog.', 'Kom binnen! Ze hebben al naar je gevraagd.'],
    jokes: ['Ze eten hier alleen muizen van marsepein. Gelukkig maar.', 'Een uil draait zijn kop bijna helemaal rond. Niet nadoen!', 'Kies er maar één. Of kijk welke uil jóu kiest.']
  },
  brooms: {
    kind: 'hedgehog', name: 'Stekel',
    first: 'Een bezem? Ga lekker zitten! Of nee: eerst kopen, dan zitten.',
    hello: ['Zo, vlieg je weer eens langs?', 'Voeten vegen! Nee, laat maar. Dat doet de bezem.'],
    jokes: ['Ik heb zelf ook stekels. Die vliegen niet. Nou ja, één keer.', 'Links is links en rechts is rechts. Behalve ondersteboven.', 'Die veegt vanzelf. Ik heb al drie jaar niks gedaan.']
  },
  fireworks: {
    kind: 'magpie', name: 'Ekster Knal',
    first: 'BOEM! Grapje. Hallo! Wat mag er vandaag de lucht in?',
    hello: ['Hallo! Niet tegen die kist leunen.', 'Fijn, een klant! De vorige is de lucht in.'],
    jokes: ['Mijn wenkbrauwen groeien vanzelf weer aan.', 'Die kist met ‘OEPS’? Daar praten we niet over.', 'Vuurwerk van toverlicht. Doet niemand pijn, en je hond slaapt door.']
  },
  wands: { kind: 'woodpecker', name: 'Meester Specht' },
  bank: { kind: 'mole', name: 'Directeur Graafmans' }
};

/** What you can do with something that is yours already */
const PAGES = {
  'book-spells': ['Bladzijde 7: ‘Voor licht aan zeg je: licht aan. Werkt het niet? Zoek dan het knopje.’', 'Bladzijde 12: ‘Zwaai met je pols. Niet met je hele vader.’', 'Bladzijde 31: ‘Is iemand per ongeluk een kikker? Zeg sorry. Kikkers houden van sorry.’'],
  'book-potions': ['Bladzijde 4: ‘Roer altijd met de klok mee. Heeft de klok haast? Roer dan sneller.’', 'Bladzijde 9: ‘Wordt het drankje groen, dan is het goed. Word jíj groen, dan niet.’', 'Bladzijde 22: ‘Ontploft het toch? Zeg dan dat het zo hoort.’'],
  'book-animals': ['Bladzijde 3: ‘Een draak blus je met limonade. Nooit met prik!’', 'Bladzijde 18: ‘Uilen poetsen hun tanden niet. Ze hebben er geen.’', 'Bladzijde 40: AU! Ik zei het toch?'],
  'book-jokes': ['Nummer 7: ‘Tover alle linkersokken van je vader rechts.’', 'Nummer 112: ‘Laat de afstandsbediening steeds één stoel opschuiven.’', 'Nummer 1001: ‘Zeg: opruimen! Alles ligt nu netjes. Boven op papa.’']
};
const STIRS = ['Blub, blub… het ruikt naar pannenkoeken!', 'Roer, roer… nu ruikt het naar natte hond.', 'Hé, de lepel is opgelost.'];
const RUBS = ['Hij glimt! En hij giechelt een beetje.', 'Zo, weer schoon. Tot je ermee gaat vliegen.'];

const size = (width, height) => (height > width * 1.05 ? Math.min(width / 9.6, height / 13.5) : Math.min(width / 15, height / 10.5));

export class Shop extends Scene {
  /**
   * house: from houses.js. game: see scene.js, and wear() and put(kind, id) for what you have on and with you, hero(): how you look
   * now, eat(kind), light(kind), bought(id), and first(id): are you here for the first time
   */
  constructor(house, game) {
    super(game);
    this.house = house;
    this.keeper = KEEPERS[house.id];
    this.goods = goodsOf(house.id);
    this.pick = null; // the good you look at
    this.naming = null; // { good, names }: an owl that has no name yet
    this.open = 0; // how far the card is open
    this.shake = 0;
    this.coming = 0; // how far you have walked in
    if (this.keeper.first) this.say(game.first(house.id) ? this.keeper.first : pick(this.keeper.hello));
  }

  /** The one behind the counter says this */
  say(text) {
    this.talk = { text, t: 0, until: 0.6 + text.length * 0.045 };
  }

  // ---------- Where everything is ----------

  layout(width, height) {
    const key = `${width}x${height}`;
    if (this.R?.key === key) return this.R;
    const s = size(width, height);
    const W = width / s;
    const H = height / s;
    const tall = height > width * 1.05;
    const desk = tall ? 5.9 : H - 2.45;
    const R = { key, W, H, tall, desk, keeper: tall ? 2 : 2.75, big: tall ? 2.3 : 2.65, shelves: [], cells: [] };
    // The part of the room for the goods, under the letter in the corner
    const top = Math.max(1.95, (cornerSize(width, height) * 2.25) / s);
    R.area = tall ? { x: 0.5, y: desk + 1.55, w: W - 1, h: H - desk - 3.1 } : { x: 6.5, y: top, w: W - 7.05, h: desk - top - 0.1 };
    R.lamps = tall ? [[W * 0.5, 1.35]] : [[R.keeper + 1.9, 1.25], [R.area.x + R.area.w * 0.5, 1.05]];
    R.hero = tall ? { x: W - 1.5, y: desk + 1.4, s: 1.75, dir: -1 } : { x: 5.45, y: H + 0.3, s: 2.15, dir: 1 };
    this.fill(R);
    this.R = R;
    this.free();
    return R;
  }

  /** Puts the shelves with the goods in the room, as large as they can be */
  fill(R) {
    const n = this.goods.length;
    if (!n) return;
    const { x, y, w, h } = R.area;
    let best = null;
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      const big = Math.min((w / cols) * 0.74, h / rows - 1.05, 2.8);
      if (!best || big > best.big + 0.01) best = { cols, rows, big };
    }
    const high = h / best.rows;
    for (let row = 0; row < best.rows; row++) {
      const here = this.goods.slice(row * best.cols, (row + 1) * best.cols);
      const board = best.rows === 1 ? y + (high + best.big) / 2 - 0.1 : y + (row + 1) * high - 0.68;
      R.shelves.push({ x, y: board, w });
      here.forEach((good, i) => {
        const cw = w / here.length;
        R.cells.push({ good, x: x + cw * i, y: board - best.big - 0.2, w: cw, h: best.big + 0.9, cx: x + cw * (i + 0.5), board, big: best.big });
      });
    }
  }

  // ---------- Every frame ----------

  draw(ctx, width, height, dt) {
    const R = this.layout(width, height);
    this.begin(ctx, width, height, dt, size(width, height));
    this.coming = Math.min(1, this.coming + dt * 1.8);
    this.open = clamp(this.open + (this.pick || this.naming ? dt * 5 : -dt * 7));
    this.shake = Math.max(0, this.shake - dt * 2.5);
    if (this.talk) this.talk.t += dt;
    if (!this.room) this.paint(R);
    ctx.drawImage(this.room, 0, 0, R.W, R.H);
    liveRoom(ctx, this.house.id, R, this.time);
    this.drawKeeper(ctx, R);
    this.drawGoods(ctx, R);
    this.drawSign(ctx, R);
    this.drawDoor(ctx, R);
    if (this.pick) this.last = this.pick;
    if (R.tall) this.drawYou(ctx, R);
    if (this.open > 0) this.drawCard(ctx, R);
    if (!R.tall) this.drawYou(ctx, R);
    this.drawTalk(ctx, R);
    this.end(ctx);
  }

  paint(R) {
    const c = document.createElement('canvas');
    const px = this.s * this.dpr;
    c.width = Math.ceil(R.W * px);
    c.height = Math.ceil(R.H * px);
    const g = c.getContext('2d');
    g.setTransform(px, 0, 0, px, 0, 0);
    paintRoom(g, this.house.id, R);
    this.room = c;
  }

  drawKeeper(ctx, R) {
    const talking = this.talk && this.talk.t < this.talk.until;
    const { kind } = this.keeper;
    // Behind the counter, so only what comes over it
    ctx.save();
    ctx.beginPath();
    ctx.rect(R.keeper - 4, 0, 8, R.desk + 0.02);
    ctx.clip();
    at(ctx, R.keeper, R.desk + 0.05, () => drawCritter(ctx, this.frogged > 0 ? 'frog' : kind, { bust: true, time: this.time, talk: talking, hat: this.frogged > 0 ? 'point' : undefined }), Math.sin(this.shake * 20) * 0.05 * this.shake, R.big);
    ctx.restore();
    const { name } = this.keeper;
    const w = 0.5 + name.length * 0.155;
    box(ctx, R.keeper - w / 2, R.desk + 0.42, w, 0.44, 0.08, GOLD, 0.04);
    letters(ctx, name, R.keeper, R.desk + 0.655, 0.27, { fill: '#4a2a14' });
  }

  drawTalk(ctx, R) {
    if (!this.talk) return;
    const show = smooth(clamp(this.talk.t * 5));
    const o = { size: Math.max(R.tall ? 0.31 : 0.33, 13.5 / this.s), show };
    const head = R.desk - R.big * (this.keeper.kind === 'spider' || this.keeper.kind === 'worm' ? 1.02 : this.keeper.kind === 'bear' ? 1.52 : 1.2);
    if (R.tall) bubble(ctx, this.talk.text, R.keeper + 1.05, head + 1.15, { ...o, side: -1, rise: 0.78, width: R.W - R.keeper - 2.4 });
    else bubble(ctx, this.talk.text, R.keeper + 0.1, head, { ...o, width: 4.9, minX: 0.25, maxX: 6.3 });
  }

  drawGoods(ctx, R) {
    for (const c of R.cells) {
      const mine = this.p.magic.includes(c.good.id);
      const there = this.pick !== c.good || this.open < 0.5;
      if (there) at(ctx, c.cx, c.board - c.big * 0.5 + 0.02, () => drawWare(ctx, c.good.id, this.time), 0, c.big);
      const price = this.priceOf(c.good);
      const label = mine ? 'VAN JOU' : price ? String(price) : 'GRATIS';
      const w = mine || !price ? 1.55 : 0.95 + label.length * 0.24;
      at(ctx, c.cx, c.board + 0.12, () => {
        poly(ctx, [-w / 2, 0, w / 2, 0, w / 2 - 0.03, 0.5, -w / 2 + 0.03, 0.5], mine ? '#a8e0a0' : price ? '#fff3cf' : '#ffd0e0', 0.04);
        disc(ctx, 0, 0.055, 0.04, INK, 0);
        if (mine || !price) letters(ctx, label, 0, 0.285, 0.27, { font: SANS, fill: mine ? '#1f6a34' : '#a8285a' });
        else {
          letters(ctx, label, -0.2, 0.29, 0.38, { font: SANS, fill: '#4a2a14' });
          coin(ctx, w / 2 - 0.34, 0.275, 0.18);
        }
      }, Math.sin(this.time * 1.4 + c.cx) * 0.02);
    }
  }

  priceOf(good) {
    return good.eat && !this.p.magic.includes('sweet') ? 0 : good.price;
  }

  drawYou(ctx, R) {
    const { x, y, s, dir } = R.hero;
    const k = smooth(this.coming);
    const o = this.game.hero();
    const high = o.floating ? 0.35 + Math.sin(this.time * 1.8) * 0.12 : 0;
    const walk = k < 1 ? this.time * 9 : null;
    at(ctx, lerp(R.tall ? R.W + 1.6 : -1.4, x, k), y - high * s, () => drawHero(ctx, { ...o, time: this.time, walk, wow: this.wow > this.time }), this.turn > this.time ? Math.sin((this.turn - this.time) * 9) * 0.08 : 0, s * dir * (this.turn > this.time ? Math.cos((this.turn - this.time) * 7) : 1), s);
  }

  drawSign(ctx, R) {
    const right = R.W - this.corner * 4.5;
    const left = 62 / this.s + 0.2;
    if (right - left < 3) return;
    this.title(ctx, this.house.name, (left + right) / 2, 0.62, 0.62, Math.min(right - left, 7));
  }

  /** The way out, as large as a small finger likes it */
  drawDoor(ctx, R) {
    const h = Math.max(0.92, 44 / this.s);
    const b = R.tall ? { x: 0.4, y: R.H - h - 0.35, w: 3.6, h } : { x: 0.35, y: R.H - h - 0.3, w: 3.4, h };
    this.button(ctx, b, 'Naar buiten', () => this.close(), { color: '#8a5a3a' });
  }

  // ---------- The card with what you look at ----------

  drawCard(ctx, R) {
    const t = Math.max(0.35, this.text);
    const w = R.tall ? R.W - 0.7 : Math.min(9.4, R.W - 6.2);
    const h = R.tall ? 6.9 : Math.min(6.3, R.H - 2.4);
    const x = R.tall ? 0.35 : R.area.x + R.area.w / 2 - w / 2;
    const y = R.tall ? Math.min(R.desk + 1.2, R.H - h - 0.2) : R.H - h - 0.75;
    const k = smooth(this.open);
    ctx.save();
    ctx.globalAlpha = k;
    // Darker behind it, but not where the one who talks is
    ctx.fillStyle = R.tall ? gradient(ctx, 0, R.desk + 0.4, 0, R.desk + 2, 'rgba(14,8,40,0)', 'rgba(14,8,40,0.6)') : gradient(ctx, x - 1.6, 0, x + 1.5, 0, 'rgba(14,8,40,0)', 'rgba(14,8,40,0.55)');
    ctx.fillRect(0, 0, R.W, R.H);
    at(ctx, x + w / 2, y + h / 2 + (1 - k) * 0.8, () => {
      ctx.translate(-w / 2, -h / 2);
      // Taps are where the card is on the screen
      this.cardAt = { x, y, w, h };
      parchment(ctx, 0, 0, w, h, { seed: 5 });
      if (this.naming) this.drawNames(ctx, w, h, t, x, y);
      else if (this.last) this.drawGood(ctx, this.last, w, h, t, x, y);
    }, Math.sin(this.shake * 22) * 0.02 * this.shake);
    ctx.restore();
  }

  /** b: the place on the card, whose left top corner is at (x, y) */
  cardButton(ctx, b, x, y, label, run, o) {
    ctx.save();
    ctx.translate(-x, -y);
    this.button(ctx, { ...b, x: b.x + x, y: b.y + y }, label, run, o);
    ctx.restore();
  }

  drawGood(ctx, good, w, h, t, x, y) {
    const mine = good.keep !== false && this.p.magic.includes(good.id);
    const left = Math.min(3.3, w * 0.36);
    glow(ctx, 0.35 + left / 2, h * 0.4, left * 0.85, '#fff0b0', 0.55, false);
    at(ctx, 0.45 + left / 2, h * 0.4, () => drawWare(ctx, good.id, this.time), Math.sin(this.time * 1.2) * 0.03, left * 0.78);
    const tx = left + 0.75;
    const tw = w - tx - 0.45;
    let ty = 0.85;
    ty = paragraph(ctx, good.name, tx, ty, tw, t * 1.4, { align: 'left', fill: '#6a2a14', step: 1.12 });
    if (mine && good.owl) ty = paragraph(ctx, `Hij heet ${owlName(this.p, good.owl)}.`, tx, ty + 0.08, tw, t, { align: 'left', font: SANS, weight: 800, fill: '#2f7a4a' });
    paragraph(ctx, good.text, tx, ty + 0.1, tw, t, { align: 'left', font: SANS, weight: 600, fill: '#4a3222' });
    const bh = Math.max(0.95, 46 / this.s);
    const by = h - bh - 0.5;
    const price = this.priceOf(good);
    const no = { x: 0.45, y: by, w: w * 0.32, h: bh };
    const yes = { x: no.x + no.w + 0.3, y: by, w: w - no.w - 1.2, h: bh };
    this.cardButton(ctx, no, x, y, mine ? 'Terug' : 'Liever niet', () => (this.pick = null), { color: '#a8433f' });
    if (mine) {
      const use = this.use(good);
      this.cardButton(ctx, yes, x, y, use.label, use.run, { color: '#3a5fb0', off: use.off });
    } else {
      const why = whyNot(this.p, good, price);
      this.cardButton(ctx, yes, x, y, price ? 'Kopen voor' : 'Lekker, dank je!', () => this.buy(good), { price: price || undefined, off: !!why });
    }
  }

  /** What the button on the card does when it is yours: { label, run, off } */
  use(good) {
    const kind = good.id.split('-')[0];
    const tell = (list, sound) => () => {
      this.read = (this.read ?? -1) + 1;
      this.say(list[this.read % list.length]);
      sound();
    };
    if (kind === 'robe' || kind === 'owl' || kind === 'broom') {
      const sort = good.id.slice(kind.length + 1);
      const on = this.game.wear()[kind] === sort;
      if (kind === 'broom' && on) return { label: 'Poets hem', run: tell(RUBS, () => this.sound.sparkle()) };
      if (kind === 'owl' && on) return { label: 'Aai hem', run: () => {
        this.sound.hoot();
        this.say(`Oehoe! ${owlName(this.p, sort)} vindt je lief.`);
        this.burst(this.cardAt.x + 2, this.cardAt.y + 2, 14, ['#ff8ab0', '#ffd0e0'], 2.2, 0.22);
      } };
      if (on) return { label: 'Heb je aan', run() {}, off: true };
      return { label: { robe: 'Trek aan', owl: 'Neem mee', broom: 'Neem mee' }[kind], run: () => this.take(kind, sort) };
    }
    if (kind === 'book') return { label: 'Lees een bladzijde', run: tell(PAGES[good.id], () => this.sound.page()) };
    return { label: 'Roer erin', run: tell(STIRS, () => this.sound.blub()) };
  }

  /** From now on you wear this robe, or this owl or broom goes with you */
  take(kind, sort) {
    this.game.put(kind, sort);
    this.sound.sparkle();
    this.turn = this.time + (kind === 'robe' ? 1.8 : 0);
    this.wow = this.time + 1.2;
    const { x, y } = this.R.hero;
    this.burst(x, y - 2.2, 24, ['#ffe27a', '#ffffff', '#ff9fc4']);
  }

  buy(good) {
    const price = this.priceOf(good);
    const { p } = this;
    const why = whyNot(p, good, price);
    if (why) {
      this.shake = 1;
      this.sound.no();
      if (good.price > PURSE) this.say(`${good.price} dukaten! Zo veel past niet eens in jouw beurs. Maar kijken mag altijd.`);
      else if (why === 'list') this.say(`Ho ho! Voor school heb je nog ${listCost(p)} dukaten nodig. Eerst je lijst, dan de leuke dingen!`);
      else if (!vaultOpened(p)) this.say(`Je hebt ${purse(p) ? 'te weinig' : 'nog geen'} dukaten. Ga eerst naar De Mollenbank, daar is jouw kluis!`);
      else this.say(`Je komt ${price - purse(p)} dukaten tekort. In de molkar vind je er altijd wel een paar!`);
      return;
    }
    const before = listLeft(p).length;
    pay(p, price);
    if (good.eat) remember(p, 'sweet');
    if (good.keep !== false) remember(p, good.id);
    this.game.save();
    if (price) this.fly(Math.min(8, 2 + Math.round(price / 6)), this.purseAt, [this.R.keeper + 1.3, this.R.desk - 0.1], { each: () => this.sound.coin() });
    this.sound.buy();
    this.bump = 1;
    this.fresh = { id: good.id.startsWith('book') ? good.id : good.id.split('-')[0], t: 0 };
    this.wow = this.time + 1.4;
    this.burst(this.cardAt.x + 2, this.cardAt.y + 2.4, 26, ['#ffe27a', '#ffffff', '#ff9fc4', '#7ad8ff']);
    this.game.bought(this.fresh.id);
    if (good.said) this.say(good.said);
    const [kind] = good.id.split('-');
    const sort = good.id.slice(kind.length + 1);
    if (good.eat) {
      this.game.eat(good.eat);
      this.sound.chomp();
    }
    if (good.fire) this.game.light(good.fire);
    if (kind === 'robe' || kind === 'owl' || kind === 'broom') this.take(kind, sort);
    this.pick = null;
    if (good.owl) {
      this.sound.hoot();
      this.namesFor(good);
      this.say('O, kijk nou! Hij vindt je lief. Hoe ga je hem noemen?');
    } else if (before && listDone(p)) this.say('Hoera, je lijst is af! Nu heb je alles voor Toverschool Goudvonk!');
  }

  // ---------- A name for your owl ----------

  namesFor(good) {
    const names = [...OWL_NAMES].sort(() => Math.random() - 0.5).slice(0, 4);
    this.naming = { good, names };
  }

  drawNames(ctx, w, h, t, x, y) {
    const { good, names } = this.naming;
    const left = Math.min(3.1, w * 0.34);
    at(ctx, 0.3 + left / 2, h * 0.42, () => drawWare(ctx, good.id, this.time), Math.sin(this.time * 2) * 0.05, left * 0.9);
    letters(ctx, 'Hoe heet jouw uil?', w / 2, 0.78, t * 1.4, { fill: '#6a2a14' });
    const bh = Math.max(0.8, Math.min((h - 2.1) / 5 - 0.12, 1.1));
    const bx = left + 0.6;
    names.forEach((name, i) => this.cardButton(ctx, { x: bx, y: 1.25 + i * (bh + 0.16), w: w - bx - 0.5, h: bh }, x, y, name, () => {
      nameOwl(this.p, good.owl, name);
      this.game.save();
      this.naming = null;
      this.sound.hoot();
      this.say(`${name}! Wat een prachtige naam. Hij vliegt voortaan met je mee.`);
    }, { color: ['#3a5fb0', '#2f8f4a', '#a85a9c', '#c47a24'][i] }));
    this.cardButton(ctx, { x: bx, y: 1.25 + 4 * (bh + 0.16), w: w - bx - 0.5, h: bh }, x, y, 'Andere namen', () => this.namesFor(good), { color: '#6a5f80' });
  }

  // ---------- Taps ----------

  /** x and y in units; not on a button */
  tap(x, y) {
    const { R } = this;
    if (this.naming) return;
    if (this.pick) {
      if (!hit(this.cardAt, x, y)) this.pick = null;
      return;
    }
    const cell = R.cells.find((c) => hit(c, x, y));
    if (cell) {
      this.pick = this.last = cell.good;
      this.read = undefined;
      this.sound.pop();
      return;
    }
    if (Math.abs(x - R.keeper) < 1.5 && y > R.desk - 3.6 && y < R.desk + 0.9) this.joke();
  }

  joke() {
    const { jokes } = this.keeper;
    if (!jokes) return;
    this.told = (this.told ?? -1) + 1;
    this.say(jokes[this.told % jokes.length]);
    this.sound.pop();
  }

  close() {
    // An owl without a name gets the first one
    if (this.naming) nameOwl(this.p, this.naming.good.owl, this.naming.names[0]);
    this.free();
    super.close();
  }

  /** Gives the picture of the room back */
  free() {
    if (this.room) this.room.width = this.room.height = 0;
    this.room = null;
  }
}
