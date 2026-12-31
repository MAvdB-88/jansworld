/**
 * The rails to the vaults, deep under Gouda (ride.js): a line in the plane that goes up and down and even round, with what
 * stands on it, hangs over it and lies there for you. s is how far along the rails something is, in units of about a metre.
 */

import { smooth } from './brush.js';

const STEP = 0.25;

class Track {
  constructor() {
    this.pts = [{ x: 0, y: 0, a: 0 }];
    this.things = []; // { kind: 'jump', 'duck' or 'bats' (do not jump there), look, s, end, rolls }
    this.coins = []; // { s, h }: h is how high over the rails
    this.signs = []; // { s, up }: see drawSign
    this.tunnels = []; // { s, end }
    this.zones = []; // { s, id, name }
    this.sights = []; // { s, look, y }: something to see beside the rails
    this.talks = []; // { s, text }
    this.loops = []; // { s, end }
  }

  get s() {
    return (this.pts.length - 1) * STEP;
  }

  /** Rails of this length; angle(k) is the direction, 0 to the right, positive downwards */
  lay(length, angle, drift = 0) {
    const n = Math.round(length / STEP);
    let { x, y } = this.pts[this.pts.length - 1];
    for (let i = 1; i <= n; i++) {
      const a = angle(i / n);
      x += (Math.cos(a) + drift) * STEP;
      y += Math.sin(a) * STEP;
      this.pts.push({ x, y, a });
    }
    return this;
  }

  flat(length) {
    return this.lay(length, () => 0);
  }

  /** Down (or up, with a negative angle) and level again */
  hill(length, angle) {
    return this.lay(length, (k) => angle * smooth(Math.min(1, k * 3, (1 - k) * 3)));
  }

  /** Upside down, all the way round */
  loop(r = 2.7) {
    const s = this.s;
    this.lay(Math.PI * 2 * r, (k) => -k * Math.PI * 2, 0.16);
    this.loops.push({ s, end: this.s });
    return this;
  }

  cents(n, h = 0.75, gap = 1.15) {
    for (let i = 0; i < n; i++) this.coins.push({ s: this.s + i * gap, h });
    return this;
  }

  /** Something to jump over, with cents in the air above it. look: gap, wide (a gap too), cheese or crate */
  jump(look, before = 6) {
    this.signs.push({ s: this.s, up: true });
    this.flat(before);
    const s = this.s;
    const wide = { gap: 2.7, wide: 4.6 }[look] || 1;
    this.things.push({ kind: 'jump', look, s, end: s + wide, hole: wide > 1 });
    for (let i = -2; i <= 2; i++) this.coins.push({ s: s + wide / 2 + i * 0.95, h: 2.1 - i * i * 0.24 });
    return this.flat(wide + 5.5);
  }

  /** A cheese that comes rolling towards you */
  roll(before = 6) {
    this.jump('cheese', before);
    this.things[this.things.length - 1].rolls = true;
    return this;
  }

  /** Something that hangs too low. look: beam, shelf, rock, ball or crystal; more than one when it is long: stay down */
  duck(look, before = 6, long = 1.2) {
    this.signs.push({ s: this.s, up: false });
    this.flat(before);
    this.things.push({ kind: 'duck', look, s: this.s, end: this.s + long });
    return this.cents(Math.max(3, Math.round(long / 0.9)), 0.55, 0.9).flat(long + 4.8);
  }

  /** So many bats in a row, just over your head: cents to take, as long as you do not jump */
  bats(n) {
    const long = n * 2.4;
    this.signs.push({ s: this.s, up: null });
    this.flat(5);
    this.things.push({ kind: 'bats', look: 'bat', s: this.s, end: this.s + long });
    return this.cents(n * 2, 0.75, 1.2).flat(long + 3);
  }

  tunnel(length, angle = 0.12) {
    const s = this.s;
    this.hill(length, angle);
    this.tunnels.push({ s, end: this.s });
    return this;
  }

