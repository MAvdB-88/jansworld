/**
 * Coloured dragons to collect, hidden all over Gouda. Every player finds them in the same places (SPOTS,
 * as latitude and longitude, so rebuilding the map does not move them). A dragon's colour says what it is
 * worth; the ones on small paths and cycle paths are worth more. Dragons also come from stars: every star
 * earned in a mission or sprint is worth one dragon, and so is every car the shark truck eats. Dragons pay for
 * the cars in the garage.
 *
 * Found dragons are kept in progress.dragons as ids like "red-7": the colour is in the id, so the worth
 * of a saved dragon is known without the map.
 *
 * A caught dragon is back in its place after RESPAWN, also when the game was closed in between, and is then
 * worth as much again. progress.catches keeps for each id how often it was caught (n) and when last (t, ms
 * since 1970). A dragon without an entry there was found before dragons came back: caught once, long ago.
 */

export const KINDS = {
  green: { value: 1, name: 'groene', body: '#46b84f', dark: '#257a2e', belly: '#c6f2a4' },
  blue: { value: 2, name: 'blauwe', body: '#3586e8', dark: '#1d4f9a', belly: '#b9dcff' },
  red: { value: 3, name: 'rode', body: '#e8443a', dark: '#982019', belly: '#ffc4a8' },
  gold: { value: 5, name: 'gouden', body: '#f5c22e', dark: '#a8780a', belly: '#fff1b0' },
  rainbow: { value: 10, name: 'regenboog', body: '#b05ce8', dark: '#5b2a8a', belly: '#ffffff', rainbow: true }
};

const PICKUP = 5.5; // metres
const RESPAWN = 10 * 60 * 1000; // ms until a caught dragon is back
const SIZE = 8; // metres from wing tip to tail

