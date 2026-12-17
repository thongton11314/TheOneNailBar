// Nail art for the 3D hand, drawn on a canvas and wrapped onto each nail.
//
// Texture layout (512 x 256): the visible front of the nail is x 0..256,
// centred on x = 128. The nail tip is at the top (y = 0), the cuticle at the
// bottom. Vertical pixels cover about 2.4x more nail than horizontal ones, so
// round motifs are drawn through `motif()`, which squashes them back.
//
// A design lists one pattern per nail, in the order: index, middle, ring,
// pinky, thumb. Patterns can take an argument after a colon, like "bulb:red".
// Design ids must match `[[nail_designs]]` in content/salon.toml.

export const DESIGNS = {
  'holiday-mix': ['candy', 'plaid:green', 'snowflake', 'french:green', 'peppermint'],
  'christmas-lights': ['bulb:#d81f2c', 'bulb:#1e9e45', 'bulb:#1f4fd1', 'bulb:#f2c318', 'bulb:#d81f2c'],
  'peppermint-snow': ['peppermint', 'snowflake', 'candy', 'snowflake', 'peppermint'],
  'plaid-sparkle': ['plaid:red', 'rhinestones', 'plaid:green', 'french:green', 'rhinestones'],
  'mint-gold': ['mint', 'mint', 'mint', 'mint', 'mint'],
  'dia-de-muertos': ['vine', 'skull', 'vine', 'blackfrench', 'skull'],
  halloween: ['ghostface', 'web:#c8f000', 'slime', 'web:#f6a77f', 'spooky-glitter'],
  'blossom-gold': ['blossom', 'crackle', 'studs', 'blossom', 'crackle'],
};

const W = 512;
const H = 256;
const CX = 128;
const NUDE = '#f1cbb8';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function fill(g, color) {
  g.fillStyle = color;
  g.fillRect(0, 0, W, H);
}

/** Draw a round motif centred at (cx, cy) without vertical stretching. */
function motif(g, cx, cy, draw) {
  g.save();
  g.translate(cx, cy);
  g.scale(1, 1 / 2.4);
  draw();
  g.restore();
}

function glitter(g, r, colors, count, y0 = 0, y1 = H, size = 2.2) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[Math.floor(r() * colors.length)];
    const x = r() * W;
    const y = y0 + r() * (y1 - y0);
    g.beginPath();
    g.ellipse(x, y, size * (0.5 + r()), (size * (0.5 + r())) / 2.4, 0, 0, Math.PI * 2);
    g.fill();
  }
}

/** Tip band whose lower edge is a smile curve, from the nail tip down to `depth`. */
function tipPath(g, depth, curve = 18) {
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(W, 0);
  g.lineTo(W, depth);
  g.lineTo(256, depth);
  g.quadraticCurveTo(CX, depth + curve * 2, 0, depth);
  g.closePath();
}

function snowflakeShape(g, size, color, width) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  for (let k = 0; k < 6; k++) {
    g.save();
    g.rotate((k * Math.PI) / 3);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -size);
    for (const t of [0.45, 0.72]) {
      g.moveTo(0, -size * t);
      g.lineTo(size * 0.22, -size * (t + 0.18));
      g.moveTo(0, -size * t);
      g.lineTo(-size * 0.22, -size * (t + 0.18));
    }
    g.stroke();
    g.restore();
  }
}

function web(g, color) {
  g.strokeStyle = color;
  g.lineWidth = 3;
  const ox = 20;
  const oy = 0;
  const spokes = 7;
  for (let k = 0; k <= spokes; k++) {
    const a = (k / spokes) * (Math.PI / 2) + 0.05;
    g.beginPath();
    g.moveTo(ox, oy);
    g.lineTo(ox + Math.cos(a) * 400, oy + Math.sin(a) * 400);
    g.stroke();
  }
  for (const rad of [50, 100, 150, 210, 270]) {
    g.beginPath();
    for (let k = 0; k <= spokes; k++) {
      const a = (k / spokes) * (Math.PI / 2) + 0.05;
      const x = ox + Math.cos(a) * rad;
      const y = oy + Math.sin(a) * rad;
      if (k === 0) g.moveTo(x, y);
      else {
        const pa = ((k - 0.5) / spokes) * (Math.PI / 2) + 0.05;
        g.quadraticCurveTo(ox + Math.cos(pa) * rad * 0.88, oy + Math.sin(pa) * rad * 0.88, x, y);
      }
    }
    g.stroke();
  }
}

