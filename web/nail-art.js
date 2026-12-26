// Nail art for the 3D hand, drawn on a canvas and wrapped onto each nail.
//
// Texture layout (512 x 256): the visible front of the nail is x 0..256,
// centred on x = 128. The nail tip is at the top (y = 0), the cuticle at the
// bottom. Vertical pixels cover about 2.4x more nail than horizontal ones, so
// round motifs are drawn through `motif()`, which squashes them back.
//
// Patterns are combined into designs in content/seasons.toml, one pattern per
// nail in the order: index, middle, ring, pinky, thumb. A pattern can take
// arguments after a colon, separated by commas, like "ombre:#ff7a59,#ffd36e".
// To add a new look, write a pattern here and use its name in seasons.toml.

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


function args(arg, defaults) {
  const list = arg ? arg.split(',') : [];
  return defaults.map((d, i) => (list[i] && list[i].trim()) || d);
}

/** Heart with its point toward the cuticle, centred on (0, 0). */
function heartPath(g, s) {
  g.beginPath();
  g.moveTo(0, s * 0.75);
  g.bezierCurveTo(-s * 1.25, 0, -s * 0.6, -s * 0.95, 0, -s * 0.35);
  g.bezierCurveTo(s * 0.6, -s * 0.95, s * 1.25, 0, 0, s * 0.75);
  g.closePath();
}

function flowerShape(g, s, petal, centre = '#f2c94c') {
  for (let k = 0; k < 5; k++) {
    g.save();
    g.rotate((k * Math.PI * 2) / 5);
    g.fillStyle = petal;
    g.beginPath();
    g.ellipse(0, -s * 0.55, s * 0.32, s * 0.55, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.08)';
    g.lineWidth = 2;
    g.stroke();
    g.restore();
  }
  g.fillStyle = centre;
  g.beginPath();
  g.arc(0, 0, s * 0.22, 0, Math.PI * 2);
  g.fill();
}

