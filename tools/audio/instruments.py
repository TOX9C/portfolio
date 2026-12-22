"""Plays the CC0 recordings: finds each sample's true pitch, picks the nearest one, and places it in a room."""
import glob
import math
import os
import re
import warnings

import numpy as np
from scipy import signal
from scipy.io import wavfile

warnings.filterwarnings('ignore', category=wavfile.WavFileWarning)
SR = 44100
NAMES = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
# Only the piano and harp name middle C "C4". Everything else calls it C3, so it sounds an octave above its label.
CONCERT = {'piano', 'harp'}
# How long a note takes to fade once it is let go.
RELEASE = dict(piano=0.28, vln=0.5, vla=0.5, vc=0.5, bass=0.09, harp=0.5, vibes=0.6)
rng = np.random.default_rng(7)


def read(path):
    sr, x = wavfile.read(path)
    x = x.astype(float) / (np.iinfo(x.dtype).max if x.dtype.kind == 'i' else 1)
    x = np.repeat(x[:, None], 2, 1) if x.ndim == 1 else x[:, :2]
    if sr != SR:
        g = math.gcd(sr, SR)
        x = signal.resample_poly(x, SR // g, sr // g)
    level = np.abs(x).max(1)
    first = int(np.argmax(level > level.max() * 0.04))
    x = x[max(0, first - 90) :]
    x[:60] *= np.linspace(0, 1, 60)[:, None]
    return x


def tuning(x, midi):
    """Semitones between the recording and the note it is meant to be, from its fundamental."""
    mono = x.mean(1)[int(0.03 * SR) : int(0.9 * SR)]
    n = 1 << 18
    spectrum = np.abs(np.fft.rfft(mono * np.hanning(len(mono)), n))
    f = 440 * 2 ** ((midi - 69) / 12)
    best = (0, 0)
    for h in (1, 2, 3):  # low strings barely contain their fundamental, so let the first partials vote
        a, b = (int(f * h * 2 ** (c / 12) * n / SR) for c in (-0.65, 0.65))
        j = a + int(np.argmax(spectrum[a : b + 1]))
        best = max(best, (spectrum[j], 12 * math.log2(j * SR / n / (f * h))))
    return best[1]


class Band:
    def __init__(self, folder):
        self.folder, self.sets, self.turn, self.cache = folder, {}, {}, {}

    def files(self, name):
        if name not in self.sets:
            out = []
            for path in sorted(glob.glob(f'{self.folder}/{name}/*.wav')):
                base = os.path.basename(path)
                note = re.search(r'(?:^|_)([A-G])(#?)(-?\d)(?=[_.])', base)
                midi = None
                if note:
                    midi = NAMES[note[1]] + (note[2] == '#') + 12 * (int(note[3]) + (1 if name in CONCERT else 2))
                out.append((path, base, midi))
            self.sets[name] = out
        return self.sets[name]

    def raw(self, path):
        if path not in self.cache:
            self.cache[path] = read(path)
        return self.cache[path]

    def pitched(self, name, midi, layer=''):
        """One note, tuned. Repeated notes take turns between recordings."""
        pool = [f for f in self.files(name) if f[2] is not None and re.search(layer, f[1])]
        near = min(abs(f[2] - midi) for f in pool)
        assert near <= 4, (name, midi, near)
        pool = [f for f in pool if abs(f[2] - midi) == near]
        turn = self.turn[name, midi] = self.turn.get((name, midi), -1) + 1
        path, _, own = pool[turn % len(pool)]
        key = (path, midi)
        if key not in self.cache:
            x = self.raw(path)[: 9 * SR]
            ratio = 2 ** ((midi - own - tuning(x, own)) / 12)
            y = resample(x, ratio)
            power = signal.fftconvolve((y[: 2 * SR] ** 2).mean(1), np.ones(8820) / 8820)
            loud = np.sqrt(power.max())  # its loudest fifth of a second, so slow attacks compare fairly
            self.cache[key] = y / loud * 0.1
        return self.cache[key]

    def hit(self, name, which, shift=0.0):
        """An unpitched hit, always from its attack."""
        pool = [f for f in self.files(name) if re.search(which, f[1])]
        assert pool, (name, which)
        turn = self.turn[name, which] = self.turn.get((name, which), -1) + 1
        x = self.raw(pool[turn % len(pool)][0])
        if shift:
            x = resample(x, 2 ** (shift / 12))
        return x / np.abs(x).max()


def resample(x, ratio):
    n = int(len(x) / ratio)
    at = np.arange(n) * ratio
    if ratio > 1:  # going up: remove what would fold over
        x = signal.sosfiltfilt(signal.butter(6, 0.94 / ratio, output='sos'), x, axis=0)
    # Four-point cubic interpolation.
    i = np.clip(at.astype(int), 1, len(x) - 3)
    f = (at - i)[:, None]
    a, b, c, d = x[i - 1], x[i], x[i + 1], x[i + 2]
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))


