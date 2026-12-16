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

function tone(freq, start, duration, { type = 'sine', volume = 0.2, endFreq } = {}) {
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

/** A sparkly run of notes: you found a dragon */
export function chime() {
  [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, i * 0.06, 0.3, { type: 'triangle', volume: 0.1 }));
  tone(2637, 0.32, 0.45, { volume: 0.06 });
}

export function schoolBell() {
  for (let i = 0; i < 6; i++) tone(1400, i * 0.09, 0.08, { type: 'square', volume: 0.04 });
}

/** Two-tone Dutch siren while the police are chasing */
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
