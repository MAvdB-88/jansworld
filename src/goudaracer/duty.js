/**
 * On duty: missions for the fire brigade (fireDuty.js) and the police (policeDuty.js). You start at the real station,
 * with the siren on: no traffic rules, and the other cars go aside. Every mission has one or more calls. For each of
 * them you first have to get there in time, and then finish the job in time: put out the fire, or box in the
 * crook and arrest them. The more time you have left, the more stars.
 */

import { POLICE_STATION } from './station.js';

/** Dragons for every fire put out and every crook arrested, each time you do the mission */
export const CALL_REWARD = 2;

// Brandweerkazerne Gouda and Politiebureau Gouda (OpenStreetMap)
export const STATIONS = {
  fire: { name: 'Brandweerkazerne Gouda', lat: 52.017601, lon: 4.688728 },
  police: POLICE_STATION
};

/**
 * type: what you drive; vehicle: how routes are found (both ways through one-way streets).
 * Fires: how many flames, and how far away (metres in a straight line). Crooks: how fast (m/s), how sly (0: stands still
 * when you block the road, higher: backs up sooner) and how long the chase may take (seconds)
 */
export const DUTIES = [
  {
    id: 'fire-1', team: 'fire', type: 'firetruck', vehicle: 'police-car', emoji: '🔥', title: 'Brandje in de buurt',
    intro: 'Alarm in de brandweerkazerne! Er is een huis in brand. Spring in de brandweerauto en rij er snel naartoe.',
    done: 'De brand is uit! Goed gedaan, spuitgast!',
    calls: [{ flames: 4, near: 350, far: 800 }]
  },
  {
    id: 'fire-2', team: 'fire', type: 'firetruck', vehicle: 'police-car', emoji: '🚒', title: 'Dubbel alarm',
    intro: 'Twee branden op één dag! Blus de eerste, en rij dan meteen door naar de tweede.',
    done: 'Allebei de branden zijn uit!',
    calls: [{ flames: 4, near: 400, far: 900 }, { flames: 6, near: 400, far: 900 }]
  },
  {
    id: 'fire-3', team: 'fire', type: 'firetruck', vehicle: 'police-car', emoji: '🧯', title: 'De grote brand',
    intro: 'Het is een drukke dag voor de brandweer: drie branden, en ze worden steeds groter!',
    done: 'Heel Gouda is veilig dankzij jou!',
    calls: [{ flames: 5, near: 400, far: 900 }, { flames: 7, near: 450, far: 1000 }, { flames: 9, near: 500, far: 1100 }]
  },
  {
    id: 'police-1', team: 'police', type: 'police-car', vehicle: 'police-car', emoji: '🧀', title: 'De kaasdief',
    intro: 'Iemand heeft de grootste kaas van de Goudse kaasmarkt gestolen! Ga erachteraan, rij de boef klem en arresteer hem.',
    done: 'De kaas is terug op de markt!',
    calls: [{ name: 'Kees Kaasdief', loot: '🧀', look: 'ai', color: '#2b2b2f', speed: 12, sly: 0, chase: 100 }]
  },
  {
    id: 'police-2', team: 'police', type: 'police-car', vehicle: 'police-car', emoji: '🚲', title: 'De fietsendief',
    intro: 'Een boef rijdt rond met een busje vol gestolen fietsen. Hij is sneller, en rijdt achteruit als je hem blokkeert!',
    done: 'Alle kinderen hebben hun fiets terug!',
    calls: [{ name: 'Freek Fietsendief', loot: '🚲', look: 'van', color: '#6b3fa0', speed: 15, sly: 1, chase: 110 }]
  },
  {
    id: 'police-3', team: 'police', type: 'police-car', vehicle: 'police-car', emoji: '💎', title: 'De juwelendieven',
    intro: 'Twee boeven hebben de juwelier beroofd, en ze vluchten allebei een andere kant op. Pak eerst de een, en dan de ander!',
    done: 'Alle diamanten liggen weer bij de juwelier!',
    calls: [
      { name: 'Dolle Diederik', loot: '💎', look: 'ai', color: '#8a1a14', speed: 16, sly: 1, chase: 110 },
      { name: 'Snelle Selma', loot: '👑', look: 'racecar', color: '#26262b', speed: 19, sly: 2, chase: 120 }
    ]
  }
];

