/**
 * GoudaRacer: a top-down racing game on the real streets of Gouda. You start on foot; missions
 * earn you a kick scooter, a bike, a motor scooter, a fatbike, and then your driving licence and the cheese car. Traffic lights work, computer cars drive around, and breaking the traffic rules brings the police.
 */

import { loadMap, F } from './map.js';
import { MapRenderer, TERRAIN } from './render.js';
import { MapTiles } from './tiles.js';
import { Below } from './below.js';
import { TooNarrow } from './tooNarrow.js';
import { TrafficLights } from './lights.js';
import { Traffic } from './traffic.js';
import { Theft } from './theft.js';
import { CarShare, RENT } from './carShare.js';
import { Vehicle, onTwoWheels, wrapAngle } from './vehicle.js';
import { collide, touching } from './crash.js';
import { Rules, offenceMessage } from './rules.js';
import { SpeedCameras } from './cameras.js';
import { Police } from './police.js';
import { Input } from './input.js';
import { ButtonFolder } from './buttonFolder.js';
import { RouteService } from './routeService.js';
import { ViewRotation } from './view.js';
import { PLACES, MISSIONS, loadProgress, isUnlocked, hasLicenseMissions, starsFor, ownsBike } from './missions.js';
import { CloudSave } from './cloudSave.js';
import { ProgressKeeper } from './progressKeeper.js';
import { Resume, pose, revive } from './resume.js';
import { Tally } from './tally.js';
import { loginUrl, reloadWhenPlayerChanged } from '../account.js';
import { Dragons, KINDS, dragonCount, timesCaught } from './dragons.js';
import { Treasure } from './treasure.js';
import { Emblems } from './emblems.js';
import {
  CARS, WINGS, BUDDY, FLIGHT_PACK, ownsCar, ownsWings, truckForWings, canFly, hasFlyer, ownsBuddy, wallet, walletText, buyCar, buyWings, buyBuddy, buyFlight,
  flightLeft, useFlight, chosenCar, landCar, isStolen, buyStolenAgain, loseDragons, WALK, STEP, BIKE, SCOOTER, FATBIKE, LAMBORGHINI, EARNED, chosenRide, chooseRide
} from './garage.js';
import { GarageStops } from './garageStops.js';
import { GarageHall } from './garageHall.js';
import { Flight, LIFT_METRES } from './flight.js';
import { Person } from './person.js';
import { SCHOOL } from './school.js';
import { schoolPlan } from './indoors/schoolPlan.js';
import { Building } from './indoors/building.js';
import { SPINNERIJ } from './spinnerij.js';
import { Magic, ZONNETJE } from './alley/index.js';
import { CHOCOLATE } from './chocolate.js';
import { chocolatePlan } from './indoors/chocolatePlan.js';
import { spinnerijPlan } from './indoors/spinnerijPlan.js';
import { poolPlan } from './indoors/poolPlan.js';
import { POOL } from './pool.js';
import { TRACK, TrackOnMap, Athletics } from './athletics.js';
import { FrontDoor } from './frontDoor.js';
import { Jetty } from './lelievlet.js';
import { Yacht } from './yacht.js';
import { YachtInside } from './yachtInside.js';
import { Helicopter, FlyHome } from './helicopter.js';
import { drawWind, drawWindDial, windAngle } from './wind.js';
import { Quiz } from './quiz.js';
import { DrumLesson } from './drums.js';
import { DramaClub } from './theatre.js';
import { Reading } from './reading.js';
import { Gamma } from './gamma.js';
import { SUPERMARKET, Supermarket } from './supermarket.js';
import { Buddy, doorstep, staysHome, setStaysHome } from './buddy.js';
import { AddressBook, AddressDialog } from './addresses.js';
import { People } from './people.js';
import { SPRINTS, LANDMARKS, RIVAL_NAME, Rival, Path, sprintStars, nextSkill } from './sprints.js';
import { Together } from './together.js';
import { POLICE_STATION, Strikes, stationDialog } from './station.js';
import { DUTIES, TEAMS, STATIONS, CALL_REWARD } from './duty.js';
import { FireDuty } from './fireDuty.js';
import { PoliceDuty } from './policeDuty.js';
import * as sound from './audio.js';
import { prepareSong, setSong, songText } from './fatbikeSong.js';
import { flyingSong, rockSong } from './rockSong.js';
import { RockWaves } from './guitarcar.js';
import { morph } from './transformer.js';
import { Lasers } from './lasers.js';
import { DragonFire } from './dragon.js';
import { SharkBites } from './sharktruck.js';
import { fullscreenEnabled, toggleFullscreen } from '../ui/fullscreen.js';
import '../ui/noZoom.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);

const MAP_URL = `${import.meta.env.BASE_URL}goudaracer/gouda-map.json`;
const MINI_SCALE = 0.3; // minimap pixels per metre
const MINI_RADIUS = 82;
const CAUGHT_PENALTY = 20;
const TEACHER_FINE = 5; // dragons you lose when an angry teacher catches you
const CAUGHT_WAIT = 10; // seconds you stand still when the police catch you in a sprint (against Sem or a friend)
const ARRIVE_DIST = 10;
const ROBOT_PACE = 0.4; // the transformer walks at 50 km/h, and drives a lot faster as a car
const STROLL = 0.66; // in town you walk at 12 km/h, slower than the scooter; inside you run
// Average speed in m/s for the time of a mission, with traffic lights and turns
const PACE = { walk: 2.2, step: 3.6, bike: 5.5, scooter: 7, fatbike: 7.5, car: 8 };

let width = 0;
let height = 0;
let dpr = 1;
let ui = 1; // size of the HUD: --u in goudaracer/index.html, smaller on phones

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  ui = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1;
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
}
window.addEventListener('resize', resize);
resize();

const input = new Input(canvas);
const progress = loadProgress();
const cloud = new CloudSave(); // progress in the cloud with the player's account
reloadWhenPlayerChanged();
// Riding together with a friend on another device, who joins with a code
const together = new Together({
  showDialog,
  back: showMenu,
  ride: rideTogether,
  race: (sp) => startSprint(sp, true),
  toast,
  name: () => cloud.playerName,
  car: () => landCar(progress),
  vehicle: () => chosenRide(progress),
  hit: (dvx, dvy, spin) => {
    if (mode !== 'play' || inside || player.z >= 2) return;
    player.knock(dvx, dvy, spin);
    if (Math.hypot(dvx, dvy) > 1.5) sound.bump();
  }
});

// Game state
let map;
let renderer;
let tiles;
let below;
let tooNarrow;
let lights;
let traffic;
let theft; // steals the Lamborghini when you leave it alone
let carShare; // the car to rent when you have none with you
let rules;
let cameras;
let police;
let routes;
let minimap;
let dragons;
let treasure;
let emblems;
let people;
let player; // what you steer: your vehicle, or yourself on foot
let parked = null; // on foot: the vehicle you got out of
let leaving = false; // braking to get out
let jetty; // at the scouting, with the lelievlet
let sailing = null; // sailing the lelievlet: { walker: you, when you came to the jetty on foot }
let yachtInside; // on board the superyacht
let anchored = null; // the superyacht, while you are away on its jet ski or with its helicopter
let flyHome = null; // the helicopter on its way back, after it brought you to a garage
let buildings = []; // the ones you can go into: { place, door (on the map), interior, hello, bell, told }
let shop; // the supermarket of the first mission, one of the buildings
let trackOnMap; // the athletics track, drawn over the grass
let gamma; // the shop where you build a rocket, and the street where you launch it
let inside = null; // the building you walk around in, or null
let rockWaves; // the music of the guitar car blows cars away
let lasers; // of the transformer robot
let dragonFire; // of the dragon you ride
let bites; // the cars the shark truck eats
let flight; // moves the player: driving, and flying
let buddy; // the drone that flies along
let addressDialog;
let navigating = null; // the place the drone shows the way to, or null
let garages; // the garages on the map
let garage = null; // the one you are at, or null
let garageHall; // the inside, the same for every garage
let magic; // café Het Zonnetje and the secret street behind it
let toGarage = null; // the one the yellow line shows the way to, or null
let mode = 'loading'; // loading, menu, play, paused, done
let mission = null; // current mission, or null when riding freely
let duty = null; // current mission for the fire brigade or the police (duty.js); mission is then its description
let sprint = null; // current sprint (a race against the rival), or null
let rival = null;
let countdown = 0; // seconds until the sprint starts
let duo = false; // the sprint is a race against a friend on another device, not against the rival
let raceGo = 0; // performance.now() of GO in a race against a friend
let rivalTime = null; // when the rival finished
let playerLeft = 0; // metres of the player's route still to go in a sprint
let leftTimer = 0;
let leftBusy = false;
let leading = true;
let target = null; // { x, y, emoji, name }
let elapsed = 0;
let par = 0;
let penalty = 0;
let frozen = 0;
let routeLine = null;
let routeTimer = 0;
let routeRequest = 0; // number of the latest route request; older answers are ignored
let routeBusy = false;
let time = 0;
const cam = { x: 0, y: 0, zoom: 1 };
const rotation = new ViewRotation(); // north up, or the map turns with you
const strikes = new Strikes(); // times pulled over while riding freely on your own

// ---------- Helpers ----------

function placePoint(place, vehicle = 'bike') {
  const p = map.project(place.lat, place.lon);
  return streetSpot(p.x, p.y, vehicle);
}

/** For walking: the pavement next to a spot on the street, or that spot when there is no room */
function pavementSpot(s) {
  const person = new Person(s.x, s.y, 0);
  // On your own side of the street first, a little further on if need be
  for (const sides of [[2, 3, 4], [-5, -6, -7]]) for (const along of [0, 4, -4, 8, -8, 12, -12]) {
    for (const side of sides) {
      const x = s.x + s.dx * along - s.dy * side;
      const y = s.y + s.dy * along + s.dx * side;
      if (!person.blocked(renderer, x, y, 0) && !map.edgesAt(x, y).some((e) => e.road.carOK)) return { ...s, x, y };
    }
  }
  return s;
}

/** You, on or in this kind of vehicle, or on foot */
const newPlayer = (type, x, y, angle) => {
  if (type === 'walker') return new Person(x, y, angle);
  return type === 'yacht' ? Yacht.launch(renderer, x, y) : new Vehicle(type, x, y, angle); // the yacht lies in the nearest harbour
};

/** Are you on a boat that never comes on land, or in the helicopter of the yacht? */
const onBoat = () => !!sailing || !!player.spec.boat || !!player.spec.hovers;

/** Has it a bell? The motor scooter has a horn */
const hasBell = (v) => v.isBike && v.type !== 'scooter';

/** The sound of getting on or in */
function soundOf(v) {
  if (hasBell(v)) sound.bell();
  else if (v.type === 'dragon') sound.roar();
  else if (v.spec.boat) sound.shipHorn();
  else if (v.twoWheeled) sound.horn();
  else sound.door();
}

/** What a scooter, bike or car is called on screen */
function wordsFor({ type, isBike }) {
  if (type === 'monster') return { emoji: '🛻', your: 'je monstertruck', free: '🛻 Vrij rijden' };
  if (type === 'racemonster') return { emoji: '🏁', your: 'je race-monstertruck', free: '🏁 Vrij rijden' };
  if (type === 'guitarcar') return { emoji: '🎸', your: 'je gitaarauto', free: '🎸 Vrij rocken' };
  if (type === 'transformer') return { emoji: '🤖', your: 'je transformer', free: '🤖 Vrij rijden' };
  if (type === 'yacht') return { emoji: '🛥️', your: 'je superjacht', free: '🛥️ Vrij varen' };
  if (type === 'helicopter') return { emoji: '🚁', your: 'je helikopter', free: '🚁 Vrij vliegen' };
  if (type === 'jetski') return { emoji: '🌊', your: 'je jetski', free: '🌊 Jetskiën' };
  if (type === 'firetruck') return { emoji: '🚒', your: 'je brandweerauto', free: '🚒 Brandweer' };
  if (type === 'police-car') return { emoji: '🚓', your: 'je politieauto', free: '🚓 Politie' };
  if (type === 'sharktruck') return { emoji: '🦈', your: 'je haaiensnaaier', free: '🦈 Vrij happen' };
  if (type === 'dragon') return { emoji: '🐉', your: 'je draak', free: '🐉 Vrij op de draak' };
  if (type === 'ducati') return { emoji: '🏍️', your: 'je Ducati', free: '🏍️ Vrij motorrijden' };
  if (type === 'dragoncar') return { emoji: '🐲', your: 'je draakauto', free: '🐲 Vrij rijden' };
  if (type === LAMBORGHINI.type) return { emoji: LAMBORGHINI.emoji, your: 'je Lamborghini', free: `${LAMBORGHINI.emoji} Vrij rijden` };
  if (type === 'greenwheels') return { emoji: '🚗', your: 'je deelauto', free: '🚗 Deelauto' };
  if (type === 'step') return { emoji: '🛴', your: 'je step', free: '🛴 Vrij steppen' };
  if (type === 'scooter') return { emoji: '🛵', your: 'je scooter', free: '🛵 Vrij scooteren' };
  if (type === 'fatbike') return { emoji: '🚴', your: 'je fatbike', free: '🚴 Vrij fatbiken' };
  if (isBike) return { emoji: '🚲', your: 'je fiets', free: '🚲 Vrij fietsen' };
  return { emoji: '🚗', your: 'je auto', free: `${chosenCar(progress).emoji} Vrij rijden` };
}

/** The same with a capital, to start a sentence: "Je fiets" */
const yourFirst = (v) => wordsFor(v).your.replace('j', 'J');

/** The nearest spot on a street for this vehicle, and which way the street goes there */
function streetSpot(x, y, vehicle, accept = () => true, reach = 250) {
  const ok = (e) => (vehicle === 'car' ? e.road.carOK : e.road.bikeOK) && !e.road.level && !['steps', 'footway', 'path', 'track'].includes(e.road.kind) && accept(e.road);
  const hit = map.nearestEdge(x, y, reach, ok);
  if (!hit) return { x, y, dx: 1, dy: 0, none: true };
  // Keep right, as in the Netherlands
  const side = hit.edge.road.flags & F.ONEWAY ? 0 : hit.edge.road.width / 4;
  return { x: hit.x - hit.dy * side, y: hit.y + hit.dx * side, dx: hit.dx, dy: hit.dy };
}

/**
 * The spot on the street for a garage: the nearest one where the largest vehicles have room too. On a real street
 * when there is one close by: they cannot turn on a driveway
 */
function garageSpot({ x, y }) {
  const street = (road) => road.kind !== 'service';
  const onStreet = streetSpot(x, y, 'car', street, 90);
  const accept = onStreet.none ? undefined : street;
  const first = onStreet.none ? streetSpot(x, y, 'car') : onStreet;
  const room = (s) => ['sharktruck', 'waterbus', 'monster', 'car'].every((type) => {
    const angle = Math.atan2(s.dy, s.dx);
    return !new Vehicle(type, s.x, s.y, angle).blocked(renderer, s.x, s.y, angle);
  });
  for (let d = 0; d <= 40; d += 2) {
    for (const way of d ? [d, -d] : [0]) {
      const s = streetSpot(first.x + first.dx * way, first.y + first.dy * way, 'car', accept);
      if (room(s)) return s;
    }
  }
  return first;
}

