/**
 * A song of our own that goes round and round while you ride (fatbikeSong.js, rockSong.js). It is worked out or
 * loaded once, as sound, so nothing has to be computed while you ride; it goes on where it stopped.
 */

import { context } from './audio.js';

export const RATE = 44100; // samples in a second, in every song
const MARK = 0.25; // seconds
const FADE = 0.12; // seconds

/** Always as loud, whatever the compressor of this browser made of it */
export function level(wave) {
  let peak = 0.01;
  for (let i = 0; i < wave.length; i++) peak = Math.max(peak, Math.abs(wave[i]));
  for (let i = 0; i < wave.length; i++) wave[i] *= 0.9 / peak;
}

/**
 * Loads a recording that belongs in a song. Resolves with a list of samples for every channel, from the first beat of
 * the song on: browsers put a different bit of silence before an mp3, so there is a tick MARK seconds before that beat
 */
export async function loadRecording(name) {
  const response = await fetch(`${import.meta.env.BASE_URL}goudaracer/${name}`);
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  const file = await response.arrayBuffer();
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const sound = await new Promise((done, failed) => new Offline(1, 1, RATE).decodeAudioData(file, done, failed));
  const channels = Array.from({ length: sound.numberOfChannels }, (_, i) => sound.getChannelData(i));
  const tick = channels[0].findIndex((v) => Math.abs(v) > 0.3);
  return channels.map((wave) => wave.subarray(tick + Math.round(MARK * RATE)));
}

export class LoopSong {
  /** render(ctx) resolves with the song as an AudioBuffer */
  constructor(render, volume) {
    this.render = render;
    this.volume = volume;
    this.song = null;
    this.rendering = null;
    this.playing = null; // { source, gain, started }
    this.position = 0; // seconds into the song
    // Not from a page nobody is looking at
    document.addEventListener('visibilitychange', () => document.hidden && this.stop());
  }

  /** Works the song out, for when you ride off. Without it when this browser cannot do it */
  prepare() {
    const ctx = context();
    if (ctx) this.rendering ||= this.render(ctx).then((made) => (this.song = made), (err) => console.warn('No song:', err));
  }

  stop() {
    if (!this.playing) return;
    const { source, gain } = this.playing;
    const now = context().currentTime;
    this.position = this.at;
    gain.gain.setTargetAtTime(0, now, FADE);
    source.stop(now + FADE * 5);
    this.playing = null;
  }

  /** Call it all the time: on while it should be heard */
  set(on) {
    const ctx = context();
    if (!on || !ctx || document.hidden) {
      this.stop();
      return;
    }
    if (this.playing || !this.song) return;
    const source = ctx.createBufferSource();
    source.buffer = this.song;
    source.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = this.volume;
    source.connect(gain).connect(ctx.destination);
    source.start(0, this.position);
    this.playing = { source, gain, started: ctx.currentTime - this.position };
  }

  /** Seconds into the song now, or null when it is quiet */
  get at() {
    return this.playing ? (context().currentTime - this.playing.started) % this.song.duration : null;
  }
}
