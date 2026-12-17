// 3D display hand with glossy nails for the home page.
//
// This is a stand-in model built from simple shapes, styled like a
// jewellery-display hand. Nail art is drawn in nail-art.js. To swap in a bought/scanned model later, replace
// buildHand() with a GLTFLoader load and keep the `nails` array pointing at the
// nail meshes so the design switcher keeps working.
//
// Build: `npm install && npm run build` (writes ../static/hand3d.js).

import {
  NeutralToneMapping,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  PMREMGenerator,
  Points,
  Raycaster,
  PointsMaterial,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { DESIGNS, nailTexture } from './nail-art.js';

export { DESIGNS };

function buildHand() {
  const hand = new Group();
  const skin = new MeshPhysicalMaterial({
    color: 0xb98d72, // neutral nude
    roughness: 0.5,
    sheen: 0.6,
    sheenColor: new Color(0xf3d5c0),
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
        const ry = len * 0.78 + 0.16;
        const nail = new Mesh(new SphereGeometry(1, 64, 48), new MeshPhysicalMaterial({ roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.06, envMapIntensity: 0.55 }));
        nail.scale.set(radius * 1.04, ry, radius * 0.36);
        nail.position.set(0, len + radius + 0.3 - ry, radius * 0.76);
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

// Gentle falling snow around the hand.
function makeSnow(count = 160) {
  const pos = new Float32Array(count * 3);
  const speed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 6;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 5;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 3;
    speed[i] = 0.15 + Math.random() * 0.25;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,250,240,.6)');
  grad.addColorStop(1, 'rgba(255,250,240,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new CanvasTexture(c);
  const mat = new PointsMaterial({ size: 0.07, map: tex, transparent: true, depthWrite: false, opacity: 0.85 });
  const pts = new Points(geo, mat);
  pts.userData.speed = speed;
  return pts;
}

function updateSnow(pts, dt) {
  const pos = pts.geometry.attributes.position;
  const speed = pts.userData.speed;
  const t = performance.now() / 1000;
  for (let i = 0; i < speed.length; i++) {
    let y = pos.getY(i) - speed[i] * dt;
    if (y < -2.5) y = 2.5;
    pos.setY(i, y);
    pos.setX(i, pos.getX(i) + Math.sin(t + i) * 0.002);
  }
  pos.needsUpdate = true;
}

export function mountHand(container, { onReady, onFocusChange } = {}) {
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

  const { hand, nails } = buildHand();
  const snow = makeSnow();
  scene.add(snow);
  const pivot = new Group();
  hand.position.y = -0.35;
  hand.rotation.z = -0.12;
  pivot.add(hand);
  scene.add(pivot);

  const camera = new PerspectiveCamera(28, 1, 0.1, 50);
  const HOME_POS = new Vector3(0, 0.5, 9);
  const HOME_TARGET = new Vector3(0, 0.4, 0);
  const camPos = HOME_POS.clone();
  const camTarget = HOME_TARGET.clone();
  camera.position.copy(camPos);
  camera.lookAt(camTarget);

  // Nail art. `fingerKeys` remembers the pattern on each nail so designs can be mixed.
  const textures = new Map();
  function applyPattern(i, key) {
    if (!textures.has(key)) {
      const tex = new CanvasTexture(nailTexture(key));
      tex.colorSpace = SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      textures.set(key, tex);
    }
    const nail = nails[i];
    nail.material.map = textures.get(key);
    nail.material.color.set(0xffffff);
    nail.material.needsUpdate = true;
  }
  /** Apply a design to every nail, or only to nail `finger` (0 index … 3 pinky, 4 thumb). */
  function setDesign(name, finger = null) {
    const design = DESIGNS[name];
    if (!design) return;
    nails.forEach((_, i) => {
      if (finger === null || finger === i) applyPattern(i, design[i % design.length]);
    });
  }
  setDesign(Object.keys(DESIGNS)[0]);

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();

  // Focus on one finger: stop spinning, turn its nail to face the camera and zoom in.
  let focused = null;
  let focusAngle = 0;
  const tmp = new Vector3();
  const normal = new Vector3();
  function focusFinger(i) {
    focused = i === null || i === undefined ? null : i;
    if (focused === null) return;
    // Work out which spin angle makes this nail face the camera.
    const saved = pivot.rotation.y;
    pivot.rotation.y = 0;
    pivot.updateMatrixWorld(true);
    normal.set(0, 0, 1).transformDirection(nails[focused].matrixWorld);
    pivot.rotation.y = saved;
    focusAngle = -Math.atan2(normal.x, normal.z);
    // Take the short way round from the current angle.
    const turn = Math.PI * 2;
    pivot.rotation.y = ((pivot.rotation.y % turn) + turn) % turn;
    let diff = focusAngle - pivot.rotation.y;
    diff = ((diff + Math.PI) % turn + turn) % turn - Math.PI;
    focusAngle = pivot.rotation.y + diff;
  }

  // Drag to turn; a quick tap on a nail selects that finger.
  let dragging = false;
  let lastX = 0;
  let downX = 0;
  let downY = 0;
  let velocity = 0;
  const idleSpin = reduceMotion ? 0 : 0.45; // radians per second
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
      focused = null; // dragging takes back control
      onFocusChange?.(null);
    }
    if (focused === null) {
      pivot.rotation.y += dx * 0.01;
      velocity = dx * 0.01;
    }
  });
  el.addEventListener('pointerup', (e) => {
    dragging = false;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
    const rect = el.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(nails, false)[0];
    const i = hit ? nails.indexOf(hit.object) : null;
    if (i === focused) return;
    focusFinger(i);
    onFocusChange?.(focused);
  });
  el.addEventListener('pointercancel', () => { dragging = false; });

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
    const ease = 1 - Math.pow(0.002, dt); // smooth, frame-rate independent
    if (focused !== null) {
      velocity = 0;
      pivot.rotation.y += (focusAngle - pivot.rotation.y) * ease;
      pivot.position.y += (0 - pivot.position.y) * ease;
      pivot.updateMatrixWorld(true);
      nails[focused].getWorldPosition(tmp);
      camTarget.lerp(tmp, ease);
      camPos.lerp(tmp.clone().add(new Vector3(0, -0.15, 3.4)), ease);
    } else {
      if (!dragging) {
        velocity *= 0.92;
        pivot.rotation.y += idleSpin * dt + velocity;
      }
      pivot.position.y = reduceMotion ? 0 : Math.sin((now - start) / 1000 * 0.8) * 0.06;
      camTarget.lerp(HOME_TARGET, ease);
      camPos.lerp(HOME_POS, ease);
    }
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
    if (!reduceMotion) updateSnow(snow, dt);
    renderer.render(scene, camera);
  });

  renderer.render(scene, camera);
  onReady?.();
  return { setDesign, focusFinger, nails };
}
