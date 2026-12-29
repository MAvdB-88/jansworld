/**
 * What a garage has for you: cars you buy with dragons. You go to one on the map for it (garageStops.js).
 * Bought cars are kept in progress.cars (saved in the cloud too); the car you drive is progress.car, and whether
 * you ride freely by step, bike, scooter, fatbike or car is progress.ride, both kept on this device only. The dragons earned are only
 * ever counted up: what you can still spend is that count minus the price of what you bought and what an angry
 * teacher took (progress.lostDragons).
 *
 * The drone buddy (buddy.js) flies along with every car and with the bike; it is kept in progress.cars as BUDDY.id.
 *
 * The monster truck can get wings. They are kept in progress.cars too, as WINGS.id. Flight distance is
 * bought in packs: progress.flightPacks counts all packs ever bought and progress.flightUsed the metres
 * ever flown, so that saves from two devices can be combined.
 */

import { dragonCount } from './dragons.js';
import { ownsStep, ownsBike, ownsScooter, ownsFatbike } from './missions.js';

// What you start with and what you earn with missions (earn: how), not for sale. free and together: for the menus
export const WALK = { id: 'walk', type: 'walker', emoji: '🚶', name: 'Te voet', free: 'Vrij wandelen door Gouda', together: 'Samen lopen' };

export const STEP = {
  id: 'step', type: 'step', emoji: '🛴', name: 'Step', price: 0, earn: 'Missie 1', free: 'Vrij steppen door Gouda', together: 'Samen steppen',
  text: 'Kleine wieltjes, maar toch tot 18 km/u. Je verdient hem met boodschappen doen.'
};

export const BIKE = {
  id: 'bike', type: 'bike', emoji: '🚲', name: 'Fiets', price: 0, earn: 'Missie 2', free: 'Vrij fietsen door Gouda', together: 'Samen fietsen',
  text: 'Je eigen fiets. Kan bijna overal komen: ook op het fietspad en over smalle bruggetjes.'
};

export const SCOOTER = {
  id: 'scooter', type: 'scooter', emoji: '🛵', name: 'Scooter', price: 0, earn: 'Missie 3', free: 'Vrij scooteren door Gouda', together: 'Samen scooteren',
  text: 'Sneller dan de fiets: tot 45 km/u. Je verdient hem door naar school te gaan.'
};

export const FATBIKE = {
  id: 'fatbike', type: 'fatbike', emoji: '🚴', name: 'Fatbike', price: 0, earn: 'Missie 4', free: 'Vrij rijden op de fatbike', together: 'Samen fatbiken',
  text: 'Dikke banden, tot 50 km/u, en met een eigen liedje! Je verdient hem met drumles.'
};

/** What you earn, from slow to fast */
export const EARNED = [STEP, BIKE, SCOOTER, FATBIKE];

/** Never leave it alone: see theft.js */
export const LAMBORGHINI = {
  id: 'lamborghini', type: 'lamborghini', emoji: '🐂', name: 'Lamborghini', brand: true, price: 20, free: 'Vrij rijden in de Lamborghini', together: 'Samen rijden in de Lamborghini',
  text: 'Zo snel als de raceauto: 120 km/u! Maar pas op: laat je hem alleen, dan wordt hij altijd gestolen.'
};

// brand: with a capital, also in a sentence
export const CARS = [
  {
    id: 'cheese', type: 'car', emoji: '🧀', name: 'Kaasauto', price: 0, earn: 'Missie 5',
    text: 'Je eigen kaasauto. Je krijgt hem bij je rijbewijs, na scouting.'
  },
  {
    id: 'dragoncar', type: 'dragoncar', emoji: '🐲', name: 'Draakauto', price: 5,
    text: 'Rijdt net als de kaasauto, maar dan met vleugels, een staart en vuur uit zijn neus!'
  },
  {
    id: 'racecar', type: 'racecar', emoji: '🏎️', name: 'Raceauto', price: 12,
    text: 'Supersnel: tot 120 km/u, en hij stuurt scherp. Pas op voor flitspalen en de politie!'
  },
  {
    id: 'ducati', type: 'ducati', emoji: '🏍️', name: 'Ducati', brand: true, price: 15, free: 'Vrij rijden op de Ducati', together: 'Samen motorrijden',
    text: 'Een rode motor: tot 90 km/u! Trekt razendsnel op, hangt in de bochten en past overal tussendoor.'
  },
  LAMBORGHINI,
  {
    id: 'monster', type: 'monster', emoji: '🛻', name: 'Monstertruck', price: 25,
    text: 'Enorme wielen! Duwt auto\'s opzij, rijdt er dwars overheen en kan goed door het gras.'
  },
  {
    id: 'waterbus', type: 'waterbus', emoji: '🚌', name: 'Vaarbus', price: 150,
    text: 'Een gele bus die ook kan varen! Rij zo het water in en vaar onder de bruggen door.'
  }
];

