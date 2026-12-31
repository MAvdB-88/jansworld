/**
 * Missions and saved progress. The places are real places in Gouda (latitude, longitude).
 * You start on foot: the first mission earns the kick scooter ("step") the second one the bike, and
 * going to school on it the motor scooter ("scooter"); the drum lesson earns the fatbike. Finishing all missions on two wheels, up to scouting, earns the driving licence, which unlocks the car. What you own follows from the stars
 * (ownsStep, ownsBike, ownsScooter and ownsFatbike), so it needs no saving of its own.
 */

export const PLACES = {
  home: { name: 'Verzetslaan / Teldersstraat', lat: 52.0119463, lon: 4.7319188 },
  shop: { name: 'Jumbo Sportlaan', lat: 52.010494, lon: 4.731489 },
  library: { name: 'Bibliotheek in het Nelson Mandela Centrum', lat: 52.013007, lon: 4.728061 },
  school: { name: 'Sint Aloysiusschool', lat: 52.0148281, lon: 4.7208576 },
  drum: { name: 'Cultuurhuis de Garenspinnerij', lat: 52.0080918, lon: 4.7051168 },
  scouting: { name: 'Waterscouting St. Willibrordus', lat: 52.02094, lon: 4.7456462 },
  pool: { name: 'Groenhovenbad', lat: 52.023897, lon: 4.689282 },
  gamma: { name: 'Gamma', lat: 52.024986, lon: 4.675773 },
  athletics: { name: 'Atletiekbaan AV Gouda', lat: 52.027206, lon: 4.686518 }
};

/** vehicle: how you travel ('walk', 'step', 'bike', 'scooter', 'fatbike' or 'car'); reward: what you earn; shop: it ends at the till inside */
export const MISSIONS = [
  {
    id: 'groceries', emoji: '🛒', title: 'Boodschappen doen', from: 'home', to: 'shop', vehicle: 'walk', reward: 'step', shop: true,
    intro: 'De koelkast is leeg! Loop naar de supermarkt aan de Sportlaan, zoek alles van je lijstje en betaal bij de kassa.',
    done: 'Alle boodschappen gedaan!'
  },
  {
    id: 'library', emoji: '📚', title: 'Naar de bieb', from: 'home', to: 'library', vehicle: 'step', reward: 'bike',
    intro: 'Je boek is uit! Ga op je step naar de bieb in het Nelson Mandela Centrum en leen een nieuw boek.',
    done: 'Je hebt een spannend boek gevonden!'
  },
  {
    id: 'school', emoji: '🏫', title: 'Naar school', from: 'library', to: 'school', vehicle: 'bike', reward: 'scooter',
    intro: 'Goedemorgen! De schoolbel gaat zo. Fiets naar de Sint Aloysiusschool aan de A.G. de Vrijestraat.',
    done: 'Op tijd in de klas!'
  },
  {
    id: 'drum', emoji: '🥁', title: 'Naar drumles', from: 'school', to: 'drum', vehicle: 'scooter', reward: 'fatbike',
    intro: 'School is uit! Je drumles begint zo. Rij op je scooter naar Cultuurhuis de Garenspinnerij.',
    done: 'Boem tsjak! Je bent er klaar voor.'
  },
  {
    id: 'scouting', emoji: '⛺', title: 'Naar scouting', from: 'drum', to: 'scouting', vehicle: 'fatbike',
    intro: 'Pak je scoutingdas! Knal op je fatbike naar Waterscouting St. Willibrordus aan de Vlietdijk.',
    done: 'Op tijd voor de opening van de opkomst!'
  },
  {
    id: 'swimming', emoji: '🏊', title: 'Zus naar zwemles', from: 'home', to: 'pool', vehicle: 'car', passenger: true,
    intro: 'Je zus moet naar zwemles, en jij hebt nu je rijbewijs! Breng haar met de kaasauto naar het Groenhovenbad. Rij netjes, je hebt een passagier!',
    done: 'Je zus springt net op tijd het water in! 💦'
  },
  {
    id: 'gamma', emoji: '🚀', title: 'Naar de Gamma', from: 'pool', to: 'gamma', vehicle: 'car',
    intro: 'Je gaat een raket bouwen! Rij naar de Gamma. Binnen verzamel je alles wat je nodig hebt.',
    done: 'Je bent bij de Gamma! Ga naar binnen en bouw je raket. 🚀'
  },
  {
    id: 'athletics', emoji: '🏃', title: 'Naar atletiek', from: 'gamma', to: 'athletics', vehicle: 'car',
    intro: 'Snel, de atletiektraining begint zo! Rij naar de atletiekbaan van AV Gouda.',
    done: 'Op tijd voor de warming-up! 🏅'
  }
];

const KEY = 'goudaracer.progress';

