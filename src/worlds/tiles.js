import { THREE, V, clamp, extrude, mix, paint, rng, seg, smooth } from '../kit.js';

// The opening picture: star and cross tiles, the pattern of old Iraqi walls, in the colours of the six worlds.
// It hangs high above the name with the ball resting on the middle star. Scrolling drops it, tile by tile.
const STEP = 5.4, // from one star to the next
  HALF = STEP / 2,
  GROUT = 0.09,
  COLS = 11,
  ROWS = 14;
const YELLOW = '#ffb20f',
  RED = '#f2502c',
  BLUE = '#2a63f0',
  GREEN = '#0d8a58',
  PINK = '#ff8fb6',
  NAVY = '#001d66',
  CREAM = '#fffaf0';
// Rings of stars outwards from the middle: the star, then the small star on top of it.
const RINGS = [
  [RED, YELLOW],
  [BLUE, PINK],
  [PINK, RED],
  [GREEN, YELLOW],
  [NAVY, CREAM],
];

const outline = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const INNER = Math.cos(Math.PI / 4) / Math.cos(Math.PI / 8); // how deep the notches of an eight-point star go
const starPoint = (r, k) => {
  const a = (k * Math.PI) / 8,
    d = k % 2 ? r * INNER : r;
  return [Math.cos(a) * d, Math.sin(a) * d];
};
const star = (r) => outline(Array.from({ length: 16 }, (_, k) => starPoint(r, k)));
// The gap between four stars, traced along each star's edge.
const cross = () => {
  const points = [];
  for (let q = 0; q < 4; q++)
    for (const k of [8, 7, 6, 5]) {
      const [x, y] = starPoint(HALF, k),
        [px, py] = [HALF + x, -HALF + y],
        a = (q * Math.PI) / 2,
        shrink = 1 - GROUT / 1.6;
      points.push([(px * Math.cos(a) - py * Math.sin(a)) * shrink, (px * Math.sin(a) + py * Math.cos(a)) * shrink]);
    }
  return outline(points);
};

const slab = (shape, depth) => extrude(shape, depth, 0.15).rotateX(-Math.PI / 2);

export function tileSky(scene, { x, z, height }) {
  const group = new THREE.Group(),
    rand = rng(23),
    kinds = [
      { geo: slab(star(HALF - GROUT), 1.3), y: 0, tiles: [] },
      { geo: slab(star(HALF * 0.56), 0.8), y: 0.95, tiles: [] },
      { geo: slab(cross(), 0.8), y: -0.35, tiles: [] },
      { geo: new THREE.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), y: 1.3, tiles: [] },
      { geo: new THREE.SphereGeometry(0.62, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), y: 0, tiles: [] },
    ];
  const add = (kind, i, j, color, turns) => {
    const px = i * STEP,
      pz = j * STEP,
      far = Math.hypot(px, pz);
    kinds[kind].tiles.push({
      x: px,
      z: pz,
      far,
      color,
      turns,
      lift: 0,
      late: far * 0.0068 + rand() * 0.035,
      spin: [(rand() - 0.5) * 7, (rand() - 0.5) * 3, (rand() - 0.5) * 7],
    });
  };
  for (let i = -COLS; i <= COLS; i++)
    for (let j = -ROWS; j <= ROWS; j++) {
      const ring = Math.abs(i) + Math.abs(j),
        [big, small] = ring ? RINGS[(ring - 1) % RINGS.length] : [NAVY];
      add(0, i, j, big);
      if (ring) {
        add(1, i, j, small, true);
        add(3, i, j, big);
      }
      const between = Math.floor(Math.abs(i + 0.5)) + Math.floor(Math.abs(j + 0.5)),
        gold = between % 3 === 2;
      add(2, i + 0.5, j + 0.5, gold ? YELLOW : CREAM);
      add(4, i + 0.5, j + 0.5, gold ? RED : [YELLOW, BLUE, GREEN, RED][between % 4]);
    }
  for (const kind of kinds) {
    const m = new THREE.InstancedMesh(
      kind.geo,
      paint(0xffffff, { roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.16 }),
      kind.tiles.length,
    );
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    kind.tiles.forEach((tile, i) => m.setColorAt(i, new THREE.Color(tile.color)));
    kind.mesh = m;
    group.add(m);
  }
  group.position.set(x, height, z);
  scene.add(group);

  const plane = new THREE.Plane(V(0, 1, 0), -height),
    under = V(0, 0, 0),
    matrix = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    euler = new THREE.Euler(),
    at = V(0, 0, 0),
    size = V(1, 1, 1);
  let touched = false;
  return {
    top: height + 0.65,
    // `t` is null for visitors who asked for less motion: the picture then waits perfectly still.
    update(u, t) {
      group.visible = u < -0.12;
      if (!group.visible) return;
      for (const { mesh, tiles, y } of kinds) {
        tiles.forEach((tile, i) => {
          const wave = t === null ? 0 : Math.sin(tile.far * 0.34 - t * 1.1),
            near = touched ? clamp(1 - Math.hypot(tile.x - under.x, tile.z - under.z) / 9) : 0;
          tile.lift += (smooth(near) * 1.7 - tile.lift) * 0.09;
          const drop = Math.max(0, u + 0.985 - tile.late),
            fall = drop * drop * 330,
            gone = smooth(seg(fall, 44, 57));
          at.set(
            tile.x * (1 + drop * 0.5),
            y + (tile.far ? wave * 0.42 + tile.lift : 0) - fall,
            tile.z * (1 + drop * 0.5),
          );
          // An eighth of a turn brings a star back onto itself, so the small ones can turn without breaking the pattern.
          const twist =
            tile.turns && t !== null ? smooth(clamp(((t * 0.16 - tile.far * 0.022) % 1) * 4)) * (Math.PI / 4) : 0;
          euler.set(tile.spin[0] * drop * 3, twist + tile.spin[1] * drop * 3, tile.spin[2] * drop * 3);
          mesh.setMatrixAt(i, matrix.compose(at, turn.setFromEuler(euler), size.setScalar(mix(1, 0, gone))));
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    touch(ray) {
      touched = !!ray?.intersectPlane(plane, under);
      under.sub(group.position);
    },
  };
}
