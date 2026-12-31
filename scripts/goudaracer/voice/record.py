"""
Records the books of GoudaRacer's library with a computer voice, and finds when every word is said, so the word can
light up while it is read (src/goudaracer/readAloud.js).

    python record.py <work folder> [book id ...]        without ids: every book that has no recording yet

Writes public/goudaracer/voice/<id>.json, <id>-<n>.mp3 and books.json, the list of recorded books. The work folder keeps every take: run it again and it goes
on where it was. Every stretch of text is checked by speech recognition and said again when it went wrong; what is
still doubtful is listed at the end, to listen to.

The voice: Chatterbox Multilingual (Resemble AI, MIT), sounding like nathalie.flac: three sentences by a Flemish
speaker who gave recordings away for computer voices (CC0, github.com/OHF-Voice/voice-datasets, nl_BE-nathalie).

Needs Python 3.11 with: chatterbox-tts "setuptools<81" faster-whisper soundfile, and for the graphics card
torch==2.6.0+cu126 torchaudio==2.6.0+cu126 from https://download.pytorch.org/whl/cu126. It takes about 3 seconds for
one second of speech on a Quadro P1000 (4 GB), and much longer without a graphics card.
"""
import difflib, hashlib, json, re, sys, time
from pathlib import Path
import numpy as np
import soundfile as sf
from spelling import modern

HERE = Path(__file__).parent
PUBLIC = HERE.parents[2] / 'public' / 'goudaracer'
OUT = PUBLIC / 'voice'
REFERENCE = HERE / 'nathalie.flac'
SHORT, LONG = 60, 210  # letters in one go: the voice stumbles over very short and very long texts
PART = 38  # seconds in one file, about
TAKES = 5
GOOD = 0.97
RATE = 24000


def words_of(book):
    """The same words in the same order as blocksOf() in reading.js: (word, last of its paragraph, in a heading)"""
    words = []
    for p in book['text']:
        if not isinstance(p, str):
            continue
        head = p.startswith('# ')
        p = p[2:] if head else p
        lines = [line.split() for line in p.split('\n')]
        flat = [w for line in lines for w in line]
        ends = set(np.cumsum([len(line) for line in lines]) - 1)
        for i, w in enumerate(flat):
            words.append({'t': w, 'last': i == len(flat) - 1, 'line': bool(book.get('verse')) and i in ends, 'head': head})
    return words


def stretches(words):
    """Cuts the words into pieces to say in one go, [first, end): whole sentences where that is possible"""
    pieces, start, letters = [], 0, 0
    for i, w in enumerate(words):
        letters += len(w['t']) + 1
        stop = re.search(r'[.!?…]["”»«’\')]*$', w['t'])
        rest = 0  # letters left in this paragraph
        for x in words[i + 1:]:
            if w['last']:
                break
            rest += len(x['t']) + 1
            if x['last']:
                break
        breath = letters > LONG * 0.7 and (re.search(r'[,;:]["”»«’\')]*$', w['t']) or w['line'])
        if w['last'] or (stop and letters >= SHORT and rest >= SHORT / 2) or breath or letters > LONG * 1.3:
            pieces.append((start, i + 1))
            start, letters = i + 1, 0
    return pieces


def plain(text):
    return re.sub(r"[^a-zà-ÿ ]", '', text.lower().replace('-', ' ')).split()


def score(want, heard):
    a, b = ''.join(plain(want)), ''.join(plain(heard))
    return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio() if a else 1


class Voice:
    def __init__(self):
        import torch
        self.torch = torch
        load = torch.load
        torch.load = lambda *a, **k: load(*a, **{**k, 'map_location': 'cpu'})
        from chatterbox.mtl_tts import ChatterboxMultilingualTTS
        self.m = ChatterboxMultilingualTTS.from_pretrained(device='cpu')
        self.card = torch.cuda.is_available()
        if self.card:  # half precision: whole, it does not fit in 4 GB
            self.m.t3.half().to('cuda'); self.m.s3gen.to('cuda'); self.m.ve.to('cuda')
            self.m.device = 'cuda'
        self.m.prepare_conditionals(str(REFERENCE), exaggeration=0.5)
        if self.card:
            self.m.conds.t3.to(dtype=torch.float16)

    def say(self, text, seed):
        self.torch.manual_seed(seed)
        return self.m.generate(text, language_id='nl', exaggeration=0.5, cfg_weight=0.5).squeeze(0).numpy()


class Ear:
    def __init__(self):
        from faster_whisper import WhisperModel
        from faster_whisper.tokenizer import Tokenizer
        self.m = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8', cpu_threads=5)
        self.tokens = Tokenizer(self.m.hf_tokenizer, True, task='transcribe', language='nl')

    def heard(self, sound):
        parts, _ = self.m.transcribe(sound, language='nl', beam_size=3, condition_on_previous_text=False)
        return ' '.join(p.text.strip() for p in parts)

    def starts(self, sound, said):
        """When each of the words begins, in seconds, and when the last one ends"""
        from faster_whisper.audio import pad_or_trim
        features = self.m.feature_extractor(sound)
        frames = features.shape[-1]
        encoded = self.m.encode(pad_or_trim(features))
        text = ' ' + ' '.join(w for w in said if w)
        found = self.m.find_alignment(self.tokens, [self.tokens.encode(text)], encoded, min(frames, 3000))[0]
        letters = []  # the time of every letter that is not a space
        for f in found:
            t = f['word'].replace(' ', '')
            letters += [f['start'] + (f['end'] - f['start']) * k / max(1, len(t)) for k in range(len(t))]
        ends = [f['end'] for f in found if re.search(r'\w', f['word'])]
        at, k = [], 0
        for w in said:
            at.append(letters[min(k, len(letters) - 1)] if letters else 0)
            k += len(w.replace(' ', ''))
        return at, max(ends or [len(sound) / 16000])


