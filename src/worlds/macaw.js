import {
  THREE,
  V,
  clamp,
  mix,
  seg,
  smooth,
  smoother,
  ease,
  paint,
  mesh,
  extrude,
  roundRect,
  word,
  world,
  label,
  portalUniforms,
} from '../kit.js';

const WHITE = 0xffffff,
  Q = new THREE.Quaternion();

// Macaw. Two named cursors, one ball, and a screen that shows this very room, live.
export function macawWorld(r) {
  const fy = -44,
    w = world(r, { bg: '#f2502c', floorY: fy }),
    white = paint(WHITE),
    dark = paint(0x2a0d06, { roughness: 0.3 });
  const frame = roundRect(27, 17.6, 1.5),
    hole = new THREE.Path();
  hole.setFromPoints(roundRect(24.6, 15.2, 0.7).getPoints(6).reverse());
  frame.holes.push(hole);
  w.scene.add(
    mesh(extrude(frame, 1.5, 0.16), white, 0, -33, -59.6),
    mesh(extrude(roundRect(4, 4, 0.3), 1), white, 0, -42.4, -60.6),
    mesh(new THREE.CylinderGeometry(5.6, 5.8, 0.6, 60), white, 0, fy + 0.3, -60.4),
  );
  const ov = document.createElement('canvas');
  ov.width = 1536;
  ov.height = 950;
  const bar = (people) => {
    const q = ov.getContext('2d');
    q.clearRect(0, 0, 1536, 950);
    q.textAlign = 'left';
    q.fillStyle = 'rgba(30,8,3,.82)';
    q.fillRect(0, 0, 1536, 74);
    q.fillStyle = '#fff';
    q.font = '700 38px Gabarito';
    q.textBaseline = 'middle';
    q.fillText('Macaw', 84, 40);
    q.textAlign = 'right';
    q.fillText(`Sharing with ${people} people`, 1500, 40);
    q.fillStyle = '#ff5b45';
    q.beginPath();
    q.arc(46, 38, 15, 0, 7);
    q.fill();
  };
  bar(2);
  const ovt = new THREE.CanvasTexture(ov);
  ovt.colorSpace = THREE.SRGBColorSpace;
  const feeds = [0, 1].map(() => new THREE.WebGLRenderTarget(768, 475, { type: THREE.HalfFloatType, samples: 2 })),
    fcam = new THREE.PerspectiveCamera(38, 24.4 / 15, 0.1, 200);
  let flip = 0;
  const sm = new THREE.ShaderMaterial({
    uniforms: {
      ...portalUniforms,
      tFeed: { value: null },
      tOver: { value: ovt },
      uOpen: { value: 0 },
      uC: { value: new THREE.Vector2(0.5, 0.5) },
    },
    vertexShader:
      'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform sampler2D tNext,tFeed,tOver; uniform vec2 uRes,uC; uniform float uOpen;
    void main(){ vec2 d=(v-uC)*vec2(1.62,1.); float r=length(d), R=uOpen*1.25, ring=smoothstep(.10,.0,abs(r-R))*step(.001,uOpen)*(1.-uOpen);
      vec2 f=v+normalize(d+1e-4)*ring*.05; vec3 c=texture2D(tFeed,f).rgb; vec4 o=texture2D(tOver,v); c=mix(c,o.rgb,o.a);
      c=mix(c,texture2D(tNext,gl_FragCoord.xy/uRes).rgb,smoothstep(R+.004,R-.004,r)*step(.001,uOpen)); c+=ring*.8; gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(24.8, 15.4), sm);
  screen.position.set(0, -33, -60);
  w.scene.add(screen);
  w.portal = screen;
  screen.userData.behind = (c) => c.z < -60;
  screen.userData.open = () => sm.uniforms.uOpen.value > 0;
  const title = word('Macaw', 6.4, 1.8, white, 0.01);
  title.position.set(0, -24.1, -60);
  w.scene.add(title);
  const tl = title.userData.letters;
  const arrow = new THREE.Shape(
    [
      [0, 0],
      [4.5, -2],
      [2.3, -2.6],
      [1.45, -4.75],
    ].map((a) => new THREE.Vector2(...a)),
  );
  const cursor = (name, c, ink) => {
    const g = new THREE.Group(),
      m = paint(c);
    g.add(mesh(extrude(arrow, 1, 0.2), m));
    const t = mesh(extrude(roundRect(5.4, 1.8, 0.9), 0.7, 0.12), m, 5.2, -4.6, 0);
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 1.35),
      new THREE.MeshBasicMaterial({ map: label(name, { color: ink }), transparent: true }),
    );
    p.position.set(5.2, -4.6, 0.4);
    g.add(t, p);
    w.scene.add(g);
    return g;
  };
  const A = cursor('Apollo', 0x2a63f0, '#fff'),
    B = cursor('Dana', 0xffc21a, '#20150a'),
    you = cursor('You', 0x20150a, '#fff');
  you.visible = false;
  const catchP = V(0, -32, -36),
    meet = V(5.5, -34.5, -46),
    push = V(0, -33, -58.6);
  const arc = (a, b, h, t) =>
    a
      .clone()
      .lerp(b, t)
      .add(V(0, Math.sin(t * Math.PI) * h, 0));
  w.ball = (u) => {
    if (u < 0.16) {
      const t = seg(u, 0, 0.16);
      return V(0, mix(-8, catchP.y, t * t * 0.6 + t * 0.4), -36);
    }
    if (u < 0.22) {
      const t = seg(u, 0.16, 0.22);
      return V(0, catchP.y - Math.sin(t * Math.PI) * 1.5, -36);
    }
    if (u < 0.45) return arc(catchP, meet, 2.4, smoother(seg(u, 0.22, 0.45)));
    if (u < 0.58)
      return meet
        .clone()
        .add(V(Math.sin(seg(u, 0.45, 0.58) * Math.PI * 3) * 0.35, Math.sin(seg(u, 0.45, 0.58) * Math.PI) * 0.5, 0));
    if (u < 0.84) return arc(meet, push, 3.4, smoother(seg(u, 0.58, 0.84)));
    // Ends exactly where Switchyard's track begins.
    return V(0, mix(-33, -35.16, seg(u, 0.92, 1) ** 2), mix(-58.6, -67.26, Math.pow(seg(u, 0.84, 1), 1.6)));
  };
  const off = V(0.62, -0.5, 0.75),
    vel = V(0, 0, 0);
  w.update = (u, t) => {
    const b = w.ball(u),
      n = w.ball(Math.min(0.999, u + 0.01));
    vel.subVectors(n, b);
    const awayA = V(-15, -26, -42),
      awayB = V(17, -28, -50),
      inA = ease(u, 0.02, 0.15),
      outA = ease(u, 0.56, 0.7),
      inB = ease(u, 0.3, 0.46),
      outB = ease(u, 0.85, 0.93),
      wait = V(0, -31.6, -36);
    A.position
      .copy(awayA)
      .lerp(u < 0.16 ? wait.clone().add(off) : b.clone().add(off), u < 0.16 ? inA : 1)
      .lerp(V(-13, -30, -52), outA);
    B.position
      .copy(awayB)
      .lerp(
        b
          .clone()
          .add(off)
          .add(V(0.2, 0.9, 0)),
        inB,
      )
      .lerp(V(12, -36, -50), outB);
    for (const [g, k] of [
      [A, 0],
      [B, 2],
    ]) {
      g.position.y += Math.sin(t * 1.6 + k) * 0.16;
      g.rotation.set(
        Math.sin(t * 1.1 + k) * 0.06 + clamp(vel.y * -0.25, -0.4, 0.4),
        clamp(vel.x * 0.6, -0.55, 0.55) + Math.sin(t * 0.9 + k) * 0.08,
        clamp(-vel.x * 0.35, -0.4, 0.4),
      );
    }
    tl.forEach((l, i) => {
      const k = smoother(seg(u, 0.06 + i * 0.025, 0.24 + i * 0.025));
      l.position.y = l.userData.home.y + (1 - k) * 16;
      l.rotation.x = (1 - k) * -2.4;
    });
    sm.uniforms.uOpen.value = smooth(seg(u, 0.845, 0.93));
  };
  w.feed = (renderer, u, ball) => {
    if (sm.uniforms.uOpen.value >= 1) return;
    const a = 0.75 + Math.sin(u * 2.4) * 0.35;
    fcam.position.set(Math.sin(a) * 27, -28, -50 + Math.cos(a) * 27);
    fcam.lookAt(1.5, -33.5, -54);
    sm.uniforms.tFeed.value = feeds[flip].texture;
    flip ^= 1;
    renderer.setRenderTarget(feeds[flip]);
    renderer.render(w.scene, fcam);
    renderer.setRenderTarget(null);
    sm.uniforms.tFeed.value = feeds[flip].texture;
  };

  // Your own pointer joins the session as a third named cursor, so the shared screen shows it too.
  const spot = V(0, 0, 0),
    was = V(0, 0, 0),
    tilt = new THREE.Euler();
  w.touch = ({ ray, mouse, u, cam, dt }) => {
    const here = mouse && u > 0.12 && u < 0.82;
    if (here !== you.visible) {
      you.visible = here;
      bar(here ? 3 : 2);
      ovt.needsUpdate = true;
      if (here) was.set(0, 0, 0);
    }
    if (!here) return false;
    const reach = cam.position.distanceTo(screen.position) * 0.46;
    spot.copy(ray.origin).addScaledVector(ray.direction, reach);
    const vx = clamp(((ray.direction.x - was.x) / (dt || 0.016)) * 0.22, -0.5, 0.5),
      vy = clamp(((ray.direction.y - was.y) / (dt || 0.016)) * 0.22, -0.5, 0.5);
    if (was.lengthSq()) {
      tilt.x += (-vy - tilt.x) * 0.18;
      tilt.y += (vx - tilt.y) * 0.18;
    }
    was.copy(ray.direction);
    you.position.copy(spot);
    you.quaternion.copy(cam.quaternion).multiply(Q.setFromEuler(tilt));
    you.scale.setScalar(reach / 40);
    return true;
  };
  return w;
}
