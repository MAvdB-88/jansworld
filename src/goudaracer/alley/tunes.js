/**
 * What you hear in café Het Zonnetje, in the Kaarslichtsteeg and under the ground: small synthesised sounds (audio.js), and
 * two tunes of our own that go round and round (loopSong.js): a cosy one for the street, and a polka for the cart.
 */

import * as audio from '../audio.js';
import { LoopSong, RATE, level } from '../loopSong.js';

const { tone, rush } = audio;
const hertz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** A soft pluck, with a bit of its octave */
function pluck(midi, start, length = 0.5, volume = 0.12) {
  tone(hertz(midi), start, length, { type: 'triangle', volume });
  tone(hertz(midi + 12), start, length * 0.5, { volume: volume * 0.35 });
}

const run = (notes, gap, length, volume) => notes.forEach((n, i) => pluck(n, i * gap, length, volume));

/** Someone says something: a few short sounds, high or low for who it is */
function voice(id) {
  const low = [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % 13;
  for (let i = 0; i < 4; i++) tone(hertz(54 + low + ((i * 5 + low) % 7)), i * 0.1, 0.09, { type: 'triangle', volume: 0.09, endFreq: hertz(52 + low + ((i * 3) % 9)) });
}

const OOPS = {
  // A long slide down, for a beard that grows; soft thuds for socks; and so on
  beard: () => tone(700, 0, 0.7, { type: 'triangle', volume: 0.13, endFreq: 190 }),
  socks: () => [0, 0.13, 0.3, 0.42].forEach((t) => tone(170, t, 0.12, { volume: 0.2, endFreq: 80 })),
  sneeze: () => sneeze(),
  chicken: () => [0, 0.16, 0.32, 0.6].forEach((t, i) => tone(i === 3 ? 700 : 560, t, i === 3 ? 0.35 : 0.08, { type: 'square', volume: 0.05, endFreq: i === 3 ? 1150 : 420 })),
  bubbles: () => blub(7),
  green: () => croak()
};

function blub(n = 4) {
  for (let i = 0; i < n; i++) tone(240 + ((i * 97) % 210), i * 0.11, 0.11, { volume: 0.13, endFreq: 520 + ((i * 131) % 300) });
}

function croak() {
  for (const t of [0, 0.3]) for (let i = 0; i < 6; i++) tone(150 + i * 14, t + i * 0.03, 0.035, { type: 'sawtooth', volume: 0.09 });
}

function sneeze() {
  tone(420, 0, 0.35, { type: 'triangle', volume: 0.09, endFreq: 760 });
  rush(0.42, 0.45, { from: 3200, to: 700, volume: 0.35 });
  tone(520, 0.42, 0.25, { type: 'triangle', volume: 0.12, endFreq: 190 });
}

function whoosh() {
  rush(0, 0.7, { from: 380, to: 1900, volume: 0.22 });
}

function cast() {
  whoosh();
  run([69, 74, 76, 81, 86], 0.06, 0.4, 0.07);
}

function coin(n = 0) {
  tone(hertz(88 + (n % 15) * 0.8), 0, 0.09, { type: 'square', volume: 0.028 });
  tone(hertz(93 + (n % 15) * 0.8), 0.05, 0.3, { volume: 0.09 });
}

/** A stone or a heavy door that moves */
const rumble = (seconds, volume = 0.35) => {
  for (let t = 0; t < seconds; t += 0.35) rush(t, 0.6, { from: 150, to: 90, volume });
};

export const tunes = {
  door: audio.door,
  step: () => tone(150, 0, 0.045, { type: 'triangle', volume: 0.07, endFreq: 80 }),
  voice,
  shopBell: () => [1568, 2093].forEach((f, i) => tone(f, i * 0.13, 0.7, { volume: 0.08 })),

  // The gate in the garden
  snore: audio.snore,
  cast,
  oops: (id) => (OOPS[id] || blub)(),
  wake: () => run([62, 66, 69, 74, 78, 81], 0.09, 0.8, 0.11),
  stones: () => {
    rumble(2);
    for (let i = 0; i < 9; i++) tone(240 - (i % 3) * 40, 0.15 + i * 0.21, 0.07, { type: 'square', volume: 0.05, endFreq: 90 });
  },
  through: () => {
    rush(0, 1.1, { from: 300, to: 3200, volume: 0.25 });
    run([74, 78, 81, 86, 90, 93], 0.1, 0.7, 0.08);
  },

  // The street
  whoosh,
  land: () => rush(0, 0.4, { from: 1300, to: 300, volume: 0.2 }),
  hop: () => tone(210, 0, 0.16, { type: 'triangle', volume: 0.13, endFreq: 480 }),
  knock: () => [0, 0.17, 0.34].forEach((t) => tone(190, t, 0.08, { type: 'triangle', volume: 0.3, endFreq: 110 })),
  sparkle: () => run([81, 85, 88, 93, 97], 0.05, 0.35, 0.06),
  quack: () => [0, 0.2, 0.36, 0.6].forEach((t, i) => tone(430 - i * 25, t, 0.13, { type: 'sawtooth', volume: 0.07, endFreq: 260 })),
  goose: () => [0.15, 0.6].forEach((t) => {
    tone(330, t, 0.3, { type: 'sawtooth', volume: 0.09, endFreq: 420 });
    tone(505, t + 0.02, 0.26, { type: 'square', volume: 0.03, endFreq: 610 });
  }),
  jig: () => [74, 78, 81, 78, 83, 81, 78, 74, 76, 79, 83, 79, 86, 85, 81, 86].forEach((n, i) => pluck(n, i * 0.16, 0.22, 0.1)),
  croak,
  sneeze,
  star: (n) => run([74 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][n % 11], 81 + (n % 11)], 0.07, 0.5, 0.1),
  bang: (kind) => {
    rush(0, 0.9, { from: 900, to: 110, volume: 0.42 });
    tone(110, 0, 0.35, { volume: 0.25, endFreq: 40 });
    if (kind === 'dragon') rush(0.15, 1.2, { from: 500, to: 1300, volume: 0.2 });
    else for (let i = 0; i < 7; i++) rush(0.35 + i * 0.08, 0.06, { from: 5200, to: 3600, volume: 0.09 });
  },
  shipBell: audio.shipBell,

  // The shops
  coin,
  buy: () => {
    coin(4);
    run([76, 81, 85, 88], 0.09, 0.45, 0.1);
  },
  no: () => [311, 247].forEach((f, i) => tone(f, i * 0.15, 0.24, { type: 'triangle', volume: 0.12 })),
  pop: () => tone(320, 0, 0.09, { volume: 0.18, endFreq: 900 }),
  page: audio.page,
  hoot: () => [[0, 0.16], [0.32, 0.1], [0.46, 0.5]].forEach(([t, l]) => tone(415, t, l + 0.1, { volume: 0.15, endFreq: 370 })),
  blub: () => blub(),
  chomp: audio.chomp,
  // The wand hums higher the closer you are to the right way to wave it
  wave: (step) => pluck(66 + [0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(8, Math.max(0, Math.round(step) || 0))], 0, 0.3, 0.07),
  match: () => {
    run([69, 73, 76, 81, 85, 88, 93], 0.08, 0.9, 0.1);
    rush(0.1, 1.2, { from: 700, to: 4200, volume: 0.1 });
  },
  fanfare: audio.fanfare,

  // The bank and the cart
  whistle: audio.whistle,
  clack: (strength = 1) => {
    if (strength < 0.04) return;
    for (const t of [0, 0.07]) tone(210, t, 0.04, { type: 'square', volume: 0.035 * Math.min(1, 0.4 + strength), endFreq: 90 });
  },
  jump: () => tone(230, 0, 0.26, { type: 'triangle', volume: 0.13, endFreq: 620 }),
  brake: () => rush(0, 1.3, { from: 3600, to: 1500, volume: 0.13 }),
  whee: () => {
    rush(0, 1.1, { from: 500, to: 2300, volume: 0.17 });
    tone(620, 0, 0.8, { type: 'triangle', volume: 0.07, endFreq: 1250 });
  },
  nice: (n = 1) => run([79 + Math.min(12, n), 86 + Math.min(12, n)], 0.06, 0.22, 0.08),
  bonk: () => {
    tone(260, 0, 0.22, { type: 'triangle', volume: 0.28, endFreq: 95 });
    run([95, 98, 95], 0.12, 0.2, 0.04);
  },
  fall: audio.fall,
  crank: () => [0, 0.05].forEach((t) => tone(720, t, 0.03, { type: 'square', volume: 0.05, endFreq: 380 })),
  vault: () => {
    tone(82, 0, 0.5, { type: 'triangle', volume: 0.35, endFreq: 55 });
    rumble(1.4, 0.28);
  }
};

