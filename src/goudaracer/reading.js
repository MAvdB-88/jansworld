/**
 * Reading in the library: at every reading table is a shelf with a few old children's books. A book lies open on the
 * table, two pages next to each other on a wide screen, and you turn its pages. It can be read to you, from a recording
 * (recordedVoice.js) or else by the voice of the device (readAloud.js): the word it is at lights up, and you can tap a
 * word to start there.
 *
 * The texts and drawings are in public/goudaracer/books.json and books/, made by scripts/goudaracer/build-books.mjs;
 * they only load when you want to read. Pages are divided to fit the screen, so your place in a book is a word, not
 * a page number.
 */

import { ReadAloud, sentencesOf } from './readAloud.js';
import { RecordedVoice, recordedBooks } from './recordedVoice.js';

const BOOKS_URL = `${import.meta.env.BASE_URL}goudaracer/books.json`;
const PICTURES = `${import.meta.env.BASE_URL}goudaracer/books/`;
const TURN_TIME = 550; // milliseconds, as in the style sheet
const SWIPE = 45; // pixels
const PICTURE_HEIGHT = 0.58; // of a page, at most

let loading = null;
function loadBooks() {
  loading ||= fetch(BOOKS_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`books ${res.status}`);
      return res.json();
    })
    .catch((err) => {
      loading = null; // the next time you sit down it tries again
      throw err;
    });
  return loading;
}

const escape = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

/**
 * A book as blocks: { kind: 'text', 'verse', 'head' or 'pic', from, to, pic }, and all its words in one list:
 * { t, br (a new line follows), last (of its paragraph) }
 */
export function blocksOf(book) {
  const words = [];
  const blocks = book.text.map((p) => {
    if (typeof p !== 'string') return { kind: 'pic', pic: p, from: words.length, to: words.length };
    const head = p.startsWith('# ');
    const from = words.length;
    for (const line of (head ? p.slice(2) : p).split('\n')) {
      for (const t of line.split(/\s+/).filter(Boolean)) words.push({ t });
      words.at(-1).br = true;
    }
    words.at(-1).last = true;
    return { kind: head ? 'head' : book.verse ? 'verse' : 'text', from, to: words.length };
  });
  return { blocks, words };
}