const PATTERNS = {
  candy(g) {
    fill(g, '#fbf7f2');
    g.save();
    g.rotate(-0.5);
    g.fillStyle = '#c8102e';
    for (let x = -400; x < 800; x += 56) g.fillRect(x, -200, 24, 900);
    g.fillStyle = 'rgba(200,16,46,.35)';
    for (let x = -372; x < 800; x += 56) g.fillRect(x, -200, 6, 900);
    g.restore();
  },

  peppermint(g) {
    fill(g, NUDE);
    tipPath(g, 70);
    g.fillStyle = '#fbf7f2';
    g.fill();
    motif(g, CX, 150, () => {
      g.fillStyle = '#fbf7f2';
      g.beginPath();
      g.arc(0, 0, 70, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#c8102e';
      for (let k = 0; k < 8; k++) {
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, 66, (k * Math.PI) / 4, (k * Math.PI) / 4 + Math.PI / 8);
        g.closePath();
        g.fill();
      }
      g.strokeStyle = 'rgba(0,0,0,.12)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, 0, 70, 0, Math.PI * 2);
      g.stroke();
    });
  },

  plaid(g, r, color = 'green') {
    const ink = color === 'red' ? '#b3122b' : '#1d5a36';
    const thin = color === 'red' ? '#e9a1a8' : '#8fbf8f';
    fill(g, '#f6e9df');
    g.globalAlpha = 0.9;
    g.fillStyle = ink;
    for (const x of [60, 196]) g.fillRect(x, 0, 18, H);
    for (const y of [70, 180]) g.fillRect(0, y, W, 8);
    g.fillStyle = thin;
    for (const x of [100, 156]) g.fillRect(x, 0, 6, H);
    for (const y of [120]) g.fillRect(0, y, W, 3);
    g.globalAlpha = 1;
    g.fillStyle = '#d4af6a';
    for (const x of [86, 128]) g.fillRect(x, 0, 3, H);
  },

  snowflake(g) {
    fill(g, '#c8102e');
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, 'rgba(255,255,255,.08)');
    grd.addColorStop(1, 'rgba(0,0,0,.12)');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    motif(g, CX, 120, () => snowflakeShape(g, 62, '#ffffff', 5));
    motif(g, 60, 40, () => snowflakeShape(g, 22, 'rgba(255,255,255,.85)', 3));
    motif(g, 200, 215, () => snowflakeShape(g, 24, 'rgba(255,255,255,.85)', 3));
  },

  french(g, r, color = 'green') {
    fill(g, NUDE);
    tipPath(g, 85);
    g.fillStyle = color === 'red' ? '#9e1022' : '#0f4a2c';
    g.fill();
    g.save();
    tipPath(g, 85);
    g.clip();
    glitter(g, r, ['#e9cf8a', '#fff3c4', '#c9a24f', '#2f8f5b'], 900, 0, 130, 2.4);
    g.restore();
  },

  rhinestones(g, r) {
    fill(g, NUDE);
    const colors = ['#d4af37', '#c8102e', '#1e7a46', '#fff6d8'];
    for (let i = 0; i < 70; i++) {
      const x = 20 + r() * 216;
      const y = 10 + r() * 230;
      const rad = 5 + r() * 7;
      motif(g, x, y, () => {
        const c = colors[Math.floor(r() * colors.length)];
        const grd = g.createRadialGradient(-rad * 0.3, -rad * 0.3, 1, 0, 0, rad);
        grd.addColorStop(0, '#ffffff');
        grd.addColorStop(0.35, c);
        grd.addColorStop(1, 'rgba(0,0,0,.6)');
        g.fillStyle = grd;
        g.beginPath();
        g.arc(0, 0, rad, 0, Math.PI * 2);
        g.fill();
      });
    }
  },

  bulb(g, r, color = '#d81f2c') {
    fill(g, '#f3d9cb');
    // Bulb body pointing to the tip, socket near the cuticle.
    g.save();
    g.translate(CX, 0);
    g.beginPath();
    g.moveTo(-36, 190);
    g.bezierCurveTo(-90, 120, -60, 20, 0, 12);
    g.bezierCurveTo(60, 20, 90, 120, 36, 190);
    g.closePath();
    const grd = g.createLinearGradient(-60, 0, 60, 0);
    grd.addColorStop(0, color);
    grd.addColorStop(0.35, '#ffffff');
    grd.addColorStop(0.5, color);
    grd.addColorStop(1, color);
    g.fillStyle = grd;
    g.globalAlpha = 0.95;
    g.fill();
    g.globalAlpha = 1;
    g.lineWidth = 6;
    g.strokeStyle = '#111';
    g.stroke();
    // Socket
    g.fillStyle = '#f3d9cb';
    g.fillRect(-36, 190, 72, 40);
    g.strokeRect(-36, 190, 72, 40);
    g.lineWidth = 3;
    for (const y of [203, 216]) {
      g.beginPath();
      g.moveTo(-36, y);
      g.lineTo(36, y);
      g.stroke();
    }
    g.restore();
    glitter(g, r, ['rgba(255,255,255,.7)'], 120, 20, 180, 1.6);
  },

  mint(g, r) {
    fill(g, NUDE);
    tipPath(g, 110, 26);
    g.fillStyle = '#4fbf98';
    g.fill();
    g.save();
    tipPath(g, 110, 26);
    g.clip();
    glitter(g, r, ['#c9f7e6', '#8fe0c4', '#ffffff', '#2f9e78'], 1400, 0, 170, 2);
    g.restore();
    // Wavy gold outline along the tip line.
    g.strokeStyle = '#d4af37';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(0, 110);
    g.bezierCurveTo(40, 150, 70, 120, CX, 162);
    g.bezierCurveTo(186, 120, 216, 150, 256, 110);
    g.stroke();
    g.strokeStyle = '#fff1b8';
    g.lineWidth = 2;
    g.stroke();
  },

  skull(g) {
    fill(g, '#1b0f0d');
    motif(g, CX, 130, () => {
      g.fillStyle = '#fbf7f2';
      g.beginPath();
      g.arc(0, -10, 62, Math.PI, 0);
      g.lineTo(46, 40);
      g.lineTo(-46, 40);
      g.closePath();
      g.fill();
      g.fillRect(-30, 30, 60, 30);
      g.fillStyle = '#ff6fa7';
      g.beginPath();
      g.arc(-24, -6, 16, 0, Math.PI * 2);
      g.arc(24, -6, 16, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#111';
      g.beginPath();
      g.arc(-24, -6, 8, 0, Math.PI * 2);
      g.arc(24, -6, 8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#e0313a';
      g.beginPath();
      g.moveTo(0, 14);
      g.lineTo(-8, 26);
      g.lineTo(8, 26);
      g.closePath();
      g.fill();
      g.strokeStyle = '#111';
      g.lineWidth = 3;
      for (let x = -24; x <= 24; x += 12) {
        g.beginPath();
        g.moveTo(x, 40);
        g.lineTo(x, 58);
        g.stroke();
      }
      // Flower crown
      const petals = ['#ff8a00', '#ffd23f', '#3ec1ff', '#ff4fa3'];
      petals.forEach((c, i) => {
        g.fillStyle = c;
        g.beginPath();
        g.arc(-42 + i * 28, -68, 13, 0, Math.PI * 2);
        g.fill();
      });
    });
  },

  vine(g, r) {
    fill(g, '#1b0f0d');
    const colors = ['#ff8a00', '#ffd23f', '#3ec1ff', '#ff4fa3', '#7ddc4f', '#b06bff'];
    g.strokeStyle = '#7ddc4f';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(CX - 30, H);
    g.bezierCurveTo(CX + 40, 180, CX - 40, 80, CX + 10, 0);
    g.stroke();
    for (let i = 0; i < 9; i++) {
      const t = i / 9;
      const y = H - t * H;
      const x = CX + Math.sin(t * 6) * 22;
      const side = i % 2 ? 1 : -1;
      motif(g, x + side * 26, y, () => {
        g.fillStyle = colors[i % colors.length];
        g.beginPath();
        g.ellipse(0, 0, 26, 11, side * 0.6, 0, Math.PI * 2);
        g.fill();
      });
    }
  },

  blackfrench(g) {
    fill(g, NUDE);
    tipPath(g, 95, 10);
    g.fillStyle = '#1b0f0d';
    g.fill();
  },

  ghostface(g) {
    fill(g, '#fbfbfb');
    motif(g, CX, 120, () => {
      g.fillStyle = '#111';
      g.beginPath();
      g.ellipse(-28, -20, 15, 30, 0.2, 0, Math.PI * 2);
      g.ellipse(28, -20, 15, 30, -0.2, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(0, 50, 16, 40, 0, 0, Math.PI * 2);
      g.fill();
    });
    g.strokeStyle = '#111';
    g.lineWidth = 6;
    g.beginPath();
    g.ellipse(CX, 120, 105, 130, 0, 0, Math.PI * 2);
    g.stroke();
  },

  slime(g) {
    fill(g, '#141414');
    g.fillStyle = '#8bff2a';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(W, 0);
    g.lineTo(W, 80);
    const drips = [[20, 120], [70, 200], [120, 140], [170, 230], [220, 110], [260, 150]];
    for (let i = drips.length - 1; i >= 0; i--) {
      const [x, d] = drips[i];
      g.lineTo(x + 18, 80);
      g.lineTo(x + 12, d - 10);
      g.quadraticCurveTo(x, d + 14, x - 12, d - 10);
      g.lineTo(x - 18, 80);
    }
    g.lineTo(0, 80);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.fillRect(40, 8, 140, 10);
  },

  web(g, r, color = '#c8f000') {
    fill(g, color);
    web(g, '#111111');
    g.fillStyle = '#d4af37';
    motif(g, 150, 120, () => {
      g.beginPath();
      g.arc(0, 0, 9, 0, Math.PI * 2);
      g.fill();
    });
  },

  'spooky-glitter'(g, r) {
    fill(g, '#111');
    glitter(g, r, ['#ff7a00', '#8bff2a', '#ffd23f', '#ffffff'], 900, 0, H, 2.6);
    g.fillStyle = '#8bff2a';
    motif(g, CX, 220, () => {
      g.beginPath();
      g.arc(-22, 0, 12, 0, Math.PI * 2);
      g.arc(22, 0, 12, 0, Math.PI * 2);
      g.fill();
    });
  },

  blossom(g) {
    fill(g, '#d9a28c');
    motif(g, CX, 140, () => {
      for (let k = 0; k < 5; k++) {
        g.save();
        g.rotate((k * Math.PI * 2) / 5);
        const grd = g.createRadialGradient(0, -34, 4, 0, -30, 40);
        grd.addColorStop(0, '#ffffff');
        grd.addColorStop(1, '#efd9cf');
        g.fillStyle = grd;
        g.beginPath();
        g.ellipse(0, -36, 24, 38, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(150,110,90,.25)';
        g.lineWidth = 2;
        g.stroke();
        g.restore();
      }
      const c = g.createRadialGradient(-4, -4, 1, 0, 0, 14);
      c.addColorStop(0, '#fff3c4');
      c.addColorStop(1, '#b8862f');
      g.fillStyle = c;
      g.beginPath();
      g.arc(0, 0, 14, 0, Math.PI * 2);
      g.fill();
    });
    motif(g, 60, 40, () => {
      g.fillStyle = '#d4af37';
      g.beginPath();
      g.arc(0, 0, 6, 0, Math.PI * 2);
      g.fill();
    });
  },

  crackle(g, r) {
    fill(g, '#fbf6ef');
    g.strokeStyle = '#7a3e1d';
    g.lineWidth = 3;
    for (let i = 0; i < 40; i++) {
      let x = r() * 256;
      let y = r() * H;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (r() - 0.5) * 60;
        y += (r() - 0.5) * 50;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.lineWidth = 16;
    g.strokeStyle = '#8a4a22';
    g.strokeRect(-4, -4, 264, H + 8);
    g.fillStyle = '#d4af37';
    motif(g, CX, 150, () => {
      g.beginPath();
      g.moveTo(0, -24);
      g.lineTo(14, 0);
      g.lineTo(0, 24);
      g.lineTo(-14, 0);
      g.closePath();
      g.fill();
    });
  },

  studs(g) {
    fill(g, '#e6b8a6');
    for (let i = 0; i < 7; i++) {
      motif(g, CX, 30 + i * 32, () => {
        const c = g.createRadialGradient(-3, -3, 1, 0, 0, 10);
        c.addColorStop(0, '#fff6d0');
        c.addColorStop(1, '#a77b2c');
        g.fillStyle = c;
        g.beginPath();
        g.arc(0, 0, 10 - Math.abs(i - 3) * 1.2, 0, Math.PI * 2);
        g.fill();
      });
    }
  },
};

/** Returns a canvas with the nail art for `key`, e.g. "bulb:#d81f2c". */
export function nailTexture(key) {
  const [name, arg] = key.split(':');
  const draw = PATTERNS[name];
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (draw) draw(g, rng(hash(key)), arg);
  else fill(g, NUDE);
  // Soft gloss highlight along the nail.
  const hl = g.createLinearGradient(60, 0, 120, 0);
  hl.addColorStop(0, 'rgba(255,255,255,0)');
  hl.addColorStop(0.5, 'rgba(255,255,255,.12)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl;
  g.fillRect(0, 0, W, H);
  return c;
}