// ---------- The tunes ----------

/** Notes as 'midi:beats', with r for a rest; four beats in a bar */
const parse = (text) => {
  let at = 0;
  return text.trim().split(/\s+/).map((s) => {
    const [n, beats] = s.split(':');
    const note = { n: n === 'r' ? null : Number(n), at, beats: Number(beats || 1) };
    at += note.beats;
    return note;
  });
};

const CHORDS = {
  Dm: [38, 62, 65, 69], G: [43, 62, 67, 71], C: [36, 60, 64, 67], F: [41, 60, 65, 69],
  D: [38, 62, 66, 69], Em: [40, 59, 64, 67], Bm: [35, 59, 62, 66], A: [33, 61, 64, 69]
};

const STREET = {
  bpm: 102,
  chords: ['Dm', 'G', 'Dm', 'C', 'F', 'C', 'G', 'Dm', 'F', 'C', 'G', 'Dm', 'F', 'G', 'C', 'Dm'],
  tune: parse(`
    69:1.5 74:.5 76:.5 77:.5 74:1    71:1 67:.5 71:.5 74:2         77:1 76:.5 74:.5 69:1 74:1      76:1.5 74:.5 72:2
    81:1 79:.5 77:.5 72:1 77:1       79:1 77:.5 76:.5 72:1 76:1    77:.5 76:.5 74:.5 72:.5 71:1 74:1  74:3 r:1
    72:.5 77:.5 81:1 79:.5 77:.5 81:1  79:1.5 76:.5 72:1 76:1      74:.5 79:.5 83:1 81:.5 79:.5 83:1  81:2 77:1 76:1
    77:1 72:.5 77:.5 81:1 84:1       83:.5 81:.5 79:1 74:1 79:1    76:1 74:.5 72:.5 71:.5 72:.5 76:1  74:3 r:1`),
  lively: false
};

