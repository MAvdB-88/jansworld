/**
 * Makes public/goudaracer/books.json and the drawings in public/goudaracer/books/: the old children's books you can
 * read in the library (reading.js).
 *
 *   node scripts/goudaracer/build-books.mjs <folder with the raw texts and drawings>
 *
 * The folder holds plain texts from Project Gutenberg, named <number>.txt: download
 * https://www.gutenberg.org/cache/epub/<number>/pg<number>.txt for every number below. The drawings are in
 * <number>/<file>, from https://www.gutenberg.org/cache/epub/<number>/images/<file>. Do not commit them.
 * (sharp, which makes the drawings small, comes along with wrangler.)
 *
 * Only add books that are in the public domain in the Netherlands: the writer, the translator AND the illustrator
 * died more than 70 years ago. The drawings in our Dutch Grimm book are by someone who died in 1972, so Grimm has
 * drawings from two English books instead. Pietje Bell and Kruimeltje (Chris van Abkoude, died 1960) are not free
 * yet. Read a text yourself before you add it.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const BRAAKENSIEK = 'Johan Braakensiek'; // 1858-1940
const BAYES = 'A.W. Bayes'; // 1832-1909, engraved by the Dalziel brothers
const CRANE = 'Walter Crane'; // 1845-1915, in book 19068
const RACKHAM = 'Arthur Rackham'; // 1867-1939, in book 37381
const GRUELLE = 'Johnny Gruelle'; // 1880-1938, in book 25102

const GRIMM = { file: 22555, author: 'De gebroeders Grimm', year: 1812 }; // translated by M. van Eeden-van Vloten (1857-1943)
const ANDERSEN = { file: 25580, author: 'Hans Christian Andersen', artist: BAYES }; // translated by S.J. Andriessen (1831-1901), edited by Titia van der Tuuk (1854-1939)
const TROM = { file: 29712, author: 'C. Joh. Kieviet', year: 1891, artist: BRAAKENSIEK }; // 1858-1931
const ALPHEN = { file: 17080, author: 'Hieronymus van Alphen', year: 1778, verse: true }; // 1746-1803

/**
 * from: the line above the text; to: the line below it; shelf: the room in chocolate.js where it is; color: of the
 * cover; cover: the drawing on it, or with scan the picture of the real cover.
 * pics: [picture, what you see, the words of the text it stands in front of ('' for the end)]
 */
