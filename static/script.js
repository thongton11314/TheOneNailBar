document.documentElement.classList.add('js');

// The "?v=..." of this file, passed on to the scripts it loads, so they update together.
const VERSION = new URL(document.currentScript.src).search;

// Mobile menu toggle
const toggle = document.querySelector('.nav-toggle');
const nav = document.getElementById('site-nav');
const closeNav = () => {
  nav.classList.remove('open');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-label', 'Open menu');
};
toggle.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
});
nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeNav));

// Header background once the page scrolls
const header = document.querySelector('.site-header');
const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 40);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Fade sections in as they enter the viewport
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  });
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// Links to a policy group open it
document.querySelectorAll('a[href^="#policy-"]').forEach((link) => link.addEventListener('click', () => {
  document.querySelector(link.hash).open = true;
}));

// Count taps on the booking and phone links: only which kind and on which page
// (see cloudflare/worker.js). The preview and the GitHub address don't count.
const bookingHref = document.querySelector('.site-nav .btn')?.href;
if (location.hostname === 'theonenailbaraubrey.com') {
  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[href]');
    const kind = link?.protocol === 'tel:' ? 'call' : link?.href === bookingHref ? 'book' : '';
    if (kind) navigator.sendBeacon?.('/tap', `${kind} ${location.pathname}`);
  }, true);
}

// Footer year
document.getElementById('year').textContent = new Date().getFullYear();

// Today in Aubrey: highlight its row in the hours table (rows run Monday..Sunday),
// and on a day the salon is closed, show the notice at the top of the page
// ([[closed]] in content/salon.toml). Checked again when a visitor comes back to
// an open page, so yesterday's notice doesn't stay.
const rows = [...document.querySelectorAll('.hours tbody tr')];
const usualHours = rows.map((row) => row.cells[1].textContent);
const notices = [...document.querySelectorAll('.closed-notice')];
const fitNotice = () => {
  const height = notices.reduce((sum, el) => sum + el.offsetHeight, 0);
  document.documentElement.style.setProperty('--notice', `${height}px`);
};
function showToday() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  notices.forEach((el) => { el.hidden = el.dataset.date !== today; });
  const closed = notices.some((el) => !el.hidden);
  const dayIndex = (new Date(`${today}T12:00Z`).getUTCDay() + 6) % 7; // JS: 0 = Sunday
  rows.forEach((row, i) => {
    row.classList.toggle('today', i === dayIndex);
    row.cells[1].textContent = closed && i === dayIndex ? 'Closed' : usualHours[i];
  });
  fitNotice();
}
showToday();
document.addEventListener('visibilitychange', showToday);
window.addEventListener('pageshow', showToday);
window.addEventListener('resize', fitNotice);
document.fonts?.ready.then(fitNotice);

// ---- Falling effect over the top section (snow, petals, leaves, sparkles, hearts, embers) ----
const FX = {
  snow: { colors: ['#b9cfe6', '#d6e3f2', '#9fb9d6'], size: [1.5, 4], speed: [18, 50], shape: 'dot', density: 0.4 },
  petals: { colors: ['#f7c6d4', '#f4a7bd', '#fde4ec'], size: [5, 9], speed: [20, 45], shape: 'petal', density: 0.22 },
  leaves: { colors: ['#d9622b', '#b8361c', '#e3a232', '#a8501f'], size: [7, 12], speed: [25, 55], shape: 'leaf', density: 0.18 },
  sparkles: { colors: ['#e0b860', '#c99a3f', '#f5c46b'], size: [3, 7], speed: [-6, -18], shape: 'star', density: 0.3 },
  hearts: { colors: ['#ff6b8f', '#d61f4b', '#ffc2d1'], size: [6, 11], speed: [-10, -26], shape: 'heart', density: 0.18 },
  embers: { colors: ['#ff8a00', '#ffb347', '#a46bff', '#8bff2a'], size: [1.5, 3.5], speed: [-12, -30], shape: 'glow', density: 0.35 },
};