// [colour, latitude, longitude]; the n-th dragon of a colour has the id "<colour>-<n>", so never reorder or
// remove entries (that would change which dragons players have found): only add new ones at the end
const SPOTS = [
  ['green', 52.007391, 4.710856], ['green', 52.009491, 4.711331], ['gold', 52.040155, 4.662546],
  ['green', 52.012616, 4.704836], ['green', 52.023501, 4.682003], ['blue', 52.001878, 4.670001],
  ['green', 52.018862, 4.695961], ['blue', 52.018745, 4.666177], ['green', 52.012468, 4.664979],
  ['blue', 52.033197, 4.687079], ['red', 52.010068, 4.66302], ['red', 52.000225, 4.718556],
  ['green', 52.032531, 4.707939], ['red', 52.016742, 4.692159], ['blue', 52.016321, 4.664742],
  ['blue', 52.022737, 4.710916], ['blue', 52.026622, 4.692863], ['blue', 52.009729, 4.750255],
  ['green', 52.035148, 4.664213], ['gold', 52.005085, 4.733932], ['blue', 52.005312, 4.721519],
  ['green', 52.018294, 4.734529], ['blue', 52.032386, 4.712333], ['gold', 52.004035, 4.749895],
  ['red', 52.022306, 4.718494], ['gold', 52.000201, 4.696532], ['blue', 52.028461, 4.687332],
  ['blue', 52.007485, 4.695742], ['blue', 52.034261, 4.699114], ['rainbow', 52.032123, 4.699908],
  ['gold', 52.016218, 4.700955], ['rainbow', 52.024619, 4.668119], ['gold', 51.998931, 4.751072],
  ['blue', 52.011418, 4.685514], ['green', 52.028246, 4.662072], ['red', 51.999218, 4.756528],
  ['green', 51.999402, 4.691667], ['green', 52.03995, 4.687856], ['green', 52.010225, 4.668658],
  ['green', 52.007996, 4.706936], ['green', 52.028988, 4.716231], ['blue', 52.014885, 4.658707],
  ['green', 52.027972, 4.707709], ['blue', 52.017975, 4.710293], ['green', 52.030593, 4.704512],
  // More dragons, so there is nearly always one on the minimap (added 2026-12-16)
  ['green', 52.018325, 4.682893], ['green', 52.00184, 4.701008], ['blue', 52.003228, 4.698352],
  ['green', 52.029988, 4.701848], ['green', 52.019597, 4.720871], ['green', 52.026174, 4.701478],
  ['red', 52.013633, 4.718218], ['red', 52.03705, 4.666794], ['red', 52.005704, 4.664482],
  ['rainbow', 52.009261, 4.706069], ['green', 51.999233, 4.720278], ['red', 52.008149, 4.734698],
  ['green', 52.006311, 4.704373], ['red', 52.024044, 4.690647], ['gold', 52.005165, 4.748736],
  ['red', 52.020643, 4.732759], ['blue', 52.022972, 4.66732], ['red', 52.021651, 4.704276],
  ['red', 52.005635, 4.702685], ['blue', 52.025199, 4.720676], ['green', 52.020479, 4.695755],
  ['gold', 52.014522, 4.738014], ['blue', 52.001851, 4.683774], ['green', 52.021246, 4.708531],
  ['blue', 52.008602, 4.758477], ['blue', 52.01609, 4.688226], ['rainbow', 52.01022, 4.747083],
  ['red', 52.006853, 4.739897], ['blue', 52.023478, 4.695131], ['green', 52.037181, 4.706667],
  ['gold', 52.028061, 4.702656], ['green', 52.000305, 4.671144], ['blue', 52.028086, 4.713161],
  ['red', 52.035569, 4.658104], ['blue', 52.005963, 4.700898], ['red', 52.027801, 4.725171],
  ['gold', 51.998339, 4.694893], ['gold', 52.034264, 4.7162], ['red', 52.006753, 4.676589],
  ['green', 52.006997, 4.714808], ['green', 52.007506, 4.723488], ['green', 52.031768, 4.689658],
  ['blue', 52.025592, 4.693454], ['green', 52.007957, 4.751917], ['blue', 51.998094, 4.686323],
  ['blue', 52.013238, 4.733444], ['green', 52.019076, 4.663268], ['blue', 52.022421, 4.65975],
  ['green', 52.011104, 4.73674], ['green', 52.027959, 4.70508], ['green', 52.005491, 4.668281],
  ['blue', 52.01987, 4.669445], ['green', 52.012234, 4.722844], ['red', 52.010161, 4.685392],
  ['blue', 52.014901, 4.739863], ['gold', 52.004952, 4.679336], ['blue', 52.021786, 4.691072],
  ['blue', 52.016067, 4.707288], ['gold', 52.033691, 4.708794], ['blue', 52.01494, 4.707342],
  ['red', 52.002433, 4.752821], ['green', 52.014627, 4.716097], ['green', 52.006305, 4.749827],
  ['gold', 52.010404, 4.752062], ['green', 52.034797, 4.706141], ['red', 52.015085, 4.705171],
  ['green', 52.0158, 4.713641], ['green', 52.039386, 4.716651], ['gold', 52.030742, 4.695129],
  ['red', 52.017076, 4.672303], ['green', 52.012636, 4.66159], ['red', 52.014918, 4.71183],
  ['green', 52.028095, 4.710021], ['red', 52.025474, 4.713744], ['blue', 52.019396, 4.676063],
  ['green', 52.007369, 4.741997], ['gold', 52.018733, 4.723885], ['red', 52.005604, 4.675915],
  ['red', 52.029095, 4.684531], ['green', 52.013855, 4.749081], ['green', 52.004356, 4.697314],
  ['blue', 52.020334, 4.685291], ['green', 52.003361, 4.75426], ['green', 52.008063, 4.660554],
  ['green', 52.031745, 4.694059], ['blue', 52.022745, 4.713999], ['blue', 52.005075, 4.694748],
  ['blue', 52.008879, 4.698962], ['blue', 52.008183, 4.730545], ['red', 52.00796, 4.698185],
  ['blue', 52.013155, 4.692384], ['green', 51.997897, 4.682125], ['blue', 52.020072, 4.664081],
  ['green', 52.013537, 4.695752], ['green', 52.030274, 4.693617], ['green', 52.007555, 4.684204],
  ['blue', 52.03294, 4.693538], ['green', 52.004181, 4.700535], ['rainbow', 52.018183, 4.706715],
  ['green', 52.038058, 4.705752], ['gold', 52.022589, 4.674896], ['rainbow', 52.035522, 4.700201],
  ['gold', 52.014069, 4.74595], ['red', 52.02842, 4.690271], ['gold', 52.019336, 4.731582],
  ['green', 52.004847, 4.710006], ['green', 52.030967, 4.71293], ['green', 52.006435, 4.67863],
  ['red', 52.041609, 4.72127], ['green', 51.998774, 4.758252], ['green', 52.005956, 4.689574],
  ['green', 52.020015, 4.723855], ['gold', 52.02635, 4.720502], ['red', 52.026652, 4.661772],
  ['blue', 52.024479, 4.708301], ['blue', 52.036506, 4.658827], ['green', 52.01921, 4.683775],
  ['blue', 52.024803, 4.717544], ['gold', 52.015251, 4.670892], ['red', 51.996478, 4.682677],
  ['red', 52.013305, 4.715797], ['red', 52.030901, 4.690748], ['rainbow', 52.029251, 4.711726],
  ['red', 52.030298, 4.686942], ['blue', 52.017199, 4.73358], ['green', 52.008357, 4.704089],
  ['gold', 52.011679, 4.701362], ['blue', 52.02653, 4.681665], ['blue', 52.007355, 4.702021],
  ['blue', 52.005474, 4.673565], ['blue', 52.001649, 4.71412], ['blue', 52.026078, 4.697449],
  ['green', 52.009224, 4.67367], ['gold', 52.002711, 4.685401], ['red', 52.027306, 4.679243],
  ['blue', 52.038079, 4.714583], ['gold', 52.024124, 4.699145], ['gold', 52.019759, 4.756372],
  ['green', 52.003309, 4.690345], ['blue', 52.019081, 4.719369], ['blue', 52.006384, 4.691183],
  ['green', 52.038354, 4.666426], ['blue', 51.998343, 4.696832], ['blue', 52.007413, 4.749584],
  ['red', 52.036761, 4.703015], ['red', 52.014277, 4.726846], ['green', 52.008268, 4.67551],
  ['red', 52.010363, 4.740041], ['blue', 52.026355, 4.70539], ['gold', 52.017645, 4.714977],
  ['gold', 52.020152, 4.71289], ['green', 52.007895, 4.670781], ['green', 52.021955, 4.677899],
  ['blue', 52.007327, 4.672894], ['green', 52.004561, 4.739766],
  ['blue', 52.018904, 4.727749], ['red', 52.01476, 4.713422], ['green', 52.014367, 4.722454],
  ['red', 52.025438, 4.687768], ['red', 52.004319, 4.674457], ['green', 52.003872, 4.675617],
  ['red', 52.037131, 4.721814], ['green', 52.003404, 4.67966], ['blue', 52.007274, 4.743899],
  ['green', 52.014301, 4.69367], ['red', 52.008958, 4.712268], ['red', 52.009447, 4.738635],
  ['green', 52.000457, 4.729845], ['green', 52.021485, 4.730485], ['green', 52.017822, 4.739549],
  ['red', 52.01867, 4.690279], ['blue', 52.032699, 4.677814], ['blue', 52.003756, 4.68217],
  ['green', 52.033502, 4.703936], ['gold', 52.016781, 4.694771], ['green', 52.011913, 4.709329],
  ['blue', 52.007592, 4.747748], ['green', 51.998157, 4.75714], ['red', 52.008485, 4.701338],
  ['blue', 52.006803, 4.745988], ['green', 52.040644, 4.737544], ['red', 52.023511, 4.753226],
  ['blue', 52.023194, 4.677932], ['red', 52.025922, 4.733042], ['green', 52.014289, 4.751487],
  ['gold', 52.025171, 4.700685], ['green', 52.009055, 4.741577], ['blue', 52.007771, 4.729032],
  ['blue', 52.032097, 4.704028], ['red', 52.001506, 4.671511], ['red', 52.038922, 4.671217],
  ['blue', 52.020482, 4.706882], ['green', 52.008775, 4.684572], ['blue', 52.021343, 4.666682],
  ['gold', 51.99927, 4.693868], ['green', 52.028559, 4.694827], ['blue', 52.00192, 4.692808],
  ['gold', 52.022764, 4.687764], ['red', 52.008762, 4.697523], ['blue', 52.031697, 4.710193],
  ['green', 52.004437, 4.691795], ['blue', 52.020186, 4.703333], ['blue', 52.020046, 4.687908],
  ['red', 52.007973, 4.664417], ['green', 52.036172, 4.751566], ['green', 52.019923, 4.708872],
  ['blue', 52.035873, 4.720269], ['green', 52.020989, 4.72549], ['red', 52.024092, 4.666652],
  ['blue', 52.024582, 4.66563], ['blue', 52.01385, 4.743196], ['blue', 52.036198, 4.701073],
  ['green', 52.00677, 4.713183], ['blue', 52.002678, 4.695038], ['green', 52.017138, 4.709374],
  ['blue', 52.038783, 4.700582], ['green', 52.024931, 4.722123], ['green', 52.008693, 4.693315],
  ['blue', 52.024971, 4.680638], ['red', 52.028924, 4.704602], ['green', 52.012564, 4.666209],
  ['blue', 52.018034, 4.684741], ['green', 51.998461, 4.753495], ['green', 52.024208, 4.711064],
  ['green', 52.008815, 4.713765], ['red', 52.022663, 4.684607], ['red', 52.0098, 4.666869],
  ['rainbow', 51.998244, 4.676449], ['blue', 52.004564, 4.685325], ['blue', 52.025428, 4.70266],
  ['blue', 52.034652, 4.703492], ['green', 52.018562, 4.699766], ['green', 52.030389, 4.717492],
  ['green', 52.039674, 4.740173], ['green', 52.029798, 4.70644], ['gold', 52.035737, 4.74764],
  ['green', 52.003969, 4.677322], ['blue', 52.007708, 4.690808], ['green', 52.005364, 4.686336],
  ['green', 51.999818, 4.726639], ['red', 52.033761, 4.718807], ['green', 52.022496, 4.705812],
  ['green', 52.021379, 4.724202], ['blue', 52.022828, 4.669603], ['blue', 52.00882, 4.746951],
  ['green', 52.011851, 4.697966], ['green', 52.035723, 4.705233], ['red', 52.037703, 4.719598],
  ['green', 52.036427, 4.713066], ['green', 52.006025, 4.751651], ['red', 52.022597, 4.743918],
  ['green', 52.005806, 4.714894], ['green', 52.019669, 4.72587], ['blue', 52.00768, 4.746132],
  ['blue', 52.002949, 4.678603], ['green', 52.012694, 4.717773], ['green', 52.022802, 4.730402],
  ['red', 52.022826, 4.664564], ['green', 52.017594, 4.659053], ['blue', 52.002267, 4.748068],
  ['green', 52.02687, 4.726662], ['blue', 52.000636, 4.701817], ['green', 52.03896, 4.659159],
  ['blue', 52.033024, 4.659634], ['gold', 52.003797, 4.723564], ['green', 52.012786, 4.713243],
  ['red', 52.001871, 4.689517], ['blue', 52.002171, 4.751002], ['blue', 52.005638, 4.68457],
  ['green', 52.0219, 4.685423], ['blue', 52.023821, 4.709803], ['green', 52.008999, 4.670333],
  ['blue', 52.025345, 4.666358], ['green', 52.035933, 4.698419], ['green', 52.031793, 4.706413],
  ['gold', 52.019526, 4.691314], ['red', 52.033451, 4.702385], ['green', 52.030249, 4.691935],
  ['gold', 51.997844, 4.689628], ['green', 52.025378, 4.689993], ['blue', 52.001233, 4.754699],
  ['red', 52.026399, 4.676061], ['blue', 52.033597, 4.720232], ['green', 52.032378, 4.715596],
  ['red', 52.021699, 4.711461], ['green', 52.001599, 4.695191], ['green', 52.028986, 4.718059],
  ['red', 52.016067, 4.670504], ['green', 52.004175, 4.744034], ['blue', 52.039873, 4.660444],
  ['green', 52.010118, 4.726639], ['blue', 52.01936, 4.704799], ['blue', 52.02909, 4.688981],
  ['blue', 52.031056, 4.701899], ['blue', 52.029396, 4.690692], ['gold', 52.010105, 4.673363],
  ['blue', 52.016635, 4.684727], ['gold', 52.025044, 4.711701], ['gold', 52.023666, 4.715105],
  ['blue', 52.027066, 4.713048], ['gold', 52.000803, 4.725074], ['red', 52.033219, 4.682409],
  ['red', 52.010493, 4.711371], ['red', 52.013245, 4.705869], ['gold', 52.020882, 4.744584]
];

