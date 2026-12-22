// Scroll position <-> film progress. Progress runs 0..n: the whole part is the scene, the fraction is how far through it.
// `spans` holds one [top, length] pair in pixels per section.
const clamp = (v) => Math.max(0, Math.min(1, v));

export function progressAt(spans, y) {
  let i = 0;
  while (i < spans.length - 1 && y >= spans[i + 1][0]) i++;
  const [top, length] = spans[i];
  // The very end stays inside the last scene.
  return Math.min(spans.length - 0.0005, i + clamp(length > 0 ? (y - top) / length : 0));
}

export function scrollFor(spans, u) {
  const i = Math.max(0, Math.min(spans.length - 1, Math.floor(u))),
    [top, length] = spans[i];
  return top + clamp(u - i) * Math.max(0, length);
}

// Which beats lie between two moments, in either direction.
export const crossed = (beats, from, to) => beats.filter(([at]) => (from < at && to >= at) || (from >= at && to < at));
