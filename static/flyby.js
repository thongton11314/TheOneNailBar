// Flybys: a gold piece crosses the top photo now and then, leaving a trail
// of gold dust. Santa's sleigh for Christmas, a witch on her broom for
// Halloween. Set with `flyby = "..."` in content/seasons.toml.

const GOLD = `
  <linearGradient id="fb-gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fbf0d0"/><stop offset=".45" stop-color="#d9b877"/><stop offset="1" stop-color="#9a7a44"/>
  </linearGradient>
  <linearGradient id="fb-gold-dim" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#cdb27a"/><stop offset="1" stop-color="#6f5530"/>
  </linearGradient>`;

function reindeer(x, y, fill, delay) {
  const legs = (pose) => pose === 'a'
    ? 'M80,50 L92,62 L105,65 M75,52 L86,66 L97,73 M17,51 L5,61 L-8,61 M23,53 L11,66 L-2,71'
    : 'M80,50 L89,64 L81,75 M75,52 L82,68 L74,77 M17,51 L23,66 L13,75 M23,53 L31,68 L21,77';
  return `
  <g transform="translate(${x},${y})" fill="${fill}" stroke="${fill}" style="--d:${delay}s">
    <path stroke="none" d="M8,50 C6,40 18,33 34,33 C50,33 62,32 72,28 C78,22 82,14 86,8 C88,5 92,4 96,6 L106,10 C109,12 108,16 104,16 L96,15 C92,20 88,30 86,40 C84,50 76,56 64,56 L28,56 C18,57 10,56 8,50 Z"/>
    <path stroke="none" d="M9,44 C4,42 2,38 4,36 C7,38 9,40 10,42 Z"/>
    <path stroke="none" d="M90,7 L85,0 L93,5 Z"/>
    <g fill="none" stroke-width="2.2" stroke-linecap="round">
      <path d="M91,5 C89,-6 84,-14 77,-20 M87,-5 L94,-13 M83,-12 L86,-22 M80,-16 L74,-18"/>
      <path d="M94,5 C95,-6 93,-16 89,-24 M94,-7 L101,-13 M92,-15 L97,-22" opacity=".75"/>
    </g>
    <path fill="none" stroke="#6f5530" stroke-width="3" d="M70,30 C74,40 76,48 74,56"/>
    <g fill="none" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
      <path class="fb-la" d="${legs('a')}"/>
      <path class="fb-lb" d="${legs('b')}"/>
    </g>
  </g>`;
}

const SANTA = `
  <g fill="url(#fb-gold)">
    <path d="M0,100 L120,100 C140,100 150,90 147,79 C145,71 136,71 136,79 C136,84 140,85 142,82" fill="none" stroke="url(#fb-gold)" stroke-width="4" stroke-linecap="round"/>
    <path d="M30,90 L34,100 M90,90 L86,100" stroke="url(#fb-gold)" stroke-width="4"/>
    <ellipse cx="30" cy="46" rx="21" ry="19"/>
    <path d="M22,30 C26,24 36,24 40,30 C36,28 26,28 22,30 Z" fill="#6f5530"/>
    <path d="M18,40 C24,34 36,34 44,42" stroke="#fff6dc" stroke-width="1.4" fill="none" opacity=".5"/>
    <path d="M57,72 C55,54 62,41 77,41 C89,41 93,56 91,72 Z"/>
    <path d="M57,61 L91,61 L91,66 L57,66 Z" fill="#6f5530"/>
    <path d="M71,60 L79,60 L79,67 L71,67 Z" fill="none" stroke="#fff6dc" stroke-width="1.6"/>
    <path d="M74,42 L74,72" stroke="#fff6dc" stroke-width="2.5" opacity=".8"/>
    <circle cx="80" cy="33" r="8.5"/>
    <path d="M72,36 C74,52 88,50 89,35 C85,38 76,39 72,36 Z" fill="#fff6dc"/>
    <path d="M71,30 C73,16 90,12 99,27 C95,24 92,22 89,23 C85,25 78,28 71,30 Z"/>
    <path d="M70,30 C76,26 84,25 90,28" stroke="#fff6dc" stroke-width="4" stroke-linecap="round" fill="none"/>
    <circle cx="100" cy="29" r="4" fill="#fff6dc"/>
    <path d="M84,49 C92,50 96,48 101,46" stroke="url(#fb-gold)" stroke-width="6" stroke-linecap="round" fill="none"/>
    <circle cx="102" cy="46" r="4.2" fill="#fff6dc"/>
    <path d="M8,90 L112,90 C124,90 130,78 126,66 L120,58 C116,70 106,73 98,71 L42,71 C32,60 22,49 6,49 C1,62 3,80 8,90 Z"/>
    <path d="M14,82 C40,78 80,80 116,80" stroke="#6f5530" stroke-width="1.5" fill="none" opacity=".7"/>
    <path d="M12,60 C18,58 26,62 30,70" stroke="#fff6dc" stroke-width="1.5" fill="none" opacity=".6"/>
  </g>`;

