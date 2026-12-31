/**
 * Your drum lesson in the Garenspinnerij: a drum kit that fills the screen. Tap the drums, with as many fingers
 * as you like. You can drum freely, or play along with a tune: a ring closes in on a drum, and you hit it when
 * the ring touches the edge. How many you hit in time gives stars and dragons.
 *
 * Tunes are old songs that belong to everyone. Everything is counted in eighth notes, 8 to a bar.
 */

import * as sound from './audio.js';

export const DRAGONS = [0, 3, 6, 10]; // for 0 to 3 stars
const STARS = [0.45, 0.7, 0.88]; // how much of the drum part you need for 1, 2 and 3 stars
const WINDOW = 0.19; // seconds too early or too late that still counts
const PERFECT = 0.08;
const STRAY = 0.25; // a hit where there was nothing to hit costs this much of a note
const COUNT_IN = 8; // eighth notes: 1, 2, 3, 4
const AHEAD = 0.12; // seconds that the music is planned ahead, so it never stutters
const INK = '#2a2230';

/** Every drum: place and size on a wide and on a tall screen, and the key on a keyboard */
const PADS = [
  { id: 'crash', name: 'Crash', key: 'q', wide: [-3.75, -1.95, 1.25], tall: [-2, -3.3, 1.2], cymbal: true },
  { id: 'tom1', name: 'Tom', key: 'w', wide: [-1.2, -1.75, 1.08], tall: [-1.1, -1.15, 1], color: '#3586e8' },
  { id: 'tom2', name: 'Tom', key: 'e', wide: [1.2, -1.75, 1.08], tall: [1.1, -1.15, 1], color: '#46b84f' },
  { id: 'ride', name: 'Bekken', key: 'r', wide: [3.75, -1.95, 1.25], tall: [2, -3.3, 1.2], cymbal: true },
  { id: 'hat', name: 'Hi-hat', key: 'a', wide: [-4, 0.95, 1.2], tall: [-2.3, 0.95, 1.1], cymbal: true },
  { id: 'snare', name: 'Snare', key: 's', wide: [-1.4, 0.95, 1.25], tall: [0, 1.05, 1.12], color: '#ff8a3d' },
  { id: 'kick', name: 'Bas', key: 'd', wide: [1.3, 1.1, 1.35], tall: [0, 3.55, 1.3], color: '#e8443a' },
  { id: 'floor', name: 'Vloertom', key: 'f', wide: [4.05, 0.95, 1.25], tall: [2.3, 0.95, 1.1], color: '#b05ce8' }
];
const WIDE = { w: 11, h: 6.8, y: -0.4 }; // the kit in its own units, and the middle of it
const TALL = { w: 7.2, h: 9.8, y: 0.2 };

const C = 60;
const D = 62;
const E = 64;
const F = 65;
const G = 67;
const A = 69;
const REST = 0;

/**
 * tune: [note, eighths, note, eighths, ...]; bass: the lowest note of every bar; drums: for every bar the name of
 * a pattern; a pattern has 8 places for every drum
 */
