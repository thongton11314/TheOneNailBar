// Lash display: a closed eye on a porcelain-style cameo with a gold rim, so
// visitors can compare Classic, Hybrid and Volume lash sets. Brows sit above
// the lid to tie in brow waxing and tinting.

import {
  BufferAttribute,
  BufferGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';

// Base cameo and lid sizes (ellipsoid radii).
const BASE = new Vector3(1.55, 1.05, 0.42);
const LID_C = new Vector3(0.05, 0.02, 0.28);
const LID = new Vector3(0.8, 0.46, 0.36);

/** A tapered, curled hair of length 1 growing along +y and curling towards +z. */
function hairGeometry(r0, curl, seg = 10, radial = 5) {
  const pos = [];
  const idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const cy = t;
    const cz = curl * t * t;
    // Tangent (0, 1, 2 curl t); side axis x; the other axis is tangent x side.
    const tl = Math.hypot(1, 2 * curl * t);
    const ny = (-2 * curl * t) / tl;
    const nz = 1 / tl;
    const rad = r0 * (1 - t * 0.9);
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const c = Math.cos(a) * rad;
      const s = Math.sin(a) * rad;
      pos.push(c, cy + s * ny, cz + s * nz);
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      idx.push(a, a + radial, b, b, a + radial, b + radial);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Point on the front of an ellipsoid with centre c and radii r, at (x, y). */
function surface(x, y, c, r) {
  const u = (x - c.x) / r.x;
  const v = (y - c.y) / r.y;
  return c.z + r.z * Math.sqrt(Math.max(0, 1 - u * u - v * v));
}

function rng(seed) {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

const m = new Matrix4();
const q = new Quaternion();
const sc = new Vector3();
const xAxis = new Vector3();
const yAxis = new Vector3();
const zAxis = new Vector3();

/** Matrix placing a hair at `root`, growing along `dir`, curling towards `curlDir`. */
function place(root, dir, curlDir, len) {
  yAxis.copy(dir).normalize();
  zAxis.copy(curlDir).addScaledVector(yAxis, -curlDir.dot(yAxis)).normalize();
  xAxis.crossVectors(yAxis, zAxis);
  m.makeBasis(xAxis, yAxis, zAxis);
  q.setFromRotationMatrix(m);
  sc.setScalar(len);
  return new Matrix4().compose(root, q, sc);
}

// Lash line along the lower edge of the closed lid; u runs inner (-1) to outer (+1).
function lashRoot(u) {
  const a = Math.PI * 1.5 + u * 1.25;
  const x = LID_C.x + Math.cos(a) * LID.x * 0.86;
  const y = LID_C.y + Math.sin(a) * LID.y * 0.86;
  return new Vector3(x, y, surface(x, y, LID_C, LID) - 0.01);
}

function lashLength(u) {
  const t = (u + 1) / 2;
  let len = 0.27 + 0.27 * Math.pow(t, 1.2);
  if (t > 0.88) len *= 1 - (t - 0.88) * 1.6;
  return len;
}

function lashDir(u, spread = 0) {
  return new Vector3(0.38 * u + spread, -0.78, 0.5);
}
const CURL = new Vector3(0, 0.45, 1);

const STYLES = {
  // One lash per natural lash.
  classic: { positions: 46, fan: [0], r0: 0.045, jitter: 0.04 },
  // Classic lashes mixed with light fans, for texture.
  hybrid: { positions: 50, fan: [0, -0.16, 0.16], r0: 0.036, jitter: 0.18, spiky: true },
  // Fans of fine lashes on every natural lash.
  volume: { positions: 58, fan: [-0.3, -0.15, 0, 0.15, 0.3], r0: 0.028, jitter: 0.07 },
};

function buildSet(style, material) {
  const s = STYLES[style];
  const r = rng(style.length * 977 + 13);
  const mats = [];
  for (let i = 0; i < s.positions; i++) {
    const u = -1 + (2 * i) / (s.positions - 1);
    const root = lashRoot(u);
    s.fan.forEach((spread, k) => {
      if (s.spiky && k > 0 && i % 2) return; // hybrid: fans on every other lash
      let len = lashLength(u) * (1 + (r() - 0.5) * s.jitter * 2);
      if (s.spiky && k === 0 && i % 3 === 0) len *= 1.15;
      mats.push(place(root, lashDir(u, spread + (r() - 0.5) * 0.05), CURL, len));
    });
  }
  const mesh = new InstancedMesh(hairGeometry(s.r0, 0.38), material, mats.length);
  mats.forEach((mx, i) => mesh.setMatrixAt(i, mx));
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function buildBrow(material) {
  const r = rng(4242);
  const count = 260;
  const mesh = new InstancedMesh(hairGeometry(0.045, 0.12, 6, 4), material, count);
  for (let i = 0; i < count; i++) {
    const u = -1 + r() * 2; // inner (-1) to tail (+1)
    const x = u * 0.95 + 0.05;
    const centre = 0.5 + 0.16 * Math.exp(-(((u - 0.35) / 0.75) ** 2));
    const width = 0.13 * (1 - 0.65 * ((u + 1) / 2));
    const y = centre + (r() - 0.5) * width;
    const root = new Vector3(x, y, surface(x, y, new Vector3(0, 0, 0), BASE) - 0.004);
    // Inner hairs grow upwards, the rest sweep out towards the tail.
    const up = Math.max(0, -u) * 0.9;
    const dir = new Vector3(1 - up * 0.8, 0.3 + up, 0.15);
    const len = 0.13 + r() * 0.07;
    mesh.setMatrixAt(i, place(root, dir, new Vector3(0, 0, 1), len));
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

export function buildLashes(skin, gold) {
  const group = new Group();
  const base = new Mesh(new SphereGeometry(1, 96, 64), skin);
  base.scale.copy(BASE);
  group.add(base);
  // The lid is a shade deeper than the cameo so its shape reads on a phone.
  const lidSkin = skin.clone();
  lidSkin.color.multiplyScalar(0.9);
  const lid = new Mesh(new SphereGeometry(1, 96, 64), lidSkin);
  lid.scale.copy(LID);
  lid.position.copy(LID_C);
  group.add(lid);

  const rim = new Mesh(new TorusGeometry(1, 0.025, 24, 160), gold);
  rim.scale.set(BASE.x, BASE.y, 1);
  group.add(rim);

  const lashMat = new MeshPhysicalMaterial({ color: 0x0b0908, roughness: 0.35, clearcoat: 0.6 });
  const sets = {};
  for (const name of Object.keys(STYLES)) {
    sets[name] = buildSet(name, lashMat);
    sets[name].visible = name === 'classic';
    group.add(sets[name]);
  }
  group.add(buildBrow(new MeshPhysicalMaterial({ color: 0x3b2618, roughness: 0.6 })));

  function setStyle(name) {
    if (!sets[name]) return;
    for (const [k, mesh] of Object.entries(sets)) mesh.visible = k === name;
  }
  return { group, setStyle, styles: Object.keys(STYLES) };
}
