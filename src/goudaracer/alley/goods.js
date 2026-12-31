/**
 * What you can buy in the Kaarslichtsteeg, what Toverschool Goudvonk asks you to bring, and your purse. You pay with
 * dukaten, which have nothing to do with dragons: they come from your vault in De Mollenbank (vault.js).
 *
 * In the progress: magic (the ids of what you own, and what happened once), and ducatsIn and ducatsOut (all you ever got
 * and spent).
 */

export const VAULT = 150; // dukaten in your vault: enough for the list with an owl and a broom, never for a Gierzwaluw
export const PURSE = 200; // more does not fit in it
const FIRST_RIDE = 'vault'; // in magic when you have emptied your vault

/**
 * The goods. eat: what a sweet does with you (alley.js), fire: what goes up in the sky (fireworks.js). keep: false for what
 * is used at once, so that you can buy it again
 */
export const GOODS = [
  { id: 'sweet-float', shop: 'bakery', name: 'Zweefwafel', price: 3, eat: 'float', text: 'Een hap, en je voeten raken de straat niet meer.', said: 'Niet te hard lachen, anders ga je nóg hoger!' },
  { id: 'sweet-frog', shop: 'bakery', name: 'Kikkerdrop', price: 2, eat: 'frog', text: 'Zoute dropjes. Een tijdje spring je, en je zegt vooral: kwaak.', said: 'Kwaak! O nee, dat was ík.' },
  { id: 'sweet-rainbow', shop: 'bakery', name: 'Regenbooglolly', price: 3, eat: 'rainbow', text: 'Je haar krijgt alle kleuren. De kapper weet er ook niks van.', said: 'Prachtig! Kijk maar in het raam.' },
  { id: 'sweet-glow', shop: 'bakery', name: 'Glimpepermunt', price: 2, eat: 'glow', text: 'Je geeft licht. Handig als je onder de dekens wilt lezen.', said: 'Je bent nu je eigen nachtlampje!' },

  { id: 'book-spells', shop: 'books', name: 'Toveren voor beginners', price: 6, text: 'Van ‘licht aan’ tot ‘kikker weer terug’. Met plaatjes.', said: 'Begin bij bladzijde 1. Echt waar. Niet bij 13.' },
  { id: 'book-potions', shop: 'books', name: 'Drankjes die meestal niet ontploffen', price: 6, text: 'Met een hoofdstuk over wat je tegen je ouders zegt.', said: 'Lees het woordje ‘meestal’ nog een keer.' },
  { id: 'book-animals', shop: 'books', name: 'Uilen, draken en andere huisdieren', price: 6, text: 'Alles over voeren, borstelen en blussen.', said: 'Niet kietelen! Bladzijde 40 bijt.' },
  { id: 'book-jokes', shop: 'books', name: '1001 spreuken om je vader mee te plagen', price: 4, text: 'Staat niet op je schoollijst. Vreemd eigenlijk.', said: 'Nummer 7 is de beste. Ssst!' },

  { id: 'robe-nacht', shop: 'robes', name: 'Nachtblauw gewaad', price: 25, text: 'Met sterren die ’s avonds echt een beetje schijnen.', said: 'Schitterend, lieverd! Draai eens rond!' },
  { id: 'robe-mos', shop: 'robes', name: 'Mosgroen gewaad', price: 25, text: 'Geweven van zacht mos. Kaboutervrij gewassen.', said: 'Schitterend, lieverd! Draai eens rond!' },
  { id: 'robe-zonsondergang', shop: 'robes', name: 'Gewaad Zonsondergang', price: 25, text: 'Zo warm als een avond in augustus.', said: 'Schitterend, lieverd! Draai eens rond!' },
  { id: 'robe-framboos', shop: 'robes', name: 'Frambozen gewaad', price: 25, text: 'Ruikt een beetje naar jam. Niet aan likken.', said: 'Schitterend, lieverd! Draai eens rond!' },

  { id: 'cauldron-tin', shop: 'cauldrons', name: 'Tinnen ketel', price: 15, text: 'Precies wat school vraagt. Eén deukje, twee oren.', said: 'Goeie keus! Niet mee in bad nemen.' },
  { id: 'cauldron-copper', shop: 'cauldrons', name: 'Koperen ketel', price: 25, text: 'Glimt zo mooi dat je jezelf ziet roeren.', said: 'Goeie keus! Hij roert vanzelf, als hij zin heeft.' },
  { id: 'cauldron-song', shop: 'cauldrons', name: 'Zingende ketel', price: 200, text: 'Zingt onder het koken. Helaas altijd hetzelfde liedje.', said: 'Eindelijk! Ik kan dat liedje niet meer horen.' },

  { id: 'owl-kerkuil', shop: 'owls', name: 'Kerkuil', price: 25, text: 'Vliegt zo zacht dat je hem niet hoort. Zijn gezicht is een hartje.', owl: 'kerkuil' },
  { id: 'owl-bosuil', shop: 'owls', name: 'Bosuil', price: 25, text: 'Dat bekende ‘oehoe’ in het bos: dat is hij.', owl: 'bosuil' },
  { id: 'owl-ransuil', shop: 'owls', name: 'Ransuil', price: 25, text: 'Die oren zijn geen oren, maar veren. Niet tegen hem zeggen.', owl: 'ransuil' },
  { id: 'owl-steenuil', shop: 'owls', name: 'Steenuil', price: 25, text: 'Klein, maar kijkt alsof hij de baas is. Dat is hij ook.', owl: 'steenuil' },
  { id: 'owl-velduil', shop: 'owls', name: 'Velduil', price: 25, text: 'Is overdag ook wakker. Handig voor de post.', owl: 'velduil' },

  { id: 'broom-school', shop: 'brooms', name: 'Schoolbezem', price: 25, broom: 'school', speed: 1, text: 'Braaf en stevig. Je kunt er ook nog mee vegen.', said: 'Helm op! O nee, die hebben we niet. Hoed op!' },
  { id: 'broom-wild', shop: 'brooms', name: 'Bokkensprong', price: 45, broom: 'wild', speed: 1.3, text: 'Sneller, maar heeft een eigen willetje.', said: 'Goed vasthouden! Hij doet soms een koprol.' },
  { id: 'broom-swift', shop: 'brooms', name: 'De Gierzwaluw', price: 500, broom: 'swift', speed: 2, text: 'De snelste bezem ter wereld. Slaapt zelfs in de lucht.', said: '' },

  { id: 'fire-cheese', shop: 'fireworks', name: 'Kaasknaller', price: 2, fire: 'cheese', keep: false, text: 'Een gele knal in de vorm van een kaas. Met gaten!', said: 'Buiten gaat hij vanzelf af. Kijk omhoog!' },
  { id: 'fire-stars', shop: 'fireworks', name: 'Sterrenregen', price: 3, fire: 'stars', keep: false, text: 'Duizend sterren. We hebben ze niet geteld.', said: 'Buiten gaat hij vanzelf af. Kijk omhoog!' },
  { id: 'fire-dragon', shop: 'fireworks', name: 'Drakenpijl', price: 4, fire: 'dragon', keep: false, text: 'Een draak van vuur vliegt over de daken.', said: 'Buiten gaat hij vanzelf af. Kijk omhoog!' }
];
for (const g of GOODS) if (g.eat) g.keep = false;

