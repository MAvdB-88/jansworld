import { h } from '../ui/dom.js';
import { number, duration, raceTime, times, percent, group, tiles, meter, row, note } from './parts.js';
import { loginUrl } from '../account.js';

const LEVELS = 3; // as MAX_LEVELS in src/main.js

/**
 * What the statistics screen shows of Jan's World.
 * @param {null | { stats: object, levels: object[] | null, custom: object, unlocked: number }} data
 *   from the API (functions/jansworld/api/stats.js), levels is null without internet; null when nobody is logged in
 */
export function aliensSections(data) {
  if (!data) {
    return [{
      emoji: '👽', title: 'Overzicht', render: () => [group("Jan's World",
        note("Log in om je voortgang in Jan's World te zien."),
        h('a', { class: 'ui-btn ui-btn-green st-link', href: loginUrl('aliens') }, '👤 Inloggen'))]
    }];
  }
  const { stats, custom } = data;
  const stat = (name) => stats[name] || 0;
  const offline = !data.levels;
  const levels = data.levels || [];
  const done = levels.filter((l) => l.level <= LEVELS).length;
  const missing = offline && note('Geen internet: je tijden en levels zijn nu niet te zien.');

  const overview = () => [
    tiles(
      ['⏱️', duration(stat('play')), 'gespeeld'],
      ['⭐', number(stat('stars')), 'sterren gepakt'],
      ['👾', number(stat('monsters')), 'monsters verslagen'],
      ['🧠', number(stat('right')), 'vragen in één keer goed']
    ),
    missing,
    group('Wat heb je al?',
      !offline && meter('🏁', 'Levels uitgespeeld', done, LEVELS),
      meter('🔓', 'Levels open', Math.min(LEVELS, data.unlocked), LEVELS)),
    group('🧠 Quizdeuren',
      row('🚪', 'Quizdeuren gehaald', times(stat('quizzes'))),
      row('✅', 'In één keer goed', stat('questions') ? `${number(stat('right'))} van ${number(stat('questions'))}` : '0', {
        note: stat('questions') ? `Dat is ${percent(stat('right'), stat('questions'))}%` : ''
      })),
    note('Alles behalve je levels en tijden telt mee sinds dit scherm er is.')
  ];

  const levelList = () => [
    missing,
    !offline && Array.from({ length: LEVELS }, (_, i) => i + 1).map((n) => {
      const l = levels.find((x) => x.level === n);
      return group(`Level ${n}`, l
        ? tiles(['⏱️', raceTime(Math.floor(l.time / 100)), 'beste tijd'], ['🏆', `${number(l.place)}e`, `van ${number(l.players)} ${l.players === 1 ? 'speler' : 'spelers'}`], ['🏁', times(l.finished), 'uitgespeeld'])
        : row(n <= data.unlocked ? '▶️' : '🔒', n <= data.unlocked ? 'Nog niet uitgespeeld' : `Speel eerst level ${n - 1} uit`, '', { off: true }));
    }),
    group('🛠️ Zelf gebouwd',
      !offline && row('🧱', 'Levels gebouwd', number(custom.made)),
      !offline && row('🌍', 'Daarvan gedeeld', number(custom.shared)),
      row('🎉', 'Zelfgebouwde levels uitgespeeld', times(stat('customdone'))))
  ].flat();

  const adventures = () => [
    group('Avonturen',
      row('🦘', 'Gesprongen', times(stat('jumps'))),
      row('🔥', 'Vuurballen geschoten', number(stat('shots'))),
      row('👾', 'Monsters verslagen', number(stat('monsters'))),
      row('🔑', 'Sleutels gevonden', number(stat('keys'))),
      row('💔', 'Geraakt door een monster', times(stat('hits'))),
      row('🔁', 'Opnieuw begonnen omdat je hartjes op waren', times(stat('gameovers')))),
    group('Reuzenslijm',
      row('🏆', 'Verslagen', times(stat('bosswins'))),
      row('😵', 'Van je gewonnen', times(stat('bosslosses'))))
  ];

  return [
    { emoji: '🏆', title: 'Overzicht', render: overview },
    { emoji: '🏁', title: 'Levels', render: levelList },
    { emoji: '👾', title: 'Avonturen', render: adventures }
  ];
}
