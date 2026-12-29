"""
Makes the music of the guitar car, two metal songs made for this game: gitaarauto.mp3 for on the road and the faster,
rougher gitaarauto-vliegen.mp3 for in the air, both in public/goudaracer/. Run it again when a song below changes; bpm
and the number of bars must match src/goudaracer/rockSong.js.

  pip install numpy scipy numba soundfile imageio-ffmpeg      (in a virtual environment)
  python scripts/goudaracer/play-guitar-car-song.py <folder for the recordings> <gitaarauto or gitaarauto-vliegen> <out.mp3> [<out.wav>]

Nothing here is a tone from a computer: every note is a recording of a real string or drum. They are downloaded into
the folder the first time (about 210 MB, do not commit them):
  - guitar: Electric Guitar FSBS (direct) of FreePats, CC0
  - bass: Growlybass of Karoryfer Samples, royalty-free
  - drums: MuldjordKit of DrumGizmo.org, by Lars Muldjord, CC BY 4.0: keep the credit in the game
  - amplifier: a model of a Mesa Boogie Mark IIC+ from the ToneLibrary of GuitarML
No recording and no riff of a band is used.

How: every guitar part is played note by note as the bare signal of the strings, a few milliseconds and cents off as
people do, and goes through the amplifier and a loudspeaker as a whole. The rhythm guitar is played four times, two for
each ear. The song goes round and round, so whatever still sounds at the end is heard at the start.
"""

import json
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numba
import numpy as np
import soundfile
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, resample_poly, sosfilt

RATE = 44100
MARK = 0.25  # seconds: a tick this long before the song, because an mp3 starts a little later in every browser
BEFORE = 2 * RATE  # samples: whatever remembers the past hears the end of the song first

# ---------- The songs ----------

# Rhythm guitar, a bar on every line. x: the low E, muffled with the palm; (a): another muffled note; a: one note;
# A: a power chord; -: quiet. The number is how many sixteenths, 1 when there is none; with a * it is picked again on
# every sixteenth
MAIN = [
    'x2 x x x2 x x Bb2 A2 x2 G2',
    'x2 x x x2 x x D2 C#2 x2 C2',
    'x2 x x x2 x x Bb2 A2 x2 G2',
    'x2 x x F2 x x G2 F2 x x F#2',
    'x2 x x x2 x x Bb2 A2 x2 G2',
    'x2 x x x2 x x D2 C#2 x2 C2',
    'x2 x x x2 x x Bb2 A2 x2 G2',
    'x2 x x Bb2 x x B4 Bb4',
]
VERSE = [
    'x2 x2 x2 g2 x2 x2 bb2 a2',
    'x2 x2 x2 g2 x2 f2 x2 f#2',
    'x2 x2 x2 g2 x2 x2 bb2 a2',
    'C6 B2 x x x x D2 D#2',
    'x2 x2 x2 g2 x2 x2 bb2 a2',
    'x2 x2 x2 g2 x2 f2 x2 f#2',
    'x2 x2 x2 g2 x2 x2 bb2 a2',
    'C4 B4 Bb4 B2 x x',
]
CHORUS = [
    'E6 x x E6 D2', 'C6 (c) (c) C6 D2', 'G6 (g) (g) G6 F#2', 'D6 (d) (d) D6 D#2',
    'E6 x x E6 D2', 'C6 (c) (c) C6 B2', 'A6 (a) (a) A6 Bb2', 'B6 (b) (b) B4 (b) (b) (b) (b)',
]
UNDER_SOLO = [f'{r}4 {m} {m} {m} {m} {r}2 {m} {m} {m} {m} {m} {m}' for r, m in
              [('E', 'x'), ('E', 'x'), ('C', '(c)'), ('D', '(d)'), ('E', 'x'), ('E', 'x'), ('A', '(a)'), ('B', '(b)')]]
SLOW = [
    'x x x2 -2 x x x2 -2 F2 E2', 'x x x2 -2 x x x2 -2 Bb4', 'x x x2 -2 x x x2 -2 F2 E2', 'x x x2 -2 x x x2 -2 G2 F#2',
    'x x x2 -2 x x x2 -2 F2 E2', 'x x x2 -2 x x x2 -2 Bb4', 'x x x x x x x x x x x x x x x x', 'E4 F4 G4 Bb4',
]
RHYTHM = MAIN + VERSE + CHORUS + UNDER_SOLO + SLOW

# Lead guitar: notes (MIDI) and their sixteenths. ^2: pushed up two semitones; v12: dives down twelve; ~: with a wobble
MELODY = [
    '76:6 74:2 71~:8', '72:6 74:2 76~:8', '79:6 78:2 74~:8', '78:4 81:4 78~:8',
    '76:6 78:2 79~:8', '84:6 83:2 79~:8', '81:6 79:2 76~:8', '75~:8 78:4 83~:4',
]
SOLO = [
    '81^2:6 79:2 76:2 79:2 76:2 74:2',
    '83 79 76 79 76 74 76 74 71 74 71 69 71 69 67 64',
    '64 67 72 76 72 76 79 84 79 84 88 84 79 76 72 67',
    '66 69 74 78 74 78 81 86 86 81 78 81 86^2:4',
    '88~:8 86 84 83 81 79 78 76 75',
    '76 79 83 76 79 83 88 83 79 83 79 76 79 76 71 76',
    '69 72 76 81 76 81 84 81 88 84 81 84 88~:4',
    '87 83 78 75 78 83 87 90 90:2 87:2 83~:4',
]
SCALE = [64, 66, 67, 69, 71, 72, 74]  # E minor