function mapleLeaf(g, s) {
  g.beginPath();
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2; // 0 = up
    const lobes = 0.62 + 0.38 * Math.abs(Math.cos(a * 2.5));
    const teeth = 1 + 0.07 * Math.cos(a * 15);
    const rad = s * lobes * teeth * (Math.abs(Math.sin(a / 2)) > 0.97 ? 0.35 : 1);
    const x = Math.sin(a) * rad;
    const y = -Math.cos(a) * rad;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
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
    const [ink, thin, base] = {
      red: ['#b3122b', '#e9a1a8', '#f6e9df'],
      green: ['#1d5a36', '#8fbf8f', '#f6e9df'],
      fall: ['#7a3417', '#e0a04a', '#f1dfc6'],
    }[color] ?? ['#1d5a36', '#8fbf8f', '#f6e9df'];
    fill(g, base);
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

  snowflake(g, r, bg = '#c8102e') {
    fill(g, bg);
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
    g.fillStyle = color.startsWith('#') ? color : color === 'red' ? '#9e1022' : '#0f4a2c';
    g.fill();
    g.save();
    tipPath(g, 85);
    g.clip();
    const flecks = color.startsWith('#') ? ['rgba(255,255,255,.55)', '#fff3c4', color] : ['#e9cf8a', '#fff3c4', '#c9a24f', '#2f8f5b'];
    glitter(g, r, flecks, 900, 0, 130, 2.4);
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

  firework(g, r, bg = '#1b2340') {
    fill(g, bg);
    glitter(g, r, ['rgba(255,255,255,.5)', 'rgba(255,241,196,.5)'], 160, 0, H, 1.3);
    for (const [x, y, s, color] of [[118, 92, 76, '#e8c766'], [190, 196, 46, '#fff6dc'], [56, 206, 38, '#d4af37']]) {
      motif(g, x, y, () => {
        g.strokeStyle = color;
        g.fillStyle = color;
        g.lineCap = 'round';
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2;
          const len = s * (k % 2 ? 0.7 : 1);
          g.lineWidth = 3.5;
          g.beginPath();
          g.moveTo(Math.cos(a) * s * 0.2, Math.sin(a) * s * 0.2);
          g.lineTo(Math.cos(a) * len * 0.84, Math.sin(a) * len * 0.84);
          g.stroke();
          g.beginPath();
          g.arc(Math.cos(a) * len, Math.sin(a) * len, 4, 0, Math.PI * 2);
          g.fill();
        }
      });
    }
  },

  // A gold clock face, about to strike midnight.
  clock(g, r, bg = '#1b2340') {
    fill(g, bg);
    glitter(g, r, ['#e8c766', '#fff1c4', '#d4af37'], 700, 0, 60, 2);
    motif(g, CX, 140, () => {
      g.fillStyle = '#fbf6ea';
      g.strokeStyle = '#d4af37';
      g.lineWidth = 9;
      g.beginPath();
      g.arc(0, 0, 80, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.strokeStyle = '#1c1719';
      g.lineCap = 'round';
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6;
        const inner = k % 3 ? 64 : 56;
        g.lineWidth = k % 3 ? 3 : 6;
        g.beginPath();
        g.moveTo(Math.sin(a) * inner, -Math.cos(a) * inner);
        g.lineTo(Math.sin(a) * 69, -Math.cos(a) * 69);
        g.stroke();
      }
      for (const [a, len, width] of [[-0.04, 34, 8], [-0.5, 52, 5]]) {
        g.lineWidth = width;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.sin(a) * len, -Math.cos(a) * len);
        g.stroke();
      }
      g.fillStyle = '#d4af37';
      g.beginPath();
      g.arc(0, 0, 8, 0, Math.PI * 2);
      g.fill();
    });
  },

  bubbles(g, r, bg = '#dcc08a') {
    fill(g, bg);
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, 'rgba(255,250,235,.75)');
    grd.addColorStop(0.35, 'rgba(255,250,235,.1)');
    grd.addColorStop(1, 'rgba(120,80,20,.25)');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 34; i++) {
      const rad = 4 + r() * 13;
      motif(g, 16 + r() * 224, 12 + r() * 236, () => {
        g.fillStyle = 'rgba(255,255,255,.35)';
        g.strokeStyle = 'rgba(255,255,255,.9)';
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(0, 0, rad, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      });
    }
  },

  // ---- Everyday patterns, coloured by their arguments ----

  solid(g, r, color = '#c9a66b') {
    fill(g, color);
  },

  shimmer(g, r, color = '#f4c6d4') {
    fill(g, color);
    glitter(g, r, ['rgba(255,255,255,.55)', 'rgba(255,255,255,.3)', 'rgba(255,236,190,.5)'], 1300, 0, H, 1.3);
  },

  sparkle(g, r, color = '#d4af37') {
    fill(g, color);
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(0, 0, W, H);
    glitter(g, r, [color, '#ffffff', '#fff1c4', 'rgba(255,255,255,.6)'], 2200, 0, H, 2.3);
  },

  chrome(g, r, color = '#bfc8d6') {
    const grd = g.createLinearGradient(0, 0, 256, 0);
    grd.addColorStop(0, 'rgba(0,0,0,1)');
    grd.addColorStop(0.18, color);
    grd.addColorStop(0.42, '#ffffff');
    grd.addColorStop(0.55, color);
    grd.addColorStop(0.85, color);
    grd.addColorStop(1, 'rgba(0,0,0,1)');
    fill(g, color);
    g.globalAlpha = 0.85;
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
    const v = g.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, 'rgba(255,255,255,.25)');
    v.addColorStop(0.5, 'rgba(255,255,255,0)');
    v.addColorStop(1, 'rgba(0,0,0,.25)');
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
  },

  ombre(g, r, arg) {
    const [base, tip] = args(arg, ['#f1cbb8', '#e85d75']);
    const grd = g.createLinearGradient(0, H, 0, 0);
    grd.addColorStop(0.05, base);
    grd.addColorStop(0.95, tip);
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    glitter(g, r, ['rgba(255,255,255,.6)', 'rgba(255,240,200,.5)'], 500, 0, 90, 1.5);
  },

  dots(g, r, arg) {
    const [bg, dot] = args(arg, ['#fbf7f2', '#e85d75']);
    fill(g, bg);
    g.fillStyle = dot;
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        motif(g, 26 + col * 52 + (row % 2) * 26, 18 + row * 38, () => {
          g.beginPath();
          g.arc(0, 0, 11, 0, Math.PI * 2);
          g.fill();
        });
      }
    }
  },

  flower(g, r, arg) {
    const [bg, petal, centre] = args(arg, ['#f7d6e0', '#ffffff', '#f2c94c']);
    fill(g, bg);
    motif(g, CX, 135, () => flowerShape(g, 78, petal, centre));
    motif(g, 40, 30, () => flowerShape(g, 26, petal, centre));
    motif(g, 214, 228, () => flowerShape(g, 22, petal, centre));
  },

  cherry(g, r) {
    fill(g, '#f8e1e7');
    g.strokeStyle = '#5b3a29';
    g.lineCap = 'round';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(-10, 230);
    g.bezierCurveTo(70, 190, 120, 140, 250, 60);
    g.stroke();
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(120, 150);
    g.quadraticCurveTo(150, 110, 140, 60);
    g.stroke();
    const blooms = [[60, 200, 30], [140, 60, 34], [190, 100, 28], [230, 55, 22], [100, 160, 22]];
    for (const [x, y, s] of blooms) motif(g, x, y, () => flowerShape(g, s, '#f4a7bd', '#c2185b'));
    glitter(g, r, ['rgba(255,255,255,.7)'], 160, 0, H, 1.4);
  },

  heart(g, r, arg) {
    const [bg, color] = args(arg, ['#f7d6e0', '#d61f4b']);
    fill(g, bg);
    motif(g, CX, 130, () => {
      heartPath(g, 70);
      g.fillStyle = color;
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.35)';
      g.beginPath();
      g.ellipse(-28, -22, 12, 7, -0.6, 0, Math.PI * 2);
      g.fill();
    });
  },

  hearts(g, r, arg) {
    const [bg, color] = args(arg, ['#fbf7f2', '#d61f4b']);
    fill(g, bg);
    for (let i = 0; i < 14; i++) {
      const x = 20 + r() * 216;
      const y = 15 + r() * 225;
      motif(g, x, y, () => {
        heartPath(g, 12 + r() * 12);
        g.fillStyle = color;
        g.fill();
      });
    }
  },

  leaf(g, r, bg = '#f3e3d3') {
    fill(g, bg);
    motif(g, CX, 135, () => {
      mapleLeaf(g, 92);
      const grd = g.createLinearGradient(-80, -80, 80, 80);
      grd.addColorStop(0, '#e3a232');
      grd.addColorStop(0.5, '#d9622b');
      grd.addColorStop(1, '#9e2a14');
      g.fillStyle = grd;
      g.fill();
      g.strokeStyle = 'rgba(90,30,10,.55)';
      g.lineWidth = 3;
      for (const a of [0, 1.2, -1.2, 2.3, -2.3]) {
        g.beginPath();
        g.moveTo(0, 20);
        g.lineTo(Math.sin(a) * 70, -Math.cos(a) * 70 + 20);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(0, 20);
      g.lineTo(0, 100);
      g.stroke();
    });
  },

  tortoise(g, r) {
    fill(g, '#c98a3c');
    const spots = ['rgba(92,45,15,.85)', 'rgba(60,25,8,.9)', 'rgba(140,70,20,.7)', 'rgba(230,170,80,.5)'];
    for (let i = 0; i < 46; i++) {
      g.fillStyle = spots[Math.floor(r() * spots.length)];
      motif(g, r() * 256, r() * H, () => {
        g.beginPath();
        g.ellipse(0, 0, 10 + r() * 34, 8 + r() * 26, r() * 3, 0, Math.PI * 2);
        g.fill();
      });
    }
  },

  palm(g, r, bg = '#f6e7d6') {
    fill(g, bg);
    g.save();
    g.translate(70, H + 10);
    g.rotate(0.32);
    g.strokeStyle = '#1f6b45';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -290);
    g.stroke();
    for (let i = 1; i < 14; i++) {
      const y = -i * 20;
      const len = 110 - Math.abs(i - 5) * 7;
      for (const side of [-1, 1]) {
        g.fillStyle = i % 2 ? '#2e8b57' : '#1f6b45';
        g.beginPath();
        g.ellipse(side * len * 0.5, y - 8, len * 0.5, 7, side * -0.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  },

  citrus(g, r, arg) {
    const [bg, fruit] = args(arg, ['#fff6db', '#f5b700']);
    fill(g, bg);
    motif(g, CX, 130, () => {
      g.fillStyle = fruit;
      g.beginPath();
      g.arc(0, 0, 78, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fffbe9';
      g.beginPath();
      g.arc(0, 0, 66, 0, Math.PI * 2);
      g.fill();
      for (let k = 0; k < 8; k++) {
        g.save();
        g.rotate((k * Math.PI) / 4);
        g.fillStyle = fruit;
        g.globalAlpha = 0.75;
        g.beginPath();
        g.moveTo(0, -6);
        g.quadraticCurveTo(26, -40, 0, -60);
        g.quadraticCurveTo(-26, -40, 0, -6);
        g.fill();
        g.restore();
      }
    });
  },

  swirl(g, r, arg) {
    const [bg, a, b] = args(arg, ['#fbf7f2', '#ff4fa3', '#3ec1ff']);
    fill(g, bg);
    g.lineCap = 'round';
    for (const [color, off] of [[a, 0], [b, 60]]) {
      g.strokeStyle = color;
      g.lineWidth = 16;
      g.beginPath();
      g.moveTo(-20, 40 + off);
      g.bezierCurveTo(80, -20 + off, 120, 160 + off, 280, 80 + off);
      g.stroke();
    }
    g.strokeStyle = '#d4af37';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-20, 190);
    g.bezierCurveTo(70, 140, 170, 260, 280, 170);
    g.stroke();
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