function heroEffect(canvas, kind) {
  const fx = FX[kind];
  const g = canvas.getContext('2d');
  if (!fx || !g) return;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  let w = 0;
  let h = 0;
  let parts = [];
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(140, Math.round((w * h) / 9000 * fx.density));
    parts = Array.from({ length: count }, () => ({
      x: rand(0, w), y: rand(0, h), s: rand(...fx.size), v: rand(...fx.speed),
      c: fx.colors[Math.floor(Math.random() * fx.colors.length)],
      a: rand(0, Math.PI * 2), spin: rand(-1.2, 1.2), sway: rand(0.4, 1.2), o: rand(0.55, 0.95),
    }));
  }
  function shape(p, t) {
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.a);
    g.globalAlpha = p.o * (fx.shape === 'star' ? 0.55 + 0.45 * Math.sin(t * 3 + p.sway * 9) : 1);
    g.fillStyle = p.c;
    g.beginPath();
    if (fx.shape === 'dot' || fx.shape === 'glow') {
      if (fx.shape === 'glow') { g.shadowColor = p.c; g.shadowBlur = 10; }
      g.arc(0, 0, p.s, 0, Math.PI * 2);
    } else if (fx.shape === 'petal') {
      g.ellipse(0, 0, p.s * 0.55, p.s, 0, 0, Math.PI * 2);
    } else if (fx.shape === 'leaf') {
      g.moveTo(0, p.s * 1.2);
      g.bezierCurveTo(-p.s, p.s * 0.4, -p.s * 0.65, -p.s * 0.65, 0, -p.s * 1.2);
      g.bezierCurveTo(p.s * 0.65, -p.s * 0.65, p.s, p.s * 0.4, 0, p.s * 1.2);
    } else if (fx.shape === 'star') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 ? p.s * 0.22 : p.s;
        g.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
      }
    } else if (fx.shape === 'heart') {
      const s = p.s;
      g.moveTo(0, s * 0.7);
      g.bezierCurveTo(-s * 1.3, -s * 0.1, -s * 0.5, -s * 1.1, 0, -s * 0.4);
      g.bezierCurveTo(s * 0.5, -s * 1.1, s * 1.3, -s * 0.1, 0, s * 0.7);
    }
    g.fill();
    g.restore();
  }
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  resize();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (visible && !document.hidden) {
      const t = now / 1000;
      g.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.y += p.v * dt;
        p.x += Math.sin(t * p.sway + p.s) * 12 * dt;
        p.a += p.spin * dt * (fx.shape === 'dot' || fx.shape === 'glow' ? 0 : 1);
        if (p.y > h + 20) { p.y = -20; p.x = rand(0, w); }
        if (p.y < -20) { p.y = h + 20; p.x = rand(0, w); }
        shape(p, t);
      }
    }
    if (!still) requestAnimationFrame(frame);
  }
  if (still) { parts.forEach((p) => shape(p, 0)); } else requestAnimationFrame(frame);
}

// Optional touches (flyby, surprise, gift, pile, countdown): a holiday's value
// wins over its season's, and "none" switches one off.
function pickExtras(season, holiday) {
  const out = {};
  for (const k of ['flyby', 'surprise', 'gift', 'gift_title', 'gift_cta', 'pile']) {
    const v = holiday?.[k] ?? season[k] ?? null;
    out[k] = v === 'none' ? null : v;
  }
  const from = holiday?.countdown_to ? holiday : season;
  out.countdown = from.countdown_to
    ? { to: from.countdown_to, text: from.countdown_text, cta: from.countdown_cta, name: from.name }
    : null;
  return out;
}

// ---- Seasons and holidays (settings in content/seasons.toml) ----
// Picked from the visitor's date. Preview with ?season=fall, ?holiday=halloween
// or ?holiday=none.
function pickTheme(data) {
  const params = new URLSearchParams(location.search);
  const now = new Date();
  const month = now.getMonth() + 1;
  const wantSeason = params.get('season')?.toLowerCase();
  const wantHoliday = params.get('holiday')?.toLowerCase();
  const season = data.seasons.find((s) => s.id === wantSeason)
    ?? data.seasons.find((s) => s.months.includes(month))
    ?? data.seasons[0];
  const md = (s) => { const [m, d] = s.split('-').map(Number); return m * 100 + d; };
  const today = month * 100 + now.getDate();
  const isOn = (h) => (md(h.start) <= md(h.end)
    ? today >= md(h.start) && today <= md(h.end)
    : today >= md(h.start) || today <= md(h.end));
  let holiday = null;
  if (wantHoliday) holiday = data.holidays.find((h) => h.id === wantHoliday) ?? null;
  else if (!wantSeason) holiday = data.holidays.find(isOn) ?? null;
  const ids = [...new Set([...(holiday?.designs ?? []), ...season.designs])].filter((id) => data.designs[id]);
  const effect = holiday?.effect ?? season.effect;
  return {
    season,
    holiday,
    designs: ids.map((id) => ({ id, ...data.designs[id] })),
    effect: effect === 'none' ? null : effect,
    accent: holiday?.accent ?? season.accent,
    shades: holiday?.shades?.length ? holiday.shades : season.shades,
    greeting: holiday?.greeting ?? season.greeting,
    heroWord: holiday?.hero_word ?? season.hero_word,
    extras: pickExtras(season, holiday),
    title: holiday ? `${holiday.name} \u00b7 ${season.name} collection` : `${season.name} collection`,
  };
}