# Drums, a bar for every line: x is a hit, o a softer one
THRASH = {'kick': 'x.xxx.xxx.x.x.x.', 'snare': '....x.......x...', 'hat': 'x.x.x.x.x.x.x.x.'}
FAST = {'kick': 'x..xx..xx..xx..x', 'snare': '..x...x...x...x.', 'ride': 'x.x.x.x.x.x.x.x.'}
WIDE = {'kick': 'x.....xx..x..xx.', 'snare': '........x.......', 'open': 'x...x...x...x...'}
DOUBLE = {'kick': 'xxxxxxxxxxxxxxxx', 'snare': '....x.......x...', 'bell': 'x...x...x...x...'}
HEAVY = {'kick': 'xxx...xxx...x.x.', 'snare': '........x.......', 'china': 'x...x...x...x...'}
BIG = {'left': 'x...............'}  # a cymbal on the first beat
BIG2 = {'right': 'x...............'}
FILL = {'kick': 'x.xxx.xxx.x.x.x.', 'snare': '....x...xx......', 'tom1': '..........xx....', 'tom2': '............x...',
        'tom3': '.............x..', 'tom4': '..............xx', 'hat': 'x.x.x.x.........'}
FILL2 = {'kick': 'x.....xx..x.x.x.', 'snare': '........xx.xx...', 'tom2': '.............x..', 'tom4': '..............xx',
         'open': 'x...x...........'}
RISE = {'kick': 'x...x...x...x...', 'snare': 'oooooooooooooooo'}
LAST = {'kick': 'x.x.x.x.x.x.x.x.', 'snare': 'xx..............', 'tom1': '..xxxx..........', 'tom2': '......xxx.......',
        'tom3': '.........xxx....', 'tom4': '............xxxx'}
DRUMS = (
    [THRASH | BIG, THRASH, THRASH, THRASH, THRASH | BIG2, THRASH, THRASH, FILL]
    + [FAST | BIG, FAST, FAST, FAST | BIG2, FAST, FAST, FAST, FILL]
    + [WIDE | BIG, WIDE | BIG2, WIDE | BIG, WIDE | BIG2, WIDE | BIG, WIDE | BIG2, WIDE | BIG, FILL2]
    + [DOUBLE | BIG, DOUBLE, DOUBLE | BIG2, DOUBLE, DOUBLE | BIG, DOUBLE, DOUBLE | BIG2, FILL]
    + [HEAVY | BIG, HEAVY, HEAVY, HEAVY, HEAVY | BIG2, HEAVY, RISE, LAST]
)

