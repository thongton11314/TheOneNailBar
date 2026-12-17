// The 3D display on the home page: one scene with the salon's three services.
// Three gold circles (Nails, Lashes, Waxing) orbit the centre piece; tapping
// one brings that service forward. Seasonal particles drift around it all.
//
// Pieces live in ./parts. Nail art patterns are in nail-art.js, and seasons
// pick designs and effects in content/seasons.toml.
//
// Build: `npm install && npm run build` (writes ../static/studio3d.js).

import {
  AmbientLight,
  Color,
  DirectionalLight,
  Group,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PMREMGenerator,
  PerspectiveCamera,
  Raycaster,
  SRGBColorSpace,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  CanvasTexture,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { nailTexture } from './nail-art.js';
import { buildHand } from './parts/hand.js';
import { buildLashes } from './parts/lashes.js';
import { buildWax } from './parts/wax.js';
import { buildRings, SERVICES } from './parts/rings.js';
import { makeEffect, updateEffect } from './parts/effects.js';

export function mountStudio(container, { labels = {}, service = 'nails', effect = null, onReady, onFocusChange, onService } = {}) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {
    return null; // No WebGL: the still fallback stays visible.
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.outputColorSpace = SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const key = new DirectionalLight(0xfff1dc, 2.2);
  key.position.set(3, 4, 5);
  scene.add(key);
  const rim = new DirectionalLight(0xe2c88f, 2.5);
  rim.position.set(-4, 2, -4);
  scene.add(rim);
  scene.add(new AmbientLight(0xffffff, 0.25));

  const skin = new MeshPhysicalMaterial({
    color: 0xb98d72, // neutral nude
    roughness: 0.5,
    sheen: 0.6,
    sheenColor: new Color(0xf3d5c0),
    sheenRoughness: 0.5,
    clearcoat: 0.15,
  });
  const gold = new MeshPhysicalMaterial({ color: 0xc9a66b, metalness: 1, roughness: 0.22 });

  // Centre pieces, each on its own turntable.
  const { hand, nails } = buildHand(skin, gold);
  hand.position.y = -0.35;
  hand.rotation.z = -0.12;
  const lashes = buildLashes(skin, gold);
  lashes.group.position.y = 0.2;
  const wax = buildWax(gold);
  wax.group.scale.setScalar(1.15);
  wax.group.position.y = 0.1;
  const pieces = {
    nails: { obj: hand, mode: 'spin', scale: 1 },
    lashes: { obj: lashes.group, mode: 'sway', scale: 1 },
    waxing: { obj: wax.group, mode: 'spin', scale: 1 },
  };
  for (const [id, p] of Object.entries(pieces)) {
    p.pivot = new Group();
    p.pivot.add(p.obj);
    p.size = id === service ? 1 : 0;
    p.pivot.scale.setScalar(p.size);
    p.pivot.visible = p.size > 0;
    scene.add(p.pivot);
  }
  pieces.waxing.pivot.rotation.x = 0.38; // tip the pot towards the camera so the wax shows
  let active = SERVICES.includes(service) ? service : 'nails';

  // Orbiting service circles.
  const { rings, activeGold } = buildRings(gold);
  const orbit = new Group();
  rings.forEach((r) => orbit.add(r));
  scene.add(orbit);
  const hitTargets = rings.map((r) => r.userData.hit);
  function markActiveRing() {
    rings.forEach((r) => {
      r.userData.band.material = r.userData.id === active ? activeGold : gold;
    });
  }
  markActiveRing();

  // Seasonal particles.
  let particles = null;
  function setEffect(name) {
    if (particles) {
      scene.remove(particles);
      particles.geometry.dispose();
      particles.material.map?.dispose();
      particles.material.dispose();
    }
    particles = name ? makeEffect(name) : null;
    if (particles) scene.add(particles);
  }
  setEffect(effect);

  const camera = new PerspectiveCamera(28, 1, 0.1, 60);
  const HOME_POS = new Vector3(0, 0.45, 11.4);
  const HOME_TARGET = new Vector3(0, 0.1, 0);
  const camPos = HOME_POS.clone();
  const camTarget = HOME_TARGET.clone();
  camera.position.copy(camPos);
  camera.lookAt(camTarget);

  // Nail art. Each nail keeps its own pattern so designs can be mixed.
  const textures = new Map();
  function setPattern(i, patternKey) {
    if (!nails[i] || !patternKey) return;
    if (!textures.has(patternKey)) {
      const tex = new CanvasTexture(nailTexture(patternKey));
      tex.colorSpace = SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      textures.set(patternKey, tex);
    }
    const nail = nails[i];
    nail.material.map = textures.get(patternKey);
    nail.material.color.set(0xffffff);
    nail.material.needsUpdate = true;
  }

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();

  // Focus on one finger: stop spinning, turn its nail to the camera and zoom in.
  let focused = null;
  let focusAngle = 0;
  const tmp = new Vector3();
  const normal = new Vector3();
  const handPivot = pieces.nails.pivot;
  function focusFinger(i) {
    focused = i === null || i === undefined || active !== 'nails' ? null : i;
    container.classList.toggle('zoomed', focused !== null);
    if (focused === null) return;
    const saved = handPivot.rotation.y;
    handPivot.rotation.y = 0;
    handPivot.updateMatrixWorld(true);
    normal.set(0, 0, 1).transformDirection(nails[focused].matrixWorld);
    handPivot.rotation.y = saved;
    focusAngle = -Math.atan2(normal.x, normal.z);
    const turn = Math.PI * 2;
    handPivot.rotation.y = ((handPivot.rotation.y % turn) + turn) % turn;
    let diff = focusAngle - handPivot.rotation.y;
    diff = ((((diff + Math.PI) % turn) + turn) % turn) - Math.PI;
    focusAngle = handPivot.rotation.y + diff;
  }

  function setService(id) {
    if (!SERVICES.includes(id) || id === active) return;
    if (focused !== null) {
      focused = null;
      container.classList.remove('zoomed');
      onFocusChange?.(null);
    }
    active = id;
    markActiveRing();
    pieces[id].pivot.rotation.y = pieces[id].mode === 'sway' ? 0 : pieces[id].pivot.rotation.y;
  }

  // Drag to turn; a quick tap picks a circle or a nail.
  let dragging = false;
  let lastX = 0;
  let downX = 0;
  let downY = 0;
  let velocity = 0;
  let swayOffset = 0;
  const idleSpin = reduceMotion ? 0 : 0.45;
  const el = renderer.domElement;
  el.style.touchAction = 'pan-y';
  const raycaster = new Raycaster();
  const pointer = new Vector2();
  el.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = downX = e.clientX;
    downY = e.clientY;
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    if (focused !== null && Math.abs(e.clientX - downX) > 8) {
      focused = null;
      container.classList.remove('zoomed');
      onFocusChange?.(null);
    }
    if (focused !== null) return;
    const p = pieces[active];
    if (p.mode === 'sway') {
      swayOffset = Math.max(-0.9, Math.min(0.9, swayOffset + dx * 0.01));
    } else {
      p.pivot.rotation.y += dx * 0.01;
      velocity = dx * 0.01;
    }
  });
  el.addEventListener('pointerup', (e) => {
    dragging = false;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
    const rect = el.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    if (focused === null) {
      const ring = raycaster.intersectObjects(hitTargets, false)[0];
      if (ring) {
        setService(ring.object.userData.id);
        onService?.(active);
        return;
      }
    }
    if (active !== 'nails') return;
    const hit = raycaster.intersectObjects(nails, false)[0];
    const i = hit ? nails.indexOf(hit.object) : null;
    if (i === focused) return;
    focusFinger(i);
    onFocusChange?.(focused);
  });
  el.addEventListener('pointercancel', () => {
    dragging = false;
  });

  // Labels (HTML buttons) follow their circles on screen.
  const proj = new Vector3();
  function placeLabels() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    rings.forEach((ring) => {
      const label = labels[ring.userData.id];
      if (!label) return;
      ring.getWorldPosition(proj);
      const depth = proj.z;
      proj.y -= 0.5;
      proj.project(camera);
      const x = (proj.x * 0.5 + 0.5) * w;
      const y = (-proj.y * 0.5 + 0.5) * h;
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, 0)`;
      // Labels of circles behind the centre piece fade so they don't cover it.
      label.style.opacity = String(Math.min(1, Math.max(0.18, 0.18 + ((depth + 1.6) / 1.6) * 0.82)));
    });
  }

  // Hold the circles still while a finger or mouse is over the display, so
  // they are easy to tap.
  let holdUntil = 0;
  const hold = () => { holdUntil = performance.now() + 2500; };
  const stageEl = container.parentElement ?? container;
  stageEl.addEventListener('pointerdown', hold);
  stageEl.addEventListener('pointermove', hold);

  // Only render while on screen and the tab is visible.
  let visible = true;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  }).observe(container);

  let orbitAngle = 0.35;
  let last = performance.now();
  const start = last;
  function frame() {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!visible || document.hidden) return;
    const t = (now - start) / 1000;
    const ease = 1 - Math.pow(0.002, dt);
    const grow = 1 - Math.pow(0.0005, dt);

    // Cross-fade the centre pieces by scale.
    for (const [id, p] of Object.entries(pieces)) {
      p.size += ((id === active ? 1 : 0) - p.size) * grow;
      if (Math.abs(p.size - (id === active ? 1 : 0)) < 0.001) p.size = id === active ? 1 : 0;
      p.pivot.visible = p.size > 0.002;
      p.pivot.scale.setScalar(Math.max(p.size, 0.0001));
    }

    const p = pieces[active];
    if (focused !== null) {
      velocity = 0;
      handPivot.rotation.y += (focusAngle - handPivot.rotation.y) * ease;
      handPivot.position.y += (0 - handPivot.position.y) * ease;
      handPivot.updateMatrixWorld(true);
      nails[focused].getWorldPosition(tmp);
      camTarget.lerp(tmp, ease);
      camPos.lerp(tmp.clone().add(new Vector3(0, -0.15, 3.4)), ease);
    } else {
      if (p.mode === 'sway') {
        if (!dragging) swayOffset *= 0.985;
        const target = (reduceMotion ? 0 : Math.sin(t * 0.55) * 0.42) + swayOffset;
        p.pivot.rotation.y += (target - p.pivot.rotation.y) * ease;
      } else if (!dragging) {
        velocity *= 0.92;
        p.pivot.rotation.y += (active === 'waxing' ? idleSpin * 0.5 : idleSpin) * dt + velocity;
      }
      p.pivot.position.y = reduceMotion ? 0 : Math.sin(t * 0.8) * 0.06;
      camTarget.lerp(HOME_TARGET, ease);
      camPos.lerp(HOME_POS, ease);
    }
    camera.position.copy(camPos);
    camera.lookAt(camTarget);

    // Circles orbit slowly on a tilted ring: lower in front, higher behind.
    if (!reduceMotion && !dragging && now > holdUntil) orbitAngle += dt * 0.22;
    rings.forEach((ring, i) => {
      const a = orbitAngle + (i * Math.PI * 2) / 3;
      const s = Math.sin(a);
      ring.position.set(Math.cos(a) * 2.05, -0.4 - s * 0.7, s * 1.6);
      ring.quaternion.copy(camera.quaternion);
      const target = ring.userData.id === active ? 1.18 : 1;
      ring.scale.setScalar(ring.scale.x + (target - ring.scale.x) * ease);
    });
    placeLabels();

    if (wax.group.parent && pieces.waxing.size > 0) wax.update(t);
    if (particles && !reduceMotion) updateEffect(particles, dt, t);
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(frame);
  frame();
  onReady?.();

  return {
    setPattern,
    focusFinger,
    setService,
    setLashStyle: lashes.setStyle,
    setEffect,
    nails,
  };
}
