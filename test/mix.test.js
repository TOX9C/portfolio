import test from 'node:test';
import assert from 'node:assert/strict';
import { LAYERS, mixAt, strengthAt } from '../src/mix.js';
import { BEATS } from '../src/beats.js';

const level = (u, name, rest) => mixAt(u, rest)[LAYERS.indexOf(name)];

test('every moment has a level for every layer, and something always plays', () => {
  for (let u = -1.1; u <= 6.1; u += 0.01) {
    const mix = mixAt(u);
    assert.equal(mix.length, LAYERS.length);
    assert.ok(mix.every((v) => v >= 0 && v <= 1.3));
    assert.ok(Math.max(...mix) > 0.6, `quiet at ${u}`);
  }
});

test('levels move smoothly, so scrolling never makes the music jump', () => {
  for (let u = -1; u < 6; u += 0.005)
    mixAt(u).forEach((v, i) => assert.ok(Math.abs(v - mixAt(u + 0.005)[i]) < 0.08, `${LAYERS[i]} at ${u}`));
});

test('each world leads with a different layer', () => {
  assert.equal(level(0.2, 'drums'), 0);
  assert.ok(level(1.5, 'keys') > level(1.5, 'lead'));
  assert.ok(level(2.5, 'pulse') > 1);
  assert.ok(level(4.5, 'sun') > 1);
  assert.ok(level(5.8, 'glow') > 1);
  assert.equal(level(5.8, 'drums'), 0);
});

test('the drums step back when nothing moves', () => {
  assert.ok(level(2.5, 'drums', 1) < level(2.5, 'drums', 0) * 0.3);
  assert.equal(level(2.5, 'glow', 9), level(2.5, 'glow', 1));
});

test('hits are loudest at normal speed', () => {
  assert.equal(strengthAt(0), 0);
  assert.ok(strengthAt(0.15) > 0.9);
  assert.ok(strengthAt(0.01) < 0.2);
  assert.ok(strengthAt(4) < 0.3);
});

test('beats are in order', () => {
  assert.deepEqual(
    BEATS.map(([at]) => at),
    BEATS.map(([at]) => at).sort((a, b) => a - b),
  );
});
