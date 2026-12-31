/**
 * Mirakel, your drama club in the Chocoladefabriek: the front camera is a magic mirror that fills the screen. In a
 * show you act out six feelings, one after the other, and hold each of them for a moment. How many you manage gives
 * stars and dragons. You can also just try out faces. faceReader.js looks at your face, emotions.js judges it.
 *
 * The small photos at the end of a show are only on the screen: they are never stored.
 */

import * as sound from './audio.js';
import { FaceReader, prepareFaceReader } from './faceReader.js';
import { EMOTIONS, scoreOf, bestMatch, normalFace } from './emotions.js';

export const DRAGONS = [0, 3, 6, 10]; // for 0 to 3 stars
const STARS = [2, 4, 6]; // feelings you need for 1, 2 and 3 stars
const ROUNDS = 6;
const ROUND_TIME = 12; // seconds for every feeling; the clock waits while your face is not in the mirror
const HOLD = 0.8; // seconds you have to hold it
const STRICT = 0.62; // how good it has to be at first ...
const LENIENT = 0.42; // ... and at the end of the round
const TIP_AFTER = 4;
const NORMAL_LOOKS = 12; // looks at your normal face before the show
const BRAVO_TIME = 1.6;
const PHOTO = 180; // pixels
const INK = '#2a2230';

const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Six different feelings, starting with an easy one */
export function program(random = Math.random) {
  const rest = EMOTIONS.slice(1);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [EMOTIONS[0], ...rest].slice(0, ROUNDS);
}

export const starsFor = (done) => STARS.filter((s) => done >= s).length;

/** What to say when the camera or the program does not work */
function trouble(err) {
  if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') {
    return ['🙈 De spiegel mag niet kijken', 'De camera staat uit voor dit spel. Vraag een volwassene om hem aan te zetten: tik in Safari links in de adresbalk op het menu van de website, en zet Camera op “Sta toe”.'];
  }
  if (err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError') return ['📷 Geen camera gevonden', 'Voor de toneelclub heb je een iPad, telefoon of computer met een camera nodig.'];
  if (err?.name === 'NotReadableError') return ['📷 De camera is bezet', 'Misschien gebruikt een andere app hem. Sluit die app en probeer het nog eens.'];
  return ['🪞 De spiegel is beslagen', 'Het laden lukte niet. Kijk of je internet hebt en probeer het nog eens.'];
}

