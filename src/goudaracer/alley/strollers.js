/**
 * Who walks about in the Kaarslichtsteeg: the animals of Gouda, on their way to a shop or just looking. Come close and
 * they say something. Vos Wegwijs stands by the gate and always knows what you should do next.
 */

import { GOLD } from './parts.js';
import { box, clamp, disc, lerp, letters, oval, poly, shape, stroke } from './brush.js';
import { drawCritter, drawDuck } from './folk.js';
import { STREET } from './houses.js';
import { listCost, listDone, listLeft, owns, purse, vaultOpened } from './goods.js';
import { coin } from './wares.js';

const NEAR = 2.2;
const TALK = 4.2; // seconds
const QUIET = 7; // seconds before the same one speaks again

/** What Vos Wegwijs tells you: what to do next */
export function advice(p) {
  if (!vaultOpened(p)) return purse(p) ? 'Hup, naar De Mollenbank! Jouw kluis is nummer 1272.' : 'Nog geen dukaten? Jouw kluis zit in De Mollenbank. Steeds verder naar rechts!';
  const left = listLeft(p);
  if (left.length && purse(p) < listCost(p)) return 'Te weinig dukaten? Rijd nog eens met het molkarretje, daar liggen er altijd een paar.';
  if (left.length > 1) return `Je hebt nog ${left.length} dingen nodig voor school. Eerst maar ${left[0].name}?`;
  if (left.length) return left[0].id.startsWith('book') ? 'Nog één boek, dan heb je alles!' : `Nog ${left[0].name}, dan heb je alles!`;
  if (!owns(p, 'broom')) return 'Je hebt alles voor school! En weet je wat ook leuk is? Een bezem.';
  if (!owns(p, 'owl')) return 'Je hebt alles! Alleen een uil, die mis je nog. Uilen vinden kinderen leuk.';
  return listDone(p) ? 'De vliegende schuit ligt klaar bij de steiger. Helemaal naar rechts!' : 'Prettige avond!';
}

const bag = (ctx) => {
  shape(ctx, () => {
    ctx.moveTo(-0.05, 0.02);
    ctx.bezierCurveTo(-0.28, 0.16, -0.2, 0.42, 0, 0.42);
    ctx.bezierCurveTo(0.2, 0.42, 0.28, 0.16, 0.05, 0.02);
    ctx.closePath();
  }, '#b0764a', 0.035);
  coin(ctx, 0, 0.25, 0.09);
};
const basket = (ctx) => {
  ctx.beginPath();
  ctx.arc(0, 0.14, 0.16, Math.PI, 0);
  ctx.lineWidth = 0.04;
  ctx.strokeStyle = '#6b4530';
  ctx.stroke();
  for (const [x, c] of [[-0.09, '#d8483f'], [0.02, '#6cba4a'], [0.1, '#ffd23f']]) disc(ctx, x, 0.13, 0.075, c, 0.02);
  poly(ctx, [-0.2, 0.14, 0.2, 0.14, 0.15, 0.36, -0.15, 0.36], '#c98a4c', 0.035);
};
const clock = (ctx) => {
  stroke(ctx, [0, 0, 0, 0.12], GOLD, 0.03);
  disc(ctx, 0, 0.22, 0.12, '#fffaf0', 0.035, '#b5761c');
  stroke(ctx, [0, 0.15, 0, 0.22, 0.06, 0.25], '#2a2230', 0.022);
};
const paper = (ctx) => {
  box(ctx, -0.16, 0.02, 0.32, 0.4, 0.02, '#fff6dc', 0.03);
  letters(ctx, 'NIEUWS', 0, 0.1, 0.07, { fill: '#5a2a14' });
  for (let i = 0; i < 4; i++) stroke(ctx, [-0.11, 0.18 + i * 0.055, 0.11, 0.18 + i * 0.055], 'rgba(60,40,40,0.5)', 0.016);
};