const CART = {
  bpm: 172,
  chords: ['G', 'C', 'D', 'G', 'G', 'Em', 'D', 'G', 'Em', 'Bm', 'C', 'D', 'Em', 'A', 'D', 'D'],
  tune: parse(`
    79:.5 83:.5 86:.5 83:.5 79:.5 83:.5 86:1   84:.5 83:.5 81:.5 79:.5 76:1 79:1   78:.5 81:.5 84:.5 81:.5 78:.5 81:.5 84:1   83:.5 81:.5 79:.5 78:.5 79:1 74:1
    79:.5 83:.5 86:.5 83:.5 79:.5 83:.5 86:1   83:.5 81:.5 79:.5 76:.5 71:1 76:1   84:.5 81:.5 78:.5 84:.5 81:.5 78:.5 74:.5 78:.5   79:1 83:.5 79:.5 79:1 r:1
    76:.5 79:.5 83:1 76:.5 79:.5 83:1   74:.5 78:.5 83:1 78:1 74:1   76:.5 79:.5 84:1 76:.5 79:.5 84:1   78:.5 81:.5 86:1 81:1 78:1
    76:.5 79:.5 83:1 76:.5 79:.5 83:1   85:.5 81:.5 76:.5 81:.5 85:1 81:1   86:.5 84:.5 81:.5 78:.5 74:.5 76:.5 78:.5 81:.5   86:1 86:.5 86:.5 86:1 r:1`),
  lively: true
};

