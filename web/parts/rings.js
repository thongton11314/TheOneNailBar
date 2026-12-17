// The three service circles that orbit the display: Nails, Lashes, Waxing.
// Each is a gold ring around a dark glass disc with a drawn emblem.

import { CanvasTexture, CircleGeometry, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, SRGBColorSpace, TorusGeometry } from 'three';

function emblem(id) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const bg = g.createRadialGradient(110, 100, 10, 128, 128, 128);
  bg.addColorStop(0, '#2a221c');
  bg.addColorStop(1, '#0d0b0a');
  g.fillStyle = bg;
  g.beginPath();
  g.arc(128, 128, 128, 0, Math.PI * 2);
  g.fill();
  const gold = g.createLinearGradient(60, 40, 200, 220);
  gold.addColorStop(0, '#f5e6bf');
  gold.addColorStop(0.5, '#c9a66b');
  gold.addColorStop(1, '#8d6b35');
  g.fillStyle = gold;
  g.strokeStyle = gold;
  g.lineCap = 'round';
  g.translate(128, 128);
  if (id === 'nails') {
    // Almond nail.
    g.beginPath();
    g.moveTo(-34, 60);
    g.bezierCurveTo(-46, 0, -30, -62, 0, -72);
    g.bezierCurveTo(30, -62, 46, 0, 34, 60);
    g.quadraticCurveTo(0, 74, -34, 60);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.beginPath();
    g.ellipse(-12, -20, 6, 26, 0.15, 0, Math.PI * 2);
    g.fill();
  } else if (id === 'lashes') {
    // Closed eye with lashes.
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(-70, -6);
    g.quadraticCurveTo(0, 46, 70, -6);
    g.stroke();
    g.lineWidth = 6;
    for (let k = 0; k < 7; k++) {
      const t = (k + 0.5) / 7;
      const x = -70 + t * 140;
      const y = -6 + 2 * t * (1 - t) * 52;
      g.beginPath();
      g.moveTo(x, y + 4);
      g.quadraticCurveTo(x + (t - 0.5) * 30, y + 34, x + (t - 0.5) * 50 + 6, y + 50);
      g.stroke();
    }
  } else {
    // Honey drop.
    g.beginPath();
    g.moveTo(0, -70);
    g.bezierCurveTo(20, -30, 50, 0, 50, 22);
    g.arc(0, 22, 50, 0, Math.PI);
    g.bezierCurveTo(-50, 0, -20, -30, 0, -70);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.beginPath();
    g.ellipse(-20, 20, 8, 18, 0.3, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export const SERVICES = ['nails', 'lashes', 'waxing'];

export function buildRings(gold) {
  const rings = SERVICES.map((id) => {
    const ring = new Group();
    ring.userData.id = id;
    const band = new Mesh(new TorusGeometry(0.34, 0.03, 16, 96), gold);
    const disc = new Mesh(new CircleGeometry(0.33, 64), new MeshBasicMaterial({ map: emblem(id), transparent: true, opacity: 0.92 }));
    disc.position.z = -0.005;
    // Invisible, slightly larger target so the circles are easy to tap.
    const hit = new Mesh(new CircleGeometry(0.5, 24), new MeshBasicMaterial({ visible: false }));
    hit.userData.id = id;
    ring.add(band, disc, hit);
    ring.userData.hit = hit;
    ring.userData.band = band;
    return ring;
  });
  const activeGold = new MeshPhysicalMaterial({ color: 0xf0d79c, metalness: 1, roughness: 0.12, emissive: 0x3a2a08 });
  return { rings, activeGold };
}
