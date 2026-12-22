# Soundtrack

`score.py` is the piece: D major, 105 beats a minute, 16 bars, in eight layers that loop together. `effects.py` builds the hits. `render.py` plays both with recorded instruments and writes `assets/audio/`. The page blends the layers by scroll position (`src/mix.js`) and plays the hits when the ball lands (`src/beats.js`).

## Rebuild

Needs a Mac (it uses Apple's AAC encoder), Python 3 with numpy and scipy, and ffmpeg.

```sh
python3 tools/audio/render.py [folder for the recordings]
```

The first run downloads the recordings into that folder. They are not kept in this repository.

## Recordings

Every sound starts as a recording from one of these two libraries. Both are CC0 1.0, so they can be used without credit. `fetch.py` pins the exact commits.

- [Versilian Community Sample Library](https://github.com/sgossner/VCSL) at `c1ea7bc`: marimba, vibraphone, hand chimes, glockenspiel, piano, kalimba and percussion
- [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) at `4403009`: double bass, harp and strings
