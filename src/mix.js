// What the music does at each moment of the film. All eight layers always play the same piece in time; only their levels
// change, so the arrangement follows the scroll in either direction and never restarts.
export const LAYERS = ['bass', 'shaker', 'drums', 'lead', 'pulse', 'keys', 'sun', 'glow'];
const SCORE = [
  // progress, then a level per layer
  [-1, 0.15, 0, 0, 0.4, 0, 0.5, 0, 0.8], // the tiles and the fall: strings, expectant
  [-0.25, 0.3, 0, 0, 0.65, 0, 0.4, 0, 0.7],
  [0, 0.5, 0, 0, 0.85, 0, 0.2, 0, 0.1], // the name: marimba and bass, curious
  [0.38, 0.6, 0.4, 0, 0.9, 0, 0.25, 0, 0.1],
  [0.45, 1, 0.9, 0.85, 0.9, 0, 0.6, 0, 0.1], // the strike brings the drums in
  [0.95, 0.9, 0.8, 0.7, 0.7, 0, 0.75, 0, 0.2],
  [1.15, 0.9, 0.35, 0.8, 0.15, 0, 1.2, 0, 0.25], // Macaw: piano, sociable
  [1.85, 0.9, 0.35, 0.8, 0.15, 0, 1.2, 0, 0.25],
  [2.1, 0.9, 1.25, 1, 0.5, 1.2, 0, 0, 0], // Switchyard: plucked strings, busy
  [2.9, 0.9, 1.25, 1, 0.5, 1.2, 0, 0, 0.1],
  [3.12, 0.35, 0, 0, 0, 0.6, 0.25, 0, 0.45], // Athenas Core: breaks down, then every builder adds a layer
  [3.45, 0.9, 0.7, 0.45, 0.2, 1, 0.6, 0.15, 0.9],
  [3.75, 1, 1, 0.9, 0.7, 1, 0.8, 0.35, 1.1],
  [4.08, 0.6, 0.9, 0.15, 0, 0, 0.1, 1.2, 0.1], // earlier work: kalimba and harp, sunny
  [4.9, 0.6, 0.9, 0.2, 0, 0, 0.15, 1.2, 0.3],
  [5.1, 0.2, 0, 0, 0, 0, 0.25, 0.1, 1.1], // the sea: strings
  [5.5, 0.3, 0, 0, 0.1, 0, 0.5, 0.15, 1.3],
  [6, 0.4, 0, 0, 0.35, 0, 0.7, 0.2, 1.3], // say hi
];
// How much of each layer stays when nothing on screen moves.
const RESTING = [0.8, 0.3, 0.15, 0.8, 0.45, 0.9, 0.85, 1];

const clamp = (v) => Math.max(0, Math.min(1, v));

// `rest` runs from 0 while the film moves to 1 once it has been still for a while.
export function mixAt(u, rest = 0) {
  let i = 0;
  while (i < SCORE.length - 2 && u >= SCORE[i + 1][0]) i++;
  const from = SCORE[i],
    to = SCORE[i + 1],
    k = clamp((u - from[0]) / (to[0] - from[0]));
  return LAYERS.map((_, n) => (from[n + 1] + (to[n + 1] - from[n + 1]) * k) * (1 + (RESTING[n] - 1) * clamp(rest)));
}

// How hard a hit sounds: barely there when it is dragged past slowly, full at normal speed, held back when scenes fly by.
export const strengthAt = (speed) => clamp(speed * 9) ** 0.7 / (1 + Math.max(0, speed - 0.8) * 1.5);
