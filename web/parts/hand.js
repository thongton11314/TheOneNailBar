// Display hand with glossy almond nails, built from simple shapes and styled
// like a jewellery-display hand. To use a bought or scanned model later,
// replace buildHand() with a GLTFLoader load and keep `nails` pointing at the
// nail meshes so the design picker keeps working.

import { CapsuleGeometry, CircleGeometry, CylinderGeometry, Group, Mesh, MeshPhysicalMaterial, SphereGeometry, TorusGeometry } from 'three';

export function buildHand(skin, gold) {
  const hand = new Group();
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
