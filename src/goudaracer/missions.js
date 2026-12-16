/**
 * Missions and saved progress. The places are real places in Gouda (latitude, longitude).
 * Finishing all cycling missions earns the driving licence, which unlocks the car.
 */

export const PLACES = {
  home: { name: 'Verzetslaan / Teldersstraat', lat: 52.0119463, lon: 4.7319188 },
  school: { name: 'Sint Aloysiusschool', lat: 52.0148281, lon: 4.7208576 },
  drum: { name: 'Cultuurhuis de Garenspinnerij', lat: 52.0080918, lon: 4.7051168 },
  scouting: { name: 'Waterscouting St. Willibrordus', lat: 52.02094, lon: 4.7456462 }
};

export const MISSIONS = [
  {
    id: 'school', emoji: '🏫', title: 'Naar school', from: 'home', to: 'school', vehicle: 'bike',
    intro: 'Goedemorgen! De schoolbel gaat zo. Fiets naar de Sint Aloysiusschool aan de A.G. de Vrijestraat.',
    done: 'Op tijd in de klas!'
  },
  {
    id: 'drum', emoji: '🥁', title: 'Naar drumles', from: 'school', to: 'drum', vehicle: 'bike',
    intro: 'School is uit! Je drumles begint zo. Fiets naar Cultuurhuis de Garenspinnerij.',
    done: 'Boem tsjak! Je bent er klaar voor.'
  },
  {
    id: 'scouting', emoji: '⛺', title: 'Naar scouting', from: 'drum', to: 'scouting', vehicle: 'bike',
    intro: 'Pak je scoutingdas! Fiets naar Waterscouting St. Willibrordus aan de Vlietdijk.',
    done: 'Op tijd voor de opening van de opkomst!'
  }
];

const KEY = 'goudaracer.progress';

export function loadProgress() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY));
    if (p && typeof p === 'object') {
      return { stars: p.stars || {}, license: !!p.license, licenseShown: !!p.licenseShown, hintShown: !!p.hintShown };
    }
  } catch {
    // ignore broken saves
  }
  return { stars: {}, license: false, licenseShown: false, hintShown: false };
}

export function saveProgress(p) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // storage full or disabled: progress just isn't kept
  }
}

export function isUnlocked(progress, index) {
  return index === 0 || !!progress.stars[MISSIONS[index - 1].id];
}

export function hasAllCyclingMissions(progress) {
  return MISSIONS.filter((m) => m.vehicle === 'bike').every((m) => progress.stars[m.id]);
}

/** Stars for a finishing time compared with the time the bell rings */
export function starsFor(time, par) {
  if (time <= par) return 3;
  if (time <= par * 1.4) return 2;
  return 1;
}
