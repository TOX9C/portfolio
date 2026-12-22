"""The piece: D major, 105 BPM, 16 bars. Every layer is written for the whole loop, so any mix of them works."""
import numpy as np

from instruments import SR, Band, band_pass, held, panned, shelf, wet

BPM, BARS = 105, 16
BEAT = 60 / BPM
LOOP = int(SR * BEAT * 4 * BARS)  # exactly 1,612,800 samples

# Rootless voicings around middle C that move by step. The dominant bars resolve from sus to the third halfway.
CHORDS = [
    (57, 61, 64, 66),  # Dmaj9
    (57, 61, 62, 66),  # Bm9
    (57, 59, 62, 66),  # Gmaj9
    (55, 59, 62, 66),  # A13sus
    (57, 59, 61, 64),  # F#m11
    (57, 61, 62, 66),  # Bm9
    (55, 59, 62, 66),  # Em9
    (55, 59, 62, 64),  # A9sus
    (57, 59, 62, 66),  # Gmaj9
    (55, 59, 62, 64),  # A9sus
    (57, 59, 61, 64),  # F#m11
    (57, 61, 62, 66),  # Bm9
    (55, 59, 62, 66),  # Em9
    (57, 61, 64, 66),  # D/F#
    (57, 59, 62, 66),  # Gmaj9
    (55, 59, 62, 66),  # A13sus
]
TURNS = {3, 7, 15}  # sus chords that open to the major third
ROOTS = [38, 35, 43, 45, 42, 35, 40, 45, 43, 45, 42, 35, 40, 42, 43, 45]
SCALE = {1, 2, 4, 6, 7, 9, 11}  # D major pitch classes

# The tune: (beat, note, length, weight). A 3+3+4 lilt that asks twice, climbs, and comes home.
TUNE = [
    (0, 69, 0.7, 0.8), (0.75, 71, 0.7, 0.65), (1.5, 74, 1, 1), (2.5, 69, 0.9, 0.6), (3.5, 66, 0.9, 0.6), (4.5, 69, 2, 0.85),
    (8, 69, 0.7, 0.8), (8.75, 71, 0.7, 0.65), (9.5, 76, 1, 1), (10.5, 74, 0.9, 0.7), (11.5, 71, 0.9, 0.6),
    (12.5, 69, 1.6, 0.85), (14.5, 64, 0.5, 0.5), (15, 66, 0.8, 0.6),
    (16, 69, 0.7, 0.8), (16.75, 71, 0.7, 0.7), (17.5, 78, 1, 1), (18.5, 76, 0.9, 0.75), (19.5, 73, 0.9, 0.65),
    (20.5, 74, 1.6, 0.9), (22.5, 71, 0.5, 0.5), (23, 69, 0.8, 0.6),
    (24, 71, 0.7, 0.75), (24.75, 69, 0.7, 0.6), (25.5, 67, 1, 0.85), (26.5, 66, 0.9, 0.6), (27.5, 64, 0.9, 0.6),
    (28.5, 69, 1.6, 0.8), (30.5, 71, 0.5, 0.55), (31, 73, 0.8, 0.7),
    (32, 74, 1.4, 0.95), (33.5, 71, 0.9, 0.6), (34.5, 69, 1.5, 0.7), (37.5, 71, 0.5, 0.5), (38, 74, 1, 0.7),
    (40, 73, 1.4, 0.95), (41.5, 69, 0.9, 0.6), (42.5, 66, 1.5, 0.7), (45.5, 69, 0.5, 0.5), (46, 71, 1, 0.7),
    (48, 71, 0.7, 0.7), (48.75, 74, 0.7, 0.7), (49.5, 76, 1, 0.9), (50.5, 78, 0.9, 1), (51.5, 76, 0.9, 0.7), (52.5, 73, 2, 0.8),
    (56, 71, 0.7, 0.75), (56.75, 74, 0.7, 0.75), (57.5, 78, 1, 1), (58.5, 76, 0.9, 0.75), (59.5, 74, 0.9, 0.7), (60.5, 76, 2, 0.8),
]  # fmt: skip
# A slow line on top of the strings, made of suspensions.
AIR = [74, 73, 74, (74, 73), 73, 74, 71, (74, 73), 74, 76, 73, 74, 74, 76, 78, (74, 73)]

feel = np.random.default_rng(3)


def swing(beat):
    """Lean every second sixteenth back a little."""
    whole, part = divmod(beat * 2, 1)
    return (whole + (0.57 if abs(part - 0.5) < 0.01 else part)) / 2


