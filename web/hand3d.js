// 3D display hand with glossy nails for the home page.
//
// This is a stand-in model built from simple shapes, styled like a porcelain
// jewellery-display hand. To swap in a bought/scanned model later, replace
// buildHand() with a GLTFLoader load and keep the `nails` array pointing at the
// nail meshes so the design switcher keeps working.
//
// Build: `npm install && npm run build` (writes ../static/hand3d.js).

import {
  ACESFilmicToneMapping,
  AmbientLight,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  PMREMGenerator,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  SphereGeometry,
  TorusGeometry,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const DESIGNS = {
  champagne: { color: 0xd9b878, metalness: 1, roughness: 0.16, clearcoat: 1 },
  rouge: { color: 0x8e0f22, metalness: 0, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.03 },
  blush: { color: 0xdc8f8a, metalness: 0, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 },
  noir: { color: 0x0b0a0a, metalness: 0, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02 },
  pearl: { color: 0xf4ede4, metalness: 0.1, roughness: 0.18, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.5, iridescenceThicknessMinimum: 200, iridescenceThicknessMaximum: 600 },
};

function buildHand(nailMaterial) {
  const hand = new Group();
  const skin = new MeshPhysicalMaterial({
    color: 0xdcbca6,
    roughness: 0.5,
    sheen: 0.6,
    sheenColor: new Color(0xffe8d6),
    sheenRoughness: 0.5,
    clearcoat: 0.15,
  });
  const gold = new MeshPhysicalMaterial({ color: 0xc9a66b, metalness: 1, roughness: 0.22 });
  const nails = [];

  // Palm: a flattened ellipsoid.
  const palm = new Mesh(new SphereGeometry(1, 64, 48), skin);
  palm.scale.set(0.82, 1.05, 0.3);
  hand.add(palm);

  // Wrist and forearm, ending in a gold display collar.
  const arm = new Mesh(new CylinderGeometry(0.36, 0.4, 0.8, 64, 1, true), skin);
  arm.position.y = -1.2;
  hand.add(arm);
  const wristBlend = new Mesh(new SphereGeometry(1, 48, 32), skin);
  wristBlend.scale.set(0.5, 0.45, 0.28);
  wristBlend.position.y = -0.8;
  hand.add(wristBlend);
  const collar = new Mesh(new TorusGeometry(0.4, 0.035, 24, 96), gold);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -1.6;
  hand.add(collar);
  const cap = new Mesh(new CircleGeometry(0.4, 64), gold);
  cap.rotation.x = Math.PI / 2;
  cap.position.y = -1.6;
  hand.add(cap);

  // Fingers: [x, y, z-rotation (splay), segment lengths, radius]
  const fingers = [
    [-0.5, 0.82, 0.1, [0.6, 0.38, 0.3], 0.135],
    [-0.17, 0.92, 0.03, [0.66, 0.42, 0.32], 0.14],
    [0.17, 0.9, -0.04, [0.62, 0.4, 0.3], 0.134],
    [0.48, 0.76, -0.13, [0.48, 0.32, 0.26], 0.116],
  ];

  function finger(lengths, r, curl) {
    const root = new Group();
    let parent = root;
    lengths.forEach((len, i) => {
      const joint = new Group();
      joint.rotation.x = i === 0 ? curl * 0.5 : curl;
      parent.add(joint);
      const radius = r * (1 - i * 0.07);
      const seg = new Mesh(new CapsuleGeometry(radius, len, 12, 32), skin);
      seg.position.y = len / 2;
      joint.add(seg);
      if (i === lengths.length - 1) {
        // Almond nail: a thin ellipsoid on the back of the fingertip, running past the tip.
        const ry = len * 0.64 + 0.1;
        const nail = new Mesh(new SphereGeometry(1, 48, 32), nailMaterial);
        nail.scale.set(radius * 0.94, ry, radius * 0.34);
        nail.position.set(0, len + radius + 0.15 - ry, radius * 0.74);
        nail.rotation.x = -0.1;
        joint.add(nail);
        nails.push(nail);
      }
      const next = new Group();
      next.position.y = len;
      joint.add(next);
      parent = next;
    });
    return root;
  }

  for (const [x, y, splay, lengths, r] of fingers) {
    const f = finger(lengths, r, -0.14);
    f.position.set(x, y, 0);
    f.rotation.z = splay;
    hand.add(f);
  }

  // Thumb: angled out from the lower palm, turned so its nail faces forward.
  const thumb = finger([0.46, 0.36, 0.3], 0.15, -0.1);
  thumb.position.set(-0.66, -0.3, 0.05);
  thumb.rotation.set(0.15, -0.55, 0.85);
  hand.add(thumb);

  return { hand, nails };
}

export function mountHand(container, { onReady } = {}) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {
    return null; // No WebGL: the still fallback stays visible.
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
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

  const nailMaterial = new MeshPhysicalMaterial();
  const { hand, nails } = buildHand(nailMaterial);
  const pivot = new Group();
  hand.position.y = -0.35;
  hand.rotation.z = -0.12;
  pivot.add(hand);
  scene.add(pivot);

  const camera = new PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 0.25, 9.2);
  camera.lookAt(0, 0.2, 0);

  function setDesign(name) {
    const d = DESIGNS[name];
    if (!d) return;
    nailMaterial.setValues({
      metalness: 0, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05,
      iridescence: 0, iridescenceIOR: 1.3, iridescenceThicknessMinimum: 100, iridescenceThicknessMaximum: 400,
      ...d,
      color: new Color(d.color),
    });
    nailMaterial.needsUpdate = true;
  }
  setDesign('champagne');

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();

  // Drag to turn; otherwise it spins slowly on its own.
  let dragging = false;
  let lastX = 0;
  let velocity = 0;
  let idleSpin = reduceMotion ? 0 : 0.45; // radians per second
  const el = renderer.domElement;
  el.style.touchAction = 'pan-y';
  el.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    pivot.rotation.y += dx * 0.01;
    velocity = dx * 0.01;
  });
  const endDrag = () => { dragging = false; };
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);

  // Only render while on screen and the tab is visible.
  let visible = true;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(container);

  let last = performance.now();
  const start = last;
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!visible || document.hidden) return;
    if (!dragging) {
      velocity *= 0.92;
      pivot.rotation.y += idleSpin * dt + velocity;
    }
    pivot.position.y = reduceMotion ? 0 : Math.sin((now - start) / 1000 * 0.8) * 0.06;
    renderer.render(scene, camera);
  });

  renderer.render(scene, camera);
  onReady?.();
  return { setDesign, nails };
}
