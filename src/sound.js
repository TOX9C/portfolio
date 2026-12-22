// The soundtrack: eight looping layers mixed by where the film is, plus effects cut from one file.
// Nothing is downloaded until someone asks for sound.
import { LAYERS, mixAt, strengthAt } from './mix.js';

const FOLDER = 'assets/audio/',
  MUSIC = 0.8,
  VOICES = 10;

export function sounds(ready, failed) {
  let ctx = ready,
    out,
    music,
    effects,
    roll,
    roller,
    slots,
    clip,
    origin,
    shift = 0,
    asleep,
    hidden = false,
    ducked = false,
    still = 0,
    last = -1,
    rolled = -1;
  const levels = LAYERS.map(() => 0),
    gains = [],
    busy = [], // when each sounding effect ends
    turns = {};
  // Glide from wherever the value is now. Safe to call again before the last glide is over.
  const glide = (param, to, seconds) => param.setTargetAtTime(to, ctx.currentTime, seconds / 3);

  const build = () => {
    ctx ??= new AudioContext({ sampleRate: 44100 });
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -8;
    limit.knee.value = 6;
    limit.ratio.value = 14;
    limit.attack.value = 0.002;
    limit.release.value = 0.16;
    [out, music, effects, roll] = [0, MUSIC, 1, 0].map((level) => {
      const g = ctx.createGain();
      g.gain.value = level;
      return g;
    });
    music.connect(out);
    effects.connect(out);
    roll.connect(effects);
    const trim = ctx.createGain();
    trim.gain.value = 0.9;
    out.connect(limit).connect(trim).connect(ctx.destination);
  };
  const fetched = async (name) => {
    const r = await fetch(FOLDER + name);
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    return r;
  };
  const decoded = async (name) => ctx.decodeAudioData(await (await fetched(name)).arrayBuffer());
  const loop = (buffer, start, end, into) => {
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    s.loopStart = start;
    s.loopEnd = end;
    s.connect(into);
    return s;
  };

  // Music plays as it arrives. Every layer joins at the same point of the piece, however late it is.
  const addLayer = async (name, i, { pad, loop: length }) => {
    const buffer = await decoded(`${name}.m4a`),
      g = ctx.createGain(),
      at = ctx.currentTime + 0.05,
      early = 0.07, // jump back just before the bar line, where little is happening
      join = pad - early;
    origin ??= at;
    g.gain.value = 0;
    g.connect(music);
    loop(buffer, join, join + length, g).start(at, join + ((at - origin + early) % length));
    levels[i] = 0;
    gains[i] = g.gain;
  };
  const addEffects = async (info) => {
    const file = await decoded('effects.m4a');
    // Decoders add a little silence in front. The click at 0.1 s says how much.
    const head = file.getChannelData(0).subarray(0, file.sampleRate * 0.3);
    shift = head.reduce((best, v, i) => (Math.abs(v) > Math.abs(head[best]) ? i : best), 0) / file.sampleRate - 0.1;
    const [start, length] = info.slots.roll[0];
    roller = loop(file, start + shift, start + shift + length, roll);
    roller.start(0, start + shift);
    ({ slots } = info);
    clip = file;
  };
  let loading;
  const load = () =>
    (loading ??= (async () => {
      const info = await (await fetched('effects.json')).json();
      const parts = await Promise.allSettled([addEffects(info), ...LAYERS.map((name, i) => addLayer(name, i, info))]);
      const lost = parts.filter((part) => part.reason);
      if (lost.length === parts.length) throw lost[0].reason;
      for (const { reason } of lost) console.warn('Part of the soundtrack could not load.', reason);
    })().catch((error) => {
      // The film carries on in silence, and asking for sound again tries again.
      console.warn('The soundtrack could not load.', error);
      loading = null;
      api.on = false;
      settle();
      failed();
    }));

  // One place decides whether anything should be heard, and always fades before going to sleep.
  const settle = () => {
    if (!ctx) return;
    clearTimeout(asleep);
    if (api.on && !hidden) {
      ctx.resume().catch(() => {});
      glide(out.gain, 1, 0.25);
    } else {
      glide(out.gain, 0, 0.2);
      asleep = setTimeout(() => ctx?.suspend().catch(() => {}), 350);
    }
  };

  const play = (name, strength, take) => {
    if (!api.on || hidden || !clip || strength < 0.04) return;
    const now = ctx.currentTime;
    for (let i = busy.length; i--; ) if (busy[i] <= now) busy.splice(i, 1);
    if (busy.length >= VOICES) return;
    const takes = slots[name];
    take ??= turns[name] = ((turns[name] ?? -1) + 1) % takes.length;
    const [start, length] = takes[take % takes.length],
      s = ctx.createBufferSource(),
      g = ctx.createGain();
    s.buffer = clip;
    g.gain.value = Math.min(1, strength);
    s.connect(g).connect(effects);
    s.start(now, start + shift, length);
    s.onended = () => g.disconnect();
    busy.push(now + length);
  };

  const api = {
    on: false,
    muted: false, // turned off by the visitor, so Play leaves it off
    start() {
      if (api.on) return true;
      try {
        if (!out) build();
      } catch {
        return false;
      }
      api.on = true;
      api.muted = false;
      settle();
      api.loaded = load();
      return true;
    },
    toggle() {
      if (!api.on) return api.start();
      api.on = false;
      api.muted = true;
      settle();
      return false;
    },
    hide(on) {
      hidden = on;
      settle();
    },
    duck(on) {
      if (on === ducked || !out) return;
      ducked = on;
      glide(music.gain, on ? MUSIC * 0.16 : MUSIC, 0.6);
      glide(effects.gain, on ? 0 : 1, 0.3);
    },
    // Every frame: where the film is, how fast it moves in scenes per second, and the time since the last frame.
    follow(u, speed, dt) {
      still = speed > 0.004 ? 0 : still + dt;
      if (!api.on) return;
      const now = ctx.currentTime;
      if (now - last > 0.1 || now < last) {
        last = now;
        mixAt(u, (still - 1.2) / 2.5).forEach((level, i) => {
          if (!gains[i] || Math.abs(level - levels[i]) < 0.015) return;
          levels[i] = level;
          glide(gains[i], level, still ? 2.4 : 0.7);
        });
      }
      if (!roller) return;
      const airborne = u < 0 || (u > 0.93 && u < 1.16) || (u > 1.84 && u < 2.03) || (u > 2.94 && u < 3.08) || u > 5.02,
        pace = airborne ? 0 : Math.min(1, speed * 3.2);
      if (Math.abs(pace - rolled) > 0.02 || (!pace && rolled)) {
        rolled = pace;
        glide(roll.gain, pace * 0.85, 0.2);
        glide(roller.playbackRate, 0.75 + pace * 0.55, 0.3);
      }
    },
    hit: (name, speed, take) => play(name, strengthAt(speed), take),
    tap: () => play('tap', 0.8),
    note: (i) => play('note', 0.8, i),
    stop() {
      api.on = false;
      clearTimeout(asleep);
      ctx?.close().catch(() => {});
      ctx = out = clip = null;
    },
  };
  return api;
}