function sleighArt() {
  const pairs = [175, 285, 395, 505];
  let deer = '';
  pairs.forEach((x, i) => {
    deer += reindeer(x + 10, 20, 'url(#fb-gold-dim)', -0.17 * i - 0.09);
    deer += reindeer(x, 30, 'url(#fb-gold)', -0.17 * i);
  });
  const reins = pairs.map((x) => `M100,47 C${x - 40},${55} ${x + 40},${58} ${x + 74},${58}`).join(' ');
  return `<svg viewBox="-12 -30 640 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>${GOLD}</defs>
    <path d="${reins}" fill="none" stroke="#d9b877" stroke-width="1.1" opacity=".8"/>
    ${deer}
    ${SANTA}
  </svg>`;
}

function bat(x, y, s, delay) {
  return `<g transform="translate(${x},${y}) scale(${s})"><g class="fb-bat" style="--d:${delay}s">
    <path d="M0,0 C-6,-8 -14,-8 -22,-4 C-18,-2 -16,2 -16,4 C-12,2 -8,2 -6,4 C-4,2 -2,2 0,4 C2,2 4,2 6,4 C8,2 12,2 16,4 C16,2 18,-2 22,-4 C14,-8 6,-8 0,0 Z"/>
    <circle cx="0" cy="1" r="3"/><path d="M-2,-1 L-3,-5 L-0.5,-2 Z M2,-1 L3,-5 L0.5,-2 Z"/></g></g>`;
}

function witchArt() {
  return `<svg viewBox="-16 -14 236 112" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>${GOLD}</defs>
    <g fill="url(#fb-gold)">
      <path d="M20,78 L205,70" stroke="url(#fb-gold)" stroke-width="4" stroke-linecap="round"/>
      <path d="M32,78 L-4,60 L-12,70 L-10,84 L-2,96 L32,83 Z" fill="url(#fb-gold-dim)"/>
      <path d="M30,79 L-6,66 M30,80 L-8,76 M31,81 L-6,86 M31,82 L0,93" stroke="#6f5530" stroke-width="1.2" fill="none"/>
      <path d="M30,75 L36,74 L37,85 L31,86 Z" fill="#6f5530"/>
      <path d="M88,44 C70,40 52,50 30,40 C42,52 38,60 26,64 C46,68 62,62 76,58 Z" fill="url(#fb-gold-dim)"/>
      <path d="M72,76 C68,60 78,44 93,42 C105,42 111,55 109,75 Z"/>
      <path d="M102,72 L120,86 L130,84" stroke="url(#fb-gold)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <path d="M100,52 L126,70" stroke="url(#fb-gold)" stroke-width="5" stroke-linecap="round"/>
      <path d="M93,32 C84,40 76,40 68,48 C79,46 88,44 95,39 Z" fill="url(#fb-gold-dim)"/>
      <circle cx="101" cy="34" r="8"/>
      <path d="M108,34 L113,37 L108,38 Z"/>
      <ellipse cx="100" cy="27" rx="17" ry="3.2"/>
      <path d="M89,27 C93,12 98,2 80,-8 C96,-2 106,12 111,27 Z"/>
      <path d="M90,25 L110,25" stroke="#6f5530" stroke-width="2"/>
      <g fill="url(#fb-gold-dim)">
        <ellipse cx="52" cy="67" rx="9" ry="7"/><circle cx="59" cy="58" r="5"/>
        <path d="M56,55 L55,49 L59,54 Z M60,54 L63,49 L63,55 Z"/>
        <path d="M44,68 C36,66 34,56 40,54" stroke="url(#fb-gold-dim)" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      </g>
    </g>
    <g fill="url(#fb-gold-dim)">${bat(150, 10, 1, 0)}${bat(178, 30, 0.75, -0.2)}${bat(130, -2, 0.6, -0.35)}</g>
  </svg>`;
}

