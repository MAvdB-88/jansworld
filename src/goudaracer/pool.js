/** The Groenhovenbad on the map. What it looks like inside is in indoors/poolPlan.js */

/** Where the front door is on the map: in the east wall, at the end of the footpath */
export const POOL = {
  id: 'pool', name: 'Groenhovenbad', emoji: '🏊', the: 'het zwembad',
  lat: 52.0238911, lon: 4.6894075,
  angle: 0, // the way you walk out of the door
  alarm: 'whistle',
  chased: (r) => `😡 Hier is zwemles: ${r.name}!<small>Snel eruit! ${r.staff} komt achter je aan!</small>`,
  teacher: 'De badmeester',
  way: 'Zwem maar in je eigen badje, de Trefkuil. Of in het buitenbad!',
  escaped: '😅 Ontsnapt!',
  mine: '😊 Jouw badje!<small>Duik de ringen op, of laat de bodem omhoog komen met de knop.</small>'
};