function formatTime(t) {
  const s = Math.max(0, Math.round(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

let toastTimer = 0;
function toast(html, seconds = 3, cls = '') {
  const el = $('toast');
  el.innerHTML = html;
  el.className = cls;
  toastTimer = seconds;
}

function showDialog(html, handlers = {}) {
  $('dialog-panel').innerHTML = html;
  $('dialog-panel').classList.remove('top');
  $('dialog').classList.remove('hidden');
  for (const [id, fn] of Object.entries(handlers)) {
    $(id)?.addEventListener('click', () => {
      sound.unlockAudio();
      fn();
    });
  }
}

function hideDialog() {
  $('dialog').classList.add('hidden');
}

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The name of a vehicle in a sentence */
const nameOf = (c) => (c.brand ? c.name : c.name.toLowerCase());
/** ... with "de" or "het" in front of it */
const theName = (c) => `${c.het ? 'het' : 'de'} ${nameOf(c)}`;
const TheName = (c) => theName(c).replace(/^./, (l) => l.toUpperCase());

const starText = (n) => '⭐'.repeat(n) + '☆'.repeat(3 - n);

// ---------- Saving ----------

const keeper = new ProgressKeeper(progress, cloud, () => {
  if (mode === 'menu' && !together.active) showMenu(); // stars or missions earned on another device
});
const storeProgress = () => keeper.store();
const tally = new Tally(progress, { keep: () => keeper.keep(), store: storeProgress }); // for the statistics screen

/** Everything you have done and discovered; loaded when you open it */
async function showStats() {
  try {
    const stats = await import('../stats/showStats.js');
    await stats.showStats({ progress, map: { picture: minimap, bounds: map.bounds } });
  } catch (err) {
    console.warn('Statistics:', err);
    const info = document.querySelector('.license');
    if (info) info.textContent = '📊 Je voortgang kon niet laden. Heb je wel internet?';
  }
}

let shownDragons = -1;
/** The dragon counter in the corner (dragons you can still spend); it jumps when it goes up */
function showDragonCount() {
  const n = wallet(progress);
  if (n === shownDragons) return;
  const el = $('dragon-count');
  el.textContent = `🐉 ${walletText(progress)}`;
  if (shownDragons >= 0 && n > shownDragons) {
    el.classList.remove('bump');
    void el.offsetWidth; // restart the animation
    el.classList.add('bump');
  }
  shownDragons = n;
}

const DOTS = { green: '🟢', blue: '🔵', red: '🔴', gold: '🟡', rainbow: '🌈' };

/** Found dragons per colour, for the menu */
function dragonBook() {
  const book = dragons.book();
  const parts = Object.keys(KINDS).filter((k) => book[k].total)
    .map((k) => `<span>${DOTS[k]} ${book[k].found}/${book[k].total}</span>`);
  return `<div class="book">🐉 ${walletText(progress)} draken ·${parts.join('')}</div>`;
}

// ---------- Menus ----------

const canSprint = (sp) => (sp.vehicle === 'bike' ? ownsBike(progress) : progress.license);

/**
 * The menu. Opened from a paused game, that game waits behind it, so you can go back to it; also after a look at a
 * mission or at "Samen racen". A race against a friend does not wait: you stop with it
 */
function showMenu() {
  const waiting = mode === 'paused' && !duo;
  if (!waiting) {
    mode = 'menu';
    inside = null;
    together.leave();
  }
  sound.setSiren(false);
  $('hud').classList.add('hidden');
  const missionButton = (m) => {
    const i = MISSIONS.indexOf(m);
    const open = isUnlocked(progress, i);
    const stars = progress.stars[m.id] || 0;
    return `<button class="btn ${open ? '' : 'locked'}" id="m-${m.id}">
      <span class="emoji">${open ? m.emoji : '🔒'}</span>
      <span class="label">${i + 1}. ${m.title}</span>
      <span class="stars">${stars ? starText(stars) : open ? 'Nieuw!' : ''}</span>
    </button>`;
  };
  // In order, with a heading wherever you travel another way
  const TITLES = { walk: '🚶 Te voet', step: '🛴 Op de step', bike: '🚲 Op de fiets', scooter: '🛵 Op de scooter', fatbike: '🚴 Op de fatbike', car: '🚗 Automissies' };
  const missionList = MISSIONS.map((m, i) => (MISSIONS[i - 1]?.vehicle === m.vehicle ? '' : `<h3 class="group">${TITLES[m.vehicle]}</h3>`) + missionButton(m)).join('');
  const sprintButton = (sp, i) => {
    const open = canSprint(sp);
    const stars = progress.stars[sp.id] || 0;
    const from = LANDMARKS[sp.from];
    const to = LANDMARKS[sp.to];
    return `<button class="btn ${open ? '' : 'locked'}" id="${sp.id}">
      <span class="emoji">${open ? (sp.vehicle === 'car' ? '🚗' : '🚲') : '🔒'}</span>
      <span class="label">${i + 1}. ${sp.title}<small style="display:block;font-weight:600;font-size:15px">${from.emoji} ${from.name} → ${to.emoji} ${to.name}</small></span>
      <span class="stars">${stars ? starText(stars) : open ? 'Nieuw!' : ''}</span>
    </button>`;
  };
  const dutyButton = (d) => {
    const stars = progress.stars[d.id] || 0;
    return `<button class="btn ${progress.license ? '' : 'locked'}" id="${d.id}">
      <span class="emoji">${progress.license ? d.emoji : '🔒'}</span>
      <span class="label">${d.title}</span>
      <span class="stars">${stars ? starText(stars) : progress.license ? 'Nieuw!' : ''}</span>
    </button>`;
  };
  const dutyList = Object.entries(TEAMS).map(([team, { title }]) => `<h3 class="group">${title}</h3>` + DUTIES.filter((d) => d.team === team).map(dutyButton).join('')).join('');
  const missionButtons = missionList + dutyList +
    `<h3 class="group">🏁 Sprints tegen ${RIVAL_NAME}</h3>` + SPRINTS.map(sprintButton).join('');
  const license = progress.license
    ? '🪪 Je hebt je rijbewijs! De kaasauto staat klaar.'
    : ownsBike(progress) ? '🪪 Doe alle missies tot en met scouting om je rijbewijs te halen.'
      : ownsCar(progress, STEP.id) ? '🛴 Je hebt een step! Ga ermee naar de bieb en verdien een fiets.'
        : '🚶 Je begint te voet. Doe boodschappen en verdien een step!';
  const needBike = () => {
    document.querySelector('.license').textContent = '🔒 Eerst een fiets verdienen: doe de eerste twee missies!';
  };
  const needLicense = () => {
    document.querySelector('.license').textContent = '🔒 Eerst je rijbewijs halen: doe alle missies tot en met scouting!';
  };
  const handlers = {
    resume: () => {
      $('hud').classList.remove('hidden');
      rideOn();
    },
    stats: showStats,
    together: () => together.open(),
    free: () => {
      together.leave();
      freeRide();
    },
    garage: () => {
      if (!progress.license) {
        needLicense();
        return;
      }
      together.leave();
      freeRide();
      guideToGarage();
    }
  };
  const ride = chosenRide(progress);
  for (const d of DUTIES) handlers[d.id] = () => (progress.license ? dutyBriefing(d) : needLicense());
  for (const sp of SPRINTS) {
    handlers[sp.id] = () => (canSprint(sp) ? sprintBriefing(sp) : sp.vehicle === 'bike' ? needBike() : needLicense());
  }
  MISSIONS.forEach((m, i) => {
    handlers[`m-${m.id}`] = () => {
      if (isUnlocked(progress, i)) briefing(m);
      else if (m.vehicle === 'car' && !progress.license) {
        document.querySelector('.license').textContent = '🔒 Voor automissies heb je je rijbewijs nodig: doe eerst alle missies tot en met scouting!';
      }
    };
  });
  showDialog(`
    <h1>🧀 GoudaRacer</h1>
    ${waiting ? '<button class="btn primary" id="resume">Verder spelen ▶</button>' : ''}
    <div class="license">${license}</div>
    ${dragonBook()}
    <button class="btn" id="stats"><span class="emoji">📊</span><span class="label">Mijn voortgang</span></button>
    ${cloud.playerName
    ? `<div class="saved-as">☁️ Bewaard als ${cloud.playerName.replace(/[&<>"']/g, '')}</div>`
    : `<a class="btn small" id="login" href="${loginUrl('goudaracer')}">💾 Log in om je voortgang te bewaren</a>`}
    <button class="btn" id="together"><span class="emoji">👫</span><span class="label">Samen racen</span></button>
    ${missionButtons}
    <button class="btn" id="free"><span class="emoji">${ride.emoji}</span><span class="label">${ride.free || `Vrij rijden in ${theName(ride)}`}</span></button>
    <button class="btn ${progress.license ? '' : 'locked'}" id="garage"><span class="emoji">${progress.license ? '🔧' : '🔒'}</span><span class="label">Rij naar een garage<small style="display:block;font-weight:600;font-size:15px;line-height:1.25;margin-top:3px">Daar koop of wissel je je voertuig</small></span><span class="stars">🐉 ${walletText(progress)}</span></button>
    <a class="btn small" href="${import.meta.env.BASE_URL}">← Jan's spellen</a>
    <div class="credits">Kaart: © OpenStreetMap-bijdragers (ODbL) · Drums gitaarauto: DrumGizmo.org (CC BY 4.0) · Toverspiegel: MediaPipe (Apache 2.0)</div>
  `, handlers);
}

/** The shop inside a garage. What you buy stands in the garage, to get into */
function showGarage(message = '') {
  mode = 'paused';
  sound.setSiren(false);
  const coins = wallet(progress);
  const handlers = { back: rideOn };
  const rows = [...EARNED, ...CARS].map((c) => {
    const owned = ownsCar(progress, c.id);
    const stolen = c === LAMBORGHINI && isStolen(progress);
    const getIn = onTwoWheels(c.type) ? 'stap op' : 'stap in';
    const tooFew = `Je hebt nog ${c.price - coins} ${c.price - coins === 1 ? 'draak' : 'draken'} nodig voor ${stolen ? `een nieuwe ${nameOf(c)}` : theName(c)}.`;
    let action;
    if (stolen) action = coins >= c.price ? `🕵️ Gestolen! Koop opnieuw: ${c.price} 🐉` : `🕵️ Gestolen! 🔒 ${c.price} 🐉`;
    else if (owned) action = '✅ Van jou';
    else if (c.earn) action = `🔒 ${c.earn}`;
    else if (coins >= c.price) action = `Koop: ${c.price} 🐉`;
    else action = `🔒 ${c.price} 🐉`;
    handlers[`car-${c.id}`] = () => {
      if (stolen && buyStolenAgain(progress)) {
        sound.fanfare();
        storeProgress();
        showGarage(`🎉 Je hebt een nieuwe ${nameOf(c)}! Hij staat voor je klaar in de garage. Laat hem niet weer alleen!`);
      } else if (stolen) showGarage(`🕵️ ${tooFew} Of pak hem gratis terug: zet je auto voor de dief, stap uit en druk op TERUGPAKKEN!`);
      else if (owned) showGarage(`${c.emoji} ${TheName(c)} staat hier in de garage. Loop erheen en ${getIn}!`);
      else if (c.earn) showGarage(`🔒 De ${nameOf(c)} verdien je met ${c.earn.toLowerCase()}!`);
      else if (buyCar(progress, c.id)) {
        sound.fanfare();
        storeProgress();
        showGarage(`🎉 Gekocht! ${c.water ? `${TheName(c)} ligt in de haven. Loop naar het schaalmodel en ga aan boord` : `${TheName(c)} staat voor je klaar in de garage. Loop erheen en ${getIn}`}!`);
      } else {
        showGarage(`${tooFew} Zoek ze op de kaart of haal sterren!`);
      }
    };
    return `<button class="btn ${(owned && !stolen) || (!c.earn && coins >= c.price) ? '' : 'locked'}" id="car-${c.id}">
      <span class="emoji">${c.emoji}</span>
      <span class="label">${c.name}<small style="display:block;font-weight:600;font-size:15px;line-height:1.25;margin-top:3px">${c.text}</small></span>
      <span class="stars">${action}</span>
    </button>`;
  }).join('');
  const hasMonster = !!truckForWings(progress);
  const flies = hasFlyer(progress);
  const hasWings = ownsWings(progress);
  handlers.wings = () => {
    if (hasWings && hasMonster) return;
    if (hasWings) showGarage('🛩️ Je vleugels passen alleen op de gewone monstertruck. Koop die om te vliegen!');
    else if (!hasMonster) showGarage('🔒 Koop eerst de gewone monstertruck, dan kunnen er vleugels op!');
    else if (buyWings(progress)) {
      sound.fanfare();
      storeProgress();
      showGarage(`🎉 Je monstertruck heeft nu vleugels! Koop vliegafstand om op te stijgen.`);
    } else showGarage(`Je hebt nog ${WINGS.price - coins} draken nodig voor de vleugels. Zoek ze op de kaart of haal sterren!`);
  };
  handlers.flight = () => {
    if (!flies && hasWings) showGarage('🔒 Je vleugels passen alleen op de gewone monstertruck. Koop die eerst, of een auto die uit zichzelf kan vliegen!');
    else if (!flies) showGarage('🔒 Koop eerst de vleugels, of een auto die uit zichzelf kan vliegen!');
    else if (buyFlight(progress)) {
      sound.chime();
      storeProgress();
      showGarage(`🛫 Je kunt nu ${Math.ceil(flightLeft(progress))} m vliegen!`);
    } else showGarage(tooFewForFlight());
  };
  const extra = (id, open, emoji, name, text, action) => `<button class="btn ${open ? '' : 'locked'}" id="${id}">
      <span class="emoji">${emoji}</span>
      <span class="label">${name}<small style="display:block;font-weight:600;font-size:15px;line-height:1.25;margin-top:3px">${text}</small></span>
      <span class="stars">${action}</span>
    </button>`;
  const canBuyWings = hasMonster && coins >= WINGS.price;
  const extras = '<h3 class="group">Vliegen</h3>' +
    extra('wings', hasWings || canBuyWings, WINGS.emoji, WINGS.name, WINGS.text,
      hasWings ? '✅ Van jou' : `${canBuyWings ? 'Koop:' : '🔒'} ${WINGS.price} 🐉`) +
    extra('flight', flies && coins >= FLIGHT_PACK.price, '🛫', `${FLIGHT_PACK.metres} m vliegen`,
      flies ? `Je kunt nog ${Math.ceil(flightLeft(progress))} m vliegen.` : 'Hiervoor heb je eerst een monstertruck met vleugels nodig, of een auto die kan vliegen.',
      `${flies && coins >= FLIGHT_PACK.price ? 'Koop:' : '🔒'} ${FLIGHT_PACK.price} 🐉`);
  const hasBuddy = ownsBuddy(progress);
  handlers.buddy = () => {
    if (hasBuddy) {
      setStaysHome(!staysHome());
      showGarage(staysHome() ? '🏠 Je dronemaatje blijft thuis.' : '🚁 Je dronemaatje vliegt weer mee!');
    } else if (buyBuddy(progress)) {
      sound.fanfare();
      setStaysHome(false);
      storeProgress();
      showGarage('🎉 Je hebt een dronemaatje! Het vliegt nu altijd met je mee, ook op de fiets.');
    } else showGarage(`Je hebt nog ${BUDDY.price - coins} ${BUDDY.price - coins === 1 ? 'draak' : 'draken'} nodig voor het dronemaatje. Zoek ze op de kaart of haal sterren!`);
  };
  const canBuyBuddy = coins >= BUDDY.price;
  const buddyRow = '<h3 class="group">Je maatje</h3>' + extra('buddy', hasBuddy || canBuyBuddy, BUDDY.emoji, BUDDY.name, BUDDY.text,
    hasBuddy ? (staysHome() ? '🏠 Blijft thuis' : '✅ Vliegt mee') : `${canBuyBuddy ? 'Koop:' : '🔒'} ${BUDDY.price} 🐉`);
  showDialog(`
    <div class="big">🔧</div>
    <h2>${garage ? escapeHtml(garage.name) : 'Garage'}</h2>
    <div class="license">${message || `Je hebt 🐉 ${walletText(progress)} ${coins === 1 ? 'draak' : 'draken'} om uit te geven.`}</div>
    ${rows}
    ${buddyRow}
    ${extras}
    <button class="btn primary" id="back">Terug naar de garage 🔧</button>
  `, handlers);
}

/** What you can do inside a garage */
const garageEvents = () => ({
  ...buildingEvents({ name: 'Garage' }, () => {}),
  take: (item) => {
    if (!EARNED.includes(item) && !progress.license) {
      sound.beep();
      toast('🔒 Eerst je rijbewijs halen!<small>Doe alle missies tot en met scouting, dan mag je hierin rijden.</small>', 3.5);
      return;
    }
    chooseRide(progress, item.id);
    storeProgress();
    rideOut();
  },
  shop: () => {
    if (!progress.license) {
      sound.beep();
      toast('🔒 Eerst je rijbewijs halen!<small>Doe alle missies tot en met scouting, dan mag je hier auto\'s kopen.</small>', 3.5);
      return;
    }
    mode = 'paused';
    // After a moment, so the finger that walked here does not press a button in the shop
    setTimeout(() => {
      if (mode !== 'paused' || inside !== garageHall) return;
      showGarage();
      $('dialog').scrollTop = 0;
    }, 300);
  },
  exit: leaveGarage
});

/** Out of the garage, on what you chose there */
function rideOut() {
  const { type } = chosenRide(progress);
  if (player.type !== type) {
    // It stands on the street in front of the garage: there is always room
    const { spot } = garage || garages.nearest(player);
    putInVehicle(type, spot.x, spot.y, Math.atan2(spot.dy, spot.dx));
  }
  soundOf(player);
  leaveGarage();
}

/** Out of the garage, the way you came: on foot or in your vehicle, with what you bought for it */
function leaveGarage() {
  inside = null;
  if (flight.winged !== hasWingsOn(player)) flight.reset(player, hasWingsOn(player)); // the wings are on
  if (buddy.active !== takesBuddy()) {
    stopNavigating();
    buddy.reset(player, takesBuddy());
  }
  rules.reset();
  $('mission-label').textContent = freeLabel();
  tellAboutTheft();
  tellAboutYacht();
}

/** The garage button: you walk in, and your vehicle waits until you come out */
function garageButton() {
  sound.unlockAudio();
  if (!outside() || !garage || frozen > 0) return;
  leaving = false;
  player.speed = 0;
  garageHall.name = garage.name;
  goInside({
    place: { emoji: '🔧', name: escapeHtml(garage.name) }, interior: garageHall, bell: sound.door,
    hello: 'Loop naar een voertuig en stap in! Bij de monteur kun je er meer kopen.'
  });
}

/** The yellow line to the nearest garage */
function guideToGarage() {
  stopNavigating();
  toGarage = garages.nearest(player);
  target = { x: toGarage.spot.x, y: toGarage.spot.y, emoji: '🔧', name: toGarage.name };
  routeTimer = 0;
  $('mission-label').textContent = freeLabel();
  toast(`🔧 Op naar ${escapeHtml(toGarage.name)}!<small>Volg de gele lijn op het kaartje.</small>`, 4);
}

function stopGuiding() {
  if (!toGarage) return;
  toGarage = null;
  target = null;
  routeLine = null;
  routeRequest++;
  routeBusy = false;
  $('mission-label').textContent = freeLabel();
}

/** Notices that you come to a garage, or leave it */
function updateGarage() {
  // Not in the middle of a mission, a race or a chase, and not from the air or the water
  const free = !mission && !sprint && !police.active && flight.state === 'street' && !player.afloat;
  const now = free ? garages.at(player) : null;
  if (now === garage) return;
  garage = now;
  if (!garage) return;
  if (toGarage) {
    stopGuiding();
    sound.chime();
  }
  toast(`🔧 ${escapeHtml(garage.name)}<small>Druk op GARAGE om naar binnen te gaan.</small>`, 3);
}

function tooFewForFlight() {
  const short = FLIGHT_PACK.price - wallet(progress);
  return `Je hebt nog ${short} ${short === 1 ? 'draak' : 'draken'} nodig voor ${FLIGHT_PACK.metres} m vliegen. Zoek ze op de kaart!`;
}

/** Buying flight distance along the way */
function showFlightShop(message = '') {
  if (mode !== 'play' && mode !== 'paused') return;
  mode = 'paused';
  sound.setSiren(false);
  const left = Math.ceil(flightLeft(progress));
  const coins = wallet(progress);
  const drive = () => {
    hideDialog();
    mode = 'play';
  };
  showDialog(`
    <div class="big">🛫</div>
    <h2>${left ? `Je kunt nog ${left} m vliegen` : 'Je vliegafstand is op!'}</h2>
    <div class="license">${message || `Je hebt 🐉 ${walletText(progress)} draken.`}</div>
    <button class="btn ${coins >= FLIGHT_PACK.price ? '' : 'locked'}" id="flight-buy"><span class="emoji">🛫</span><span class="label">${FLIGHT_PACK.metres} m vliegen</span><span class="stars">${FLIGHT_PACK.price} 🐉</span></button>
    ${left && !flight.flying ? '<button class="btn primary" id="flight-go">Opstijgen! 🛫</button>' : ''}
    <button class="btn ${left && !flight.flying ? 'small' : 'primary'}" id="flight-back">Verder rijden ▶</button>
    ${flight.flying ? '' : '<button class="btn small" id="flight-road">🆘 Zet me terug op de weg</button>'}
  `, {
    'flight-buy': () => {
      if (!buyFlight(progress)) {
        showFlightShop(tooFewForFlight());
        return;
      }
      sound.chime();
      storeProgress();
      showFlightShop(`🎉 Gekocht! Je hebt nog 🐉 ${walletText(progress)} draken.`);
    },
    'flight-go': () => {
      drive();
      flight.toggle();
    },
    'flight-back': drive,
    'flight-road': () => {
      backToRoad();
      drive();
    }
  });
}

/** How you travel, also while you are walking around: by bike or by car */
const travel = () => {
  const v = parked || player;
  return v.isBike || v.onFoot || v.spec.boat ? 'bike' : 'car';
};

const STEP_IN = 3.2; // metres from the side of your vehicle

const withinStep = (v) => Math.hypot(v.x - player.x, v.y - player.y) < STEP_IN + v.spec.length / 2 && renderer.meets(player, v);

/** Is your parked vehicle within reach? */
const canStepIn = () => !!parked && (parked.inReach ? parked.inReach(player) : withinStep(parked));

let wasAfloat = false;
let sailingTold = false;
/** The water bus drives into the water or out of it */
function updateSailing(dt) {
  if (player.afloat && !sailing && Math.abs(player.speed) > 1 && Math.random() < dt * 3) flight.puff('ripple', 1);
  if (player.afloat === wasAfloat) return;
  wasAfloat = player.afloat;
  if (player.onFoot) return;
  sound.splash();
  flight.puff('splash', 1);
  if (!wasAfloat || sailingTold || onBoat()) return;
  sailingTold = true;
  toast('🌊 Plons! Je vaart!<small>Je kunt onder bruggen door. Aan de kant rij je zo het water weer uit.</small>', 4);
}

/** What the button for getting out and in does now, or null when there is nothing to do */
function stepAction() {
  if (inside) return inside.action || null; // getting into a vehicle in the garage
  if (duty) return duty.action(player); // on duty you stay in your vehicle
  if (player.spec.hovers) return helicopterAction();
  if (player.robot) return { icon: '⚡', label: 'LASER', run: shootLasers }; // first a car again, before you get out
  if (sailing) return jetty.canMoor(player) ? { icon: '⚓', label: 'AANLEGGEN', run: moor } : null;
  if (player.type === 'jetski' && anchored.distanceTo(player) < BOARD_FROM_SKI) return { icon: '🛥️', label: 'AAN BOORD', run: boardFromJetSki };
  if (theft.canTakeBack(player)) return { icon: '🕵️', label: 'TERUGPAKKEN', run: takeBack };
  if (canSail()) return { icon: '⛵', label: 'ZEILEN', run: goSailing };
  const building = player.onFoot && !mission && buildings.find((b) => b.door.near(player));
  if (mission?.shop && shop.door.near(player)) return { icon: '🛒', label: 'NAAR BINNEN', run: () => goInside(shop) };
  if (building) return { icon: building.place.emoji, label: building.place.enter || 'NAAR BINNEN', run: () => goInside(building) };
  const atGamma = player.onFoot && !mission && gamma.action(player, enterGamma);
  if (atGamma) return atGamma;
  if (player.onFoot && carShare.car && withinStep(carShare.car)) return { icon: '🚗', label: `HUUR ${RENT} 🐉`, run: rentCar }; // before the yacht: that is within reach from further away
  if (player.onFoot && canStepIn()) return { icon: wordsFor(parked).emoji, label: parked.type === 'yacht' ? 'AAN BOORD' : parked.twoWheeled ? 'OPSTAPPEN' : 'INSTAPPEN', run: stepIn };
  if (player.onFoot && anchored?.inReach(player)) return { icon: '🛥️', label: 'AAN BOORD', run: boardAnchored };
  if (player.onFoot) return null;
  if (sprint || flight.state !== 'street') return null;
  return { icon: '🚶', label: player.twoWheeled ? 'AFSTAPPEN' : 'UITSTAPPEN', run: () => (leaving = true) };
}

/** Out of the vehicle, next to it. Called when it stands still */
function stepOut() {
  leaving = false;
  const { x, y, angle, spec } = player;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const person = new Person(x, y, angle);
  person.level = player.level;
  const beside = spec.width / 2 + 0.9;
  const ends = spec.length / 2 + 0.9;
  // The driver's side first
  const spots = [[0, -beside], [0, beside], [-ends, 0], [ends, 0], [0, -beside - 1], [0, beside + 1]];
  const spot = (player.landings?.() || spots.map(([u, v]) => [x + c * u - s * v, y + s * u + c * v])).find(([px, py]) => !person.blocked(renderer, px, py, angle));
  if (!spot) {
    sound.beep();
    toast(player.afloat ? '🌊 Vaar eerst naar de kant!<small>Dan kun je uitstappen.</small>' : '🚫 Hier is geen plek om uit te stappen!', 2);
    return;
  }
  person.shift(renderer, spot[0] - x, spot[1] - y);
  person.angle = Math.atan2(person.y - y, person.x - x);
  parked = player;
  parked.speed = 0;
  parked.empty = true;
  player = person;
  if (!mission) $('mission-label').textContent = freeLabel();
  const { recharge } = flight;
  flight.reset(player, false);
  flight.recharge = recharge; // getting out does not give the drone new strength
  rules.reset();
  sound.door();
  if (theft.wants(parked) && !localStorage.getItem('goudaracer.theftHint')) {
    localStorage.setItem('goudaracer.theftHint', '1');
    toast('🕵️ Pas op voor dieven!<small>Loop niet ver weg van je Lamborghini, en ga niet naar binnen. In een garage staat hij wel veilig.</small>', 5);
  } else if (!localStorage.getItem('goudaracer.footHint')) {
    localStorage.setItem('goudaracer.footHint', '1');
    toast(`🚶 Je loopt!<small>Zwaai naar de mensen, en zoek draken op plekken waar je niet kunt rijden. ${yourFirst(parked)} blijft hier staan.</small>`, 5);
  }
}

function stepIn() {
  if (sailing) wasAfloat = false;
  sailing = null;
  player = parked;
  player.empty = false;
  parked = null;
  if (player.spec.boat) wasAfloat = true; // no splash
  if (!mission) $('mission-label').textContent = freeLabel();
  const { recharge } = flight;
  flight.reset(player, hasWingsOn(player));
  flight.recharge = recharge;
  rules.reset();
  soundOf(player);
}

// ---------- The thief of the Lamborghini ----------

/** You left your parked vehicle alone: if it is the Lamborghini, it is gone */
function leaveAlone() {
  if (!theft.wants(parked)) return;
  theft.steal(parked);
  parked = null;
  storeProgress();
}

/** You find out that it is stolen */
function tellAboutTheft() {
  if (!theft.news) return;
  theft.news = false;
  sound.alarm();
  toast('🚨 Je Lamborghini is gestolen!<small>Zoek de dief 🕵️ op het kaartje. Huur een rode deelauto of haal iets bij een garage, zet het voor de Lamborghini en pak hem terug. Of koop daar een nieuwe!</small>', 7);
}

function updateTheft(dt) {
  if (!sailing && player.onFoot && theft.tooFar(player, parked)) {
    leaveAlone();
    tellAboutTheft();
  }
  theft.update(dt, player, !sprint && (!mission || mission.vehicle === 'car'));
  if (toastTimer > 0) return;
  const tip = theft.tip(player);
  if (tip === 'seen') toast('🕵️ Daar rijdt je Lamborghini!<small>Ga ervoor staan, dan moet de dief stoppen.</small>', 4);
  else if (tip === 'blocked') toast('🛑 De dief staat stil!<small>Stap snel uit en druk op TERUGPAKKEN.</small>', 4);
}

/** Back in your own Lamborghini; what you came with goes to the garage */
function takeBack() {
  const { x, y, level, angle } = theft.takeBack(player);
  const left = parked;
  parked = null;
  chooseRide(progress, LAMBORGHINI.id);
  tally.count('takenback');
  storeProgress();
  takeOver(Object.assign(new Vehicle(LAMBORGHINI.type, x, y, angle), { level }));
  player.passenger = !!mission?.passenger;
  if (mission) $('mission-label').textContent = missionLabel(mission);
  sound.fanfare();
  toast(`🎉 Je hebt je Lamborghini terug!<small>De dief rent hard weg.${!left ? '' : left.type === 'greenwheels' ? ' Je deelauto is weer ingeleverd.' : ` ${yourFirst(left)} staat weer in de garage.`}</small>`, 4);
}

// ---------- The share car ----------

const LEFT_BEHIND = 150; // metres from your parked vehicle: too far to walk back

/** On foot, without a vehicle to drive on with? Only with a licence, and where you may choose a car yourself */
const stranded = () => player.onFoot && !!progress.license && !sprint && !garage && (!mission || mission.vehicle === 'car')
  && (!parked || !!parked.spec.boat || Math.hypot(parked.x - player.x, parked.y - player.y) > LEFT_BEHIND);

function updateCarShare(dt) {
  if (flight.state !== 'street') return; // hanging under the drone
  carShare.update(dt, player, stranded());
  if (!carShare.car || carShare.told || toastTimer > 0) return;
  carShare.told = true;
  toast(`🚗 Er staat een deelauto in de buurt!<small>Loop naar de rode auto 🚗. Huren kost ${RENT} draken.</small>`, 5);
}

function rentCar() {
  const short = RENT - wallet(progress);
  if (short > 0) {
    sound.beep();
    toast(`🔒 Huren kost ${RENT} draken.<small>Je hebt er nog ${short} nodig. Zoek ze op de kaart!</small>`, 3);
    return;
  }
  loseDragons(progress, RENT);
  tally.count('rentals');
  storeProgress();
  if (parked?.type === 'yacht') { // it waits for you, as when you take the jet ski
    anchored = parked;
    anchored.empty = false;
  }
  parked = carShare.take();
  stepIn();
  player.passenger = !!mission?.passenger;
  toast(`🚗 Gehuurd voor ${RENT} draken!<small>Je hebt nog 🐉 ${walletText(progress)}. Goede reis!</small>`, 3);
}

// ---------- The guitar car and the transformer ----------

/** Rock music in the guitar car, and on every beat the cars around you go aside */
function updateRock(dt) {
  const riding = mode === 'play' && !inside && player?.type === 'guitarcar';
  const disco = mode === 'play' && !!inside && inside === yachtInside && inside.dancing;
  const high = riding && flight.flying && !flight.lifted;
  if (riding || disco) rockSong.prepare();
  if (riding) flyingSong.prepare();
  // In the air it gets rougher, as soon as that song has been loaded
  flyingSong.set(high);
  rockSong.set((riding || disco) && !flyingSong.playing);
  if (mode === 'play' && !inside) rockWaves.update(dt, player, riding && onStreet() && !(frozen > 0));
}

let robotTold = false;
/** From car to robot and back */
function robotButton() {
  sound.unlockAudio();
  if (outside() && player.type === 'yacht') goBelow();
  if (outside() && player.type === 'dragon' && frozen <= 0) breatheFire();
  if (!outside() || player.type !== 'transformer' || frozen > 0) return;
  player.robot = !player.robot;
  leaving = false;
  sound.transform();
  if (!player.robot || robotTold) return;
  robotTold = true;
  toast('🤖 Je bent een robot!<small>Druk op LASER om een boom in brand te schieten. Met AUTO word je weer een auto.</small>', 5);
}

let fireTold = false;
function shootLasers() {
  const shot = player.morph > 0.9 && lasers.shoot(player);
  if (!shot) return;
  sound.laser();
  if (shot === 'fire') treeOnFire();
}

function treeOnFire() {
  tally.count('trees');
  sound.flames();
  if (fireTold) return;
  fireTold = true;
  toast('🔥 De boom staat in brand!<small>Geen zorgen: straks groeit hij gewoon weer aan.</small>', 4);
}

// ---------- The dragon ----------

function breatheFire() {
  if (dragonFire.breathe(player)) sound.fireBreath();
}

function roarButton() {
  sound.unlockAudio();
  if (outside() && player.type === 'yacht') takeJetSki();
  if (!outside() || player.type !== 'dragon' || !rockWaves.roar(player, onStreet())) return;
  player.jaw = 1;
  sound.roar();
  people.ring(player);
}

let dragonTold = false;
function tellAboutDragon() {
  if (dragonTold || player.type !== 'dragon' || toastTimer > 0) return;
  dragonTold = true;
  toast('🐉 Je rijdt op een echte draak!<small>VUUR: steek een boom in brand. BRUL: blaas auto\'s aan de kant. En vliegen kan hij ook!</small>', 6);
}

// ---------- The superyacht ----------

const BOARD_FROM_SKI = 5; // metres from its side

/** From the wheel to the inside */
function goBelow() {
  tally.see('in_yacht');
  player.speed = 0;
  leaving = false;
  goInside({ place: { emoji: '🛥️', name: 'Welkom aan boord!' }, interior: yachtInside, bell: sound.shipBell, hello: 'Kijk maar rond, kapitein! De helikopter op het zonnedek brengt je naar een garage.' });
}

/** Back behind the wheel */
function backToWheel() {
  inside = null;
  rules.reset();
  $('mission-label').textContent = freeLabel();
  sound.shipHorn();
}

/** Off on the jet ski; the yacht waits for you */
function takeJetSki() {
  const ski = player.type === 'yacht' && player.launchJetSki();
  if (!ski) {
    sound.beep();
    toast('🌊 Hier is geen plek voor de jetski!<small>Vaar eerst naar breder water.</small>', 2.5);
    return;
  }
  inside = null;
  leaving = false;
  anchored = player;
  anchored.speed = 0;
  takeOver(ski);
  sound.splash();
  toast('🌊 Jetskiën!<small>Je superjacht wacht hier op je. Vaar er weer naartoe om aan boord te gaan.</small>', 4);
}

/** You are on the yacht again, and so is the jet ski */
function boardAnchored() {
  const yacht = anchored;
  anchored = null;
  parked = null;
  yacht.jetski = true;
  yacht.helicopter = true;
  takeOver(yacht);
  sound.shipBell();
}

function boardFromJetSki() {
  boardAnchored();
  goBelow();
  yachtInside.enterFromJetSki();
}

const OVER_PAD = 18; // metres from the middle of a landing place to go down there

/** With the helicopter from the deck to the nearest garage; the yacht waits for you */
function takeHelicopter() {
  if (player.type !== 'yacht') return;
  inside = null;
  leaving = false;
  anchored = player;
  anchored.speed = 0;
  anchored.helicopter = false;
  flyHome = null;
  routeLine = null;
  const { x, y, angle } = anchored.pad;
  toGarage = garages.nearest(player);
  target = { x: toGarage.spot.x, y: toGarage.spot.y, emoji: '🔧', name: toGarage.name };
  takeOver(new Helicopter(x, y, angle));
  sound.takeOff();
  tally.count('helicopter');
  toast(`🚁 Op naar ${escapeHtml(toGarage.name)}!<small>Volg de gele pijl, en druk daar op LANDEN. Terug naar je jacht vliegen mag ook.</small>`, 5);
}

/** The helicopter goes down at a garage, or on the yacht */
function helicopterAction() {
  if (player.landing) return null;
  const over = ({ x, y }) => Math.hypot(player.x - x, player.y - y) < OVER_PAD;
  const stop = garages.nearest(player);
  if (over(stop.spot)) return { icon: '🛬', label: 'LANDEN', run: () => player.land(stop.spot.x, stop.spot.y, () => outOfHelicopter(stop.spot)) };
  if (player.z < 20 || !anchored || !over(anchored.pad)) return null;
  const { x, y } = anchored.pad;
  return { icon: '🛥️', label: 'AAN BOORD', run: () => player.land(x, y, landOnYacht) };
}

/** At the garage: you get out, and it flies back to the yacht by itself */
function outOfHelicopter(spot) {
  const helicopter = player;
  const side = pavementSpot(spot);
  const { x, y } = garages.at(side) ? side : spot;
  stopGuiding();
  anchored.helicopter = true;
  flyHome = new FlyHome(helicopter, anchored.pad, renderer);
  takeOver(new Person(x, y, Math.atan2(y - spot.y, x - spot.x)));
  sound.touchDown();
}

function landOnYacht() {
  stopGuiding();
  boardAnchored();
  goBelow();
  yachtInside.enterFromHelicopter();
}

const yachtEvents = {
  fly: takeHelicopter,
  sail: backToWheel,
  exit: backToWheel,
  jetski: takeJetSki,
  stairs: () => sound.door(),
  splash: () => sound.splash(),
  kick: () => sound.boing(),
  treat: (icon, name) => {
    tally.count('treats');
    sound.correct();
    toast(`${icon} Mmm… ${name}!`, 2);
  },
  sleep: () => {
    tally.count('naps');
    sound.snore();
  },
  awake: () => {
    sound.chime();
    toast('☀️ Goedemorgen, kapitein!', 2.5);
  },
  film: () => {
    tally.count('films');
    sound.cheer();
    toast('🎬 De film begint!<small>Loop weg als je genoeg gezien hebt.</small>', 3);
  }
};

let yachtTold = false;
function tellAboutYacht() {
  if (yachtTold || player.type !== 'yacht') return;
  yachtTold = true;
  toast('🛥️ Je superjacht ligt in de haven!<small>Vaar maar overal onderdoor: waar het smal is, wordt het jacht zo zacht als een waterballon. Druk op BINNEN om rond te kijken. Met de helikopter op het dek kom je weer bij een garage.</small>', 8);
}

/** The shark truck */
const biteEvents = {
  eaten: (n) => {
    sound.chomp();
    tally.count('eaten');
    progress.quizDragons = (progress.quizDragons || 0) + 1; // every car is worth a dragon
    keeper.keep();
    if (n === 1) toast('🦈 Hap! Die auto is op! +1 🐉<small>De bestuurder sprong er net op tijd uit. Voor elke auto die je opeet krijg je een draak!</small>', 4);
  },
  burp: (n) => {
    storeProgress(); // in the cloud only now and then, not for every car
    setTimeout(sound.burp, 700);
    toast(`😋 Boeeer! Al ${n} auto's opgegeten!`, 2.5);
  }
};

// ---------- Sailing at the scouting ----------

const canSail = () => !sailing && !mission && !sprint && flight.state === 'street' && !player.afloat && jetty.near(player);

let sailTold = false;
let rowTold = false;
let rowTime = 0;

/** Into the lelievlet; your bike or car stays behind on the quay */
function goSailing() {
  if (police.active) toast('😅 De politie is je kwijt!', 3);
  police.reset();
  sound.setSiren(false);
  stopNavigating();
  stopGuiding();
  leaving = false;
  sailing = { walker: player.onFoot ? player : null };
  if (!player.onFoot) {
    parked = player;
    parked.speed = 0;
    parked.empty = true;
  }
  takeOver(jetty.launch());
  sound.shipBell();
  rowTime = 0;
  scoutingTold = true;
  if (sailTold) return;
  sailTold = true;
  toast('⛵ Je zeilt in de lelievlet!<small>Schuif waar je heen wilt. Volg het water naar het noorden: daar kom je op de grote plas!</small>', 6);
}

/** Back at the jetty: on foot, or on what you came with */
function moor() {
  const { walker } = sailing;
  if (walker) {
    walker.speed = 0;
    sailing = null;
    takeOver(walker);
  } else stepIn();
  sound.shipBell();
  toast('⚓ Netjes aangelegd!', 2);
}

/** You steer this now: the boat, or yourself when you get out of it */
function takeOver(next) {
  player = next;
  wasAfloat = player.afloat; // no splash
  const { recharge } = flight;
  flight.reset(player, false);
  flight.recharge = recharge;
  rules.reset();
  $('mission-label').textContent = freeLabel();
}

/** The first time you have to row: why, and what to do about it */
function tellAboutWind(dt) {
  if (rowTold || !sailing) return;
  rowTime = player.rowing && !player.under && player.speed > 1 ? rowTime + dt : 0;
  if (rowTime < 1 || toastTimer > 0) return;
  rowTold = true;
  toast('💨 Wind tegen! Nu moet je roeien.<small>Vaar schuin tegen de wind in, heen en weer: dan bollen de zeilen weer.</small>', 5);
}

let scoutingTold = false;
/** The first time you come past the scouting on a free ride */
function tellAboutScouting() {
  if (scoutingTold || mission || sprint || sailing || toastTimer > 0 || !jetty.near(player, 40)) return;
  scoutingTold = true;
  toast('⛺ Hier is je scouting!<small>Je kunt niet naar binnen, maar de lelievlet ligt klaar aan de steiger. Ga je mee zeilen?</small>', 5);
}

// ---------- Inside a building, and on the athletics track ----------

const outside = () => mode === 'play' && !inside;

function goInside(building) {
  const { place, interior, hello, bell } = building;
  building.told = true;
  if (place.id) tally.see(`in_${place.id}`);
  if (police.active) toast('😅 De politie is je kwijt!', 3);
  else if (hello) toast(`${place.emoji} ${place.name}<small>${hello}</small>`, 5);
  else toastTimer = Math.min(toastTimer, 0.01);
  police.reset();
  sound.setSiren(false);
  bell();
  leaveAlone();
  inside = interior;
  interior.enter();
}

function goOutside() {
  const { door } = inside === gamma.store ? gamma : buildings.find((b) => b.interior === inside);
  inside = null;
  const p = door.step;
  player.x = p.x;
  player.y = p.y;
  player.angle = door.angle;
  player.speed = 0;
  cam.x = p.x;
  cam.y = p.y;
  rules.reset();
  storeProgress();
  $('mission-label').textContent = mission ? missionLabel(mission) : freeLabel();
  tellAboutTheft();
}

/** What a lesson needs: dragons to earn, and getting up when it is over */
const lessonDeps = {
  showDialog,
  tally,
  earn: (n) => {
    progress.quizDragons = (progress.quizDragons || 0) + n;
    keeper.keep();
  },
  done: () => {
    storeProgress();
    hideDialog();
    mode = 'play';
  }
};
const quiz = new Quiz({ ...lessonDeps, sound: { right: sound.correct, wrong: sound.bump, win: sound.fanfare } });
const drums = new DrumLesson($('drums'), { ...lessonDeps, hideDialog });
const theatre = new DramaClub($('theatre'), { ...lessonDeps, hideDialog });
const reading = new Reading($('reading'), { ...lessonDeps, turn: sound.page });

/** In the supermarket: the mission ends when you have paid */
const shopEvents = () => ({
  ...buildingEvents(SUPERMARKET, () => {}),
  found: (item, complete) => {
    sound.correct();
    tally.count('groceries');
    if (complete) toast('🎉 Je hebt alles!<small>Ga naar de kassa om te betalen.</small>', 4);
    else toast(`👍 Je hebt ${item.name}!`, 1.6);
  },
  pay: () => {
    if (mission) {
      finishMission();
      return false;
    }
    lessonDeps.earn(3);
    sound.fanfare();
    toast('💶 Betaald! +3 🐉<small>Je boodschappen worden thuisbezorgd. Bij de balie krijg je een nieuw lijstje.</small>', 4.5);
    return true;
  }
});

/** On the way to the groceries: here is the door */
function tellAboutShop() {
  if (shop.told || !shop.door.near(player, 14)) return;
  shop.told = true;
  toast('🛒 Hier is de supermarkt!<small>Loop naar de deur en druk op NAAR BINNEN.</small>', 4);
}

/** What happens inside a building with lessons; startLesson(room): when you sit down in your own class, or at a reading table */
const insideEvents = (place, startLesson) => ({
  chased: (room) => {
    sound[place.alarm || 'angry']();
    toast(place.chased(room), 2.5);
  },
  caught: (room) => {
    tally.count('teachercaught');
    const lost = loseDragons(progress, TEACHER_FINE);
    storeProgress();
    sound.sad();
    const fine = lost ? ` −${lost} ${lost === 1 ? 'draak' : 'draken'}` : '';
    toast(`😡 ${room?.staff || place.teacher} heeft je te pakken!${fine}<small>${lost ? '' : 'Je hebt geen draken om af te pakken. '}${place.way}</small>`, 4, 'police');
  },
  escaped: () => {
    tally.count('teacherescaped');
    toast(place.escaped, 2);
  },
  welcome: () => {
    sound.chime();
    toast(place.mine, 4);
  },
  lesson: (room) => {
    mode = 'paused';
    // After a moment, so the finger that walked here does not press an answer
    setTimeout(() => mode === 'paused' && inside && startLesson(room), 300);
  },
  stairs: () => sound.door(),
  kick: () => sound.boing(),
  exit: goOutside
});

/** The same, for the buildings with a real floor plan (indoors/building.js) */
const buildingEvents = (place, startLesson) => ({
  ...insideEvents(place, startLesson),
  ...lessonDeps,
  toast,
  sound,
  hold: () => (mode = 'paused'),
  play: rideOn,
  has: (id) => progress.seen.includes(id),
  keep: (id) => {
    tally.see(id);
    keeper.keep();
  }
});

const athletics = new Athletics({
  canvas,
  progress,
  tally,
  sound,
  showDialog,
  hold: () => (mode = 'paused'),
  play: rideOn,
  playing: () => mode === 'play' && inside === athletics,
  earn: (n) => (progress.quizDragons = (progress.quizDragons || 0) + n),
  save: storeProgress,
  exit: () => {
    rideOn();
    goOutside();
  },
  menu: showMenu
});

/** After the mission to a building: you arrive there and go straight in */
function goInsideAfterMission(building, m) {
  start(null, m.vehicle, PLACES[m.to]);
  stepOut();
  if (player.onFoot) goInside(building);
}

/** The first time you ride past a building on a free ride: you can go in */
function tellAboutBuildings() {
  if (mission || sprint || toastTimer > 0) return;
  const building = buildings.find((b) => !b.told && b.door.near(player, 28));
  if (!building) return;
  building.told = true;
  const { emoji, the, gate = 'de deur' } = building.place;
  toast(player.onFoot ? `${emoji} Loop naar ${gate} van ${the} om naar binnen te gaan!`
    : `${emoji} Hier is ${the}!<small>Stap uit en loop naar ${gate}, dan kun je naar binnen.</small>`, 4);
}

function enterGamma() {
  police.reset();
  sound.setSiren(false);
  sound.door();
  leaveAlone();
  tally.see('in_gamma');
  inside = gamma.store;
  gamma.enter(parked);
}

/** From the end of the mission straight into the shop, with the car outside */
function missionToGamma() {
  start(null, 'car', PLACES.gamma);
  stepOut();
  if (player.onFoot) enterGamma();
}

/** What the rocket needs from the game */
const gammaGame = {
  showDialog,
  toast,
  sound,
  pause: () => {
    mode = 'paused';
    sound.setSiren(false);
  },
  play: rideOn,
  exit: goOutside,
  inside: buildingEvents(SUPERMARKET, () => {}),
  best: () => progress.rocketBest || 0,
  reward: (n, metres) => {
    progress.quizDragons = (progress.quizDragons || 0) + n;
    progress.rocketBest = Math.max(progress.rocketBest || 0, metres);
    tally.count('rockets');
    storeProgress();
  }
};

/** Café Het Zonnetje and the Kaarslichtsteeg */
const magicGame = () => ({
  progress,
  canvas,
  tally,
  stage: gamma.stage,
  playing: () => mode === 'play' && inside === magic,
  pause: gammaGame.pause,
  play: rideOn,
  save: storeProgress,
  exit: goOutside
});

/** The buttons for your wand and your broom there */
function magicButton(which) {
  sound.unlockAudio();
  if (mode === 'play' && inside === magic) magic[which]?.run();
}
input.bindHoldButton($('spell-btn'), () => magicButton('wandButton'));
input.bindHoldButton($('broom-btn'), () => magicButton('broomButton'));

/** What stands along the street: your parked vehicle, and the car you can rent */
const standing = () => [parked, carShare.car].filter((v) => v && !v.spec.boat);

/** A parked vehicle for crash.collide: it does not give way to someone walking */
const parkedBody = (v) => ({ ...v.body(renderer), mass: 1e9, move: () => false, push: () => {} });

/** Puts the player on the nearest road, for when you landed somewhere without a way out */
function backToRoad() {
  const hit = map.nearestEdge(player.x, player.y, 600, (e) => e.road.carOK && !e.road.level);
  if (!hit) return;
  player = new Vehicle(player.type, hit.x, hit.y, Math.atan2(hit.dy, hit.dx));
  player.passenger = !!mission?.passenger;
  flight.reset(player, hasWingsOn(player));
  rules.reset();
  cam.x = player.x;
  cam.y = player.y;
  rotation.snap(player);
}

const hasWingsOn = (vehicle) => canFly(progress, vehicle.type);

/** The sounds and messages of flying */
function flightEvent(name) {
  if (name === 'takeoff' || name === 'fall') toastTimer = Math.min(toastTimer, 0.01); // the tip has been followed
  const metres = () => `${Math.ceil(flightLeft(progress))} m`;
  switch (name) {
    case 'takeoff':
      tally.count('flights');
      sound.takeOff();
      if (police.active) toast('🛫 Daar kan de politie niet bij!', 2.5);
      break;
    case 'low':
      sound.beep();
      toast(`⚠️ Nog ${metres()} vliegen!<small>Zoek een mooie plek om te landen.</small>`, 2.5);
      break;
    case 'empty':
      sound.beep();
      toast(`🛬 Je vliegafstand is op!<small>${yourFirst(player)} landt vanzelf.</small>`, 3);
      break;
    case 'roof':
      tally.count('roofs');
      sound.touchDown();
      toast('🏠 Je staat op het dak!<small>Rij er maar eens vanaf…</small>', 2.5);
      break;
    case 'jump':
      sound.boing();
      toast('🤸 Van dak naar dak!', 1.5);
      break;
    case 'lift':
      tally.count('lifts');
      sound.hoist();
      buddy.say('Hup!', 1.5);
      break;
    case 'liftlow':
      sound.beep();
      buddy.say('Bijna moe!', 1.5);
      break;
    case 'liftempty':
      sound.beep();
      toast('🔋 Je maatje is moe!<small>Het zet je op een veilige plek neer.</small>', 2.5);
      break;
    case 'nospot':
      sound.beep();
      toast('🚫 Hier kan je maatje je niet neerzetten!<small>Zoek een plek op het land.</small>', 2);
      break;
    case 'nosky':
      sound.beep();
      toast('🚫 Hier kun je niet opstijgen!<small>Ga eerst onder het dak vandaan.</small>', 2);
      break;
    case 'noroom':
      sound.beep();
      toast('🚫 Hier is geen plek om op te tillen!<small>Rij eerst onder het dak vandaan.</small>', 2);
      break;
    case 'splash':
      sound.splash();
      toast(`💦 Plons!<small>${yourFirst(player)} blijft drijven: vaar naar de kant.</small>`, 3);
      break;
    case 'fall':
      sound.fall();
      break;
    case 'fell':
      sound.boing();
      sound.bump();
      break;
    default:
      sound.touchDown();
  }
  if (!flight.flying) storeProgress(); // landed: what you flew is gone
}

/** Whether the drone comes along on this ride */
const takesBuddy = () => ownsBuddy(progress) && !staysHome();

let zapTold = false; // the explanation about sleeping cameras is only shown once
function buddyEvent() {
  sound.zap();
  if (zapTold) return;
  zapTold = true;
  toast('😴 De flitspaal slaapt!<small>Je dronemaatje heeft hem in slaap gebracht. Hij kan je nu niet flitsen.</small>', 3.5);
}

const missionLabel = (m) => `${m.emoji} ${m.title}`;

/** The label at the top when you are not in a mission or sprint */
function freeLabel() {
  if (navigating) return `${navigating.emoji} ${navigating.name}`;
  if (toGarage) return `🔧 ${toGarage.name}`;
  if (sailing) return '⛵ Zeilen';
  if (player.onFoot) return '🚶 Te voet';
  if (together.active) return together.label(player.type);
  return wordsFor(player).free;
}

/** Asking the drone for the way to an address */
function askAddress() {
  if (!outside() || !buddy.active || mission || sprint || onBoat()) return;
  mode = 'paused';
  sound.setSiren(false);
  addressDialog.open();
  $('dialog-panel').classList.add('top');
  $('dialog').scrollTop = 0;
}

function rideOn() {
  hideDialog();
  mode = 'play';
}

/** Follow the drone to a place */
function navigate(place) {
  rideOn();
  stopGuiding();
  headFor(place);
  sound.chime();
  toast(player.onFoot ? '🚁 Loop maar achter mij aan!' : '🚁 Rij maar achter mij aan!', 2.5);
}

function headFor(place) {
  const p = place.garage ? { x: place.x, y: place.y } : doorstep(map, place, player.onFoot ? 'bike' : travel());
  navigating = place;
  target = { ...p, emoji: place.emoji, name: place.name };
  buddy.guide(target);
  $('mission-label').textContent = freeLabel();
}

function stopNavigating() {
  if (!navigating) return;
  navigating = null;
  target = null;
  routeLine = null;
  buddy.stop();
  $('mission-label').textContent = freeLabel();
}

let flightKept = 0; // metres flown at the last save on this device
/** Flies away part of the bought distance; saved now and then, so a reload does not give it back */
function burnFlight(metres) {
  useFlight(progress, metres);
  if (Math.abs(progress.flightUsed - flightKept) < 50) return;
  flightKept = progress.flightUsed;
  keeper.keep();
}

function briefing(m) {
  const index = MISSIONS.indexOf(m);
  const [vehicleEmoji, tip] = {
    walk: ['🚶', 'Volg de gele lijn op het kaartje. Je loopt de kant op die je schuift.'],
    step: ['🛴', 'Volg de gele lijn op het kaartje. Stop voor rood licht, anders komt de politie!'],
    bike: ['🚲', 'Volg de gele lijn op het kaartje. Stop voor rood licht, anders komt de politie!'],
    scooter: ['🛵', 'Volg de gele lijn op het kaartje. Je scooter is snel: rem op tijd voor rood licht, anders komt de politie!'],
    fatbike: ['🚴', 'Volg de gele lijn op het kaartje, en zing mee! Rem op tijd voor rood licht, anders komt de politie!'],
    car: ['🚗', 'Volg de gele lijn op het kaartje. Let op rode stoplichten en de maximumsnelheid, anders komt de politie!']
  }[m.vehicle];
  showDialog(`
    <div class="big">${m.emoji}</div>
    <h2>Missie ${index + 1}: ${m.title}</h2>
    <p>${m.intro}</p>
    <p>${tip}</p>
    <button class="btn primary" id="go">Start! ${vehicleEmoji}</button>
    <button class="btn small" id="back">Terug</button>
  `, {
    go: () => {
      together.leave();
      start(m, m.vehicle);
    },
    back: showMenu
  });
}

function dutyBriefing(d) {
  const { emoji, tip } = TEAMS[d.team];
  showDialog(`
    <div class="big">${emoji}${d.emoji}</div>
    <h2>${d.title}</h2>
    <p>${d.intro}</p>
    <p>${tip}</p>
    <button class="btn primary" id="go">Start! ${emoji}</button>
    <button class="btn small" id="back">Terug</button>
  `, {
    go: () => {
      together.leave();
      startDuty(d);
    },
    back: showMenu
  });
}

function sprintBriefing(sp) {
  const from = LANDMARKS[sp.from];
  const to = LANDMARKS[sp.to];
  showDialog(`
    <div class="big">🏁</div>
    <h2>${sp.title}</h2>
    <p>Race tegen Snelle ${RIVAL_NAME}! Van ${from.emoji} ${from.name} naar ${to.emoji} ${to.name}.</p>
    <p>Er is geen gele lijn: kijk op het kaartje waar de finish is en zoek zelf de snelste weg.
    ${RIVAL_NAME} stopt voor rood licht${sp.vehicle === 'car' ? ' en houdt zich aan de maximumsnelheid' : ''}. Doe jij dat ook, anders komt de politie!</p>
    <button class="btn primary" id="go">Start! ${sp.vehicle === 'car' ? landCar(progress).emoji : '🚲'}</button>
    <button class="btn small" id="back">Terug</button>
  `, {
    go: () => {
      together.leave();
      startSprint(sp);
    },
    back: showMenu
  });
}

// ---------- Playing ----------

/** Riding freely, on what you chose in the garage; on foot when you have nothing to ride on yet */
function freeRide(from = null) {
  const ride = chosenRide(progress);
  start(null, CARS.includes(ride) ? 'car' : ride.id, from);
}

/** quiet: without the sound and the tips of a new ride */
function start(m, vehicleType, fromPlace = null, quiet = false) {
  hideDialog();
  if (!quiet) sound.unlockAudio();
  mission = m;
  duty = null;
  sprint = null;
  rival = null;
  countdown = 0;
  duo = false;
  parked = null;
  anchored = null;
  flyHome = null;
  leaving = false;
  sailing = null;
  inside = null;
  $('place').classList.add('hidden');
  navigating = null;
  toGarage = null;
  garage = null;
  const street = placePoint(fromPlace || (m ? PLACES[m.from] : PLACES.home), vehicleType);
  const from = vehicleType === 'walk' ? pavementSpot(street) : street;
  // vehicleType is how you travel (walk, step, bike, scooter, fatbike or car); the car is the one you picked in the garage
  const type = { walk: WALK.type, car: (m || fromPlace ? landCar : chosenCar)(progress).type }[vehicleType] || vehicleType;
  player = newPlayer(type, from.x, from.y, Math.atan2(from.dy, from.dx));
  player.passenger = !!m?.passenger;
  if (player.spec.boat) wasAfloat = true; // no splash
  flight.reset(player, hasWingsOn(player));
  buddy.reset(player, takesBuddy());
  cam.x = player.x;
  cam.y = player.y;
  traffic.reset();
  theft.reset();
  carShare.reset();
  rockWaves.reset();
  bites.reset();
  people.reset();
  police.reset();
  rules.reset();
  elapsed = 0;
  penalty = 0;
  frozen = 0;
  routeLine = null;
  routeRequest++;
  routeBusy = false;
  target = null;
  if (m) {
    const to = PLACES[m.to];
    const p = m.shop ? shop.door.step : placePoint(to, vehicleType);
    target = { x: p.x, y: p.y, emoji: m.emoji, name: to.name };
    if (m.shop) {
      shop.interior.newList();
      shop.told = false;
    }
    const route = map.route(player.x, player.y, target.x, target.y, vehicleType);
    routeLine = route?.points || null;
    const length = route?.length ?? Math.hypot(target.x - player.x, target.y - player.y) * 1.4;
    // Time until the bell rings, with a little extra
    par = Math.round(length / PACE[vehicleType] + 25);
    // Face along the route
    if (routeLine) {
      for (let i = 2; i < routeLine.length; i += 2) {
        const dx = routeLine[i] - player.x;
        const dy = routeLine[i + 1] - player.y;
        if (Math.hypot(dx, dy) > 3) {
          player.angle = Math.atan2(dy, dx);
          break;
        }
      }
    }
    $('mission-label').textContent = missionLabel(m);
    $('timer').classList.remove('hidden');
  } else {
    $('mission-label').textContent = freeLabel();
    $('timer').classList.add('hidden');
  }
  rotation.snap(player);
  for (let i = 0; i < 30; i++) traffic.trySpawn(player.x, player.y, 25, 220);
  people.fill(player.x, player.y);
  routeTimer = 3;
  mode = 'play';
  $('hud').classList.remove('hidden');
  if (!quiet) tellAtStart(m);
}

function tellAtStart(m) {
  if (!progress.hintShown) {
    toast('Zet je vinger op het scherm en schuif waar je heen wilt!', 5);
    progress.hintShown = true;
    storeProgress();
  } else if (m) {
    toast(`Op naar ${target.name}!`, 3);
  } else if (player.type === 'yacht' && !yachtTold) {
    tellAboutYacht();
  } else if (isStolen(progress)) {
    toast('🕵️ Je Lamborghini is nog steeds gestolen!<small>De dief rijdt hier rond: kijk op het kaartje. Zet je auto ervoor en pak hem terug!</small>', 5);
  } else if (buddy.active && !localStorage.getItem('goudaracer.droneHint')) {
    localStorage.setItem('goudaracer.droneHint', '1');
    toast('🚁 Je dronemaatje vliegt mee!<small>📍 Vraag de weg naar een adres. 🪝 Laat je optillen, over een sloot of een smal bruggetje.</small>', 6);
  } else if (progress.license && !localStorage.getItem('goudaracer.garageHint')) {
    localStorage.setItem('goudaracer.garageHint', '1');
    toast('🔧 Iets anders rijden?<small>Ga naar een garage! Zoek de 🔧 op het kaartje, of druk op ☰ en laat je de weg wijzen.</small>', 6);
  } else if (flight.canTakeOff && !progress.flightUsed) {
    toast(`🛫 ${yourFirst(player)} kan vliegen!<small>Druk op de groene knop om op te stijgen, en nog een keer om te landen.</small>`, 5);
  }
}

/** On duty for the fire brigade or the police: from the station, in the fire engine or the police car */
function startDuty(d) {
  start(null, 'car', STATIONS[d.team]);
  const place = STATIONS[d.team];
  const { x, y } = map.project(place.lat, place.lon);
  const spot = garageSpot({ x, y }); // with room for a fire engine
  putInVehicle(d.type, spot.x, spot.y, Math.atan2(spot.dy, spot.dx));
  buddy.reset(player, false);
  takeDuty(d);
  duty.next(player);
  routeLine = duty.route;
  faceRoute();
}

function takeDuty(d) {
  mission = d;
  duty = new (d.team === 'fire' ? FireDuty : PoliceDuty)(d, {
    map, world: renderer, traffic, routes, sound, toast, done: finishDuty, failed: failDuty,
    finishedCall: () => tally.count(d.team === 'fire' ? 'fires' : 'crooks')
  });
  $('mission-label').textContent = missionLabel(d);
  $('timer').classList.remove('hidden', 'late');
}

/** Standing along the street: the way round that the yellow line goes. (It fits there both ways) */
function faceRoute() {
  if (routeLine) {
    const ahead = new Path(routeLine).at(12);
    const angle = Math.atan2(ahead.y - player.y, ahead.x - player.x);
    if (Math.cos(angle - player.angle) < 0) player.angle = wrapAngle(player.angle + Math.PI);
  }
  rotation.snap(player);
}

/** Everything of the mission that changes while you play */
function updateDuty(dt) {
  duty.spraying = duty.canSpray && (sprayButton || input.keys.has('e'));
  const { round } = duty;
  duty.update(dt, player);
  if (mode !== 'play') return; // finished, or too late
  target = duty.target;
  if (duty.round !== round) {
    routeLine = duty.route;
    routeTimer = 2;
  }
  if (!target) {
    routeLine = null;
    routeRequest++; // an answer that is still on its way is too late
    routeBusy = false;
  }
}

function endDuty() {
  mode = 'done';
  sound.setSiren(false);
  target = null;
  routeLine = null;
}

function finishDuty(stars) {
  endDuty();
  sound.fanfare();
  const d = duty.def;
  tally.count(`n_${d.id}`);
  const before = dragonCount(progress).total;
  progress.stars[d.id] = Math.max(progress.stars[d.id] || 0, stars);
  progress.quizDragons = (progress.quizDragons || 0) + CALL_REWARD * d.calls.length;
  const earned = dragonCount(progress).total - before;
  storeProgress();
  const next = DUTIES[DUTIES.indexOf(d) + 1];
  showDialog(`
    <div class="big">${starText(stars)}</div>
    <h2>${d.done}</h2>
    <p>${stars === 3 ? 'Supersnel! Sneller kan bijna niet.' : 'Op tijd! Ben je nog sneller, dan krijg je meer sterren.'}</p>
    <p>🐉 Je verdient ${earned} draken!</p>
    ${next ? `<button class="btn primary" id="next">Volgende: ${next.title} ${next.emoji}</button>` : ''}
    <button class="btn small" id="again">Nog een keer</button>
    <button class="btn small" id="menu">Menu</button>
  `, { next: () => dutyBriefing(next), again: () => startDuty(d), menu: showMenu });
}

function failDuty(text) {
  endDuty();
  sound.sad();
  const d = duty.def;
  showDialog(`
    <div class="big">⏰</div>
    <h2>De tijd is op!</h2>
    <p>${text}</p>
    <button class="btn primary" id="again">Nog een keer ${TEAMS[d.team].emoji}</button>
    <button class="btn small" id="menu">Menu</button>
  `, { again: () => startDuty(d), menu: showMenu });
}

/** Starts riding with a friend; the one who joined starts a little behind, so you don't overlap */
function rideTogether() {
  if (mode === 'paused' && together.code === cameBackTo) {
    cameBackTo = null;
    $('hud').classList.remove('hidden');
    rideOn();
    $('mission-label').textContent = freeLabel();
    return;
  }
  freeRide();
  if (together.isHost || player.spec.boat) return;
  const x = player.x - Math.cos(player.angle) * 9;
  const y = player.y - Math.sin(player.angle) * 9;
  if (!player.blocked(renderer, x, y, player.angle)) {
    player.shift(renderer, x - player.x, y - player.y);
    cam.x = x;
    cam.y = y;
  }
}

/** Pulled over too often: the police take you to the station, and you ride on from there */
function toPoliceStation() {
  const p = placePoint(POLICE_STATION, travel());
  const v = parked || player;
  putInVehicle(v.spec.boat || v.spec.hovers ? WALK.type : v.type, p.x, p.y, Math.atan2(p.dy, p.dx));
  mode = 'paused';
  sound.setSiren(false);
  showDialog(stationDialog, { 'station-go': rideOn });
}

/** You are in this vehicle now, at this place, with fresh traffic and people around you */
function putInVehicle(type, x, y, angle) {
  putIn(newPlayer(type, x, y, angle));
}

function putIn(vehicle) {
  player = vehicle;
  parked = null;
  anchored = null;
  flyHome = null;
  leaving = false;
  if (player.spec.boat) wasAfloat = true; // no splash
  sailing = null;
  flight.reset(player, hasWingsOn(player));
  cam.x = player.x;
  cam.y = player.y;
  rotation.snap(player);
  traffic.reset();
  carShare.reset();
  people.reset();
  police.reset();
  rules.reset();
  for (let i = 0; i < 30; i++) traffic.trySpawn(player.x, player.y, 25, 220);
  people.fill(player.x, player.y);
  frozen = 0;
}

/**
 * A race from one landmark to another, without the yellow line: against the rival, or (withFriend) against
 * a friend on another device. Then the host starts at the landmark and the one who joined beside them.
 */
function startSprint(sp, withFriend = false, quiet = false) {
  start(null, sp.vehicle, LANDMARKS[sp.from], quiet);
  sprint = sp;
  duo = withFriend;
  const to = LANDMARKS[sp.to];
  const p = placePoint(to, sp.vehicle);
  target = { x: p.x, y: p.y, emoji: to.emoji, name: to.name };
  const route = map.route(player.x, player.y, target.x, target.y, sp.vehicle);
  const points = route?.points || new Float32Array([player.x, player.y, target.x, target.y]);
  // Face along the route, with the rival beside you (or just behind, when there is no room)
  for (let i = 2; i < points.length; i += 2) {
    if (Math.hypot(points[i] - player.x, points[i + 1] - player.y) > 3) {
      player.angle = Math.atan2(points[i + 1] - player.y, points[i] - player.x);
      break;
    }
  }
  const c = Math.cos(player.angle);
  const s = Math.sin(player.angle);
  let rx = player.x;
  let ry = player.y;
  const beside = player.spec.width + 1.2;
  for (const [d, side] of [[0, -beside], [0, beside], [-2, -beside], [-2, beside], [-7, 0], [-10, 0]]) {
    const x = player.x + c * d - s * side;
    const y = player.y + s * d + c * side;
    if (!player.blocked(renderer, x, y, player.angle)) {
      rx = x;
      ry = y;
      break;
    }
  }
  if (duo) {
    if (!together.isHost) {
      player.shift(renderer, rx - player.x, ry - player.y);
      cam.x = rx;
      cam.y = ry;
    }
    playerLeft = route?.length ?? Math.hypot(target.x - player.x, target.y - player.y);
    raceGo = performance.now() + 3500;
    lights.time = 0; // the same traffic lights on both devices
  } else {
    rival = new Rival(map, renderer, lights, player.type, rx, ry, player.angle, points, progress.rivalSkill);
    playerLeft = rival.path.length;
  }
  rivalTime = null;
  leftTimer = 0;
  leftBusy = false;
  leading = true;
  countdown = 3.5;
  frozen = 3.5;
  rotation.snap(player);
  $('mission-label').textContent = `🏁 ${sp.title}`;
  $('timer').classList.remove('hidden', 'late');
  $('place').classList.remove('hidden');
  toast(`🏁 Op naar ${to.emoji} ${to.name}!<small>Klaar voor de start…</small>`, 1.4);
}

/** Is the player at the target? Flying over it does not count */
function arrived() {
  if (Math.hypot(player.x - target.x, player.y - target.y) >= ARRIVE_DIST) return false;
  if (!flight.flying) return true;
  if (toastTimer <= 0) toast('🛬 Land hier om te finishen!', 1.5);
  return false;
}

function updateSprint(dt) {
  if (countdown > 0) {
    const before = Math.ceil(countdown - 0.5);
    // Against a friend the clock is real time from GO, so pausing does not stop it
    countdown = duo ? (raceGo - performance.now()) / 1000 : countdown - dt;
    if (duo) frozen = Math.max(frozen, countdown);
    const now = Math.ceil(countdown - 0.5);
    if (now !== before && now >= 1 && now <= 3) {
      sound.beep();
      toast(`<span style="font-size:2em">${now}</span>`, 0.9);
    } else if (countdown <= 0) {
      sound.beep(true);
      toast('<span style="font-size:2em">GO! 🏁</span>', 1);
    }
    return;
  }
  elapsed = duo ? (performance.now() - raceGo) / 1000 : elapsed + dt;
  // How far the player still has to go, found in the route worker now and then
  leftTimer -= dt;
  if (leftTimer <= 0 && !leftBusy) {
    leftTimer = 1;
    leftBusy = true;
    routes.request(player.x, player.y, target.x, target.y, sprint.vehicle, player.level).then((route) => {
      leftBusy = false;
      if (route && sprint) playerLeft = route.length;
    });
  }
  if (duo) {
    const otherLeft = together.otherLeft();
    if (together.otherFinished()) leading = false;
    else if (otherLeft !== null && leading && otherLeft - playerLeft < -6) leading = false;
    else if (otherLeft !== null && !leading && otherLeft - playerLeft > 6) leading = true;
    if (arrived()) finishDuo();
    return;
  }
  const gap = rival.remaining - playerLeft; // metres the player is ahead
  rival.update(dt, gap, player);
  const hit = onStreet() && collide(player.body(renderer), rival.v.body(renderer));
  if (hit && hit.impact > 2.5) sound.bump();
  if (leading && gap < -6) leading = false;
  else if (!leading && gap > 6) leading = true;
  if (rival.finished && rivalTime === null) {
    rivalTime = elapsed;
    leading = false;
    toast(`😮 ${RIVAL_NAME} is al bij de finish!<small>Rij snel door, dan haal je nog sterren.</small>`, 3);
  }
  if (arrived()) finishSprint();
}

/** At the finish of a race against a friend: the room compares both times */
function finishDuo() {
  mode = 'done';
  sound.setSiren(false);
  police.reset();
  sound.fanfare();
  tally.count('duoraces');
  if (!together.otherFinished()) tally.count('duowins');
  storeProgress();
  together.finish(elapsed);
}

function finishSprint() {
  mode = 'done';
  sound.setSiren(false);
  police.reset();
  sound.fanfare();
  const sp = sprint;
  const won = rivalTime === null;
  const behind = won ? 0 : elapsed - rivalTime;
  // For Sem's next race: how much this one was won by, in seconds (roughly, when Sem was still driving)
  const margin = won ? rival.remaining / (rival.v.spec.maxSpeed * 0.5) : behind;
  progress.rivalSkill = nextSkill(progress.rivalSkill, won, margin);
  const stars = sprintStars(won, behind);
  const before = dragonCount(progress).total;
  tally.count(`n_${sp.id}`);
  if (won) tally.count(`won_${sp.id}`);
  tally.time(sp.id, elapsed);
  progress.stars[sp.id] = Math.max(progress.stars[sp.id] || 0, stars);
  const earned = dragonCount(progress).total - before;
  storeProgress();
  const index = SPRINTS.indexOf(sp);
  const next = SPRINTS[index + 1];
  const handlers = { menu: showMenu, again: () => startSprint(sp) };
  let nextButton = '';
  if (next && canSprint(next)) {
    nextButton = `<button class="btn primary" id="next">Volgende sprint: ${next.title} 🏁</button>`;
    handlers.next = () => sprintBriefing(next);
  }
  const left = Math.round(rival.remaining / 10) * 10;
  showDialog(`
    <div class="big">${won ? '🏆' : '🥈'} ${starText(stars)}</div>
    <h2>${won ? `Gewonnen! Je was sneller dan ${RIVAL_NAME}!` : behind < 10 ? `Net niet! ${RIVAL_NAME} was er ${Math.max(1, Math.round(behind))} s eerder.` : `${RIVAL_NAME} was er eerder. Probeer het nog eens!`}</h2>
    <p>Jouw tijd: ${formatTime(elapsed)}${won && left > 0 ? `<br>${RIVAL_NAME} moest nog ${left} m.` : ''}</p>
    ${earned ? `<p>🐉 Je verdient ${earned} ${earned === 1 ? 'draak' : 'draken'} voor je sterren!</p>` : ''}
    ${nextButton}
    <button class="btn small" id="again">Nog een keer</button>
    <button class="btn small" id="menu">Menu</button>
  `, handlers);
}

function finishMission() {
  mode = 'done';
  sound.setSiren(false);
  police.reset();
  sound.fanfare();
  const total = elapsed + penalty;
  const stars = starsFor(total, par);
  const m = mission;
  const before = dragonCount(progress).total;
  const reward = !!m.reward && !ownsCar(progress, m.reward);
  tally.count(`n_${m.id}`);
  tally.time(m.id, total);
  progress.stars[m.id] = Math.max(progress.stars[m.id] || 0, stars);
  const earned = dragonCount(progress).total - before;
  const index = MISSIONS.indexOf(m);
  const earnedLicense = !progress.license && hasLicenseMissions(progress);
  if (earnedLicense) progress.license = true;
  if (reward && !progress.license) chooseRide(progress, m.reward); // it stands ready
  storeProgress();
  const next = MISSIONS[index + 1];
  const late = total > par;
  const handlers = {
    menu: showMenu,
    again: () => start(m, m.vehicle),
    sail: () => {
      start(null, m.vehicle, PLACES.scouting);
      goSailing();
      cam.x = player.x;
      cam.y = player.y;
    }
  };
  let nextButton = '';
  if (earnedLicense) {
    nextButton = '<button class="btn primary" id="license">Bekijk je beloning! 🎁</button>';
    handlers.license = showLicense;
  } else if (reward) {
    nextButton = '<button class="btn primary" id="reward">Bekijk je beloning! 🎁</button>';
    handlers.reward = () => showReward(m);
  } else if (next) {
    nextButton = `<button class="btn primary" id="next">Volgende missie: ${next.title} ${next.emoji}</button>`;
    handlers.next = () => briefing(next);
  } else if (!next) {
    const building = buildings.find((b) => b.mission === m.id);
    if (building) handlers.enter = () => goInsideAfterMission(building, m);
    nextButton = `${building ? `<button class="btn primary" id="enter">${building.join}</button>` : ''}<p>Je hebt alle missies gedaan! Er komen nog meer aan… 🧀</p>`;
  }
  let buildButton = '';
  if (m.id === 'gamma') {
    buildButton = '<button class="btn primary" id="build">Naar binnen: bouw een raket! 🚀</button>';
    handlers.build = missionToGamma;
  }
  showDialog(`
    <div class="big">${starText(stars)}</div>
    <h2>${m.done}</h2>
    <p>Tijd: ${formatTime(total)}${penalty ? ` (waarvan ${penalty} s straftijd)` : ''}<br>
    ${late ? 'Net te laat… probeer het nog eens voor 3 sterren!' : 'Precies op tijd!'}</p>
    ${earned ? `<p>🐉 Je verdient ${earned} ${earned === 1 ? 'draak' : 'draken'} voor je sterren!</p>` : ''}
    ${buildButton}
    ${nextButton}
    ${m.to === 'scouting' ? '<button class="btn small" id="sail">Zeilen in de lelievlet! ⛵</button>' : ''}
    <button class="btn small" id="again">Nog een keer</button>
    <button class="btn small" id="menu">Menu</button>
  `, handlers);
}

/** The step, bike, scooter or fatbike you earned with a mission */
function showReward(m) {
  const next = MISSIONS[MISSIONS.indexOf(m) + 1];
  const [ride, text] = {
    step: [STEP, 'Nu hoef je niet meer te lopen: je step gaat wel 18 kilometer per uur!'],
    bike: [BIKE, 'Je fiets is nog veel sneller dan je step. Nu kun je ook sprints doen tegen Snelle Sem!'],
    scooter: [SCOOTER, 'Vroem! Je scooter gaat wel 45 kilometer per uur. Toeteren kan ook!'],
    fatbike: [FATBIKE, 'Dikke banden en wel 50 kilometer per uur! En zodra je rijdt, klinkt er een liedje. Zing je mee? 🎵']
  }[m.reward];
  sound.fanfare();
  showDialog(`
    <div class="big">${ride.emoji}🎉</div>
    <h2>Je hebt een ${ride.name.toLowerCase()} verdiend!</h2>
    <p>${text}</p>
    <button class="btn primary" id="next">Volgende missie: ${next.title} ${next.emoji}</button>
    <button class="btn small" id="ride">${ride.free} ${ride.emoji}</button>
    <button class="btn small" id="menu">Menu</button>
  `, {
    next: () => briefing(next),
    ride: () => {
      chooseRide(progress, ride.id);
      storeProgress();
      freeRide(PLACES[m.to]);
    },
    menu: showMenu
  });
}

function showLicense() {
  const firstCar = MISSIONS.find((m) => m.vehicle === 'car');
  progress.licenseShown = true;
  progress.ride = 'car'; // it stands ready
  storeProgress();
  sound.fanfare();
  showDialog(`
    <div class="big">🪪🚗</div>
    <h2>Je hebt je rijbewijs, en de kaasauto is van jou!</h2>
    <p>Goed gedaan! Je hebt alle missies tot en met scouting gehaald. Nu mag je in de kaasauto door Gouda rijden.
    Let op de maximumsnelheid en blijf van het fietspad af!</p>
    <button class="btn primary" id="first">Eerste automissie: ${firstCar.title} ${firstCar.emoji}</button>
    <button class="btn small" id="drive">Vrij rijden in de kaasauto 🧀🚗</button>
    <button class="btn small" id="menu">Menu</button>
  `, { first: () => briefing(firstCar), drive: () => freeRide(), menu: showMenu });
}

function pause() {
  if (mode !== 'play') return;
  if (inside === athletics) {
    athletics.pause();
    return;
  }
  mode = 'paused';
  sound.setSiren(false);
  showDialog(`
    <h2>Pauze</h2>
    <button class="btn primary" id="resume">Verder ▶</button>
    ${duo ? '' : '<button class="btn small" id="restart">Opnieuw beginnen</button>'}
    ${duty ? '<button class="btn small" id="to-road">🆘 Zet me terug op de weg</button>' : ''}
    ${flight.winged && !inside ? `<button class="btn small" id="flight">🛫 Vliegafstand kopen (nog ${Math.ceil(flightLeft(progress))} m)</button>` : ''}
    ${player.type === 'yacht' ? '<button class="btn small" id="to-helicopter">🚁 Vlieg met de helikopter naar een garage</button>' : ''}
    ${mission || sprint || inside || onBoat() || !progress.license ? '' : `<button class="btn small" id="to-garage">${toGarage ? '🔧 Stop met de weg wijzen' : '🔧 Wijs de weg naar een garage'}</button>`}
    ${parked ? `<button class="btn small" id="to-vehicle">${wordsFor(parked).emoji} Terug naar ${wordsFor(parked).your}</button>` : ''}
    <button class="btn small" id="menu">${duo ? 'Stoppen met racen' : 'Menu'}</button>
  `, {
    resume: () => {
      hideDialog();
      mode = 'play';
    },
    'to-road': () => {
      backToRoad();
      faceRoute();
      rideOn();
    },
    'to-helicopter': () => {
      rideOn();
      takeHelicopter();
    },
    'to-garage': () => {
      rideOn();
      if (toGarage) stopGuiding();
      else guideToGarage();
    },
    'to-vehicle': () => {
      inside = null;
      stepIn();
      cam.x = player.x;
      cam.y = player.y;
      hideDialog();
      mode = 'play';
    },
    // A race against a friend cannot start again on your own
    ...(duo ? {} : { restart: () => (duty ? startDuty(duty.def) : sprint ? startSprint(sprint) : mission ? start(mission, mission.vehicle) : freeRide()) }),
    flight: () => showFlightShop(),
    menu: showMenu
  });
}

$('menu-btn').addEventListener('click', pause);
// Fullscreen where the browser allows it (not on iPhone, nor when started from the home screen).
// A click listener: iPad Safari accepts the fullscreen request from it.
if (fullscreenEnabled()) {
  const fsBtn = $('fullscreen-btn');
  fsBtn.classList.remove('hidden');
  fsBtn.addEventListener('click', (e) => {
    e.currentTarget.blur(); // so the space bar brakes instead of pressing this button again
    toggleFullscreen();
  });
}
function showRotation() {
  $('view-btn').classList.toggle('on', rotation.enabled);
}
$('view-btn').addEventListener('click', (e) => {
  e.currentTarget.blur(); // so the space bar brakes instead of pressing this button again
  const on = rotation.toggle();
  showRotation();
  toast(on ? '🧭 De kaart draait mee!<small>Na een bocht draait hij rustig met je mee.</small>' : '🧭 Noorden boven<small>De kaart staat weer stil.</small>', 2.5);
});
showRotation();
// The bell, the brake, backing up and asking for an address are together in a folder
const folder = new ButtonFolder(input, $('folder-btn'), $('folder-panel'));
input.bindHoldButton($('brake-btn'), () => {
  input.brakeButton = true;
}, () => {
  input.brakeButton = false;
});
input.bindHoldButton($('reverse-btn'), () => {
  input.reverseButton = true;
}, () => {
  input.reverseButton = false;
});
/** Take off or land. Without flight distance: the shop, after a moment so the same tap does not press a button in it */
function flyButton() {
  sound.unlockAudio();
  if (!outside() || frozen > 0 || flight.toggle()) return;
  setTimeout(() => mode === 'play' && showFlightShop(), 350);
}
input.bindHoldButton($('fly-btn'), flyButton);
/** Get out of your vehicle, or in again */
function stepButton() {
  sound.unlockAudio();
  if (mode === 'play' && frozen <= 0) stepAction()?.run();
}
input.bindHoldButton($('step-btn'), stepButton);
input.bindHoldButton($('garage-btn'), garageButton);
let sprayButton = false; // held: the water cannon of the fire engine
input.bindHoldButton($('spray-btn'), () => {
  sound.unlockAudio();
  sprayButton = true;
}, () => (sprayButton = false));
input.bindHoldButton($('robot-btn'), robotButton);
input.bindHoldButton($('roar-btn'), roarButton);
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'e' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.target.closest?.('input, textarea')) stepButton();
});
/** The drone picks you up, or puts you down */
function liftButton() {
  sound.unlockAudio();
  if (outside() && frozen <= 0 && buddy.active && !onBoat()) flight.toggleLift();
}
input.bindHoldButton($('lift-btn'), liftButton);
// After a moment, so the same tap does not press a button in the dialog
input.bindHoldButton($('nav-btn'), () => {
  sound.unlockAudio();
  setTimeout(askAddress, 350);
}, () => folder.close());
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.target.closest?.('input, textarea')) return;
  const key = e.key.toLowerCase();
  if (key === 'f') flyButton();
  else if (key === 'r') robotButton();
  else if (key === 'b') roarButton();
  else if (key === 'g') garageButton();
  else if (key === 'l') liftButton();
  else if (key === 't') magicButton('wandButton');
  else if (key === 'v') magicButton('broomButton');
  else if (key === 'n') {
    e.preventDefault(); // no "n" in the address
    askAddress();
  }
});
input.bindHoldButton($('bell-btn'), () => {
  sound.unlockAudio();
  if (duty) {
    duty.siren = !duty.siren;
    return;
  }
  if (player?.onFoot) {
    sound.hello();
    if (mode === 'play') tally.count('greeted', people.greet(player));
    return;
  }
  if (player?.type === 'dragon') {
    roarButton();
    return;
  }
  if (player && hasBell(player)) sound.bell();
  else if (sailing) sound.shipBell();
  else if (player?.afloat) sound.shipHorn();
  else sound.horn();
  if (mode === 'play') sailing ? people.greet(player) : people.ring(player);
});
canvas.addEventListener('pointerdown', () => sound.unlockAudio());

