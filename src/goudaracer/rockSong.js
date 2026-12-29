/**
 * The music of the guitar car: a thrash metal song made for this game. It is a recording (gitaarauto.mp3) of real strings
 * and drums through a model of a real amplifier, made by scripts/goudaracer/play-guitar-car-song.py: run that again when
 * the song changes. How it is played round and round is in loopSong.js.
 */

import { LoopSong, RATE, loadRecording } from './loopSong.js';

// The same as in that script
const BPM = 160;
const BARS = 40;

export const BEAT = 60 / BPM; // seconds

/** Loads the song, and resolves with it as an AudioBuffer of ctx: exactly its bars, so that it goes round without a gap */
export async function render(ctx) {
  const channels = await loadRecording('gitaarauto.mp3');
  const length = Math.round(BARS * 4 * BEAT * RATE);
  const made = ctx.createBuffer(channels.length, length, RATE);
  channels.forEach((wave, i) => made.getChannelData(i).set(wave.subarray(0, length)));
  return made;
}

export const rockSong = new LoopSong(render, 0.3);
