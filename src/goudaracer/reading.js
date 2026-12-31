/**
 * Reading in the library: on every reading table lie a few old children's books. The texts are in
 * public/goudaracer/books.json, made by scripts/goudaracer/build-books.mjs, and only load when you want to read.
 * You turn the pages; a book you open again opens where you were.
 */

const BOOKS_URL = `${import.meta.env.BASE_URL}goudaracer/books.json`;
const PAGE = 520; // letters on a page, about: it has to fit on an iPad on its side, below the bars of Safari
const GAP = 40; // letters that the white space of a new paragraph costs
const VERSE_LINES = 12; // with the white line after every verse
const VERSE_PIECE = 8; // lines; a longer verse is cut after every so many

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

/** A long paragraph in pieces that fit on a page, cut after a sentence */
function pieces(paragraph) {
  if (paragraph.length <= PAGE) return [paragraph];
  const list = [''];
  for (const sentence of paragraph.match(/.+?(?:[.!?;:][”"»«’']*(?=\s)|$)\s*/g)) {
    if (list.at(-1) && list.at(-1).length + sentence.length > PAGE) list.push('');
    list[list.length - 1] += sentence;
  }
  return list;
}

/** A long verse without white lines in pieces */
function verses(paragraph) {
  const lines = paragraph.split('\n');
  if (lines.length <= VERSE_PIECE * 1.5) return [paragraph];
  const list = [];
  for (let i = 0; i < lines.length; i += VERSE_PIECE) list.push(lines.slice(i, i + VERSE_PIECE).join('\n'));
  return list;
}

/** Divides a book into pages: lists of paragraphs. "# " starts a new verse, on a new page */
export function pagesOf(book) {
  const pages = [];
  let full = 0;
  for (const paragraph of book.text) {
    const heading = paragraph.startsWith('# ');
    for (const piece of book.verse ? verses(paragraph) : pieces(paragraph)) {
      const size = book.verse ? (piece.split('\n').length + 1) / VERSE_LINES : (piece.length + GAP) / PAGE;
      if (!pages.length || heading || full + size > 1.05) {
        pages.push([]);
        full = 0;
      }
      pages.at(-1).push(piece);
      full += size;
    }
  }
  return pages;
}

const escape = (s) => s.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);

export class Reading {
  /** deps: showDialog(html, handlers), tally, done() when you get up, turn() for the sound of a page */
  constructor(deps) {
    this.deps = deps;
    this.marks = new Map(); // book id -> the page where you were
  }

  /** The books on the table of one room */
  async choose(shelf, name) {
    this.shelf = shelf;
    this.name = name;
    const { showDialog, done } = this.deps;
    showDialog('<h2>📖 Even zoeken…</h2><button class="btn small" id="rd-stop">Opstaan</button>', { 'rd-stop': () => this.stop() });
    let books;
    try {
      books = (await loadBooks()).filter((b) => b.shelf === shelf);
    } catch (err) {
      console.warn('Library:', err);
      if (this.shelf === shelf) showDialog('<h2>📖 De boeken zijn even weg</h2><p>Kijk of je internet hebt en probeer het nog eens.</p><button class="btn primary" id="rd-stop">Opstaan</button>', { 'rd-stop': done });
      return;
    }
    if (this.shelf !== shelf) return; // you got up already
    const handlers = { 'rd-stop': () => this.stop() };
    const rows = books.map((b) => {
      handlers[`rd-${b.id}`] = () => this.open(b, this.marks.get(b.id) || 0);
      return `<button class="btn" id="rd-${b.id}"><span class="emoji">${b.emoji}</span><span class="label">${b.title}<br><small>${b.author}, ${b.year}${this.marks.get(b.id) ? ' · 🔖 verder lezen' : ''}</small></span></button>`;
    }).join('');
    showDialog(`
      <h2>📖 ${name}</h2>
      <p>Deze boeken zijn meer dan honderd jaar oud. Sommige woorden schreven ze toen anders!</p>
      ${rows}
      <button class="btn small" id="rd-stop">Opstaan</button>
    `, handlers);
  }

  stop() {
    this.shelf = null;
    this.deps.done();
  }

  open(book, at) {
    const pages = pagesOf(book);
    const page = Math.max(0, Math.min(pages.length - 1, at));
    this.marks.set(book.id, page < pages.length - 1 ? page : 0); // a book you finished starts again
    const last = page === pages.length - 1;
    if (last) this.deps.tally.see(`book_${book.id}`);
    const text = pages[page].map((p) => (p.startsWith('# ') ? `<h3>${escape(p.slice(2))}</h3>` : `<p>${escape(p).replace(/\n/g, '<br>')}</p>`)).join('');
    const go = (to) => () => {
      this.deps.turn();
      this.deps.tally.count('pages');
      this.open(book, to);
    };
    this.deps.showDialog(`
      <div class="book-title">${book.emoji} ${book.title}</div>
      <div class="page${book.verse ? ' verse' : ''}">${text}${last ? '<div class="the-end">✨ Einde ✨</div>' : ''}</div>
      <div class="turn">
        <button class="btn" id="rd-back" aria-label="Vorige bladzijde" ${page ? '' : 'disabled'}>◀</button>
        <span>${page + 1} / ${pages.length}</span>
        <button class="btn" id="rd-next" aria-label="Volgende bladzijde" ${last ? 'disabled' : ''}>▶</button>
      </div>
      <button class="btn small" id="rd-close">Boek dichtdoen</button>
    `, { 'rd-back': go(page - 1), 'rd-next': go(page + 1), 'rd-close': () => this.choose(this.shelf, this.name) });
  }
}
