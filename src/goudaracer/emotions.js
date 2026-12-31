/**
 * The feelings you act out at the drama club, and how well your face shows them. A face is a list of numbers from
 * 0 to 1 from faceReader.js: how far the corners of the mouth are up, how far the eyebrows are down, and so on.
 *
 * Every face is different when it does nothing, so everything counts from your own normal face.
 */

const REST_MAX = 0.4; // a normal face that already pulls more than this is not believed

const clamp = (v) => Math.max(0, Math.min(1, v));

/** How far one movement is made, compared to your normal face: 1 when it is moved by need */
function mover(face, rest) {
  const value = (list, name) => (name in list ? list[name] : ((list[`${name}Left`] || 0) + (list[`${name}Right`] || 0)) / 2);
  return (name, need) => clamp((value(face, name) - Math.min(REST_MAX, value(rest, name))) / need);
}

/** tip: what to do with your face; scenes: what happens to you on the stage; score(up, face): 0 to 1 */
export const EMOTIONS = [
  {
    id: 'blij', emoji: '😄', name: 'BLIJ', tip: 'Lach zo breed als je kunt!',
    scenes: ['Je krijgt een draak voor je verjaardag!', 'Het is vandaag de hele dag ijsjesdag!'],
    score: (up) => up('mouthSmile', 0.45)
  },
  {
    id: 'boos', emoji: '😠', name: 'BOOS', tip: 'Duw je wenkbrauwen naar beneden!',
    scenes: ['Iemand heeft jouw laatste stroopwafel opgegeten!', 'Een dief rijdt weg in jouw auto!'],
    score: (up) => (0.7 * up('browDown', 0.3)
      + 0.3 * Math.max(up('mouthPress', 0.25), up('mouthFrown', 0.2), up('eyeSquint', 0.3), up('noseSneer', 0.15), up('jawOpen', 0.35))) * (1 - up('mouthSmile', 0.6))
  },
  {
    id: 'verrast', emoji: '😲', name: 'VERRAST', tip: 'Mond wijd open en wenkbrauwen omhoog!',
    scenes: ['Er landt een helikopter op de Markt!', 'Er zit een draak in je rugzak!'],
    score: (up) => (0.6 * up('jawOpen', 0.35) + 0.4 * Math.max(up('browInnerUp', 0.35), up('browOuterUp', 0.35), up('eyeWide', 0.2))) * (1 - 0.7 * up('mouthSmile', 0.6))
  },
  {
    id: 'verdrietig', emoji: '😢', name: 'VERDRIETIG', tip: 'Trek een pruillip, met je mondhoeken omlaag!',
    scenes: ['Je ijsje valt op de grond…', 'Je ballon vliegt weg over de Gouwe…'],
    score: (up) => (0.65 * Math.max(up('mouthFrown', 0.2), up('mouthShrugLower', 0.35))
      + 0.35 * Math.max(up('browInnerUp', 0.25), up('mouthShrugUpper', 0.25), up('mouthRollLower', 0.25))) * (1 - up('mouthSmile', 0.4))
  },
  {
    id: 'bang', emoji: '😱', name: 'BANG', tip: 'Grote ogen, en je tanden laten zien!',
    scenes: ['Er staat een spook achter het gordijn!', 'De haaientruck komt recht op je af!'],
    score: (up) => (0.6 * Math.max(up('eyeWide', 0.18), up('browInnerUp', 0.35), up('browOuterUp', 0.35))
      + 0.4 * Math.max(up('mouthStretch', 0.2), up('mouthLowerDown', 0.3), up('jawOpen', 0.25))) * (1 - up('mouthSmile', 0.7))
  },
  {
    id: 'vies', emoji: '🤢', name: 'BAH, VIES', tip: 'Trek je neus op en knijp je ogen klein!',
    scenes: ['Je proeft soep van oude sokken!', 'Er zit een slak in je boterham!'],
    score: (up) => (0.6 * Math.max(up('noseSneer', 0.12), up('mouthUpperUp', 0.25), up('mouthShrugUpper', 0.3))
      + 0.4 * Math.max(up('eyeSquint', 0.25), up('browDown', 0.25))) * (1 - 0.8 * up('mouthSmile', 0.6))
  },
  {
    id: 'slaperig', emoji: '🥱', name: 'SLAPERIG', tip: 'Doe je ogen dicht en gaap heel groot!',
    scenes: ['Je hebt de hele nacht draken gezocht…', 'Het is al ver na bedtijd…'],
    score: (up, face) => 0.6 * clamp(Math.min(face.eyeBlinkLeft || 0, face.eyeBlinkRight || 0) / 0.5) + 0.4 * up('jawOpen', 0.3)
  },
  {
    id: 'verliefd', emoji: '😘', name: 'VERLIEFD', tip: 'Maak een kusmondje!',
    scenes: ['Je geeft je lievelingsdraak een kus!', 'Je blaast een kus naar het publiek!'],
    score: (up) => up('mouthPucker', 0.4) * (1 - up('jawOpen', 0.5))
  },
  {
    id: 'ondeugend', emoji: '😉', name: 'ONDEUGEND', tip: 'Geef een dikke knipoog!',
    scenes: ['Jij weet waar de schat ligt, maar je zegt niks!', 'Je hebt een scheetkussen neergelegd!'],
    score: (up, face) => clamp(Math.abs((face.eyeBlinkLeft || 0) - (face.eyeBlinkRight || 0)) / 0.3)
  }
];

/** How well a face shows a feeling, 0 to 1; rest is your normal face */
export function scoreOf(emotion, face, rest) {
  return clamp(emotion.score(mover(face, rest), face));
}

/** The feeling a face shows best, or null for a normal face */
export function bestMatch(face, rest, least = 0.5) {
  let best = null;
  let most = least;
  for (const e of EMOTIONS) {
    const s = scoreOf(e, face, rest);
    if (s > most) {
      most = s;
      best = e;
    }
  }
  return best;
}

/** Your normal face: the middle value of every movement over a number of looks */
export function normalFace(faces) {
  const rest = {};
  for (const name of Object.keys(faces[0])) {
    const values = faces.map((f) => f[name]).sort((a, b) => a - b);
    rest[name] = values[values.length >> 1];
  }
  return rest;
}