export const TEAMS = {
  fire: { title: '🚒 Bij de brandweer', emoji: '🚒', tip: 'Volg de gele lijn. Met je sirene aan mag je door rood, en gaan auto\'s voor je opzij. Zet de brandweerauto bij het vuur en houd SPUIT ingedrukt!' },
  police: { title: '🚓 Bij de politie', emoji: '🚓', tip: 'Volg de gele lijn. Met je sirene aan mag je door rood. Ga voor de vluchtauto staan of bots ertegenaan. Zit de boef klem? Druk dan op ARRESTEER!' }
};

/** Seconds to get to a call over a route of this many metres */
export const driveTime = (metres) => Math.round(metres / 8 + 25);

/** Stars for the share of all the time you were given that was left over */
const starsForSpare = (share) => (share >= 0.45 ? 3 : share >= 0.22 ? 2 : 1);

/**
 * The part that both kinds of missions share: one call after the other, each with a clock for the way there and one for the
 * job itself. game: { map, world (the MapRenderer), traffic, routes, sound, toast(html, seconds), finishedCall(), done(stars),
 * failed(text) }.
 * A subclass has begin(player), which prepares the call this.call and sets the first clock, and step(dt, player); and
 * keptCall and goOnCall(kept) for the call as plain data and back.
 */
export class Duty {
  constructor(def, game) {
    this.def = def;
    this.game = game;
    this.round = -1;
    this.left = 0; // seconds on the clock now
    this.given = 0; // seconds on all clocks so far, and what was left of them
    this.spare = 0;
    this.wait = 0; // seconds until the next call
    this.over = false;
    this.running = false; // does the clock run?
    this.siren = true;
    this.target = null;
  }

  get call() {
    return this.def.calls[this.round];
  }

  /** "Brand 2 van 3", or nothing when there is only one */
  counter(word) {
    return this.def.calls.length > 1 ? `${word} ${this.round + 1} van ${this.def.calls.length}: ` : '';
  }

  next(player) {
    this.round++;
    this.siren = true;
    this.begin(player);
  }

  /** The mission as plain data; goOn() goes on with it after the page was loaded again (resume.js) */
  get kept() {
    const { round, left, given, spare, wait, running, siren, target, told } = this;
    return { round, left, given, spare, wait, running, siren, target, told, call: this.keptCall };
  }

  goOn({ call, ...clocks }) {
    Object.assign(this, clocks);
    this.goOnCall(call);
  }

  setClock(seconds) {
    this.stopClock();
    this.left = seconds;
    this.given += seconds;
    this.running = true;
  }

  /** In time: what is left counts for the stars */
  stopClock() {
    if (this.running) this.spare += this.left;
    this.running = false;
  }

  /** This call is finished; on to the next one after a moment */
  finishCall() {
    this.stopClock();
    this.game.finishedCall();
    this.target = null;
    this.siren = false;
    this.wait = 3;
  }

  update(dt, player) {
    if (this.over) return;
    if (this.siren) this.clearRoad(dt, player);
    this.step(dt, player);
    if (this.over) return;
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait > 0) return;
      this.wait = 0;
      if (this.round + 1 < this.def.calls.length) this.next(player);
      else {
        this.over = true;
        this.game.done(starsForSpare(this.spare / this.given));
      }
      return;
    }
    if (!this.running) return;
    this.left -= dt;
    if (this.left > 0) return;
    this.over = true;
    this.game.failed(this.lateText);
  }

  /** Cars in front of the siren stop at the side of the road, until you have passed */
  clearRoad(dt, v) {
    const c = Math.cos(v.angle);
    const s = Math.sin(v.angle);
    const { traffic } = this.game;
    for (const car of traffic.cars) {
      const rx = car.x - v.x;
      const ry = car.y - v.y;
      const ahead = rx * c + ry * s;
      if (ahead < -4 || ahead > 40 || Math.abs(-rx * s + ry * c) > 9) continue;
      car.pause = Math.max(car.pause, 0.8);
      // To its own right (y points down), as far as there is room
      const right = -car.kx * Math.sin(car.ba) + car.ky * Math.cos(car.ba);
      if (right < 2.3 && car.speed < 6) traffic.shove(car, -Math.sin(car.ba) * 4 * dt, Math.cos(car.ba) * 4 * dt);
    }
  }

  /** Vehicles of the mission that others have to mind (crooks) */
  get vehicles() {
    return [];
  }

  /** What the big orange button does now, or null */
  action() {
    return null;
  }

  /** Does the player have to stand still now? */
  get busy() {
    return false;
  }

  /** Is there a fire to put out here? */
  get canSpray() {
    return false;
  }
}
