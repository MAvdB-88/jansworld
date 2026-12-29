"""
Makes the singing of the fatbike song: public/goudaracer/fatbike-zang.mp3. The music under it is made in the game
(src/goudaracer/fatbikeSong.js). Run it again when the words or the tune there change: LINES below must match.

  pip install piper-tts onnx numpy soundfile imageio-ffmpeg      (in a virtual environment)
  python scripts/goudaracer/sing-fatbike-song.py <folder with voices> <out.mp3> [<out.wav>]

The voices are the free (CC0) Dutch voices nl_NL-pim, -ronnie and -alex (medium) of Piper: the .onnx and .onnx.json
files from https://huggingface.co/rhasspy/piper-voices. No recording of a singer or of another song is used.

How: the voice speaks every line with the lengths of the sounds set by us, so that every vowel starts on its note and
lasts as long as it. Then the pitch of the speech is replaced by the tune, keeping what the mouth does.
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import onnx
import onnxruntime
import soundfile
from onnx import TensorProto, helper

RATE = 22050
FRAME = 256  # samples: the voice counts in these
HOP = 128  # samples between two looks at the sound
SIZE = 1024
BINS = np.arange(SIZE // 2 + 1) * RATE / SIZE  # Hz
EIGHTH = 30 / 140  # seconds
LINE = 16  # eighths
LEAD = 40  # frames before the first beat of a line, for the consonants in front
MARK = 0.25  # seconds: a tick this long before the song, because an mp3 starts a little later in every browser

# Every syllable: the sounds before the vowel, the vowel, the sounds after it, the note (MIDI) and how many eighths
LINES = [
    [('', 'ɪ', 'k', 69, 1), ('st', 'ɑ', 'p', 69, 1), ('', 'ɔ', 'p', 72, 2), ('', 'ɪ', 'k', 72, 1), ('z', 'ɛ', 't', 71, 1),
     ('m', 'ɛɪ', 'n', 69, 2), ('h', 'ɛ', 'lm', 69, 2), ('r', 'ɛ', 'xt', 65, 4)],
    [('d', 'ɪ', '', 67, 2), ('k', 'ə', '', 64, 2), ('b', 'ɑ', 'n', 67, 2), ('d', 'ə', 'n', 72, 2), ('l', 'ɛ', '', 71, 2),
     ('k', 'ə', 'r', 69, 2), ('br', 'eː', 't', 67, 4)],
    [('', 'ɑ', 'l', 69, 1), ('m', 'ɛɪ', 'n', 69, 1), ('vr', 'i', 'n', 72, 2), ('d', 'ə', 'n', 74, 1), ('r', 'ɛɪ', '', 72, 1),
     ('d', 'ə', 'n', 71, 2), ('m', 'eː', '', 72, 2), ('n', 'y', '', 69, 4)],
    [('z', 'ɪ', 'ŋ', 67, 2), ('m', 'aː', 'r', 72, 2), ('m', 'eː', '', 76, 2), ('', 'ɑ', 'ls', 74, 1), ('j', 'ə', '', 72, 1),
     ('h', 'ə', 't', 74, 2), ('ʋ', 'eː', 't', 79, 4)],
    [('f', 'ɛ', 't', 76, 1), ('b', 'ɑj', 'k', 79, 3), ('f', 'ɛ', 't', 76, 1), ('b', 'ɑj', 'k', 79, 3), ('ʋ', 'ɛɪ', '', 74, 2),
     ('ɣ', 'aː', 'n', 76, 2), ('l', 'ɔ', 's', 74, 3)],
    [('l', 'ɑ', 'ŋs', 72, 2), ('d', 'ə', '', 72, 2), ('ʋ', 'aː', 'x', 76, 2), ('', 'ɛ', 'n', 74, 2), ('d', 'oː', 'r', 72, 2),
     ('h', 'ə', 't', 69, 2), ('b', 'ɔ', 's', 72, 3)],
    [('f', 'ɛ', 't', 76, 1), ('b', 'ɑj', 'k', 79, 3), ('f', 'ɛ', 't', 76, 1), ('b', 'ɑj', 'k', 79, 3), ('k', 'aː', 's', 79, 2),
     ('', 'ɛ', 'r', 77, 2), ('b', 'ɛɪ', '', 74, 3)],
    [('h', 'eː', 'l', 77, 2), ('ɣ', 'ʌʊ', '', 81, 2), ('d', 'aː', '', 79, 2), ('z', 'ɪ', 'ŋt', 77, 2), ('m', 'ɛ', 't', 74, 2),
     ('m', 'ɛɪ', '', 72, 4)],
]
# Who sings: voice, how much smaller the mouth is than the speaker's (younger), volume, seconds behind, and which lines
SINGERS = [
    ('pim', 1.08, 1.0, 0.0, range(8)),
    ('ronnie', 1.0, 0.5, 0.018, range(4, 8)),  # the friends join in the chorus
    ('alex', 1.16, 0.5, 0.011, range(4, 8)),
]

# How long a consonant takes, in frames
LENGTH = {**dict.fromkeys('sfxɣzv', 8), **dict.fromkeys('ptk', 7), **dict.fromkeys('bdmnŋlrʋjh', 6)}
STRESSED = 'ɑɛieaoɔʌy'
VOICELESS = 'ptksfxh'
hertz = lambda midi: 440 * 2 ** ((midi - 69) / 12)
smooth = lambda x, n: np.convolve(np.pad(x, n, mode='edge'), np.hanning(n) / np.hanning(n).sum(), 'same')[n:-n]


class Voice:
    """A Piper voice that lets us say how long every sound lasts"""

    def __init__(self, folder, name):
        path = Path(folder) / f'nl_NL-{name}-medium.onnx'
        self.ids = json.loads(Path(f'{path}.json').read_text(encoding='utf8'))['phoneme_id_map']
        model = onnx.load(path)
        lengths = next(n for n in model.graph.node if n.name == '/Ceil')
        name = lengths.output[0]
        lengths.output[0] = 'unused'
        for node in model.graph.node:
            for i, x in enumerate(node.input):
                if x == name:
                    node.input[i] = 'lengths'
        model.graph.input.append(helper.make_tensor_value_info('lengths', TensorProto.FLOAT, ['b', 1, 'p']))
        self.session = onnxruntime.InferenceSession(model.SerializeToString())

    def say(self, sounds):
        """sounds: [(phoneme, start, end)] in frames"""
        ids = self.ids['^'] + self.ids['_']
        ends = [int(round(sounds[0][1]))] + [int(round(end)) for _, _, end in sounds]
        lengths = [ends[0] - 4, 4]
        for (sound, _, _), start, end in zip(sounds, ends, ends[1:]):
            marks = (['ˈ'] if sound[0] in STRESSED else []) + list(sound)
            for mark in marks:
                ids = ids + self.ids[mark] + self.ids['_']
            n = 2 * len(marks)
            lengths += [(end - start) // n + (i < (end - start) % n) for i in range(n)]
        ids = ids + self.ids['$']
        lengths += [12]
        return self.session.run(None, {
            'input': np.array([ids], np.int64), 'input_lengths': np.array([len(ids)]),
            'scales': np.array([0.35, 1, 0], np.float32), 'lengths': np.array([[lengths]], np.float32)
        })[0].reshape(-1)


def plan(line):
    """When every sound of a line comes. Returns the sounds and the notes: [(start, end, midi, end of the vowel)]"""

    def spread(consonants, start, end):
        out = []
        whole = sum(LENGTH[c] for c in consonants)
        for c in consonants:
            stop = start + (end - start) * LENGTH[c] / whole
            out.append((c, start, stop))
            start = stop
        return out

    size = lambda consonants: sum(LENGTH[c] for c in consonants)
    eighth = EIGHTH * RATE / FRAME
    sounds = spread(line[0][0], LEAD - size(line[0][0]), LEAD)
    notes = []
    start = LEAD
    for i, (_, vowel, after, midi, eighths) in enumerate(line):
        last = i == len(line) - 1
        following = '' if last else line[i + 1][0]
        end = start + eighths * eighth * (0.85 if last else 1)
        squeeze = min(1, (end - start) * 0.5 / max(1, size(after) + size(following)))  # half of it is the vowel
        done = end - squeeze * (size(after) + size(following))
        if len(vowel) == 2 and vowel[1] != 'ː':  # two vowels in one: ij, ou, i
            cut = start + (done - start) * 0.6
            sounds += [(vowel[0], start, cut), (vowel[1], cut, done)]
        else:
            sounds.append((vowel, start, done))
        sounds += spread(after, done, end - squeeze * size(following)) + spread(following, end - squeeze * size(following), end)
        notes.append((start, end, midi, done))
        start += eighths * eighth
    return sounds, notes


def pitch(x, low=60, high=350):
    """The pitch of the voice at every hop, and how sure that is (0 to 1)"""
    longest, shortest, window = RATE // low, RATE // high, 1024
    count = len(x) // HOP + 1
    padded = np.pad(x, (window, window + longest))
    match = np.zeros((count, longest + 2))
    for i in range(count):
        s = padded[i * HOP + window // 2:][:window + longest + 2]
        r = s[:window]
        both = np.fft.irfft(np.conj(np.fft.rfft(r, 4096)) * np.fft.rfft(s, 4096))[:longest + 2]
        energy = np.concatenate([[0], np.cumsum(s ** 2)])
        match[i] = both / np.sqrt((r @ r + 1e-6) * (energy[window:window + longest + 2] - energy[:longest + 2] + 1e-6))
    # The best path through it, without jumps where that can be
    lags = np.arange(shortest, longest)
    score = match[:, shortest:longest] - 0.02 * np.log2(lags / shortest)
    steps = np.arange(-6, 7)
    best, back = score[0], []
    for row in score[1:]:
        options = np.full((len(steps), len(lags)), -1e9)
        for j, d in enumerate(steps):
            options[j, max(0, -d):len(lags) - max(0, d)] = best[max(0, d):len(lags) - max(0, -d)] - abs(d) * 0.01
        choice = options.argmax(0)
        near, jump = options.max(0), best.max() - 0.35
        back.append(np.where(near < jump, best.argmax(), np.arange(len(lags)) + steps[choice]))
        best = np.maximum(near, jump) + row
    path = [best.argmax()]
    for row in back[::-1]:
        path.append(row[path[-1]])
    path = np.array(path[::-1])
    return RATE / lags[path], match[np.arange(count), lags[path]]


def mouth(x, f0, sure):
    """What the mouth does: the smooth power spectrum at every hop, without the pitch (as CheapTrick in WORLD)"""
    out = np.zeros((len(f0), len(BINS)))
    padded = np.pad(x, SIZE)
    quefrency = np.minimum(np.arange(SIZE), SIZE - np.arange(SIZE)) / RATE
    for i in range(len(f0)):
        f = f0[i] if sure[i] > 0.6 else 160
        half = int(1.5 * RATE / f)
        window = np.hanning(2 * half + 3)[1:-1]
        s = padded[i * HOP + SIZE - half:][:2 * half + 1] * window / np.sqrt((window ** 2).sum())
        power = np.abs(np.fft.rfft(s, SIZE)) ** 2 + 1e-10
        wide = f / BINS[1] / 3
        total = np.concatenate([[0], np.cumsum(np.concatenate([power[1:200][::-1], power, power[-200:-1][::-1]]))])
        at = lambda k: np.interp(k + 199.5 + np.arange(len(power)), np.arange(len(total)), total)
        cepstrum = np.fft.irfft(np.log((at(wide) - at(-wide)) / (2 * wide)))
        lifter = np.sinc(f * quefrency) * (1.18 - 0.18 * np.cos(2 * np.pi * f * quefrency))
        out[i] = np.exp(np.fft.rfft(cepstrum * lifter).real)
    return out


def sound(power, voiced, f0, rng):
    """The sound of that mouth at the pitch f0 (for every sample). voiced: how much of it is voice, not breath"""
    out = np.zeros(len(power) * HOP + 2 * SIZE)
    fold = np.r_[1, np.full(SIZE // 2 - 1, 2), 1, np.zeros(SIZE // 2 - 1)]
    filter_of = lambda p: np.exp(np.fft.rfft(np.fft.irfft(np.log(np.maximum(p, 1e-12)) / 2) * fold))
    fade = np.r_[np.ones(SIZE // 2), np.hanning(SIZE)[SIZE // 2:]]
    turns = np.cumsum(f0 / RATE)
    for t in np.interp(np.arange(1, int(turns[-1])), turns, np.arange(len(turns))):  # one pulse for every turn
        i = min(int(t / HOP), len(power) - 2)
        k = min(1, t / HOP - i)
        v = voiced[i] * (1 - k) + voiced[i + 1] * k
        if v.max() < 0.02:
            continue
        p = np.exp(np.log(power[i]) * (1 - k) + np.log(power[i + 1]) * k) * v
        start = int(t)
        h = filter_of(p) * np.sqrt(RATE / f0[start]) * np.exp(-2j * np.pi * np.arange(len(BINS)) * (t - start) / SIZE)
        h[0] = 0
        out[start:start + SIZE] += np.fft.irfft(h) * fade
    window = np.hanning(2 * HOP + 1)[:-1]
    for i in range(len(power)):
        hiss = np.fft.rfft(rng.standard_normal(2 * HOP) * window, SIZE)
        out[i * HOP:][:SIZE] += np.fft.irfft(hiss * filter_of(power[i] * (1 - voiced[i])))
    return out


def tune(notes, count, rng):
    """The pitch of every sample, an octave below the notes: a slide into each, and a long one trembles"""
    t = np.arange(count) / FRAME
    midi = np.full(count, float(notes[0][2]))
    for start, _, note, _ in notes:
        midi[t >= start - 3] = note
    midi = smooth(midi, int(0.07 * RATE))
    for start, end, _, _ in notes:
        s = (t - start) * FRAME / RATE
        during = (t >= start - 3) & (t < end)
        midi -= 0.6 * np.exp(-np.maximum(s, 0) / 0.05) * during * np.clip((t - start + 3) / 3, 0, 1)
        if (end - start) * FRAME / RATE > 0.35:
            midi += 0.2 * np.sin(2 * np.pi * 5.6 * (s - 0.2)) * np.clip((s - 0.2) / 0.2, 0, 1) * during
    knots = np.arange(0, count + RATE // 4, RATE // 4)
    return hertz(midi - 12 + np.interp(np.arange(count), knots, rng.normal(0, 0.05, len(knots))))


def sing(voice, line, smaller, rng):
    """One line, sung; it starts LEAD frames before the beat"""
    sounds, notes = plan(line)
    speech = voice.say(sounds)
    f0, sure = pitch(speech)
    power = mouth(speech, f0, sure)
    t = np.arange(len(f0)) * HOP / FRAME
    voiced, soft = np.zeros(len(t)), np.zeros(len(t))
    for s, start, end in sounds:
        during = (t >= start) & (t < end)
        voiced[during] = s[0] not in VOICELESS
        soft[during] = s[0] in 'zvɣ'  # half voice, half breath
    voiced = smooth(voiced * np.clip((sure - 0.25) / 0.2, 0, 1), 7)
    breath = np.maximum(np.clip((BINS - 4500) / 3500, 0, 1) * 0.5, soft[:, None] * np.clip((BINS - 1500) / 1500, 0, 1) * 0.85)
    voiced = voiced[:, None] * (1 - breath)
    source = np.minimum(BINS / smaller, BINS[-1])
    power = np.exp([np.interp(source, BINS, np.log(p)) for p in power])
    # Sung, not spoken: every vowel is loud until its end
    loud = np.sqrt(power.sum(1))
    boost = np.ones(len(t))
    for start, _, _, done in notes:
        during = (t >= start + 1) & (t < done)
        boost[during] = np.clip((np.percentile(loud, 85) / np.maximum(loud[during], 1e-6)) ** 0.75, 0.5, 5)
    power = power * smooth(boost, 9)[:, None] ** 2
    power = power * (1 + 1.5 * np.exp(-((BINS - 2900) / 700) ** 2))  # a singer cuts through the music here
    return sound(power, voiced, tune(notes, len(t) * HOP, rng), rng), notes


def main():
    voices, target = sys.argv[1], Path(sys.argv[2])
    length = round(len(LINES) * LINE * EIGHTH * RATE)
    song = np.zeros(length)
    wrong = []
    for number, (name, smaller, volume, late, which) in enumerate(SINGERS):
        voice = Voice(voices, name)
        rng = np.random.default_rng(number)
        part = np.zeros(length)
        for l in which:
            wave, notes = sing(voice, LINES[l], smaller, rng)
            at = round((l * LINE * EIGHTH + late) * RATE) - LEAD * FRAME
            np.add.at(part, (at + np.arange(len(wave))) % length, wave)  # round and round
            f0, sure = pitch(wave, 90, 600)
            t = np.arange(len(f0)) * HOP / FRAME
            for start, _, midi, done in notes:
                hear = (t > start + 3) & (t < done - 1) & (sure > 0.5)
                wrong.append(12 * np.log2(np.median(f0[hear]) / hertz(midi - 12)) if hear.any() else 12)
        song += part * volume / np.sqrt((part[part != 0] ** 2).mean())
    print(f'{len(wrong)} notes, at most {np.abs(wrong).max():.2f} semitones off')
    # A small room around it, and no peaks
    rng = np.random.default_rng(9)
    room = rng.standard_normal(int(0.5 * RATE)) * np.exp(-np.arange(int(0.5 * RATE)) / (0.11 * RATE))
    echo = np.fft.irfft(np.fft.rfft(song) * np.fft.rfft(room / np.sqrt((room ** 2).sum()), length), length)
    song = np.tanh((song + 0.16 * echo) / song.std() * 0.32)
    mark = np.zeros(round(MARK * RATE) * 2)
    mark[round(MARK * RATE):][:22] = 0.95 * np.sin(np.arange(22) * np.pi / 5.5)
    out = np.concatenate([mark, song / np.abs(song).max() * 0.9])
    wav = Path(sys.argv[3]) if len(sys.argv) > 3 else target.with_suffix('.wav')
    soundfile.write(wav, out, RATE)
    import imageio_ffmpeg
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error', '-i', wav, '-b:a', '56k', target], check=True)
    if len(sys.argv) <= 3:
        wav.unlink()


if __name__ == '__main__':
    main()