// ---------- Update ----------

/** Is the player down among the traffic, and not up in the air, on a roof or on the water? */
const onStreet = () => player.z < 2 && !player.afloat && !player.spec.hovers;

function playerObstacles() {
  const list = [];
  const add = ({ x, y, level, angle, spec }, room = 0) => list.push({ x, y, level, angle, length: spec.length, halfWidth: spec.width / 2 + room });
  if (onStreet()) add(player, 0.3);
  for (const v of standing()) add(v);
  for (const u of police.units) add({ ...u, angle: undefined }); // cars wait for the police, whichever way they face
  if (mode === 'play') for (const v of together.onStreet) add(v);
  for (const v of duty?.vehicles || []) add(v);
  if (rival) add(rival.v);
  return list;
}

/** Everything that drives, for the people to jump away from */
function movers() {
  const list = [];
  const add = ({ x, y, level }, angle, speed, slideX, slideY, length, width) => list.push({
    x, y, level, vx: Math.cos(angle) * speed + slideX, vy: Math.sin(angle) * speed + slideY, length, halfWidth: width / 2
  });
  const drives = (v) => add(v, v.angle, v.speed, v.slideX, v.slideY, v.spec.length, v.spec.width);
  for (const v of standing()) add(v, v.angle, 0, 0, 0, v.spec.length, v.spec.width);
  if (onStreet() && !player.onFoot) drives(player);
  police.units.forEach(drives);
  (duty?.vehicles || []).forEach(drives);
  if (rival) drives(rival.v);
  for (const c of traffic.cars) add(c, c.ba, c.speed, c.kvx, c.kvy, c.length, c.width);
  return list;
}

