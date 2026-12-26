// Small seasonal delights, all switched on from content/seasons.toml:
//   sparkle_cursor  gold glitter follows the mouse; a tap bursts sparkles on phones
//   countdown_to    "7 days until Christmas" tag in the top section
//   gift            a gift to tap open (box, envelope, pumpkin, flower, shell,
//                   acorn, snowglobe, champagne), revealing one of the season's designs
//   pile            snow, petals, leaves, hearts, glitter or cobwebs slowly
//                   collect on the buttons
//   surprise        butterfly, fireflies, leaf, snowflake, cupid, bats or firework on the
//                   top photo, to spot and tap
// Loaded only after the page is ready. Everything respects reduced motion.

const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(pointer: fine)').matches;
const rand = (a, b) => a + Math.random() * (b - a);

function layer() {
  let el = document.querySelector('.delight-layer');
  if (!el) {
    el = document.createElement('div');
    el.className = 'delight-layer';
    el.setAttribute('aria-hidden', 'true');
    document.body.append(el);
  }
  return el;
}

/** A burst of sparkles (or any small shape) at viewport point x, y. */
export function burst(x, y, { count = 12, kind = 'dot', spread = 60 } = {}) {
  if (still) return;
  const host = layer();
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    s.className = `spark spark-${kind}`;
    const a = (i / count) * Math.PI * 2 + rand(-0.3, 0.3);
    const d = rand(spread * 0.4, spread);
    s.style.left = `${x}px`;
    s.style.top = `${y}px`;
    s.style.setProperty('--tx', `${Math.cos(a) * d}px`);
    s.style.setProperty('--ty', `${Math.sin(a) * d + 20}px`);
    s.style.setProperty('--sz', `${rand(3, 7)}px`);
    s.style.setProperty('--rot', `${rand(-180, 180)}deg`);
    host.append(s);
    setTimeout(() => s.remove(), 1100);
  }
}

let trailKind = 'trail';

function sparkleCursor() {
  if (still) return;
  const host = layer();
  if (finePointer) {
    let last = 0;
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const now = performance.now();
      if (now - last < 35) return;
      last = now;
      const s = document.createElement('span');
      s.className = `spark spark-trail spark-${trailKind}`;
      s.style.left = `${e.clientX + rand(-4, 4)}px`;
      s.style.top = `${e.clientY + rand(-4, 4)}px`;
      s.style.setProperty('--sz', `${rand(2, 5)}px`);
      host.append(s);
      setTimeout(() => s.remove(), 900);
    }, { passive: true });
  }
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    burst(e.clientX, e.clientY, { count: 8, spread: 36, kind: trailKind === 'trail' ? 'dot' : trailKind });
  }, { passive: true });
}

function countdown(cd, booking) {
  const [m, d] = cd.to.split('-').map(Number);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target = new Date(now.getFullYear(), m - 1, d);
  // A holiday that wraps the new year may count to next year's date.
  if (target < today && (today - target) / 864e5 > 180) target = new Date(now.getFullYear() + 1, m - 1, d);
  const days = Math.round((target - today) / 864e5);
  if (days < 0) return;
  const text = cd.text ?? `until ${cd.name}`;
  const cta = cd.cta ?? 'Book your appointment';
  const tag = document.createElement('a');
  tag.className = 'countdown reveal in';
  tag.href = booking;
  tag.target = '_blank';
  tag.rel = 'noopener';
  tag.innerHTML = days === 0
    ? `<strong>Today's the day</strong><span>${cta}</span>`
    : `<strong>${days} day${days === 1 ? '' : 's'}</strong> ${text}<span>${cta}</span>`;
  document.getElementById('season-link').after(tag);
}

