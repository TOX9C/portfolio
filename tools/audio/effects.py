"""The sounds the ball makes, layered from real hits. Everything with a pitch stays on D, E, F#, A and B, so it fits any bar."""
import numpy as np
from scipy import signal

from instruments import SR, Band, band_pass, held, panned, resample, shelf, wet

FIVE = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86]


class Sound:
    def __init__(self, band, seconds):
        self.band, self.x = band, np.zeros((int(seconds * SR), 2))

    def put(self, at, x, gain, pan=0.0):
        a = int(at * SR)
        x = (panned(x, pan) * gain)[: len(self.x) - a]
        self.x[a : a + len(x)] += x

    def note(self, at, name, midi, gain, pan=0.0, layer='', seconds=2.5):
        self.put(at, held(self.band.pitched(name, midi, layer), seconds, name) * 4, gain, pan)

    def finish(self, room=0.25, hall=0.08, low=40, high=None):
        n = len(self.x)
        x = wet(band_pass(self.x, low, high), room, hall)[:n]
        x[-int(0.12 * SR) :] *= np.linspace(1, 0, int(0.12 * SR))[:, None] ** 2
        return x


def swell(x, attack, seconds):
    n = min(len(x), int(seconds * SR))
    t = np.arange(n) / SR
    return x[:n] * (np.minimum(1, t / attack) * np.minimum(1, (seconds - t) / (seconds * 0.6)))[:, None]