const ART = {
  sleigh: { svg: sleighArt, ratio: 140 / 640, max: 640, share: 0.55, dust: 0.78 },
  witch: { svg: witchArt, ratio: 112 / 236, max: 320, share: 0.3, dust: 0.72 },
};

export function startFlyby(hero, { kind = 'sleigh', every = 22, first = 2.5 } = {}) {
  const look = ART[kind];
  if (!look) return null;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const wrap = document.createElement('div');
  wrap.className = 'flyby';
  wrap.innerHTML = `<div class="flyby-art">${look.svg()}</div>`;
  hero.append(wrap);
  const artEl = wrap.firstElementChild;
  let dir = 1;
  let running = false;
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(hero);

  function dust(x, y) {
    const s = document.createElement('span');
    s.className = 'flyby-dust';
    s.style.left = `${x + (Math.random() - 0.5) * 14}px`;
    s.style.top = `${y + (Math.random() - 0.5) * 10}px`;
    s.style.setProperty('--dx', `${(Math.random() - 0.5) * 30}px`);
    s.style.setProperty('--sz', `${2 + Math.random() * 4}px`);
    hero.append(s);
    setTimeout(() => s.remove(), 1600);
  }

  function fly() {
    if (running || !visible || document.hidden) return schedule(4);
    running = true;
    const hw = hero.clientWidth;
    const hh = hero.clientHeight;
    const w = Math.min(look.max, Math.max(look.max * 0.5, hw * look.share));
    const h = w * look.ratio;
    wrap.style.width = `${w}px`;
    artEl.style.transform = dir > 0 ? '' : 'scaleX(-1)';
    const baseY = hh * (0.1 + Math.random() * 0.12);
    const lift = hh * 0.08;
    const duration = Math.max(7, hw / 170);
    const t0 = performance.now();
    let lastDust = 0;
    function step(now) {
      const t = (now - t0) / 1000 / duration;
      if (t >= 1) {
        wrap.style.opacity = '0';
        running = false;
        dir = -dir;
        return schedule(every * (0.8 + Math.random() * 0.5));
      }
      const p = dir > 0 ? t : 1 - t;
      const x = -w + p * (hw + w);
      const y = baseY + Math.sin(t * Math.PI) * -lift + Math.sin(now / 420) * 4;
      const slope = Math.cos(t * Math.PI) * -lift * Math.PI / (hw + w) * dir;
      wrap.style.opacity = '1';
      wrap.style.transform = `translate(${x}px, ${y}px) rotate(${(-slope * 57).toFixed(2)}deg)`;
      if (now - lastDust > 45) {
        lastDust = now;
        // Dust leaves from behind the sleigh.
        const sx = dir > 0 ? x + w * 0.02 : x + w * 0.98;
        dust(sx, y + h * look.dust);
      }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function schedule(seconds) {
    setTimeout(fly, seconds * 1000);
  }
  schedule(first);
  return { fly };
}