function collideWithTraffic(v) {
  for (const car of traffic.cars) {
    if (Math.abs(car.x - v.x) > 11 || Math.abs(car.y - v.y) > 11 || !renderer.meets(v, car)) continue;
    // The monster truck drives right over cars and vans (not buses); slowly, it pushes them aside
    if (v.spec.crushes && car.type !== 'bus' && Math.abs(v.speed) > 3) {
      if (touching(v.body(renderer), traffic.body(car)) && traffic.squash(car)) {
        if (v === player) tally.count('squashed');
        v.bounce = 0.5;
        v.speed *= 0.85;
        sound.boing();
      }
      if (car.squash > 0) continue;
    }
    const hit = collide(v.body(renderer), traffic.body(car));
    if (hit && hit.impact > 2.5) sound.bump();
  }
}

function update(dt) {
  time += dt;
  lights.update(dt);
  cameras.update(dt);
  if (toastTimer > 0) {
    toastTimer -= dt;
    $('toast').classList.toggle('hidden', toastTimer <= 0);
  }

  if (mode === 'play' || mode === 'paused') together.update(dt, player, renderer, sprint ? playerLeft : 0, mode === 'paused' || !!inside);
  if (mode !== 'play') {
    if (mode === 'paused' && inside) tally.play(dt); // a lesson or a match
    // The town keeps living behind the menus
    if (mode !== 'paused') {
      traffic.update(dt, player, playerObstacles());
      people.update(dt, player, movers());
    }
    return;
  }

  // Rooms count only in buildings with an id of their own, not on the yacht
  tally.update(dt, player, inside, inside?.room && inside.building ? { building: inside.building, name: inside.room.name } : null);
  if (inside) {
    inside.update(dt, input.walk());
    return;
  }

  if (frozen > 0) {
    frozen -= dt;
    flight.update(dt, { brake: true });
  } else {
    const ctrl = player.onFoot ? { ...input.walk(rotation.angle), speedFactor: STROLL } : input.control(rotation.angle);
    if (player.robot) ctrl.speedFactor = ROBOT_PACE;
    flight.update(dt, leaving || duty?.busy ? { brake: true } : ctrl);
    if (leaving && flight.state !== 'street') leaving = false;
    else if (leaving && Math.abs(player.speed) < 0.5) stepOut();
  }
  updateSailing(dt);
  if (player.type === 'transformer') morph(player, dt);
  lasers.update(dt);
  dragonFire.update(dt, player);
  buddy.update(dt, player, flight);
  bites.update(dt, player, player.type === 'sharktruck' && onStreet());
  if (player.bumped === 0) sound.bump();
  if (onStreet()) collideWithTraffic(player);
  if (together.bump(player, renderer) > 2.5) sound.bump();
  // The other player does not see your traffic: it goes aside for them
  for (const v of together.onStreet) {
    for (const car of traffic.cars) {
      if (Math.abs(car.x - v.x) > 12 || Math.abs(car.y - v.y) > 12 || !renderer.meets(v, car)) continue;
      collide({ ...v.body(renderer), move: () => false, push: () => {} }, traffic.body(car));
    }
  }
  for (const v of standing()) if (renderer.meets(player, v)) collide(player.body(renderer), parkedBody(v));
  for (const yacht of [parked, anchored]) yacht?.settle?.(dt); // a soft hull wobbles on
  if (flyHome && !flyHome.update(dt)) flyHome = null;
  // The police weave through traffic (no collisions with computer cars), so a queue never stops them
  for (const u of onStreet() ? police.units : []) {
    const hit = renderer.meets(player, u) && collide(player.body(renderer), u.body(renderer));
    if (hit && hit.impact > 2.5) sound.bump();
  }
  traffic.update(dt, player, playerObstacles());
  people.update(dt, player, movers());
  updateTheft(dt);
  updateCarShare(dt);

  // No traffic rules in the air, on roofs or on the water
  if (flight.state !== 'street' || player.afloat) rules.leaveRoad();
  else if (player.onFoot || player.spec.wild || duty) rules.walk(player); // on duty, with the siren on, there are no rules
  const offence = !duty && flight.state === 'street' && !player.onFoot && !player.afloat && !player.spec.wild ? rules.update(dt, player) : null;
  if (offence) {
    tally.count('offences');
    police.offence(player);
    sound.whistle();
    toast(offenceMessage(offence, rules), 3.5, 'police');
  }
  const chase = police.update(dt, player);
  if (chase === 'caught') tally.count('busted');
  else if (chase === 'escaped') tally.count('shaken');
  if (chase === 'caught' && sprint) {
    // In a sprint (against Sem or a friend): no penalty seconds, you have to wait while the others ride on
    sound.whistle();
    frozen = CAUGHT_WAIT;
    toast(`🚓 Aangehouden!<small>Je moet ${CAUGHT_WAIT} seconden wachten. Let goed op de verkeersregels!</small>`, 4, 'police');
  } else if (chase === 'caught') {
    sound.whistle();
    frozen = 2.5;
    if (mission) penalty += CAUGHT_PENALTY;
    if (!mission && !sprint && !together.active) {
      if (strikes.caught()) toPoliceStation();
      else toast(strikes.warning(), 4, 'police');
    } else {
      toast(`🚓 Aangehouden!<small>${mission ? `Je krijgt ${CAUGHT_PENALTY} seconden straftijd.` : 'Je krijgt een waarschuwing.'} Let goed op de verkeersregels!</small>`, 4, 'police');
    }
  } else if (chase === 'escaped') {
    toast('😅 De politie is je kwijt!', 3);
  }
  if (duty) updateDuty(dt);
  sound.setSiren(police.active || (mode === 'play' && !!duty?.siren));
  if (mission?.shop) tellAboutShop();
  tellAboutBuildings();
  tellAboutScouting();
  tellAboutDragon();
  tellAboutWind(dt);
  updateGarage();
  if (!mission && !sprint && toastTimer <= 0) gamma.tell(player);
  const narrow = onStreet() && tooNarrow.update(dt, player);
  if (narrow) toast(`🚲 ${narrow.name} is te smal voor ${wordsFor(player).your}!<small>Met de fiets of te voet kun je er wel ${narrow.over}.</small>`, 3.5);

  const found = dragons.update(dt, player);
  if (found) {
    const kind = KINDS[found.kind];
    sound.chime();
    storeProgress();
    const first = progress.dragons.length === 1 && timesCaught(progress, found.id) === 1;
    toast(`🐉 Een ${kind.name} draak! +${kind.value}<small>${first
      ? 'Overal in Gouda zijn draken verstopt: kijk op het kaartje naar de gekleurde stipjes. Met draken koop je auto\'s in de garage!'
      : `Je hebt nu ${walletText(progress)} draken.`}</small>`, first ? 5 : 2.5);
  }

  if (treasure.update(dt, player)) {
    sound.fanfare();
    storeProgress();
    toast('🥚 Het geheime drakenei!<small>Je hebt nu oneindig veel draken! Koop wat je wilt in de garage.</small>', 6);
  }

  if (sprint) updateSprint(dt);

  if (navigating) {
    routeLine = flight.state === 'air' ? null : buddy.line;
    if (arrived()) {
      const { name, garage: atGarage } = navigating;
      tally.count('addresses');
      stopNavigating();
      sound.fanfare();
      buddy.say('We zijn er!', 4);
      toast(`🎉 We zijn er!<small>${name.replace(/[&<>"]/g, '')}${atGarage ? '. Druk op GARAGE om naar binnen te gaan.' : ''}</small>`, 4);
    }
  }

  if (mission) elapsed += dt;
  if ((mission && target) || (toGarage && !player.spec.hovers)) {
    // Keep the yellow line up to date; the route is found in a worker thread, so this never stutters
    routeTimer -= dt;
    if (routeTimer <= 0 && !routeBusy) {
      routeTimer = 2;
      routeBusy = true;
      const request = ++routeRequest;
      routes.request(player.x, player.y, target.x, target.y, mission ? mission.vehicle : player.onFoot ? 'bike' : travel(), player.level).then((route) => {
        if (request !== routeRequest) return;
        routeBusy = false;
        if (route && mode === 'play') routeLine = route.points;
      });
    }
    if (mission && !duty && !mission.shop && arrived()) finishMission();
  }
}