def effects(folder):
    band, r = Band(folder), np.random.default_rng(21)
    out = {}
    new = lambda seconds: Sound(band, seconds)

    def strike(seed):
        q, s = np.random.default_rng(seed), new(2.4)
        s.put(0, band.hit('bd', '_v7_'), 0.62)
        s.put(0, band.hit('slit', 'Lo_MedM_v3', -5), 0.6)
        s.put(0, band.hit('brake', '1_YarnM_v3', -7), 0.3, 0.1)
        s.put(0.004, band.hit('claves', 'Claves1_Hit_v3', -9), 0.4)
        for i in range(24):  # eleven letters, knocked into each other and landing a few times each
            at = 0.03 + 1.35 * (i / 24) ** 1.35 + q.random() * 0.03
            kind, which = (('balafon', 'hardM_.*vl[23]'), ('slit', 'Hi_MedM_v[23]'), ('wood', 'click_f|click3'), ('claves', 'Claves[12]_Hit_v2'))[q.integers(4)]
            x = band.hit(kind, which, q.uniform(-7, 1))
            s.put(at, x, 0.42 * (1 - i / 24) ** 1.1 + 0.04, q.uniform(-0.75, 0.75))
        return s.finish(0.3, 0.1)

    out['strike'] = [strike(1), strike(2)]

    def hole(top):
        s = new(1.5)
        s.put(0, band.hit('frame', 'HDrumL_Hit_v2'), 0.35)
        for i, n in enumerate(FIVE[top - 5 : top][::-1]):
            s.note(i * 0.085, 'marimba', n, 0.62 - i * 0.08, 0.35 - i * 0.17, 'med')
        s.put(0.44, band.hit('slit', 'Lo_MedM_v1', -4), 0.3)
        return s.finish(0.35, 0.2)

    out['hole'] = [hole(6), hole(7)]

    s = new(1.1)
    s.put(0, band.hit('cajon', 'hit1_mp'), 0.35)
    s.note(0, 'marimba', 62, 0.7, -0.1, 'soft')
    s.note(0.09, 'marimba', 69, 0.6, 0.15, 'soft')
    out['catch'] = [s.finish(0.25, 0.08)]

    s = new(2.2)
    s.put(0, swell(band.hit('cym', 'hit_pp'), 0.05, 1.6), 0.16)
    for i, n in enumerate([62, 66, 69, 71, 74, 78, 81, 83, 86]):
        s.note(i * 0.042, 'harp', n, 0.3 + i * 0.018, -0.6 + i * 0.15)
    s.note(0.38, 'chime', 74, 0.35, 0.2)
    out['portal'] = [s.finish(0.2, 0.3, 120)]

    def ring(n, pan):
        s = new(1.8)
        s.note(0, 'chime', n, 0.6, pan)
        s.note(0, 'glock', n + 12, 0.16, pan, 'medium')
        s.put(0, band.hit('fing', 'Fing'), 0.035, pan)
        return s.finish(0.15, 0.2, 200)

    out['ring'] = [ring(n, p) for n, p in ((74, -0.3), (78, 0.3), (81, -0.2), (86, 0.2))]

    s = new(1.7)
    for i, (n, pan) in enumerate(((74, -0.75), (78, 0), (81, 0.75))):
        s.note(i * 0.07, 'marimba', n, 0.6, pan, 'med')
        s.note(i * 0.07, 'chime', n, 0.3, pan)
        s.put(i * 0.07, band.hit('claves', 'Claves2_Hit_v1', i * 2 - 4), 0.13, pan)
    out['split'] = [s.finish(0.2, 0.18, 120)]

    s = new(2.3)  # 1,344 blocks, or enough of them to believe it
    for i in range(54):
        k = i / 53
        x = band.hit(*(('balafon', 'softM_.*vl[23]'), ('wood', 'click_pp|click_mp'), ('claves', 'Hit_v1'))[i % 3], r.uniform(-4, 3))
        s.put(1.5 * k**0.72 + r.random() * 0.015, x, 0.09 + 0.13 * k, r.uniform(-0.8, 0.8))
    for i, n in enumerate(FIVE[:10]):
        s.note(0.1 + 1.38 * (i / 9) ** 0.8, 'marimba', n, 0.22 + 0.025 * i, -0.4 + i * 0.09, 'soft')
    out['blocks'] = [s.finish(0.25, 0.08, 100)]

    s = new(1.8)
    s.put(0, band.hit('wood', 'click_f_', -5), 0.4)
    s.put(0, band.hit('cajon', 'hit3_f'), 0.25)
    for n, pan in ((62, -0.2), (69, 0.1), (78, 0.25)):
        s.note(0, 'marimba', n, 0.42, pan, 'med')
    s.note(0.01, 'glock', 86, 0.16, 0.2, 'soft')
    out['snap'] = [s.finish(0.2, 0.15)]

    s = new(1.6)
    s.put(0, band.hit('frame', 'HDrumL_HitMuted_v2'), 0.3)
    s.note(0, 'kalimba', 74, 0.55, -0.15)
    s.note(0.11, 'kalimba', 81, 0.5, 0.2)
    out['land'] = [s.finish(0.2, 0.15)]

    s = new(3.4)
    s.put(0, band.hit('bd', '_v7_', -2), 0.75)
    s.put(0, band.hit('frame', 'HDrumL_Hit_v3', -4), 0.4)
    sea = band_pass(band.hit('ocean', 'Sus_1'), 300, 5200)
    s.put(0.02, swell(sea[int(0.8 * SR) :], 0.09, 3.1), 0.42)
    for i in range(70):  # plastic balls: light, high, everywhere
        at = 0.05 + 2.3 * (i / 70) ** 1.6 + r.random() * 0.03
        x = band.hit('balafon', 'softM_[CF]#?[45]_vl[12]', r.uniform(-2, 7))
        s.put(at, x, 0.14 * (1 - i / 78) ** 1.4 + 0.01, r.uniform(-0.95, 0.95))
    for i, n in enumerate((81, 78, 74, 69)):
        s.note(0.06 + i * 0.12, 'vibes', n, 0.24, 0.5 - i * 0.3, '_v1_')
    out['splash'] = [s.finish(0.2, 0.2)]

    s = new(3)
    for i, n in enumerate([*FIVE, 90]):
        s.note(i * 0.1, 'harp', n, 0.26 + 0.015 * i, -0.6 + i * 0.1)
    s.put(0.1, swell(band_pass(band.hit('ocean', 'Sus_2')[int(0.5 * SR) :], 400, 4500), 0.8, 2.4), 0.13)
    out['rise'] = [s.finish(0.15, 0.3, 120)]

    s = new(5)  # "say hi": home
    for i, (n, pan) in enumerate(((50, -0.1), (57, 0.1), (62, -0.2), (66, 0.1), (69, 0.25), (74, 0))):
        s.note(i * 0.018, 'piano', n, 0.34, pan, 'vl2', 4)
    for i, (n, pan) in enumerate(((74, -0.3), (78, 0.1), (81, 0.35))):
        s.note(0.05 + i * 0.07, 'vibes', n, 0.32, pan, '_v2_', 4)
    s.note(0.3, 'glock', 86, 0.2, 0.3, 'soft', 4)
    s.note(0.42, 'glock', 90, 0.15, -0.3, 'soft', 4)
    out['home'] = [s.finish(0.15, 0.3)]

    s = new(0.7)
    s.put(0, band.hit('cajon', 'hit1_f_'), 0.4)
    s.put(0, band.hit('slit', 'Lo_MedM_v2', -3), 0.25)
    out['tap'] = [s.finish(0.25, 0.03)]

    out['note'] = []
    for n in FIVE:
        s = new(1.1)
        s.note(0, 'marimba', n, 0.5, 0, 'med')
        s.note(0, 'kalimba', max(n, 64), 0.12)
        out['note'].append(s.finish(0.18, 0.1, 120))

    # Rolling: beads circling in a drum, slowed down until they sound like one heavy ball. Looped by overlapping its ends.
    x = band_pass(resample(band.hit('ocean', 'Sus_1')[int(1.5 * SR) :], 0.5), 90, 1500)
    n, f = int(4 * SR), int(0.8 * SR)
    x = x[: n + f]
    k = np.linspace(0, np.pi / 2, f)[:, None]
    x[:f] = x[:f] * np.sin(k) + x[n : n + f] * np.cos(k)
    out['roll'] = [x[:n]]
    return out


def loudness(x):
    """Loudest 0.4 s after a rough ear weighting, in dB."""
    y = shelf(band_pass(x, 80), 1700, 4)
    power = signal.fftconvolve((y**2).sum(1), np.ones(int(0.4 * SR)) / int(0.4 * SR))
    return 10 * np.log10(power.max() + 1e-12)