class Layer:
    def __init__(self, band):
        self.band, self.dry = band, np.zeros((LOOP + 12 * SR, 2))

    def put(self, beat, x, gain, pan=0.0, early=0.0, loose=0.004):
        at = int((swing(beat) * BEAT - early + feel.normal() * loose) * SR) % LOOP
        x = panned(x, pan) * gain
        self.dry[at : at + len(x)] += x[: len(self.dry) - at]

    def note(self, name, beat, midi, beats, weight, pan=0.0, layer='', **more):
        x = held(self.band.pitched(name, midi, layer), beats * BEAT, name)
        self.put(beat, x, weight**1.4, pan, **more)

    def finish(self, room, hall, low=None, high=None, bright=0, width=0.8):
        x = band_pass(self.dry, low, high)
        x = x.mean(1, keepdims=True) * (1 - width) + x * width  # a little narrower holds together on one speaker
        if bright:
            x = shelf(x, 3500, bright)
        x = wet(x, room, hall)
        out = np.zeros((LOOP, 2))
        for i in range(0, len(x), LOOP):  # fold every tail back to the start, which makes the loop seamless
            part = x[i : i + LOOP]
            out[: len(part)] += part
        return out


def layers(folder):
    band = Band(folder)
    new = lambda: Layer(band)
    out = {}

    bass = new()
    for bar, root in enumerate(ROOTS):
        b, following = bar * 4, ROOTS[(bar + 1) % BARS]
        step = next(n for n in ((following - 1, following - 2) if following > root else (following + 1, following + 2)) if n % 12 in SCALE)
        fifth = root + 7 if root < 41 else root - 5
        bass.note('bass', b, root, 1.3, 1)
        bass.note('bass', b + 1.5, fifth, 0.45, 0.62)
        bass.note('bass', b + 2.5, root, 0.8, 0.8)
        if bar % 4 == 3:
            bass.note('bass', b + 2, root + 12 if root < 40 else root - 12 if root > 44 else root, 0.4, 0.55)
        bass.note('bass', b + 3.5, step, 0.42, 0.6)
    out['bass'] = bass.finish(0.1, 0, 45, 7000, 5)

    shaker = new()
    for step in range(BARS * 16):
        weight = (0.5, 0.2, 0.85, 0.26)[step % 4] * (1.12 if step % 16 in (6, 14) else 1)
        bar = step // 16
        if step % 64 >= 60 or (bar % 4 in (0, 1) and step % 2):  # eighths, then sixteenths, then a breath before the next phrase
            continue
        x = band.hit('shaker', 'LowFaster_Down' if step % 2 == 0 else 'LowFaster_Up')
        shaker.put(step / 4, x, weight * 0.3, 0.0, loose=0.003)
    for bar in range(BARS):
        for at, weight in ((0.75, 0.3), (2.25, 0.5), (3.0, 0.34)) if bar % 2 else ((1.75, 0.45), (3.25, 0.3)):
            shaker.put(bar * 4 + at, band.hit('wood', 'click_pp|click_mp', -3), weight * 0.35)
    out['shaker'] = shaker.finish(0.14, 0.03, 350, 14000)

    drums = new()
    for bar in range(BARS):
        b = bar * 4
        for at, weight in ((0, 1), (2.5, 0.72), (1.75, 0.3 if bar % 2 else 0)):
            if weight:
                drums.put(b + at, band.hit('bd', '_v3_|_v5_')[: int(0.7 * SR)], weight * 0.75, loose=0.002)
                drums.put(b + at, band.hit('cajon', 'hit1_mp'), weight * 0.35, loose=0.002)
        for at in (1, 3):
            drums.put(b + at, band.hit('cajon', 'hit3_f|hit3_mp'), 0.5, 0.0)
            drums.put(b + at, band.hit('claps', '^Clap_rr'), 0.3, 0.0, loose=0.006)
        for at, weight in ((0.75, 0.2), (1.25, 0.14), (2.25, 0.22), (3.75, 0.26)):
            drums.put(b + at, band.hit('cajon', 'hit2_pp|hit3_p_'), weight * 0.8)
        if bar % 8 == 7:
            for i, at in enumerate((2.75, 3.25, 3.5, 3.75)):
                drums.put(b + at, band.hit('frame', 'HDrumS_HitMuted', i * -1.5), 0.2 + i * 0.06)
    out['drums'] = drums.finish(0.18, 0.03, 48, 15000, 4)

    lead = new()
    for beat, midi, beats, weight in TUNE:
        lead.note('marimba', beat, midi, 4, weight, 0.12, 'med' if weight > 0.72 else 'soft')
        if beats >= 1.4:  # long notes get a soft sixth or third underneath, inside the chord
            chord = CHORDS[int(beat // 4)]
            under = max(n for n in (*chord, *(c + 12 for c in chord)) if 3 <= midi - n <= 9)
            lead.note('marimba', beat + 0.02, under, 4, weight * 0.62, -0.2, 'soft')
    out['lead'] = lead.finish(0.18, 0.12, 180, bright=5)

    pulse = new()
    for bar, chord in enumerate(CHORDS):
        for i, voice in enumerate((0, 2, 1, 3, 2, 1, 3, 2)):
            accent = i in (0, 3, 6)
            beat = bar * 4 + i / 2
            chord = [61 if bar in TURNS and i >= 4 and n == 62 else n for n in CHORDS[bar]]
            pulse.note('vlap', beat, chord[voice], 0.6, 0.82 if accent else 0.5, -0.3)
            if accent:
                pulse.note('vlnp', beat, chord[voice] + 12, 0.5, 0.6, 0.35)
            if i % 2:
                pulse.note('balafon', beat + 0.25, chord[(voice + 1) % 4] + 12, 0.4, 0.3, 0.5, 'softM')
        pulse.note('vcp', bar * 4, chord[0] - 12 if chord[0] - 12 >= 36 else chord[0], 1, 0.7, -0.05)
    out['pulse'] = pulse.finish(0.2, 0.07, 190, bright=5)

    keys = new()
    for bar, chord in enumerate(CHORDS):
        spots = ((0, 1.35, 0.8), (1.5, 0.4, 0.5), (3, 0.6, 0.62)) if bar % 2 == 0 else ((0.5, 0.9, 0.7), (2, 1.2, 0.72), (3.5, 0.4, 0.45))
        for at, beats, weight in spots:
            notes = [61 if bar in TURNS and at >= 2 and n == 62 else n for n in chord]
            for i, n in enumerate(notes):
                keys.note('piano', bar * 4 + at, n, beats, weight * (0.72 + 0.09 * i), -0.18 + i * 0.12, 'vl3' if weight > 0.65 else 'vl2', early=-0.005 * i, loose=0.002)
    out['keys'] = keys.finish(0.16, 0.07, 190, 14000, 5)

    sun = new()
    for beat, midi, beats, weight in TUNE:
        sun.note('kalimba', beat, midi, 4, weight, -0.1)
        if beats >= 1.4:
            sun.note('glock', beat, midi + 12, 4, 0.27, 0.45, 'soft')
    for bar, chord in enumerate(CHORDS):
        roll = [*chord, chord[1] + 12, chord[2] + 12] if bar % 2 == 0 else [chord[0], chord[2], chord[3]]
        start = 0 if bar % 2 == 0 else 2
        for i, n in enumerate(roll):
            if not (bar in TURNS and n % 12 == 2):
                sun.note('harp', bar * 4 + start + i * 0.25, n, 3, 0.42 + 0.03 * i, 0.4 - i * 0.1)
    out['sun'] = sun.finish(0.16, 0.14, 220, bright=5)

    glow = new()
    for bar, chord in enumerate(CHORDS):
        b, air = bar * 4, AIR[bar]
        root = ROOTS[bar] + (12 if ROOTS[bar] < 43 else 0)
        glow.note('vc', b, root, 4, 0.72, 0.2, early=0.12)
        voices = chord[1:3] if chord[2] != 62 or bar not in TURNS else (chord[0], chord[1])
        for n, pan in zip(voices, (-0.15, 0.1)):
            glow.note('vla', b, n, 4, 0.5, pan, early=0.12)
        for i, n in enumerate(air if isinstance(air, tuple) else (air,)):
            glow.note('vln', b + i * 2, n, 2 if isinstance(air, tuple) else 4, 0.72, -0.35, early=0.12)
        for i, n in enumerate((chord[0], chord[2], chord[3])):
            if not (bar in TURNS and n == 62):
                glow.note('vibes', b + i * 0.5, n + 12, 3, 0.5 - i * 0.05, 0.3, '_v1_')
    out['glow'] = glow.finish(0.12, 0.26, 150, 14000, 4)
    return out
