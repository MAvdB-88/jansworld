/**
 * The song that plays while you ride the fatbike: a cheerful Dutch party song, words and tune made for this game. It
 * is worked out once, as sound, when you get on (so nothing has to be computed while you ride), and then goes round
 * and round. A robot voice sings along: every syllable is a buzz through the filters of its vowel. The
 * words are on the screen, to sing along with.
 */

import { context } from './audio.js';

const BPM = 140;
const EIGHTH = 30 / BPM; // seconds
const LINE = 16; // eighths: two bars
const RATE = 44100;
const VOLUME = 0.3;
const FADE = 0.12; // seconds

// Every syllable: the word (a space or hyphen after it as on the screen), the note (MIDI) and how many eighths it lasts
const LINES = [
  [['Ik ', 69, 1], ['stap ', 69, 1], ['op, ', 72, 2], ['ik ', 72, 1], ['zet ', 71, 1], ['mijn ', 69, 2], ['helm ', 69, 2], ['recht!', 65, 4]],
  [['Dik', 67, 2], ['ke ', 64, 2], ['ban', 67, 2], ['den, ', 72, 2], ['lek', 71, 2], ['ker ', 69, 2], ['breed!', 67, 4]],
  [['Al ', 69, 1], ['mijn ', 69, 1], ['vrien', 72, 2], ['den ', 74, 1], ['rij', 72, 1], ['den ', 71, 2], ['mee ', 72, 2], ['nu,', 69, 4]],
  [['zing ', 67, 2], ['maar ', 72, 2], ['mee ', 76, 2], ['als ', 74, 1], ['je ', 72, 1], ['het ', 74, 2], ['weet!', 79, 4]],
  [['Fat', 76, 1], ['bike, ', 79, 3], ['fat', 76, 1], ['bike, ', 79, 3], ['wij ', 74, 2], ['gaan ', 76, 2], ['los!', 74, 3]],
  [['Langs ', 72, 2], ['de ', 72, 2], ['Waag ', 76, 2], ['en ', 74, 2], ['door ', 72, 2], ['het ', 69, 2], ['bos!', 72, 3]],
  [['Fat', 76, 1], ['bike, ', 79, 3], ['fat', 76, 1], ['bike, ', 79, 3], ['kaas ', 79, 2], ['er', 77, 2], ['bij!', 74, 3]],
  [['Heel ', 77, 2], ['Gou', 81, 2], ['da ', 79, 2], ['zingt ', 77, 2], ['met ', 74, 2], ['mij!', 72, 4]]
];
/** Two chords for every line: the notes, the lowest one is the bass */
const Am = [57, 60, 64];
const F = [53, 57, 60];
const C = [48, 55, 64];
const G = [55, 59, 62];
const CHORDS = [Am, F, C, G, Am, F, C, G, C, G, Am, F, C, G, F, C];

/** What the mouth does for a vowel: the pitches (Hz) that come through. The first one that is in the syllable counts */
const VOWELS = [
  ['ike', [600, 1750, 2600]], ['fat', [560, 1800, 2500]], // English words
  ['aa', [800, 1300, 2500]], ['ee', [400, 2100, 2700]], ['ie', [290, 2250, 2900]], ['ij', [600, 1750, 2600]],
  ['oo', [430, 800, 2400]], ['ou', [600, 1000, 2400]], ['a', [730, 1090, 2440]], ['e', [530, 1700, 2480]],
  ['i', [400, 1900, 2550]], ['o', [500, 900, 2500]], ['u', [330, 1500, 2200]]
];