// ---------- Drawing ----------

function viewScale() {
  // Pixels per metre. Small screens show a smaller part of town, so that roads and cars are not tiny
  const base = Math.max(8, Math.min(14, Math.min(width, height) / 40));
  return base * cam.zoom;
}

function drawTarget() {
  if (!target || duty?.crook) return; // a crook has a ring of its own
  const pulse = 1 + Math.sin(time * 4) * 0.15;
  ctx.beginPath();
  ctx.arc(target.x, target.y, 7 * pulse, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 214, 0, 0.3)';
  ctx.fill();
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = '#ffd600';
  ctx.stroke();
  ctx.font = '7px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Keep the emoji upright when the map is turned
  ctx.save();
  ctx.translate(target.x, target.y);
  ctx.rotate(-rotation.angle);
  ctx.fillText(target.emoji, 0, -1 - Math.abs(Math.sin(time * 3)) * 2);
  ctx.restore();
}

/** Adds the parts of the route line inside the box to the current path */
function traceRouteIn(minX, minY, maxX, maxY, toScreen = (x, y) => [x, y]) {
  let pen = false;
  for (let i = 0; i < routeLine.length - 2; i += 2) {
    const x0 = routeLine[i];
    const y0 = routeLine[i + 1];
    const x1 = routeLine[i + 2];
    const y1 = routeLine[i + 3];
    if (Math.max(x0, x1) < minX || Math.min(x0, x1) > maxX || Math.max(y0, y1) < minY || Math.min(y0, y1) > maxY) {
      pen = false;
      continue;
    }
    if (!pen) ctx.moveTo(...toScreen(x0, y0));
    ctx.lineTo(...toScreen(x1, y1));
    pen = true;
  }
}

