/**
 * The address book of the drone buddy: every street of the map with its house numbers, from
 * public/goudaracer/addresses.json (made from OpenStreetMap by scripts/goudaracer/build-addresses.mjs), plus the
 * well-known places of the game. AddressDialog is the screen in which you pick where to go: type (a part of) a street,
 * with or without a number, or only tap.
 */

import { PLACES } from './missions.js';
import { LANDMARKS } from './sprints.js';

const URL_ = `${import.meta.env.BASE_URL}goudaracer/addresses.json`;
const MAX_RESULTS = 8;
const MAX_RECENT = 3;

const PLACE_EMOJI = { home: '🏠', school: '🏫', drum: '🥁', scouting: '⛺', pool: '🏊', gamma: '🚀', athletics: '🏃' };
const PLACE_NAME = { home: 'Thuis' };

// Words to find the special buildings of the map by (see scripts/goudaracer/places.mjs)
const KIND_WORDS = {
  hospital: 'ziekenhuis', pool: 'zwembad', station: 'station trein', police: 'politie', fire: 'brandweer', church: 'kerk',
  cheese: 'kaas kaaswinkel', townhall: 'gemeentehuis stadhuis', museum: 'museum', theatre: 'theater', cinema: 'bioscoop',
  windmill: 'molen', library: 'bibliotheek', school: 'school', garage: 'garage autogarage autobedrijf', supermarket: 'supermarkt', pharmacy: 'apotheek',
  doctor: 'dokter huisarts', dentist: 'tandarts', vet: 'dierenarts', diy: 'bouwmarkt', toys: 'speelgoed speelgoedwinkel',
  bakery: 'bakker', icecream: 'ijs ijssalon', cheeseshop: 'kaas kaaswinkel'
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Lower case without accents and punctuation, so "Burg. Müllerstraat" is found as "burg muller" */
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** How many letters differ between word and the start of name (for typing mistakes); more than max counts as max + 1 */
function typos(word, name, max) {
  let row = Array.from({ length: name.length + 1 }, (_, j) => j);
  for (let i = 1; i <= word.length; i++) {
    const next = [i];
    for (let j = 1; j <= name.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (word[i - 1] === name[j - 1] ? 0 : 1));
    }
    if (Math.min(...next) > max) return max + 1;
    row = next;
  }
  return Math.min(...row);
}

export class AddressBook {
  constructor(map) {
    this.map = map;
    this.streets = null; // [{ name, town, words, joined, numbers: [text], xy: [x, y, ...] }]
    this.loading = null;
    const known = (list, emoji, name) => Object.entries(list).map(([id, p]) => (
      { ...map.project(p.lat, p.lon), name: name(id, p), emoji: emoji(id, p) }));
    /** Places to pick with one tap */
    this.favourites = [
      ...known(PLACES, (id) => PLACE_EMOJI[id] || '📍', (id, p) => PLACE_NAME[id] || p.name)
        .map((p) => (p.emoji === '🏊' ? { ...p, kind: 'pool' } : p)),
      ...known(LANDMARKS, (id, p) => p.emoji, (id, p) => p.name.replace(/^(de|het) /i, ''))
    ];
    const names = new Set(this.favourites.map((p) => p.name));
    const others = map.places.filter((p) => p.name && !names.has(p.name)).map((p) => ({ x: p.x, y: p.y, name: p.name, emoji: '📍', kind: p.kind }));
    this.places = [...this.favourites, ...others].map((p) => ({ ...p, words: plain(`${p.name} ${KIND_WORDS[p.kind] || ''}`).split(' ') }));
  }

  /** Resolves when the addresses are there; the file is only fetched when someone wants to use it */
  load() {
    if (!this.loading) {
      this.loading = this.fetch().catch((err) => {
        this.loading = null; // try again next time
        throw err;
      });
    }
    return this.loading;
  }

  async fetch() {
    const res = await fetch(URL_);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { towns, streets } = await res.json();
    this.streets = streets.map(([name, town, numbers, deltas]) => {
      const xy = [];
      for (let i = 0, x = 0, y = 0; i < deltas.length; i += 2) xy.push((x += deltas[i]), (y += deltas[i + 1]));
      const text = plain(name);
      return {
        name, town: towns[town], home: town === 0, words: [...text.split(' '), ...plain(towns[town]).split(' ')],
        joined: text.replaceAll(' ', ''), numbers: numbers.split(' '), xy
      };
    });
  }

  /** The address with the i-th number of a street, as a place to go to */
  address(street, i) {
    const town = street.home ? '' : `, ${street.town}`;
    return { x: street.xy[i * 2], y: street.xy[i * 2 + 1], name: `${street.name} ${street.numbers[i]}${town}`, street: street.name, emoji: '📍' };
  }

  findStreets(words) {
    const joined = words.join('');
    const found = [];
    for (const s of this.streets || []) {
      let score;
      if (s.joined === joined) score = 0;
      else if (s.joined.startsWith(joined)) score = 1;
      else if (words.every((w) => s.words.some((name) => name.startsWith(w)))) score = 2;
      else if (joined.length >= 4 && s.joined.includes(joined)) score = 3;
      else continue;
      found.push([score + (s.home ? 0 : 0.5), s]);
    }
    if (!found.length && joined.length >= 4) {
      const max = joined.length >= 8 ? 2 : 1;
      for (const s of this.streets || []) {
        const n = typos(joined, s.joined, max);
        if (n <= max) found.push([10 + n + (s.home ? 0 : 0.5), s]);
      }
    }
    return found.sort((a, b) => a[0] - b[0]).map(([, s]) => s); // a stable sort: the streets are in alphabetical order
  }

