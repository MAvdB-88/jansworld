/**
 * Café Het Zonnetje and the secret behind it: through the café (zonnetje.js) to the garden, with the right spell (spell.js)
 * through the gate, and then you are in the Kaarslichtsteeg (alley.js), the street of the wizards of Gouda. This puts it all
 * together. For the rest of the game it is one building (enter, update, draw, label, action); the shops, the bank, the cart and
 * so on are scenes on the stage (stage.js).
 *
 * What you own and your dukaten are progress (goods.js): magic, ducatsIn and ducatsOut. Which of your robes, owls and brooms
 * you have with you is kept on this device only.
 */

import { Alley, STAR_PRIZE } from './alley.js';
import { Bank } from './bank.js';
import { earn, listDone, owns, remember, vaultOpened, which } from './goods.js';
import { Letter } from './letter.js';
import { Ride } from './ride.js';
import { Sail } from './sail.js';
import { Shop } from './shop.js';
import { Spell } from './spell.js';
import { cartSong, streetSong, tunes } from './tunes.js';
import { CENTS, Vault } from './vault.js';
import { WandShop } from './wandShop.js';
import { WOODS } from './wares.js';
import { Zonnetje } from './zonnetje.js';

export const ALLEY_KEY = 'goudaracer.alley'; // also forgotten when logging out (src/landing/main.js)

/** The café is in the Keizerstraat; angle: the way you walk out of the door */
export const ZONNETJE = {
  id: 'zonnetje', name: 'Café Het Zonnetje', emoji: '☀️', the: 'café Het Zonnetje',
  lat: 52.0092078, lon: 4.7082542, angle: -0.447
};

const LETTER_AFTER = 5; // seconds in the street before the post comes
const SHUT = 2.6; // seconds before the gate closes behind you

function load() {
  try {
    const kept = JSON.parse(localStorage.getItem(ALLEY_KEY));
    return kept && typeof kept === 'object' ? kept : {};
  } catch {
    return {}; // nothing kept yet
  }
}