const PEOPLE = [
  { kind: 'fox', name: 'Vos Wegwijs', x: 8.1, y: 0.75, home: 8.1, says: advice, coat: '#2f6b5a' },
  { kind: 'cat', x: 18, y: 1.5, pace: 0.55, says: ['Miauw. Eh… ik bedoel: goedenavond.', 'Ik zoek mijn negende leven. Heb jij het gezien?', 'De stroopwafels zweven vandaag wel heel hoog.', 'Vis met slagroom. Dát is pas toveren.'] },
  { kind: 'hare', x: 27, y: 1.15, pace: 1.9, hold: clock, says: ['Ik ben te laat! Of te vroeg. Welke dag is het?', 'Sorry, geen tijd! Ja, wel een klok, maar geen tijd!', 'Morgen heb ik haast. Vandaag trouwens ook.'] },
  { kind: 'badger', x: 60, y: 1.3, pace: 0.7, says: ['Jij kunt mij niet zien, hoor. Ik ben onzichtbaar!', 'Ssst! Doe alsof je niks ziet. Dat zie je toch ook niet?', 'Mijn drankje werkt! Iedereen loopt zomaar tegen me aan.', 'Wie zei dat? O, dat was ik. Onzichtbaar, hè.'] },
  { kind: 'mouse', x: 36, y: 1.7, pace: 0.85, hold: basket, says: ['Ruik je dat? De maan is bijna rijp!', 'Er zit wéér een hapje uit de maan. Ik was het niet, hoor.', 'Piep! Of nee: toverpiep!'] },
  { kind: 'mole', x: 47, y: 1.05, pace: 0.5, hold: bag, says: ['Ik zie niks. Zie jij wat? Fijn, dan zie jij het voor mij.', 'Onder Gouda is het veel gezelliger. En lekker donker.', 'Dit is geen drop. Dit zijn dukaten. Helaas.'] },
  { kind: 'hedgehog', x: 72, y: 1.6, pace: 0.6, style: { coat: '#3f6fc0' }, says: ['Een knuffel? Liever een handje.', 'Mijn hoed zit altijd vast. Handig met wind.', 'Vliegen op een bezem? Dan kijk ik wel vanaf de grond.'] },
  { kind: 'frog', x: 84, y: 1.25, pace: 0.7, hold: paper, style: { coat: '#6a4f9c' }, says: ['Vroeger was ik een prins. Kikker is leuker.', 'In de krant staat dat er niks in de krant staat.', 'Kwaak betekent ‘hallo’. En ook ‘doei’. En ‘boterham’.'] },
  { kind: 'hedgehog', x: 90, y: 0.9, pace: 0.9, hold: basket, style: { coat: '#2f8f6a', tall: 0.72 }, says: ['Mijn opa verkoopt bezems. Ik verkoop niks, ik eet appels.', 'Als ik groot ben word ik een draak. Of buschauffeur.'] },
  { kind: 'heron', name: 'Schipper Reiger', x: 0, y: 0.75, home: true, says: (p) => (listDone(p) ? 'Alles bij je? Stap dan maar in de vliegende schuit!' : `De schuit vaart als je schoollijst klaar is. Nog ${listLeft(p).length} te gaan!`) }
];

export class Strollers {
  constructor(progress) {
    this.progress = progress;
    this.list = PEOPLE.map((p, i) => {
      const x = p.kind === 'heron' ? STREET.quay + 1.3 : p.x;
      return { ...p, x, home: p.home ? x : null, seed: i * 2.3 + 1, dir: i % 2 ? 1 : -1, stride: i, rest: i % 3, next: 0, quiet: 0, say: '', left: 0, dance: 0, frog: 0 };
    });
    this.ducks = { x: 30, y: 2.05, dir: 1, stride: 0, up: 0 };
  }

  /** me: { x, y, high }: you; hush: nobody talks */
  update(dt, me, hush) {
    let talking = null;
    for (const s of this.list) {
      s.quiet -= dt;
      s.left = Math.max(0, s.left - dt);
      s.dance = Math.max(0, s.dance - dt);
      s.frog = Math.max(0, s.frog - dt);
      const d = Math.hypot(me.x - s.x, (me.y - s.y) * 1.3);
      if (s.left > 0 || s.dance > 0) {
        if (s.left > 0) s.dir = me.x < s.x ? -1 : 1;
        s.walk = null;
      } else if (s.home !== null) {
        s.walk = null;
        s.dir = Math.abs(me.x - s.x) < 7 ? (me.x < s.x ? -1 : 1) : s.kind === 'heron' ? -1 : 1;
      } else {
        s.rest -= dt;
        if (s.rest < 0 && s.rest > -100) {
          // On again, after looking at a window for a while
          s.rest = -100;
          s.goal = clamp(s.x + (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 12), 9, STREET.quay - 2);
          s.lane = 0.6 + Math.random() * 1.25;
        }
        if (s.rest <= -100) {
          s.dir = Math.sign(s.goal - s.x) || 1;
          s.x += s.dir * s.pace * dt;
          s.y += clamp(s.lane - s.y, -0.3 * dt, 0.3 * dt);
          s.stride += s.pace * dt * 5.2;
          s.walk = s.stride;
          if (Math.abs(s.goal - s.x) < 0.1) s.rest = 1 + Math.random() * 4;
        } else s.walk = null;
      }
      if (!hush && me.high < 1 && d < NEAR && s.quiet <= 0 && (!talking || d < talking.d)) talking = { s, d };
    }
    if (talking && !this.list.some((s) => s.left > 0)) this.talk(talking.s);

    const k = this.ducks;
    k.x += k.dir * 0.72 * dt;
    k.stride += dt * 9;
    k.up = Math.max(0, k.up - dt);
    if (k.x > STREET.quay - 3) k.dir = -1;
    if (k.x < 12) k.dir = 1;
  }

