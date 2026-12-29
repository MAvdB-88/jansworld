/**
 * The music of the guitar car: two metal songs made for this game, one for on the road and a faster, rougher one for in
 * the air. They are recordings (gitaarauto.mp3 and gitaarauto-vliegen.mp3) of real strings and drums through a model of a
 * real amplifier, made by scripts/goudaracer/play-guitar-car-song.py: run that again when a song changes. How it is played round and round is in loopSong.js.
 */

import { LoopSong, RATE, loadRecording } from './loopSong.js';

// Beats per minute and the number of bars: the same as in that script
const ROAD = { file: 'gitaarauto.mp3', bpm: 160, bars: 40 };
const AIR = { file: 'gitaarauto-vliegen.mp3', bpm: 210, bars: 48 };

export const BEAT = 60 / ROAD.bpm; // seconds

/** Loads a song, and resolves with it as an AudioBuffer of ctx: exactly its bars, so that it goes round without a gap */
export async function render(ctx, { file, bpm, bars }) {
  const channels = await loadRecording(file);
  const length = Math.round(((bars * 4 * 60) / bpm) * RATE);
  const made = ctx.createBuffer(channels.length, length, RATE);
  channels.forEach((wave, i) => made.getChannelData(i).set(wave.subarray(0, length)));
  return made;
}

export const rockSong = new LoopSong((ctx) => render(ctx, ROAD), 0.3);
export const flyingSong = new LoopSong((ctx) => render(ctx, AIR), 0.32);
