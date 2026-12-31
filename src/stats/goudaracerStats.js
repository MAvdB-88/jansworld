import { h } from '../ui/dom.js';
import { number, distance, duration, raceTime, times, stars, percent, group, tiles, meter, row, finds, folding, note } from './parts.js';
import { MISSIONS } from '../goudaracer/missions.js';
import { DUTIES, TEAMS } from '../goudaracer/duty.js';
import { SPRINTS, RIVAL_NAME } from '../goudaracer/sprints.js';
import { KINDS, HIDDEN, dragonCount } from '../goudaracer/dragons.js';
import { CARS, EARNED, WINGS, BUDDY, WALK, ownsCar, walletText } from '../goudaracer/garage.js';
import { EVENTS } from '../goudaracer/athletics.js';
import { SONGS } from '../goudaracer/drums.js';
import { EMOTIONS } from '../goudaracer/emotions.js';
import { SCHOOL } from '../goudaracer/school.js';
import { schoolPlan } from '../goudaracer/indoors/schoolPlan.js';
import { SPINNERIJ } from '../goudaracer/spinnerij.js';
import { spinnerijPlan } from '../goudaracer/indoors/spinnerijPlan.js';
import { CHOCOLATE } from '../goudaracer/chocolate.js';
import { chocolatePlan } from '../goudaracer/indoors/chocolatePlan.js';
import { POOL } from '../goudaracer/pool.js';
import { garagePlan } from '../goudaracer/indoors/garagePlan.js';
import { gammaPlan } from '../goudaracer/indoors/gammaPlan.js';
import { jumboPlan } from '../goudaracer/indoors/jumboPlan.js';
import { poolPlan } from '../goudaracer/indoors/poolPlan.js';
import { GOODS, LIST, owns } from '../goudaracer/alley/goods.js';
import { heightText } from '../goudaracer/rocketLaunch.js';
import { slug, treasureId } from '../goudaracer/tally.js';
import { CELL, COLS, ROWS, LEFT, TOP, countCells, hasCell } from '../goudaracer/explored.js';
import catalog from '../goudaracer/catalog.json';

/** What the statistics screen shows of GoudaRacer. All of it is in the progress: see tally.js for the names */

// Buildings you can go into; plan: the rooms there are to see, and small things to find (indoors/building.js)
const BUILDINGS = [
  { id: 'school', emoji: SCHOOL.emoji, name: SCHOOL.name, plan: schoolPlan() },
  { id: 'spinnerij', emoji: SPINNERIJ.emoji, name: SPINNERIJ.name, plan: spinnerijPlan() },
  { id: 'chocolate', emoji: CHOCOLATE.emoji, name: 'Chocoladefabriek', plan: chocolatePlan() },
  { id: 'pool', emoji: POOL.emoji, name: POOL.name, plan: poolPlan() },
  { id: 'zonnetje', emoji: '☀️', name: 'Café Het Zonnetje' },
  { id: 'track', emoji: '🏟️', name: 'Atletiekbaan' },
  { id: 'shop', emoji: '🛒', name: 'Jumbo', plan: jumboPlan() },
  { id: 'gamma', emoji: '🔨', name: 'Gamma', plan: gammaPlan() },
  { id: 'garage', emoji: '🔧', name: 'Garage', plan: garagePlan() },
  { id: 'yacht', emoji: '🛥️', name: 'Superjacht' }
];

// The kinds of places on the map (scripts/goudaracer/places.mjs)
const PLACE_KINDS = {
  hospital: ['🏥', 'Ziekenhuizen'], school: ['🏫', 'Scholen'], library: ['📚', 'Bibliotheken'], garage: ['🔧', 'Garages'],
  supermarket: ['🛒', 'Supermarkten'], bakery: ['🥐', 'Bakkers'], icecream: ['🍦', 'IJssalons'], cheeseshop: ['🧀', 'Kaaswinkels'],
  cheese: ['🧀', 'Kaas en waag'], toys: ['🧸', 'Speelgoedwinkels'], diy: ['🔨', 'Bouwmarkten'], church: ['⛪', 'Kerken'],
  windmill: ['🌬️', 'Molens'], museum: ['🏛️', 'Musea'], townhall: ['🏛️', 'Stadhuizen'], theatre: ['🎭', 'Theaters'],
  cinema: ['🎬', 'Bioscopen'], station: ['🚉', 'Stations'], pool: ['🏊', 'Zwembaden'], police: ['🚓', 'Politiebureaus'],
  fire: ['🚒', 'Brandweerkazernes'], pharmacy: ['💊', 'Apotheken'], doctor: ['🩺', 'Huisartsen'], dentist: ['🦷', 'Tandartsen'],
  vet: ['🐾', 'Dierenartsen']
};