def to16k(x):
    import librosa
    return librosa.resample(x.astype(np.float32), orig_sr=RATE, target_sr=16000)


def trim(x):
    """Without the silence around it"""
    size = 240
    loud = np.sqrt(np.convolve(x ** 2, np.ones(size) / size, 'same'))
    on = np.flatnonzero(loud > max(0.004, loud.max() * 0.02))
    return x[max(0, on[0] - 1200):on[-1] + 2400] if len(on) else x


def level(x):
    x = x * (0.09 / max(1e-4, np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2)) if np.any(np.abs(x) > 0.01) else 1))
    top = np.abs(x).max()
    return x * (0.92 / top) if top > 0.92 else x


def record(book, voice, ear, work):
    words = words_of(book)
    said = [modern(words[i]['t'], words[i - 1]['t'] if i else '') for i in range(len(words))]
    folder = work / book['id']
    folder.mkdir(parents=True, exist_ok=True)
    doubts, parts, sounds, at, first, clock = [], [], [], [], 0, 0.0
    pieces = stretches(words)

    def close(end):
        nonlocal sounds, at, first, clock
        n = len(parts)
        sf.write(OUT / f"{book['id']}-{n}.mp3", np.concatenate(sounds), RATE, format='MP3', bitrate_mode='CONSTANT', compression_level=0.78)
        parts.append({'to': end, 'at': at})
        sounds, at, first, clock = [], [], end, 0.0

    for number, (a, b) in enumerate(pieces):
        text = ' '.join(w for w in said[a:b] if w)
        if not re.search(r'[.!?…]$', text):
            text += '.' if words[b - 1]['last'] else ','
        key = hashlib.sha1(text.encode()).hexdigest()[:12]
        best_file, note = folder / f'{key}.wav', folder / f'{key}.json'
        if note.exists():
            best = json.loads(note.read_text('utf-8'))
            x, _ = sf.read(best_file, dtype='float32')
        else:
            best, x = {'score': -1}, None
            began = time.time()
            for take in range(TAKES):
                y = trim(voice().say(text, 1000 + take))
                heard = ear().heard(to16k(y))
                pace = len(text) / (len(y) / RATE)
                s = score(text, heard) - (0.1 if not 7 < pace < 24 else 0)  # much too long or too short: something odd
                if s > best['score']:
                    best, x = {'score': round(s, 3), 'heard': heard, 'text': text, 'take': take, 'pace': round(pace, 1)}, y
                if s >= GOOD:
                    break
            sf.write(best_file, x, RATE)
            note.write_text(json.dumps(best, ensure_ascii=False), 'utf-8')
            print(f"{book['id']} {number + 1}/{len(pieces)}  {best['score']}  take {best['take'] + 1}  {len(x) / RATE:.1f} s in {time.time() - began:.0f} s", flush=True)
        if best['score'] < GOOD:
            doubts.append(best)
        starts, end = ear().starts(to16k(x), said[a:b])
        x = level(x[:int(min(len(x) / RATE, end + 0.35) * RATE)])
        fade = min(480, len(x)); x[-fade:] = x[-fade:] * np.linspace(1, 0, fade)
        at += [round((clock + t) * 100) for t in starts]
        w = words[b - 1]
        rest = 0.9 if w['head'] else 0.65 if w['last'] else 0.3 if re.search(r'[.!?…]', w['t'][-2:]) else 0.12
        sounds += [x, np.zeros(int(rest * RATE), np.float32)]
        clock += len(x) / RATE + int(rest * RATE) / RATE
        if clock >= PART or b == len(words):
            close(b)
    (OUT / f"{book['id']}.json").write_text(json.dumps({'words': len(words), 'parts': parts}, separators=(',', ':')), 'utf-8')
    print(f"== {book['id']}: {len(words)} words, {len(parts)} files, {len(doubts)} doubtful", flush=True)
    for d in doubts:
        print(f"   {d['score']}  text:  {d['text']}\n         heard: {d['heard']}", flush=True)


def once(make):
    made = []
    return lambda: made[0] if made else (made.append(make()), made[0])[1]


if __name__ == '__main__':
    work, ids = Path(sys.argv[1]), sys.argv[2:]
    books = json.loads((PUBLIC / 'books.json').read_text('utf-8'))
    OUT.mkdir(exist_ok=True)
    voice, ear = once(Voice), once(Ear)
    for book in books:
        if book['id'] in ids or (not ids and not (OUT / f"{book['id']}.json").exists()):
            record(book, voice, ear, work)
    done = [b['id'] for b in books if (OUT / f"{b['id']}.json").exists()]
    (OUT / 'books.json').write_text(json.dumps(done), 'utf-8')  # the game looks here which books have a recording
