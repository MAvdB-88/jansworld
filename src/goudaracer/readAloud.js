/**
 * Reads a book aloud with the Dutch voice of the device, and tells which word it is at, so you can read along.
 *
 * It reads sentence by sentence. Most voices (also on an iPad) tell when they start a word. For a voice that does
 * not, the place is estimated from the length of the words, and that estimate gets better with every sentence.
 */

const SPEEDS = { slow: 0.7, normal: 0.95 };
const LONGEST = 200; // letters in one go: some voices stop halfway through a longer text
const LETTERS_PER_SECOND = 14; // first guess, at normal speed
const SILENT = 5000; // milliseconds without a sound before we say that it does not work

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
synth?.getVoices(); // some browsers only start looking for voices when asked

/** The words as they were written in 1890, for a voice of today. Only for the ear: the book keeps its own spelling */
export function spoken(word) {
  return word
    .replace(/[«»„“”"_()]/g, '')
    .replace(/^[—–-]+/, '')
    .replace(/[—–]+/g, ', ')
    .replace(/^'t\b/i, 'het').replace(/^'k\b/i, 'ik')
    .replace(/ssch/g, 'ss')
    .replace(/([Mm])ensch/g, '$1ens').replace(/([VvWw])isch/g, '$1is').replace(/([Vv])leesch/g, '$1lees')
    .replace(/([a-hj-z])sch(?=(en|e)?[.,;:!?…]*$)/g, '$1s');
}

/** Cuts the words in sentences: lists of [first, last + 1]. words: { t, last } with last at the end of a paragraph */
export function sentencesOf(words) {
  const list = [];
  let from = 0;
  let letters = 0;
  words.forEach((w, i) => {
    letters += w.t.length + 1;
    const stop = /[.!?…]["”»«’')]*$/.test(w.t);
    const breath = letters > LONGEST * 0.6 && /[,;:—]["”»«’')]*$/.test(w.t);
    if (!stop && !breath && !w.last && letters < LONGEST) return;
    list.push([from, i + 1]);
    from = i + 1;
    letters = 0;
  });
  if (from < words.length) list.push([from, words.length]);
  return list;
}

/** The best Dutch voice, or null */
function dutchVoice() {
  const voices = (synth?.getVoices() || []).filter((v) => /^nl\b/i.test(v.lang.replace('_', '-')));
  const points = (v) => (/^nl.NL/i.test(v.lang) ? 4 : 0) + (v.localService ? 2 : 0) + (/enhanced|premium|verbeterd/i.test(v.name) ? 1 : 0);
  return voices.sort((a, b) => points(b) - points(a))[0] || null;
}

export class ReadAloud {
  /** events: word(i), sentence(first, end), finished(), trouble('no-voice' or 'silent') */
  constructor(events) {
    this.events = events;
    this.speed = 'slow';
    this.reading = false;
    this.turn = 0; // the voice may still call back about a sentence we stopped
    this.pace = LETTERS_PER_SECOND;
    this.tellsWords = false;
    window.addEventListener('pagehide', () => this.stop());
  }

  /** Reads from word number at. Call it straight from a tap: an iPad only starts to speak then */
  start(words, sentences, at) {
    this.stop();
    if (!synth || (synth.getVoices().length && !dutchVoice())) {
      this.events.trouble('no-voice');
      return;
    }
    this.words = words;
    this.sentences = sentences;
    this.next = Math.max(0, sentences.findIndex(([, end]) => at < end));
    this.reading = true;
    this.say(at);
  }

  stop() {
    this.turn++;
    this.reading = false;
    clearInterval(this.timer);
    clearTimeout(this.alarm);
    if (synth && (synth.speaking || synth.pending)) synth.cancel();
  }

  say(at) {
    if (this.next >= this.sentences.length) {
      this.stop();
      this.events.finished();
      return;
    }
    const [first, end] = this.sentences[this.next++];
    const from = Math.max(first, at);
    // Where every word starts in what the voice gets to say
    let text = '';
    const starts = [];
    for (let i = from; i < end; i++) {
      starts.push(text.length);
      text += `${spoken(this.words[i].t)} `;
    }
    if (!/[\p{L}\d]/u.test(text)) { // only dots or dashes
      this.say(end);
      return;
    }
    const turn = this.turn;
    const mine = () => turn === this.turn && this.current === speech;
    const speech = new SpeechSynthesisUtterance(text);
    this.current = speech; // also keeps it from being cleaned up while it speaks
    speech.lang = 'nl-NL';
    const voice = dutchVoice();
    if (voice) speech.voice = voice;
    speech.rate = SPEEDS[this.speed];
    let began = 0;
    let told = false;
    const begin = () => {
      if (began) return;
      began = performance.now();
      clearTimeout(this.alarm);
      this.events.sentence(first, end);
      this.events.word(from);
      if (!this.tellsWords) this.estimate(from, end, began, mine);
    };
    speech.onstart = () => mine() && begin();
    speech.onboundary = (e) => {
      if (!mine() || (e.name && e.name !== 'word')) return;
      begin();
      told = true;
      this.tellsWords = true;
      clearInterval(this.timer);
      let k = starts.length - 1;
      while (k > 0 && starts[k] > e.charIndex) k--;
      this.events.word(from + k);
    };
    speech.onend = () => {
      if (!mine()) return;
      clearInterval(this.timer);
      if (began && !told) {
        this.tellsWords = false; // another voice, perhaps
        const seconds = (performance.now() - began) / 1000;
        if (text.length > 25 && seconds > 0.5) this.pace += (text.length / seconds / speech.rate - this.pace) * 0.4;
      }
      this.say(end);
    };
    speech.onerror = () => {
      if (!mine()) return;
      this.stop();
      this.events.trouble('silent');
    };
    clearTimeout(this.alarm);
    this.alarm = setTimeout(() => {
      if (!mine() || began) return;
      this.stop();
      this.events.trouble('silent');
    }, SILENT);
    synth.speak(speech);
  }

  /** For a voice that does not tell its place: longer words, and words before a comma, take more time */
  estimate(from, end, began, mine) {
    const ends = [];
    let sum = 0;
    for (let i = from; i < end; i++) {
      const { t } = this.words[i];
      sum += t.length + 1 + (/[,;:]$/.test(t) ? 3 : 0);
      ends.push(sum);
    }
    let shown = 0;
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      if (!mine()) return;
      const letters = ((performance.now() - began) / 1000) * this.pace * SPEEDS[this.speed];
      let k = shown;
      while (k < ends.length - 1 && ends[k] <= letters) k++;
      if (k === shown) return;
      shown = k;
      this.events.word(from + k);
    }, 60);
  }
}
