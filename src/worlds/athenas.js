import {
  THREE,
  V,
  clamp,
  mix,
  seg,
  smooth,
  smoother,
  ease,
  rng,
  paint,
  mesh,
  extrude,
  roundRect,
  word,
  world,
} from '../kit.js';

const WHITE = 0xffffff,
  M = new THREE.Matrix4();

// Athenas Core. The ball splits into three builders and 1,344 blocks become one window.
export function athenasWorld(r) {
  const fy = -44,
    w = world(r, { bg: '#0d8a58', floorY: fy, hole: { x: 0, z: -316, r: 4.2 } }),
    cx = 48,
    cy = 28,
    p = 0.66,
    O = V(0, -32.6, -334),
    R = rng(77),
    n = cx * cy;
  const box = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.6, 0.9), paint(WHITE, { roughness: 0.4 }), n);
  box.castShadow = box.receiveShadow = true;
  box.frustumCulled = false;
  w.scene.add(box);
  const col = new THREE.Color(),
    cells = [],
    lines = Array.from({ length: cy }, () => [Math.floor(R() * 5), 6 + Math.floor(R() * 20), R()]);
  const pal = {
    bar: '#06301f',
    bg: '#0a5437',
    side: '#0a4830',
    dim: '#2f9c70',
    w: '#ffffff',
    y: '#ffc21a',
    k: '#ff8fb6',
    b: '#8ecbf3',
  };
  for (let j = 0; j < cy; j++)
    for (let i = 0; i < cx; i++) {
      let c = pal.bg;
      if (j < 3) {
        c = pal.bar;
        if (j === 1 && (i === 2 || i === 4 || i === 6)) c = i === 2 ? '#ff5f57' : i === 4 ? '#febc2e' : '#28c840';
        if (j === 1 && i > 19 && i < 29) c = pal.dim;
      } else if (i < 11) {
        c = pal.side;
        if (j % 3 === 1 && i > 1 && i < 4 + (lines[j][1] % 7)) c = j === 10 ? pal.y : pal.dim;
      } else if (i < 37) {
        const [ind, len, h] = lines[j],
          a = i - 13 - ind;
        if (j % 2 === 0 && a >= 0 && a < len && i < 36) {
          c = a < 3 ? pal.k : a % 7 === 5 ? pal.bg : h > 0.72 ? pal.y : h > 0.4 ? pal.w : pal.b;
        }
      } else {
        c = pal.side;
        if (j > 4 && j % 8 !== 4 && i > 38 && i < 46)
          c = j % 8 < 2 ? (j < 12 ? pal.k : j < 20 ? pal.w : pal.b) : j % 8 === 5 && i < 43 ? pal.dim : '#0d6040';
      }
      const zone = i < 11 ? 0 : i < 37 ? 1 : 2,
        row = (j + R() * 1.6) / cy,
        a = R() * Math.PI * 2,
        rr = 17 + R() * 24;
      cells.push({
        push: 0,
        x: O.x + (i - cx / 2 + 0.5) * p,
        y: O.y - (j - cy / 2 + 0.5) * p,
        z: O.z,
        t0: 0.17 + row * 0.4 + zone * 0.012,
        a,
        rr,
        h: (R() - 0.5) * 22,
        ax: R() * 6,
        zone,
        pop: c === pal.bg || c === pal.side || c === '#0d6040' ? 0 : 0.34,
      });
      box.setColorAt(cells.length - 1, col.set(c));
    }
  const back = mesh(extrude(roundRect(cx * p + 1.4, cy * p + 1.4, 1), 0.9, 0.2), paint(0x07301f), O.x, O.y, O.z - 1.1);
  w.scene.add(back);
  const legs = mesh(new THREE.CylinderGeometry(9, 9.4, 0.7, 60), paint(0x2f9c70), 0, fy + 0.35, O.z - 0.6);
  w.scene.add(legs);
  const title = word('Athenas Core', 5.6, 1.7, paint(WHITE), 0.0);
  title.position.set(0, O.y + (cy * p) / 2 + 1.4, O.z - 0.8);
  w.scene.add(title);
  const tl = title.userData.letters;
  const bs = [0xff8fb6, WHITE, 0x8ecbf3].map((c) => {
      const m = mesh(new THREE.SphereGeometry(1, 40, 28), paint(c, { roughness: 0.16, clearcoat: 1 }));
      w.scene.add(m);
      return m;
    }),
    zx = [-13, -0.3, 12.4],
    hub = V(0, -29, -306),
    out = V(0, -27, -316);
  w.ball = (u) => {
    if (u < 0.12) {
      const t = seg(u, 0, 0.12);
      return V(0, -29.5 + Math.sin(t * Math.PI) * 1.6 + 0.5 * t, mix(-285, -306, t));
    }
    if (u < 0.74) return hub.clone();
    if (u < 0.82) return out.clone();
    const t = seg(u, 0.82, 1);
    return V(0, mix(-27, -54, t * t * 0.75 + t * 0.25), -316);
  };
  w.ballOn = (u) => u < 0.125 || u > 0.755;
  const quat = new THREE.Quaternion(),
    eul = new THREE.Euler(),
    v = V(0, 0, 0),
    sc = V(1, 1, 1);
  w.update = (u, t) => {
    cells.forEach((c, i) => {
      const k = smoother(seg(u, c.t0, c.t0 + 0.13)),
        a = c.a + u * 4 + (1 - k) * 1.4,
        hold = mix(0.34, 1, ease(u, -0.06, 0.16));
      v.set(
        Math.cos(a) * c.rr * hold,
        -30 + c.h * hold + Math.sin(t * 0.8 + c.ax) * 0.4,
        -326 + Math.sin(a) * c.rr * 0.62,
      );
      const pz = c.z + c.pop + Math.sin(k * Math.PI) * 5;
      v.set(mix(v.x, c.x, k), mix(v.y, c.y, k), mix(v.z, pz, k));
      eul.set((1 - k) * (c.ax + t * 0.7), (1 - k) * (c.ax * 2 + t * 0.5), 0);
      quat.setFromEuler(eul);
      const s = mix(0.85, 1, k);
      sc.set(s, s, s);
      if (ray) {
        away.subVectors(v, ray.origin);
        const along = away.dot(ray.direction);
        away.addScaledVector(ray.direction, -along);
        const d = away.length(),
          near = along > 0 ? smooth(clamp(1 - d / 7)) : 0;
        c.push += (near - c.push) * (near > c.push ? 0.25 : 0.07);
      } else c.push *= 0.93;
      if (c.push > 0.002) {
        v.addScaledVector(away.normalize(), c.push * (1 - k) * 7);
        v.z += c.push * k * 3.4;
      }
      box.setMatrixAt(i, M.compose(v, quat, sc));
    });
    box.instanceMatrix.needsUpdate = true;
    bs.forEach((b, i) => {
      const go = ease(u, 0.125, 0.22),
        end = ease(u, 0.64, 0.755),
        y = O.y + (cy * p) / 2 - seg(u, 0.18, 0.66) * cy * p,
        sw = Math.sin(u * 70 + i * 2) * [2.6, 7, 2.6][i];
      b.position
        .copy(hub)
        .lerp(V(zx[i] + sw, y, O.z + 3.6), go)
        .lerp(out, end);
      const ang = u * 40 + i * 2.09,
        ring = Math.sin(end * Math.PI) * 4;
      b.position.x += Math.cos(ang) * ring;
      b.position.y += Math.sin(ang) * ring;
      b.scale.setScalar(u > 0.125 && u < 0.755 ? mix(0.62, 0.8, go) : 0.001);
    });
    back.scale.setScalar(smoother(seg(u, 0.1, 0.22)) || 0.001);
    legs.scale.setScalar(back.scale.x);
    tl.forEach((l, i) => {
      const k = smoother(seg(u, 0.22 + i * 0.012, 0.36 + i * 0.012));
      l.position.z = (1 - k) * 26;
      l.position.y = l.userData.home.y + (1 - k) * 12;
      l.rotation.set((1 - k) * 3, (1 - k) * 2, 0);
      l.scale.setScalar(k || 0.001);
    });
  };

  // Blocks part around your cursor in the air, and lift under it once the window is built.
  let ray = null;
  const away = V(0, 0, 0);
  w.touch = (h) => {
    ray = h.on ? h.ray : null;
  };
  return w;
}
