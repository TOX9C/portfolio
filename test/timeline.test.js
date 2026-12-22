import test from 'node:test';
import assert from 'node:assert/strict';
import { progressAt, scrollFor, crossed } from '../src/timeline.js';

const spans = [
  [0, 3000],
  [3000, 4000],
  [7000, 2000],
];

test('progress counts whole scenes plus how far through the current one', () => {
  assert.equal(progressAt(spans, 0), 0);
  assert.equal(progressAt(spans, 1500), 0.5);
  assert.equal(progressAt(spans, 3000), 1);
  assert.equal(progressAt(spans, 5000), 1.5);
});

test('overscroll stays inside the first and last scenes', () => {
  assert.equal(progressAt(spans, -200), 0);
  const end = progressAt(spans, 99999);
  assert.ok(end < 3 && end > 2.99);
});

test('a last scene shorter than the window does not divide by zero', () => {
  assert.equal(
    progressAt(
      [
        [0, 1000],
        [1000, 0],
      ],
      1200,
    ),
    1,
  );
  assert.equal(
    scrollFor(
      [
        [0, 1000],
        [1000, -300],
      ],
      1.5,
    ),
    1000,
  );
});

test('scrollFor undoes progressAt', () => {
  for (const u of [0, 0.42, 1, 1.66, 2.5]) assert.ok(Math.abs(progressAt(spans, scrollFor(spans, u)) - u) < 1e-9);
});

test('beats fire once, in either direction', () => {
  const beats = [
    [0.42, 1],
    [1.16, 0.5],
  ];
  assert.deepEqual(crossed(beats, 0.4, 0.5), [[0.42, 1]]);
  assert.deepEqual(crossed(beats, 0.42, 0.5), []);
  assert.deepEqual(crossed(beats, 0.5, 0.4), [[0.42, 1]]);
  assert.deepEqual(crossed(beats, 0.4, 0.3), []);
  assert.deepEqual(crossed(beats, 0, 2), beats);
});