export const SONGS = [
  {
    id: 'jacob', emoji: '🔔', name: 'Vader Jacob', level: 'makkelijk', bpm: 92,
    tune: [
      C, 2, D, 2, E, 2, C, 2, C, 2, D, 2, E, 2, C, 2, E, 2, F, 2, G, 4, E, 2, F, 2, G, 4,
      G, 1, A, 1, G, 1, F, 1, E, 2, C, 2, G, 1, A, 1, G, 1, F, 1, E, 2, C, 2, C, 2, G - 12, 2, C, 4, C, 2, G - 12, 2, C, 4
    ],
    bass: [C, C, C, C, C, C, C, C],
    patterns: {
      a: { kick: 'x.......', snare: '....x...' },
      b: { kick: 'x...x...', snare: '..x...x.' },
      end: { kick: 'x.......', snare: '..x.....', crash: '....x...' }
    },
    drums: ['a', 'a', 'a', 'a', 'b', 'b', 'a', 'end']
  },
  {
    id: 'kortjakje', emoji: '⭐', name: 'Altijd is Kortjakje ziek', level: 'gemiddeld', bpm: 100,
    tune: [
      C, 2, C, 2, G, 2, G, 2, A, 2, A, 2, G, 4, F, 2, F, 2, E, 2, E, 2, D, 2, D, 2, C, 4,
      G, 2, G, 2, F, 2, F, 2, E, 2, E, 2, D, 4, G, 2, G, 2, F, 2, F, 2, E, 2, E, 2, D, 4,
      C, 2, C, 2, G, 2, G, 2, A, 2, A, 2, G, 4, F, 2, F, 2, E, 2, E, 2, D, 2, D, 2, C, 4
    ],
    bass: [C, F, F, G, C, G, C, G, C, F, F, C],
    patterns: {
      a: { kick: 'x...x...', snare: '..x...x.' },
      hat: { hat: 'x.x.x.x.', kick: 'x.......', snare: '....x...' },
      fill: { snare: 'x.x.....', tom1: '....x...', floor: '......x.' },
      end: { snare: 'x.......', tom1: '..x.....', crash: '....x...', kick: '....x...' }
    },
    drums: ['a', 'a', 'a', 'fill', 'hat', 'hat', 'hat', 'fill', 'a', 'a', 'a', 'end']
  },
  {
    id: 'freude', emoji: '🎆', name: 'Ode aan de Vreugde', level: 'moeilijk', bpm: 116,
    tune: [
      E, 2, E, 2, F, 2, G, 2, G, 2, F, 2, E, 2, D, 2, C, 2, C, 2, D, 2, E, 2, E, 3, D, 1, D, 4,
      E, 2, E, 2, F, 2, G, 2, G, 2, F, 2, E, 2, D, 2, C, 2, C, 2, D, 2, E, 2, D, 3, C, 1, C, 4,
      D, 2, D, 2, E, 2, C, 2, D, 2, E, 1, F, 1, E, 2, C, 2, D, 2, E, 1, F, 1, E, 2, D, 2, C, 2, D, 2, G - 12, 4,
      E, 2, E, 2, F, 2, G, 2, G, 2, F, 2, E, 2, D, 2, C, 2, C, 2, D, 2, E, 2, D, 3, C, 1, C, 4
    ],
    bass: [C, G, C, G, C, G, C, C, G, G, G, G, C, G, C, C],
    patterns: {
      hat: { hat: 'x.x.x.x.', kick: 'x.......', snare: '....x...' },
      rock: { hat: 'x.x.x.x.', kick: 'x..x....', snare: '....x...' },
      ride: { ride: 'x.x.x.x.', kick: 'x...x...', snare: '..x...x.' },
      fill: { snare: 'xx......', tom1: '..xx....', tom2: '....x...', floor: '......x.' },
      hit: { crash: 'x.......', kick: 'x...x...', snare: '..x...x.' },
      end: { snare: 'xx......', tom1: '..x.....', crash: '....x...', kick: '....x...' }
    },
    drums: ['hat', 'hat', 'hat', 'fill', 'hit', 'rock', 'rock', 'fill', 'ride', 'ride', 'ride', 'fill', 'hit', 'rock', 'rock', 'end']
  }
];

/** Everything that sounds in a song, and everything you have to hit; times in seconds after the count-in */
export function score(song) {
  const step = 30 / song.bpm;
  const music = [];
  let at = 0;
  for (let i = 0; i < song.tune.length; i += 2) {
    const [note, length] = [song.tune[i], song.tune[i + 1]];
    if (note !== REST) music.push({ t: at * step, note: note + 12, length: length * step * 0.95, volume: 0.09 });
    at += length;
  }
  song.bass.forEach((note, bar) => {
    for (const half of [0, 4]) music.push({ t: (bar * 8 + half) * step, note: note - 24, length: step * 3, volume: 0.13 });
  });
  for (let i = 0; i < COUNT_IN; i += 2) music.push({ t: (i - COUNT_IN) * step, tick: i / 2 + 1 });
  music.sort((a, b) => a.t - b.t);
  const notes = [];
  song.drums.forEach((name, bar) => {
    for (const [pad, line] of Object.entries(song.patterns[name])) {
      for (let i = 0; i < 8; i++) if (line[i] === 'x') notes.push({ t: (bar * 8 + i) * step, pad, done: null });
    }
  });
  notes.sort((a, b) => a.t - b.t);
  return { step, music, notes, end: song.drums.length * 8 * step + 0.6 };
}