const GOLD_DEF = `<defs><linearGradient id="gb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf0d0"/><stop offset=".5" stop-color="#d9b877"/><stop offset="1" stop-color="#8d6b35"/></linearGradient></defs>`;
// Each gift has a `.gift-lid` part that lifts when it opens.
const GIFTS = {
  box: `<g class="gift-lid"><rect x="8" y="20" width="48" height="12" rx="2" fill="url(#gb)"/><rect x="29" y="20" width="6" height="12" fill="#b3122b"/>
    <path d="M32,20 C24,8 14,12 20,18 C23,20 28,20 32,20 C36,20 41,20 44,18 C50,12 40,8 32,20 Z" fill="#c8102e"/></g>
    <rect x="11" y="32" width="42" height="26" rx="2" fill="url(#gb)"/><rect x="29" y="32" width="6" height="26" fill="#b3122b"/>`,
  envelope: `<rect x="8" y="22" width="48" height="32" rx="2" fill="url(#gb)"/><path d="M8,54 L28,38 M56,54 L36,38" stroke="#8d6b35" stroke-width="1.5"/>
    <g class="gift-lid"><path d="M8,23 L32,42 L56,23 Z" fill="#e9d29d" stroke="#8d6b35" stroke-width="1"/>
    <path d="M32,44 C24,36 26,30 31,33 L32,34 L33,33 C38,30 40,36 32,44 Z" fill="#d61f4b"/></g>`,
  pumpkin: `<g class="gift-lid"><path d="M32,16 C32,10 34,7 38,6" stroke="#5b7a2a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M34,12 C40,8 46,10 46,14 C40,15 37,14 34,12 Z" fill="#6f9a34"/></g>
    <ellipse cx="32" cy="38" rx="24" ry="19" fill="#e07b1f"/><ellipse cx="22" cy="38" rx="10" ry="18" fill="#ef8c2a"/><ellipse cx="42" cy="38" rx="10" ry="18" fill="#ef8c2a"/><ellipse cx="32" cy="38" rx="7" ry="19" fill="#f39a35"/>
    <path d="M22,32 L27,36 L20,37 Z M42,32 L37,36 L44,37 Z M22,44 C28,50 36,50 42,44 L38,46 L35,44 L32,47 L29,44 L26,46 Z" fill="#ffd36e"/>`,
  flower: `<path d="M20,40 L44,40 L41,58 L23,58 Z" fill="url(#gb)"/><rect x="18" y="38" width="28" height="5" rx="1" fill="#e9d29d"/>
    <path d="M32,38 L32,24" stroke="#4f8a4a" stroke-width="2.5"/><path d="M32,32 C26,30 24,26 26,24 C30,25 32,28 32,32 Z" fill="#5fa055"/>
    <g class="gift-lid"><path d="M32,26 C24,24 22,14 24,8 C27,12 29,12 32,8 C35,12 37,12 40,8 C42,14 40,24 32,26 Z" fill="#f4a7bd"/><path d="M32,26 C29,20 30,13 32,8 C34,13 35,20 32,26 Z" fill="#f7c6d4"/></g>`,
  shell: `<path d="M10,40 C10,54 20,58 32,58 C44,58 54,54 54,40 Z" fill="url(#gb)"/><circle cx="32" cy="42" r="6" fill="#fffaf0"/><circle cx="30" cy="40" r="2" fill="#ffffff"/>
    <g class="gift-lid"><path d="M10,40 C10,22 20,12 32,12 C44,12 54,22 54,40 Z" fill="#f6d7c3"/><path d="M32,40 L32,13 M32,40 L22,15 M32,40 L42,15 M32,40 L14,24 M32,40 L50,24" stroke="#c99a7a" stroke-width="1.5"/></g>`,
  acorn: `<path d="M18,30 C18,48 26,58 32,58 C38,58 46,48 46,30 Z" fill="url(#gb)"/><path d="M26,36 C25,44 28,50 31,53" stroke="#fff6dc" stroke-width="2" fill="none" opacity=".6"/>
    <g class="gift-lid"><path d="M14,30 C14,20 22,14 32,14 C42,14 50,20 50,30 Z" fill="#8a4a22"/><path d="M18,24 L46,24 M16,28 L48,28 M24,18 L40,18" stroke="#6b3616" stroke-width="1.2"/><path d="M32,14 C32,10 34,7 37,6" stroke="#6b3616" stroke-width="3" fill="none" stroke-linecap="round"/></g>`,
  snowglobe: `<path d="M14,52 L50,52 L46,60 L18,60 Z" fill="url(#gb)"/><circle cx="32" cy="32" r="21" fill="rgba(200,225,245,.25)" stroke="#e8f2fb" stroke-width="1.5"/>
    <path d="M32,20 L40,38 L24,38 Z" fill="#2f7a4c"/><rect x="30" y="38" width="4" height="5" fill="#8a4a22"/><ellipse cx="32" cy="46" rx="16" ry="4" fill="#ffffff"/>
    <g class="gift-lid"><circle cx="22" cy="24" r="1.4" fill="#fff"/><circle cx="40" cy="20" r="1.2" fill="#fff"/><circle cx="44" cy="32" r="1.4" fill="#fff"/><circle cx="20" cy="36" r="1.1" fill="#fff"/><circle cx="30" cy="16" r="1" fill="#fff"/><path d="M24,16 C26,13 30,12 33,12" stroke="#fff" stroke-width="2" fill="none" opacity=".7" stroke-linecap="round"/></g>`,
  champagne: `<path d="M27,20 L37,20 L37,28 C38,33 43,35 43,42 L43,57 Q43,60 40,60 L24,60 Q21,60 21,57 L21,42 C21,35 26,33 27,28 Z" fill="#234a38"/>
    <path d="M27,18 L37,18 L37,28 C38,31 40,33 41,35 L23,35 C24,33 26,31 27,28 Z" fill="url(#gb)"/><rect x="21" y="42" width="22" height="11" fill="#fbf0d0"/><path d="M32,43.5 L33.2,46.4 L36.2,46.6 L33.9,48.5 L34.6,51.5 L32,49.9 L29.4,51.5 L30.1,48.5 L27.8,46.6 L30.8,46.4 Z" fill="#b98f45"/>
    <g class="gift-lid"><path d="M28,18 L28.5,11 L35.5,11 L36,18 Z" fill="#c99a6a"/><path d="M26.5,11 Q26.5,5 32,5 Q37.5,5 37.5,11 Z" fill="#dcb285"/></g>`,
};