  zone(id, name) {
    this.zones.push({ s: this.s, id, name });
    return this;
  }

  sight(look, y = 0) {
    this.sights.push({ s: this.s, look, y });
    return this;
  }

  say(text) {
    this.talks.push({ s: this.s, text });
    return this;
  }

  /** Where the rails are at s: { x, y, a } */
  at(s) {
    const k = Math.max(0, Math.min(this.pts.length - 1.001, s / STEP));
    const i = Math.floor(k);
    const p = this.pts[i];
    const q = this.pts[i + 1];
    const d = k - i;
    return { x: p.x + (q.x - p.x) * d, y: p.y + (q.y - p.y) * d, a: p.a + (Math.abs(q.a - p.a) > 3 ? 0 : (q.a - p.a) * d) };
  }

  /** Are there no rails here? */
  gapAt(s) {
    return this.things.some((o) => o.hole && s > o.s && s < o.end);
  }
}

/** The whole way from De Mollenbank to vault 1272. wide: units of rails you see on the screen, tunnels are longer than that */
export function layTrack(wide) {
  const dark = Math.max(20, wide + 5);
  const t = new Track();
  // To get used to it
  t.zone('klei', 'Onder de Markt');
  t.flat(13).say('Armen binnenboord! Rechts ziet u klei.').cents(4).flat(5).hill(15, 0.62);
  t.sight('digger').say('En links ziet u… ook klei. Prachtig, hè?').jump('gap', 9).cents(3).hill(9, -0.4).sight('bone', 1).duck('beam', 8).hill(12, 0.5).jump('crate').duck('beam');
  t.tunnel(dark, 0.16);
  // Cheeses that come rolling towards you
  t.zone('kaas', 'De kaaskelders').say('Pas op! De kazen zijn vandaag erg enthousiast.');
  t.flat(5).sight('mice').cents(3).flat(6).roll().roll().duck('shelf').hill(11, -0.45).cents(5).hill(11, 0.6).sight('mice').jump('cheese').duck('shelf', 6, 5).roll();
  t.tunnel(dark, 0.42).say('Nu even heel hard gillen! Dat mag hier.');
  // Two holes one after another, and wide ones
  t.zone('meer', 'Het Stille Meer').flat(4).sight('fish').cents(3).jump('gap').jump('gap').say('Ssst! De vissen slapen.').duck('rock').sight('fish').hill(9, 0.4).cents(3).hill(9, -0.4).jump('wide', 7).duck('rock', 6, 7).sight('frogs').jump('wide', 7);
  t.tunnel(dark, 0.1);
  t.zone('disco', 'De Mollendisco').flat(3).sight('dancers').say('Mijn neven! Ze dansen al sinds dinsdag.').cents(4).flat(5).loop(2.7).flat(3).duck('ball').jump('crate').sight('dancers').duck('ball').jump('crate').duck('ball', 7, 4).hill(10, 0.55).loop(2.7).flat(2).jump('gap');
  t.tunnel(dark, 0.3);
  // Bats: whoever jumps there, bumps into them
  t.zone('vleermuis', 'De vleermuizengang').say('Vleermuizen! Hier vooral níét springen!').flat(9).bats(3).jump('crate').bats(2).duck('rock').hill(12, 0.5).jump('wide', 7).bats(4).duck('beam', 6, 6).jump('gap');
  t.tunnel(dark, 0.35);
  // Everything together
  t.zone('kristal', 'De kristalgrot').flat(2).cents(3).jump('gap').duck('crystal').roll().hill(12, 0.62).loop(3).flat(2).jump('wide', 7).duck('crystal', 6, 7).say('Bijna! Remmen… remmen… waar zit de rem?').roll().bats(2).jump('gap').jump('gap').duck('crystal').jump('wide', 7).cents(8).flat(16);
  t.stop = t.s;
  t.flat(wide + 6);
  return t;
}
