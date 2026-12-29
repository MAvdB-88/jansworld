/**
 * The song that plays while you ride the fatbike: a cheerful Dutch party song, words and tune made for this game. It
 * goes round and round (loopSong.js). The music is worked out here; the singing is a recording of a computer voice, made
 * by scripts/goudaracer/sing-fatbike-song.py: run that again when the words or the tune change. The words are on the
 * screen, to sing along with.
 */

import { LoopSong, level } from './loopSong.js';

const BPM = 140;
const EIGHTH = 30 / BPM; // seconds
const LINE = 16; // eighths: two bars
const RATE = 44100;
const SINGING = `${import.meta.env.BASE_URL}goudaracer/fatbike-zang.mp3`;
const MARK = 0.25; // seconds from the tick in that file to the start of the song
const LOUD = 0.8; // the singing, compared to the music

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
  let at = 0;
  for (const [, midi, length] of LINES[l]) {
    tone('square', hertz(midi), at * EIGHTH, length * EIGHTH * 0.8, 0.045);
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

/** Loads the singing: its samples, from the first beat of the song on. Null when that does not work: then only the music plays */
async function loadSinging() {
  try {
    const response = await fetch(SINGING);
    if (!response.ok) throw new Error(response.status);
    const file = await response.arrayBuffer();
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const sound = await new Promise((done, failed) => new Offline(1, 1, RATE).decodeAudioData(file, done, failed));
    const wave = sound.getChannelData(0);
    // Browsers put a different bit of silence before an mp3, so look for the tick
    const tick = wave.findIndex((v) => Math.abs(v) > 0.3);
    return wave.subarray(tick + Math.round(MARK * RATE));
  } catch (err) {
    console.warn('No singing:', err);
    return null;
  }
}

/** Works out the whole song, and resolves with it as an AudioBuffer of ctx */
export async function render(ctx) {
  const loading = loadSinging();
  const lines = [];
  for (let l = 0; l < LINES.length; l++) lines.push(await renderLine(l));
  const made = ctx.createBuffer(1, lines.reduce((n, line) => n + line.length, 0), RATE);
  const wave = made.getChannelData(0);
  lines.forEach((line, l) => wave.set(line, l * line.length));
  const singing = await loading;
  if (singing) for (let i = Math.min(wave.length, singing.length) - 1; i >= 0; i--) wave[i] += singing[i] * LOUD;
  level(wave);
  return made;
}

const loop = new LoopSong(render, 0.3);
export const prepareSong = () => loop.prepare();
/** Call it all the time: on while you are riding the fatbike */
export const setSong = (on) => loop.set(on);

/** The line that is being sung, as { sung, rest }, or null when it is quiet */
export function songText() {
  if (loop.at === null) return null;
  const at = loop.at / EIGHTH;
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
