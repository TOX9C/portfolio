import {
  THREE,
  V,
  clamp,
  mix,
  seg,
  smooth,
  smoother,
  rng,
  paint,
  mesh,
  word,
  world,
  portalMaterial,
  label,
} from '../kit.js';

const WHITE = 0xffffff,
  UP = V(0, 1, 0),
  M = new THREE.Matrix4(),
  S1 = V(1, 1, 1);

// Switchyard. A marshalling yard where the ball always takes the lane whose ring has least time left.
export function yardWorld(r) {
  const fy = -44,
    w = world(r, { bg: '#2a63f0', floorY: fy, near: 50, far: 170 }),
    white = paint(WHITE, { roughness: 0.3 }),
    pts = [V(0, -33, -60), V(0, -35.4, -68), V(0, -39, -78), V(0, -40, -90), V(0, -40, -104)];
  const lane = (z0, z1, x0, x1) => {
    for (let i = 0; i <= 8; i++) pts.push(V(mix(x0, x1, smooth(i / 8)), -40, mix(z0, z1, i / 8)));
  };
  lane(-126, -144, 0, -7);
  lane(-170, -190, -7, 7);
  lane(-208, -224, 7, 0);
  pts.push(V(0, -40, -230));
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    pts.push(V(3.4 * smooth(i / 28), -30.5 - 9.5 * Math.cos(a), -238 - 9.5 * Math.sin(a)));
  }
  pts.push(V(3.2, -40, -246), V(1.2, -39.6, -256), V(0.2, -37.4, -266), V(0, -33.6, -274), V(0, -30, -280));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  curve.arcLengthDivisions = 1200;
  const n = 900,
    sp = curve.getSpacedPoints(n);
  const rails = (list, mat, close) => {
    const L = [],
      Rr = [];
    const ties = [];
    let acc = 0;
    for (let i = 0; i < list.length; i++) {
      const T = list[Math.min(list.length - 1, i + 1)]
          .clone()
          .sub(list[Math.max(0, i - 1)])
          .normalize(),
        X = V(1, 0, 0).addScaledVector(T, -T.x).normalize(),
        Nn = X.clone().cross(T).normalize(),
        c = list[i].clone().addScaledVector(Nn, -0.98);
      L.push(c.clone().addScaledVector(X, 0.62));
      Rr.push(c.clone().addScaledVector(X, -0.62));
      if (i) acc += list[i].distanceTo(list[i - 1]);
      if (acc > 1.9) {
        acc = 0;
        ties.push([
          c.clone().addScaledVector(Nn, -0.24),
          new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Nn, T.clone().negate())),
        ]);
      }
    }
    for (const a of [L, Rr])
      w.scene.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(a), a.length * (close || 1), 0.13, 7), mat));
    return ties;
  };
  let ties = rails(sp.slice(0, n + 1), white);
  const pale = paint(0x7fa3ff);
  for (const x of [-28, -21, -14, -7, 0, 7, 14, 21, 28])
    ties = ties.concat(
      rails([V(x, -40.02, -96), V(x, -40.02, -140), V(x, -40.02, -190), V(x, -40.02, -226)], pale, 12),
    );
  {
    const more = [];
    for (const x of [-28, -21, -14, -7, 0, 7, 14, 21, 28])
      for (let z = -97; z > -226; z -= 2) more.push([V(x, -41.24, z), new THREE.Quaternion()]);
    ties = ties.concat(more);
  }
  const tie = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 0.2, 0.42), paint(0x1b48bd), ties.length);
  ties.forEach(([p, q], i) => tie.setMatrixAt(i, M.compose(p, q, S1)));
  tie.receiveShadow = tie.castShadow = true;
  tie.frustumCulled = false;
  w.scene.add(tie);
  const title = word('Switchyard', 8.2, 2, white, 0.0);
  title.position.set(0, -31, -116);
  w.scene.add(title);
  const tl = title.userData.letters,
    half = title.userData.w / 2;
  const beam = mesh(new THREE.BoxGeometry(half * 2 + 3, 0.7, 1.6), white, 0, -31.4, -116);
  w.scene.add(beam);
  for (const s of [-1, 1]) w.scene.add(mesh(new THREE.BoxGeometry(0.8, 13, 1.4), white, s * (half + 1.2), -37.6, -116));
  // Quota rings: the arc is the time left before that account resets.
  const rings = [];
  const ringSet = (z, list, pick) =>
    list.forEach(([x, left, txt]) => {
      const c = new THREE.CatmullRomCurve3(
          Array.from({ length: 49 }, (_, i) => {
            const a = Math.PI / 2 - (i / 48) * Math.PI * 2;
            return V(Math.cos(a) * 3, Math.sin(a) * 3, 0);
          }),
        ),
        g = new THREE.Group(),
        geo = new THREE.TubeGeometry(c, 96, 0.26, 10),
        back = mesh(new THREE.TorusGeometry(3, 0.11, 8, 64), pale),
        front = mesh(geo, paint(x === pick ? 0xffc21a : WHITE));
      g.add(back, front);
      const s = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 1.4),
        new THREE.MeshBasicMaterial({ map: label(txt), transparent: true }),
      );
      s.position.set(0, 4.4, 0);
      g.add(s);
      g.position.set(x, -39.4, z);
      w.scene.add(g);
      rings.push({ x, z, left, pick: x === pick, front, g, geo, total: geo.index.count });
    });
  ringSet(
    -157,
    [
      [-7, 0.1, '4 min'],
      [0, 0.55, '2 h'],
      [7, 0.86, '5 h'],
    ],
    -7,
  );
  ringSet(
    -200,
    [
      [-7, 0.94, '5 h'],
      [0, 0.52, '2 h'],
      [7, 0.14, '9 min'],
    ],
    7,
  );
  const goal = mesh(new THREE.TorusGeometry(5.2, 0.5, 16, 90), paint(0xffc21a), 0, -30, -280.2);
  w.scene.add(goal);
  w.portal = new THREE.Mesh(new THREE.CircleGeometry(5.2, 80), portalMaterial());
  w.portal.position.set(0, -30, -280);
  w.portal.userData.behind = (c) => c.z < -280;
  w.scene.add(w.portal);
  const traffic = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 20, 14),
    paint(0x1a3fb0, { roughness: 0.2, clearcoat: 1 }),
    120,
  );
  traffic.castShadow = true;
  traffic.frustumCulled = false;
  w.scene.add(traffic);
  const tr = rng(5),
    tx = [-28, -21, -14, 14, 21, 28],
    td = Array.from({ length: 120 }, (_, i) => ({
      x: tx[i % 6],
      z: tr() * 130,
      hop: 0,
      v: [9, -7, 12, -11, 8, -9][i % 6],
    }));
  const map = [
    [0, 0.026],
    [0.1, 0.07],
    [0.21, 0.135],
    [0.32, 0.29],
    [0.42, 0.44],
    [0.56, 0.6],
    [0.66, 0.7],
    [0.8, 0.88],
    [0.97, 1],
  ];
  const at = (u) => {
    let i = 0;
    while (i < map.length - 2 && u > map[i + 1][0]) i++;
    const [a, p] = map[i],
      [b, q] = map[i + 1],
      t = clamp((u - a) / (b - a));
    const m0 = i ? (q - map[i - 1][1]) / (b - map[i - 1][0]) : (q - p) / (b - a),
      m1 = i < map.length - 2 ? (map[i + 2][1] - p) / (map[i + 2][0] - a) : (q - p) / (b - a),
      h = b - a,
      t2 = t * t,
      t3 = t2 * t;
    return clamp((2 * t3 - 3 * t2 + 1) * p + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * q + (t3 - t2) * h * m1);
  };
  w.ball = (u) => (u > 0.97 ? V(0, -30 + seg(u, 0.97, 1) * 0.5, -280 - seg(u, 0.97, 1) * 5) : curve.getPointAt(at(u)));
  w.update = (u, t) => {
    const b = w.ball(u);
    for (const q of rings) {
      const d = q.z - b.z;
      const passed = clamp((d - 0) / 9);
      let f = q.left * (1 - 0.5 * clamp(b.z - q.z > 0 ? 1 - (b.z - q.z) / 70 : 1));
      if (q.pick) f = passed > 0 ? mix(f, 1, smooth(passed)) : f;
      q.geo.setDrawRange(0, Math.floor((q.total * clamp(f, 0.03, 1)) / 6) * 6);
      const pulse = q.pick ? Math.exp(-Math.pow((d - 2) / 3.4, 2)) : 0;
      q.g.scale.setScalar(1 + pulse * 0.24);
      q.g.rotation.z = 0;
    }
    tl.forEach((l, i) => {
      const k = smoother(seg(u, -0.02 + i * 0.009, 0.08 + i * 0.009));
      l.position.y = l.userData.home.y + (1 - k) * -18;
      l.rotation.y = (1 - k) * 3;
    });
    goal.scale.setScalar(1 + Math.sin(t * 2.4) * 0.02);
    td.forEach((q, i) => {
      const z = (((q.z + q.v * t) % 130) + 130) % 130;
      const near = finger ? clamp(1 - Math.hypot(q.x - finger.x, -96.5 - z - finger.z) / 7) : 0;
      q.hop += (near - q.hop) * (near > q.hop ? 0.22 : 0.09);
      traffic.setMatrixAt(i, M.makeTranslation(q.x, -40 + Math.sin((q.hop * Math.PI) / 2) * 3.4, -96.5 - z));
    });
    traffic.instanceMatrix.needsUpdate = true;
  };

  // Waiting traffic hops out of the way of your cursor.
  let finger = null;
  const deck = new THREE.Plane(UP, 40),
    at3 = V(0, 0, 0);
  w.touch = ({ ray, on }) => {
    finger = on ? ray.intersectPlane(deck, at3) : null;
  };
  return w;
}