export class DramaClub {
  /** deps: showDialog(html, handlers), hideDialog(), earn(dragons), tally, done() when you step off the stage */
  constructor(root, deps) {
    this.deps = deps;
    this.root = root;
    this.canvas = root.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.reader = new FaceReader(root.querySelector('video'));
    this.open = false;
    root.querySelector('button').addEventListener('click', () => this.choose());
    window.addEventListener('resize', () => this.open && this.layout());
    // Away from the game: the camera goes off
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.open) this.choose();
    });
  }

  /** What do you want to do? */
  choose() {
    this.close();
    prepareFaceReader().catch(() => {}); // loads while you read; play() tells it when that fails
    this.deps.showDialog(`
      <h2>🎭 Toneelclub Mirakel</h2>
      <p>“Speel zes gevoelens voor de toverspiegel! Kun jij kijken alsof je blij, boos of verrast bent?”</p>
      <button class="btn primary" id="th-show">Optreden! 🐉</button>
      <button class="btn" id="th-free"><span class="emoji">🪞</span><span class="label">Vrij oefenen<br><small>Trek gekke gezichten</small></span></button>
      <button class="btn small" id="th-stop">Van het podium af</button>
      <p class="private">📷 De toverspiegel gebruikt de camera. De beelden blijven op dit apparaat: er wordt niets bewaard of verstuurd.</p>
    `, { 'th-show': () => this.play(true), 'th-free': () => this.play(false), 'th-stop': () => this.deps.done() });
  }

  async play(show) {
    this.deps.hideDialog();
    Object.assign(this, {
      show, phase: 'loading', looks: [], rest: null, face: null, level: 0, held: 0, done: 0, photos: [], round: -1, time: 0, guess: null
    });
    this.program = program();
    this.root.classList.remove('hidden');
    this.open = true;
    this.layout();
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    this.raf = requestAnimationFrame(() => this.frame());
    try {
      if (await this.reader.start()) this.phase = 'normal';
    } catch (err) {
      if (this.open) this.fail(err);
    }
  }

  fail(err) {
    console.warn('Mirakel:', err);
    const { show } = this;
    this.close();
    const [title, text] = trouble(err);
    this.deps.showDialog(`
      <h2>${title}</h2>
      <p>${text}</p>
      <button class="btn primary" id="th-again">Nog een keer proberen</button>
      <button class="btn small" id="th-stop">Van het podium af</button>
    `, { 'th-again': () => this.play(show), 'th-stop': () => this.deps.done() });
  }

  /** Off the screen, and the camera off */
  close() {
    this.open = false;
    cancelAnimationFrame(this.raf);
    this.reader.stop();
    this.root.classList.add('hidden');
  }

  layout() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.dpr = dpr;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
  }

  // ---------- Every frame ----------

  frame() {
    if (!this.open) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    try {
      const face = this.reader.look(now);
      if (face !== undefined) this.face = face;
      this.update(dt, face);
    } catch (err) {
      this.fail(err);
    }
    if (!this.open) return;
    this.draw(now / 1000);
    this.raf = requestAnimationFrame(() => this.frame());
  }

  /** fresh: a new look at your face, null when nobody is there, undefined when there was no new look */
  update(dt, fresh) {
    if (this.phase === 'normal') {
      if (fresh) this.looks.push(fresh);
      if (this.looks.length < NORMAL_LOOKS) return;
      this.rest = normalFace(this.looks);
      if (this.show) this.nextRound();
      else this.phase = 'free';
      return;
    }
    if (this.phase === 'free') {
      if (fresh !== undefined) this.guess = fresh ? bestMatch(fresh, this.rest) : null;
      return;
    }
    if (this.phase === 'act') {
      if (!this.face) return;
      this.time += dt;
      if (fresh) this.level += (scoreOf(this.emotion, fresh, this.rest) - this.level) * 0.5;
      const good = this.level >= STRICT + (LENIENT - STRICT) * Math.min(1, this.time / ROUND_TIME);
      this.held = Math.max(0, this.held + (good ? dt : -dt * 0.7));
      if (this.held >= HOLD) this.bravo();
      else if (this.time > ROUND_TIME && !good) this.missed();
      return;
    }
    if (this.phase === 'bravo' || this.phase === 'missed') {
      this.time += dt;
      if (this.time > BRAVO_TIME) this.nextRound();
    }
  }

  nextRound() {
    this.round++;
    if (this.round >= this.program.length) {
      this.finish();
      return;
    }
    this.emotion = this.program[this.round];
    this.scene = pick(this.emotion.scenes);
    Object.assign(this, { phase: 'act', time: 0, level: 0, held: 0 });
    sound.stick(0);
  }

  bravo() {
    this.done++;
    this.deps.tally.see(`role_${this.emotion.id}`);
    this.photos.push({ emotion: this.emotion, src: this.photo() });
    Object.assign(this, { phase: 'bravo', time: 0 });
    sound.correct(); // you also hear it with your eyes closed
    sound.cheer();
  }

  missed() {
    Object.assign(this, { phase: 'missed', time: 0 });
    sound.bump();
  }

  /** The middle of the mirror as a small picture, for the end of the show */
  photo() {
    const { video } = this.reader;
    const size = Math.min(video.videoWidth, video.videoHeight);
    const c = document.createElement('canvas');
    c.width = PHOTO;
    c.height = PHOTO;
    const ctx = c.getContext('2d');
    ctx.translate(PHOTO, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, (video.videoWidth - size) / 2, (video.videoHeight - size) / 2, size, size, 0, 0, PHOTO, PHOTO);
    return c.toDataURL('image/jpeg', 0.8);
  }

  finish() {
    const { done, photos } = this;
    const stars = starsFor(done);
    const earned = DRAGONS[stars];
    this.deps.tally.count('shows');
    this.deps.tally.best('stars_show', stars);
    this.close();
    if (earned) {
      this.deps.earn(earned);
      sound.fanfare();
    }
    this.photos = [];
    this.deps.showDialog(`
      <div class="big">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <h2>${['Oefening baart kunst!', 'Goed gespeeld!', 'Bravo! Wat een acteur!', 'BRAVO! Een staande ovatie!'][stars]}</h2>
      <div class="faces">${photos.map((p) => `<figure><img src="${p.src}" alt=""><figcaption>${p.emotion.emoji}</figcaption></figure>`).join('')}</div>
      <p>${done} van de ${ROUNDS} gevoelens gelukt.<br>
      ${earned ? `🐉 Je verdient ${earned} draken!` : 'De regisseur zegt: “Overdrijf maar lekker, en probeer het nog eens!”'}</p>
      <button class="btn primary" id="th-again">Nog een optreden</button>
      <button class="btn small" id="th-choose">Iets anders doen</button>
      <button class="btn small" id="th-stop">Van het podium af</button>
    `, { 'th-again': () => this.play(true), 'th-choose': () => this.choose(), 'th-stop': () => this.deps.done() });
  }

  // ---------- Drawing ----------

  draw(now) {
    const { ctx, w, h, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#2b1a3a';
    ctx.fillRect(0, 0, w, h);
    this.drawMirror();
    this.drawCurtains(now);
    const u = Math.max(0.55, Math.min(1.15, Math.min(w, h) / 760)); // everything grows with the screen
    if (this.phase === 'loading') this.words('🪞', 'De spiegel wordt wakker…', 'Mag de spiegel de camera gebruiken? Kies dan “Sta toe”.', u);
    else if (this.phase !== 'bravo' && this.phase !== 'missed' && !this.face) this.words('👀', 'Waar ben je?', 'Zorg dat je hele gezicht in de spiegel past, met genoeg licht.', u);
    else if (this.phase === 'normal') this.words('😐', 'Kijk eerst heel gewoon…', 'De spiegel leert je gezicht kennen.', u, this.looks.length / NORMAL_LOOKS);
    else if (this.phase === 'free') this.words(this.guess?.emoji || '😐', this.guess ? `Ik zie: ${this.guess.name}!` : 'Trek een gek gezicht!', EMOTIONS.map((e) => e.emoji).join(' '), u);
    else if (this.phase === 'act') this.drawAct(u);
    else if (this.phase === 'bravo') this.words('👏', 'BRAVO!', `${this.emotion.emoji} Wat kun jij goed ${this.emotion.name} spelen!`, u, 1);
    else this.words(this.emotion.emoji, 'Bijna!', `De volgende keer: ${this.emotion.tip}`, u);
    if (this.phase === 'bravo') this.drawConfetti();
    if (this.round >= 0) this.drawRounds(u);
  }

  /** Yourself, mirrored, filling the screen */
  drawMirror() {
    const { ctx, w, h } = this;
    const { video } = this.reader;
    if (!this.reader.stream || video.readyState < 2) return;
    const scale = Math.max(w / video.videoWidth, h / video.videoHeight);
    const vw = video.videoWidth * scale;
    const vh = video.videoHeight * scale;
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, (w - vw) / 2, (h - vh) / 2, vw, vh);
    ctx.restore();
  }

  drawCurtains(now) {
    const { ctx, w, h } = this;
    const folds = 4;
    const wide = Math.min(w * 0.13, 130);
    for (const side of [0, 1]) {
      for (let i = 0; i < folds; i++) {
        const x = (i * wide) / folds;
        const sway = Math.sin(now * 0.8 + i + side * 2) * 3 * (i / folds);
        ctx.fillStyle = i % 2 ? '#a81f35' : '#c92c46';
        const left = side ? w - x - wide / folds - sway - 1 : x + sway - 1;
        ctx.fillRect(left, 0, wide / folds + 3, h);
      }
    }
    // The valance along the top
    const n = Math.max(6, Math.round(w / 110));
    const r = w / n / 2;
    ctx.fillStyle = '#c92c46';
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 4;
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.ellipse(r + i * r * 2, 0, r, r * 0.62, 0, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    }
  }

  drawAct(u) {
    const tip = this.time > TIP_AFTER;
    this.words(this.emotion.emoji, `Speel: ${this.emotion.name}!`, tip ? `💡 ${this.emotion.tip}` : this.scene, u, this.level, this.held / HOLD);
    // How much time is left
    const { ctx, w, h } = this;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, h - 8, w, 8);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(0, h - 8, w * Math.max(0, 1 - this.time / ROUND_TIME), 8);
  }

  /** The card at the bottom: a big smiley, a title and a line; bar: a meter from 0 to 1; held: turns it green */
  words(emoji, title, line, u, bar = null, held = 0) {
    const { ctx, w, h } = this;
    const cw = Math.min(w - 24, 700 * u);
    const ch = (bar === null ? 130 : 162) * u;
    const x = (w - cw) / 2;
    const y = h - ch - 22;
    ctx.beginPath();
    ctx.roundRect(x, y, cw, ch, 24 * u);
    ctx.fillStyle = 'rgba(255,246,216,0.94)';
    ctx.fill();
    ctx.lineWidth = 4 * u;
    ctx.strokeStyle = held > 0 ? '#2f8f3a' : INK;
    ctx.stroke();
    const size = 92 * u;
    this.text(emoji, x + size * 0.78, y + 66 * u, size * (1 + held * 0.15));
    const left = x + size * 1.5;
    const room = cw - size * 1.5 - 18 * u;
    this.text(title, left, y + 42 * u, 36 * u, room);
    this.text(line, left, y + 88 * u, 23 * u, room);
    if (bar === null) return;
    ctx.beginPath();
    ctx.roundRect(x + 22 * u, y + 124 * u, cw - 44 * u, 20 * u, 10 * u);
    ctx.fillStyle = 'rgba(42,34,48,0.2)';
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x + 22 * u, y + 124 * u, Math.max(20 * u, (cw - 44 * u) * Math.min(1, bar)), 20 * u, 10 * u);
    ctx.fillStyle = held > 0 || bar >= 1 ? '#2f8f3a' : '#ff8a3d';
    ctx.fill();
  }

  /** Which feelings you have done, along the top */
  drawRounds(u) {
    const { ctx, w } = this;
    const step = 50 * u;
    const y = 74 * u + 10;
    this.program.forEach((e, i) => {
      const x = w / 2 + (i - (this.program.length - 1) / 2) * step;
      const done = this.photos.some((p) => p.emotion === e);
      ctx.beginPath();
      ctx.arc(x, y, 21 * u, 0, Math.PI * 2);
      ctx.fillStyle = done ? '#5dff7a' : i === this.round ? '#ffd23f' : 'rgba(255,255,255,0.55)';
      ctx.fill();
      ctx.lineWidth = 3 * u;
      ctx.strokeStyle = INK;
      ctx.stroke();
      const seen = i <= this.round;
      this.text(done || seen ? e.emoji : '?', x, y + 1, 25 * u, 0, 'center');
    });
  }

  drawConfetti() {
    const { ctx, w, h } = this;
    const colors = ['#ffd23f', '#5dff7a', '#58c4ff', '#ff6fae', '#ff8a3d'];
    for (let i = 0; i < 60; i++) {
      const x = ((i * 137.5) % 100) / 100;
      const fall = this.time * (0.35 + ((i * 53) % 40) / 100) + ((i * 29) % 50) / 100 - 0.4;
      ctx.save();
      ctx.translate(x * w + Math.sin(this.time * 4 + i) * 12, fall * h);
      ctx.rotate(this.time * 5 + i);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(-6, -4, 12, 8);
      ctx.restore();
    }
  }

  /** room: the width it has to fit in, 0 for any */
  text(s, x, y, size, room = 0, align = room ? 'left' : 'center') {
    const { ctx } = this;
    const font = (px) => `800 ${px}px system-ui, sans-serif`;
    ctx.font = font(size);
    const wide = room ? ctx.measureText(s).width : 0;
    if (wide > room) ctx.font = font((size * room) / wide);
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    ctx.fillText(s, x, y);
  }
}
