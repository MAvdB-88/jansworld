/**
 * The garage: cars you buy with dragons. Bought cars are kept in progress.cars (saved in the cloud too);
 * the car you drive is progress.car, kept on this device only. Dragons are never taken away: what you
 * can still spend is every dragon earned minus the price of the cars you bought.
 */

import { dragonCount } from './dragons.js';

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
  }
];

export function ownsCar(progress, id) {
  return id === 'cheese' || (progress.cars || []).includes(id);
}

/** Dragons that can still be spent */
export function wallet(progress) {
  const spent = CARS.filter((c) => c.price && ownsCar(progress, c.id)).reduce((a, c) => a + c.price, 0);
  return Math.max(0, dragonCount(progress).total - spent);
}

/** Buys a car if there are enough dragons; returns true when it worked */
export function buyCar(progress, id) {
  const car = CARS.find((c) => c.id === id);
  if (!car || ownsCar(progress, id) || wallet(progress) < car.price) return false;
  progress.cars = [...(progress.cars || []), id];
  progress.car = id;
  return true;
}

/** The car you drive now */
export function chosenCar(progress) {
  return CARS.find((c) => c.id === progress.car && ownsCar(progress, c.id)) || CARS[0];
}
