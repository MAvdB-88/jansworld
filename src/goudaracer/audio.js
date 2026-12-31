/**
 * Small synthesised sounds: bicycle bell, car horn, police siren, whistle and a happy tune.
 * Audio starts after the first touch (browsers require that).
 */

let ctx = null;
let siren = null;

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
}

/** For music of its own (fatbikeSong.js): null until the first touch */
export const context = () => ctx;

export function tone(freq, start, duration, { type = 'sine', volume = 0.2, endFreq } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + duration);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

export function bell() {
  for (const start of [0, 0.18]) {
    tone(2350, start, 0.5, { volume: 0.12 });
    tone(3120, start, 0.35, { volume: 0.06 });
  }
}

export function horn() {
  tone(392, 0, 0.45, { type: 'square', volume: 0.07 });
  tone(494, 0, 0.45, { type: 'square', volume: 0.05 });
}

/** The horn of a ship */
export function shipHorn() {
  tone(116, 0, 1, { type: 'sawtooth', volume: 0.09 });
  tone(146, 0, 1, { type: 'sawtooth', volume: 0.07 });
}

/** The bell of a boat: ting-ting */
export function shipBell() {
  for (const start of [0, 0.28]) {
    tone(1245, start, 0.9, { volume: 0.13 });
    tone(3340, start, 0.4, { volume: 0.04 });
  }
}

/** Hel-lo! */
export function hello() {
  tone(520, 0, 0.14, { type: 'triangle', volume: 0.14, endFreq: 660 });
  tone(700, 0.16, 0.24, { type: 'triangle', volume: 0.14, endFreq: 520 });
}

/** An angry teacher: two sharp notes and a grumble */
export function angry() {
  tone(740, 0, 0.12, { type: 'square', volume: 0.06 });
  tone(740, 0.16, 0.22, { type: 'square', volume: 0.06, endFreq: 520 });
  tone(140, 0.1, 0.4, { type: 'sawtooth', volume: 0.06, endFreq: 90 });
}

/** Oh no: dragons lost */
export function sad() {
  [440, 392, 349, 262].forEach((f, i) => tone(f, i * 0.16, 0.3, { type: 'triangle', volume: 0.14 }));
}

/** A right answer in the quiz */
export function correct() {
  tone(784, 0, 0.15, { type: 'triangle', volume: 0.14 });
  tone(1175, 0.12, 0.35, { type: 'triangle', volume: 0.14 });
}

/** The alarm of a car that is being stolen */
export function alarm() {
  for (let i = 0; i < 6; i++) tone(i % 2 ? 740 : 988, i * 0.16, 0.15, { type: 'square', volume: 0.05 });
}

/** A car door */
export function door() {
  tone(210, 0, 0.09, { type: 'square', volume: 0.06, endFreq: 120 });
  tone(95, 0.09, 0.16, { type: 'triangle', volume: 0.25, endFreq: 55 });
}

export function whistle() {
  tone(2800, 0, 0.25, { volume: 0.12, endFreq: 3000 });
  tone(2800, 0.3, 0.5, { volume: 0.12, endFreq: 2600 });
}

/** Click and whine of a speed camera flash */
export function cameraFlash() {
  tone(1200, 0, 0.05, { type: 'square', volume: 0.08 });
  tone(900, 0.04, 0.45, { volume: 0.1, endFreq: 3800 });
}

export function bump() {
  tone(110, 0, 0.18, { type: 'triangle', volume: 0.25, endFreq: 60 });
}

export function fanfare() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.35, { type: 'triangle', volume: 0.15 }));
}

/** Countdown beep: low for 3, 2, 1 and high for go */
export function beep(high = false) {
  tone(high ? 1320 : 660, 0, high ? 0.5 : 0.18, { type: 'square', volume: 0.06 });
}