function gift(kind, designs, booking, { title, cta, name }) {
  if (!designs.length || !GIFTS[kind]) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `gift-box gift-${kind}`;
  btn.setAttribute('aria-label', 'Open your gift');
  btn.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${GOLD_DEF}${GIFTS[kind]}</svg><span class="gift-tag">A gift for you</span>`;
  document.body.append(btn);
  const card = document.createElement('div');
  card.className = 'gift-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Your gift');
  card.hidden = true;
  document.body.append(card);

  function close() {
    card.hidden = true;
    btn.classList.remove('open');
    btn.focus();
  }
  btn.addEventListener('click', () => {
    if (!card.hidden) return close();
    const d = designs[Math.floor(Math.random() * designs.length)];
    card.innerHTML = `
      <button type="button" class="gift-close" aria-label="Close">&times;</button>
      <p class="gift-eyebrow">${title ?? 'A little gift for you'}</p>
      <span class="gift-swatch" style="--swatch:${d.swatch}"></span>
      <h3>${d.name}</h3>
      <p>Our ${name} pick for your next set.</p>
      <a class="btn btn-gold btn-small" href="${booking}" target="_blank" rel="noopener">${cta ?? `Book your ${name} set`}</a>
      <a class="gift-try" href="#intro" data-design="${d.id}">Try it on the 3D hand</a>`;
    card.hidden = false;
    btn.classList.add('open');
    sessionStorage.setItem('gift-opened', '1');
    btn.classList.add('opened');
    const r = btn.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 3, { count: 18, spread: 80 });
    card.querySelector('.gift-close').addEventListener('click', close);
    card.querySelector('.gift-try').addEventListener('click', (e) => {
      const pick = document.querySelector(`.design-picker button[data-design="${e.currentTarget.dataset.design}"]`);
      document.querySelector('.finger-picker [data-finger="all"]')?.click();
      pick?.click();
      card.hidden = true;
      btn.classList.remove('open');
    });
    card.querySelector('.btn').focus();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !card.hidden) close(); });
  if (sessionStorage.getItem('gift-opened')) btn.classList.add('opened');
}

function pile(kind) {
  document.documentElement.classList.add('pile', `pile-${kind}`);
}

// ---- Surprises that cross the top photo now and then; tap one for a burst ----

const SURPRISES = {
  butterfly: {
    html: `<svg viewBox="0 0 60 44"><g class="wing wl"><path d="M30,22 C18,2 2,4 4,16 C6,26 20,26 30,22 Z" fill="#f4a7bd"/><path d="M30,24 C20,30 8,38 14,42 C20,44 28,34 30,24 Z" fill="#f7c6d4"/></g><g class="wing wr"><path d="M30,22 C42,2 58,4 56,16 C54,26 40,26 30,22 Z" fill="#f4a7bd"/><path d="M30,24 C40,30 52,38 46,42 C40,44 32,34 30,24 Z" fill="#f7c6d4"/></g><path d="M30,12 L30,34" stroke="#5b3a29" stroke-width="2.5" stroke-linecap="round"/><path d="M30,12 C28,6 25,4 23,3 M30,12 C32,6 35,4 37,3" stroke="#5b3a29" stroke-width="1" fill="none"/></svg>`,
    size: 68, duration: 14, every: 30, burstKind: 'petal',
    path: (t, w, h) => ({ x: -60 + t * (w + 120), y: h * 0.35 + Math.sin(t * 9) * 40 + Math.sin(t * 3) * 60, r: Math.sin(t * 9) * 12 }),
  },
  leaf: {
    html: `<svg viewBox="-30 -30 60 70"><path d="M0,-26 L6,-12 L20,-18 L14,-4 L26,2 L12,6 L16,18 L0,10 L-16,18 L-12,6 L-26,2 L-14,-4 L-20,-18 L-6,-12 Z" fill="#d9622b"/><path d="M0,-20 L0,36 M0,0 L12,-10 M0,0 L-12,-10 M0,8 L10,4 M0,8 L-10,4" stroke="#8a3b12" stroke-width="1.6" fill="none"/></svg>`,
    size: 54, duration: 12, every: 22, burstKind: 'leaf',
    path: (t, w, h) => ({ x: w * 0.25 + Math.sin(t * 6) * w * 0.12 + t * w * 0.4, y: -60 + t * (h + 120), r: Math.sin(t * 6) * 40 }),
  },
  snowflake: {
    html: `<svg viewBox="-30 -30 60 60"><g stroke="#9fbbd9" stroke-width="2.4" stroke-linecap="round" fill="none">${[0, 60, 120, 180, 240, 300].map((a) => `<g transform="rotate(${a})"><path d="M0,0 L0,-26 M0,-10 L-6,-16 M0,-10 L6,-16 M0,-18 L-5,-23 M0,-18 L5,-23"/></g>`).join('')}</g><circle r="3" fill="#ffffff"/></svg>`,
    size: 60, duration: 16, every: 26, burstKind: 'dot',
    path: (t, w, h) => ({ x: w * 0.55 + Math.sin(t * 5) * w * 0.08 + t * w * 0.15, y: -70 + t * (h + 140), r: t * 360 }),
  },
  bats: {
    html: `<svg viewBox="-30 -16 140 60"><g fill="#1a1012" stroke="#ff8a00" stroke-width=".8">${[[0, 0, 1], [48, 16, 0.8], [86, -4, 0.65]].map(([x, y, sc], i) => `<g transform="translate(${x},${y}) scale(${sc})"><g class="bat-wing" style="animation-delay:${-i * 0.1}s"><path d="M0,0 C-6,-8 -14,-8 -22,-4 C-18,-2 -16,2 -16,4 C-12,2 -8,2 -6,4 C-4,2 -2,2 0,4 C2,2 4,2 6,4 C8,2 12,2 16,4 C16,2 18,-2 22,-4 C14,-8 6,-8 0,0 Z"/></g><circle cy="1" r="3"/></g>`).join('')}</g></svg>`,
    size: 120, duration: 9, every: 24, burstKind: 'dot',
    path: (t, w, h) => ({ x: w + 120 - t * (w + 260), y: h * 0.45 + Math.sin(t * 10) * 26 - t * h * 0.15, r: Math.sin(t * 10) * 6 }),
  },
  cupid: {
    html: `<svg viewBox="0 0 120 24"><path d="M4,12 L96,12" stroke="url(#ca)" stroke-width="3" stroke-linecap="round"/><defs><linearGradient id="ca"><stop offset="0" stop-color="#9a7a44"/><stop offset="1" stop-color="#fbf0d0"/></linearGradient></defs><path d="M96,4 L116,12 L96,20 L100,12 Z" fill="#d9b877"/><path d="M4,12 L-2,4 L12,4 L16,12 L12,20 L-2,20 Z" fill="#ff6b8f"/><path d="M58,12 C52,2 42,6 48,12 C42,18 52,22 58,12" fill="#d61f4b" opacity=".9"/></svg>`,
    size: 130, duration: 4.5, every: 26, burstKind: 'heart',
    path: (t, w, h) => ({ x: -140 + t * (w + 280), y: h * 0.28 - Math.sin(t * Math.PI) * h * 0.08, r: -Math.cos(t * Math.PI) * 6 }),
    trail: 'heart',
  },
  // Climbs from the bottom and bursts just below the poured polish, or when tapped.
  firework: {
    html: `<svg viewBox="0 0 24 60"><defs><linearGradient id="fw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3c27a"/><stop offset="1" stop-color="#e3c27a" stop-opacity="0"/></linearGradient></defs><path d="M9,12 L15,12 L12,60 Z" fill="url(#fw)"/><path d="M12,0 L14.6,8 L23,11 L14.6,14 L12,22 L9.4,14 L1,11 L9.4,8 Z" fill="#d4ad62"/></svg>`,
    size: 26, duration: 2.6, every: 13, burstKind: 'dot', finale: true,
    path: (t, w, h, at) => ({ x: w * (0.15 + at * 0.7), y: h - h * 0.45 * (1 - (1 - t) ** 2), r: 0 }),
  },
};

function crosser(hero, kind) {
  const def = SURPRISES[kind];
  if (!def || still) return;
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(hero);
  function launch() {
    if (!visible || document.hidden) return setTimeout(launch, 4000);
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `crosser crosser-${kind}`;
    el.tabIndex = -1;
    el.setAttribute('aria-hidden', 'true');
    el.style.width = `${def.size}px`;
    el.innerHTML = def.html;
    hero.append(el);
    const w = hero.clientWidth;
    const h = hero.clientHeight;
    const at = Math.random(); // where across the photo, for paths that use it
    const t0 = performance.now();
    let done = false;
    let lastTrail = 0;
    el.addEventListener('click', (e) => {
      done = true;
      if (def.finale) finale();
      else burst(e.clientX, e.clientY, { count: 16, kind: def.burstKind, spread: 90 });
      el.remove();
    });
    function finale() {
      const r = el.getBoundingClientRect();
      for (const [count, spread] of [[22, 130], [14, 70]]) burst(r.left + r.width / 2, r.top + 10, { count, kind: def.burstKind, spread });
    }
    function step(now) {
      if (done) return;
      const t = (now - t0) / 1000 / def.duration;
      if (t >= 1) {
        if (def.finale && visible) finale();
        el.remove();
        return;
      }
      const p = def.path(t, w, h, at);
      el.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.r}deg)`;
      if (def.trail && now - lastTrail > 90) {
        lastTrail = now;
        const r = el.getBoundingClientRect();
        burst(r.left + 8, r.top + r.height / 2, { count: 1, kind: def.trail, spread: 10 });
      }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
    setTimeout(launch, (def.every + rand(-4, 6)) * 1000);
  }
  setTimeout(launch, 4500);
}