/** 0 to 3 stars for the number of hits, out of total, with stray hits beside them */
export function starsFor(hits, strays, total) {
  const share = (hits - strays * STRAY) / total;
  return STARS.filter((s) => share >= s).length;
}

export class DrumLesson {
  /** deps: showDialog(html, handlers), hideDialog(), earn(dragons), tally, done() when you get up from the kit */
  constructor(root, deps) {
    this.deps = deps;
    this.root = root;
    this.canvas = root.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.open = false;
    this.song = null;
    this.pads = PADS.map((p) => ({ ...p, x: 0, y: 0, r: 0, hit: -9, mark: null }));
    this.keys = window.matchMedia('(hover: hover) and (pointer: fine)').matches; // show the letters
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.touch(e.clientX, e.clientY);
    });
    root.querySelector('button').addEventListener('click', () => this.choose());
    window.addEventListener('resize', () => this.open && this.layout());
    window.addEventListener('keydown', (e) => {
      if (!this.open || e.repeat || e.ctrlKey || e.metaKey) return;
      const pad = this.pads.find((p) => p.key === e.key.toLowerCase());
      if (pad) this.strike(pad);
    });
    // Away from the game: a song would run on without you
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.open && this.song) this.choose();
    });
  }

  /** What do you want to play? */
  choose() {
    this.close();
    const handlers = { 'dr-free': () => this.play(null), 'dr-stop': () => this.deps.done() };
    const songs = SONGS.map((s) => {
      handlers[`dr-${s.id}`] = () => this.play(s);
      return `<button class="btn" id="dr-${s.id}"><span class="emoji">${s.emoji}</span><span class="label">${s.name}<br><small>${s.level}</small></span></button>`;
    }).join('');
    this.deps.showDialog(`
      <h2>🥁 Drumles</h2>
      <p>“Speel je met een liedje mee? Sla op de trommel als de ring de rand raakt!”</p>
      ${songs}
      <button class="btn primary" id="dr-free">Vrij drummen 🥁</button>
      <button class="btn small" id="dr-stop">Opstaan</button>
    `, handlers);
  }

  play(song) {
    this.deps.hideDialog();
    this.song = song;
    this.message = null;
    this.hits = 0;
    this.strays = 0;
    this.row = 0; // hits in a row
    this.bestRow = 0;
    for (const p of this.pads) {
      p.hit = -9;
      p.mark = null;
    }
    this.root.classList.remove('hidden');
    this.open = true;
    this.layout();
    const now = performance.now() / 1000;
    if (song) {
      Object.assign(this, score(song));
      this.nextMusic = 0;
      this.start = now + 0.7 + COUNT_IN * this.step; // the first beat after the count-in
    }
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => this.frame());
  }

  close() {
    this.open = false;
    cancelAnimationFrame(this.raf);
    this.root.classList.add('hidden');
  }

  layout() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    const top = Math.min(84, h * 0.16); // room for the button and the title
    const wide = w > h * 0.95;
    const box = wide ? WIDE : TALL;
    const unit = Math.min((w - 16) / box.w, (h - top - 12) / box.h);
    for (const p of this.pads) {
      const [x, y, r] = wide ? p.wide : p.tall;
      p.x = w / 2 + x * unit;
      p.y = top + (h - top) / 2 + (y - box.y) * unit;
      p.r = r * unit;
    }
    Object.assign(this, { dpr, w, h, top, unit });
  }

  touch(x, y) {
    // The nearest drum, also when you are just beside it
    let best = null;
    let near = 1.15;
    for (const p of this.pads) {
      const d = Math.hypot(x - p.x, y - p.y) / p.r;
      if (d < near) {
        near = d;
        best = p;
      }
    }
    if (best) this.strike(best);
  }

  strike(pad) {
    const now = performance.now() / 1000;
    sound.unlockAudio();
    sound.drum(pad.id);
    pad.hit = now;
    if (!this.song) return;
    const t = now - this.start;
    let note = null;
    for (const n of this.notes) {
      if (n.t > t + WINDOW) break;
      if (n.pad === pad.id && !n.done && Math.abs(n.t - t) <= WINDOW && (!note || Math.abs(n.t - t) < Math.abs(note.t - t))) note = n;
    }
    if (note) {
      note.done = 'hit';
      this.hits++;
      this.row++;
      this.bestRow = Math.max(this.bestRow, this.row);
      const off = t - note.t;
      const perfect = Math.abs(off) < PERFECT;
      pad.mark = { text: perfect ? 'TOP!' : off < 0 ? 'Iets later' : 'Iets sneller', color: perfect ? '#5dff7a' : '#ffe14d', time: now };
    } else if (t > -WINDOW) {
      this.strays++;
      this.row = 0;
    }
  }

  frame() {
    if (!this.open) return;
    const now = performance.now() / 1000;
    if (this.song) this.updateSong(now);
    if (!this.open) return;
    this.draw(now);
    this.raf = requestAnimationFrame(() => this.frame());
  }

  updateSong(now) {
    const t = now - this.start;
    while (this.nextMusic < this.music.length && this.music[this.nextMusic].t < t + AHEAD) {
      const m = this.music[this.nextMusic++];
      const wait = Math.max(0, m.t - t);
      if (m.tick) sound.stick(wait);
      else sound.note(m.note, wait, m.length, m.volume);
    }
    for (const n of this.notes) {
      if (n.t > t - WINDOW) break;
      if (n.done) continue;
      n.done = 'missed';
      this.row = 0;
    }
    if (t > this.end) this.finish();
  }

  finish() {
    const { song, hits, notes, bestRow } = this;
    const stars = starsFor(hits, this.strays, notes.length);
    const earned = DRAGONS[stars];
    const { tally } = this.deps;
    tally.count(`n_${song.id}`);
    tally.count('drumhits', hits);
    tally.best(`stars_${song.id}`, stars);
    tally.best('drumrow', bestRow);
    this.close();
    if (earned) {
      this.deps.earn(earned);
      sound.fanfare();
    }
    const next = stars >= 2 ? SONGS[SONGS.indexOf(song) + 1] : null;
    this.deps.showDialog(`
      <div class="big">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <h2>${['Oefening baart kunst!', 'Lekker bezig!', 'Wat een ritme!', 'Boem tsjak! Je bent een echte drummer!'][stars]}</h2>
      <p>${hits} van de ${notes.length} slagen raak, ${bestRow} achter elkaar.<br>
      ${earned ? `🐉 Je verdient ${earned} draken!` : 'De leraar zegt: “Luister goed naar de tel, en probeer het nog eens!”'}</p>
      ${next ? `<button class="btn primary" id="dr-next">Volgende liedje: ${next.name} ${next.emoji}</button>` : ''}
      <button class="btn ${next ? 'small' : 'primary'}" id="dr-again">Nog een keer</button>
      <button class="btn small" id="dr-choose">Iets anders spelen</button>
      <button class="btn small" id="dr-stop">Opstaan</button>
    `, {
      'dr-next': () => this.play(next), 'dr-again': () => this.play(song),
      'dr-choose': () => this.choose(), 'dr-stop': () => this.deps.done()
    });
  }

  // ---------- Drawing ----------

  draw(now) {
    const { ctx, w, h, dpr, unit } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#4b2f63';
    ctx.fillRect(0, 0, w, h);
    // Spotlights that swing over the stage
    for (const [side, color] of [[0.2, 'rgba(255,214,64,0.10)'], [0.8, 'rgba(90,200,255,0.10)']]) {
      const aim = w * (0.5 + Math.sin(now * 0.7 + side * 9) * 0.3);
      ctx.beginPath();
      ctx.moveTo(w * side, -20);
      ctx.lineTo(aim - w * 0.2, h);
      ctx.lineTo(aim + w * 0.2, h);
      ctx.fillStyle = color;
      ctx.fill();
    }
    for (const p of this.pads) this.drawPad(p, now);
    const size = Math.max(15, Math.min(28, w / 26));
    if (!this.song) {
      this.text('Vrij drummen!', w / 2, this.top / 2, size, '#ffffff');
      return;
    }
    const t = now - this.start;
    for (const n of this.notes) {
      const left = n.t - t;
      if (left > this.lead) break;
      if (!n.done && left > -WINDOW) this.drawRing(n, left);
    }
    for (const p of this.pads) this.drawMark(p, now);
    this.text(`${this.song.emoji} ${this.song.name}`, w / 2, this.top * 0.34, size, '#ffffff');
    // How far the song is
    const bar = Math.min(320, w * 0.4);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(w / 2 - bar / 2, this.top * 0.68, bar, 8);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(w / 2 - bar / 2, this.top * 0.68, bar * Math.max(0, Math.min(1, t / this.end)), 8);
    if (this.row >= 5) this.text(`🔥 ${this.row}`, w - size * 2.4, this.top / 2, size, '#ffd23f');
    if (t < 0 && t > -COUNT_IN * this.step) {
      const count = Math.floor((t + COUNT_IN * this.step) / (2 * this.step)) + 1;
      this.text(String(count), w / 2, h / 2, unit * 2.6, '#ffffff');
    }
  }

  /** Seconds that a ring can be seen before you have to hit */
  get lead() {
    return Math.min(1.3, this.step * 4);
  }

  drawPad(p, now) {
    const { ctx } = this;
    const since = now - p.hit;
    const kick = since < 0.18 ? 1 - since / 0.18 : 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.cymbal && since < 0.7) ctx.rotate(Math.sin(since * 40) * 0.08 * (1 - since / 0.7));
    ctx.scale(1 - kick * 0.07, 1 - kick * 0.07);
    ctx.beginPath();
    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.cymbal ? '#ffc72e' : p.color;
    ctx.fill();
    ctx.lineWidth = Math.max(3, p.r * 0.06);
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (p.cymbal) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(140,84,0,0.45)';
      for (const k of [0.8, 0.6, 0.4]) {
        ctx.beginPath();
        ctx.arc(0, 0, p.r * k, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.82, 0, Math.PI * 2);
      ctx.fillStyle = '#fff6d8';
      ctx.fill();
      ctx.stroke();
    }
    if (kick) {
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${kick * 0.7})`;
      ctx.fill();
    }
    ctx.restore();
    this.text(p.name, p.x, p.y, p.r * 0.32, INK, false);
    if (this.keys) this.text(p.key.toUpperCase(), p.x, p.y + p.r * 0.45, p.r * 0.24, 'rgba(42,34,48,0.55)', false);
  }

  /** The ring that closes in on a drum; it touches the edge when you have to hit */
  drawRing(note, left) {
    const { ctx } = this;
    const p = this.pads.find((q) => q.id === note.pad);
    const far = Math.max(0, left / this.lead);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1 + far * 0.9), 0, Math.PI * 2);
    const now = left < PERFECT;
    ctx.lineWidth = Math.max(4, p.r * (now ? 0.16 : 0.1));
    ctx.globalAlpha = 1 - far * 0.7;
    ctx.strokeStyle = now ? '#ffffff' : p.cymbal ? '#ffc72e' : p.color; // so you see which drum it belongs to
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  drawMark(p, now) {
    if (!p.mark) return;
    const t = (now - p.mark.time) / 0.6;
    if (t > 1) return;
    this.ctx.globalAlpha = 1 - t * t;
    this.text(p.mark.text, p.x, p.y - p.r * (0.5 + t * 0.5), p.r * 0.42, p.mark.color);
    this.ctx.globalAlpha = 1;
  }

  text(s, x, y, size, color, edge = true) {
    const { ctx } = this;
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (edge) {
      ctx.lineWidth = size * 0.22;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = INK;
      ctx.strokeText(s, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }
}