/** Worth of a found dragon from its id, e.g. "red-7" is worth 3 */
export function dragonValue(id) {
  return KINDS[String(id).split('-')[0]]?.value || 0;
}

/** How many dragons of each colour are hidden */
export const HIDDEN = {};
for (const [kind] of SPOTS) HIDDEN[kind] = (HIDDEN[kind] || 0) + 1;

/** How often a dragon was caught */
export function timesCaught(progress, id) {
  return progress.dragons.includes(id) ? progress.catches[id]?.n || 1 : 0;
}

/** Dragons from stars, found on the map (every catch counts), and in all (with those won in the quiz) */
export function dragonCount(progress) {
  const fromStars = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  const found = (progress.dragons || []).reduce((a, id) => a + dragonValue(id) * (progress.catches?.[id]?.n || 1), 0);
  return { fromStars, found, total: fromStars + found + (progress.quizDragons || 0) };
}

/** The dragons' places on the map */
function placeDragons(map) {
  const counts = {};
  return SPOTS.map(([kind, lat, lon], i) => {
    counts[kind] = (counts[kind] || 0) + 1;
    const p = map.project(lat, lon);
    const level = map.nearestEdge(p.x, p.y, 6)?.edge.road.level || 0; // on a bridge, or in a tunnel
    return { id: `${kind}-${counts[kind]}`, kind, x: p.x, y: p.y, level, phase: (i * 2.399) % (Math.PI * 2) };
  });
}

