/**
 * Reads a book aloud from a recording, and tells which word it is at. It works like ReadAloud (readAloud.js), which is
 * for the books without a recording.
 *
 * The recordings are in public/goudaracer/voice/, made by scripts/goudaracer/voice/record.py: a book is cut in parts
 * of about 40 seconds, and <id>.json tells when every word starts. A part is fetched whole before it plays, because
 * our site cannot send a piece of a file, and Safari wants that when it plays from an address.
 */

const VOICE = `${import.meta.env.BASE_URL}goudaracer/voice/`;
const SPEEDS = { slow: 0.7, normal: 0.9 };
const LOOK = 40; // milliseconds between two looks at which word it is
const EARLY = 0.04; // seconds: a word lights up just before you hear it

/** A moment of silence: an iPad only lets a sound play later when it has played something straight from a tap */
function silence() {
  const bytes = new Uint8Array(44 + 800);
  const v = new DataView(bytes.buffer);
  const text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, bytes.length - 8, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 16000, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, 800, true);
  return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
}

async function get(file, kind) {
  const res = await fetch(VOICE + file);
  if (!res.ok) throw new Error(`voice ${file} ${res.status}`);
  return res[kind]();
}

let recorded = null;
/** The ids of the books that have a recording */
export function recordedBooks() {
  recorded ||= get('books.json', 'json').catch((err) => {
    console.warn('Library:', err);
    recorded = null; // the next time it tries again
    return [];
  });
  return recorded;
}

export class RecordedVoice {
  /** events: word(i), sentence(first, end), finished(), trouble('no-recording') */
  constructor(events) {
    this.events = events;
    this.speed = 'slow';
    this.reading = false;
    this.turn = 0; // to know that you stopped while something was still loading
    this.id = null;
    this.parts = new Map(); // number -> promise of an address
    window.addEventListener('pagehide', () => this.stop());
  }

  /** Gets the start of a book ready, so it can begin at once */
  open(id) {
    if (this.id === id) return;
    this.stop();
    for (const part of this.parts.values()) part.then(URL.revokeObjectURL, () => {});
    this.parts.clear();
    this.id = id;
    this.plan = null;
    this.load(0).catch(() => {}); // it tries again when you want to listen
  }

  /** The address of a part that is on this device, and when its words start; null after the last part */
  async load(n) {
    const { id } = this;
    this.plan ||= get(`${id}.json`, 'json');
    const { plan } = this;
    try {
      const { parts } = await plan;
      if (n >= parts.length || id !== this.id) return null;
      if (!this.parts.has(n)) this.parts.set(n, get(`${id}-${n}.mp3`, 'blob').then((b) => URL.createObjectURL(b)));
      return { url: await this.parts.get(n), at: parts[n].at, from: n ? parts[n - 1].to : 0 };
    } catch (err) {
      if (id === this.id) {
        if (this.plan === plan) this.plan = null;
        this.parts.delete(n);
      }
      throw err;
    }
  }

  /** Reads from word number at. Call it straight from a tap, for an iPad */
  start(words, sentences, at) {
    this.stop();
    this.sentences = sentences;
    this.reading = true;
    if (!this.sound) {
      this.sound = new Audio(silence());
      this.sound.play().catch(() => {});
    }
    this.play(at);
  }

  stop() {
    this.turn++;
    this.reading = false;
    clearInterval(this.timer);
    this.sound?.pause();
  }

  async play(at) {
    const { turn, sound } = this;
    const mine = () => turn === this.turn;
    try {
      const { parts } = await (this.plan || this.load(0).then(() => this.plan));
      const n = parts.findIndex((p) => at < p.to);
      if (!mine()) return;
      if (n < 0) {
        this.stop();
        this.events.finished();
        return;
      }
      const part = await this.load(n);
      if (!mine()) return;
      this.load(n + 1).catch(() => {}); // ready for when this one is over
      const from = part.at[at - part.from] / 100;
      await new Promise((ready, failed) => {
        sound.onloadedmetadata = ready;
        sound.onerror = () => failed(new Error('This recording does not play'));
        sound.onended = sound.onpause = null;
        sound.src = part.url;
        sound.load();
      });
      if (!mine()) return;
      if (at > part.from) sound.currentTime = from;
      sound.preservesPitch = sound.webkitPreservesPitch = true;
      sound.playbackRate = SPEEDS[this.speed];
      await sound.play();
      if (!mine()) return;
      this.follow(part, at, mine);
    } catch (err) {
      if (!mine()) return;
      console.warn('Library:', err);
      this.stop();
      this.events.trouble('no-recording');
    }
  }

  /** Tells every word while the part plays */
  follow(part, at, mine) {
    const { sound } = this;
    let shown = -1;
    const show = (i) => {
      if (i === shown) return;
      shown = i;
      const sentence = this.sentences.find(([, end]) => i < end);
      if (sentence) this.events.sentence(...sentence);
      this.events.word(i);
    };
    show(at);
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      if (!mine()) return;
      const now = (sound.currentTime + EARLY) * 100;
      let i = shown;
      while (i + 1 < part.from + part.at.length && part.at[i + 1 - part.from] <= now) i++;
      show(i);
    }, LOOK);
    sound.onended = () => {
      if (!mine()) return;
      clearInterval(this.timer);
      this.play(part.from + part.at.length);
    };
    // Something else stopped it, like a phone call or another app
    sound.onpause = () => {
      if (!mine() || sound.ended) return;
      this.stop();
      this.events.finished();
    };
  }
}
