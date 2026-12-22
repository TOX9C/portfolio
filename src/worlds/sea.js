import { THREE, V, mix, seg, smooth, ease, rng, paint, world } from '../kit.js';

const WHITE = 0xffffff,
  UP = V(0, 1, 0),
  M = new THREE.Matrix4();

// A sea of balls. It ripples under the cursor and, when the last ball lands, says hi.
export const SEA = { y: -150, c: V(0, -150, -332) };
export function seaWorld(r, portrait) {
  const w = world(r, { bg: '#101a3f', near: 70, far: 165, sun: 2.6, amb: 1.5 }),
    nx = portrait ? 64 : 112,
    nz = portrait ? 86 : 74,
    s = 1.35,
    n = nx * nz,
    m = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.7, 14, 10),
      paint(WHITE, { roughness: 0.24, clearcoat: 0.8 }),
      n,
    );
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  w.scene.add(m);
  const cv = document.createElement('canvas');
  cv.width = nx;
  cv.height = nz;
  const q = cv.getContext('2d', { willReadFrequently: true });
  q.fillStyle = '#fff';
  q.textAlign = 'center';
  q.textBaseline = 'middle';
  if (portrait) {
    q.font = '900 30px Gabarito';
    q.fillText('say', nx / 2, nz / 2 - 18);
    q.fillText('hi', nx / 2, nz / 2 + 8);
  } else {
    q.font = '900 25px Gabarito';
    q.fillText('say hi', nx / 2, nz / 2 - 5);
  }
  const px = q.getImageData(0, 0, nx, nz).data,
    mask = new Float32Array(n),
    col = new THREE.Color(),
    a = new THREE.Color('#2a63f0'),
    b = new THREE.Color('#ffc21a'),
    R = rng(12),
    base = new THREE.Color('#1b2a68');
  for (let i = 0; i < n; i++) mask[i] = px[i * 4 + 3] / 255 > 0.45 ? 1 : 0;
  const shade = Float32Array.from({ length: n }, () => R());
  let last = -1;
  const arr = m.instanceMatrix.array;
  for (let i = 0; i < n; i++) {
    M.identity().toArray(arr, i * 16);
    m.setColorAt(i, base);
  }
  const drops = [];
  w.poke = (x, z, k = 1) => {
    drops.push({ x, z, t: w.t || 0, k });
    if (drops.length > 14) drops.shift();
  };
  const X = (i) => SEA.c.x + (i - nx / 2 + 0.5) * s,
    Z = (j) => SEA.c.z + (j - nz / 2 + 0.5) * s,
    hz = -315.8;
  const height = (x, z, t, u) => {
    let h =
      Math.sin(x * 0.16 + t * 1.1) * 0.5 +
      Math.sin(z * 0.21 - t * 0.9) * 0.5 +
      Math.sin((x + z) * 0.09 + t * 0.6) * 0.5;
    const d = Math.hypot(x, z - hz),
      e = seg(u, 0.1, 0.62);
    if (e > 0) {
      const f = e * 62;
      h += Math.exp(-Math.pow((d - f) / 5.5, 2)) * 6.5 * (1 - e) - Math.exp((-d * d) / 30) * 4 * Math.max(0, 1 - e * 4);
    }
    for (const p of drops) {
      const q = t - p.t;
      if (q > 2.6) continue;
      const dd = Math.hypot(x - p.x, z - p.z),
        y = dd - q * 17;
      if (y < 9 && y > -9) h += Math.exp((-y * y) / 9) * 1.5 * p.k * (1 - q / 2.6);
    }
    return h;
  };
  w.ball = (u, t = 0) => {
    if (u < 0.1) {
      const k = seg(u, 0, 0.1);
      return V(0, mix(-117, SEA.y + 0.8, k * k * 0.4 + k * 0.6), hz);
    }
    const k = seg(u, 0.1, 0.34),
      hop = Math.sin(Math.min(1, k) * Math.PI) * 9 * (k < 1 ? 1 : 0),
      z = mix(hz, portrait ? -309 : -306, smooth(k));
    return V(0, SEA.y + 1.5 + hop + height(0, z, w.t || 0, u) * 0.8, z);
  };
  w.update = (u, t) => {
    w.t = t;
    const up = ease(u, 0.5, 0.7);
    for (let j = 0, i = 0; j < nz; j++)
      for (let k = 0; k < nx; k++, i++) {
        const x = X(k),
          z = Z(j),
          o = i * 16,
          h = height(x, z, t, u),
          l = mask[i] * up;
        arr[o + 12] = x;
        arr[o + 13] = SEA.y + h * (1 - l * 0.65) + l * 3.2;
        arr[o + 14] = z;
      }
    m.instanceMatrix.needsUpdate = true;
    if (Math.abs(up - last) > 0.004) {
      last = up;
      for (let i = 0; i < n; i++) {
        col.copy(base).lerp(a, shade[i] * 0.55);
        const z = Z((i / nx) | 0),
          x = X(i % nx);
        if (mask[i]) col.lerp(b, up);
        else col.lerp(w.bg, 0.88 * Math.max(smooth(seg(z, -318, -296)), smooth(seg(Math.abs(x), 52, 76))) * up);
        m.setColorAt(i, col);
      }
      m.instanceColor.needsUpdate = true;
    }
  };

  // The surface ripples wherever the cursor crosses it.
  const surface = new THREE.Plane(UP, -SEA.y),
    hit = V(0, 0, 0);
  let poked = 0;
  w.touch = ({ ray, moved, t }) => {
    if (moved && t - poked > 0.07 && ray.intersectPlane(surface, hit) && hit.distanceTo(ray.origin) < 150) {
      poked = t;
      w.poke(hit.x, hit.z, 0.8);
    }
  };
  return w;
}