function fireflies(hero) {
  if (still) return;
  const count = window.innerWidth < 700 ? 6 : 10;
  for (let i = 0; i < count; i++) {
    const f = document.createElement('button');
    f.type = 'button';
    f.className = 'firefly';
    f.tabIndex = -1;
    f.setAttribute('aria-hidden', 'true');
    f.style.left = `${rand(35, 95)}%`;
    f.style.top = `${rand(15, 80)}%`;
    f.style.setProperty('--dx', `${rand(-60, 60)}px`);
    f.style.setProperty('--dy', `${rand(-40, 40)}px`);
    f.style.animationDuration = `${rand(6, 11)}s, ${rand(1.6, 3.2)}s`;
    f.style.animationDelay = `${rand(-8, 0)}s, ${rand(-3, 0)}s`;
    f.addEventListener('click', (e) => {
      burst(e.clientX, e.clientY, { count: 10, spread: 50 });
      f.style.visibility = 'hidden';
      setTimeout(() => { f.style.visibility = ''; }, 6000);
    });
    hero.append(f);
  }
}

const TRAIL = { petals: 'petal', leaves: 'leaf', hearts: 'heart' };

export function startDelights(theme, data, { booking }) {
  const hero = document.querySelector('.hero');
  const x = theme.extras;
  const name = (theme.holiday ?? theme.season).name;
  trailKind = TRAIL[theme.effect] ?? 'trail';
  if (data.sparkle_cursor) sparkleCursor();
  if (x.countdown) countdown(x.countdown, booking);
  if (x.gift) gift(x.gift, theme.designs.filter((d) => (theme.holiday ?? theme.season).designs.includes(d.id)), booking, { title: x.gift_title, cta: x.gift_cta, name });
  if (x.pile) pile(x.pile);
  if (hero && x.surprise === 'fireflies') fireflies(hero);
  else if (hero && x.surprise) crosser(hero, x.surprise);
}