export class Magic {
  /**
   * game: progress, canvas, stage, tally, playing() are you walking around in here, pause() and play() for a scene on the stage,
   * save(), and exit() to go outside
   */
  constructor(game) {
    this.game = game;
    this.kept = load(); // robe, owl, broom: with you now; alley: you were in the street
    this.scene = null; // the one of ours on the stage
    this.riddle = -1;
    this.waited = 0;
    const { progress, canvas, playing, save } = game;
    const met = new Set();
    this.shared = {
      progress, canvas, playing, save, sound: tunes, kept: {},
      wear: () => this.wear(),
      put: (kind, id) => this.keep({ [kind]: id }),
      hero: () => this.hero(),
      inset: () => this.inset,
      first: (id) => !met.has(id) && !!met.add(id)
    };
    this.cafe = new Zonnetje({ ...this.shared, leave: () => this.toTown(), spell: () => this.saySpell() });
    this.alley = new Alley({
      ...this.shared,
      enter: (house) => this.goIn(house),
      leave: () => this.toGarden(),
      letter: () => this.read(),
      sail: () => this.sail(),
      stars: () => this.allStars()
    });
    this.place = this.cafe;
    // What sticks out into the screen of a phone, on the right
    const measure = () => (this.inset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-right')) || 0);
    measure();
    window.addEventListener('resize', measure);
  }

  get p() {
    return this.game.progress;
  }

  // ---------- As a building ----------

  /** Through the front door of the café */
  enter() {
    this.place = this.cafe;
    this.cafe.go('cafe', 'street');
    this.keep({ alley: false });
  }

  /** After the page was loaded again (resume.js) */
  comeBack() {
    if (this.kept.alley) this.toAlley('gate');
    else this.enter();
  }

  update(dt, ctrl) {
    const { cafe } = this;
    if (cafe.wake) {
      cafe.wake.open = Math.max(0, cafe.wake.open - dt / SHUT);
      cafe.wake.awake = Math.min(1, cafe.wake.open * 3);
      if (!cafe.wake.open) cafe.wake = null;
    }
    this.place.update(dt, ctrl);
    if (!this.inAlley || this.p.magic.includes('letter') || !this.game.playing()) return;
    this.waited += dt;
    if (this.waited > LETTER_AFTER) this.read();
  }

  draw(...args) {
    this.place.draw(...args);
  }

  get label() {
    return this.place.label;
  }

  get action() {
    return this.place.action;
  }

  get inAlley() {
    return this.place === this.alley;
  }

  /** The two buttons that are only in the street: null when they are not there */
  get wandButton() {
    return this.inAlley && this.alley.canCast ? { run: () => this.alley.cast() } : null;
  }

  get broomButton() {
    if (!this.inAlley || !this.wear().broom) return null;
    const up = !!this.alley.me.broom;
    return { icon: up ? '🛬' : '🧹', label: up ? 'LANDEN' : 'VLIEGEN', run: () => this.alley.fly() };
  }

  /** All the time; on: you are in here, and not in a menu */
  music(on) {
    if (on && this.inAlley) streetSong.prepare();
    const mine = on && this.scene && this.game.stage.scene === this.scene;
    const quiet = this.scene instanceof Spell || this.scene instanceof Ride || this.scene instanceof Vault;
    streetSong.set(on && (mine ? !quiet : this.inAlley && this.game.playing()));
    cartSong.set(mine && this.scene instanceof Ride);
  }

  // ---------- What you have with you ----------

  keep(change) {
    Object.assign(this.kept, change);
    try {
      localStorage.setItem(ALLEY_KEY, JSON.stringify(this.kept));
    } catch {
      // storage full or disabled: it just isn't kept
    }
  }

  wear() {
    const one = (kind) => (this.kept[kind] && owns(this.p, `${kind}-${this.kept[kind]}`) ? this.kept[kind] : which(this.p, kind));
    return { robe: one('robe'), owl: one('owl'), broom: one('broom') };
  }

  /** How you look, for drawHero */
  hero() {
    const wood = which(this.p, 'wand')?.split('-')[0];
    return { robe: this.wear().robe, wand: WOODS[wood]?.color || null };
  }

  // ---------- From one place to another ----------

  toTown() {
    this.game.exit();
  }

  toGarden() {
    this.place = this.cafe;
    this.cafe.go('garden', 'alley');
    this.cafe.wake = { awake: 1, open: 1 };
    tunes.stones();
    this.keep({ alley: false });
  }

  toAlley(from) {
    this.place = this.alley;
    this.waited = 0;
    this.alley.enter(from);
    this.keep({ alley: true });
  }

  show(scene) {
    this.scene = scene;
    this.game.pause();
    this.game.stage.show(scene);
  }

  /** The stage is empty again, and you walk on */
  hide() {
    this.scene = null;
    this.game.stage.hide();
    this.game.play();
  }

  /** Out of a door in the street */
  back(from) {
    this.hide();
    this.toAlley(from);
    if (!listDone(this.p) || this.p.magic.includes('party')) return;
    remember(this.p, 'party');
    this.game.save();
    tunes.fanfare();
    this.alley.party();
  }

  saySpell() {
    streetSong.prepare();
    const spell = new Spell({
      ...this.shared,
      close: () => this.hide(),
      through: () => {
        this.game.tally.count('gates');
        this.back('gate');
      }
    }, this.riddle);
    this.riddle = spell.number;
    this.show(spell);
  }

  goIn(house) {
    const game = {
      ...this.shared,
      close: () => this.back(house.id),
      eat: (kind) => this.alley.eat(kind),
      light: (kind) => this.alley.light(kind),
      bought: (id) => this.alley.bought(id),
      ride: () => this.ride()
    };
    tunes.shopBell();
    if (house.id === 'bank') cartSong.prepare();
    this.show(new ({ bank: Bank, wands: WandShop }[house.id] || Shop)(house, game));
  }

  ride() {
    this.game.tally.count('cartrides');
    this.show(new Ride({
      ...this.shared,
      arrive: (cents) => this.show(new Vault({ ...this.shared, close: () => this.back('bank') }, cents)),
      // You stopped halfway: what you found is yours
      close: (cents) => {
        const n = earn(this.p, Math.floor(cents / CENTS));
        this.game.save();
        this.back('bank');
        if (n) this.alley.speak(`Toch ${n} ${n === 1 ? 'dukaat' : 'dukaten'} gevonden!`);
      }
    }, vaultOpened(this.p)));
  }

  read() {
    const again = this.p.magic.includes('letter');
    this.show(new Letter({
      ...this.shared,
      close: () => {
        this.hide();
        if (again) return;
        remember(this.p, 'letter');
        this.game.save();
        this.alley.speak('Wauw! Eerst dukaten halen bij De Mollenbank.', 4.5);
      }
    }, again));
  }

  sail() {
    this.game.tally.count('sails');
    this.show(new Sail({ ...this.shared, close: () => this.back('jetty') }));
  }

  /** All the stars over the roofs, on your broom */
  allStars() {
    const n = earn(this.p, STAR_PRIZE);
    this.game.save();
    tunes.fanfare();
    this.alley.bump = 1;
    this.alley.speak(n ? `Alle sterren! Dat is ${n} dukaten!` : 'Alle sterren! Maar mijn beurs zit vol.', 4);
  }
}
