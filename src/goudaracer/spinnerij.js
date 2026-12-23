/**
 * The inside of Cultuurhuis de Garenspinnerij, the old yarn mill where the drum lessons are, as a floor plan for
 * interior.js. In every room a music lesson is going on; yours is the drum room upstairs. Made up, not the
 * real floor plan.
 */

import { room } from './school.js';

/** Where the front door is on the map: in the long wall along the Turfsingel */
export const SPINNERIJ = {
  name: 'Cultuurhuis de Garenspinnerij', short: 'Garenspinnerij', emoji: '🎵',
  lat: 52.0082695, lon: 4.7050361,
  angle: -0.839, // the way you walk out of the door
  hint: '🎵 Loop naar de deur van de Garenspinnerij om naar binnen te gaan!',
  hintRiding: '🥁 Hier is je drumles!<small>Stap uit en loop naar de deur van de Garenspinnerij, dan kun je naar binnen.</small>',
  welcome: 'Het drumlokaal is boven. Loop niet bij de andere muzieklessen naar binnen!',
  chased: (r) => `😡 Dit is ${r.lesson}, niet jouw les!<small>Rennen! De leraar komt achter je aan!</small>`,
  teacher: 'De leraar',
  way: 'Jouw les is in het drumlokaal, boven. Daar kun je draken verdienen!',
  escaped: '😅 Ontsnapt aan de leraar!',
  mine: '🥁 Het drumlokaal!<small>Ga op de gele kruk achter het drumstel zitten om te drummen.</small>'
};

/** play: what the children play on; one of them each, in turn */
const music = (lesson, play, board, floor, dress, hair, longHair = true) => (
  { kind: 'music', lesson, play, board, floor, dress, hair, longHair });

export const SPINNERIJ_PLAN = {
  width: 44,
  height: 26,
  corridor: { x: 0.5, y: 11, w: 36, h: 4 },
  stairs: { x: 36.5, y: 11, w: 7, h: 4 },
  exit: { x: 17.25, y: 25.5, w: 2, h: 0.5 }, // the front door, on the lowest floor
  colors: { wall: '#a8452f', floor: '#d8cdbf', tiles: '#c9bba9' }, // red brick
  talk: {
    shouts: ['HÉ! Wij zijn aan het oefenen!', 'Je verstoort de muziek!', 'Eruit! Dit is jouw les niet!', 'Ssst! Naar je eigen les!'],
    welcome: 'Hoi drummer! Pak je stokken!',
    knowsYou: 'O, jij hoort bij de drumles!',
    sign: 'jouw les'
  },
  floors: [
    {
      name: 'beneden',
      rooms: [
        room(0, 'top', 'Piano', music('pianoles', ['🎹'], '♪  ♫  ♩  ♬', '#ffe2b8', '#34495e', '#d9d0c0', false)),
        room(1, 'top', 'Gitaar', music('gitaarles', ['🎸'], 'E A D G B E', '#d5f0c9', '#d2691e', '#3b2414', false)),
        room(2, 'top', 'Viool', music('vioolles', ['🎻'], 'G  D  A  E', '#f7d3dc', '#7a4fd0', '#e8b04a')),
        room(0, 'bottom', 'Trompet', music('trompetles', ['🎺'], 'TÈÈÈT!', '#fff0a8', '#c0392b', '#1d1d1d', false)),
        room(1, 'bottom', 'Hal', { kind: 'hall', floor: '#e6dccd' }),
        room(2, 'bottom', 'Orkest', music('de orkestrepetitie', ['🎻', '🎺', '🎷', '🎸'], '1  2  3  4', '#cfe6fb', '#2a2230', '#a3522a'))
      ]
    },
    {
      name: 'boven',
      rooms: [
        room(0, 'top', 'Saxofoon', music('saxofoonles', ['🎷'], '♩  ♬  ♪  ♫', '#d8d3f7', '#1f8a8a', '#6b4226', false)),
        room(1, 'top', 'Koor', music('koorles', ['🎤'], 'do re mi fa sol', '#cdeee6', '#e0559a', '#5a3218')),
        room(2, 'top', 'Keyboard', music('keyboardles', ['🎹'], 'C  D  E  F  G', '#fbd9bd', '#2f6fd0', '#2b2b2f')),
        room(0, 'bottom', 'Drumlokaal', { kind: 'drums', board: 'BOEM  TSJAK! 🥁', floor: '#ffd9a0', dress: '#2f8f3a', hair: '#3b2414', longHair: false, own: true }),
        room(1, 'bottom', 'Instrumenten', { kind: 'store', floor: '#e3cfae' }),
        room(2, 'bottom', 'Band', music('de bandles', ['🎸', '🎤', '🎹', '🎷'], 'ROCK!', '#f9cfe9', '#e8443a', '#e8b04a'))
      ]
    }
  ]
};
