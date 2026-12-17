// Waxing display: a gold wax warmer with warm honey wax and a dripping
// spatula. Classy rather than anatomical, so it suits a phone screen.

import {
  CapsuleGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';

export function buildWax(gold) {
  const group = new Group();

  // Pot: one lathe profile, outside wall, lip, then inside wall down to the wax.
  const profile = [
    [0, -0.6], [0.75, -0.6], [0.86, -0.53], [0.92, -0.32], [0.94, 0.22], [0.99, 0.3],
    [0.99, 0.36], [0.93, 0.39], [0.89, 0.32], [0.88, -0.2], [0, -0.2],
  ].map(([x, y]) => new Vector2(x, y));
  const pot = new Mesh(new LatheGeometry(profile, 96), gold);
  group.add(pot);

  // Black glass band with fine gold lines, like a heater's control panel.
  const noir = new MeshPhysicalMaterial({ color: 0x0d0b0a, roughness: 0.15, clearcoat: 1 });
  const band = new Mesh(new CylinderGeometry(0.938, 0.932, 0.2, 96, 1, true), noir);
  band.position.y = -0.12;
  group.add(band);
  for (const y of [-0.02, -0.22]) {
    const line = new Mesh(new TorusGeometry(0.938, 0.012, 8, 96), gold);
    line.rotation.x = Math.PI / 2;
    line.position.y = y;
    group.add(line);
  }
  const foot = new Mesh(new TorusGeometry(0.76, 0.045, 16, 96), gold);
  foot.rotation.x = Math.PI / 2;
  foot.position.y = -0.6;
  group.add(foot);

  // Warm wax: glossy amber surface with a slight glow.
  const waxMat = new MeshPhysicalMaterial({
    color: 0x9a4c06,
    emissive: 0x4a1d00,
    emissiveIntensity: 0.3,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
  });
  const surfaceY = 0.12;
  const wax = new Mesh(new CircleGeometry(0.885, 96), waxMat);
  wax.rotation.x = -Math.PI / 2;
  wax.position.y = surfaceY;
  group.add(wax);
  const swirl = new Mesh(new TorusGeometry(0.45, 0.025, 12, 96), waxMat);
  swirl.rotation.x = Math.PI / 2;
  swirl.position.y = surfaceY + 0.005;
  group.add(swirl);

  // Spatula leaning in the pot, its lower end coated in wax.
  const spatula = new Group();
  const wood = new MeshPhysicalMaterial({ color: 0xe1bf93, roughness: 0.55 });
  const stick = new Mesh(new CapsuleGeometry(0.1, 1.7, 8, 24), wood);
  stick.scale.z = 0.25;
  stick.position.y = 0.85;
  spatula.add(stick);
  const coat = new Mesh(new CapsuleGeometry(0.115, 0.55, 8, 24), waxMat);
  coat.scale.z = 0.38;
  coat.position.y = 0.3;
  spatula.add(coat);
  spatula.position.set(-0.25, surfaceY - 0.1, 0.05);
  spatula.rotation.z = -0.55;
  group.add(spatula);

  // Drip: forms under the spatula, stretches and falls into the pot.
  const dripStart = new Vector3(0.12, 0.44, 0.05);
  const drop = new Mesh(new SphereGeometry(0.06, 24, 16), waxMat);
  const thread = new Mesh(new CylinderGeometry(0.012, 0.03, 1, 12), waxMat);
  group.add(drop, thread);

  function update(t) {
    const cycle = (t % 2.6) / 2.6;
    let y;
    let s;
    if (cycle < 0.55) {
      // Swelling and stretching under the spatula.
      const k = cycle / 0.55;
      y = dripStart.y - 0.12 * k * k;
      s = 0.5 + 0.6 * k;
    } else {
      // Falling.
      const k = (cycle - 0.55) / 0.45;
      y = dripStart.y - 0.12 - (dripStart.y - 0.12 - surfaceY) * k * k;
      s = 1.1 - 0.5 * k;
    }
    drop.position.set(dripStart.x, y, dripStart.z);
    drop.scale.set(s * 0.9, s * 1.3, s * 0.9);
    const len = Math.max(0.001, dripStart.y - y);
    thread.visible = cycle < 0.62;
    thread.scale.set(1, len, 1);
    thread.position.set(dripStart.x, dripStart.y - len / 2, dripStart.z);
  }
  update(0);

  return { group, update };
}