const PART = 4; // bars worked out at a time: faster than the whole tune at once
const TAIL = 1.6; // seconds a part sounds on into the next

/** Works out some bars of a tune, as a list of samples */
async function renderPart(song, from) {
  const beat = 60 / song.bpm;
  const length = PART * 4 * beat;
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new Offline(1, Math.round((length + TAIL) * RATE), RATE);
  const noise = ctx.createBuffer(1, RATE, RATE);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const ring = (t, volume, seconds, to = ctx.destination) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + seconds);
    gain.connect(to);
    return gain;
  };
  const string = (midi, t, seconds, volume, type = 'triangle') => {
    for (const [k, v, wave] of [[1, 1, type], [2, 0.28, 'sine'], [3, 0.1, 'sine']]) {
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.value = hertz(midi) * k;
      osc.connect(ring(t, volume * v, seconds / k ** 0.5));
      osc.start(t);
      osc.stop(t + seconds);
    }
  };
  const tick = (t, freq, volume, seconds) => {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = freq;
    source.connect(filter).connect(ring(t, volume, seconds));
    source.start(t, 0.2, seconds);
  };
  const { lively } = song;
  for (const { n, at, beats } of song.tune) {
    const t = (at - from * 4) * beat;
    if (n === null || t < 0 || t >= length) continue;
    string(n, t, Math.min(TAIL, beats * beat * (lively ? 0.9 : 1.6) + 0.15), 0.3);
    if (!lively && from >= 8) string(n + 12, t + 0.012, 0.5, 0.07, 'sine'); // the second half has a little bell with it
  }
  for (let bar = 0; bar < PART; bar++) {
    const [bass, ...chord] = CHORDS[song.chords[from + bar]];
    for (let i = 0; i < 4; i++) {
      const t = (bar * 4 + i) * beat;
      if (lively) {
        string(i % 2 ? bass + 7 : bass, t, 0.3, 0.42);
        chord.forEach((c) => string(c, t + beat / 2, 0.13, 0.09, 'square'));
        tick(t + beat / 2, 5000, 0.12, 0.05);
        if (i % 2) tick(t, 1800, 0.14, 0.08);
      } else {
        if (i === 0) string(bass, t, 1.2, 0.36);
        if (i === 2) string(bass + 7, t, 0.9, 0.26);
        string(chord[i % 3], t + beat / 2, 0.7, 0.11);
        if (i % 2) chord.forEach((c, j) => string(c, t + j * 0.018, 0.8, 0.075));
        tick(t + beat / 2, 7000, 0.035, 0.05);
      }
    }
  }
  return (await ctx.startRendering()).getChannelData(0);
}

const renderer = (song) => async (ctx) => {
  const part = Math.round(((PART * 240) / song.bpm) * RATE);
  const parts = song.chords.length / PART;
  const made = ctx.createBuffer(1, part * parts, RATE);
  const wave = made.getChannelData(0);
  for (let i = 0; i < parts; i++) {
    const samples = await renderPart(song, i * PART);
    // What still sounds at the end goes on at the beginning, so you do not hear where the tune starts again
    for (let j = 0; j < samples.length; j++) wave[(i * part + j) % wave.length] += samples[j];
  }
  level(wave);
  return made;
};

export const streetSong = new LoopSong(renderer(STREET), 0.2);
export const cartSong = new LoopSong(renderer(CART), 0.22);
