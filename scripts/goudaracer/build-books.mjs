/**
 * Makes public/goudaracer/books.json: the old children's books you can read in the library (reading.js).
 *
 *   node scripts/goudaracer/build-books.mjs <folder with the raw texts>
 *
 * The folder holds plain texts from Project Gutenberg, named <number>.txt: download
 * https://www.gutenberg.org/cache/epub/<number>/pg<number>.txt for every number below. Do not commit them.
 *
 * Only add books that are in the public domain in the Netherlands: the writer AND the translator died more than 70
 * years ago. That is why there are no pictures: the illustrator of the Grimm book died in 1972. Pietje Bell and
 * Kruimeltje (Chris van Abkoude, died 1960) are not free yet. Read a text yourself before you add it.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const GRIMM = { file: 22555, author: 'De gebroeders Grimm', year: 1812 }; // translated by M. van Eeden-van Vloten (1857-1943)
const ANDERSEN = { file: 25580, author: 'Hans Christian Andersen' }; // translated by S.J. Andriessen (1831-1901), edited by Titia van der Tuuk (1854-1939)
const TROM = { file: 29712, author: 'C. Joh. Kieviet', year: 1891 }; // 1858-1931
const ALPHEN = { file: 17080, author: 'Hieronymus van Alphen', year: 1778, verse: true }; // 1746-1803

/** from: the line above the text; to: the line below it; shelf: the room in chocolate.js where it is */
const BOOKS = [
  { id: 'trom', shelf: 'kinderboeken', emoji: '👶', title: 'Dik Trom: hij wordt geboren', ...TROM, from: 'DIRK WORDT GEBOREN EN KRIJGT EEN NAAM.', to: 'TWEEDE HOOFDSTUK.' },
  { id: 'trom-varen', shelf: 'kinderboeken', emoji: '🛁', title: 'Dik Trom gaat uit varen', ...TROM, from: 'HOE DIK UIT VAREN GING.', to: 'ZEVENDE HOOFDSTUK.' },
  // Translated by Gerard Keller (1829-1899)
  { id: 'remi', shelf: 'kinderboeken', emoji: '🎒', title: 'Alleen op de Wereld: in het dorp', file: 19054, author: 'Hector Malot', year: 1878, from: 'IN HET DORP.', to: 'II.' },
  {
    id: 'jantje', shelf: 'kinderboeken', emoji: '🫐', title: 'Jantje en de pruimen, en meer versjes', ...ALPHEN,
    parts: [
      ['De pruimeboom', 'DE PRUIMEBOOM.', 'DE BEDELAAR.'], ['Het hondjen', 'HET HONDJEN.', 'HET GEBROKEN GLAS.'],
      ['Het gebroken glas', 'HET GEBROKEN GLAS.', 'DE GODSDIENSTIGHEID.'], ['De perzik', 'DE PERZIK.', 'DE KINDERLIEFDE.'],
      ['De klepperman', 'DE KLEPPERMAN.', 'KLAASJE EN PIETJE.'], ['Jantje en het konijn', 'JANTJE EN HET KONIJN.', 'DE ZINGENDE WILLEM.']
    ]
  },
  { id: 'sneeuwwitje', shelf: 'sprookjes', emoji: '🍎', title: 'Sneeuwwitje', ...GRIMM, from: 'SNEEUWWITJE.', to: 'DE RANSEL, HET HOEDJE EN HET HOORNTJE.' },
  { id: 'doornroosje', shelf: 'sprookjes', emoji: '🌹', title: 'Doornroosje', ...GRIMM, from: 'DOORNENROOSJE.', to: 'VOGELBUIT.' },
  { id: 'repelsteeltje', shelf: 'sprookjes', emoji: '🧶', title: 'Repelsteeltje', ...GRIMM, from: 'ROMPELSTEELTJE.', to: 'DE LIEFSTE ROLAND.' },
  { id: 'duimpje', shelf: 'sprookjes', emoji: '👍', title: 'Duimpje', ...GRIMM, from: 'DUIMPJE.', to: 'DE BRUILOFT VAN VROUW VOS.' },
  { id: 'keizer', shelf: 'sprookjes', emoji: '👑', title: 'De nieuwe kleren van de keizer', ...ANDERSEN, year: 1837, from: 'DE NIEUWE KLEEREN VAN DEN KEIZER.', to: 'DE MESTKEVER.' },
  { id: 'erwt', shelf: 'sprookjes', emoji: '🫛', title: 'De prinses op de erwt', ...ANDERSEN, year: 1835, from: 'DE PRINSES OP DE ERWT.', to: 'OLE LUK-OIE.' },
  { id: 'eendje', shelf: 'dierenboeken', emoji: '🦢', title: 'Het lelijke jonge eendje', ...ANDERSEN, year: 1843, from: 'HET LEELIJKE JONGE EENDJE.', to: 'DE OUDE STRAATLANTAARN.' },
  { id: 'wolf', shelf: 'dierenboeken', emoji: '🦊', title: 'De wolf en de vos', ...GRIMM, from: 'DE WOLF EN DE VOS.', to: 'Einde' }
];

const raw = process.argv[2];
if (!raw) throw new Error('Usage: node scripts/goudaracer/build-books.mjs <folder with the raw texts>');
const texts = {};
const linesOf = (file) => (texts[file] ||= readFileSync(join(raw, `${file}.txt`), 'utf8').split(/\r?\n/));

/** The paragraphs between two lines; in verse the ends of the lines stay */
function cut({ file, verse }, from, to) {
  const lines = linesOf(file);
  const start = lines.findIndex((l) => l.trim() === from);
  const end = lines.findIndex((l, i) => i > start && l.trim() === to);
  if (start < 0 || end < 0) throw new Error(`Not found in ${file}: ${start < 0 ? from : to}`);
  return lines.slice(start + 1, end).join('\n').split(/\n\s*\n/)
    .map((p) => p.split('\n').map((l) => l.trim().replace(/ {2,}/g, ' ')).filter(Boolean).join(verse ? '\n' : ' '))
    .map((p) => p.replace(/_/g, '').replace(/--/g, '\u2014').replace(/\.{3,}/g, '\u2026'))
    .filter((p) => p && !/^[IVXLC]+\.$/.test(p) && p !== 'EENE VERTELLING.');
}

const books = BOOKS.map((b) => {
  const { id, shelf, emoji, title, author, year, verse } = b;
  const text = b.parts ? b.parts.flatMap(([name, from, to]) => [`# ${name}`, ...cut(b, from, to)]) : cut(b, b.from, b.to);
  return { id, shelf, emoji, title, author, year, ...(verse && { verse }), text };
});
const json = JSON.stringify(books, null, 1);
writeFileSync(new URL('../../public/goudaracer/books.json', import.meta.url), `${json}\n`);
for (const b of books) console.log(b.id.padEnd(14), String(b.text.length).padStart(4), 'paragraphs', String(b.text.join('').length).padStart(6), 'letters |', b.text[0].slice(0, 50).replace(/\n/g, ' / '), '...', b.text.at(-1).slice(-40).replace(/\n/g, ' / '));