/** Progress of a new player. player: the account it belongs to, or null when not logged in */
export function emptyProgress() {
  return {
    player: null, stars: {}, license: false, licenseShown: false, hintShown: false, dragons: [], cars: [], car: 'cheese',
    ride: 'bike', // what you ride freely on: 'step', 'bike', 'scooter', 'fatbike', or 'car' for the car above (garage.js: chosenRide)
    stolen: false, // the Lamborghini, on this device (theft.js)
    catches: {}, // when and how often each dragon was caught (dragons.js)
    rocketBest: 0, // metres: how high your best rocket came (gamma.js)
    endlessDragons: false,
    flightPacks: 0, flightUsed: 0, // flight distance for the monster truck with wings (garage.js)
    quizDragons: 0, lostDragons: 0, // won in the quiz at school, in the drum lesson, at the drama club, on duty (duty.js) and by eating cars with the shark truck, and lost to an angry teacher
    runBest: 0, jumpBest: 0, putBest: 0, // records on the athletics track (athletics.js)
    sport: {}, // your level in each event there, kept on this device only
    stats: {}, times: {}, seen: [], explored: '', // for the statistics screen (tally.js, progressMerge.js)
    magic: [], ducatsIn: 0, ducatsOut: 0, // in the Kaarslichtsteeg: what you own and what happened, dukaten you got and spent (alley/goods.js)
    rivalSkill: 0 // 0: not raced yet
  };
}

const keyFor = (player) => (player ? `${KEY}.${player}` : KEY);

/** The saved progress, or null when there is none; with a player, what was set aside for that account */
export function readProgress(player = null) {
  try {
    const p = JSON.parse(localStorage.getItem(keyFor(player)));
    if (p && typeof p === 'object') {
      return {
        player: typeof p.player === 'string' ? p.player : null,
        stars: p.stars || {}, license: !!p.license, licenseShown: !!p.licenseShown, hintShown: !!p.hintShown,
        dragons: Array.isArray(p.dragons) ? p.dragons.filter((d) => typeof d === 'string') : [],
        catches: p.catches && typeof p.catches === 'object' ? p.catches : {},
        cars: Array.isArray(p.cars) ? p.cars.filter((c) => typeof c === 'string') : [],
        rocketBest: Number.isFinite(p.rocketBest) ? p.rocketBest : 0,
        endlessDragons: !!p.endlessDragons,
        car: typeof p.car === 'string' ? p.car : 'cheese',
        // Saves from before the garages on the map: who may drive a car starts in it
        ride: ['step', 'bike', 'scooter', 'fatbike', 'car'].includes(p.ride) ? p.ride : p.license ? 'car' : 'bike',
        stolen: !!p.stolen,
        flightPacks: Number.isFinite(p.flightPacks) ? p.flightPacks : 0,
        flightUsed: Number.isFinite(p.flightUsed) ? p.flightUsed : 0,
        quizDragons: Number.isFinite(p.quizDragons) ? p.quizDragons : 0,
        lostDragons: Number.isFinite(p.lostDragons) ? p.lostDragons : 0,
        runBest: Number.isFinite(p.runBest) ? p.runBest : 0,
        jumpBest: Number.isFinite(p.jumpBest) ? p.jumpBest : 0,
        putBest: Number.isFinite(p.putBest) ? p.putBest : 0,
        stats: p.stats && typeof p.stats === 'object' ? p.stats : {},
        times: p.times && typeof p.times === 'object' ? p.times : {},
        seen: Array.isArray(p.seen) ? p.seen : [],
        explored: typeof p.explored === 'string' ? p.explored : '',
        sport: p.sport && typeof p.sport === 'object' ? p.sport : {},
        magic: Array.isArray(p.magic) ? p.magic.filter((m) => typeof m === 'string') : [],
        ducatsIn: Number.isFinite(p.ducatsIn) ? p.ducatsIn : 0,
        ducatsOut: Number.isFinite(p.ducatsOut) ? p.ducatsOut : 0,
        rivalSkill: Number.isFinite(p.rivalSkill) ? p.rivalSkill : 0
      };
    }
  } catch {
    // ignore broken saves
  }
  return null;
}

export function loadProgress() {
  return readProgress() || emptyProgress();
}

/** Saves the progress; with a player, sets it aside for when that account is back */
export function saveProgress(p, player = null) {
  try {
    localStorage.setItem(keyFor(player), JSON.stringify(p));
  } catch {
    // storage full or disabled: progress just isn't kept
  }
}

export function isUnlocked(progress, index) {
  if (MISSIONS[index].vehicle === 'car' && !progress.license) return false;
  // With stars of its own too: from before the missions on foot and on the scooter were put in front
  return index === 0 || !!progress.stars[MISSIONS[index].id] || !!progress.stars[MISSIONS[index - 1].id];
}

export function ownsStep(progress) {
  return !!progress.stars.groceries;
}

/** Earned at the library. Who has stars from further on had the bike already, before it had to be earned */
export function ownsBike(progress) {
  return !!progress.license || Object.keys(progress.stars).some((id) => id !== 'groceries');
}

/** Enough for the driving licence? (Not the first two missions: who has the bike from before those can do without) */
export function hasLicenseMissions(progress) {
  return MISSIONS.filter((m) => ['bike', 'scooter', 'fatbike'].includes(m.vehicle)).every((m) => progress.stars[m.id]);
}

export function ownsScooter(progress) {
  return !!progress.stars.school;
}

export function ownsFatbike(progress) {
  return !!progress.stars.drum;
}

/** Stars for a finishing time compared with the time the bell rings */
export function starsFor(time, par) {
  if (time <= par) return 3;
  if (time <= par * 1.4) return 2;
  return 1;
}
