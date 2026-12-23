/**
 * The inside of the Sint Aloysiusschool, as a floor plan for interior.js: two floors with a corridor in the
 * middle, classrooms on both sides and stairs at the end. Made up, not the real floor plan. Coordinates are
 * metres from the top left corner; the drawing is always the same way up.
 */

/** Where the front door is on the map: in the wall along the Adriaen Gerridsz de Vrijestraat */
export const SCHOOL = {
  name: 'Sint Aloysiusschool', short: 'School', emoji: '🏫',
  lat: 52.0149264, lon: 4.7211953,
  angle: -0.163, // the way you walk out of the door
  hint: '🏫 Loop naar de deur van school om naar binnen te gaan!',
  hintRiding: '🏫 Hier is je school!<small>Stap uit en loop naar de deur, dan kun je naar binnen.</small>',
  welcome: 'Jouw klas is boven: groep 6. Kom niet in de andere klassen, daar zijn ze met les bezig!',
  chased: (r) => `😡 Dit is ${r.name}, niet jouw klas!<small>Rennen! De juf komt achter je aan!</small>`,
  teacher: 'De juf',
  way: 'Jouw klas is groep 6, boven. Daar kun je draken verdienen!',
  escaped: '😅 Ontsnapt aan de juf!',
  mine: '😊 Jouw klas!<small>Ga op je gele stoel zitten om mee te doen met de les.</small>'
};

const COLUMNS = [0.5, 12.5, 24.5]; // left side of the rooms
const WIDTH = 11.5;
const DEPTH = 10;
const TOP = 0.5;
const BOTTOM = 15.5;

/** column 0 to 2, side 'top' or 'bottom' of the corridor; doors are always on the corridor */
export function room(column, side, name, extra) {
  const x = COLUMNS[column];
  const y = side === 'top' ? TOP : BOTTOM;
  const door = x + (column === 1 && side === 'bottom' ? 4.75 : 8.5);
  return {
    name, side, x, y, w: WIDTH, h: DEPTH,
    door: { x: door, y: side === 'top' ? 10.5 : 15, w: 2, h: 0.5 },
    ...extra
  };
}

const lesson = (board, floor, dress, hair) => ({ kind: 'class', board, floor, dress, hair, longHair: true });

export const SCHOOL_PLAN = {
  width: 44,
  height: 26,
  corridor: { x: 0.5, y: 11, w: 36, h: 4 },
  stairs: { x: 36.5, y: 11, w: 7, h: 4 },
  exit: { x: 17.25, y: 25.5, w: 2, h: 0.5 }, // the front door, on the lowest floor
  colors: { wall: '#8a5a44', floor: '#f1e7d3', tiles: '#e3d5ba' },
  talk: { // what the teachers say
    shouts: ['HÉ! Jij hoort hier niet!', 'Wat doe jij hier?!', 'Eruit! Wij hebben les!', 'Naar je eigen klas!'],
    welcome: 'Hoi! Ga maar lekker zitten!',
    knowsYou: 'O, je zit in groep 6!',
    sign: 'jouw klas'
  },
  floors: [
    {
      name: 'beneden',
      rooms: [
        room(0, 'top', 'Groep 1', lesson('A  B  C', '#ffe2b8', '#e0559a', '#5a3218')),
        room(1, 'top', 'Groep 2', lesson('1  2  3  4  5', '#d5f0c9', '#7a4fd0', '#e8b04a')),
        room(2, 'top', 'Groep 3', lesson('maan  roos  vis', '#cfe6fb', '#1f8a8a', '#2b2b2f')),
        room(0, 'bottom', 'Groep 4', lesson('3 × 4 = 12', '#f7d3dc', '#d2691e', '#a3522a')),
        room(1, 'bottom', 'Hal', { kind: 'hall', floor: '#efe3cc' }),
        room(2, 'bottom', 'Speelzaal', { kind: 'gym', floor: '#f0c987' })
      ]
    },
    {
      name: 'boven',
      rooms: [
        room(0, 'top', 'Groep 5', lesson('6 × 7 = 42', '#d8d3f7', '#c0392b', '#e8b04a')),
        room(1, 'top', 'Groep 6', { ...lesson('QUIZ!  ⭐', '#fff0a8', '#2f8f3a', '#6b4226'), own: true }),
        room(2, 'top', 'Groep 7', lesson('½ + ¼ = ¾', '#cdeee6', '#34495e', '#d9d0c0')),
        room(0, 'bottom', 'Groep 8', lesson('Hello! Goodbye!', '#fbd9bd', '#8e2f8e', '#1d1d1d')),
        room(1, 'bottom', 'Bibliotheek', { kind: 'library', floor: '#e3cfae' }),
        room(2, 'bottom', 'Muziek', lesson('♪  ♫  ♩  ♬', '#f9cfe9', '#2f6fd0', '#a3522a'))
      ]
    }
  ]
};
