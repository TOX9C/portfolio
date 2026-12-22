// Moments the ball meets something: [progress, camera shake, sound, which take]. The times come from the ball's own path.
export const BEATS = [
  [-0.94, 0, 'blocks'], // the tiles give way
  [-0.22, 0.7, 'land'], // the ball reaches the ground
  [-0.07, 0, 'tap'],
  [0.42, 1, 'strike'],
  [0.925, 0, 'hole', 0],
  [1.16, 0.35, 'catch'], // Apollo catches it
  [1.88, 0.45, 'portal'], // through the screen
  [2.11, 0, 'tap'], // onto the track
  [2.354, 0.25, 'ring', 0], // first quota ring
  [2.475, 0.25, 'ring', 1], // second quota ring
  [2.61, 0, 'ring', 2], // into the loop
  [2.7, 0, 'ring', 3], // over the top
  [2.765, 0, 'tap'],
  [3.125, 0.6, 'split'], // splits into three
  [3.4, 0, 'blocks'], // the window builds
  [3.735, 0.4, 'snap'], // and back into one
  [3.83, 0, 'hole', 1],
  [4.08, 0.45, 'land'], // lands on the spiral
  [4.91, 0, 'hole', 0],
  [5.1, 1, 'splash'],
  [5.34, 0, 'rise'], // the sea lifts
  [5.62, 0, 'home'], // "say hi"
];