  /** Says the next line; or this one */
  talk(s, text = null, seconds = TALK) {
    if (!text) {
      text = s.frog > 0 ? 'Kwaak?!' : typeof s.says === 'function' ? s.says(this.progress) : s.says[s.next++ % s.says.length];
    }
    s.say = text;
    s.left = Math.max(seconds, 1.4 + text.length * 0.055);
    s.quiet = s.left + QUIET;
  }

  /** Whoever is nearest to x, within reach */
  nearest(x, y, reach) {
    let best = null;
    for (const s of this.list) {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < reach && (!best || d < best.d)) best = { s, d };
    }
    return best?.s || null;
  }

  /** What to draw between from and to, as { y, draw } for the scene to put in order */
  drawings(ctx, from, to, time, scale) {
    const out = [];
    for (const s of this.list) {
      if (s.x < from - 1.5 || s.x > to + 1.5) continue;
      out.push({ y: s.y, draw: () => {
        const k = scale(s.y);
        const hop = s.dance > 0 ? Math.abs(Math.sin(time * 7 + s.seed)) * 0.22 : 0;
        ctx.save();
        ctx.translate(s.x, s.y - hop);
        if (s.dance > 0) ctx.rotate(Math.sin(time * 7 + s.seed) * 0.13);
        ctx.scale(s.dir * k, k);
        const kind = s.frog > 0 ? 'frog' : s.kind;
        drawCritter(ctx, kind, { time, walk: s.walk ?? null, talk: s.left > 0, seed: s.seed, hold: s.hold, coat: s.coat, style: s.style, hat: s.frog > 0 ? 'point' : undefined });
        ctx.restore();
      } });
    }
    const k = this.ducks;
    for (let i = 0; i < 5; i++) {
      const x = k.x - k.dir * i * 0.52;
      if (x < from - 1 || x > to + 1) continue;
      const y = k.y + Math.sin(i * 1.7) * 0.05;
      const up = k.up > 0 ? Math.sin(Math.min(1, (6 - k.up) * 0.8, k.up) * Math.PI * 0.5) * (1.6 + Math.sin(time * 2 + i) * 0.3 + i * 0.25) : 0;
      out.push({ y, draw: () => {
        ctx.save();
        ctx.translate(x, y - up);
        ctx.scale(k.dir * (i ? 0.86 : 1.25), i ? 0.86 : 1.25);
        drawDuck(ctx, time + i, k.stride - i * 0.9, i ? '#ffd84a' : '#fff6e0', ['#c4405e', '#6a3f9c', '#2f8f6a', '#2f6fc0', '#e87a24'][i]);
        ctx.restore();
        if (up > 0.1) oval(ctx, x, y, 0.16, 0.035, 'rgba(20,10,36,0.25)', 0);
      } });
    }
    return out;
  }

  /** The bubbles go over everything: [{ x, y, text, show }] */
  bubbles(scale) {
    return this.list.filter((s) => s.left > 0).map((s) => {
      const tall = { heron: 2.02, fox: 1.98, cat: 1.86, bear: 1.8, hare: 1.75, mouse: 1.28, hedgehog: 1.36, frog: 1.42 }[s.frog > 0 ? 'cat' : s.kind] || 1.55;
      return { x: s.x + s.dir * 0.2, y: s.y - tall * scale(s.y), text: s.say, name: s.name, left: s.left, show: clamp(lerp(0.3, 1, Math.min(1, (s.left > 0.18 ? 1 : s.left / 0.18)))) };
    });
  }
}