/** A cute dragon seen from the side, drawn once per colour into a small canvas */
function makeSprite(kind) {
  const k = KINDS[kind];
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  g.scale(2, 2);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = '#2a2230';
  g.lineWidth = 2.2;
  let body = k.body;
  if (k.rainbow) {
    body = g.createLinearGradient(8, 10, 56, 56);
    ['#ff4b4b', '#ffa531', '#ffe14a', '#4fd65a', '#3d9bff', '#a45cff'].forEach((col, i) => body.addColorStop(i / 5, col));
  }
  const shape = (draw, fill) => {
    g.beginPath();
    draw();
    g.fillStyle = fill;
    g.fill();
    g.stroke();
  };
  // Tail with an arrow tip
  shape(() => {
    g.moveTo(20, 42);
    g.quadraticCurveTo(6, 46, 5, 34);
    g.lineTo(1, 30);
    g.lineTo(9, 29);
    g.quadraticCurveTo(12, 38, 22, 36);
    g.closePath();
  }, body);
  // Back wing
  shape(() => {
    g.moveTo(26, 30);
    g.quadraticCurveTo(20, 8, 10, 6);
    g.quadraticCurveTo(18, 16, 16, 22);
    g.quadraticCurveTo(24, 22, 34, 30);
    g.closePath();
  }, k.dark);
  // Legs
  shape(() => g.ellipse(22, 50, 4, 5, 0, 0, Math.PI * 2), k.dark);
  shape(() => g.ellipse(36, 50, 4, 5, 0, 0, Math.PI * 2), k.dark);
  // Body and belly
  shape(() => g.ellipse(29, 39, 15, 11, -0.15, 0, Math.PI * 2), body);
  g.beginPath();
  g.ellipse(32, 43, 9, 6, -0.15, 0, Math.PI * 2);
  g.fillStyle = k.belly;
  g.fill();
  // Spikes on the back
  for (const [x, y] of [[18, 30], [24, 27], [30, 26]]) {
    shape(() => {
      g.moveTo(x - 3, y + 2);
      g.lineTo(x, y - 4);
      g.lineTo(x + 3, y + 2);
      g.closePath();
    }, k.belly);
  }
  // Front wing
  shape(() => {
    g.moveTo(28, 32);
    g.quadraticCurveTo(30, 6, 20, 2);
    g.quadraticCurveTo(28, 14, 22, 20);
    g.quadraticCurveTo(32, 18, 38, 30);
    g.closePath();
  }, k.dark);
  // Neck and head with horns
  shape(() => {
    g.moveTo(37, 37);
    g.quadraticCurveTo(42, 30, 42, 24);
    g.lineTo(48, 26);
    g.quadraticCurveTo(46, 34, 42, 41);
    g.closePath();
  }, body);
  shape(() => {
    g.moveTo(41, 14);
    g.lineTo(39, 6);
    g.lineTo(45, 12);
    g.closePath();
  }, k.belly);
  shape(() => {
    g.moveTo(46, 13);
    g.lineTo(47, 5);
    g.lineTo(50, 13);
    g.closePath();
  }, k.belly);
  shape(() => g.ellipse(46, 20, 9, 8, 0, 0, Math.PI * 2), body);
  shape(() => g.ellipse(54, 23, 7, 5, 0.1, 0, Math.PI * 2), body);
  // Eye, nostril and smile
  g.beginPath();
  g.arc(46, 18, 3.6, 0, Math.PI * 2);
  g.fillStyle = '#fff';
  g.fill();
  g.lineWidth = 1.4;
  g.stroke();
  g.beginPath();
  g.arc(47, 18.5, 1.8, 0, Math.PI * 2);
  g.fillStyle = '#2a2230';
  g.fill();
  g.beginPath();
  g.arc(57, 21.5, 0.9, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(51, 26);
  g.quadraticCurveTo(55, 28.5, 59, 25.5);
  g.lineWidth = 1.3;
  g.stroke();
  // Pink cheek
  g.beginPath();
  g.arc(50, 22, 2, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,120,150,0.6)';
  g.fill();
  return c;
}

export class Dragons {
  constructor(map, progress) {
    this.progress = progress;
    this.spots = placeDragons(map);
    this.near = []; // dragons around the minimap, chosen at nearTime
    this.nearTime = -1;
    this.sprites = {};
    for (const kind of Object.keys(KINDS)) this.sprites[kind] = makeSprite(kind);
    this.pops = []; // dragons just caught: a short animation
  }

  /** Caught less than RESPAWN ago, so not on the map now */
  isAway(id) {
    const c = this.progress.catches[id];
    return !!c && Date.now() - c.t < RESPAWN;
  }

  /** How many of each colour there are, and how many of them were ever found */
  book() {
    const found = new Set(this.progress.dragons);
    const book = {};
    for (const kind of Object.keys(KINDS)) book[kind] = { found: 0, total: 0 };
    for (const s of this.spots) {
      book[s.kind].total++;
      if (found.has(s.id)) book[s.kind].found++;
    }
    return book;
  }

  /** Picks up a dragon the player touches; returns its spot, or null */
  update(dt, player) {
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < 1.2);
    const reach = PICKUP + (player.isBike ? 0 : player.spec.length / 3);
    for (const s of this.spots) {
      if (Math.abs(s.x - player.x) > reach || Math.abs(s.y - player.y) > reach) continue;
      if (Math.hypot(s.x - player.x, s.y - player.y) > reach) continue;
      if (this.isAway(s.id)) continue;
      this.progress.catches[s.id] = { n: timesCaught(this.progress, s.id) + 1, t: Date.now() };
      if (!this.progress.dragons.includes(s.id)) this.progress.dragons.push(s.id);
      this.pops.push({ spot: s, t: 0 });
      return s;
    }
    return null;
  }

  /** Draws the dragons in view, upright when the map is turned (angle is the map's turn); shown: as in traffic.js */
  draw(ctx, view, time, angle, shown = () => true) {
    // lift: metres up the screen, label: text above the dragon
    const sprite = (s, scale, alpha, lift = 0, label = '') => {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(-angle);
      ctx.translate(0, -lift);
      ctx.globalAlpha = alpha;
      const bob = Math.sin(time * 3 + s.phase) * 0.35;
      // Shadow and a soft glow in the dragon's colour
      ctx.beginPath();
      ctx.ellipse(0, SIZE * 0.42 + lift, SIZE * 0.32 * scale, SIZE * 0.1 * scale, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, bob, SIZE * 0.62 * scale * (1 + Math.sin(time * 4 + s.phase) * 0.06), 0, Math.PI * 2);
      ctx.fillStyle = KINDS[s.kind].body;
      ctx.globalAlpha = alpha * 0.28;
      ctx.fill();
      ctx.globalAlpha = alpha;
      if (label) {
        ctx.font = 'bold 4px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 0.5;
        ctx.strokeStyle = '#2a2230';
        ctx.strokeText(label, 0, -SIZE * scale * 0.75);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, 0, -SIZE * scale * 0.75);
      }
      const w = SIZE * scale;
      // Facing left or right, and flapping a little
      ctx.scale(Math.sin(s.phase) > 0 ? 1 : -1, 1 + Math.sin(time * 6 + s.phase) * 0.04);
      ctx.drawImage(this.sprites[s.kind], -w / 2, -w / 2 + bob, w, w);
      ctx.restore();
    };
    for (const s of this.spots) {
      if (s.x < view.minX - SIZE || s.x > view.maxX + SIZE || s.y < view.minY - SIZE || s.y > view.maxY + SIZE) continue;
      if (this.isAway(s.id) || !shown(s)) continue;
      sprite(s, 1, 1);
    }
    // Caught: the dragon grows, flies up and fades, with its worth above it
    for (const p of this.pops) {
      if (!shown(p.spot)) continue;
      const k = p.t / 1.2;
      sprite(p.spot, 1 + k * 0.8, 1 - k, k * 6, `+${KINDS[p.spot.kind].value}`);
    }
  }

  /**
   * Coloured dots on the minimap for dragons close by, and the three nearest always, at the edge when they
   * are further away; toMini turns world into screen positions
   */
  drawOnMinimap(ctx, toMini, cx, cy, radius, time) {
    const edge = radius - 8;
    // Out of hundreds of dragons, pick the ones that can be on the minimap only now and then
    if (Math.abs(time - this.nearTime) > 0.25) {
      this.nearTime = time;
      this.near = this.nearMinimap(toMini, cx, cy, edge);
    }
    const far = [];
    let shown = 0;
    for (const s of this.near) {
      if (this.isAway(s.id)) continue;
      const [x, y] = toMini(s.x, s.y);
      const d = Math.hypot(x - cx, y - cy);
      if (d > edge) {
        far.push([d, s, x, y]);
        continue;
      }
      this.dot(ctx, s, x, y, time);
      shown++;
    }
    if (shown >= 3) return;
    far.sort((a, b) => a[0] - b[0]);
    for (const [d, s, x, y] of far.slice(0, 3 - shown)) {
      this.dot(ctx, s, cx + ((x - cx) * edge) / d, cy + ((y - cy) * edge) / d, time);
    }
  }

  /** The dragons to find on or just off the minimap, and the closest few of the others */
  nearMinimap(toMini, cx, cy, edge) {
    const list = [];
    for (const s of this.spots) {
      if (this.isAway(s.id)) continue;
      const [x, y] = toMini(s.x, s.y);
      list.push([Math.hypot(x - cx, y - cy), s]);
    }
    list.sort((a, b) => a[0] - b[0]);
    return list.filter(([d], i) => i < 6 || d < edge + 10).map(([, s]) => s);
  }

  /** One pulsing dot in the dragon's colour */
  dot(ctx, s, x, y, time) {
    const r = 4.5 + Math.sin(time * 5 + s.phase) * 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = KINDS[s.kind].rainbow ? `hsl(${(time * 200) % 360}, 90%, 60%)` : KINDS[s.kind].body;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  }
}
