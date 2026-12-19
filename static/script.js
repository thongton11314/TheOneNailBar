document.documentElement.classList.add('js');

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

// Footer year
document.getElementById('year').textContent = new Date().getFullYear();

// Highlight today's row in the hours table (rows run Monday..Sunday)
const rows = document.querySelectorAll('.hours tbody tr');
const dayIndex = (new Date().getDay() + 6) % 7; // JS: 0 = Sunday
if (rows[dayIndex]) rows[dayIndex].classList.add('today');

// ---- Falling effect over the top photo (snow, petals, leaves, sparkles, hearts, embers) ----
const FX = {
  snow: { colors: ['#b9cfe6', '#d6e3f2', '#9fb9d6'], size: [1.5, 4], speed: [18, 50], shape: 'dot', density: 1 },
  petals: { colors: ['#f7c6d4', '#f4a7bd', '#fde4ec'], size: [5, 9], speed: [20, 45], shape: 'petal', density: 0.55 },
  leaves: { colors: ['#d9622b', '#b8361c', '#e3a232', '#a8501f'], size: [7, 12], speed: [25, 55], shape: 'leaf', density: 0.45 },
  sparkles: { colors: ['#e0b860', '#c99a3f', '#f5c46b'], size: [3, 7], speed: [-6, -18], shape: 'star', density: 0.6 },
  hearts: { colors: ['#ff6b8f', '#d61f4b', '#ffc2d1'], size: [6, 11], speed: [-10, -26], shape: 'heart', density: 0.4 },
  embers: { colors: ['#ff8a00', '#ffb347', '#a46bff', '#8bff2a'], size: [1.5, 3.5], speed: [-12, -30], shape: 'glow', density: 0.8 },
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
      for (let i = 0; i <= 30; i++) {
        const a = (i / 30) * Math.PI * 2;
        const r = p.s * (0.6 + 0.4 * Math.abs(Math.cos(a * 2.5)));
        g.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
      }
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
    tint: holiday?.tint ?? holiday?.accent ?? season.tint ?? season.accent,
    greeting: holiday?.greeting ?? season.greeting,
    heroWord: holiday?.hero_word ?? season.hero_word,
    extras: pickExtras(season, holiday),
    title: holiday ? `${holiday.name} \u00b7 ${season.name} collection` : `${season.name} collection`,
  };
}

// ---- Apply the season everywhere: colours, greeting, headline, falling effect ----
const themeEl = document.getElementById('theme-data');
const theme = themeEl ? pickTheme(JSON.parse(themeEl.textContent)) : null;
if (theme) {
  const root = document.documentElement;
  root.style.setProperty('--season', theme.accent);
  root.style.setProperty('--season-tint', theme.tint);
  root.dataset.season = theme.season.id;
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
    link.textContent = `See the ${(theme.holiday ?? theme.season).name} collection \u2192`;
    link.hidden = false;
  }
  const fx = document.getElementById('hero-fx');
  if (fx && theme.effect) heroEffect(fx, theme.effect);
  const booking = document.querySelector('.hero .btn-gold')?.href ?? '#';
  const data = JSON.parse(themeEl.textContent);
  const startDelights = () => import('./delight.js').then((m) => m.startDelights(theme, data, { booking })).catch(() => {});
  if ('requestIdleCallback' in window) requestIdleCallback(startDelights, { timeout: 2000 });
  else setTimeout(startDelights, 800);
  const hero = document.querySelector('.hero');
  if (hero && theme.extras.flyby) {
    import('./flyby.js').then((m) => { window.flyby = m.startFlyby(hero, { kind: theme.extras.flyby }); }).catch(() => {});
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
      const { mountStudio } = await import('./studio3d.js');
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