function drawRouteOnRoad(view) {
  if (!routeLine || navigating) return; // with the drone you follow the drone
  ctx.beginPath();
  traceRouteIn(view.minX - 5, view.minY - 5, view.maxX + 5, view.maxY + 5);
  ctx.strokeStyle = 'rgba(255, 214, 0, 0.35)';
  ctx.lineWidth = 0.9;
  ctx.setLineDash([2, 2]);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Drawn in HUD units: the context is scaled by `ui` */
function drawTargetArrow(scale) {
  if (target && !(navigating && !flight.flying)) drawArrowTo(target, scale); // on the road you follow the drone
  if (carShare.car) drawArrowTo({ x: carShare.car.x, y: carShare.car.y, emoji: '🚗' }, scale);
}

/** An arrow at the edge of the screen to a place ({ x, y, emoji }) that is not in view */
function drawArrowTo(to, scale) {
  const [px, py] = rotation.toScreen(to.x, to.y, width, height, cam, scale);
  const sx = px / ui;
  const sy = py / ui;
  const w = width / ui;
  const h = height / ui;
  const margin = 70;
  if (sx > margin && sx < w - margin && sy > margin && sy < h - margin) return;
  const a = Math.atan2(sy - h / 2, sx - w / 2);
  const rx = w / 2 - margin;
  const ry = h / 2 - margin;
  const k = Math.min(rx / Math.abs(Math.cos(a) || 1e-6), ry / Math.abs(Math.sin(a) || 1e-6));
  const x = w / 2 + Math.cos(a) * k;
  const y = h / 2 + Math.sin(a) * k;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(-14, -20);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-14, 20);
  ctx.closePath();
  ctx.fillStyle = '#ffd600';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#3a2304';
  ctx.stroke();
  ctx.restore();
  const dist = Math.hypot(to.x - player.x, to.y - player.y);
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  const label = `${to.emoji} ${dist > 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist / 10) * 10 + ' m'}`;
  const lx = x - Math.cos(a) * 46;
  const ly = y - Math.sin(a) * 46;
  ctx.strokeText(label, lx, ly);
  ctx.fillStyle = '#fff';
  ctx.fillText(label, lx, ly);
}

