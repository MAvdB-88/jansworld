/**
 * Watches the player for traffic offences: running a red light, speeding past a speed camera (by car),
 * going the wrong way in a one-way street, driving a car on a cycle path or pavement, and cycling on the
 * motorway.
 */

import { goingWrongWay } from './oneway.js';
import { cameraFlash } from './audio.js';

const COOLDOWN = 8; // seconds before the same offence counts again
const WRONG_WAY_TIME = 1.2; // seconds of going the wrong way before it counts

export const OFFENCES = {
  red: { text: 'Je reed door rood!', tip: 'Stop altijd voor een rood stoplicht.' },
  speed: { text: '📸 Geflitst! Je reed te hard!', tip: 'Houd je aan de maximumsnelheid op het bord.' },
  wrongway: { text: 'Je reed de verkeerde kant op!', tip: 'Dit is eenrichtingsverkeer: rij mee met de witte pijlen.' },
  bikepath: { text: 'Auto op het fietspad!', tip: 'Met de auto blijf je op de rijbaan.' },
  motorway: { text: 'Fietsen op de snelweg mag niet!', tip: 'Op de snelweg mogen geen fietsers.' }
};

/** The toast for an offence (HTML); for speeding it says how fast you went */
export function offenceMessage(key, rules) {
  const o = OFFENCES[key];
  const tip = key === 'speed' && rules.ticket
    ? `Je reed ${rules.ticket.kmh} km/u, hier mag je ${rules.ticket.limit}.`
    : o.tip;
  return `🚨 ${o.text}<small>${tip} De politie komt eraan!</small>`;
}

export class Rules {
  constructor(map, lights, cameras) {
    this.map = map;
    this.lights = lights;
    this.cameras = cameras;
    this.last = {};
    this.time = 0;
    this.wrongWay = 0;
    this.wrongRoad = 0;
    this.ticket = null; // { kmh, limit } of the last speed camera photo
    this.prev = null;
    this.limit = null;
    this.street = '';
  }

  reset() {
    this.prev = null;
    this.wrongWay = 0;
    this.wrongRoad = 0;
  }

  /** In the air, on a roof or on the water: no road, no rules */
  leaveRoad() {
    this.reset();
    this.limit = null;
    this.street = '';
  }

  /** On foot: only the street's name */
  walk(player) {
    this.reset();
    this.limit = null;
    const named = this.map.edgesAt(player.x, player.y, player.level).find((e) => e.road.name);
    if (named) this.street = named.road.name;
  }

  /** Returns an offence key, or null */
  update(dt, player) {
    this.time += dt;
    let offence = null;
    const report = (key) => {
      if (offence || this.time - (this.last[key] ?? -99) < COOLDOWN) return;
      this.last[key] = this.time;
      offence = key;
    };

    // Red lights: did we cross a stop line while it was red?
    if (this.prev) {
      for (const stop of this.map.stops) {
        if (Math.abs(stop.x - player.x) > 20 || Math.abs(stop.y - player.y) > 20) continue;
        if ((player.isBike ? !stop.road.bikeOK : !stop.road.carOK) || stop.level !== player.level) continue;
        const before = (this.prev.x - stop.x) * stop.dx + (this.prev.y - stop.y) * stop.dy;
        const after = (player.x - stop.x) * stop.dx + (player.y - stop.y) * stop.dy;
        if (!(before < -0.3 && after >= -0.3)) continue;
        const side = -(player.x - stop.x) * stop.dy + (player.y - stop.y) * stop.dx;
        if (side < stop.from - 0.5 || side > stop.to + 0.5) continue;
        if (this.lights.state(stop) === 'red') report('red');
      }
      // Speed cameras only see cars (and never one on a bridge or in a tunnel); going too fast past one means a photo and the police
      const camera = player.isBike || player.level ? null : this.cameras.passed(this.prev, player.x, player.y);
      const kmh = Math.round(Math.abs(player.speed) * 3.6);
      if (camera && this.cameras.tooFast(camera, kmh)) {
        this.cameras.shoot(camera);
        cameraFlash();
        this.ticket = { kmh, limit: camera.limit };
        report('speed');
      }
    }
    this.prev = { x: player.x, y: player.y };

    // What kind of road are we on?
    const edges = this.map.edgesAt(player.x, player.y, player.level);
    const named = edges.find((e) => e.road.name);
    if (named) this.street = named.road.name;
    const carEdges = edges.filter((e) => e.road.carOK);
    this.limit = carEdges.length ? Math.max(...carEdges.map((e) => e.road.limit)) : null;

    // Wrong way in a one-way street (driving forwards; backing up a little is fine)
    const mode = player.isBike ? 'bike' : 'car';
    const wrong = player.speed > 1.5 &&
      goingWrongWay(this.map, player.x, player.y, Math.cos(player.angle), Math.sin(player.angle), mode, player.level);
    this.wrongWay = wrong ? this.wrongWay + dt : Math.max(0, this.wrongWay - dt * 2);
    if (this.wrongWay > WRONG_WAY_TIME) report('wrongway');

    if (!player.isBike) {
      const onlyBikePaths = edges.length > 0 && !carEdges.length && edges.some((e) => ['cycleway', 'footway', 'path'].includes(e.road.kind));
      this.wrongRoad = onlyBikePaths && Math.abs(player.speed) > 1 ? this.wrongRoad + dt : 0;
      if (this.wrongRoad > 1.2) report('bikepath');
    } else {
      const onMotorway = edges.length > 0 && edges.every((e) => !e.road.bikeOK);
      this.wrongRoad = onMotorway ? this.wrongRoad + dt : 0;
      if (this.wrongRoad > 1) report('motorway');
    }
    return offence;
  }
}