export class Reading {
  /** root: the element that fills the screen; deps: showDialog(html, handlers), tally, done() when you get up, turn(): the sound of a page */
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.marks = new Map(); // book id -> the word where you were
    this.book = null;
    this.open = false;
    const events = {
      word: (i) => this.showWord(i),
      sentence: (from, to) => {
        this.sentence = [from, to];
      },
      finished: () => this.quiet(),
      trouble: (kind) => this.trouble(kind)
    };
    this.device = new ReadAloud(events);
    this.recording = new RecordedVoice(events);
    this.voice = this.device; // the one that reads this book
    window.addEventListener('resize', () => {
      clearTimeout(this.resizing);
      this.resizing = setTimeout(() => this.open && this.book && this.layOut(), 150);
    });
    window.addEventListener('keydown', (e) => {
      if (!this.open || !this.book) return;
      if (e.key === 'ArrowRight') this.turnTo(1);
      if (e.key === 'ArrowLeft') this.turnTo(-1);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.open) this.quiet();
    });
  }

  /** The shelf of one room */
  async choose(shelf, name) {
    this.quiet();
    clearTimeout(this.turning);
    this.shelf = shelf;
    this.name = name;
    this.book = null;
    this.open = true;
    this.root.classList.remove('hidden');
    this.root.innerHTML = '<button class="top-btn" data-do="stop" aria-label="Opstaan">✕</button><div class="shelf-title">📖 Even zoeken…</div>';
    this.root.onclick = (e) => e.target.closest('[data-do=stop]') && this.stop();
    let books;
    let recorded;
    try {
      [books, recorded] = await Promise.all([loadBooks(), recordedBooks()]);
      books = books.filter((b) => b.shelf === shelf);
    } catch (err) {
      console.warn('Library:', err);
      if (this.shelf !== shelf) return;
      this.close();
      this.deps.showDialog('<h2>📖 De boeken zijn even weg</h2><p>Kijk of je internet hebt en probeer het nog eens.</p><button class="btn primary" id="rd-stop">Opstaan</button>', { 'rd-stop': this.deps.done });
      return;
    }
    if (this.shelf !== shelf || this.book) return; // you got up already
    const covers = books.map((b) => `<button class="cover${b.cover.scan ? ' scan' : ''}" data-book="${b.id}" style="--cloth:${b.color}" aria-label="${escape(b.title)}">${this.cover(b)}${this.marks.get(b.id) ? '<span class="ribbon"></span>' : ''}</button>`);
    this.root.innerHTML = `
      <button class="top-btn" data-do="stop" aria-label="Opstaan">✕</button>
      <div class="shelf-title">📖 ${escape(name)}<small>Deze boeken zijn meer dan honderd jaar oud. Sommige woorden schreven ze toen anders!</small></div>
      <div class="shelf">${covers.join('')}</div>`;
    this.root.onclick = (e) => {
      if (e.target.closest('[data-do=stop]')) this.stop();
      const id = e.target.closest('[data-book]')?.dataset.book;
      if (id) this.openBook(books.find((b) => b.id === id), recorded.includes(id));
    };
  }

  cover(b) {
    if (b.cover.scan) return `<img src="${PICTURES}${b.cover.src}" alt="">`;
    return `<span class="frame"><b>${escape(b.title)}</b><img src="${PICTURES}${b.cover.src}" alt=""><i>${escape(b.author)}</i></span>`;
  }

  /** You get up from the table */
  stop() {
    this.close();
    this.deps.done();
  }

  close() {
    this.quiet();
    clearTimeout(this.turning);
    this.open = false;
    this.shelf = null;
    this.book = null;
    this.root.classList.add('hidden');
    this.root.innerHTML = '';
  }

  // ---------- The open book ----------

  openBook(book, recorded = false) {
    this.book = book;
    const { speed } = this.voice;
    this.voice = recorded ? this.recording : this.device;
    this.voice.speed = speed;
    if (recorded) this.recording.open(book.id);
    Object.assign(this, blocksOf(book), { spokenWord: null, sentence: null, swiped: false });
    this.sentences = sentencesOf(this.words);
    this.at = this.marks.get(book.id) || 0;
    this.fresh = !this.at; // a new book opens at its title page
    this.root.innerHTML = `
      <button class="top-btn" data-do="shelf" aria-label="Boek dichtdoen">✕</button>
      <div class="book"></div>
      <div class="book-bar">
        <button class="btn" data-do="back" aria-label="Vorige bladzijde">◀</button>
        <button class="btn aloud" data-do="aloud"></button>
        <button class="btn" data-do="speed"></button>
        <button class="btn" data-do="next" aria-label="Volgende bladzijde">▶</button>
      </div>`;
    this.el = this.root.querySelector('.book');
    this.root.onclick = (e) => this.tap(e);
    this.el.onpointerdown = (e) => {
      this.touch = { x: e.clientX, y: e.clientY };
      this.swiped = false;
    };
    this.el.onpointerup = (e) => {
      if (!this.touch) return;
      const dx = e.clientX - this.touch.x;
      this.swiped = Math.abs(dx) > SWIPE && Math.abs(dx) > 1.5 * Math.abs(e.clientY - this.touch.y);
      this.touch = null;
      if (this.swiped) this.turnTo(dx < 0 ? 1 : -1);
    };
    this.layOut();
    this.deps.turn();
    this.showButtons();
  }

  tap(e) {
    const act = e.target.closest('[data-do]')?.dataset.do;
    if (act === 'shelf') this.choose(this.shelf, this.name);
    else if (act === 'back') this.turnTo(-1);
    else if (act === 'next') this.turnTo(1);
    else if (act === 'aloud') {
      if (this.voice.reading) this.quiet();
      else this.readFrom(this.startWord());
    } else if (act === 'speed') {
      this.voice.speed = this.voice.speed === 'slow' ? 'normal' : 'slow';
      if (this.voice.reading) this.readFrom(this.startWord());
      this.showButtons();
    } else if (!this.swiped) {
      const word = e.target.closest('[data-w]');
      if (word) this.readFrom(Number(word.dataset.w));
    }
  }

  /** Divides the book in pages for this screen, and shows the page with the word you were at */
  layOut() {
    clearTimeout(this.turning);
    this.leafing = false;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.double = w > h * 1.05;
    const low = h < 480; // a phone on its side
    const room = h - (low ? 74 : 128);
    const pageW = Math.floor(Math.min(room * (low ? 1.05 : 0.76), this.double ? (w - 70) / 2 : w - 36));
    const pageH = Math.floor(Math.min(room, pageW / (this.double ? 0.68 : 0.62)));
    this.el.className = `book${this.double ? ' double' : ''}`;
    this.el.style.cssText = `--cloth:${this.book.color};--pw:${pageW}px;--ph:${pageH}px;--letters:${clamp(pageW / 21, 15, 27)}px`;
    this.el.innerHTML = '<div class="page measure"><div class="inner"></div></div>';
    this.paginate(this.el.querySelector('.inner'));
    const at = this.voice.reading ? this.spokenWord : this.at;
    this.show(this.fresh ? 0 : this.pages.findIndex((p) => p.to > at));
  }

  /** What stands on every page, measured on a real but invisible page */
  paginate(inner) {
    const pages = [];
    let page = []; // { html, from, to } with from === to for a drawing
    let waiting = []; // drawings that did not fit any more: they go to the top of the next page
    const flush = () => {
      if (!page.length) return;
      const texts = page.filter((p) => p.to > p.from);
      const before = pages.at(-1)?.to || 0;
      pages.push({ html: page.map((p) => p.html).join(''), from: texts[0]?.from ?? before, to: texts.at(-1)?.to ?? before });
      page = [];
      inner.innerHTML = '';
    };
    const fits = (html) => {
      inner.insertAdjacentHTML('beforeend', html);
      return inner.scrollHeight <= inner.clientHeight + 1;
    };
    const draw = (b) => {
      const scale = Math.min(1, inner.clientWidth / b.pic.w, (inner.clientHeight * PICTURE_HEIGHT) / b.pic.h);
      const html = `<img class="drawing" src="${PICTURES}${b.pic.src}" alt="${escape(b.pic.alt)}" style="width:${Math.floor(b.pic.w * scale)}px;height:${Math.floor(b.pic.h * scale)}px">`;
      if (fits(html)) page.push({ html, from: 0, to: 0 });
      else {
        inner.lastElementChild.remove();
        waiting.push(b);
      }
    };
    const newPage = () => {
      flush();
      const list = waiting;
      waiting = [];
      list.forEach(draw);
    };
    for (const b of this.blocks) {
      if (b.kind === 'pic') {
        draw(b);
        continue;
      }
      if (b.kind === 'head' && page.length) newPage();
      let { from } = b;
      while (from < b.to) {
        const html = this.paragraph(b, from, b.to);
        if (fits(html)) {
          page.push({ html, from, to: b.to });
          break;
        }
        // Too long: as many words as fit, and the rest on the next page
        const spans = inner.lastElementChild.querySelectorAll('span');
        const bottom = inner.getBoundingClientRect().bottom + 1;
        let n = 0;
        while (n < spans.length && spans[n].getBoundingClientRect().bottom <= bottom) n++;
        inner.lastElementChild.remove();
        if (n > 0) page.push({ html: this.paragraph(b, from, from + n), from, to: from + n });
        else if (!page.length) throw new Error('Not one word fits on a page');
        from += n;
        newPage();
      }
    }
    while (waiting.length) newPage();
    flush();
    const { title, author, artist, year } = this.book;
    const n = this.words.length;
    pages.unshift({
      html: `<div class="title-page"><h1>${escape(title)}</h1><div class="ornament">❦</div><p>${escape(author)}</p><small>${year}</small>${artist ? `<small>met tekeningen van ${escape(artist)}</small>` : ''}${this.voice === this.recording ? '<small>voorgelezen door een computerstem</small>' : ''}</div>`,
      from: 0, to: 0, title: true
    });
    pages.push({ html: '<div class="title-page"><div class="ornament">❦</div><h1>Einde</h1></div>', from: n, to: n, title: true });
    if (this.double) { // the insides of the cover
      pages.unshift({ html: '', from: 0, to: 0, plain: true });
      if (pages.length % 2) pages.push({ html: '', from: n, to: n, plain: true });
    }
    this.pages = pages;
  }

  paragraph(b, from, to) {
    let words = '';
    for (let i = from; i < to; i++) {
      const w = this.words[i];
      words += `<span data-w="${i}">${escape(w.t)}</span>${w.br && !w.last ? '<br>' : ' '}`;
    }
    if (b.kind === 'head') return `<h3>${words}</h3>`;
    return `<p class="${b.kind}${from > b.from ? ' rest' : ''}">${words}</p>`;
  }

  leaf(i, side) {
    const p = this.pages[i];
    const number = p.title || p.plain ? '' : `<div class="number">${i - (this.double ? 1 : 0)}</div>`;
    return `<div class="page ${side}${p.plain ? ' plain' : ''}"><div class="inner">${p.html}</div>${number}</div>`;
  }

  /** Shows a page, and the one beside it; without turning over */
  show(page) {
    const last = this.pages.length - 1;
    const i = clamp(page < 0 ? last : page, 0, last);
    this.page = this.double ? i - (i % 2) : i;
    this.el.innerHTML = this.double ? this.leaf(this.page, 'left') + this.leaf(this.page + 1, 'right') : this.leaf(this.page, 'only');
    // Your place, for the next time; a book you finished starts again
    const end = this.page + this.step >= this.pages.length;
    this.at = this.shown().find((p) => !p.plain).from;
    this.fresh = this.page === 0;
    this.marks.set(this.book.id, end ? 0 : this.at);
    this.root.querySelector('[data-do=back]').disabled = this.fresh;
    this.root.querySelector('[data-do=next]').disabled = end;
    this.light();
  }

  get step() {
    return this.double ? 2 : 1;
  }

  /** The pages you see */
  shown() {
    return this.pages.slice(this.page, this.page + this.step);
  }

  /** Where the voice starts: where it was, or at the first word you see; after the end at the beginning */
  startWord() {
    if (this.spokenWord !== null) return this.spokenWord;
    return this.at < this.words.length ? this.at : 0;
  }

  /** You turn the page: by a button, a swipe or a key. The voice comes along */
  turnTo(way) {
    const to = this.page + way * this.step;
    if (this.leafing || to < 0 || to >= this.pages.length) return;
    const { reading } = this.voice;
    this.voice.stop();
    this.spokenWord = null;
    this.sentence = null;
    this.flip(to);
    if (reading && !this.fresh && this.at < this.words.length) this.readFrom(this.at);
    else this.showButtons();
  }

  /** A sheet that turns over around the spine; the new pages lie below it already */
  flip(to) {
    const from = this.page;
    const forward = to > from;
    this.deps.turn();
    this.deps.tally.count('pages');
    this.show(to);
    if (to + this.step >= this.pages.length) this.deps.tally.see(`book_${this.book.id}`); // the last page
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const sheet = document.createElement('div');
    sheet.className = `sheet ${forward ? 'forward' : 'backward'}`;
    if (this.double) {
      sheet.innerHTML = `<div class="front">${this.leaf(forward ? from + 1 : to + 1, 'right')}</div><div class="back">${this.leaf(forward ? to : from, 'left')}</div>`;
      // Until the sheet has come over, the other side still shows the old page
      const old = document.createElement('div');
      old.className = `old ${forward ? 'on-left' : 'on-right'}`;
      old.innerHTML = this.leaf(forward ? from : from + 1, forward ? 'left' : 'right');
      this.el.append(old);
    } else sheet.innerHTML = `<div class="front">${this.leaf(forward ? from : to, 'only')}</div>`;
    this.el.append(sheet);
    for (const span of this.el.querySelectorAll('.sheet [data-w], .old [data-w]')) span.removeAttribute('data-w');
    this.leafing = true;
    clearTimeout(this.turning);
    this.turning = setTimeout(() => {
      this.leafing = false;
      for (const e of this.el.querySelectorAll('.sheet, .old')) e.remove();
    }, TURN_TIME);
  }

  // ---------- Reading aloud ----------

  readFrom(i) {
    this.spokenWord = i;
    this.sentence = null;
    this.voice.start(this.words, this.sentences, i);
    this.light();
    this.showButtons();
  }

  /** The voice is at this word: light it up, and turn the page when it is on the next one */
  showWord(i) {
    if (!this.open || !this.book) return;
    this.spokenWord = i;
    if (!this.shown().some((p) => i >= p.from && i < p.to)) {
      const page = this.pages.findIndex((p) => i >= p.from && i < p.to);
      if (page >= 0) this.flip(this.double ? page - (page % 2) : page);
    }
    this.light();
  }

  light() {
    for (const e of this.el.querySelectorAll('.now, .sentence')) e.classList.remove('now', 'sentence');
    if (!this.voice.reading) return;
    const [from, to] = this.sentence || [0, 0];
    for (const e of this.el.querySelectorAll('[data-w]')) {
      const i = Number(e.dataset.w);
      if (i >= from && i < to) e.classList.add('sentence');
      if (i === this.spokenWord) e.classList.add('now');
    }
  }

  /** The voice stops; the next time it goes on at the same word */
  quiet() {
    this.voice.stop();
    if (!this.book || !this.open) return;
    if (this.spokenWord >= this.words.length - 1) this.spokenWord = null;
    this.light();
    this.showButtons();
  }

  showButtons() {
    const { reading, speed } = this.voice;
    this.root.querySelector('[data-do=aloud]').innerHTML = reading ? '⏸ <span>Stop even</span>' : '🔊 <span>Lees voor</span>';
    const button = this.root.querySelector('[data-do=speed]');
    button.textContent = speed === 'slow' ? '🐢' : '🐇';
    button.setAttribute('aria-label', speed === 'slow' ? 'Langzaam. Tik voor sneller' : 'Gewoon. Tik voor langzamer');
  }

  trouble(kind) {
    this.quiet();
    this.root.querySelector('.book-note')?.remove();
    const note = document.createElement('div');
    note.className = 'book-note';
    note.textContent = {
      'no-voice': '🔇 Dit apparaat heeft geen Nederlandse voorleesstem. Vraag een volwassene om er een te downloaden, bij de instellingen voor gesproken tekst.',
      'no-recording': '🔇 Het voorlezen kan even niet geladen worden. Kijk of je internet hebt en probeer het nog eens.'
    }[kind] || '🔇 De voorleesstem doet het even niet. Probeer het nog eens.';
    this.root.append(note);
    setTimeout(() => note.remove(), 7000);
  }
}