/** Drawn in HUD units: the context is scaled by `ui` */
function drawMinimap() {
  const cx = width / ui - MINI_RADIUS - 14;
  const cy = MINI_RADIUS + 14;
  const b = map.bounds;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, MINI_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = '#2d4f2a';
  ctx.fill();
  ctx.clip();
  // The minimap turns along with the big map
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation.angle);
  ctx.drawImage(minimap, -(player.x - b.minX) * MINI_SCALE, -(player.y - b.minY) * MINI_SCALE);
  ctx.restore();
  const rc = Math.cos(rotation.angle);
  const rs = Math.sin(rotation.angle);
  const toMini = (x, y) => {
    const dx = (x - player.x) * MINI_SCALE;
    const dy = (y - player.y) * MINI_SCALE;
    return [cx + dx * rc - dy * rs, cy + dx * rs + dy * rc];
  };
  if (routeLine) {
    ctx.beginPath();
    const r = MINI_RADIUS / MINI_SCALE + 20;
    traceRouteIn(player.x - r, player.y - r, player.x + r, player.y + r, toMini);
    ctx.strokeStyle = '#ffd600';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  dragons.drawOnMinimap(ctx, toMini, cx, cy, MINI_RADIUS, time);
  if (!mission && !sprint) jetty.drawOnMinimap(ctx, toMini, cx, cy, MINI_RADIUS, !!sailing);
  if (!mission && !sprint) garages.drawOnMinimap(ctx, toMini, cx, cy, MINI_RADIUS, player, progress.license && !target);
  if (target) {
    const [x, y] = toMini(target.x, target.y);
    ctx.font = '20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const edge = MINI_RADIUS - 12;
    const d = Math.hypot(x - cx, y - cy);
    const k = d > edge ? edge / d : 1;
    ctx.fillText(target.emoji, cx + (x - cx) * k, cy + (y - cy) * k);
  }
  if (rival) {
    // The rival as a green dot, at the edge when out of range
    const [x, y] = toMini(rival.v.x, rival.v.y);
    const edge = MINI_RADIUS - 8;
    const d = Math.hypot(x - cx, y - cy);
    const k = d > edge ? edge / d : 1;
    ctx.beginPath();
    ctx.arc(cx + (x - cx) * k, cy + (y - cy) * k, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#18a558';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  }
  carShare.drawOnMinimap(ctx, toMini, time);
  theft.drawOnMinimap(ctx, toMini, cx, cy, MINI_RADIUS, time);
  if (Math.floor(time * 4) % 2 === 0) {
    for (const u of police.units) {
      const [x, y] = toMini(u.x, u.y);
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#2f7bff';
      ctx.fill();
    }
  }
  for (const left of [parked, anchored]) {
    if (!left) continue;
    // Where you left your vehicle, at the edge when out of range
    const [x, y] = toMini(left.x, left.y);
    const edge = MINI_RADIUS - 12;
    const d = Math.hypot(x - cx, y - cy);
    const k = d > edge ? edge / d : 1;
    ctx.font = '18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(wordsFor(left).emoji, cx + (x - cx) * k, cy + (y - cy) * k);
  }
  together.drawOnMinimap(ctx, toMini, cx, cy, MINI_RADIUS);
  // Player arrow
  ctx.translate(cx, cy);
  ctx.rotate(player.angle + rotation.angle);
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fillStyle = '#ff3b30';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, MINI_RADIUS, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.stroke();
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // N shows where north is, also when the map is turned
  const north = rotation.angle - Math.PI / 2;
  ctx.fillText('N', cx + Math.cos(north) * (MINI_RADIUS - 10), cy + Math.sin(north) * (MINI_RADIUS - 10));
}

function draw(dt) {
  if (gamma.stage.open) { // building or launching the rocket fills the screen
    gamma.stage.draw(dt);
    return;
  }
  if (drums.open || theatre.open || reading.open) return; // it fills the screen
  if (inside) {
    inside.draw(ctx, width, height, dpr, dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (mode === 'play' && inside !== athletics) input.draw(ctx); // on the track you tap, without a joystick
    return;
  }
  // Camera: follow the player and look ahead; zoom out when driving fast
  const speed = Math.abs(player.speed);
  const wantZoom = flight.state === 'air' || flight.state === 'hover' ? 0.5 : flight.lifted ? 0.8 : player.onFoot ? 1.5 : sailing ? 1.15 : player.type === 'yacht' ? 0.52 : player.isBike && player.spec.maxSpeed < 10 ? 1 : 1 - 0.45 * Math.max(0, Math.min(1, (speed - 5) / 17));
  cam.zoom += (wantZoom - cam.zoom) * Math.min(1, dt * 1.5);
  const scale = viewScale();
  const look = (player.isBike ? 1.2 : 1.0) * player.speed;
  const { focus } = player;
  const [upX, upY] = rotation.lookAhead(height, scale);
  const tx = focus.x + Math.cos(player.angle) * look + upX;
  const ty = focus.y + Math.sin(player.angle) * look + upY;
  cam.x += (tx - cam.x) * Math.min(1, dt * 4);
  cam.y += (ty - cam.y) * Math.min(1, dt * 4);
  rotation.update(dt, player);

  const view = rotation.viewBox(width, height, cam, scale);
  rotation.apply(ctx, dpr, width, height, cam, scale);
  ctx.imageSmoothingEnabled = true;
  // Where the player will be in a few seconds, so the map there can be prepared in advance
  const ahead = { x: player.x + Math.cos(player.angle) * player.speed * 5, y: player.y + Math.sin(player.angle) * player.speed * 5 };
  const playing = mode === 'play' || mode === 'paused';
  const onStreet = flight.state === 'street';
  /** Everyone in town for whom shown({ x, y, level }) is true (below.js); inside: in a tunnel, or under what is over the road */
  const actors = (shown, inside) => {
    if (inside && playing) drawRouteOnRoad(view);
    lights.draw(ctx, map, view, shown);
    people.draw(ctx, view, time, rotation.angle, shown);
    traffic.draw(ctx, view, time, shown);
    theft.draw(ctx, time, rotation.angle, shown);
    dragons.draw(ctx, view, time, rotation.angle, shown);
    if (rival && (playing || mode === 'done') && shown(rival.v)) rival.draw(ctx, time, rotation.angle);
    police.draw(ctx, time, shown);
    if (playing) together.draw(ctx, time, rotation.angle, flight, shown);
    for (const v of [anchored, parked]) if (v && shown(v)) v.draw(ctx, time);
    if (carShare.car && shown(carShare.car)) carShare.draw(ctx, time, rotation.angle);
    duty?.drawCar?.(ctx, time, shown);
  };
  below.prepare(player, ahead);
  tiles.draw(ctx, view, ahead);
  below.drawUnder(ctx, view, actors);
  trackOnMap.draw(ctx, view);
  lasers.drawTrees(ctx, view, time, rotation.angle);
  emblems.draw(ctx, view, time, dt, rotation.angle, player);
  for (const { door } of buildings) door.draw(ctx, view, time, rotation.angle, player);
  gamma.draw(ctx, view, time, rotation.angle, player);
  jetty.draw(ctx, view, time, rotation.angle, !sailing, !sailing && !mission && !sprint);
  if (sailing) drawWind(ctx, view, time, (x, y) => renderer.terrainAt(x, y) === TERRAIN.WATER);
  if (!mission && !sprint) garages.draw(ctx, view, time, rotation.angle);
  if (playing) drawRouteOnRoad(view);
  drawTarget();
  cameras.draw(ctx, view, rotation.angle);
  duty?.drawUnder(ctx, view, time, rotation.angle);
  treasure.draw(ctx, view, time, rotation.angle);
  below.drawRest(ctx, view, dt, onStreet && !player.afloat && !sailing ? player : null, actors);
  flight.drawUnder(ctx);
  rockWaves.draw(ctx, rotation.angle);
  lasers.drawBeams(ctx);
  dragonFire.draw(ctx);
  bites.draw(ctx, time);
  if (below.veiled) ctx.globalAlpha = 0.6;
  player.draw(ctx, time);
  ctx.globalAlpha = 1;
  duty?.drawOver(ctx, player, time, rotation.angle);
  flyHome?.draw(ctx, time, flight.lift(flyHome.v.x, flyHome.v.y, flyHome.v.z));
  bites.drawDrivers(ctx, time, rotation.angle);
  flight.drawOver(ctx, rotation.angle);
  if (playing) buddy.draw(ctx, time, rotation.angle, player, flight);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cameras.drawScreenFlash(ctx, width, height);
  if (playing) {
    ctx.setTransform(dpr * ui, 0, 0, dpr * ui, 0, 0);
    drawTargetArrow(scale);
    drawMinimap();
    if (sailing) drawWindDial(ctx, width / ui - MINI_RADIUS - 14, MINI_RADIUS * 2 + 62, windAngle() + rotation.angle, player.rowing);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    input.draw(ctx);
  }
}

/** Sets an element's text, only when it changes: the browser lays out the page again after every write */
function setText(el, text) {
  if (el.textContent !== String(text)) el.textContent = text;
}

/** The button to take off and land, with the metres you can still fly */
function updateFlyButton() {
  $('fly-box').classList.toggle('hidden', !flight.winged);
  if (!flight.winged) return;
  const up = flight.state === 'air';
  const left = Math.ceil(flightLeft(progress));
  setText($('fly-icon'), up ? '🛬' : '🛫');
  setText($('fly-label'), up ? 'LANDEN' : left ? 'VLIEGEN' : 'KOPEN');
  setText($('fly-left'), `${left} m`);
  $('fly-left').classList.toggle('low', left <= 150);
}

/** The button to get out and in, and the bell: on foot you wave */
function updateStepButton() {
  const action = frozen > 0 ? null : stepAction();
  $('step-btn').classList.toggle('hidden', !action);
  if (action) {
    setText($('step-icon'), action.icon);
    setText($('step-label'), action.label);
  }
  $('step-btn').classList.toggle('laser', !!player.robot && !inside);
  const dragon = player.type === 'dragon';
  const yacht = player.type === 'yacht';
  $('robot-btn').classList.toggle('hidden', (player.type !== 'transformer' && !dragon && !yacht) || !!inside);
  $('robot-btn').classList.toggle('fire', dragon);
  setText($('robot-icon'), dragon ? '🔥' : yacht ? '🚪' : player.robot ? '🚗' : '🤖');
  setText($('robot-label'), dragon ? 'VUUR' : yacht ? 'BINNEN' : player.robot ? 'AUTO' : 'ROBOT');
  $('roar-btn').classList.toggle('hidden', (!dragon && !yacht) || !!inside || flight.state !== 'street');
  for (const id of ['robot-btn', 'roar-btn']) $(id).classList.toggle('boat', yacht);
  setText($('roar-icon'), yacht ? '🌊' : '🦁');
  setText($('roar-label'), yacht ? 'JETSKI' : 'BRUL');
  const [wand, broom] = inside === magic ? [magic.wandButton, magic.broomButton] : [];
  $('spell-btn').classList.toggle('hidden', !wand);
  $('broom-btn').classList.toggle('hidden', !broom);
  if (broom) {
    setText($('broom-icon'), broom.icon);
    setText($('broom-label'), broom.label);
  }
  $('garage-btn').classList.toggle('hidden', !garage);
  $('spray-btn').classList.toggle('hidden', !duty?.canSpray);
  $('hud').classList.toggle('on-foot', player.onFoot);
  const bell = duty ? '🚨' : player.onFoot ? '👋' : dragon ? '🦁' : '🔔';
  setText($('bell-icon'), bell);
  setText($('folder-btn').querySelector('[data-for="bell-btn"]'), bell);
  folder.show('reverse-btn', !player.onFoot);
  folder.show('brake-btn', !player.onFoot);
  setText($('bell-label'), duty ? 'SIRENE' : player.onFoot ? 'ZWAAI' : dragon ? 'BRUL' : hasBell(player) || sailing ? 'BEL' : 'TOETER');
}

/** The buttons of the drone: lifting, with the metres or the seconds left, and (in the folder) asking for an address */
function updateDroneButtons() {
  $('drone-box').classList.toggle('hidden', !buddy.active || onBoat());
  folder.show('nav-btn', buddy.active && !mission && !sprint && !onBoat());
  if (!buddy.active || onBoat()) return;
  const up = flight.state === 'lift';
  const tired = flight.recharge > 0;
  setText($('lift-icon'), up ? '🪂' : tired ? '🔋' : '🪝');
  setText($('lift-label'), up ? 'ZET NEER' : tired ? 'OPLADEN' : 'OPTILLEN');
  $('lift-btn').classList.toggle('busy', tired || flight.state === 'rescue' || flight.state === 'lower' || flight.state === 'air');
  const left = $('lift-left');
  left.classList.toggle('hidden', !up && !tired);
  setText(left, up ? `${Math.ceil(flight.liftLeft)} m` : `${Math.ceil(flight.recharge)} s`);
  left.classList.toggle('low', up && flight.liftLeft <= LIFT_METRES / 4);
}

let rolling = 0; // seconds left for the song to go on after you stop
/** The song of the fatbike, with its words on the screen, as long as you ride */
function updateSong(dt) {
  const riding = mode === 'play' && !inside && player?.type === 'fatbike';
  if (riding) prepareSong();
  rolling = !riding ? 0 : Math.abs(player.speed) > 1 ? 1.5 : Math.max(0, rolling - dt);
  setSong(rolling > 0);
  const words = songText();
  $('song').classList.toggle('hidden', !words);
  if (!words) return;
  setText($('song').children[0], words.sung);
  setText($('song').children[1], words.rest);
}

let bellRung = false;
function updateHud() {
  showDragonCount(); // also behind the screen that says how many dragons your stars earned
  $('hud').classList.toggle('inside', !!inside);
  $('hud').classList.toggle('alley', inside === magic && magic.inAlley);
  $('hud').classList.toggle('cafe', inside === magic && !magic.inAlley);
  if (inside) {
    setText($('mission-label'), inside.label);
    updateStepButton();
  }
  if (mode !== 'play' || inside) return;
  setText($('speed'), `${Math.round(Math.abs(player.speed) * 3.6)} km/u`);
  updateFlyButton();
  updateStepButton();
  updateDroneButtons();
  const limitEl = $('limit');
  if (!player.isBike && rules.limit) {
    limitEl.classList.remove('hidden');
    setText(limitEl, rules.limit);
  } else {
    limitEl.classList.add('hidden');
  }
  const camera = duty || player.isBike || player.onFoot || player.afloat || player.spec.wild || flight.state !== 'street' ? null : cameras.ahead(player);
  $('flitser').classList.toggle('hidden', !camera);
  if (camera) {
    $('flitser').classList.toggle('asleep', camera === 'asleep');
    setText($('flitser'), camera === 'asleep' ? '😴 Flitspaal slaapt' : '📸 Flitspaal!');
  }
  const street = $('street');
  street.classList.toggle('hidden', !rules.street);
  setText(street, rules.street || '');
  const wanted = $('wanted');
  wanted.classList.toggle('hidden', !police.active);
  setText(wanted, '🚨'.repeat(police.wanted));
  if (duty) {
    const { left, running, status } = duty;
    setText($('timer'), `${running ? `⏱ ${formatTime(left)}` : ''}${running && status ? ' · ' : ''}${status}`);
    $('timer').classList.toggle('hidden', !running && !status);
    $('timer').classList.toggle('late', running && left < 10);
  } else if (mission) {
    const left = par - elapsed - penalty;
    const timer = $('timer');
    setText(timer, left >= 0 ? `🔔 ${formatTime(left)}` : `Te laat! +${formatTime(-left)}`);
    timer.classList.toggle('late', left < 0);
    if (left < 0 && !bellRung) sound.schoolBell();
    bellRung = left < 0;
  }
  if (sprint) {
    setText($('timer'), `⏱ ${formatTime(elapsed)}`);
    const place = $('place');
    const name = duo ? together.otherName() : RIVAL_NAME;
    const done = duo ? together.otherFinished() : rivalTime !== null;
    if (frozen > 0 && countdown <= 0) setText(place, `🚓 Nog ${Math.ceil(frozen)} s wachten…`);
    else setText(place, leading ? '🥇 Jij ligt voor!' : done ? `🏁 ${name} is binnen` : `🥈 ${name} ligt voor`);
    const look = `pill ${leading ? 'ahead' : 'behind'}`;
    if (place.className !== look) place.className = look;
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); // first, so that the game goes on after an error in one frame
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw(dt);
  updateHud();
  updateSong(dt);
  updateRock(dt);
  magic.music(inside === magic);
  sound.setRotor(mode === 'play' && !inside && !!player?.spec.hovers);
}

// ---------- Going on after the page was loaded again (resume.js) ----------

let cameBackTo = null; // the code of the race room you were in before that

/** The insides you can go on in. Not the athletics track: there you go on at the gate */
const insides = () => ({
  shop: shop.interior, garage: garageHall, gamma: gamma.store, yacht: yachtInside,
  ...Object.fromEntries(buildings.filter((b) => b.interior !== athletics).map((b) => [b.place.name, b.interior]))
});

/** The game as plain data: whatever comeBack() needs to go on with it */
function snapshot() {
  if (mode === 'loading') return undefined;
  if (mode !== 'play' && mode !== 'paused') return null;
  const lifted = flight.lifted ? flight.start : null; // the drone puts you back where it picked you up
  return {
    player: { ...pose(player), ...lifted }, flight: { state: flight.state, z: player.z },
    parked: pose(parked), anchored: pose(anchored), sailing: sailing && { walker: pose(sailing.walker) },
    inside: Object.entries(insides()).find(([, i]) => i === inside)?.[0],
    navigating, toGarage: !!toGarage, room: together.code,
    mission: mission?.id, duty: duty?.kept, list: mission?.shop && shop.interior.list, par, penalty, elapsed,
    // A race against a friend goes on without you
    sprint: duo ? null : sprint?.id, frozen: countdown > 0 ? 0 : Math.max(0, frozen),
    rival: rival && countdown <= 0 ? { ...pose(rival.v), time: rivalTime, playerLeft, leading } : null
  };
}

/** Makes a paused game of what snapshot() kept */
function comeBack(s) {
  const m = MISSIONS.find(({ id }) => id === s.mission) || null;
  const d = DUTIES.find(({ id }) => id === s.mission);
  const sp = SPRINTS.find(({ id }) => id === s.sprint);
  if (s.mission && !m && !d) throw new Error(`No mission ${s.mission}`);
  if (sp) startSprint(sp, false, true);
  else start(m, m ? m.vehicle : 'walk', null, true);
  if (!sp || s.rival) takePlace(s, m); // else the countdown of the sprint was still running: that starts again
  if (sp && s.rival) rejoinSprint(sp, s);
  if (d) {
    takeDuty(d);
    duty.goOn(s.duty);
    ({ target } = duty);
    buddy.reset(player, false);
    routeTimer = 0;
  }
  mode = 'paused';
}

/** Where you were, in what, and what you were doing there */
function takePlace(s, m) {
  const yacht = revive(s.anchored, renderer);
  const me = revive(s.player, renderer, yacht);
  if (!me) return; // you start at the beginning
  putIn(me);
  anchored = yacht;
  parked = revive(s.parked, renderer);
  if (parked) parked.empty = true;
  if (s.sailing) sailing = { walker: revive(s.sailing.walker, renderer) };
  player.passenger = !!m?.passenger;
  flight.resume(s.flight.state, s.flight.z);
  if (flight.state === 'street') makeRoom();
  if (player.spec.floats) player.sail(renderer);
  wasAfloat = player.afloat; // no splash
  buddy.reset(player, takesBuddy());
  ({ elapsed, penalty } = s);
  if (m) {
    ({ par } = s);
    bellRung = elapsed + penalty > par;
    if (m.shop && s.list) shop.interior.list = s.list;
    routeLine = null; // from where you are now, as soon as you go on
    routeTimer = 0;
  } else if (s.toGarage) guideToGarage();
  else if (s.navigating && buddy.active) headFor(s.navigating);
  goBackInside(s.inside);
  if (!mission && !sprint) $('mission-label').textContent = freeLabel();
}

/** The town may have changed since: not in a wall */
function makeRoom() {
  if (!player.blocked(renderer, player.x, player.y, player.angle)) return;
  const out = player.findFree(renderer, player.x, player.y, player.angle, 4);
  if (out) player.shift(renderer, out.x, out.y);
  else if (!player.onFoot && !player.afloat) backToRoad();
}

/** In through the door again */
function goBackInside(name) {
  if (name === 'garage') {
    garage = garages.at(player);
    if (!garage) return;
    garageHall.name = garage.name;
  }
  if (!name || (name === 'yacht' && player.type !== 'yacht')) return;
  inside = insides()[name] || null;
  if (name === 'gamma') gamma.enter(parked);
  else if (inside === magic) magic.comeBack();
  else inside?.enter();
}

/** The sprint against the rival, who goes on from where they were too */
function rejoinSprint(sp, s) {
  const { x, y, level = 0, angle, time: finished } = s.rival;
  const points = map.route(x, y, target.x, target.y, sp.vehicle, level)?.points;
  rival = new Rival(map, renderer, lights, player.type, x, y, angle, points?.length >= 4 ? points : new Float32Array([x, y, target.x, target.y]), progress.rivalSkill);
  rival.v.level = level;
  rivalTime = finished;
  rival.finished = finished !== null;
  ({ playerLeft, leading } = s.rival);
  countdown = 0;
  ({ frozen } = s);
}

const resume = new Resume(cloud.playerName, snapshot);

// ---------- Start ----------

async function init() {
  try {
    map = await loadMap(MAP_URL);
  } catch (err) {
    $('loading-text').textContent = `Oeps, de kaart kon niet laden. ${err.message}`;
    return;
  }
  $('loading-text').textContent = 'Stoplichten aanzetten…';
  await new Promise((r) => setTimeout(r, 30));
  renderer = new MapRenderer(map);
  lights = new TrafficLights(map);
  traffic = new Traffic(map, lights, renderer);
  theft = new Theft(progress, traffic);
  carShare = new CarShare(map, renderer, traffic);
  rockWaves = new RockWaves(traffic);
  lasers = new Lasers(renderer);
  dragonFire = new DragonFire(lasers, treeOnFire);
  bites = new SharkBites(traffic, biteEvents);
  cameras = new SpeedCameras(map);
  rules = new Rules(map, lights, cameras);
  routes = new RouteService(map);
  police = new Police(map, renderer, routes);
  minimap = renderer.buildMinimap(MINI_SCALE);
  tiles = new MapTiles(renderer, MAP_URL, minimap, MINI_SCALE);
  below = new Below(renderer, tiles);
  tooNarrow = new TooNarrow(renderer);
  tally.watch(map.places);
  dragons = new Dragons(map, progress);
  treasure = new Treasure(map, progress, dragons.sprites);
  emblems = new Emblems(map);
  people = new People(map, renderer);
  gamma = new Gamma(map, $('stage'), gammaGame);
  jetty = new Jetty(map);
  garages = new GarageStops(map, garageSpot);
  trackOnMap = new TrackOnMap(map);
  garageHall = new GarageHall(progress, garageEvents());
  yachtInside = new YachtInside(yachtEvents, () => player.type === 'yacht');
  shop = {
    place: SUPERMARKET, door: new FrontDoor(map, SUPERMARKET), interior: new Supermarket(shopEvents()), bell: sound.door,
    hello: 'Zoek alles van je lijstje. Vraag het personeel waar het ligt, en betaal bij de kassa.'
  };
  magic = new Magic(magicGame());
  buildings = [
    {
      place: SCHOOL, door: new FrontDoor(map, SCHOOL), interior: new Building(schoolPlan, buildingEvents(SCHOOL, () => quiz.start())), bell: sound.schoolBell,
      hello: 'Jouw klas is boven: groep 6. Kom niet in de andere klassen, daar zijn ze met les bezig!'
    },
    {
      place: POOL, door: new FrontDoor(map, POOL), interior: new Building(poolPlan, buildingEvents(POOL, () => rideOn())), bell: sound.door,
      hello: 'Jouw badje is de Trefkuil. Buiten is een glijbaan, en binnen een duikplank! Maar zwem niet door de zwemles…'
    },
    {
      place: SPINNERIJ, door: new FrontDoor(map, SPINNERIJ), bell: sound.door,
      interior: new Building(spinnerijPlan, buildingEvents(SPINNERIJ, () => drums.choose())),
      hello: 'Het drumlokaal is boven. Loop niet bij de andere muzieklessen naar binnen!'
    },
    {
      place: CHOCOLATE, door: new FrontDoor(map, CHOCOLATE), bell: sound.door,
      interior: new Building(chocolatePlan, buildingEvents(CHOCOLATE, (r) => (r.shelf ? reading.choose(r.shelf, r.name) : theatre.choose()))),
      hello: 'Maak je eigen reep chocolade 🍫, lees een boek 📖, of ga met de lift naar toneelclub Mirakel!'
    },
    {
      place: ZONNETJE, door: new FrontDoor(map, ZONNETJE), interior: magic, bell: sound.door,
      hello: 'Wat ruikt het hier lekker! Kijk gerust rond. Achter is ook een tuin.'
    },
    {
      place: TRACK, door: new FrontDoor(map, TRACK), interior: athletics, bell: sound.cheer,
      mission: 'athletics', join: 'Meedoen met de training! 🏅'
    },
    shop
  ];
  for (const { place, interior } of buildings) interior.building = place.id;
  gamma.store.building = 'gamma';
  garageHall.building = 'garage';
  const home = placePoint(PLACES.home);
  player = newPlayer(chosenRide(progress).type, home.x, home.y, Math.atan2(home.dy, home.dx));
  flight = new Flight(renderer, { left: () => flightLeft(progress), use: burnFlight }, flightEvent);
  flight.reset(player, false);
  buddy = new Buddy(map, routes, cameras, buddyEvent);
  addressDialog = new AddressDialog(new AddressBook(map), {
    showDialog,
    go: navigate,
    stop: () => {
      stopNavigating();
      rideOn();
    },
    close: rideOn,
    going: () => navigating?.name || '',
    garage: () => {
      const { name, spot } = garages.nearest(player);
      return { x: spot.x, y: spot.y, name, emoji: '🔧', garage: true };
    }
  });
  cam.x = player.x;
  cam.y = player.y;
  rotation.snap(player);
  // Fill the streets before the menu appears
  for (let i = 0; i < 40; i++) traffic.trySpawn(player.x, player.y, 15, 200);
  people.fill(player.x, player.y);
  $('loading').classList.add('hidden');
  const kept = resume.load();
  if (progress.license && !progress.licenseShown) showLicense();
  else {
    try {
      if (kept) comeBack(kept);
    } catch (err) {
      console.warn('GoudaRacer: could not go on where you were', err);
      mode = 'menu';
    }
    showMenu();
  }
  // Opened from a link a friend sent: join their race. Or back to the race room you were in
  const linkCode = new URLSearchParams(location.search).get('race');
  if (!linkCode && mode === 'paused' && kept.room) cameBackTo = kept.room;
  const raceCode = linkCode || cameBackTo;
  if (raceCode) {
    history.replaceState(null, '', location.pathname);
    together.joinFromLink(raceCode);
  }
  resume.watch();
  keeper.watch();
  keeper.sync(); // brings in what was earned on another device
  requestAnimationFrame(frame);
}

// For testing from the browser console
window.goudaracer = {
  get state() {
    return { mode, player, parked, anchored, flyHome, yachtInside, sailing, jetty, inside, buildings, athletics, quiz, drums, theatre, reading, cam, map, renderer, tiles, below, traffic, theft, carShare, rockWaves, lasers, dragonFire, bites, police, lights, cameras, rules, target, routeLine, routes, dragons, treasure, emblems, progress, tally, people, magic, sprint, rival, together, flight, buddy, navigating, gamma, garages, garage, garageHall, toGarage, shop, mission, duty, par, elapsed };
  }
};

init();