/** Boing: the monster truck bounces over a car */
export function boing() {
  tone(180, 0, 0.35, { type: 'triangle', volume: 0.2, endFreq: 520 });
  tone(90, 0, 0.2, { type: 'square', volume: 0.05, endFreq: 60 });
}

/** A burst of noise through a filter that slides from one pitch to another: wind and water */
export function rush(start, duration, { from = 400, to = 1600, volume = 0.15 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + duration);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t);
}

/** The lasers of the robot */
export function laser() {
  for (const start of [0, 0.05]) tone(1900, start, 0.2, { type: 'sawtooth', volume: 0.06, endFreq: 180 });
}

/** A tree catches fire */
export function flames() {
  rush(0.1, 1.4, { from: 900, to: 350, volume: 0.22 });
}

/** The dragon breathes fire */
export function fireBreath() {
  rush(0, 1.1, { from: 500, to: 1300, volume: 0.3 });
  rush(0.1, 1, { from: 1800, to: 500, volume: 0.15 });
}

/** The dragon roars: low and rough */
export function roar() {
  for (const [freq, volume] of [[118, 0.16], [87, 0.16], [59, 0.14]]) {
    tone(freq * 0.8, 0, 0.18, { type: 'sawtooth', volume: volume * 0.6, endFreq: freq * 1.5 });
    tone(freq * 1.5, 0.14, 1.1, { type: 'sawtooth', volume, endFreq: freq * 0.55 });
  }
  rush(0.05, 1.2, { from: 700, to: 180, volume: 0.4 });
}

/** Sleeping on the yacht: two long snores */
export function snore() {
  for (const at of [0, 1.25]) {
    tone(70, at, 0.55, { type: 'sawtooth', volume: 0.1, endFreq: 95 });
    tone(620, at + 0.65, 0.4, { type: 'sine', volume: 0.04, endFreq: 380 });
  }
}

/** The shark truck swallows a car: snap, and gulp */
export function chomp() {
  tone(300, 0, 0.09, { type: 'square', volume: 0.09, endFreq: 90 });
  rush(0, 0.18, { from: 2400, to: 500, volume: 0.3 });
  tone(210, 0.2, 0.28, { type: 'sine', volume: 0.3, endFreq: 70 });
}

/** Excuse me! */
export function burp() {
  for (let i = 0; i < 7; i++) tone(120 - i * 7, i * 0.075, 0.1, { type: 'sawtooth', volume: 0.15, endFreq: 78 - i * 4 });
}

/** The transformer changes: metal parts turning and clicking into place */
export function transform() {
  [330, 262, 392, 294, 523].forEach((f, i) => tone(f, i * 0.11, 0.1, { type: 'square', volume: 0.06, endFreq: f * 1.5 }));
  tone(90, 0.56, 0.22, { type: 'triangle', volume: 0.28, endFreq: 50 });
}

/** The monster truck takes off */
export function takeOff() {
  rush(0, 0.9, { from: 300, to: 2200, volume: 0.25 });
  tone(160, 0, 0.8, { type: 'triangle', volume: 0.14, endFreq: 640 });
}

/** The drone puts a speed camera to sleep: a zap and a yawn */
export function zap() {
  tone(1900, 0, 0.16, { type: 'square', volume: 0.05, endFreq: 500 });
  tone(700, 0.18, 0.5, { type: 'triangle', volume: 0.12, endFreq: 230 });
}

/** The drone winds up its cables */
export function hoist() {
  rush(0, 0.8, { from: 500, to: 1500, volume: 0.12 });
  tone(220, 0, 0.7, { type: 'triangle', volume: 0.12, endFreq: 440 });
}

/** Wheels on the ground, or on a roof */
export function touchDown() {
  tone(95, 0, 0.25, { type: 'triangle', volume: 0.25, endFreq: 50 });
  tone(1500, 0.02, 0.12, { type: 'square', volume: 0.025, endFreq: 1100 });
}

/** Wheee: falling off a roof */
export function fall() {
  tone(1500, 0, 1.05, { volume: 0.13, endFreq: 260 });
}

