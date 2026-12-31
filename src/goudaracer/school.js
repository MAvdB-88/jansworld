/**
 * The Sint Aloysiusschool on the map. What it looks like inside is in indoors/schoolPlan.js. The helper room() is for the floor plans
 * of the other buildings with a corridor (spinnerij.js, chocolate.js).
 */

/** Where the front door is on the map: in the wall along the Adriaen Gerridsz de Vrijestraat */
export const SCHOOL = {
  id: 'school', name: 'Sint Aloysiusschool', emoji: '🏫', the: 'je school',
  lat: 52.0149264, lon: 4.7211953,
  angle: -0.163, // the way you walk out of the door
  chased: (r) => `😡 Dit is ${r.name}, niet jouw klas!<small>Rennen! ${r.staff || 'De juf'} komt achter je aan!</small>`,
  teacher: 'De juf',
  way: 'Jouw klas is groep 6, boven. Daar kun je draken verdienen!',
  escaped: '😅 Pfff, ontsnapt!',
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