# In the air: fast and chromatic, and nothing in a friendly key
STORM = [
    'e*6 f*2 e*4 bb*2 a*2', 'e*6 f*2 g#*2 g*2 f*2 e*2', 'e*6 f*2 e*4 bb*2 a*2', 'c*4 b*4 bb*4 f#*4',
    'e*6 f*2 e*4 bb*2 a*2', 'e*6 f*2 g#*2 g*2 f*2 e*2', 'e*6 f*2 e*4 bb*2 a*2', 'F4 F#4 C4 B2 x x',
]
STABS = [
    'x x x x F2 x x x x F#2 x x F2', 'x x x x F2 x x Bb4 A4', 'x x x x F2 x x x x F#2 x x F2', 'x x x x C#2 x x C4 B4',
    'x x x x F2 x x x x F#2 x x F2', 'x x x x F2 x x Bb4 A4', 'x x x x F2 x x x x F#2 x x F2', 'G#4 G4 F#4 F4',
]
EVIL = ['E8 bb4 b4', 'F8 e4 f4', 'E8 bb4 b4', 'C8 b4 bb4', 'E8 bb4 b4', 'F#8 c4 b4', 'E8 bb4 b4', 'D#4 D4 C#4 C4']
CHASE = ['E*8 F*8', 'E*8 D#*8', 'G*8 F#*8', 'F*8 E*8']
CHASE2 = ['E*8 Bb*8', 'A*8 G#*8', 'G*8 C#*8', 'C*8 B*8']
END = ['E*6 F*2 E*4 Bb*2 A*2', 'E*6 F*2 G#*2 G*2 F*2 E*2'] * 3 + ['C*8 B*8', 'Bb4 A4 F#2 F2 x x x x']
SOLO_LEFT = [
    '88^3:8 88v24:8',
    '76 77 79 80 82 80 79 77 76 75 73 72 70 72 73 75',
    '76 82 79 85 82 88 85 82 79 85 82 79 76 79 73 76',
    '78 79 78 77 78 79 80 81 82 83 84 85 86 87 88 89',
    '90~:6 89 88 87 86 85 84 83 82 81 80',
    '83 84 83 80 83 84 83 80 77 80 77 76 77 76 73 72',
    '71 77 71 77 72 78 72 78 73 79 73 79 74 80 74 80',
    '87^3:4 90v24:12',
]
SOLO_RIGHT = [
    '64 65 67 70 71 70 67 65 64 70 71 76 77 76 71 70',
    '76 77 79 82 83 82 79 77 76 82 83 88 89 88 83 82',
    '88 89 88 85 88 89 88 85 82 83 82 79 82 83 82 79',
    '81^4:8 85^4:8',
    '89 85 82 79 88 84 81 78 87 83 80 77 86 82 79 76',
    '75 76 78 79 81 82 84 85 87 88 87 85 84 82 81 79',
    '90^2:2 90^2:2 90^2:2 90^2:2 89 88 87 86 85 84 83 82',
    '83^5:6 88v24:10',
]
SKANK = {'kick': 'x..xx..xx..xx..x', 'snare': '..x...x...x...x.', 'hat': 'x.x.x.x.x.x.x.x.'}
SKANK_RIDE = {'kick': 'x..xx..xx..xx..x', 'snare': '..x...x...x...x.', 'ride': 'x.x.x.x.x.x.x.x.'}
BLAST = {'kick': 'x.x.x.x.x.x.x.x.', 'snare': '.x.x.x.x.x.x.x.x', 'china': 'x...x...x...x...'}
ROLLING = {'kick': 'xxxxxxxxxxxxxxxx', 'snare': '....x.......x...', 'hat': 'x.x.x.x.x.x.x.x.'}
TRIBE = {'kick': 'x.....xxxxxx..xx', 'snare': '........x.......', 'tom4': '..x.x.......x.x.', 'open': 'x.......x.......'}
STORM_DRUMS = (
    [SKANK | BIG, SKANK, SKANK, SKANK, SKANK | BIG2, SKANK, SKANK, LAST]
    + [ROLLING | BIG, ROLLING, ROLLING, ROLLING, ROLLING | BIG2, ROLLING, ROLLING, FILL]
    + [TRIBE | BIG, TRIBE | BIG2, TRIBE | BIG, TRIBE | BIG2, TRIBE | BIG, TRIBE | BIG2, TRIBE | BIG, RISE]
    + [SKANK_RIDE | BIG, SKANK_RIDE, SKANK_RIDE | BIG2, SKANK_RIDE, SKANK_RIDE | BIG, SKANK_RIDE, SKANK_RIDE | BIG2, LAST]
    + [DOUBLE | BIG, DOUBLE, DOUBLE | BIG2, DOUBLE, DOUBLE | BIG, DOUBLE, DOUBLE | BIG2, FILL]
    + [BLAST | BIG, BLAST, BLAST | BIG2, BLAST, BLAST | BIG, BLAST, BLAST | BIG2, LAST]
)

# tune: semitones the guitars are tuned down; lead: for each of two players what they play and from which bar;
# harmony: the second player follows the first one a third below in the melody; bite: extra colour on the rhythm
# guitars; kit: how loud the drums are; drive: how far the amplifier is open for the four rhythm guitars and the lead
SONGS = {
    'gitaarauto': dict(
        bpm=160, tune=0, rhythm=RHYTHM, drums=DRUMS, harmony=True, lead=[[(16, MELODY), (24, SOLO)], [(16, MELODY)]],
        drive=[0.24, 0.24, 0.18, 0.18, 0.4], bite=None, kit=0.62, hall=0.22),
    'gitaarauto-vliegen': dict(
        bpm=210, tune=-1, rhythm=STORM + STABS + EVIL + CHASE * 2 + CHASE2 * 2 + END, drums=STORM_DRUMS, harmony=False,
        lead=[[(24, SOLO_LEFT)], [(32, SOLO_RIGHT)]], drive=[0.27, 0.27, 0.22, 0.22, 0.5],
        bite=[(80, 2), (250, 2), (600, 2), (1500, 3), (3000, 1), (5000, 3), (9000, 3)], kit=0.49, hall=0.12),
}
SONG = STEP = LENGTH = None


def choose(name):
    """Which song everything below is about. STEP: seconds of a sixteenth, 16 in a bar; LENGTH: samples"""
    global SONG, STEP, LENGTH
    SONG = SONGS[name]
    STEP = 15 / SONG['bpm']
    LENGTH = round(len(SONG['rhythm']) * 16 * STEP * RATE)
    assert len(SONG['rhythm']) == len(SONG['drums'])


NOTES = {n: 40 + i for i, n in enumerate(['e', 'f', 'f#', 'g', 'g#', 'a', 'bb', 'b', 'c', 'c#', 'd', 'd#'])}


