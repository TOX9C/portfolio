// A low roll that follows the ball's speed, a thump on every beat and a note per letter. Silent until asked for.
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047];

export function sounds() {
  let ctx,
    roll,
    filter,
    out,
    level = 0;
  const start = () => {
    ctx = new AudioContext();
    out = ctx.createDynamicsCompressor();
    out.connect(ctx.destination);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
      data = noise.getChannelData(0);
    let x = 0;
    for (let i = 0; i < data.length; i++) {
      x = (x + (Math.random() * 2 - 1) * 0.03) / 1.02;
      data[i] = x * 6;
    }
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    roll = ctx.createGain();
    roll.gain.value = 0;
    source.connect(filter).connect(roll).connect(out);
    source.start();
  };
  const tone = (from, to, gain, seconds) => {
    const t = ctx.currentTime,
      o = ctx.createOscillator(),
      g = ctx.createGain();
    o.frequency.setValueAtTime(from, t);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + seconds * 0.55);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + seconds + 0.05);
  };
  const api = {
    on: false,
    toggle() {
      api.on = !api.on;
      if (!ctx) start();
      if (api.on) ctx.resume();
      else ctx.suspend();
      return api.on;
    },
    drive(speed) {
      if (!api.on) return;
      level += (Math.min(1, speed * 4) - level) * 0.12;
      roll.gain.setTargetAtTime(level * 0.32, ctx.currentTime, 0.03);
      filter.frequency.setTargetAtTime(140 + level * 1500, ctx.currentTime, 0.04);
    },
    thump(strength) {
      if (api.on) tone(220, 38, 0.55 * strength, 0.6);
    },
    note(i) {
      if (!api.on) return;
      const f = SCALE[i % SCALE.length];
      tone(f, f, 0.26, 0.7);
      tone(f * 3.93, f * 3.93, 0.06, 0.18);
    },
  };
  return api;
}
