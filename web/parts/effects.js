// Seasonal particles around the 3D display: snow, petals, leaves and more.
// The season picks one by name in content/seasons.toml (`effect = "..."`).

import { BufferAttribute, BufferGeometry, CanvasTexture, Color, Points, PointsMaterial, SRGBColorSpace } from 'three';

export const EFFECTS = {
  snow: { count: 160, size: 0.08, shape: 'dot', colors: ['#ffffff', '#f4f1ea'], speed: [0.15, 0.4], sway: 0.25, opacity: 0.85 },
  petals: { count: 80, size: 0.16, shape: 'petal', colors: ['#f7c6d4', '#f4a7bd', '#fde4ec', '#ffffff'], speed: [0.12, 0.3], sway: 0.6, opacity: 0.9 },
  leaves: { count: 60, size: 0.2, shape: 'leaf', colors: ['#d9622b', '#b8361c', '#e3a232', '#a8501f'], speed: [0.18, 0.38], sway: 0.7, opacity: 0.95 },
  sparkles: { count: 110, size: 0.12, shape: 'star', colors: ['#ffe9a8', '#ffffff', '#f5c46b'], speed: [-0.06, -0.18], sway: 0.15, opacity: 0.9 },
  hearts: { count: 55, size: 0.17, shape: 'heart', colors: ['#ff6b8f', '#d61f4b', '#ffc2d1'], speed: [-0.1, -0.24], sway: 0.35, opacity: 0.9 },
  embers: { count: 110, size: 0.09, shape: 'dot', colors: ['#ff8a00', '#ffb347', '#a46bff', '#8bff2a'], speed: [-0.1, -0.26], sway: 0.3, opacity: 0.9 },
};

const BOX = { x: 7, y: 6, z: 4, top: 3.2 };

function sprite(shape) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.translate(32, 32);
  g.fillStyle = '#ffffff';
  if (shape === 'dot') {
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(255,255,255,.6)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(-32, -32, 64, 64);
  } else if (shape === 'petal') {
    g.rotate(0.6);
    g.beginPath();
    g.ellipse(0, 0, 13, 24, 0, 0, Math.PI * 2);
    g.fill();
  } else if (shape === 'leaf') {
    g.rotate(-0.4);
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const rad = 26 * (0.6 + 0.4 * Math.abs(Math.cos(a * 2.5)));
      g.lineTo(Math.sin(a) * rad, -Math.cos(a) * rad);
    }
    g.fill();
  } else if (shape === 'star') {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rad = i % 2 ? 6 : 30;
      g.lineTo(Math.sin(a) * rad, -Math.cos(a) * rad);
    }
    g.fill();
  } else if (shape === 'heart') {
    g.beginPath();
    g.moveTo(0, 22);
    g.bezierCurveTo(-36, 0, -18, -28, 0, -10);
    g.bezierCurveTo(18, -28, 36, 0, 0, 22);
    g.fill();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export function makeEffect(name) {
  const fx = EFFECTS[name];
  if (!fx) return null;
  const pos = new Float32Array(fx.count * 3);
  const col = new Float32Array(fx.count * 3);
  const speed = new Float32Array(fx.count);
  const color = new Color();
  for (let i = 0; i < fx.count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * BOX.x;
    pos[i * 3 + 1] = BOX.top - Math.random() * BOX.y;
    pos[i * 3 + 2] = (Math.random() - 0.5) * BOX.z;
    speed[i] = fx.speed[0] + Math.random() * (fx.speed[1] - fx.speed[0]);
    color.set(fx.colors[i % fx.colors.length]);
    col.set([color.r, color.g, color.b], i * 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('color', new BufferAttribute(col, 3));
  const mat = new PointsMaterial({
    size: fx.size,
    map: sprite(fx.shape),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    opacity: fx.opacity,
  });
  const pts = new Points(geo, mat);
  pts.userData = { speed, sway: fx.sway };
  return pts;
}

export function updateEffect(pts, dt, t) {
  const pos = pts.geometry.attributes.position;
  const { speed, sway } = pts.userData;
  const bottom = BOX.top - BOX.y;
  for (let i = 0; i < speed.length; i++) {
    let y = pos.getY(i) - speed[i] * dt;
    if (y < bottom) y = BOX.top;
    if (y > BOX.top) y = bottom;
    pos.setY(i, y);
    pos.setX(i, pos.getX(i) + Math.sin(t * 0.8 + i) * sway * dt);
  }
  pos.needsUpdate = true;
}
