/**
 * The lesson in your own class (groep 6): five quiz questions, sums and facts for a nine-year-old. Every
 * right answer earns dragons, and all five right a bonus. A wrong answer costs nothing: you see the right one
 * and why.
 *
 * Facts that were asked come back only when the others have had their turn; that is kept on this device.
 */

export const PER_ANSWER = 2; // dragons
export const BONUS = 5; // for a lesson without mistakes
const QUESTIONS = 5;
const SUMS = 2; // how many of them are sums
const SEEN_KEY = 'goudaracer.quizSeen';

const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (list) => list[int(0, list.length - 1)];

function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = int(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// [question, right answer, wrong answers, why]; add new ones at the end (what was asked is kept by number)
export const FACTS = [
  ['Hoeveel poten heeft een spin?', '8', ['6', '4', '10'], 'Spinnen hebben 8 poten. Insecten hebben er 6.'],
  ['Wat is de grootste planeet van ons zonnestelsel?', 'Jupiter', ['de aarde', 'Mars', 'Saturnus'], 'Jupiter is zo groot dat de aarde er meer dan duizend keer in past.'],
  ['Wat is de hoofdstad van Nederland?', 'Amsterdam', ['Den Haag', 'Rotterdam', 'Utrecht'], 'De regering zit in Den Haag, maar Amsterdam is de hoofdstad.'],
  ['In welke provincie ligt Gouda?', 'Zuid-Holland', ['Utrecht', 'Noord-Holland', 'Zeeland'], 'Gouda ligt in Zuid-Holland.'],
  ['Hoeveel provincies heeft Nederland?', '12', ['10', '11', '14'], 'Flevoland is de jongste van de 12.'],
  ['Welke lekkernij komt uit Gouda?', 'de stroopwafel', ['de pizza', 'de croissant', 'de oliebol'], 'Stroopwafels worden al ongeveer 200 jaar in Gouda gebakken.'],
  ['Welke rivier stroomt langs Gouda?', 'de Hollandse IJssel', ['de Maas', 'de Waal', 'de Vecht'], 'De Hollandse IJssel stroomt van Gouda naar Rotterdam.'],
  ['Waar is de Sint-Janskerk in Gouda beroemd om?', 'de gekleurde ramen', ['de gouden deur', 'de scheve toren', 'de draaiende klok'], 'De gekleurde ramen heten de Goudse Glazen.'],
  ['Hoeveel dagen heeft een schrikkeljaar?', '366', ['365', '364', '360'], 'In een schrikkeljaar heeft februari een dag extra: 29.'],
  ['Wat is het grootste dier van de wereld?', 'de blauwe vinvis', ['de olifant', 'de giraf', 'de haai'], 'Een blauwe vinvis kan wel 30 meter lang worden.'],
  ['Welk dier rent het hardst?', 'het jachtluipaard', ['de leeuw', 'het paard', 'de haas'], 'Een jachtluipaard haalt ongeveer 100 kilometer per uur.'],
  ['Hoeveel harten heeft een octopus?', '3', ['1', '2', '8'], 'Een octopus heeft 3 harten, en blauw bloed!'],
  ['Waarmee ademt een vis onder water?', 'met kieuwen', ['met longen', 'met vinnen', 'met schubben'], 'Met de kieuwen haalt een vis zuurstof uit het water.'],
  ['Wat wordt een kikkervisje later?', 'een kikker', ['een vis', 'een hagedis', 'een slak'], 'Een kikkervisje krijgt pootjes en wordt een kikker.'],
  ['Welke vogel kan niet vliegen?', 'de pinguïn', ['de eend', 'de uil', 'de zwaluw'], 'Pinguïns kunnen niet vliegen, maar wel heel goed zwemmen.'],
  ['Hoe heet het jong van een paard?', 'een veulen', ['een lam', 'een kalf', 'een big'], 'Een lam is van een schaap, een kalf van een koe en een big van een varken.'],
  ['Bij hoeveel graden bevriest water?', '0 graden', ['10 graden', '50 graden', '100 graden'], 'Bij 0 graden wordt water ijs. Bij 100 graden kookt het.'],
  ['Welke kleur krijg je van blauw en geel?', 'groen', ['oranje', 'paars', 'bruin'], 'Blauw en geel samen is groen.'],
  ['Welke kleur krijg je van rood en geel?', 'oranje', ['groen', 'paars', 'roze'], 'Rood en geel samen is oranje.'],
  ['Welke maand heeft de minste dagen?', 'februari', ['januari', 'april', 'december'], 'Februari heeft 28 dagen, en soms 29.'],
  ['Welke ster staat het dichtst bij de aarde?', 'de zon', ['de Poolster', 'de maan', 'Venus'], 'De zon is ook een ster! De maan en Venus zijn geen sterren.'],
  ['Hoe lang doet de aarde over een rondje om de zon?', 'een jaar', ['een dag', 'een week', 'een maand'], 'Eén rondje om de zon duurt een jaar.'],
  ['In welk land staat de Eiffeltoren?', 'Frankrijk', ['Italië', 'Engeland', 'Spanje'], 'De Eiffeltoren staat in Parijs, de hoofdstad van Frankrijk.'],
  ['Wat is de hoofdstad van België?', 'Brussel', ['Antwerpen', 'Gent', 'Luik'], 'Brussel is de hoofdstad van België.'],
  ['Wat is de hoofdstad van Duitsland?', 'Berlijn', ['Keulen', 'Hamburg', 'München'], 'Berlijn is de hoofdstad van Duitsland.'],
  ['Wat is de hoofdstad van Spanje?', 'Madrid', ['Barcelona', 'Sevilla', 'Valencia'], 'Madrid ligt midden in Spanje.'],
  ['In welk land staan de piramides van Gizeh?', 'Egypte', ['Griekenland', 'China', 'Turkije'], 'De piramides zijn graven van farao\'s, de koningen van Egypte.'],
  ['Waar leven ijsberen?', 'bij de Noordpool', ['bij de Zuidpool', 'in de woestijn', 'in het oerwoud'], 'Bij de Zuidpool wonen pinguïns. Een ijsbeer en een pinguïn komen elkaar dus nooit tegen!'],
  ['Hoeveel spelers van één voetbalteam staan er op het veld?', '11', ['9', '10', '12'], '10 veldspelers en 1 keeper.'],
  ['Hoeveel hoeken heeft een zeshoek?', '6', ['5', '7', '8'], 'Het woord zegt het al: zes hoeken. Honingraat bestaat uit zeshoeken.'],
  ['Wie schilderde De Nachtwacht?', 'Rembrandt van Rijn', ['Vincent van Gogh', 'Piet Mondriaan', 'Johannes Vermeer'], 'De Nachtwacht hangt in het Rijksmuseum in Amsterdam.'],
  ['Welk instrument heeft snaren?', 'de gitaar', ['de trommel', 'de trompet', 'de fluit'], 'Een gitaar heeft meestal 6 snaren.'],
  ['Welk orgaan pompt het bloed door je lichaam?', 'je hart', ['je longen', 'je maag', 'je hersenen'], 'Je hart klopt ongeveer 100.000 keer per dag.'],
  ['Wat is de hoogste berg van de wereld?', 'de Mount Everest', ['de Mont Blanc', 'de Vaalserberg', 'de Kilimanjaro'], 'De Mount Everest is meer dan 8.800 meter hoog.'],
  ['Welke zee ligt naast Nederland?', 'de Noordzee', ['de Middellandse Zee', 'de Rode Zee', 'de Zwarte Zee'], 'Aan de overkant van de Noordzee ligt Engeland.'],
  ['Wat betekent een rond bord met een rode rand en het getal 30?', 'je mag niet harder dan 30', ['je moet minstens 30', 'nog 30 kilometer', 'je bent 30 jaar'], 'Het is de maximumsnelheid. Pas op voor flitspalen!'],
  ['Aan welke kant van de weg rijd je in Nederland?', 'rechts', ['links', 'in het midden', 'dat mag je zelf weten'], 'In Engeland rijden ze juist links.'],
  ['Welke dinosaurus had drie hoorns op zijn kop?', 'de triceratops', ['de T. rex', 'de stegosaurus', 'de velociraptor'], 'Tri betekent drie.'],
  ['Wat eet een reuzenpanda het liefst?', 'bamboe', ['vis', 'bananen', 'honing'], 'Een panda eet wel 12 uur per dag bamboe.'],
  ['Welk dier slaapt ondersteboven?', 'de vleermuis', ['de egel', 'de uil', 'de eekhoorn'], 'Vleermuizen hangen aan hun pootjes.'],
  ['Hoeveel ogen heeft een bij?', '5', ['2', '4', '8'], 'Twee grote ogen, en nog drie kleine boven op de kop.'],
  ['Wat is zwaarder?', 'ze zijn even zwaar', ['1 kilo veren', '1 kilo stenen'], 'Een kilo is een kilo! Je hebt alleen wel héél veel veren nodig.'],
  ['Hoeveel meter is een kilometer?', '1000', ['10', '100', '10.000'], 'Kilo betekent duizend.'],
  ['Hoeveel centimeter is een meter?', '100', ['10', '50', '1000'], 'Een meter is 100 centimeter.'],
  ['Op welke dag vieren we meestal Koningsdag?', '27 april', ['5 mei', '5 december', '1 januari'], 'Op 27 april is koning Willem-Alexander jarig.'],
  ['Hoe heet het volkslied van Nederland?', 'het Wilhelmus', ['het Lang zal hij leven', 'het Zilveren Vloot', 'het Oranjelied'], 'Het Wilhelmus is een van de oudste volksliederen van de wereld.'],
  ['Waar wijst de naald van een kompas naartoe?', 'het noorden', ['het zuiden', 'het oosten', 'de zon'], 'Handig bij scouting: weet je het noorden, dan weet je alles.'],
  ['Waar komt de zon op?', 'in het oosten', ['in het westen', 'in het noorden', 'overal'], 'De zon komt op in het oosten en gaat onder in het westen.'],
  ['Wat hebben mensen nodig uit de lucht?', 'zuurstof', ['rook', 'waterdamp', 'helium'], 'Bomen en planten maken zuurstof voor ons.'],
  ['Morgen … ik tien jaar. Wat moet er staan?', 'word', ['wordt', 'wort', 'worden'], 'Ik word, zonder t. Hij wordt, met een t.'],
  ['Welk woord is goed geschreven?', 'fietsen', ['vietsen', 'fiedsen', 'fietzen'], 'Fietsen, met een f en een ts.'],
  ['Wat is het meervoud van ei?', 'eieren', ['eis', 'eien', 'eiers'], 'Eén ei, twee eieren.'],
  ['Wat is het tegenovergestelde van smal?', 'breed', ['lang', 'hoog', 'klein'], 'Een smalle straat en een brede straat.'],
  ['Wat ligt er vaak om een kasteel heen?', 'een slotgracht', ['een snelweg', 'een zwembad', 'een duin'], 'Door het water konden vijanden niet bij de muren komen.'],
  ['Hoe noem je iemand die dieren beter maakt?', 'een dierenarts', ['een tandarts', 'een boer', 'een bakker'], 'In Gouda zijn ook dierenartsen: zoek hun teken maar eens op de kaart!'],
  ['Waarvan wordt kaas gemaakt?', 'melk', ['meel', 'eieren', 'boter'], 'Voor 1 kilo Goudse kaas is ongeveer 10 liter melk nodig.']
];

const euro = (cents) => `€ ${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`;

/** Three wrong answers near the right one */
function near(right, steps) {
  const wrong = new Set();
  while (wrong.size < 3) {
    const n = right + pick(steps) * pick([-1, 1]);
    if (n > 0 && n !== right) wrong.add(n);
  }
  return [...wrong];
}

const numbers = (q, right, steps, why, show = String) => ({ q, right: show(right), wrong: near(right, steps).map(show), why });

const SUM_KINDS = [
  () => {
    const a = int(3, 10);
    const b = int(3, 10);
    return numbers(`Hoeveel is ${a} × ${b}?`, a * b, [1, 2, a, b], `${a} × ${b} = ${a * b}`);
  },
  () => {
    const a = int(3, 10);
    const b = int(3, 10);
    return numbers(`Hoeveel is ${a * b} : ${a}?`, b, [1, 2, 3], `Want ${b} × ${a} = ${a * b}`);
  },
  () => {
    const a = int(12, 60) * 10 + int(0, 9);
    const b = int(12, 35) * 10 + int(0, 9);
    return numbers(`Hoeveel is ${a} + ${b}?`, a + b, [1, 10, 20, 100], `${a} + ${b} = ${a + b}`);
  },
  () => {
    const b = int(11, 40) * 10 + int(0, 9);
    const c = int(11, 50) * 10 + int(0, 9);
    return numbers(`Hoeveel is ${b + c} − ${b}?`, c, [1, 10, 20, 100], `Want ${b} + ${c} = ${b + c}`);
  },
  () => {
    const carts = int(3, 9);
    const each = int(4, 9);
    return numbers(`Er zijn ${carts * each} kazen. Je verdeelt ze eerlijk over ${carts} karren. Hoeveel kazen liggen er op elke kar?`, each, [1, 2, 3], `${carts * each} : ${carts} = ${each}`);
  },
  () => {
    const n = int(3, 6);
    const price = pick([125, 150, 175, 250]);
    return numbers(`Een stroopwafel kost ${euro(price)}. Je koopt er ${n}. Hoeveel moet je betalen?`, n * price, [25, 50, 100, 150], `${n} × ${euro(price)} = ${euro(n * price)}`, euro);
  },
  () => {
    const weeks = int(3, 9);
    return numbers(`Hoeveel dagen zijn ${weeks} weken?`, weeks * 7, [1, 7, 3], `${weeks} × 7 = ${weeks * 7}`);
  },
  () => {
    const step = int(3, 9);
    const from = int(1, 6) * step;
    const row = [0, 1, 2, 3].map((i) => from + i * step);
    return numbers(`Welk getal komt hierna? ${row.join(', ')}, …`, from + 4 * step, [1, 2, step], `Er komt steeds ${step} bij.`);
  },
  () => {
    const hour = int(1, 9);
    const start = pick([0, 15, 30]);
    const extra = pick([30, 45, 60, 90]);
    const clock = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} uur`;
    const from = hour * 60 + start;
    return numbers(`Het is ${clock(from)}. Je fietst ${extra} minuten. Hoe laat kom je aan?`, from + extra, [15, 30, 60], `${extra} minuten later is het ${clock(from + extra)}.`, clock);
  },
  () => {
    const half = int(12, 95);
    return numbers(`Wat is de helft van ${half * 2}?`, half, [1, 5, 10], `Want ${half} + ${half} = ${half * 2}`);
  }
];

function seenFacts() {
  try {
    const list = JSON.parse(localStorage.getItem(SEEN_KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Questions for one lesson: { q, answers, right (index), why } */
export function makeLesson() {
  let seen = seenFacts();
  const count = QUESTIONS - SUMS;
  if (FACTS.length - seen.length < count) seen = [];
  const chosen = shuffle(FACTS.map((_, i) => i).filter((i) => !seen.includes(i))).slice(0, count);
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, ...chosen]));
  } catch {
    // storage full or disabled: questions may come back sooner
  }
  const facts = chosen.map((i) => ({ q: FACTS[i][0], right: FACTS[i][1], wrong: FACTS[i][2], why: FACTS[i][3] }));
  const sums = shuffle(SUM_KINDS).slice(0, SUMS).map((make) => make());
  return shuffle([...facts, ...sums]).map(({ q, right, wrong, why }) => {
    const answers = shuffle([right, ...wrong]);
    return { q, answers, right: answers.indexOf(right), why };
  });
}

export class Quiz {
  /**
   * deps: showDialog(html, handlers), earn(dragons) for every right answer, done() when the lesson is over or
   * you get up, tally counts it for the statistics, sound: { right, wrong, win }
   */
  constructor(deps) {
    this.deps = deps;
  }

  start() {
    this.questions = makeLesson();
    this.at = 0;
    this.results = [];
    this.earned = 0;
    this.ask();
  }

  /** A dot for every question: right, wrong, or still to come */
  dots() {
    return this.questions.map((_, i) => (i < this.results.length ? (this.results[i] ? '🟢' : '🔴') : '⚪')).join(' ');
  }

  ask(chosen = null) {
    const { q, answers, right, why } = this.questions[this.at];
    const answered = chosen !== null;
    const good = chosen === right;
    const handlers = {};
    const buttons = answers.map((a, i) => {
      if (!answered) handlers[`qz-${i}`] = () => this.answer(i);
      const look = !answered ? '' : i === right ? 'good' : i === chosen ? 'bad' : 'locked';
      return `<button class="btn ${look}" id="qz-${i}"><span class="label">${a}</span><span class="stars">${look === 'good' ? '✅' : look === 'bad' ? '❌' : ''}</span></button>`;
    }).join('');
    if (answered) handlers['qz-next'] = () => this.next();
    else handlers['qz-stop'] = () => this.deps.done();
    this.deps.showDialog(`
      <div class="license">👩‍🏫 Vraag ${this.at + 1} van ${this.questions.length} &nbsp; ${this.dots()}</div>
      <h2>${q}</h2>
      <div class="answers">${buttons}</div>
      ${answered
    ? `<p><b>${good ? `🎉 Goed zo! +${PER_ANSWER} draken` : 'Jammer, bijna!'}</b><br>${why}</p>
        <button class="btn primary" id="qz-next">${this.at + 1 < this.questions.length ? 'Volgende vraag ▶' : 'Klaar! ▶'}</button>`
    : '<button class="btn small" id="qz-stop">Opstaan</button>'}
    `, handlers);
  }

  answer(i) {
    const good = i === this.questions[this.at].right;
    this.results.push(good);
    this.deps.tally.count('questions');
    if (good) {
      this.deps.tally.count('right');
      this.earned += PER_ANSWER;
      this.deps.earn(PER_ANSWER);
      this.deps.sound.right();
    } else {
      this.deps.sound.wrong();
    }
    this.ask(i);
  }

  next() {
    this.at++;
    if (this.at < this.questions.length) {
      this.ask();
      return;
    }
    const good = this.results.filter(Boolean).length;
    const all = good === this.questions.length;
    this.deps.tally.count('lessons');
    if (all) {
      this.deps.tally.count('perfect');
      this.earned += BONUS;
      this.deps.earn(BONUS);
    }
    if (good) this.deps.sound.win();
    this.deps.showDialog(`
      <div class="big">${all ? '🏆' : good >= 3 ? '🌟' : '📖'}</div>
      <h2>${all ? 'Alles goed!' : `${good} van de ${this.questions.length} goed`}</h2>
      <p>${this.dots()}<br>
      ${this.earned ? `🐉 Je verdient ${this.earned} draken!${all ? `<br>Daar zit een bonus van ${BONUS} bij.` : ''}` : 'De juf zegt: “Van fouten leer je het meest. Probeer het nog eens!”'}</p>
      <button class="btn primary" id="qz-again">Nog een les! 📚</button>
      <button class="btn small" id="qz-stop">Opstaan</button>
    `, { 'qz-again': () => this.start(), 'qz-stop': () => this.deps.done() });
  }
}