export const WINGS = {
  id: 'monster-wings', car: 'monster', emoji: '🛩️', name: 'Vleugels', price: 350,
  text: 'Vlieg met je monstertruck over de huizen, en land waar je wilt!'
};
/** The drone that flies along: see buddy.js */
export const BUDDY = {
  id: 'drone', emoji: '🚁', name: 'Dronemaatje', price: 350,
  text: 'Vliegt met je mee! Wijst de weg naar elk adres, laat flitspalen slapen en tilt je over een sloot.'
};
export const FLIGHT_PACK = { metres: 750, price: 50 };

/** The dragons that can still be spent, to show on screen */
export function walletText(progress) {
  const n = wallet(progress);
  return n === Infinity ? '∞' : String(n);
}

/** Is this vehicle (or its wings, or the drone) yours? */
export function ownsCar(progress, id) {
  if (id === STEP.id) return ownsStep(progress);
  if (id === BIKE.id) return ownsBike(progress);
  if (id === SCOOTER.id) return ownsScooter(progress);
  if (id === FATBIKE.id) return ownsFatbike(progress);
  if (id === 'cheese') return !!progress.license; // comes with the driving licence
  return (progress.cars || []).includes(id);
}

/** Is the Lamborghini with the thief now? */
export const isStolen = (progress) => !!progress.stolen && ownsCar(progress, LAMBORGHINI.id);

/** Can you ride it now: is it yours, and not stolen? */
export const hasCar = (progress, id) => ownsCar(progress, id) && !(id === LAMBORGHINI.id && isStolen(progress));

/** Dragons that can still be spent: Infinity for who found the egg (treasure.js) */
export function wallet(progress) {
  if (progress.endlessDragons) return Infinity;
  const spent = CARS.filter((c) => c.price && ownsCar(progress, c.id)).reduce((a, c) => a + c.price, 0);
  const extras = (ownsWings(progress) ? WINGS.price : 0) + (ownsBuddy(progress) ? BUDDY.price : 0) + (progress.flightPacks || 0) * FLIGHT_PACK.price;
  return Math.max(0, dragonCount(progress).total - spent - extras - (progress.lostDragons || 0));
}

/** Takes n dragons away, or as many as there are; returns how many */
export function loseDragons(progress, n) {
  const have = wallet(progress);
  const lost = Math.min(n, have);
  if (have !== Infinity) progress.lostDragons = (progress.lostDragons || 0) + lost;
  return lost;
}

/** Buys a car if there are enough dragons; returns true when it worked */
export function buyCar(progress, id) {
  const car = CARS.find((c) => c.id === id);
  if (!car || ownsCar(progress, id) || wallet(progress) < car.price) return false;
  progress.cars = [...(progress.cars || []), id];
  chooseRide(progress, id);
  return true;
}

export function ownsWings(progress) {
  return ownsCar(progress, WINGS.id);
}

/** Buys the wings for the monster truck; returns true when it worked */
export function buyWings(progress) {
  if (ownsWings(progress) || !ownsCar(progress, WINGS.car) || wallet(progress) < WINGS.price) return false;
  progress.cars = [...progress.cars, WINGS.id];
  chooseRide(progress, WINGS.car);
  return true;
}

export function ownsBuddy(progress) {
  return ownsCar(progress, BUDDY.id);
}

/** Buys the drone buddy; returns true when it worked */
export function buyBuddy(progress) {
  if (ownsBuddy(progress) || wallet(progress) < BUDDY.price) return false;
  progress.cars = [...(progress.cars || []), BUDDY.id];
  return true;
}

/** Metres you can still fly */
export function flightLeft(progress) {
  return Math.max(0, (progress.flightPacks || 0) * FLIGHT_PACK.metres - (progress.flightUsed || 0));
}

export function useFlight(progress, metres) {
  progress.flightUsed = Math.min((progress.flightPacks || 0) * FLIGHT_PACK.metres, (progress.flightUsed || 0) + metres);
}

/** Buys one pack of flight distance; returns true when it worked */
export function buyFlight(progress) {
  if (!ownsWings(progress) || wallet(progress) < FLIGHT_PACK.price) return false;
  progress.flightPacks = (progress.flightPacks || 0) + 1;
  return true;
}

/** The car you drive now */
export function chosenCar(progress) {
  return CARS.find((c) => c.id === progress.car && hasCar(progress, c.id)) || CARS[0];
}

/** What you ride freely on: the car you drive now, or what you chose on two wheels; on foot as long as you have nothing */
export function chosenRide(progress) {
  if (progress.license && progress.ride === 'car') return chosenCar(progress);
  const mine = EARNED.filter((r) => ownsCar(progress, r.id));
  return mine.find((r) => r.id === progress.ride) || mine[mine.length - 1] || WALK;
}

/** From now on you ride freely on this: the id of a car or of something you earned */
export function chooseRide(progress, id) {
  const car = CARS.some((c) => c.id === id);
  progress.ride = car ? 'car' : id;
  if (car) progress.car = id;
}