/** The starting gun */
export function gun() {
  rush(0, 0.35, { from: 2600, to: 300, volume: 0.45 });
  tone(170, 0, 0.18, { type: 'square', volume: 0.12, endFreq: 50 });
}

/** The people in the stand cheer */
export function cheer() {
  rush(0, 1.8, { from: 700, to: 1100, volume: 0.13 });
  rush(0.15, 1.5, { from: 1500, to: 2100, volume: 0.07 });
}

/** One step on the track */
export function step() {
  tone(190, 0, 0.05, { type: 'triangle', volume: 0.12, endFreq: 90 });
}

/** Landing in the sand */
export function sand() {
  rush(0, 0.45, { from: 2600, to: 700, volume: 0.25 });
}

/** The shot flies off */
export function swish() {
  rush(0, 0.4, { from: 500, to: 2400, volume: 0.16 });
}

/** A page of a book turns over */
export function page() {
  rush(0, 0.32, { from: 1800, to: 4200, volume: 0.05 });
}

/** A part of the rocket clicks into place */
export function snap() {
  tone(520, 0, 0.06, { type: 'square', volume: 0.07, endFreq: 760 });
  tone(1050, 0.06, 0.18, { type: 'triangle', volume: 0.14 });
}

/** The rocket takes off, and roars for this many seconds */
export function ignite(seconds) {
  tone(70, 0, 1.2, { type: 'sawtooth', volume: 0.16, endFreq: 150 });
  rush(0, 1.2, { from: 180, to: 900, volume: 0.4 });
  // In pieces, because every rush fades away
  for (let t = 0.6; t < seconds; t += 0.6) rush(t, 1, { from: 700, to: 420, volume: 0.2 });
}

/** A tap that makes the rocket go faster: a higher note the higher it is */
export function boost(step) {
  tone(260 + step * 22, 0, 0.09, { type: 'square', volume: 0.04, endFreq: 420 + step * 30 });
}

/** The rocket has no fire left */
export function sputter() {
  for (let i = 0; i < 4; i++) tone(150 - i * 22, i * 0.17, 0.12, { type: 'square', volume: 0.06, endFreq: 70 });
}

/** A toilet: rush, and gurgle */
export function flush() {
  rush(0, 1.5, { from: 2200, to: 240, volume: 0.3 });
  for (let i = 0; i < 4; i++) tone(170 - i * 22, 1.1 + i * 0.13, 0.12, { volume: 0.1, endFreq: 260 - i * 20 });
}

/** The lift is there */
export function ding() {
  tone(1319, 0, 0.7, { type: 'triangle', volume: 0.12 });
  tone(1047, 0.16, 0.9, { type: 'triangle', volume: 0.1 });
}

/** Something small jumps out, or in */
export function pop() {
  tone(320, 0, 0.09, { volume: 0.22, endFreq: 900 });
}

export function meow() {
  tone(560, 0, 0.22, { type: 'sawtooth', volume: 0.05, endFreq: 900 });
  tone(900, 0.2, 0.4, { type: 'sawtooth', volume: 0.05, endFreq: 430 });
}

/** Beep-boop: a robot says something */
export function robot() {
  [880, 660, 990, 740, 1180].forEach((f, i) => tone(f, i * 0.09, 0.08, { type: 'square', volume: 0.04 }));
}

/** Boooom, and rumbling */
export function rumble() {
  tone(85, 0, 1.3, { type: 'sawtooth', volume: 0.2, endFreq: 38 });
  rush(0, 1.4, { from: 260, to: 110, volume: 0.6 });
}

export function splash() {
  rush(0, 0.7, { from: 1800, to: 350, volume: 0.35 });
}

/** The water cannon of the fire engine, for a moment */
export function waterJet() {
  rush(0, 0.55, { from: 1500, to: 1000, volume: 0.13 });
}