export const goodOf = (id) => GOODS.find((g) => g.id === id);
export const goodsOf = (shop) => GOODS.filter((g) => g.shop === shop);

/** The letter from school. price: of the cheapest one */
export const LIST = [
  { id: 'wand', name: 'een toverstok', shop: 'wands', price: 30 },
  { id: 'cauldron', name: 'een ketel', shop: 'cauldrons', price: 15 },
  { id: 'robe', name: 'een gewaad', shop: 'robes', price: 25 },
  { id: 'book-spells', name: 'Toveren voor beginners', shop: 'books', price: 6 },
  { id: 'book-potions', name: 'Drankjes die meestal niet ontploffen', shop: 'books', price: 6 },
  { id: 'book-animals', name: 'Uilen, draken en andere huisdieren', shop: 'books', price: 6 }
];
export const WAND_PRICE = LIST[0].price;

/** Do you have this, or one of its kind: owns(p, 'robe') is true with any robe */
export const owns = (p, id) => p.magic.some((m) => m === id || m.startsWith(`${id}-`));
/** Which one of a kind you have, the last one bought: 'mos' for a robe */
export const which = (p, kind) => p.magic.filter((m) => m.startsWith(`${kind}-`)).pop()?.slice(kind.length + 1) || null;

export const listLeft = (p) => LIST.filter((l) => !owns(p, l.id));
export const listDone = (p) => listLeft(p).length === 0;
const costOf = (items) => items.reduce((sum, l) => sum + l.price, 0);
export const vaultOpened = (p) => p.magic.includes(FIRST_RIDE);

// ---------- Your purse ----------

export const purse = (p) => Math.max(0, p.ducatsIn - p.ducatsOut);

/** Puts dukaten in your purse; returns how many still fitted */
export function earn(p, n) {
  const fit = Math.max(0, Math.min(n, PURSE - purse(p)));
  p.ducatsIn = p.ducatsOut + purse(p) + fit;
  return fit;
}

export function pay(p, n) {
  p.ducatsOut += n;
}

/** Remembers that you have this, or that it happened */
export function remember(p, id) {
  if (!p.magic.includes(id)) p.magic = [...p.magic, id];
}

/** All that is in your vault, the first time you get there; returns how many dukaten that was */
export function emptyVault(p) {
  if (vaultOpened(p)) return 0;
  remember(p, FIRST_RIDE);
  return earn(p, VAULT);
}

/**
 * Can you buy this? Returns null when you can, or why not: 'have' (it is yours already), 'poor' (too few dukaten), 'list' (then too
 * little would be left for what school asks)
 */
export function whyNot(p, good, price = good.price) {
  if (good.keep !== false && p.magic.includes(good.id)) return 'have';
  if (!price) return null;
  if (purse(p) < price) return 'poor';
  const kind = good.id.split('-')[0];
  const left = listLeft(p).filter((l) => l.id !== good.id && l.id !== kind);
  return purse(p) - price < costOf(left) ? 'list' : null;
}

/** What is still needed for the things on the list */
export const listCost = (p) => costOf(listLeft(p));

// ---------- Your owls ----------

/** You choose one of these; it is kept in magic too: called-kerkuil-Pluis */
export const OWL_NAMES = ['Pluis', 'Flits', 'Boterham', 'Stroopje', 'Kaasje', 'Knabbel', 'Veertje', 'Maantje', 'Kwast', 'Bliksem', 'Wijsneus', 'Pannenkoek', 'Snor', 'Sokje', 'Professor', 'Oehoentje'];

export const nameOwl = (p, kind, name) => remember(p, `called-${kind}-${name}`);
export function owlName(p, kind) {
  const start = `called-${kind}-`;
  const name = p.magic.find((m) => m.startsWith(start))?.slice(start.length);
  return OWL_NAMES.includes(name) ? name : 'Uil';
}