  /** What fits the typed text: a list of { place } (somewhere to go) and { street } (pick a number first) */
  search(text) {
    const words = plain(text).split(' ').filter(Boolean);
    if (!words.length) return [];
    // A house number is the first word with a digit in front, after the street
    const at = words.findIndex((w, i) => i > 0 && /^\d/.test(w));
    const number = at > 0 ? words.slice(at).join('') : '';
    const streets = this.findStreets(at > 0 ? words.slice(0, at) : words);
    const results = [];
    if (number) {
      const exact = [];
      const longer = [];
      for (const s of streets) {
        s.numbers.forEach((nr, i) => {
          const n = nr.replace(/[^a-z0-9]/g, '');
          if (n === number) exact.push({ place: this.address(s, i) });
          else if (n.startsWith(number)) longer.push({ place: this.address(s, i) });
        });
      }
      results.push(...exact, ...longer.slice(0, exact.length ? 3 : 5));
    }
    const places = this.places.filter((p) => words.every((w) => p.words.some((name) => name.startsWith(w))));
    results.push(...places.slice(0, 3).map((place) => ({ place })), ...streets.map((street) => ({ street })));
    return results.slice(0, MAX_RESULTS);
  }
}

export class AddressDialog {
  /**
   * deps: { showDialog(html, handlers), go(place), stop(), close(), going(): the name of where you are going, or '',
   * garage(): the nearest garage, always the first choice }
   */
  constructor(book, deps) {
    this.book = book;
    this.deps = deps;
    this.recent = []; // where you went to before, until the game is closed
  }

  open() {
    this.book.load().then(() => this.showResults(), () => {
      const el = document.getElementById('nav-note');
      if (el) el.textContent = 'De huisnummers konden niet laden. Je kunt wel een plek kiezen.';
    });
    const going = this.deps.going();
    this.deps.showDialog(`
      <h2>🚁 Waar vliegen we heen?</h2>
      ${going ? `<button class="btn small" id="nav-stop">✋ Stop met: ${esc(going)}</button>` : ''}
      <label class="field">Straat en huisnummer
        <input id="nav-q" type="text" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false"
          enterkeyhint="search" placeholder="Bijvoorbeeld: Markt 1">
      </label>
      <div id="nav-note" class="nav-note"></div>
      <div id="nav-results"></div>
      <button class="btn small" id="nav-back">Verder rijden ▶</button>
    `, { 'nav-stop': () => this.deps.stop(), 'nav-back': () => this.deps.close() });
    const input = document.getElementById('nav-q');
    input.addEventListener('input', () => this.showResults());
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const [first] = this.search(input.value);
      if (first) this.pick(first);
    });
    this.showResults();
  }

  pick({ place, street }) {
    if (street) {
      this.showNumbers(street);
      return;
    }
    if (!place.garage) this.recent = [place, ...this.recent.filter((p) => p.name !== place.name)].slice(0, MAX_RECENT);
    this.deps.go(place);
  }

  /** The nearest garage comes first when you type "garage" */
  search(text) {
    const word = plain(text);
    const results = this.book.search(text);
    return word.length > 1 && 'garage'.startsWith(word) ? [{ place: this.deps.garage() }, ...results] : results;
  }

  showResults() {
    const input = document.getElementById('nav-q');
    const box = document.getElementById('nav-results');
    if (!input || !box) return; // closed in the meantime
    const text = input.value.trim();
    const note = document.getElementById('nav-note');
    if (!text) {
      note.textContent = 'Typ een straat, of tik op een plek:';
      const names = new Set(this.recent.map((p) => p.name));
      const places = [this.deps.garage(), ...this.recent, ...this.book.favourites.filter((p) => !names.has(p.name))];
      this.fill(box, places.map((place) => ({ place })), 'chips');
      return;
    }
    const results = this.search(text);
    note.textContent = results.length ? '' : this.book.streets ? '🤔 Die straat ken ik niet. Kijk nog eens goed?' : '⏳ Adresboek laden…';
    this.fill(box, results, '');
  }

  fill(box, items, cls) {
    box.className = cls;
    box.replaceChildren(...items.map((item) => {
      const button = document.createElement('button');
      button.className = 'btn';
      const { place, street } = item;
      const extra = place?.garage ? 'de dichtstbijzijnde' : street && !street.home ? street.town : '';
      button.innerHTML = `<span class="emoji">${place ? place.emoji : '🛣️'}</span>
        <span class="label">${place?.garage ? 'Garage' : esc((place || street).name)}${extra && ` <small${place ? ' style="display:block"' : ''}>${esc(extra)}</small>`}</span>${street ? '<span class="stars">nummer ›</span>' : ''}`;
      button.addEventListener('click', () => this.pick(item));
      return button;
    }));
  }

  /** All house numbers of a street, to tap on. Additions (12a, 12-1) are left out when 12 itself is there: type those */
  showNumbers(street) {
    const input = document.getElementById('nav-q');
    const box = document.getElementById('nav-results');
    input.value = `${street.name} `;
    input.blur(); // puts the keyboard of an iPad away
    document.getElementById('nav-note').textContent = `Welk nummer in de ${street.name}?`;
    const seen = new Set();
    box.className = 'numbers';
    box.replaceChildren(...street.numbers.flatMap((nr, i) => {
      const base = parseInt(nr, 10) || nr;
      if (seen.has(base)) return [];
      seen.add(base);
      const button = document.createElement('button');
      button.className = 'btn';
      button.textContent = nr;
      button.addEventListener('click', () => this.pick({ place: this.book.address(street, i) }));
      return [button];
    }));
    document.getElementById('dialog').scrollTop = 0;
  }
}
