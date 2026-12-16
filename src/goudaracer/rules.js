/**
 * Watches the player for traffic offences: running a red light, speeding (by car), driving a car on a
 * cycle path or pavement, and cycling on the motorway.
 */

const COOLDOWN = 8; // seconds before the same offence counts again

export const OFFENCES = {
  red: { text: 'Je reed door rood!', tip: 'Stop altijd voor een rood stoplicht.' },
  speed: { text: 'Je reed te hard!', tip: 'Houd je aan de maximumsnelheid op het bord.' },
  bikepath: { text: 'Auto op het fietspad!', tip: 'Met de auto blijf je op de rijbaan.' },
  motorway: { text: 'Fietsen op de snelweg mag niet!', tip: 'Op de snelweg mogen geen fietsers.' }
};

export class Rules {
  constructor(map, lights) {
    this.map = map;
    this.lights = lights;
    this.last = {};
    this.time = 0;
    this.speeding = 0;
    this.wrongRoad = 0;
    this.prev = null;
    this.limit = null;
    this.street = '';
  }

  reset() {
    this.prev = null;
    this.speeding = 0;
    this.wrongRoad = 0;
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
        if (player.isBike ? !stop.road.bikeOK : !stop.road.carOK) continue;
        const before = (this.prev.x - stop.x) * stop.dx + (this.prev.y - stop.y) * stop.dy;
        const after = (player.x - stop.x) * stop.dx + (player.y - stop.y) * stop.dy;
        if (!(before < -0.3 && after >= -0.3)) continue;
        const side = -(player.x - stop.x) * stop.dy + (player.y - stop.y) * stop.dx;
        if (side < stop.from - 0.5 || side > stop.to + 0.5) continue;
        if (this.lights.state(stop) === 'red') report('red');
      }
    }
    this.prev = { x: player.x, y: player.y };

    // What kind of road are we on?
    const edges = this.map.edgesAt(player.x, player.y);
    const named = edges.find((e) => e.road.name);
    if (named) this.street = named.road.name;
    const carEdges = edges.filter((e) => e.road.carOK);
    this.limit = carEdges.length ? Math.max(...carEdges.map((e) => e.road.limit)) : null;

    if (!player.isBike) {
      if (this.limit && player.speed * 3.6 > this.limit + 9) this.speeding += dt;
      else this.speeding = 0;
      if (this.speeding > 1.5) report('speed');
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