// ---- Polish shades: the chosen colour pours down the top section and paints the site ----
const INK = '#171012';
const luminance = (hex) => [1, 3, 5]
  .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);

function setShade({ name, color }) {
  const readsOnWhite = 1.05 / (luminance(color) + 0.05) >= 4.5;
  const root = document.documentElement.style;
  root.setProperty('--c', color);
  root.setProperty('--on', readsOnWhite ? '#ffffff' : INK); // text on the shade
  root.setProperty('--c-text', readsOnWhite ? color : INK); // the shade as text on white
  const label = document.getElementById('shade-name'); // only on the home page
  if (label) label.textContent = name;
  document.querySelectorAll('.shades button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.shade === color)));
  window.Pour?.to(color);
}

function shadePicker(shades) {
  setShade(shades[0]);
  const box = document.getElementById('shade-box');
  if (!box) return;
  box.querySelector('.shades').append(...shades.map((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.shade = s.color;
    b.style.setProperty('--s', s.color);
    b.setAttribute('aria-label', s.name);
    b.addEventListener('click', () => setShade(s));
    return b;
  }));
  box.hidden = false;
}

// ---- Apply the season everywhere: colours, greeting, headline, falling effect ----
const themeEl = document.getElementById('theme-data');
const theme = themeEl ? pickTheme(JSON.parse(themeEl.textContent)) : null;
if (theme) {
  const root = document.documentElement;
  root.style.setProperty('--season', theme.accent);
  root.dataset.season = theme.season.id;
  shadePicker(theme.shades);
  if (theme.holiday) root.dataset.holiday = theme.holiday.id;
  const greet = document.getElementById('season-greeting');
  if (greet && theme.greeting) {
    document.getElementById('greeting-text').textContent = theme.greeting;
    greet.hidden = false;
  }
  const word = document.getElementById('hero-word');
  if (word && theme.heroWord) word.textContent = theme.heroWord;
  const link = document.getElementById('season-link');
  if (link) {
    link.textContent = `See the ${(theme.holiday ?? theme.season).name} collection`;
    link.hidden = false;
  }
  const fx = document.getElementById('hero-fx');
  if (fx && theme.effect) heroEffect(fx, theme.effect);
  const hero = document.querySelector('.hero');
  const booking = document.querySelector('.hero .btn-gold')?.href ?? '#';
  const data = JSON.parse(themeEl.textContent);
  // The extras make the top section taller. Someone who opened a link such as
  // /#about would then stop short of it, so go there again unless they've moved.
  let moved = false;
  for (const e of ['wheel', 'touchstart', 'keydown', 'mousedown']) addEventListener(e, () => { moved = true; }, { once: true, passive: true });
  const spot = location.hash && document.getElementById(location.hash.slice(1));
  const startDelights = () => import(`./delight.js${VERSION}`).then((m) => {
    m.startDelights(theme, data, { booking });
    if (spot?.matches('section') && !moved) spot.scrollIntoView();
  }).catch(() => {});
  if (!hero) { /* the extras belong to the home page */ }
  else if ('requestIdleCallback' in window) requestIdleCallback(startDelights, { timeout: 2000 });
  else setTimeout(startDelights, 800);
  if (hero && theme.extras.flyby) {
    import(`./flyby.js${VERSION}`).then((m) => { window.flyby = m.startFlyby(hero, { kind: theme.extras.flyby }); }).catch(() => {});
  }
}

// ---- 3D display: Nails, Lashes and Waxing, loaded when close to the screen ----
const stage = document.getElementById('hand-stage');
if (stage && theme) {
  const studioEl = stage.closest('.studio');
  document.getElementById('season-title').textContent = theme.title;

  // Services
  const serviceButtons = [...stage.querySelectorAll('.service-picker button')];
  const panels = [...studioEl.querySelectorAll('.service-panel')];
  serviceButtons.forEach((b) => {
    if (b.dataset.service === theme.season.featured) b.querySelector('.season-pick').hidden = false;
  });
  let studio = null;
  function showService(id, { fromStudio = false } = {}) {
    studioEl.dataset.service = id;
    serviceButtons.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.service === id)));
    panels.forEach((p) => { p.hidden = p.dataset.panel !== id; });
    if (studio && !fromStudio) studio.setService(id);
  }
  serviceButtons.forEach((b) => b.addEventListener('click', () => showService(b.dataset.service)));

  // Nails: this season's designs, mixable per finger.
  const picker = studioEl.querySelector('.design-picker');
  const designButtons = theme.designs.map((d, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(i === 0));
    b.setAttribute('aria-label', d.name);
    b.dataset.design = d.id;
    b.style.setProperty('--swatch', d.swatch);
    picker.append(b);
    return b;
  });
  const designs = Object.fromEntries(theme.designs.map((d) => [d.id, d]));
  const fingerButtons = [...studioEl.querySelectorAll('.finger-picker:not(.lash-picker) button')];
  const caption = document.getElementById('design-caption');
  const FINGER_NAMES = ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'];
  const fingerDesign = Array(5).fill(theme.designs[0]?.id);
  let finger = null; // null = all fingers

  function render() {
    fingerButtons.forEach((b) => {
      const f = b.dataset.finger === 'all' ? null : Number(b.dataset.finger);
      b.setAttribute('aria-checked', String(f === finger));
    });
    const current = finger === null
      ? (fingerDesign.every((d) => d === fingerDesign[0]) ? fingerDesign[0] : null)
      : fingerDesign[finger];
    designButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.design === current)));
    caption.textContent = finger === null
      ? (current ? designs[current].name : 'Your mix')
      : `${FINGER_NAMES[finger]} \u00b7 ${designs[current].name}`;
  }
  function paint(i) {
    studio?.setPattern(i, designs[fingerDesign[i]].fingers[i]);
  }
  function selectFinger(f, { fromStudio = false } = {}) {
    finger = f;
    if (studio && !fromStudio) studio.focusFinger(f);
    render();
  }
  fingerButtons.forEach((b) => b.addEventListener('click', () => {
    selectFinger(b.dataset.finger === 'all' ? null : Number(b.dataset.finger));
  }));
  designButtons.forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.design;
    for (let i = 0; i < 5; i++) {
      if (finger === null || finger === i) {
        fingerDesign[i] = id;
        paint(i);
      }
    }
    render();
  }));

  // Lashes
  const lashButtons = [...studioEl.querySelectorAll('.lash-picker button')];
  const lashCaption = document.getElementById('lash-caption');
  let lashStyle = lashButtons[0]?.dataset.lash;
  lashButtons.forEach((b) => b.addEventListener('click', () => {
    lashStyle = b.dataset.lash;
    lashButtons.forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    lashCaption.textContent = b.dataset.text;
    studio?.setLashStyle(lashStyle);
  }));

  const dropControls = () => {
    stage.querySelector('.service-picker')?.classList.add('static');
    studioEl.querySelector('.finger-picker:not(.lash-picker)')?.remove();
  };
  const load = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    load.disconnect();
    try {
      const { mountStudio } = await import(`./studio3d.js${VERSION}`);
      const labels = Object.fromEntries(serviceButtons.map((b) => [b.dataset.service, b]));
      studio = mountStudio(document.getElementById('hand3d'), {
        labels,
        service: studioEl.dataset.service,
        effect: theme.effect,
        onReady: () => stage.classList.add('hand-ready'),
        onFocusChange: (f) => selectFinger(f, { fromStudio: true }),
        onService: (id) => showService(id, { fromStudio: true }),
      });
      if (studio) {
        for (let i = 0; i < 5; i++) paint(i);
        if (lashStyle) studio.setLashStyle(lashStyle);
        if (finger !== null) studio.focusFinger(finger);
      } else {
        dropControls();
      }
    } catch (err) {
      console.warn('3D display unavailable, showing still version', err);
      dropControls();
    }
  }, { rootMargin: '300px' });
  load.observe(stage);
  render();
}
