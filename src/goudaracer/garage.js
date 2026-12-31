/**
 * What a garage has for you: cars you buy with dragons. You go to one on the map for it (garageStops.js).
 * Bought cars are kept in progress.cars (saved in the cloud too); the car you drive is progress.car, and whether
 * you ride freely by step, bike, scooter, fatbike or car is progress.ride, both kept on this device only. The dragons earned are only
 * ever counted up: what you can still spend is that count minus the price of what you bought and what an angry
 * teacher took and a stolen Lamborghini that was bought again cost (progress.lostDragons).
 *
 * The drone buddy (buddy.js) flies along with every car and with the bike; it is kept in progress.cars as BUDDY.id.
 *
 * The monster truck can get wings; they do not fit the race monster truck, which never flies. They are kept in
 * progress.cars too, as WINGS.id. Some cars fly by themselves (flies). Flight distance is bought in packs, and one
 * comes with every car that flies by itself: progress.flightPacks counts all packs ever bought and
 * progress.flightUsed the metres ever flown, so that saves from two devices can be combined.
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

// brand: with a capital, also in a sentence; het: not "de"; water: not for on the road, so not for missions and races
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
  },
  {
    id: 'racemonster', type: 'racemonster', emoji: '🏁', name: 'Race-monstertruck', price: 200, free: 'Vrij rijden in de race-monstertruck',
    text: 'Zo snel als de raceauto, met de enorme wielen van de monstertruck. Rijdt overal overheen: 120 km/u!'
  },
  {
    id: 'guitarcar', type: 'guitarcar', emoji: '🎸', name: 'Gitaarauto', price: 300, flies: true,
    text: 'Speelt keiharde rockmuziek die andere auto\'s aan de kant blaast! Kan vliegen, ook zonder vleugels te kopen. Met 750 m vliegen erbij.'
  },
  {
    id: 'transformer', type: 'transformer', emoji: '🤖', name: 'Transformer', price: 400, flies: true,
    text: 'Verandert in een robot die lasers schiet! Snel en sterk als de race-monstertruck, en hij kan vliegen. Met 750 m vliegen erbij.'
  },
  {
    id: 'dragon', type: 'dragon', emoji: '🐉', name: 'Draak', price: 1000, flies: true, free: 'Vrij rijden op de draak', together: 'Samen op avontuur met de draak',
    text: 'Een echte draak! Hij loopt 15 km/u, maar vliegt sneller dan alle auto\'s. Spuwt vuur en brult auto\'s aan de kant. Met 750 m vliegen erbij.'
  },
  {
    id: 'sharktruck', type: 'sharktruck', emoji: '🦈', name: 'Haaiensnaaier', price: 1500, free: 'Vrij rijden in de haaiensnaaier',
    text: 'Een enorme vrachtwagen met een haaienkop. Hap! Hij eet alle auto\'s op die voor zijn bek komen, en voor elke auto krijg je een draak. Tot 90 km/u.'
  },
  {
    id: 'yacht', type: 'yacht', emoji: '🛥️', name: 'Superjacht', het: true, water: true, price: 2500, free: 'Vrij varen met het superjacht', together: 'Samen varen met het superjacht',
    text: 'Zo lang als een echt superjacht. Is het water te smal? Dan wordt hij zo zacht als een waterballon, en past hij overal door! Aan boord: een zwembad, een disco, een jetski en nog veel meer.'
  }
];

export const WINGS = {
  id: 'monster-wings', cars: ['monster'], emoji: '🛩️', name: 'Vleugels', price: 250,
  text: 'Vlieg met je monstertruck over de huizen, en land waar je wilt! Passen niet op de race-monstertruck.'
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

/** Buys a new Lamborghini when yours is stolen; returns true when it worked. The thief is gone then */
export function buyStolenAgain(progress) {
  if (!isStolen(progress) || wallet(progress) < LAMBORGHINI.price) return false;
  loseDragons(progress, LAMBORGHINI.price);
  progress.stolen = false;
  chooseRide(progress, LAMBORGHINI.id);
  return true;
}

export function ownsWings(progress) {
  return ownsCar(progress, WINGS.id);
}

/** The monster truck to put wings on, if you have it */
export function truckForWings(progress) {
  const mine = WINGS.cars.filter((id) => ownsCar(progress, id));
  return mine.find((id) => id === progress.car) || mine[0] || null;
}

/** Can this type of vehicle fly: by itself, or with the wings you bought? */
export const canFly = (progress, type) => CARS.some((c) => c.type === type && c.flies) || (WINGS.cars.includes(type) && ownsWings(progress));

/** Have you anything that flies? */
export const hasFlyer = (progress) => CARS.some((c) => ownsCar(progress, c.id) && canFly(progress, c.type));

/** Buys the wings for the monster truck; returns true when it worked */
export function buyWings(progress) {
  const truck = truckForWings(progress);
  if (ownsWings(progress) || !truck || wallet(progress) < WINGS.price) return false;
  progress.cars = [...progress.cars, WINGS.id];
  chooseRide(progress, truck);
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

/** Metres you can fly in all: bought, and the pack that came with every car that flies by itself */
const flightMetres = (progress) => ((progress.flightPacks || 0) + CARS.filter((c) => c.flies && ownsCar(progress, c.id)).length) * FLIGHT_PACK.metres;

/** Metres you can still fly */
export function flightLeft(progress) {
  return Math.max(0, flightMetres(progress) - (progress.flightUsed || 0));
}

export function useFlight(progress, metres) {
  progress.flightUsed = Math.min(flightMetres(progress), (progress.flightUsed || 0) + metres);
}

/** Buys one pack of flight distance; returns true when it worked */
export function buyFlight(progress) {
  if (!hasFlyer(progress) || wallet(progress) < FLIGHT_PACK.price) return false;
  progress.flightPacks = (progress.flightPacks || 0) + 1;
  return true;
}

/** The car you drive now */
export function chosenCar(progress) {
  return CARS.find((c) => c.id === progress.car && hasCar(progress, c.id)) || CARS[0];
}

/** The car for missions and races: the one you drive now, or the last one before you went sailing */
export function landCar(progress) {
  const car = chosenCar(progress);
  if (!car.water) return car;
  return CARS.find((c) => c.id === progress.landCar && !c.water && hasCar(progress, c.id)) || CARS[0];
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
  progress.landCar = landCar(progress).id;
  progress.ride = car ? 'car' : id;
  if (car) progress.car = id;
}