def held(x, seconds, name):
    release = RELEASE.get(name, 0.4)
    n = min(len(x), int((seconds + release) * SR))
    y = x[:n].copy()
    r = min(n, int(release * SR))
    y[-r:] *= (np.cos(np.linspace(0, np.pi, r)) * 0.5 + 0.5)[:, None]
    return y


def panned(x, pan):
    """Balance rather than hard panning, so the recording keeps its own width."""
    a = (pan + 1) * math.pi / 4
    return x * np.array([math.cos(a), math.sin(a)]) * math.sqrt(2)


def band_pass(x, low=None, high=None, order=2):
    if low:
        x = signal.sosfilt(signal.butter(order, low, 'high', fs=SR, output='sos'), x, axis=0)
    if high:
        x = signal.sosfilt(signal.butter(order, high, 'low', fs=SR, output='sos'), x, axis=0)
    return x


def shelf(x, f, db):
    """High shelf."""
    a, w = 10 ** (db / 40), 2 * math.pi * f / SR
    s, c = math.sin(w) / math.sqrt(2), math.cos(w)
    r = 2 * math.sqrt(a) * s
    b = [a * (a + 1 + (a - 1) * c + r), -2 * a * (a - 1 + (a + 1) * c), a * (a + 1 + (a - 1) * c - r)]
    d = [a + 1 - (a - 1) * c + r, 2 * (a - 1 - (a + 1) * c), a + 1 - (a - 1) * c - r]
    return signal.lfilter(b, d, x, axis=0)


def make_room(seconds, damping, predelay):
    """A stereo impulse response: a few early reflections, then a tail that gets darker as it dies."""
    r = np.random.default_rng(int(seconds * 100))
    n = int(seconds * 1.15 * SR)
    t = np.arange(n) / SR
    tail = np.zeros((n, 2))
    for low, high, life in ((180, 700, 1.0), (700, 2500, 0.86), (2500, 7000, damping)):
        noise = r.normal(size=(n, 2))
        noise = signal.sosfilt(signal.butter(2, [low, high], 'band', fs=SR, output='sos'), noise, axis=0)
        tail += noise * (10 ** (-3 * t / (seconds * life)))[:, None]
    tail *= np.minimum(1, t / 0.025)[:, None]
    tail /= np.sqrt((tail**2).sum(0))
    for ms, g, pan in ((9, 0.32, -0.7), (14, 0.28, 0.6), (21, 0.22, -0.3), (29, 0.18, 0.8), (38, 0.13, -0.85)):
        tail[int(ms * SR / 1000)] += np.array([1 - pan, 1 + pan]) * g * 0.5
    return np.pad(tail, ((int(predelay * SR), 0), (0, 0)))


ROOM, HALL = make_room(0.9, 0.6, 0.006), make_room(2.6, 0.5, 0.022)


def wet(x, room, hall):
    out = np.zeros((len(x) + len(HALL), 2))
    out[: len(x)] = x
    for ir, amount in ((ROOM, room), (HALL, hall)):
        if amount:
            y = signal.fftconvolve(x, ir, axes=0) * amount
            out[: len(y)] += y[: len(out)]
    return out
