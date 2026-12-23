/**
 * What a garage has for you: cars you buy with dragons. You go to one on the map for it (garageStops.js).
 * Bought cars are kept in progress.cars (saved in the cloud too); the car you drive is progress.car, and whether
 * you ride freely by bike or by car is progress.ride, both kept on this device only. The dragons earned are only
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

export const BIKE = {
  id: 'bike', type: 'bike', emoji: '🚲', name: 'Fiets', price: 0,
  text: 'Je eigen fiets. Kan bijna overal komen: ook op het fietspad en over smalle bruggetjes.'
};

export const CARS = [
  {
    id: 'cheese', type: 'car', emoji: '🧀', name: 'Kaasauto', price: 0,
    text: 'Je eigen kaasauto. Netjes en vertrouwd.'
  },
  {
    id: 'racecar', type: 'racecar', emoji: '🏎️', name: 'Raceauto', price: 12,
    text: 'Supersnel: tot 120 km/u, en hij stuurt scherp. Pas op voor flitspalen en de politie!'
  },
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

export function ownsCar(progress, id) {
  return id === 'cheese' || (progress.cars || []).includes(id);
}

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
  return CARS.find((c) => c.id === progress.car && ownsCar(progress, c.id)) || CARS[0];
}

/** What you ride freely on: the bike, or the car you drive now */
export function chosenRide(progress) {
  return progress.license && progress.ride === 'car' ? chosenCar(progress) : BIKE;
}

/** From now on you ride freely on this: the id of a car, or BIKE.id */
export function chooseRide(progress, id) {
  progress.ride = id === BIKE.id ? 'bike' : 'car';
  if (id !== BIKE.id) progress.car = id;
}
