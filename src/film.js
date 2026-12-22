import Lenis from 'lenis';
import { THREE, V, clamp, ease, mix, portalUniforms } from './kit.js';
import { nameWorld } from './worlds/name.js';
import { macawWorld } from './worlds/macaw.js';
import { yardWorld } from './worlds/yard.js';
import { athenasWorld } from './worlds/athenas.js';
import { spiralWorld } from './worlds/spiral.js';
import { seaWorld } from './worlds/sea.js';
import { cameraScript } from './shots.js';
import { progressAt, scrollFor, crossed } from './timeline.js';
import { BEATS } from './beats.js';
import { sounds } from './sound.js';

const $ = (q) => document.querySelector(q),
  $$ = (q) => [...document.querySelectorAll(q)],
  root = document.documentElement;
const INK = '#20150a',
  WHITE = '#ffffff';
// Where the picture itself changes world, which is a touch before or after the section boundary.
const CUTS = [1.03, 1.9, 3.01, 4.03, 5.02],
  DARK_WORLDS = [2, 3, 5],
  OPENING = -1; // the tiled picture comes before the first world, so progress starts below zero

// One chrome ball exists in every world, wrapped in a live reflection of whichever world it is in.
function chromeBall(worlds, size) {
  const target = new THREE.WebGLCubeRenderTarget(size, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const eye = new THREE.CubeCamera(0.2, 170, target);
  eye.children.forEach((c) => c.layers.enable(1));
  const chrome = new THREE.MeshBasicMaterial({ envMap: target.texture, color: 0xffffff, fog: false });
  // Darken towards the rim and pull the colour back a little, the way polished steel does.
  chrome.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNn,vVv;')
      .replace(
        '#include <fog_vertex>',
        '#include <fog_vertex>\nvec4 q=modelViewMatrix*vec4(position,1.); vNn=normalize(normalMatrix*normal); vVv=normalize(-q.xyz);',
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNn,vVv;')
      .replace(
        '#include <opaque_fragment>',
        'float fr=pow(1.-max(dot(normalize(vNn),normalize(vVv)),0.),3.); float g=dot(outgoingLight,vec3(.3,.6,.1)); outgoingLight=mix(vec3(g),outgoingLight,.82); outgoingLight=(outgoingLight*1.02-.015)*mix(1.,.38,fr);\n#include <opaque_fragment>',
      );
  };
  const sphere = new THREE.SphereGeometry(1, 72, 52);
  const balls = worlds.map((w) => {
    const m = new THREE.Mesh(sphere, chrome);
    m.castShadow = true;
    w.scene.add(m);
    return m;
  });
  return { eye, balls };
}

async function roll() {
  const canvas = $('#film'),
    dialog = $('dialog');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  await document.fonts.load('900 40px Gabarito');
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const portrait = innerWidth / innerHeight < 0.9,
    calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // nothing moves until this visitor moves it
  const worlds = [
    nameWorld(renderer, portrait, calm),
    macawWorld(renderer),
    yardWorld(renderer),
    athenasWorld(renderer),
    spiralWorld(renderer),
    seaWorld(renderer, portrait),
  ];
  const count = worlds.length,
    { eye, balls } = chromeBall(worlds, portrait ? 192 : 320);
  const beyond = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  portalUniforms.tNext.value = beyond.texture;
  const cam = new THREE.PerspectiveCamera(40, 1, 0.08, 420),
    frustum = new THREE.Frustum(),
    view = new THREE.Matrix4(),
    aim = V(0, 0, 0),
    onScreen = V(0, 0, 0);
  const snd = sounds(window.__audio, () => labelSound());

  const sceneOf = (u) => Math.max(0, Math.min(count - 1, Math.floor(u)));
  const ballAt = (u) => {
    const i = sceneOf(u);
    return worlds[i].ball(Math.min(u - i, 1));
  };
  const shoot = cameraScript({ portrait, nameWidth: worlds[0].nameW, ballAt });

  // Size
  const sections = $$('main > section');
  let W = 0,
    H = 0,
    aspect = 1,
    quality = 1,
    spans = [];
  const measure = () => {
    const last = sections.length - 1;
    spans = sections.map((s, i) => [s.offsetTop, i < last ? s.offsetHeight : s.offsetHeight - innerHeight]);
  };
  const scrolled = () => progressAt(spans, scrollY) + OPENING,
    topOf = (u) => scrollFor(spans, u - OPENING);
  const resize = (force) => {
    measure();
    const w = innerWidth,
      h = canvas.clientHeight;
    // Phones fire resize as the address bar slides; the canvas has not changed then, so leave it alone.
    if (force !== true && w === W && h === H) return;
    W = w;
    H = h;
    aspect = W / H;
    const ratio = Math.min(devicePixelRatio || 1, portrait ? 1.6 : 1.5) * quality,
      pw = Math.round(W * ratio),
      ph = Math.round(H * ratio);
    renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false);
    beyond.setSize(pw, ph);
    portalUniforms.uRes.value.set(pw, ph);
  };
  resize(true);

  // Scroll, navigation and autoplay
  const now = { u: OPENING, t: 0 },
    lenis = new Lenis({ lerp: 0.075, wheelMultiplier: 0.9 }),
    glide = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const ride = $('#ride');
  let riding = false,
    pace = 0,
    still = 0,
    heading = 1,
    handOver = false,
    held = false; // a finger is on the screen
  const setRiding = (on) => {
    if (on !== riding) {
      riding = on;
      pace = 0;
      ride.textContent = on ? 'Pause' : now.u > count - 0.1 ? 'Replay' : 'Play';
    }
  };
  const takeOver = () => setRiding(false);
  const go = (u, duration = Math.min(5, 1.4 + Math.abs(u - now.u) * 1.1)) => {
    takeOver();
    lenis.scrollTo(topOf(u), { duration, easing: glide });
  };
  const jump = (u) => {
    now.u = u;
    lenis.scrollTo(topOf(u), { immediate: true, force: true });
  };

  const captions = $$('.cap').map((el) => ({
    el,
    a: +el.dataset.a,
    b: +el.dataset.b,
    shifts: el.dataset.side !== 'none',
    on: null,
  }));
  const events = new AbortController(),
    listen = (target, type, fn, options) => target.addEventListener(type, fn, { signal: events.signal, ...options });
  for (const a of $$('[data-go]'))
    listen(a, 'click', (e) => {
      e.preventDefault();
      go(+a.dataset.go);
    });
  listen(ride, 'click', () => {
    if (!riding && now.u > count - 0.1) jump(OPENING);
    setRiding(!riding);
  });
  const soundButton = $('#sound'),
    labelSound = () => {
      soundButton.textContent = snd.on ? 'Sound off' : 'Sound on';
    };
  // On the opening, pressing anywhere plays.
  listen($('#cover'), 'click', () => {
    if (!root.classList.contains('intro')) return;
    if (!snd.muted) snd.start(); // a film you press play on has sound
    labelSound();
    setRiding(true);
    paintIntro();
    if (document.activeElement === $('#play')) {
      $('#play').blur();
      handOver = true; // the button is gone, so Pause gets its focus once the menu appears
    }
  });
  // Scrolling or typing takes over from the film. A tap only makes the ball jump.
  for (const type of ['wheel', 'touchmove', 'keydown'])
    listen(
      window,
      type,
      (e) => {
        if (!e.target.closest?.('#ride, #play')) takeOver();
      },
      { passive: true },
    );
  for (const type of ['touchstart', 'touchend', 'touchcancel'])
    listen(window, type, (e) => (held = e.touches.length > 0), { passive: true });
  listen(soundButton, 'click', () => {
    snd.toggle();
    labelSound();
  });
  listen(document, 'visibilitychange', () => snd.hide(document.hidden));
  listen(window, 'resize', resize);
  listen(matchMedia('(max-aspect-ratio: 9/10)'), 'change', () => location.reload()); // the name is built differently for tall screens
  // Tabbing to a link that is off stage takes the film to its scene.
  for (const c of captions)
    listen(c.el, 'focusin', () => {
      if (!c.on) go(mix(c.a, Math.min(c.b, count), 0.45), 1.1);
    });

  // The visitor
  const ptr = { x: 0, y: 0, sx: 0, sy: 0, on: false, mouse: false, moved: false },
    ray = new THREE.Raycaster();
  let hopped = -9,
    landed = true;
  const track = (e) => {
    ptr.x = (e.clientX / W) * 2 - 1;
    ptr.y = 1 - (e.clientY / H) * 2;
    ptr.on = ptr.moved = true;
    ptr.mouse = e.pointerType === 'mouse';
  };
  listen(window, 'pointermove', track, { passive: true });
  listen(window, 'pointerdown', track, { passive: true });
  listen(document, 'pointerleave', () => {
    ptr.on = ptr.mouse = false;
  });
  listen(
    document,
    'click',
    (e) => {
      root.style.setProperty('--bx', (onScreen.x * 50 + 50).toFixed(1) + '%');
      root.style.setProperty('--by', (50 - onScreen.y * 50).toFixed(1) + '%');
      if (now.u >= 0 && !e.target.closest('a,button,dialog,.cap.on') && landed) {
        hopped = now.t;
        landed = false;
        snd.note(4);
      }
    },
    { capture: true },
  );

  // Page furniture that follows the film
  const paintIntro = () => {
    root.classList.toggle('intro', !riding && now.u < OPENING + 0.02);
    root.classList.toggle('sky', now.u < -0.16);
    if (handOver && now.u >= -0.16) {
      handOver = false;
      if (document.activeElement === document.body) ride.focus({ preventScroll: true });
    }
  };
  const marker = $('#marker'),
    stops = $$('.track a');
  let look = -1;
  const paintPage = (u) => {
    const l = CUTS.filter((x, i) => u >= x + (portrait && i === 1 ? 0.06 : 0)).length; // a tall screen sees past Macaw's monitor for longer
    if (l !== look) {
      look = l;
      const dark = DARK_WORLDS.includes(l),
        set = (k, v) => root.style.setProperty(k, v);
      set('--bg', '#' + worlds[l].bg.getHexString());
      set('--fg', dark ? WHITE : INK);
      set('--on', dark ? INK : WHITE);
      stops.forEach((s, i) => (i === l ? s.setAttribute('aria-current', 'true') : s.removeAttribute('aria-current')));
    }
    for (const c of captions) {
      const on = u >= c.a && u < c.b;
      if (on !== c.on) {
        c.on = on;
        c.el.classList.toggle('on', on);
      }
    }
    marker.style.transform = `translateY(${(Math.max(0, u) / count) * 100}%)`;
  };

  let shift = 0,
    shake = 0,
    rush = 0,
    lastU = 0,
    tick = 0;
  const place = (i, u, t, ball, target) => {
    const w = worlds[i],
      m = balls[i];
    w.update(u - i, t);
    m.position.copy(ball);
    m.scale.setScalar(w.ballSize?.(u - i) ?? 1);
    m.visible = !w.ballOn || w.ballOn(u - i);
    w.aim(aim.set(target[3], target[4], target[5]).lerp(ball, 0.5));
  };
  const reflect = (world, ball) => {
    const seen = balls.map((b) => b.visible);
    for (const b of balls) b.visible = false;
    if (world.portal) world.portal.visible = !world.feed;
    eye.position.copy(ball);
    eye.update(renderer, world.scene);
    if (world.portal) world.portal.visible = true;
    balls.forEach((b, i) => {
      b.visible = seen[i];
    });
  };

  const draw = (dt) => {
    const u = now.u,
      t = now.t,
      path = ballAt(u),
      shot = shoot(u, path),
      speed = Math.abs(u - lastU) / (dt || 0.016),
      scene = sceneOf(u);
    paintPage(u);
    tick++;
    for (const [, k, sound, take] of crossed(BEATS, lastU, u)) {
      shake = Math.min(1, shake + k * clamp(speed * 2.5));
      snd.hit(sound, speed, take);
    }
    snd.follow(u, speed, dt);
    lastU = u;
    shake = Math.max(0, shake - dt * 1.7);
    rush += (Math.min(9, speed * 10) - rush) * (1 - Math.exp(-dt * 5));

    // A click makes the ball hop.
    const ball = path.clone(),
      h = (t - hopped) / 0.62;
    if (h < 1) ball.y += Math.sin(h * Math.PI) * 2.6;
    else if (!landed) {
      landed = true;
      shake = Math.min(1, shake + 0.28);
      snd.tap();
      if (scene === 5) worlds[5].poke(ball.x, ball.z, 2.2);
    }

    // Camera: the script first, then your cursor leans it, speed widens it, impacts shake it, and it slides aside for the caption.
    ptr.sx += (ptr.x - ptr.sx) * 0.05;
    ptr.sy += (ptr.y - ptr.sy) * 0.05;
    const seam = Math.min(...[1, 2, 3, 4, 5].map((k) => Math.abs(u - k - 0.03))),
      lean = calm ? 0 : clamp(seam * 9) * 1.5,
      jolt = calm ? 0 : shake * shake * 0.55;
    cam.position.set(shot[0], shot[1], shot[2]);
    cam.lookAt(shot[3], shot[4], shot[5]);
    cam.translateX(ptr.sx * lean);
    cam.translateY(ptr.sy * lean * 0.6);
    cam.lookAt(shot[3], shot[4], shot[5]);
    cam.translateX(Math.sin(t * 61) * jolt);
    cam.translateY(Math.sin(t * 73 + 1) * jolt);
    cam.rotateZ(ptr.sx * -0.012 + Math.sin(t * 47) * jolt * 0.03);
    const half = Math.tan(((shot[6] + rush * clamp(seam * 9)) * Math.PI) / 360),
      across = half * 1.6 * mix(1, 0.6, clamp((1.25 - aspect) / 0.8));
    cam.fov = (Math.atan(Math.max(half, across / aspect)) * 360) / Math.PI;
    cam.aspect = aspect;
    let want = 0;
    for (const c of captions) if (c.shifts) want += clamp(Math.min((u - c.a + 0.03) / 0.05, (c.b + 0.02 - u) / 0.05));
    shift += (clamp(want) - shift) * (1 - Math.exp(-dt * 5));
    cam.setViewOffset(W, H, aspect > 1 ? -shift * W * 0.17 : 0, aspect > 1 ? 0 : shift * H * 0.17, W, H);
    cam.updateMatrixWorld();

    // The world on screen changes when the camera itself passes through the portal, not when the section does.
    let active = scene;
    const near = Math.round(u);
    if (near >= 1 && near < count && Math.abs(u - near) < 0.16)
      active = worlds[near - 1].portal.userData.behind(cam.position) ? near : near - 1;
    const here = worlds[active],
      there = worlds[active + 1];
    ray.setFromCamera(ptr, cam);
    place(active, u, t, ball, shot);
    if (scene !== active) place(scene, u, t, ball, shot);
    const holding = here.touch({
      ray: ray.ray,
      hit: (list) => ray.intersectObjects(list)[0]?.object,
      on: ptr.on,
      mouse: ptr.mouse,
      moved: ptr.moved,
      t,
      dt,
      u: u - active,
      cam,
      note: snd.note,
    });
    ptr.moved = false;
    root.classList.toggle('you', holding === true);

    if (quality === 1 || tick % 2) reflect(worlds[scene], ball);
    view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(view);
    const open = here.portal && (!here.portal.userData.open || here.portal.userData.open());
    if (there && open && frustum.intersectsObject(here.portal)) {
      // Draw the next world from this exact camera. Its own portal gets a flat colour, since it cannot sample the target it is drawn into.
      if (scene === active) place(active + 1, u, t, ball, shot);
      if (there.feed) {
        renderer.shadowMap.needsUpdate = true;
        there.feed(renderer, u - active - 1);
      }
      portalUniforms.uFlat.value = 1;
      if (worlds[active + 2]) portalUniforms.uTint.value.copy(worlds[active + 2].bg);
      renderer.shadowMap.needsUpdate = true;
      renderer.setRenderTarget(beyond);
      renderer.render(there.scene, cam);
      renderer.setRenderTarget(null);
      portalUniforms.uFlat.value = 0;
    }
    if (here.feed) {
      renderer.shadowMap.needsUpdate = true;
      here.feed(renderer, u - active);
    }
    renderer.shadowMap.needsUpdate = true;
    renderer.render(here.scene, cam);
    onScreen.copy(ball).project(cam);
  };

  let running = true,
    before = performance.now(),
    slow = 0;
  const frame = (ms) => {
    if (!running) return;
    requestAnimationFrame(frame);
    const gap = ms - before,
      dt = Math.min(0.05, gap / 1000);
    before = ms;
    snd.duck(dialog.open);
    if (dialog.open && dialog.classList.contains('settled')) return; // nothing to see behind the demo
    now.t += dt;
    if (riding && !dialog.open) {
      pace += (1 - pace) * (1 - Math.exp(-dt * 2.5));
      // Linger where the camera lands, long enough to read the introduction.
      const linger = ease(now.u, -0.1, -0.03) * (1 - ease(now.u, 0.05, 0.1)),
        y = scrollY + Math.max(1, dt * H * 0.62 * pace * mix(1, 0.17, linger));
      lenis.scrollTo(y, { immediate: true });
      if (y >= root.scrollHeight - innerHeight - 2) setRiding(false);
    }
    lenis.raf(ms);
    const u = scrolled();
    // Touch scrolling arrives in steps, so ease towards it.
    now.u =
      matchMedia('(pointer: coarse)').matches && Math.abs(u - now.u) < 0.5
        ? now.u + (u - now.u) * (1 - Math.exp(-dt * 14))
        : u;
    // Nobody is left hanging halfway down: if scrolling stops during the fall, finish it.
    const moved = now.u - lastU;
    if (moved) heading = Math.sign(moved);
    still = moved || held || riding || dialog.open ? 0 : still + dt;
    if (still > 0.3 && now.u > OPENING + 0.01 && now.u < -0.01) {
      still = -9;
      go(heading > 0 ? 0 : OPENING, 1 + Math.abs((heading > 0 ? 0 : OPENING) - now.u) * 2.2);
    }
    // Drop the resolution if frames run slow. Resizing wipes the canvas, so it has to come before the draw.
    if (ms > 4000 && gap > 26 && gap < 200) {
      if (++slow > 50 && quality > 0.6) {
        quality *= 0.82;
        slow = 0;
        resize(true);
      }
    } else if (slow > 0) slow -= 0.4;
    paintIntro();
    draw(dt);
  };

  // If the GPU gives up, carry on as the plain page at the same place.
  listen(canvas, 'webglcontextlost', () => {
    running = false;
    snd.stop();
    events.abort();
    lenis.destroy();
    const id = sections[sceneOf(now.u) + 1].id;
    root.classList.remove('film', 'ready', 'you', 'intro');
    root.removeAttribute('style');
    document.getElementById(id).scrollIntoView();
  });

  // Compile every world up front so nothing hitches mid-shot.
  for (const w of worlds) {
    w.update(0.5, 0);
    renderer.shadowMap.needsUpdate = true;
    cam.position.set(0, 0, 30);
    renderer.setRenderTarget(beyond);
    renderer.render(w.scene, cam);
    renderer.setRenderTarget(null);
  }
  const link = $$('.track a').find((a) => location.hash && a.getAttribute('href') === location.hash);
  if (link) {
    jump(+link.dataset.go);
    // Safari scrolls to the section itself once the page has loaded, so go back to the right moment after that.
    if (document.readyState !== 'complete')
      listen(window, 'load', () => setTimeout(() => jump(+link.dataset.go)), { once: true });
  }
  now.u = lastU = scrolled();
  if (root.classList.contains('cued')) setRiding(true);
  if (window.__audio) snd.start(); // Play was pressed while this was loading
  labelSound();
  paintIntro();
  window.__film = { now, jump, worlds, snd };
  draw(0.016);
  root.classList.add('ready');
  requestAnimationFrame((ms) => {
    before = ms;
    frame(ms);
  });
}

roll().catch((error) => {
  console.error('The film could not start, showing the plain page.', error);
  document.documentElement.classList.remove('film', 'ready');
});
