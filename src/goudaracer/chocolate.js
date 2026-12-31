/**
 * The inside of the Chocoladefabriek, the old chocolate factory where the town library is, as a floor plan for
 * interior.js. Upstairs is Mirakel, your drama club (theatre.js). Between the bookcases you can look around in
 * peace, and in the rooms with a reading table you can read old children's books (reading.js), but people are busy in the other rooms. Made up, not the real floor plan.
 */

import { room } from './school.js';

/** Where the front door is on the map: in the long wall on the side of the Klein Amerika */
export const CHOCOLATE = {
  id: 'chocolate', name: 'Bibliotheek in de Chocoladefabriek', emoji: '🍫', the: 'de Chocoladefabriek',
  lat: 52.0122931, lon: 4.7163028,
  angle: 3.058, // the way you walk out of the door
  chased: (r) => `🤫 Ssst! Dit is ${r.lesson}!<small>Rennen! Ze komen achter je aan!</small>`,
  teacher: 'De bibliothecaris',
  way: 'Mirakel, jouw toneelclub, is boven. Daar kun je draken verdienen!',
  escaped: '😅 Pfff, ontsnapt!',
  mine: '🎭 Toneelclub Mirakel!<small>Ga op de gele ster voor de grote spiegel staan om toneel te spelen.</small>'
};

/** shelf: which books of books.json lie on the reading table; without it there is no table */
const books = (floor, motto, shelf) => ({ kind: 'library', floor, motto, shelf });
const busy = (lesson, board, floor, dress, hair, longHair = true) => ({ kind: 'class', lesson, board, floor, dress, hair, longHair });

export const CHOCOLATE_PLAN = {
  width: 44,
  height: 26,
  corridor: { x: 0.5, y: 11, w: 36, h: 4 },
  stairs: { x: 36.5, y: 11, w: 7, h: 4 },
  exit: { x: 17.25, y: 25.5, w: 2, h: 0.5 }, // the front door, on the lowest floor
  name: 'Chocoladefabriek', emoji: '🍫', // for the top of the screen
  colors: { wall: '#6b3f26', floor: '#ead9c2', tiles: '#dcc6a8' }, // chocolate
  words: {
    shouts: ['Ssst! STILTE!', 'Wij zijn hier bezig!', 'Niet rennen in de bieb!', 'Hé! Jij hoort hier niet!'],
    welcome: 'Hoi toneelspeler! Ga maar op de ster staan!',
    safe: 'O, jij hoort bij Mirakel!',
    giveUp: 'Pff… zachtjes doen, hè!',
    sign: 'jouw club'
  },
  floors: [
    {
      name: 'beneden',
      rooms: [
        room(0, 'top', 'Kinderboeken', books('#ffe2b8', '📚 Lezen is leuk!', 'kinderboeken')),
        room(1, 'top', 'Sprookjes', books('#d5f0c9', '🏰 Er was eens…', 'sprookjes')),
        room(2, 'top', 'Studiezaal', busy('de studiezaal', 'STILTE!  🤫', '#cfe6fb', '#34495e', '#d9d0c0')),
        room(0, 'bottom', 'Leesclub', busy('de leesclub', 'Wat lees jij?', '#f7d3dc', '#7a4fd0', '#a3522a')),
        room(1, 'bottom', 'Hal', { kind: 'hall', floor: '#efe3cc' }),
        room(2, 'bottom', 'Spannende boeken', books('#d8d3f7', '🔍 Wie heeft het gedaan?'))
      ]
    },
    {
      name: 'boven',
      rooms: [
        room(0, 'top', 'Drukkerij', busy('de drukkerij', 'A a  B b  C c', '#fff0a8', '#1f8a8a', '#3b2414', false)),
        room(1, 'top', 'Mirakel', { kind: 'theatre', board: 'MIRAKEL  🎭', floor: '#b98650', dress: '#e0559a', hair: '#5a3218', longHair: true, own: true }),
        room(2, 'top', 'Oude kaarten', books('#e3cfae', '🗺️ Gouda van vroeger')),
        room(0, 'bottom', 'Dierenboeken', books('#cdeee6', '🐘 Van aap tot zebra', 'dierenboeken')),
        room(1, 'bottom', 'Schrijfclub', busy('de schrijfclub', 'Mijn verhaal ✏️', '#fbd9bd', '#c0392b', '#e8b04a')),
        room(2, 'bottom', 'Reisboeken', books('#f9cfe9', '🌍 Waar ga jij heen?'))
      ]
    }
  ]
};