const BOOKS = [
  {
    id: 'trom', shelf: 'kinderboeken', color: '#8a6a3a', title: 'Dik Trom: hij wordt geboren', ...TROM, from: 'DIRK WORDT GEBOREN EN KRIJGT EEN NAAM.', to: 'TWEEDE HOOFDSTUK.',
    cover: '29712/front.jpg', scan: true,
    pics: [['29712/p000.jpg', 'De buurvrouw schrikt van de dikke baby', '"Wel, wel, wat een driedubbeldikke'], ['29712/p003.jpg', 'Vader Trom loopt naar huis', 'Een poosje later kwam zijn Vader']]
  },
  {
    id: 'trom-varen', shelf: 'kinderboeken', color: '#2f6f8f', title: 'Dik Trom gaat uit varen', ...TROM, from: 'HOE DIK UIT VAREN GING.', to: 'ZEVENDE HOOFDSTUK.',
    cover: '29712/p047.jpg', pics: [['29712/p047.jpg', 'Dik drijft weg in de wastobbe', 'Intusschen zaten zijne ouders']]
  },
  // Translated by Gerard Keller (1829-1899)
  { id: 'remi', shelf: 'kinderboeken', color: '#a35a1f', title: 'Alleen op de Wereld: in het dorp', file: 19054, author: 'Hector Malot', artist: GRUELLE, year: 1878, from: 'IN HET DORP.', to: 'II.', cover: '25102/scan0396.jpg', pics: [] },
  {
    id: 'jantje', shelf: 'kinderboeken', color: '#6a3f86', title: 'Jantje en de pruimen, en meer versjes', ...ALPHEN, cover: 'pruimeboom.svg',
    parts: [
      ['De pruimeboom', 'DE PRUIMEBOOM.', 'DE BEDELAAR.'], ['Het hondjen', 'HET HONDJEN.', 'HET GEBROKEN GLAS.'],
      ['Het gebroken glas', 'HET GEBROKEN GLAS.', 'DE GODSDIENSTIGHEID.'], ['De perzik', 'DE PERZIK.', 'DE KINDERLIEFDE.'],
      ['De klepperman', 'DE KLEPPERMAN.', 'KLAASJE EN PIETJE.'], ['Jantje en het konijn', 'JANTJE EN HET KONIJN.', 'DE ZINGENDE WILLEM.']
    ],
    pics: [['pruimeboom.svg', 'Jantje onder de pruimenboom', 'Jantje zag eens pruimen hangen']]
  },
  {
    id: 'sneeuwwitje', shelf: 'sprookjes', color: '#9c2230', title: 'Sneeuwwitje', ...GRIMM, artist: `${CRANE} en ${RACKHAM}`, from: 'SNEEUWWITJE.', to: 'DE RANSEL, HET HOEDJE EN HET HOORNTJE.',
    cover: '37381/ill02.png',
    pics: [
      ['37381/ill02.png', 'De koningin kijkt in haar spiegel', 'Dan antwoordde de spiegel:'], ['37381/ill01.png', 'De zeven dwergen', 'Maar zij waren vriendelijk, en vroegen:'],
      ['19068/illus-239.jpg', 'De boze koningin komt met een appel', 'Maar de appel was zoo kunstig'], ['19068/illus-240.jpg', 'Sneeuwwitje in de glazen kist', 'Toen droegen zij de kist naar buiten'], ['19068/illus-248.jpg', 'De prins en Sneeuwwitje', '']
    ]
  },
  {
    id: 'doornroosje', shelf: 'sprookjes', color: '#2f6b45', title: 'Doornroosje', ...GRIMM, artist: `${CRANE} en ${RACKHAM}`, from: 'DOORNENROOSJE.', to: 'VOGELBUIT.',
    cover: '37381/ill06.png',
    pics: [
      ['37381/ill05.png', 'De dertiende vrouw spreekt haar toverspreuk uit', 'Na deze woorden keerde zij zich om'], ['37381/ill06.png', 'Het kasteel achter de doornhaag', 'Maar rondom het slot groeide'],
      ['37381/pl03.jpg', 'De prins hoort over het slapende kasteel', 'Toen sprak de jongeling.'], ['19068/illus-003.jpg', 'De prins vindt Doornroosje', 'Daar lag zij, en zij was'], ['19068/illus-232.jpg', 'De bruiloft', '']
    ]
  },
  {
    id: 'repelsteeltje', shelf: 'sprookjes', color: '#a8781c', title: 'Repelsteeltje', ...GRIMM, artist: CRANE, from: 'ROMPELSTEELTJE.', to: 'DE LIEFSTE ROLAND.',
    cover: '19068/illus-258.jpg', pics: [['19068/illus-255.jpg', 'Het mannetje komt helpen bij het spinnewiel', 'Daar zat nu het arme mulderskind'], ['19068/illus-258.jpg', 'Repelsteeltje danst', '']]
  },
  {
    id: 'duimpje', shelf: 'sprookjes', color: '#3f5f9a', title: 'Duimpje', ...GRIMM, artist: CRANE, from: 'DUIMPJE.', to: 'DE BRUILOFT VAN VROUW VOS.',
    cover: '19068/illus-185.jpg', pics: [['19068/illus-179.jpg', 'Duimpje en zijn ouders', 'Nu gebeurde het, dat de vrouw'], ['19068/illus-185.jpg', 'Duimpje op een hand', '']]
  },
  {
    id: 'keizer', shelf: 'sprookjes', color: '#7a2f7a', title: 'De nieuwe kleren van de keizer', ...ANDERSEN, year: 1837, from: 'DE NIEUWE KLEEREN VAN DEN KEIZER.', to: 'DE MESTKEVER.',
    cover: '25580/p271.jpg', pics: [['25580/p271.jpg', 'De keizer kijkt naar het lege weefgetouw', 'Nu wilde de keizer ze zelf zien']]
  },
  {
    id: 'erwt', shelf: 'sprookjes', color: '#4f8a2f', title: 'De prinses op de erwt', ...ANDERSEN, year: 1835, from: 'DE PRINSES OP DE ERWT.', to: 'OLE LUK-OIE.',
    cover: '25580/p111.jpg', pics: [['25580/p111.jpg', 'De prinses vertelt hoe slecht zij sliep', '«Verschrikkelijk slecht!»']]
  },
  {
    id: 'eendje', shelf: 'dierenboeken', color: '#2c7a7a', title: 'Het lelijke jonge eendje', ...ANDERSEN, year: 1843, from: 'HET LEELIJKE JONGE EENDJE.', to: 'DE OUDE STRAATLANTAARN.',
    cover: '25580/p014.jpg', pics: [['25580/p009.jpg', 'De dieren op de boerderij', '«Het zijn lieve kinderen'], ['25580/p014.jpg', 'De zwanen in de vijver', 'zij klapten met hun vleugels']]
  },
  {
    id: 'wolf', shelf: 'dierenboeken', color: '#b4531f', title: 'De wolf en de vos', ...GRIMM, artist: RACKHAM, from: 'DE WOLF EN DE VOS.', to: 'Einde',
    cover: '37381/ill24.png', pics: [['37381/ill24.png', 'Een vos aan de waterkant', 'De vos stal het lammetje']]
  }
];