def read_rhythm():
    """[(step, steps, MIDI, 'mute' | 'note' | 'chord')]"""
    found = []
    for bar, line in enumerate(SONG['rhythm']):
        at = bar * 16
        for word in line.split():
            name, again, steps = re.fullmatch(r'(-|x|\(?[A-Ga-g][b#]?\)?)(\*?)(\d*)', word).groups()
            steps = int(steps or 1)
            if name != '-':
                kind = 'mute' if name[0] in 'x(' else 'chord' if name[0].isupper() else 'note'
                midi = NOTES['e' if name == 'x' else name.strip('()').lower()] + SONG['tune']
                found += [(at + i, 1, midi, kind) for i in range(steps)] if again else [(at, steps, midi, kind)]
            at += steps
        assert at == bar * 16 + 16, f'bar {bar + 1} is {at - bar * 16} long: {line}'
    return found


def read_lead(lines, first):
    """[(step, steps, MIDI, semitones pushed up, semitones it dives, wobble)]"""
    found = []
    for bar, line in enumerate(lines, first):
        at = bar * 16
        for word in line.split():
            midi, push, dive, wobble, steps = re.fullmatch(r'(\d+)(?:\^(\d+))?(?:v(\d+))?(~)?(?::(\d+))?', word).groups()
            found.append((at, int(steps or 1), int(midi) + SONG['tune'], int(push or 0), int(dive or 0), bool(wobble)))
            at += int(steps or 1)
        assert at == bar * 16 + 16, f'bar {bar + 1} is {at - bar * 16} long: {line}'
    return found


def third_below(midi):
    """The second guitar of the melody. Below a D sharp it is the B chord that counts"""
    if midi % 12 == 3:
        return midi - 4
    scale = sorted(n + 12 * o for n in SCALE for o in range(-2, 4))
    return scale[scale.index(midi) - 2]


# ---------- The recordings ----------

GUITAR = 'freepats/electric-guitar-FSBS-direct'
BASS = 'sfzinstruments/karoryfer.growlybass'
KIT = 'sfzinstruments/DrumGizmo.MuldjordKit'
AMP = 'https://raw.githubusercontent.com/GuitarML/ToneLibrary/HEAD/Proteus/Mesa_IICplus_DriveKnob_DirectOut.json'
BASS_NOTES = {'e2': 28, 'gb2': 30, 'a2': 33, 'c3': 36, 'eb3': 39}
# Of every drum: how many of the hardest hits, and the microphones close to it
HITS = {'KdrumR': (8, ['KdrumR']), 'KdrumL': (8, ['KdrumL']), 'Snare': (12, ['Snare_top', 'Snare_bottom']),
        'Tom1': (4, ['Tom1']), 'Tom2': (4, ['Tom2']), 'Tom3': (4, ['Tom3']), 'Tom4': (4, ['Tom4']), 'CrashL': (3, []),
        'CrashR': (3, []), 'China': (3, []), 'HihatClosed': (8, ['Hihat']), 'HihatOpen': (6, ['Hihat']),
        'RideR': (3, ['RideR']), 'RideRBell': (4, ['RideR'])}
ROOM = ['OHL', 'OHR', 'AmbL', 'AmbR']


def fetch(folder):
    def files(repo):
        with urllib.request.urlopen(f'https://api.github.com/repos/{repo}/git/trees/HEAD?recursive=1', timeout=60) as answer:
            return [(repo, f['path']) for f in json.load(answer)['tree'] if f['type'] == 'blob']

    want = [(AMP, folder / 'amp.json')]
    done = folder / 'complete'
    if done.exists():
        return
    chosen = [f for f in files(GUITAR) if f[1].endswith('.wav') and 'soft' not in f[1] and '/C2_' not in f[1]]
    chosen += [f for f in files(BASS) if re.search(rf'sustain/({"|".join(BASS_NOTES)})_ff_rr', f[1])]
    kit = [(f, re.search(r'/Samples/.*/(\d+)-(.+)-(\w+)\.flac$', f[1])) for f in files(KIT)]
    kit = [(f, int(m[1]), m[2], m[3]) for f, m in kit if m and m[2] in HITS]
    for drum, (count, close) in HITS.items():
        hardest = sorted({n for _, n, d, _ in kit if d == drum})[-count:]
        chosen += [f for f, n, d, mic in kit if d == drum and n in hardest and mic in close + ROOM]
    want += [(f'https://raw.githubusercontent.com/{repo}/HEAD/{urllib.parse.quote(path)}', folder / path.split('/')[-1])
             for repo, path in chosen]

    def get(job):
        if not job[1].exists():
            with urllib.request.urlopen(job[0], timeout=60) as answer:
                job[1].write_bytes(answer.read())

    with ThreadPoolExecutor(10) as pool:
        list(pool.map(get, want))
    done.touch()


def read(path):
    wave, rate = soundfile.read(path, dtype='float64', always_2d=True)
    wave = wave.mean(1)
    return resample_poly(wave, 147, 160) if rate == 48000 else wave


def true_pitch(wave, midi):
    """The pitch of a recorded string in MIDI, near the one it should have"""
    part = wave[int(0.25 * RATE):][:32768]
    power = np.abs(np.fft.rfft(part * np.hanning(len(part)), 2 ** 19)) ** 2
    freqs = np.fft.rfftfreq(2 ** 19, 1 / RATE)
    off = np.arange(-60, 61) / 100
    score = sum(np.interp(440 * 2 ** ((midi + off - 69) / 12) * h, freqs, power) ** 0.25 for h in range(1, 6))
    return midi + off[np.argmax(score)]


