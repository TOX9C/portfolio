import * as THREE from 'three';
import { Font } from 'three/examples/jsm/loaders/FontLoader.js';
import letters from './letters.json';
export { THREE };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const seg = (u, a, b) => clamp((u - a) / (b - a));
export const smooth = (t) => t * t * (3 - 2 * t);
export const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export const ease = (u, a, b) => smooth(seg(u, a, b));
export const outBack = (t) => {
  const c = 1.5;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
export const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const font = new Font(letters);

export const paint = (color, o = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.25, ...o });
export const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
};
export const extrude = (shape, depth, bevel = 0.08) =>
  new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel * 0.6,
    bevelSegments: 4,
    curveSegments: 10,
  }).translate(0, 0, bevel - depth / 2);
export const roundRect = (w, h, r) => {
  const s = new THREE.Shape(),
    x = -w / 2,
    y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
};

// One mesh per letter, each centred on its own middle so it can be thrown about.
export function word(str, size, depth, mat, track = 0) {
  const g = new THREE.Group(),
    out = [];
  let x = 0;
  for (const ch of str) {
    const adv = ((letters.glyphs[ch]?.ha || 500) / letters.resolution) * size;
    const shapes = font.generateShapes(ch, size);
    if (shapes.length) {
      const geo = extrude(shapes, depth, size * 0.022);
      geo.computeBoundingBox();
      const b = geo.boundingBox,
        c = b.getCenter(V(0, 0, 0));
      geo.translate(-c.x, -c.y, 0);
      const m = mesh(geo, mat, x + c.x, c.y, 0);
      m.userData = { w: b.max.x - b.min.x, h: b.max.y - b.min.y, home: m.position.clone() };
      g.add(m);
      out.push(m);
    }
    x += adv + track * size;
  }
  const w = x - track * size;
  for (const m of out) {
    m.position.x -= w / 2;
    m.userData.home.copy(m.position);
  }
  g.userData = { w, letters: out };
  return g;
}

// A world: one colour, its own light, fog and studio reflections.
export function world(
  renderer,
  {
    bg,
    floorY = null,
    hole = null,
    floorSize = 1600,
    near = 60,
    far = 210,
    sun = 2.1,
    amb = 0.95,
    floor = 0.92,
    env = 0.5,
  },
) {
  const scene = new THREE.Scene(),
    c = new THREE.Color(bg);
  scene.background = c;
  scene.fog = new THREE.Fog(c, near, far);
  const s = new THREE.Scene(),
    dome = new THREE.Mesh(
      new THREE.SphereGeometry(50, 24, 16),
      new THREE.MeshBasicMaterial({ color: c.clone().lerp(new THREE.Color(0xffffff), 0.28), side: THREE.BackSide }),
    );
  s.add(dome);
  const lamp = (w, h, x, y, z, k) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
    return m;
  };
  lamp(34, 18, -10, 32, 16, 7);
  lamp(10, 36, 34, 8, 10, 3.2);
  lamp(8, 30, -36, 4, -8, 2);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(s, 0.02).texture;
  scene.environmentIntensity = env;
  pm.dispose();
  const hemi = new THREE.HemisphereLight(0xffffff, c, amb);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff3e0, sun);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 4;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.04;
  scene.add(key, key.target);
  const L = 34;
  Object.assign(key.shadow.camera, { left: -L, right: L, top: L, bottom: -L, near: 1, far: 150 });
  // Panels only the chrome ball can see, so it always looks lit in a studio.
  const studio = new THREE.Group();
  const panel = (w, h, x, y, z, k) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), fog: false, side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    m.layers.set(1);
    studio.add(m);
  };
  panel(26, 10, -8, 24, 14, 3.4);
  panel(5, 24, 26, 8, 12, 2.2);
  panel(3, 20, -26, 6, 4, 1.7);
  panel(14, 3, 4, 20, -20, 2.2);
  {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(34, 34, 22, 48, 1, true),
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        vertexShader:
          'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:
          'varying vec2 v; void main(){ float a=smoothstep(.0,.42,v.y)*smoothstep(1.,.46,v.y); gl_FragColor=vec4(vec3(.012),a*.86); }',
      }),
    );
    band.position.y = 1;
    band.layers.set(1);
    studio.add(band);
  }
  scene.add(studio);
  let portal = null;
  if (floorY !== null) {
    const f = new THREE.Shape(),
      q = floorSize / 2;
    f.moveTo(-q, -q);
    f.lineTo(q, -q);
    f.lineTo(q, q);
    f.lineTo(-q, q);
    f.closePath();
    if (hole) {
      const h = new THREE.Path();
      h.absarc(hole.x, -hole.z, hole.r, 0, Math.PI * 2, true);
      f.holes.push(h);
    }
    const fl = new THREE.Mesh(
      new THREE.ShapeGeometry(f, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(floor), roughness: 0.62, metalness: 0 }),
    );
    fl.position.y = floorY;
    fl.receiveShadow = true;
    scene.add(fl);
    if (hole) {
      const wall = new THREE.Mesh(
        new THREE.CylinderGeometry(hole.r, hole.r, 1.4, 72, 1, true),
        new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(0.78), side: THREE.BackSide, roughness: 0.6 }),
      );
      wall.position.set(hole.x, floorY - 0.7, hole.z);
      scene.add(wall);
      portal = new THREE.Mesh(new THREE.CircleGeometry(hole.r, 72).rotateX(-Math.PI / 2), portalMaterial());
      portal.position.set(hole.x, floorY - 1.4, hole.z);
      portal.userData.behind = (cam) => cam.y < floorY - 1.4;
      scene.add(portal);
    }
  }
  return {
    scene,
    key,
    studio,
    portal,
    bg: c,
    aim(p) {
      key.target.position.copy(p);
      key.position.set(p.x - 22, p.y + 46, p.z + 26);
      studio.position.copy(p);
    },
  };
}

// Shows the next world exactly where it really is: sampled by screen position, not by surface.
export const portalUniforms = {
  tNext: { value: null },
  uRes: { value: new THREE.Vector2() },
  uFlat: { value: 0 },
  uTint: { value: new THREE.Color() },
};
export const portalMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: portalUniforms,
    vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:
      'uniform sampler2D tNext; uniform vec2 uRes; uniform float uFlat; uniform vec3 uTint; void main(){ gl_FragColor=vec4(mix(texture2D(tNext,gl_FragCoord.xy/uRes).rgb,uTint,uFlat),1.);\n#include <colorspace_fragment>\n}',
  });

export const label = (text, { w = 512, h = 128, font = '800 84px Gabarito', color = '#fff' } = {}) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const q = c.getContext('2d');
  q.font = font;
  q.fillStyle = color;
  q.textAlign = 'center';
  q.textBaseline = 'middle';
  q.fillText(text, w / 2, h * 0.54);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