const raw = process.argv[2];
if (!raw) throw new Error('Usage: node scripts/goudaracer/build-books.mjs <folder with the raw texts and drawings>');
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

const OUT = fileURLToPath(new URL('../../public/goudaracer/books/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const drawn = new Map();
/** Makes a drawing small; returns { src, w, h }. Drawings of our own are in the public folder already */
async function picture(file) {
  if (drawn.has(file)) return drawn.get(file);
  let made;
  if (file.endsWith('.svg')) {
    const { width, height } = await sharp(join(OUT, file)).metadata();
    made = { src: file, w: width, h: height };
  } else {
    const src = `${file.replace(/[/.]/g, '-').replace(/-(jpg|png)$/, '')}.webp`;
    const { width, height } = await sharp(join(raw, file)).flatten({ background: '#ffffff' }).resize({ width: 640, height: 900, fit: 'inside', withoutEnlargement: true }).webp({ quality: 72 }).toFile(join(OUT, src));
    made = { src, w: width, h: height };
  }
  drawn.set(file, made);
  return made;
}

/** Puts a drawing in the text, in front of the given words; a paragraph is cut in two there */
function place(text, pic, words) {
  if (!words) {
    text.push(pic);
    return;
  }
  const at = text.findIndex((p) => typeof p === 'string' && p.includes(words));
  if (at < 0) throw new Error(`No place for ${pic.src}: ${words}`);
  const cutAt = text[at].indexOf(words);
  text.splice(at, 1, ...[text[at].slice(0, cutAt).trim(), pic, text[at].slice(cutAt)].filter(Boolean));
}

const books = [];
for (const b of BOOKS) {
  const { id, shelf, color, title, author, artist, year, verse, scan } = b;
  const text = b.parts ? b.parts.flatMap(([name, from, to]) => [`# ${name}`, ...cut(b, from, to)]) : cut(b, b.from, b.to);
  for (const [file, alt, words] of b.pics) place(text, { ...(await picture(file)), alt }, words);
  const cover = { ...(await picture(b.cover)), ...(scan && { scan }) };
  books.push({ id, shelf, color, title, author, ...(artist && { artist }), year, ...(verse && { verse }), cover, text });
}
writeFileSync(new URL('../../public/goudaracer/books.json', import.meta.url), `${JSON.stringify(books, null, 1)}\n`);
for (const b of books) console.log(b.id.padEnd(14), b.text.filter((p) => typeof p === 'string').join('').length, 'letters', b.text.filter((p) => p.src).length, 'drawings');