/** A flame goes out: tsss */
export function sizzle() {
  rush(0, 0.9, { from: 5200, to: 2600, volume: 0.2 });
}

/** A sparkly run of notes: you found a dragon */
export function chime() {
  [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, i * 0.06, 0.3, { type: 'triangle', volume: 0.1 }));
  tone(2637, 0.32, 0.45, { volume: 0.06 });
}

export function schoolBell() {
  for (let i = 0; i < 6; i++) tone(1400, i * 0.09, 0.08, { type: 'square', volume: 0.04 });
}

// ---------- Drums and music (drums.js) ----------

let noise = null;
/** A hiss, for snares and cymbals; type and freq are those of the filter it goes through */
function hiss(start, duration, type, freq, volume) {
  if (!ctx) return;
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + start;
  const source = ctx.createBufferSource();
  source.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t, Math.random() * 0.4, duration + 0.05);
}

const DRUMS = {
  kick: () => {
    tone(150, 0, 0.32, { volume: 0.7, endFreq: 42 });
    tone(900, 0, 0.02, { type: 'square', volume: 0.05 });
  },
  snare: () => {
    hiss(0, 0.2, 'highpass', 1500, 0.3);
    tone(230, 0, 0.12, { type: 'triangle', volume: 0.3, endFreq: 150 });
  },
  hat: () => hiss(0, 0.08, 'highpass', 7500, 0.22),
  tom1: () => tone(240, 0, 0.35, { volume: 0.5, endFreq: 130 }),
  tom2: () => tone(185, 0, 0.4, { volume: 0.5, endFreq: 98 }),
  floor: () => tone(125, 0, 0.5, { volume: 0.6, endFreq: 62 }),
  crash: () => {
    hiss(0, 1.4, 'highpass', 4500, 0.26);
    hiss(0, 0.3, 'bandpass', 3000, 0.14);
  },
  ride: () => {
    hiss(0, 0.6, 'highpass', 8000, 0.12);
    tone(3150, 0, 0.5, { type: 'triangle', volume: 0.05 });
  }
};

/** One hit on a drum: kick, snare, hat, tom1, tom2, floor, crash or ride */
export function drum(id) {
  DRUMS[id]?.();
}

/** A note of a tune, by its MIDI number (60 is the middle C) */
export function note(midi, start, duration, volume) {
  tone(440 * 2 ** ((midi - 69) / 12), start, duration, { type: 'triangle', volume });
}

/** Two drum sticks against each other, to count in */
export function stick(start) {
  tone(1900, start, 0.05, { type: 'square', volume: 0.1 });
}

/** Two-tone Dutch siren while the police are chasing */
let rotor = null;
/** The chopping of the helicopter, as long as you fly it */
export function setRotor(on) {
  if (!ctx) return;
  if (on && !rotor) {
    const osc = ctx.createOscillator();
    const chop = ctx.createOscillator();
    const depth = ctx.createGain();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 62;
    chop.type = 'triangle';
    chop.frequency.value = 13;
    gain.gain.value = 0.05;
    depth.gain.value = 0.05;
    chop.connect(depth).connect(gain.gain);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    chop.start();
    rotor = { osc, chop, gain, depth };
  } else if (!on && rotor) {
    const { osc, chop, gain, depth } = rotor;
    for (const g of [gain, depth]) g.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    for (const o of [osc, chop]) o.stop(ctx.currentTime + 0.6);
    rotor = null;
  }
}

export function setSiren(on) {
  if (!ctx) return;
  if (on && !siren) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    gain.gain.value = 0.035;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    let high = false;
    const flip = () => {
      high = !high;
      osc.frequency.setValueAtTime(high ? 870 : 650, ctx.currentTime);
    };
    flip();
    siren = { osc, gain, timer: setInterval(flip, 450) };
  } else if (!on && siren) {
    clearInterval(siren.timer);
    siren.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    siren.osc.stop(ctx.currentTime + 0.5);
    siren = null;
  }
}
