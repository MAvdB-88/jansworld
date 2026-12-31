/** The Sint Aloysiusschool on the map. What it looks like inside is in indoors/schoolPlan.js */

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
