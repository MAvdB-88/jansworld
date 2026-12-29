/**
 * A song of our own that goes round and round while you ride (fatbikeSong.js, rockSong.js). It is worked out once,
 * as sound, so nothing has to be computed while you ride; it goes on where it stopped.
 */

import { context } from './audio.js';

const FADE = 0.12; // seconds

/** Always as loud, whatever the compressor of this browser made of it */
export function level(wave) {
  let peak = 0.01;
  for (let i = 0; i < wave.length; i++) peak = Math.max(peak, Math.abs(wave[i]));
  for (let i = 0; i < wave.length; i++) wave[i] *= 0.9 / peak;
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
