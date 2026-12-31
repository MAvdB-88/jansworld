/** Cultuurhuis de Garenspinnerij on the map, the old yarn mill where the drum lessons are. What it looks like inside is in indoors/spinnerijPlan.js */

/** Where the front door is on the map: in the long wall along the Turfsingel */
export const SPINNERIJ = {
  id: 'spinnerij', name: 'Cultuurhuis de Garenspinnerij', emoji: '🎵', the: 'de Garenspinnerij',
  lat: 52.0082695, lon: 4.7050361,
  angle: -0.839, // the way you walk out of the door
  chased: (r) => `😡 Dit is ${r.lesson}, niet jouw les!<small>Rennen! De leraar komt achter je aan!</small>`,
  teacher: 'De leraar',
  way: 'Jouw les is in het drumlokaal, op de eerste verdieping. Daar kun je draken verdienen!',
  escaped: '😅 Ontsnapt aan de leraar!',
  mine: '🥁 Het drumlokaal!<small>Ga op de gele kruk achter het drumstel zitten om te drummen.</small>'
};
