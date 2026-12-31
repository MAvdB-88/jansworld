/**
 * The Chocoladefabriek, the old chocolate factory where the town library is: where it is on the map and what people say there. The
 * inside is in indoors/chocolatePlan.js. Upstairs is Mirakel, your drama club (theatre.js); at the reading tables you can read old
 * children's books (reading.js).
 */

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
