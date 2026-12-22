import { THREE, V, clamp, mix, seg, smooth, smoother, rng, paint, mesh, word, world } from '../kit.js';

const WHITE = 0xffffff,
  UP = V(0, 1, 0),
  M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  S1 = V(1, 1, 1);

// Six earlier projects wrapped around one spiral.
export const HELIX = { c: V(0, 0, -325), r: 9.2, top: -58, drop: 45, turns: 3 };
const names = [
  ['Os', 'Security'],
  ['Football', 'Predictor'],
  ['Price', 'Hawk'],
  ['E-', 'Commerce'],
  ['Cash', 'Pilot'],
  ['Social'],
];
export const helixAt = (k) => {
  const a = Math.PI / 2 + k * HELIX.turns * Math.PI * 2;
  return V(HELIX.c.x + Math.cos(a) * HELIX.r, HELIX.top - k * HELIX.drop, HELIX.c.z + Math.sin(a) * HELIX.r);
};
export function spiralWorld(r) {
  const fy = -112,
    w = world(r, { bg: '#ff8fb6', floorY: fy, hole: { x: 0, z: -315.8, r: 3.1 }, near: 45, far: 130 }),
    white = paint(WHITE),
    H = HELIX,
    col = mesh(new THREE.CylinderGeometry(6, 6, 62, 96), paint(0xff78a6, { roughness: 0.55 }), 0, -81, H.c.z);
  w.scene.add(col);
  const cap = mesh(new THREE.CylinderGeometry(6.5, 6.5, 1, 96), paint(0xf2502c), 0, -49.6, H.c.z);
  w.scene.add(cap);
  for (const s of [-0.62, 0.62]) {
    const c = new THREE.CatmullRomCurve3(
      Array.from({ length: 361 }, (_, i) => {
        const k = (i / 360) * 0.955,
          a = Math.PI / 2 + k * H.turns * Math.PI * 2;
        return V(Math.cos(a) * (H.r + s), H.top - k * H.drop - 0.98, H.c.z + Math.sin(a) * (H.r + s));
      }),
    );
    w.scene.add(mesh(new THREE.TubeGeometry(c, 900, 0.14, 8), white));
  }
  const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, 0.22, 0.44), paint(0xf2502c), 100);
  for (let i = 0; i < 100; i++) {
    const k = (i / 99) * 0.95,
      a = Math.PI / 2 + k * H.turns * Math.PI * 2;
    Q.setFromAxisAngle(UP, -a);
    ties.setMatrixAt(
      i,
      M.compose(V(Math.cos(a) * (H.r - 0.9), H.top - k * H.drop - 1.25, H.c.z + Math.sin(a) * (H.r - 0.9)), Q, S1),
    );
  }
  ties.castShadow = ties.receiveShadow = true;
  w.scene.add(ties);
  const ink = paint(WHITE, { roughness: 0.35, emissive: 0xffc6d8, emissiveIntensity: 0.42 }),
    ink2 = [ink, paint(0xe8432a, { roughness: 0.6 })],
    signs = names.map((ls, i) => {
      const g = new THREE.Group(),
        k = ((i + 0.52) / 6) * 0.95,
        mid = k * H.turns * Math.PI * 2,
        meshes = [];
      const sz = Math.min(2.9, (2.9 * 8.8) / Math.max(...ls.map((s) => word(s, 2.9, 0.9, ink, 0.01).userData.w)));
      ls.forEach((s, j) => {
        const wd = word(s, sz, 0.62, ink2, 0.03),
          y = H.top - k * H.drop + 3.7 + (ls.length - 1 - j) * sz * 0.9;
        for (const l of [...wd.userData.letters]) {
          const pos = l.geometry.attributes.position;
          for (let q = 0; q < pos.count; q++) {
            const x = pos.getX(q) + l.userData.home.x,
              z = pos.getZ(q),
              a = mid - x / 6.3,
              rr = 6.05 + z + 0.45;
            pos.setXYZ(
              q,
              Math.cos(Math.PI / 2 + a) * rr,
              pos.getY(q) + l.userData.home.y,
              Math.sin(Math.PI / 2 + a) * rr,
            );
          }
          l.geometry.computeVertexNormals();
          l.geometry.computeBoundingSphere();
          l.position.set(0, y, H.c.z);
          l.userData.y = y;
          l.userData.i = i + j * 0.5;
          w.scene.add(l);
          meshes.push(l);
        }
      });
      return { k, mid, meshes };
    });
  const orbit = new THREE.InstancedMesh(new THREE.SphereGeometry(0.4, 18, 12), paint(0xffc2d6), 60),
    or = rng(3),
    od = Array.from({ length: 60 }, () => [
      or() * 6.28,
      12 + or() * 5,
      -50 - or() * 60,
      0.1 + or() * 0.25,
      0.4 + or() * 1.3,
    ]);
  orbit.castShadow = true;
  orbit.frustumCulled = false;
  w.scene.add(orbit);
  w.ball = (u) => {
    if (u < 0.08) {
      const t = seg(u, 0, 0.08);
      return V(0, mix(-54, H.top, t), mix(-316, -315.8, t));
    }
    if (u < 0.9) return helixAt(seg(u, 0.08, 0.9) * 0.95);
    const t = seg(u, 0.9, 1),
      e = helixAt(0.95);
    return V(
      mix(e.x, 0, smooth(Math.min(1, t * 2.2))),
      e.y - 16.27 * t * t,
      mix(e.z, -315.8, smooth(Math.min(1, t * 2.2))),
    );
  };
  w.update = (u, t) => {
    const k = seg(u, 0.08, 0.9) * 0.95,
      ca = k * H.turns * Math.PI * 2 - 0.1;
    for (const s of signs) {
      const d = ca - s.mid,
        on = smoother(clamp((1.6 - Math.abs(d)) / 0.42));
      for (const l of s.meshes) {
        l.visible = on > 0;
        l.rotation.y = -clamp(d, -2, 2) * 0.74;
        l.scale.set(mix(0.8, 1, on), 1, mix(0.8, 1, on));
        l.position.y = l.userData.y - (k - s.k) * H.drop * 0.86;
      }
    }
    od.forEach(([a, rr, y, v, s], i) => {
      const q = a + t * v + u * 2,
        z = s * smooth(clamp((0.62 - Math.cos(q - Math.PI / 2 - ca)) / 0.3));
      M.makeScale(z, z, z).setPosition(Math.cos(q) * rr, y + Math.sin(t * 0.6 + a) * 0.8, H.c.z + Math.sin(q) * rr);
      orbit.setMatrixAt(i, M);
    });
    orbit.instanceMatrix.needsUpdate = true;
  };

  // Letters pop off the column as you pass over them.
  const hops = new Map(),
    letters = signs.flatMap((s) => s.meshes);
  w.touch = ({ hit, moved, t, note }) => {
    if (moved) {
      const l = hit(letters.filter((l) => l.visible));
      if (l && !(t - hops.get(l) < 0.6)) {
        hops.set(l, t);
        note(letters.indexOf(l));
      }
    }
    for (const [l, s] of hops) {
      const k = (t - s) / 0.6;
      if (k < 1) {
        const out = 1 + Math.sin(k * Math.PI) * 0.2;
        l.scale.x *= out;
        l.scale.z *= out;
      }
    }
  };
  return w;
}