const DOTS = { green: '🟢', blue: '🔵', red: '🔴', gold: '🟡', rainbow: '🌈' };
const COLOURS = { green: 'Groene', blue: 'Blauwe', red: 'Rode', gold: 'Gouden', rainbow: 'Regenboog' };

const total = (list) => list.reduce((a, b) => a + b, 0);

export function goudaracerSections(p, map) {
  const stat = (name) => p.stats?.[name] || 0;
  const seen = new Set(p.seen);
  const starsOf = (list) => total(list.map((m) => p.stars[m.id] || 0));
  // A school or hospital with several buildings is one place: found when you have been to any of them
  const byName = new Map();
  for (const [id, kind, name] of catalog.places) {
    const key = `${kind} ${name || id}`;
    if (!byName.has(key)) byName.set(key, { kind, found: false, text: name || PLACE_KINDS[kind]?.[1] || kind });
    if (seen.has(id)) byName.get(key).found = true;
  }
  const places = [...byName.values()];
  const roomsOf = ({ id, plan }) => [...new Set(plan.floors.flatMap((floor) => floor.rooms).filter((r) => r.sign !== false).map((r) => r.name))]
    .map((name) => ({ found: seen.has(`room_${id}_${slug(name)}`), text: name }));
  const smallThings = BUILDINGS.filter((b) => b.plan?.treasure).map(({ id, emoji, name, plan }) => {
    const ids = plan.floors.flatMap((floor, level) => floor.treasures.map((_, i) => treasureId(id, level, i)));
    return meter(plan.treasure.icon, `${plan.treasure.many[0].toUpperCase()}${plan.treasure.many.slice(1)}: ${emoji} ${name}`, ids.filter((x) => seen.has(x)).length, ids.length);
  });
  const books = catalog.books.map(([id, title]) => ({ found: seen.has(`book_${id}`), text: title }));
  const roles = EMOTIONS.map((e) => ({ found: seen.has(`role_${e.id}`), text: `${e.emoji} ${e.name.toLowerCase()}` }));
  const buildings = BUILDINGS.map((b) => ({ found: seen.has(`in_${b.id}`), text: `${b.emoji} ${b.name}` }));
  const things = [...EARNED, ...CARS, WINGS, BUDDY];
  const dragonsFound = (kind) => p.dragons.filter((id) => id.startsWith(`${kind}-`)).length;
  const have = (list) => list.filter((x) => x.found).length;

  // Everything there is to collect: [emoji, name, what you have, all]
  const parts = [
    ['🎯', 'Sterren met missies', starsOf([...MISSIONS, ...DUTIES]), (MISSIONS.length + DUTIES.length) * 3],
    ['🏁', 'Sterren met sprints', starsOf(SPRINTS), SPRINTS.length * 3],
    ['🐉', 'Draken gevonden', total(Object.keys(HIDDEN).map(dragonsFound)), total(Object.values(HIDDEN))],
    ['🚗', 'Voertuigen en extra\'s', things.filter((c) => ownsCar(p, c.id)).length, things.length],
    ['🗺️', 'Vakjes van de kaart', countCells(p.explored, catalog.cells), countCells(catalog.cells)],
    ['📍', 'Bijzondere plekken', have(places), places.length],
    ['🚪', 'Gebouwen van binnen', have(buildings), buildings.length],
    ['🥁', 'Sterren met drummen', total(SONGS.map((s) => stat(`stars_${s.id}`))), SONGS.length * 3],
    ['🎭', 'Gevoelens gespeeld', have(roles), roles.length],
    ['📖', 'Boeken uitgelezen', have(books), books.length]
  ];

  const travelled = [WALK, ...EARNED, ...CARS,
    { type: 'lelievlet', emoji: '⛵', name: 'Lelievlet' }, { type: 'jetski', emoji: '🌊', name: 'Jetski' },
    { type: 'greenwheels', emoji: '🚗', name: 'Deelauto' }, { type: 'helicopter', emoji: '🚁', name: 'Helikopter' }, { type: 'firetruck', emoji: '🚒', name: 'Brandweerauto' },
    { type: 'police-car', emoji: '🚓', name: 'Politieauto' }].map((v) => ({ ...v, metres: stat(`m_${v.type}`) }));

  const overview = () => {
    const done = Math.floor(total(parts.map(([, , a, b]) => percent(a, b))) / parts.length);
    const facts = [
      ['👋', 'Mensen gegroet', stat('greeted')],
      ['🧯', 'Brand geblust', stat('fires')],
      ['🦹', 'Een boef gearresteerd', stat('crooks')],
      ['🚨', 'Verkeersregels overtreden', stat('offences')],
      ['🚓', 'Aangehouden door de politie', stat('busted')],
      ['😅', 'Aan de politie ontsnapt', stat('shaken')],
      ['😡', 'Gepakt door een boze leraar', stat('teachercaught')],
      ['🏃', 'Ontsnapt aan een boze leraar', stat('teacherescaped')],
      ['📍', 'Adressen gevonden met je drone', stat('addresses')],
      ['🪝', 'Opgetild door je drone', stat('lifts')],
      ['🛫', 'Opgestegen', stat('flights')],
      ['🏠', 'Op een dak geland', stat('roofs')],
      ['🛻', 'Over auto\'s heen gereden', stat('squashed')],
      ['🦈', 'Auto\'s opgegeten', stat('eaten')],
      ['🔥', 'Bomen in brand gestoken', stat('trees')],
      ['🕵️', 'Lamborghini teruggepakt', stat('takenback')],
      ['🚗', 'Een deelauto gehuurd', stat('rentals')],
      ['🚁', 'Met de helikopter weg van je jacht', stat('helicopter')],
      ['🍦', 'Lekkers gegeten op je jacht', stat('treats')],
      ['😴', 'Geslapen op je jacht', stat('naps')],
      ['🎬', 'Films gekeken op je jacht', stat('films')]
    ].filter(([, , n]) => n);
    return [
      h('div', { class: 'st-hero' }, h('b', {}, `${done}%`), h('span', {}, 'van GoudaRacer ontdekt')),
      tiles(
        ['⏱️', duration(stat('play')), 'gespeeld'],
        ['🧭', distance(total(travelled.map((v) => v.metres))), 'afgelegd'],
        ['💨', `${number(stat('topspeed'))} km/u`, 'topsnelheid'],
        ['🐉', walletText(p), 'draken om uit te geven']
      ),
      group('Wat heb je al?', parts.map((x) => meter(...x))),
      facts.length > 0 && group('Avonturen', facts.map(([emoji, label, n]) => row(emoji, label, times(n)))),
      note('Tijd, afstand, ontdekte plekken en avonturen tellen mee sinds dit scherm er is.')
    ];
  };

  const result = (m, emoji, wins = '') => {
    const n = stat(`n_${m.id}`);
    const best = p.times?.[m.id];
    const got = p.stars[m.id] || 0;
    return row(emoji, m.title, stars(got), {
      note: [best && `⏱️ ${raceTime(best)}`, n && `${times(n)} gedaan`, n && wins].filter(Boolean).join(' · ') || (got ? '' : 'Nog niet gedaan'), off: !got
    });
  };
  const all = [...MISSIONS, ...DUTIES, ...SPRINTS];
  const missions = () => [
    tiles(
      ['⭐', `${number(starsOf(all))}`, `van de ${all.length * 3} sterren`],
      ['🪪', p.license ? 'Ja!' : 'Nog niet', 'rijbewijs gehaald'],
      ['🏆', number(total(SPRINTS.map((s) => stat(`won_${s.id}`)))), `keer gewonnen van ${RIVAL_NAME}`]
    ),
    group('Missies', MISSIONS.map((m) => result(m, m.emoji))),
    Object.entries(TEAMS).map(([team, { title }]) => group(title, DUTIES.filter((d) => d.team === team).map((d) => result(d, d.emoji)))),
    group(`Sprints tegen ${RIVAL_NAME}`, SPRINTS.map((s) => result(s, s.vehicle === 'car' ? '🚗' : '🚲', `${times(stat(`won_${s.id}`))} gewonnen`))),
    group('Samen racen', row('👫', 'Races tegen een vriend of vriendin', times(stat('duoraces'))), row('🥇', 'Daarvan als eerste binnen', times(stat('duowins'))))
  ].flat();

  const dragons = () => {
    const { fromStars, found } = dragonCount(p);
    const catches = total(p.dragons.map((id) => p.catches[id]?.n || 1));
    return [
      tiles(['🐉', walletText(p), 'om uit te geven'], ['🥅', times(catches), 'een draak gevangen']),
      group('Gevonden in Gouda', Object.keys(KINDS).filter((k) => HIDDEN[k]).map((k) => meter(DOTS[k], `${COLOURS[k]} draken`, dragonsFound(k), HIDDEN[k]))),
      group('Hoe je ze verdiende',
        row('🗺️', 'Gevangen op de kaart', number(found), { note: 'Een gouden draak telt voor 5, een regenboogdraak voor 10' }),
        row('⭐', 'Met sterren', number(fromStars)),
        row('🎮', 'Met lessen, sport, raketten, alarm en happen', number(p.quizDragons)),
        p.lostDragons > 0 && row('😡', 'Kwijtgeraakt', number(p.lostDragons)),
        // A secret: say nothing about it to who has not found it
        p.endlessDragons && row('🥚', 'Het geheime drakenei', 'Gevonden!'))
    ];
  };

  const vehicles = () => [
    tiles(
      ['🔑', number(things.filter((c) => ownsCar(p, c.id)).length), `van de ${things.length} van jou`],
      ['🛫', distance(p.flightUsed), 'gevlogen'],
      ['💨', `${number(stat('topspeed'))} km/u`, 'topsnelheid']
    ),
    group('Hoe ver ben je gekomen?', travelled.map((v) => {
      const mine = !v.id || v.id === WALK.id || ownsCar(p, v.id);
      return (mine || v.metres > 0) && row(v.emoji, v.name, distance(v.metres));
    })),
    group('Extra\'s', [WINGS, BUDDY].map((x) => row(x.emoji, x.name, ownsCar(p, x.id) ? '✅ Van jou' : `🔒 ${x.price} 🐉`, { off: !ownsCar(p, x.id) }))),
    things.some((c) => c.type && !ownsCar(p, c.id)) && group('Nog te verdienen',
      things.filter((c) => c.type && !ownsCar(p, c.id)).map((c) => row(c.emoji, c.name, c.earn ? `🔒 ${c.earn}` : `🔒 ${c.price} 🐉`, { off: true })))
  ];

  // The secret street behind café Het Zonnetje: say nothing about it to who has not found it
  const steeg = () => {
    if (!p.magic?.includes('letter')) return null;
    const mine = (kind) => GOODS.filter((g) => g.id.startsWith(`${kind}-`)).map((g) => ({ found: owns(p, g.id), text: g.name }));
    const things = ['robe', 'owl', 'broom', 'cauldron', 'book'].flatMap(mine);
    return group('🕯️ De Kaarslichtsteeg',
      meter('🎒', 'Spullen voor de toverschool', LIST.filter((l) => owns(p, l.id)).length, LIST.length),
      meter('🛍️', 'Gekocht in de winkels', have(things), things.length), finds(things),
      row('🪙', 'Dukaten gekregen', number(p.ducatsIn)),
      row('🛤️', 'Ritten met de molkar', times(stat('cartrides'))),
      row('⛵', 'Meegevaren met De Goudvonk', times(stat('sails'))));
  };

  const games = () => [
    steeg(),
    group('📚 Quiz op school',
      row('🧑‍🎓', 'Lessen gedaan', times(stat('lessons'))),
      row('✅', 'Vragen goed', stat('questions') ? `${number(stat('right'))} van ${number(stat('questions'))}` : '0'),
      row('🏆', 'Lessen zonder fouten', times(stat('perfect')))),
    group('🐒 Spelen op school',
      row('🌋', 'De vloer is lava', p.times?.apenkooi ? `⏱️ ${raceTime(p.times.apenkooi)}` : 'Nog niet gehaald', { note: stat('apenkooi') ? `${times(stat('apenkooi'))} alle bananen gepakt` : '', off: !p.times?.apenkooi }),
      row('🥫', 'Meeste blikken omgegooid', number(stat('cans'))),
      row('🧱', 'Hoogste toren', stat('blocks') ? `${number(stat('blocks'))} blokken` : '0'),
      row('🏓', 'Beste potje tafeltennis', stat('pingpong') ? `${number(stat('pingpong'))} keer raak` : '0'),
      [['⚽', 'Doelpunten', 'goals'], ['🏀', 'In de basket', 'baskets'], ['🥞', 'Pannenkoeken gebakken', 'pancakes'], ['🌋', 'Vulkaan laten uitbarsten', 'volcano'],
        ['📢', 'Iets omgeroepen', 'announced'], ['🐈', 'De kat teruggebracht', 'catfound'], ['👻', 'Een spook gezien', 'ghost']]
        .filter(([, , id]) => stat(id)).map(([emoji, label, id]) => row(emoji, label, times(stat(id))))),
    group('🍫 In de Chocoladefabriek',
      row('🍫', 'Repen gemaakt', number(stat('bars'))), row('🖨️', 'Posters gedrukt', number(stat('prints'))),
      row('🎬', 'Voor het groene scherm gestaan', times(stat('greenscreen'))), row('🥽', 'VR-werelden leeggespeeld', number(stat('vr')))),
    group('🧵 In de Garenspinnerij',
      row('🧵', 'Het Garenweb', p.times?.garenweb ? `⏱️ ${raceTime(p.times.garenweb)}` : 'Nog niet gehaald', { note: stat('webs') ? `${times(stat('webs'))} bij de gouden klos` : '', off: !p.times?.garenweb }),
      row('🎭', 'Voorstellingen in het theater', times(stat('stageshows'))), row('🎸', 'De zaal uit zijn dak bij StudioGonz', times(stat('gigs'))),
      row('🕺', 'Dansen uitgedanst', times(stat('dances'))), row('🧶', 'Truien gemaakt', number(stat('jumpers'))),
      [['🚂', 'De stoommachine aangezet', 'steam'], ['🫏', 'Op de witte ezel gereden', 'donkey'], ['🚡', 'Met de kabelbaan', 'cable']]
        .filter(([, , id]) => stat(id)).map(([emoji, label, id]) => row(emoji, label, times(stat(id))))),
    group('🥁 Drumles',
      SONGS.map((s) => row(s.emoji, s.name, stars(Math.min(3, stat(`stars_${s.id}`))), { note: stat(`n_${s.id}`) ? `${times(stat(`n_${s.id}`))} gespeeld` : 'Nog niet gespeeld', off: !stat(`n_${s.id}`) })),
      row('🎯', 'Slagen raak', number(stat('drumhits'))),
      row('🔥', 'Langste reeks achter elkaar', number(stat('drumrow')))),
    group('🏟️ Atletiek',
      tiles(['🥇', number(stat('gold')), 'goud'], ['🥈', number(stat('silver')), 'zilver'], ['🥉', number(stat('bronze')), 'brons']),
      EVENTS.map((e) => row(e.emoji, e.title, p[e.record] ? `🏅 ${e.show(p[e.record])}` : 'Nog geen record', {
        note: [`niveau ${p.sport?.[e.id] || 1}`, stat(`n_${e.id}`) && `${times(stat(`n_${e.id}`))} gedaan`].filter(Boolean).join(' · '), off: !p[e.record]
      }))),
    group('🎭 Toneelclub Mirakel',
      row('👏', 'Optredens', times(stat('shows')), { note: stat('stars_show') ? `Beste optreden: ${stars(Math.min(3, stat('stars_show')))}` : '' }),
      meter('🪞', 'Gevoelens die je kunt spelen', have(roles), roles.length), finds(roles)),
    group('📖 Lezen in de bieb', meter('📚', 'Boeken uitgelezen', have(books), books.length), finds(books), row('📄', 'Bladzijden omgeslagen', number(stat('pages')))),
    group('🚀 Raketten bouwen',
      row('🏆', 'Hoogste raket', p.rocketBest ? heightText(p.rocketBest) : 'Nog geen raket', { off: !p.rocketBest }),
      row('🔥', 'Raketten gelanceerd', times(stat('rockets')))),
    group('🏊 In het zwembad',
      row('🛝', 'Van de glijbaan', times(stat('slides'))), row('🤸', 'Beste sprong van de plank', stat('dive') ? `${number(stat('dive'))} van de 30 punten` : 'Nog niet gesprongen', { off: !stat('dive') }),
      row('🤿', 'Alle ringen opgedoken', times(stat('rings'))), row('🤽', 'Doelpunten met waterpolo', number(stat('pologoals')))),
    group('🔨 In de Gamma',
      row('🏁', 'De karrenrace', p.times?.gammarace ? `⏱️ ${raceTime(p.times.gammarace)}` : 'Nog niet gereden', { off: !p.times?.gammarace }),
      row('💪', 'De Kop van Jut', stat('hammer') ? `${number(stat('hammer'))} van de 100 punten` : 'Nog niet geslagen', { off: !stat('hammer') }),
      row('🎨', 'Verf gemengd', times(stat('paints'))), row('🖼️', 'De proefvloer vol gekleurd', times(stat('paintfloors'))), row('💡', 'Alle lampen aan', times(stat('lamps'))), row('🪚', 'Planken gezaagd', number(stat('planks')))),
    group('🔧 In de garage',
      row('🏁', 'De pitstop', p.times?.pitstop ? `⏱️ ${raceTime(p.times.pitstop)}` : 'Nog niet gedaan', { off: !p.times?.pitstop }), row('🚿', 'Door de wasstraat', times(stat('washes')))),
    group('🛒 In de Jumbo',
      row('🥛', 'Boodschappen gevonden', number(stat('groceries'))), row('🐧', 'Alle pinguïns terug in de iglo', times(stat('penguins'))), row('🧸', 'Uit de grijpmachine', number(stat('toys'))), row('♻️', 'Lege flessen ingeleverd', number(stat('bottles'))))
  ];

  const discovered = () => {
    const [, , cells, allCells] = parts[4];
    return [
      group('Jouw kaart van Gouda',
        map && fogMap(map, p.explored),
        meter('🗺️', 'Vakjes ontdekt', cells, allCells),
        note(map ? 'Donkere stukken heb je nog niet gezien. Rij erheen, dan worden ze licht!' : 'Open dit scherm in GoudaRacer om je kaart te zien.')),
      group('Van binnen gezien',
        finds(buildings),
        BUILDINGS.filter((b) => b.plan).map((b) => folding(b.emoji, `Kamers: ${b.name}`, roomsOf(b))),
        smallThings),
      group('Bijzondere plekken',
        note('Tik op een soort om te zien welke je al hebt gevonden.'),
        Object.entries(PLACE_KINDS).map(([kind, [emoji, label]]) => {
          const list = places.filter((x) => x.kind === kind);
          return list.length > 0 && folding(emoji, label, list);
        }))
    ];
  };

  return [
    { emoji: '🏆', title: 'Overzicht', render: overview },
    { emoji: '🎯', title: 'Missies', render: missions },
    { emoji: '🐉', title: 'Draken', render: dragons },
    { emoji: '🚗', title: 'Voertuigen', render: vehicles },
    { emoji: '🎮', title: 'Spellen', render: games },
    { emoji: '🗺️', title: 'Ontdekt', render: discovered }
  ];
}

/** The map of the town, dark where you have not been */
function fogMap({ picture, bounds }, explored) {
  const width = 1100;
  const scale = width / (bounds.maxX - bounds.minX);
  const height = Math.round((bounds.maxY - bounds.minY) * scale);
  const canvas = h('canvas', { class: 'st-map', width, height, role: 'img', 'aria-label': 'Kaart van Gouda met wat je al hebt ontdekt' });
  const ctx = canvas.getContext('2d');
  ctx.drawImage(picture, 0, 0, width, height);
  ctx.fillStyle = 'rgba(18, 18, 44, 0.84)';
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      if (hasCell(explored, row * COLS + col)) continue;
      // Whole pixels, so no lines show between the cells
      const x = Math.round((LEFT + col * CELL - bounds.minX) * scale);
      const y = Math.round((TOP + row * CELL - bounds.minY) * scale);
      ctx.fillRect(x, y, Math.round((LEFT + (col + 1) * CELL - bounds.minX) * scale) - x, Math.round((TOP + (row + 1) * CELL - bounds.minY) * scale) - y);
    }
  }
  return canvas;
}
