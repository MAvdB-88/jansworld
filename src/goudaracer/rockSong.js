/**
 * The music of the guitar car: heavy rock with a chugging guitar, a double bass drum and a solo. The riffs were made for
 * this game. How it is played round and round is in loopSong.js.
 */

import { LoopSong, level } from './loopSong.js';

const BPM = 152;
const STEP = 15 / BPM; // seconds: a sixteenth
const BAR = 16; // steps
const RATE = 44100;

const _ = null;
// Every part is two bars. riff: a note (MIDI) for every step, on E short and muffled; chords: one for every half bar;
// solo: a note for every other step
const PARTS = [
  {
    riff: [40, 40, _, 40, 40, _, 43, _, 40, 40, _, 40, 46, 45, 43, _, 40, 40, _, 40, 40, _, 43, _, 45, _, 43, _, 38, _, 39, _],
    kick: 'x..xx...x..xx...x..xx...x.x.x.x.'
  },
  {
    riff: [40, 40, _, 40, 40, _, 47, _, 40, 40, _, 40, 46, _, 45, _, 40, 40, _, 40, 43, _, 45, _, 46, 46, 45, 45, 43, 43, 42, 42],
    kick: 'x..xx...x..xx...x..xx...xxxxxxxx'
  },
  {
    chords: [40, 36, 43, 38],
    solo: [76, 79, 83, 79, 76, _, 79, 81, 83, _, 81, 79, 78, _, 74, _],
    kick: 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.'
  },
  {
    chords: [40, 36, 45, 47],
    solo: [76, 79, 83, 86, 88, _, 86, 83, 84, 83, 81, 79, 78, 81, 83, _],
    kick: 'x.x.x.x.x.x.x.x.x.x.x.x.xxxxxxxx'
  }
];
const ORDER = [0, 1, 0, 1, 2, 3, 2, 3];

const hertz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** The growl of an amplifier turned up too far */
function growl(amount) {
  const curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / 512) - 1) * amount);
  return curve;
}

async function renderPart(part) {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const seconds = BAR * 2 * STEP;
  const ctx = new Offline(1, Math.round(seconds * RATE), RATE);
  const out = ctx.createDynamicsCompressor();
  out.connect(ctx.destination);
  const filter = (type, freq, to, gain = 0) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.gain.value = gain;
    f.connect(to);
    return f;
  };
  /** An amplifier with its loudspeaker: everything into it comes out growling */
  const amplifier = (drive, volume, treble) => {
    const gain = ctx.createGain();
    gain.gain.value = volume;
    gain.connect(out);
    const shaper = ctx.createWaveShaper();
    shaper.curve = growl(drive);
    shaper.connect(filter('highpass', 85, filter('peaking', 1600, filter('lowpass', treble, gain), 5)));
    return shaper;
  };
  const guitar = amplifier(9, 0.34, 4200);
  const lead = amplifier(6, 0.17, 5200);

  const noise = ctx.createBuffer(1, RATE, RATE);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  /** From volume down to nothing in length seconds; held: loud until just before the end */
  const shape = (t, length, volume, held) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.004);
    if (held) gain.gain.setValueAtTime(volume * 0.85, t + length * 0.85);
    gain.gain.linearRampToValueAtTime(0, t + length);
    return gain;
  };
  const string = (type, freq, cents, t, length, volume, held, to) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = cents;
    osc.connect(shape(t, length, volume, held)).connect(to);
    osc.start(t);
    osc.stop(t + length);
    return osc;
  };
  /** Root, fifth and octave, on two guitars that are not quite in tune, with a bass under it */
  const power = (midi, t, length, muffled) => {
    const to = muffled ? filter('lowpass', 700, guitar) : guitar;
    for (const n of [0, 7, 12]) for (const cents of [-6, 6]) string('sawtooth', hertz(midi + n), cents, t, length, 0.2, !muffled, to);
    string('triangle', hertz(midi - 12), 0, t, length, 0.3, !muffled, out);
  };
  const hiss = (t, length, type, freq, volume) => {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.connect(shape(t, length, volume, false)).connect(filter(type, freq, out));
    source.start(t, Math.random() * 0.5);
    source.stop(t + length);
  };
  const thump = (t, from, to, length, volume) => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length);
    osc.connect(shape(t, length, volume, false)).connect(out);
    osc.start(t);
    osc.stop(t + length);
  };

  part.riff?.forEach((midi, i) => {
    if (midi === _) return;
    const muffled = midi === 40;
    const length = part.riff[i + 1] === _ && !muffled ? 2 : 1;
    power(midi, i * STEP, length * STEP * 0.92, muffled);
  });
  part.chords?.forEach((midi, i) => power(midi, i * 8 * STEP, 8 * STEP * 0.96, false));
  part.solo?.forEach((midi, i) => {
    if (midi === _) return;
    const length = (part.solo[i + 1] === _ ? 4 : 2) * STEP * 0.97;
    const t = i * 2 * STEP;
    const osc = string('sawtooth', hertz(midi - 12), 0, t, length, 0.5, true, lead);
    // Wobbling the string at the end of a long note
    for (let w = 0.12; w < length; w += 0.045) osc.detune.setValueAtTime((Math.round(w / 0.045) % 2 ? 1 : -1) * 22, t + w);
  });
  for (let i = 0; i < BAR * 2; i++) {
    const t = i * STEP;
    if (part.kick[i] === 'x') {
      thump(t, 170, 45, 0.11, 0.7);
      hiss(t, 0.012, 'highpass', 3000, 0.25);
    }
    if (i % 8 === 4) {
      hiss(t, 0.17, 'bandpass', 2100, 0.9);
      thump(t, 240, 150, 0.1, 0.4);
    }
    if (i % 2 === 0) hiss(t, part.chords ? 0.14 : 0.05, 'highpass', 7500, i % 4 ? 0.12 : 0.2);
  }
  hiss(0, 1.3, 'highpass', 4500, 0.4); // the big cymbal
  return (await ctx.startRendering()).getChannelData(0);
}

/** Works out the whole song, and resolves with it as an AudioBuffer of ctx */
export async function render(ctx) {
  const parts = [];
  for (const part of PARTS) parts.push(await renderPart(part));
  const size = parts[0].length;
  const made = ctx.createBuffer(1, size * ORDER.length, RATE);
  const wave = made.getChannelData(0);
  ORDER.forEach((p, i) => wave.set(parts[p], i * size));
  level(wave);
  return made;
}

export const BEAT = STEP * 4; // seconds
export const rockSong = new LoopSong(render, 0.24);
