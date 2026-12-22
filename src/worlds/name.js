import * as C from 'cannon-es';
import { THREE, V, clamp, mix, seg, smooth, rng, paint, word, world } from '../kit.js';

const WHITE = 0xffffff,
  M = new THREE.Matrix4();

// The name, as bowling pins. The strike is simulated once, recorded, and scrubbed by the scroll.
const bounce = (x) => {
  const n = 7.5625,
    d = 2.75;
  return x < 1 / d
    ? n * x * x
    : x < 2 / d
      ? n * (x -= 1.5 / d) * x + 0.75
      : x < 2.5 / d
        ? n * (x -= 2.25 / d) * x + 0.9375
        : n * (x -= 2.625 / d) * x + 0.984375;
};

export function nameWorld(r, portrait) {
  const w = world(r, {
      bg: '#ffb20f',
      floorY: 0,
      hole: { x: 0, z: -36, r: 4.5 },
      sun: 2.35,
      amb: 0.72,
      floor: 0.84,
      env: 0.42,
    }),
    mat = paint(0xfffaf0, { roughness: 0.38 }),
    rows = portrait ? ['Abdur', 'rahman'] : ['Abdurrahman'];
  const all = [],
    size = portrait ? 6.6 : 6.1;
  let y = 0;
  for (const str of [...rows].reverse()) {
    const g = word(str, size, 1.7, mat, 0.035),
      k = g.userData.w;
    const base = Math.min(...g.userData.letters.map((l) => l.position.y - l.userData.h / 2));
    for (const l of g.userData.letters) {
      l.position.y += y - base;
      all.push(l);
    }
    y += Math.max(...g.userData.letters.map((l) => l.userData.h)) + 0.12;
    w.scene.add(g);
    w.nameW = Math.max(w.nameW || 0, k);
  }
  const cw = new C.World({ gravity: new C.Vec3(0, -21, 0) });
  cw.allowSleep = true;
  cw.defaultContactMaterial.friction = 0.35;
  cw.defaultContactMaterial.restitution = 0.32;
  cw.solver.iterations = 14;
  const ground = new C.Body({ mass: 0, shape: new C.Plane() });
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  cw.addBody(ground);
  const R = rng(41),
    bodies = all.map((l) => {
      const b = new C.Body({
        mass: 1,
        shape: new C.Box(new C.Vec3(l.userData.w / 2, l.userData.h / 2, 0.85)),
        position: new C.Vec3(l.position.x, l.position.y, 0),
        linearDamping: 0.05,
        angularDamping: 0.08,
      });
      cw.addBody(b);
      b.kick = {
        t: Math.hypot(l.position.x, l.position.y - 1) / 30,
        done: false,
        v: [
          l.position.x * 0.62 + (R() - 0.5) * 5,
          9 + R() * 8 - Math.abs(l.position.x) * 0.18,
          -(15 - Math.abs(l.position.x) * 0.72) - R() * 6,
        ],
        a: [-(R() * 7 + 2), (R() - 0.5) * 9, -Math.sign(l.position.x || 1) * (R() * 5 + 1)],
      };
      return b;
    });
  const N = 250,
    dt = 1 / 60,
    rec = new Float32Array(N * bodies.length * 7);
  for (let f = 0; f < N; f++) {
    bodies.forEach((b, i) => {
      const o = (f * bodies.length + i) * 7;
      rec.set(
        [b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w],
        o,
      );
    });
    for (const b of bodies) {
      if (!b.kick.done && f * dt >= b.kick.t) {
        b.kick.done = true;
        b.wakeUp();
        b.velocity.set(...b.kick.v);
        b.angularVelocity.set(...b.kick.a);
      }
      const dx = b.position.x,
        dz = b.position.z + 36,
        d = Math.hypot(dx, dz);
      if (d < 8.5 && b.position.y < 4) {
        const k = ((8.5 - d) * 4) / (d || 1);
        b.velocity.x += (dx || 1) * k * dt * 6;
        b.velocity.z += dz * k * dt * 6;
      }
    }
    if (f * dt < bodies.reduce((a, b) => Math.min(a, b.kick.t), 9)) continue;
    cw.step(dt / 2);
    cw.step(dt / 2);
  }
  const q0 = new THREE.Quaternion(),
    q1 = new THREE.Quaternion();
  const simAt = (u) =>
    u < 0.42
      ? 0
      : u < 0.5
        ? mix(0, 0.42, seg(u, 0.42, 0.5))
        : u < 0.74
          ? mix(0.42, 1.15, seg(u, 0.5, 0.74))
          : mix(1.15, 4.1, smooth(seg(u, 0.74, 0.97)));
  // dust kicked up along the lane
  const bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), paint(WHITE), 90),
    br = rng(9),
    bd = Array.from({ length: 90 }, () => [(br() - 0.5) * 20, br() * 16 + 4, -br() * 22 - 2, br() * 0.3]);
  bits.castShadow = true;
  w.scene.add(bits);
  w.update = (u) => {
    const s = simAt(u),
      f = Math.min(N - 1.001, s / dt),
      i0 = Math.floor(f),
      k = f - i0;
    all.forEach((l, i) => {
      const a = (i0 * all.length + i) * 7,
        b = a + all.length * 7;
      l.position.set(mix(rec[a], rec[b], k), mix(rec[a + 1], rec[b + 1], k), mix(rec[a + 2], rec[b + 2], k));
      q0.set(rec[a + 3], rec[a + 4], rec[a + 5], rec[a + 6]);
      q1.set(rec[b + 3], rec[b + 4], rec[b + 5], rec[b + 6]);
      l.quaternion.slerpQuaternions(q0, q1, k);
    });
    bd.forEach(([x, y, z, d], i) => {
      const t = Math.max(0, s - d),
        h = y * t - 10.5 * t * t;
      M.makeScale(1, 1, 1).setPosition(x * t, 1 + h, z * t);
      if (!s || h < -1) M.makeScale(0, 0, 0);
      bits.setMatrixAt(i, M);
    });
    bits.instanceMatrix.needsUpdate = true;
  };
  w.ball = (u) => {
    if (u < 0.42)
      return V(
        (portrait ? 1.4 : 4.6) * Math.pow(1 - seg(u, 0.02, 0.36), 2),
        1,
        mix(portrait ? 17 : 25, 1.6, Math.pow(seg(u, 0.02, 0.42), 1.7)),
      );
    if (u < 0.74) return V(0, 1, mix(1.6, -9, seg(u, 0.42, 0.74)));
    if (u < 0.92) return V(0, 1, mix(-9, -34, smooth(seg(u, 0.74, 0.92)) * 0.55 + seg(u, 0.74, 0.92) * 0.45));
    const t = seg(u, 0.92, 1);
    return V(0, 1 - 9 * t * t, mix(-34, -36, Math.min(1, t * 1.6)));
  };

  // Idle life: the letters drop in, hop under the cursor, and pass a wave along if nobody scrolls.
  const hops = new Map();
  let born = null,
    quiet = 0;
  w.touch = ({ hit, moved, t, u, note }) => {
    born ??= t;
    const e = t - born;
    w.lift = 0;
    if (u > 0.42) return;
    const fall = clamp((e - 0.35) / 1.35);
    w.lift = (1 - bounce(fall)) * 15;
    if (e < 2.4) {
      all.forEach((l, i) => {
        const k = clamp((e - 0.1 - i * 0.055) / 0.75),
          c = 1 - Math.pow(1 - k, 3);
        l.position.y += (1 - c) * 16 + Math.sin(k * Math.PI) * (1 - k) * 2.6;
        l.rotation.z = (1 - c) * 0.5 * (i % 2 ? 1 : -1);
      });
      quiet = t;
      return;
    }
    if (moved && u < 0.36) {
      quiet = t;
      const l = hit(all);
      if (l && !(t - hops.get(l) < 0.7)) {
        hops.set(l, t);
        note(all.indexOf(l));
      }
    }
    for (const [l, s] of hops) {
      const k = (t - s) / 0.7;
      if (k < 1) {
        l.position.y += Math.sin(k * Math.PI) * 2;
        l.rotation.y = smooth(k) * Math.PI * 2;
      }
    }
    if (u < 0.06 && t - quiet > 3)
      all.forEach((l, i) => {
        const k = (((t - quiet - 3) % 5) - i * 0.06) / 0.5;
        if (k > 0 && k < 1) l.position.y += Math.sin(k * Math.PI) * 1.1;
      });
  };
  return w;
}