const hertz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Works out one line, as a list of samples. Line by line is a lot faster than the whole song at once */
async function renderLine(l) {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new Offline(1, Math.round(LINE * EIGHTH * RATE), RATE);
  const out = ctx.createDynamicsCompressor();
  out.connect(ctx.destination);
  const noise = ctx.createBuffer(1, RATE, RATE);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  /** Loud at once, a little softer, and gone at the end */
  const shape = (t, length, volume) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.012);
    gain.gain.setValueAtTime(volume, t + length * 0.7);
    gain.gain.linearRampToValueAtTime(0, t + length);
    return gain;
  };
  const tone = (type, freq, t, length, volume, to = out, endFreq = 0) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + length);
    osc.connect(shape(t, length, volume)).connect(to);
    osc.start(t);
    osc.stop(t + length);
  };
  const hiss = (t, length, type, freq, volume) => {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    source.connect(filter).connect(shape(t, length, volume)).connect(out);
    source.start(t, 0.1, length);
  };
  const sing = (word, midi, t, length) => {
    const [, formants] = VOWELS.find(([v]) => word.toLowerCase().includes(v));
    if (/^[bdfgkpstvz]/i.test(word)) hiss(t, 0.05, 'highpass', 3500, 0.12); // the consonant in front
    const gain = shape(t + 0.02, length - 0.02, 1);
    gain.connect(out);
    formants.forEach((freq, i) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = 7;
      const level = ctx.createGain();
      level.gain.value = [1.5, 1, 0.5][i];
      filter.connect(level).connect(gain);
      // Two voices, not quite the same, an octave below the tune
      for (const cents of [-9, 9]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = hertz(midi - 12);
        osc.detune.value = cents;
        osc.connect(filter);
        osc.start(t);
        osc.stop(t + length);
      }
    });
  };

  let at = 0;
  for (const [word, midi, length] of LINES[l]) {
    const t = at * EIGHTH;
    sing(word, midi, t, length * EIGHTH * 0.92);
    tone('square', hertz(midi), t, length * EIGHTH * 0.8, 0.045);
    at += length;
  }
  const chorus = l >= LINES.length / 2;
  CHORDS.slice(l * 2, l * 2 + 2).forEach((chord, bar) => {
    for (let i = 0; i < 8; i++) {
      const t = (bar * 8 + i) * EIGHTH;
      if (i % 2 === 0) {
        tone('sine', 150, t, 0.17, 0.75, out, 45); // boom ...
        if (i % 4 === 2) hiss(t, 0.13, 'bandpass', 1800, 0.4); // ... with a clap on every other beat
      } else {
        // ... tss, with the bass and the chord in between
        hiss(t, 0.05, 'highpass', 8000, 0.16);
        tone('sawtooth', hertz(chord[0] - 12), t, EIGHTH * 0.9, 0.16);
        for (const n of chord) tone('sawtooth', hertz(n + 12), t, EIGHTH * 0.6, chorus ? 0.05 : 0.03);
      }
    }
  });
  return (await ctx.startRendering()).getChannelData(0);
}

/** Works out the whole song, and resolves with it as an AudioBuffer of ctx */
export async function render(ctx) {
  const lines = [];
  for (let l = 0; l < LINES.length; l++) lines.push(await renderLine(l));
  const made = ctx.createBuffer(1, lines.reduce((n, line) => n + line.length, 0), RATE);
  // Always as loud, whatever the compressor of this browser made of it
  const wave = made.getChannelData(0);
  lines.forEach((line, l) => wave.set(line, l * line.length));
  let peak = 0.01;
  for (let i = 0; i < wave.length; i++) peak = Math.max(peak, Math.abs(wave[i]));
  for (let i = 0; i < wave.length; i++) wave[i] *= 0.9 / peak;
  return made;
}

let song = null;
let rendering = null;
let playing = null; // { source, gain, started }
let position = 0; // seconds into the song: it goes on where it stopped

function stop() {
  if (!playing) return;
  const { source, gain } = playing;
  const now = context().currentTime;
  position = (now - playing.started) % song.duration;
  gain.gain.setTargetAtTime(0, now, FADE);
  source.stop(now + FADE * 5);
  playing = null;
}

/** Works the song out, for when you ride off. Without it when this browser cannot do it */
export function prepareSong() {
  const ctx = context();
  if (ctx) rendering ||= render(ctx).then((made) => (song = made), (err) => console.warn('No fatbike song:', err));
}

/** Call it all the time: on while you are riding the fatbike */
export function setSong(on) {
  const ctx = context();
  if (!on || !ctx || document.hidden) {
    stop();
    return;
  }
  if (playing || !song) return;
  const source = ctx.createBufferSource();
  source.buffer = song;
  source.loop = true;
  const gain = ctx.createGain();
  gain.gain.value = VOLUME;
  source.connect(gain).connect(ctx.destination);
  source.start(0, position);
  playing = { source, gain, started: ctx.currentTime - position };
}

/** The line that is being sung, as { sung, rest }, or null when it is quiet */
export function songText() {
  if (!playing) return null;
  const at = ((context().currentTime - playing.started) % song.duration) / EIGHTH;
  const line = LINES[Math.min(LINES.length - 1, Math.floor(at / LINE))];
  let left = at % LINE;
  let sung = '';
  let rest = '';
  for (const [word, , length] of line) {
    if (left >= 0) sung += word;
    else rest += word;
    left -= length;
  }
  return { sung, rest };
}

// Not from a page nobody is looking at
document.addEventListener('visibilitychange', () => document.hidden && stop());
