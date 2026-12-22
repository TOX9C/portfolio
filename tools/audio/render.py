#!/usr/bin/env python3
"""Build assets/audio from the score. Usage: python3 tools/audio/render.py [folder for the downloaded recordings]"""
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from scipy.io import wavfile

from effects import effects, loudness
from fetch import fetch
from instruments import SR
from score import LOOP, layers

OUT = Path(__file__).resolve().parents[2] / 'assets' / 'audio'
FFMPEG = shutil.which('ffmpeg') or '/opt/homebrew/bin/ffmpeg'
PAD = int(0.25 * SR)
# Loudness each layer is brought to, so that a gain of 1 in src/mix.js always means "present".
LEVELS = dict(bass=-25.5, shaker=-36, drums=-25, lead=-23, pulse=-26, keys=-25.5, sun=-23.5, glow=-25)
MONO = {'bass', 'shaker', 'drums'}
EFFECTS = dict(strike=-10.5, hole=-19, catch=-20, portal=-20, ring=-20, split=-19, blocks=-20, snap=-17, land=-19, splash=-17, rise=-21, home=-16.5, tap=-21, note=-22, roll=-27)  # fmt: skip


def save(x, name, rate):
    x = np.clip(x, -1, 1)
    with tempfile.TemporaryDirectory() as folder:
        wav = f'{folder}/x.wav'
        wavfile.write(wav, SR, (x * 32767).astype(np.int16))
        # AAC decodes everywhere. Apple's encoder is the clean one at these sizes.
        subprocess.run([FFMPEG, '-v', 'error', '-y', '-i', wav, '-c:a', 'aac_at', '-b:a', rate, '-movflags', '+faststart', '-map_metadata', '-1', str(OUT / name)], check=True)  # fmt: skip


def soft_limit(x, ceiling):
    knee = ceiling * 0.6
    a = np.abs(x)
    return np.where(a > knee, np.sign(x) * (knee + (ceiling - knee) * np.tanh((a - knee) / (ceiling - knee))), x)


def main():
    folder = sys.argv[1] if len(sys.argv) > 1 else str(Path(tempfile.gettempdir()) / 'one-take-recordings')
    fetch(folder)
    OUT.mkdir(parents=True, exist_ok=True)
    for name, x in layers(folder).items():
        x = x * 10 ** ((LEVELS[name] - 20 * np.log10(np.sqrt((x**2).mean()))) / 20)
        x = soft_limit(x, 0.8)
        # A little of the loop on both sides: decoders may shift the file by a few milliseconds, and the loop points still match.
        x = np.concatenate([x[-PAD:], x, x[:PAD]])
        save(x.mean(1) if name in MONO else x, f'{name}.m4a', '56k' if name in MONO else '88k')
    # One file for all effects. It starts with a click at 0.1 s so the page can measure how far its decoder shifted things.
    click = np.zeros((int(0.5 * SR), 2))
    click[int(0.1 * SR)] = 0.9
    pieces, slots, at = [click], {}, len(click)
    for name, takes in effects(folder).items():
        slots[name] = []
        for x in takes:
            x = soft_limit(x * 10 ** ((EFFECTS[name] - loudness(x)) / 20), 0.9)
            slots[name].append([round(at / SR, 4), round(len(x) / SR, 4)])
            gap = np.zeros((int(0.12 * SR), 2))
            around = x[: len(gap)] if name == 'roll' else gap
            pieces += [x, around]
            at += len(x) + len(gap)
    save(np.concatenate(pieces), 'effects.m4a', '112k')
    (OUT / 'effects.json').write_text(json.dumps(dict(loop=LOOP / SR, pad=PAD / SR, slots=slots)) + '\n')
    print(sum(f.stat().st_size for f in OUT.iterdir()) // 1000, 'KB,', round(at / SR, 1), 's of effects')


if __name__ == '__main__':
    main()
