/**
 * The police station. Riding freely on your own (no mission, sprint or friend), every time the police
 * pull you over counts; the third time they take you along to the police station, and the count
 * starts again.
 */

// Politiebureau Gouda, Nieuwe Gouwe O.Z. 2 (OpenStreetMap)
export const POLICE_STATION = { name: 'Politiebureau Gouda', lat: 52.0157289, lon: 4.6924492 };
export const STRIKES = 3;

export class Strikes {
  constructor() {
    this.count = 0;
  }

  /** Counts one more time pulled over; true when this one means a trip to the police station */
  caught() {
    this.count++;
    if (this.count < STRIKES) return false;
    this.count = 0;
    return true;
  }

  /** The toast for being pulled over without going to the station yet */
  warning() {
    const left = STRIKES - this.count;
    return `🚓 Aangehouden! Waarschuwing ${this.count} van ${STRIKES}<small>${left === 1
      ? 'Nog één keer en je moet mee naar het politiebureau!'
      : `Na ${STRIKES} keer moet je mee naar het politiebureau.`} Let goed op de verkeersregels!</small>`;
  }
}

export const stationDialog = `
  <div class="big">🚓🏢</div>
  <h2>Mee naar het politiebureau!</h2>
  <p>Je bent ${STRIKES} keer aangehouden. De agent heeft je naar het ${POLICE_STATION.name} aan de Nieuwe Gouwe
  gebracht. Rij voortaan netjes, dan mag je weer verder!</p>
  <button class="btn primary" id="station-go">Verder rijden ▶</button>
`;