def strings(folder):
    """MIDI note -> [(wave from the moment it is plucked, true pitch)], for the guitar and the bass"""
    names = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
    guitar, bass = {}, {}
    for path in sorted(folder.glob('*.wav')):
        if m := re.match(r'([A-G]#?)(\d)_s\d_\d', path.name):
            into, midi = guitar, names[m[1]] + 12 * int(m[2]) + 12
        else:
            into, midi = bass, BASS_NOTES[path.name.split('_')[0]]
        wave = read(path)[:5 * RATE]
        start = max(0, np.argmax(np.abs(wave) > 0.12) - 40)
        wave = wave[start:] / np.sqrt(np.mean(wave[start:start + RATE // 4] ** 2)) * 0.12
        into.setdefault(midi, []).append((wave, true_pitch(wave, midi)))
    return guitar, bass


# ---------- Tools ----------

def add(track, wave, seconds):
    """Round and round: past the end is at the start"""
    at = round(seconds * RATE)
    np.add.at(track, (at + np.arange(len(wave))) % len(track), wave)


def colour(points, size, ripple=0, rng=None):
    """What a filter with these (Hz, dB) does to every frequency, without sounding before the hit (minimum phase)"""
    freqs = np.fft.rfftfreq(size, 1 / RATE)
    hz, db = zip(*points)
    curve = np.interp(np.log(np.maximum(freqs, 10)), np.log(hz), db)
    if ripple:
        places = np.geomspace(150, 9000, 34)
        curve += np.interp(np.log(np.maximum(freqs, 10)), np.log(places), rng.normal(0, ripple, 34), 0, 0)
    fold = np.fft.irfft(curve * np.log(10) / 20, size)
    fold[1:size // 2] *= 2
    fold[size // 2 + 1:] = 0
    return np.exp(np.fft.rfft(fold))


def eq(wave, *points, ripple=0, rng=None):
    size = 2 ** 15
    kernel = np.fft.irfft(colour(points, size, ripple, rng), size)[:size // 2]
    return convolve(wave, kernel)


def convolve(wave, kernel):
    return np.fft.irfft(np.fft.rfft(wave) * np.fft.rfft(kernel, len(wave)), len(wave))


def squeeze(wave, threshold, ratio, attack=0.01, release=0.1):
    """A compressor. wave: (samples,) or (samples, 2)"""
    loud = np.abs(wave) if wave.ndim == 1 else np.abs(wave).max(1)
    loud = np.concatenate([loud[-BEFORE:], loud])
    level = follow(loud, np.exp(-1 / (attack * RATE)), np.exp(-1 / (release * RATE)))[BEFORE:]
    gain = np.maximum(level / threshold, 1) ** (1 / ratio - 1)
    return wave * (gain if wave.ndim == 1 else gain[:, None])


@numba.njit(nogil=True, cache=False)
def follow(loud, attack, release):
    out = np.empty_like(loud)
    level = 0.0
    for i in range(len(loud)):
        k = attack if loud[i] > level else release
        level = k * level + (1 - k) * loud[i]
        out[i] = level
    return out


@numba.njit(nogil=True, fastmath=True, cache=False)
def lstm(wave, drive, wi, wh, bias, out_w, out_b):
    """The amplifier: a small neural network that was taught by the real one"""
    n = wh.shape[1]
    h = np.zeros(n, np.float32)
    c = np.zeros(n, np.float32)
    g = np.zeros(4 * n, np.float32)
    result = np.empty(len(wave), np.float32)
    for t in range(len(wave)):
        for i in range(4 * n):
            g[i] = bias[i] + wi[i, 0] * wave[t] + wi[i, 1] * drive
        for j in range(n):
            hj = h[j]
            for i in range(4 * n):
                g[i] += wh[i, j] * hj
        total = out_b
        for i in range(n):
            c[i] = c[i] / (1 + np.exp(-g[n + i])) + np.tanh(g[2 * n + i]) / (1 + np.exp(-g[i]))
            h[i] = np.tanh(c[i]) / (1 + np.exp(-g[3 * n + i]))
            total += out_w[i] * h[i]
        result[t] = total + wave[t]
    return result


class Amplifier:
    def __init__(self, path):
        parts = {k: np.array(v, np.float32) for k, v in json.loads(path.read_text())['state_dict'].items()}
        self.parts = (parts['rec.weight_ih_l0'], np.asfortranarray(parts['rec.weight_hh_l0']),
                      parts['rec.bias_ih_l0'] + parts['rec.bias_hh_l0'], parts['lin.weight'][0], parts['lin.bias'][0])

    def play(self, wave, drive):
        # A pedal in front keeps the low strings tight
        wave = eq(wave, (40, -22), (80, -9), (160, -2), (400, 1), (900, 4), (1800, 3), (4000, 2), (6500, -4), (12000, -18))
        wave = np.concatenate([wave[-BEFORE:], wave]).astype(np.float32)
        out = lstm(wave, np.float32(drive), *self.parts)[BEFORE:].astype(np.float64)
        return out - out.mean()


# A closed cabinet with four 12 inch loudspeakers and a microphone against the cloth, and the dip in the middle that
# thrash guitars have
CABINET = [(30, -30), (55, -8), (80, 5), (105, 9), (150, 7), (240, 2), (400, 0), (700, -3), (1000, -4), (1500, -4),
           (2200, -2), (3000, 1), (3800, 1), (4800, -1), (5600, -5), (7000, -13), (9000, -24), (14000, -48)]
CABINET_LEAD = [(30, -40), (90, -14), (160, -4), (300, 0), (600, 2), (1000, 3), (1600, 1), (2600, 1), (3600, -1),
                (4600, -5), (6000, -12), (9000, -26), (14000, -48)]


def pluck(notes, midi, seconds, rng, bend=None, cents=3.0):
    """One string, plucked and stopped again. bend: semitones for every sample"""
    near = min(notes, key=lambda n: (abs(n - midi), n))
    wave, true = notes[near][rng.integers(len(notes[near]))]
    count = int((seconds + 0.03) * RATE)
    up = np.full(count, midi - true + rng.normal(0, cents) / 100)
    # A string that is hit hard starts a little sharp
    up += 0.12 * np.exp(-np.arange(count) / (0.03 * RATE))
    if bend is not None:
        up += np.interp(np.arange(count) / RATE, np.linspace(0, seconds, len(bend)), bend)
    place = np.cumsum(2 ** (up / 12)) - 1
    out = np.interp(place, np.arange(len(wave)), wave, right=0)
    stop = int(seconds * RATE)
    out[stop:] *= np.cos(np.linspace(0, np.pi / 2, count - stop)) ** 2
    return out


def damp(wave, rng):
    """The palm on the strings: the higher, the sooner it is gone"""
    t = np.arange(len(wave)) / RATE
    firm = rng.uniform(0.85, 1.15)
    out, rest = np.zeros(len(wave)), wave
    for hz, last, volume in [(3200, 0.01, 0.9), (1400, 0.02, 1.0), (600, 0.033, 1.05), (220, 0.045, 1.2)]:
        low = sosfilt(butter(2, hz, fs=RATE, output='sos'), rest)
        out += (rest - low) * np.exp(-t / (last * firm)) * volume
        rest = low
    return out + rest * np.exp(-t / (0.055 * firm)) * 1.5


# ---------- The band ----------

def rhythm_guitar(guitar, seed):
    """Plays the whole song once"""
    rng = np.random.default_rng(seed)
    track = np.zeros(LENGTH)
    for step, steps, midi, kind in read_rhythm():
        at = step * STEP + rng.normal(0, 0.0028)
        hard = rng.uniform(0.9, 1.05) * (1.0 if step % 4 == 0 else 0.93)
        if kind == 'mute':
            for n in [0, 7]:  # the string above it is just touched too
                wave = pluck(guitar, midi + n, steps * STEP * 0.96 if steps > 1 else STEP * 0.82, rng)
                add(track, damp(wave, rng) * hard * (1.5 if n == 0 else 0.5), at + n * 0.0003)
            continue
        for i, n in enumerate([0, 7, 12] if kind == 'chord' else [0]):
            wave = pluck(guitar, midi + n, steps * STEP * 0.95 - 0.012, rng)
            add(track, wave * hard * ([1.1, 0.9, 0.7][i] if kind == 'chord' else 1.3), at + i * 0.0025)
    return track


def lead_guitar(guitar, seed, player):
    """Everything one of the two lead guitars plays"""
    rng = np.random.default_rng(seed)
    track = np.zeros(LENGTH)
    notes = [note for bar, lines in SONG['lead'][player] for note in read_lead(lines, bar)]
    if player and SONG['harmony']:
        notes = [(at, steps, third_below(midi), *how) for at, steps, midi, *how in notes]
    for step, steps, midi, push, dive, wobble in notes:
        seconds = steps * STEP
        t = np.linspace(0, seconds, 400)
        bend = push * np.clip((t - 0.05) / 0.14, 0, 1) ** 1.5
        if dive:  # the arm of the guitar pushed all the way down, shaking
            bend = bend - dive * np.clip((t / seconds - 0.25) / 0.7, 0, 1) ** 1.6 + 0.5 * np.sin(2 * np.pi * 7 * t)
        if wobble or push:
            grows = np.clip((t - 0.16) / 0.3, 0, 1)
            bend = bend + 0.38 * grows * (1 - np.cos(2 * np.pi * 5.7 * np.maximum(t - 0.16, 0))) / 2
        if steps >= 4 and not push and not dive:
            bend = bend - 0.9 * np.exp(-t / 0.025)  # slides into the long notes
        add(track, pluck(guitar, midi, seconds, rng, bend, 2) * rng.uniform(1.2, 1.4), step * STEP + rng.normal(0, 0.004))
    return track


def bass_guitar(bass, seed):
    rng = np.random.default_rng(seed)
    track = np.zeros(LENGTH)
    for step, steps, midi, kind in read_rhythm():
        wave = pluck(bass, midi - 12, steps * STEP * (0.85 if kind == 'mute' else 0.96), rng)
        add(track, wave * rng.uniform(0.92, 1.05), step * STEP + rng.normal(0, 0.003))
    clean = squeeze(eq(track, (25, -20), (45, 0), (90, 2), (250, -3), (500, -12), (1500, -30)), 0.08, 5)
    grit = eq(np.tanh(eq(track, (60, -20), (200, -4), (900, 6), (3000, 4)) * 9),
              (100, -24), (300, -6), (800, 0), (2400, 2), (4000, -8), (8000, -30))
    return clean / clean.std() + 0.38 * grit / grit.std()


# Which recordings a drum has, and how loud it is played
DRUM = {'kick': ('KdrumR', 1.0), 'snare': ('Snare', 1.0), 'hat': ('HihatClosed', 1.0), 'open': ('HihatOpen', 0.9),
        'ride': ('RideR', 0.75), 'bell': ('RideRBell', 0.9), 'left': ('CrashL', 0.9), 'right': ('CrashR', 0.9),
        'china': ('China', 0.65), **{f'tom{i}': (f'Tom{i}', 1.0) for i in range(1, 5)}}


def drums(folder, seed):
    """Every microphone on a track of its own, mixed like a metal record: (samples, 2)"""
    rng = np.random.default_rng(seed)
    hits = {}
    for path in folder.glob('*.flac'):
        number, drum, mic = re.fullmatch(r'(\d+)-(.+)-(\w+)', path.stem).groups()
        hits.setdefault(drum, {}).setdefault(int(number), {})[mic] = read(path)
    mics = {}
    last = {}
    for bar, parts in enumerate(SONG['drums']):
        for name, line in parts.items():
            assert len(line) == 16, line
            drum, volume = DRUM[name]
            for i, mark in enumerate(line):
                if mark == '.':
                    continue
                source = 'KdrumL' if name == 'kick' and i % 2 else drum  # two feet, two drums
                number = rng.choice([n for n in hits[source] if n != last.get(source)])
                last[source] = number
                at = (bar * 16 + i) * STEP + rng.normal(0, 0.0015 if name == 'kick' else 0.0025)
                hard = volume * rng.uniform(0.92, 1.04) * (0.35 + 0.65 * i / 15 if mark == 'o' else 1)
                for mic, wave in hits[source][number].items():
                    if name == 'kick' and mic in ROOM:
                        wave = wave * 0.5
                    if mic not in ROOM:
                        mic = {'KdrumL': 'Kick', 'KdrumR': 'Kick'}.get(mic, mic)
                    add(mics.setdefault(mic, np.zeros(LENGTH)), wave * hard, at)
    out = np.zeros((LENGTH, 2))

    def mix(wave, volume, pan=0.0):
        side = (pan + 1) * np.pi / 4
        out[:, 0] += wave * volume * np.cos(side) * 1.414
        out[:, 1] += wave * volume * np.sin(side) * 1.414

    peak = lambda w: w / np.percentile(np.abs(w)[np.abs(w) > 0.02], 99.5)
    kick = eq(mics['Kick'], (25, -14), (50, 3), (75, 5), (130, 0), (300, -10), (600, -9), (1500, 0), (3500, 5), (6500, 4), (12000, -4))
    mix(np.tanh(squeeze(peak(kick), 0.5, 3, 0.006, 0.05) * 1.5), 0.58)
    snare = eq(mics['Snare_top'], (60, -24), (130, -2), (200, 2), (330, -1), (600, -2), (1500, 5), (3500, 11), (7000, 12), (14000, 8))
    snare = peak(snare) + 0.55 * peak(eq(mics['Snare_bottom'], (100, -30), (400, -6), (3000, 2), (9000, 4)))
    mix(np.tanh(squeeze(snare, 0.4, 3, 0.008, 0.09) * 1.5), 0.92)
    for i, pan in zip(range(1, 5), [-0.45, -0.1, 0.3, 0.6]):
        tom = eq(mics[f'Tom{i}'], (40, -16), (80, 3), (130, 4), (350, -8), (900, -5), (3500, 5), (8000, 2))
        mix(np.tanh(peak(tom) * 1.3), 0.6, pan)
    mix(eq(mics['Hihat'], (200, -40), (500, -14), (2000, -2), (8000, 3)), 0.35, -0.4)
    mix(eq(mics['RideR'], (200, -40), (500, -14), (2000, 0), (8000, 3)), 0.3, 0.45)
    over = [(80, -24), (250, -9), (500, -4), (2500, 2), (9000, 6), (16000, 4)]
    out[:, 0] += eq(mics['OHL'], *over) * 0.85
    out[:, 1] += eq(mics['OHR'], *over) * 0.85
    room = np.stack([eq(mics['AmbL'], (50, -10), (120, 0), (400, -3), (3000, 1), (9000, -3)),
                     eq(mics['AmbR'], (50, -10), (120, 0), (400, -3), (3000, 1), (9000, -3))], 1)
    room = squeeze(room / np.abs(room).max(), 0.08, 5, 0.005, 0.12)
    return out + room / np.abs(room).max() * 0.35


def hall(seconds, seed, dark=5000):
    rng = np.random.default_rng(seed)
    count = int(seconds * 1.6 * RATE)
    wave = rng.standard_normal(count) * np.exp(-6.9 * np.arange(count) / (seconds * RATE))
    wave[:int(0.012 * RATE)] = 0
    wave = sosfilt(butter(1, [250, dark], 'bandpass', fs=RATE, output='sos'), wave)
    return wave / np.sqrt((wave ** 2).sum())


def main():
    folder, target = Path(sys.argv[1]), Path(sys.argv[3])
    choose(sys.argv[2])
    folder.mkdir(parents=True, exist_ok=True)
    fetch(folder)
    guitar, bass = strings(folder)
    amp = Amplifier(folder / 'amp.json')

    def rhythm(take):
        wave = eq(amp.play(rhythm_guitar(guitar, take) * 0.5, SONG['drive'][take]), *CABINET, ripple=1.3,
                  rng=np.random.default_rng(40 + take))
        if SONG['bite']:
            wave = eq(wave, *SONG['bite'])
        return wave / wave.std()

    def lead(player):
        wave = eq(amp.play(lead_guitar(guitar, 10 + player, player), SONG['drive'][4]), *CABINET_LEAD, ripple=1.0,
                  rng=np.random.default_rng(50 + player))
        return wave / wave[np.abs(wave) > np.abs(wave).max() * 0.05].std()

    with ThreadPoolExecutor(5) as pool:  # leaves most of the computer to others
        takes = [pool.submit(rhythm, i) for i in range(4)]
        leads = [pool.submit(lead, i) for i in (0, 1)]
        low, kit = pool.submit(bass_guitar, bass, 20), pool.submit(drums, folder, 30)
        takes, leads, low, kit = [t.result() for t in takes], [t.result() for t in leads], low.result(), kit.result()

    parts = {'guitars': np.stack([takes[0] + 0.55 * takes[2] + 0.12 * takes[3], takes[1] + 0.55 * takes[3] + 0.12 * takes[2]], 1) * 0.088}
    parts['bass'] = np.repeat(low[:, None], 2, 1) * 0.07
    solo = np.arange(LENGTH) >= 24 * 16 * STEP * RATE
    first, second = leads[0] * np.where(solo, 0.108, 0.075), leads[1] * (0.075 if SONG['harmony'] else 0.108)
    solo &= SONG['harmony']  # in the middle; without harmony each player has a side
    parts['lead'] = np.stack([first * np.where(solo, 1, 1.25) + second * 0.5, first * np.where(solo, 1, 0.5) + second * 1.25], 1)
    echo = np.zeros(LENGTH)
    for i, volume in enumerate([0.26, 0.11, 0.05], 1):
        echo += np.roll(first + second, round(i * 3 * STEP * RATE)) * volume
    parts['lead'] += np.stack([echo, np.roll(echo, 700)], 1)
    parts['drums'] = kit * SONG['kit']
    wet = parts['drums'] * 0.5 + parts['lead'] * 0.6 + parts['guitars'] * 0.12
    parts['hall'] = np.stack([convolve(wet[:, i], hall(1.1, 60 + i)) for i in (0, 1)], 1) * SONG['hall']
    for name, part in parts.items():
        print(f'{name:8} {20 * np.log10(part.std()):6.1f} dB')
    song = sum(parts.values())

    # Together: a little glue, and as loud as a record without clipping
    song = squeeze(song, 0.3, 2, 0.02, 0.15)
    song = np.stack([eq(song[:, i], (25, -18), (45, 0), (100, 1), (350, 0), (1000, 0), (4000, 1), (10000, 2.5), (16000, 1)) for i in (0, 1)], 1)
    song *= 0.215 / song.std()
    song = np.tanh(song * 1.15) / 1.15
    gain = np.minimum(1, 0.82 / np.maximum(maximum_filter1d(np.abs(song).max(1), 220, mode='wrap'), 1e-6))
    song *= uniform_filter1d(gain, 220, mode='wrap')[:, None]
    print(f'peak {np.abs(song).max():.2f}, loudness {20 * np.log10(song.std()):.1f} dB')

    mark = np.zeros((round(MARK * RATE) * 2, 2))
    mark[round(MARK * RATE):][:44] = 0.95 * np.sin(np.arange(44) * np.pi / 11)[:, None]
    after = song[:RATE // 4]  # so that the mp3 does not fade at the very end
    wav = Path(sys.argv[4]) if len(sys.argv) > 4 else target.with_suffix('.wav')
    soundfile.write(wav, np.concatenate([mark, song, after]), RATE)
    import imageio_ffmpeg
    credit = 'Drum samples provided by DrumGizmo.org (MuldjordKit, CC BY 4.0)'
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error', '-i', wav, '-b:a', '160k',
                    '-metadata', f'comment={credit}', target], check=True)
    if len(sys.argv) <= 4:
        wav.unlink()
    return parts


if __name__ == '__main__':
    main()
