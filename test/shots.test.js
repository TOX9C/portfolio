import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// The camera script imports three.js worlds, so bundle it the way the site does.
const { outputFiles } = await build({
  entryPoints: ['src/shots.js'],
  bundle: true,
  format: 'esm',
  write: false,
  logLevel: 'silent',
});
const { cameraScript } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
);

for (const portrait of [false, true])
  test(`the opening falls to the name without a jump (${portrait ? 'tall' : 'wide'} screen)`, () => {
    const ballAt = (u) => ({ x: 4, y: u < 0 ? 1 - 60 * u : 1, z: 25 }),
      shoot = cameraScript({ portrait, nameWidth: 33, ballAt }),
      at = (u) => shoot(u, ballAt(u));
    assert.ok(at(-1)[1] > at(-1)[4] + 25, 'starts looking down');
    for (let u = -1; u < 0.05; u += 0.002) {
      const [a, b] = [at(u), at(u + 0.002)];
      assert.ok(b[1] <= a[1] + 1e-9, `camera rises at ${u}`);
      a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.6, `jump at ${u}`));
    }
  });
