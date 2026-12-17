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
    title: holiday ? `${holiday.name} \u00b7 ${season.name} collection` : `${season.name} collection`,
  };
}

// ---- 3D display: Nails, Lashes and Waxing, loaded when close to the screen ----
const stage = document.getElementById('hand-stage');
const themeEl = document.getElementById('theme-data');
if (stage && themeEl) {
  const theme = pickTheme(JSON.parse(themeEl.textContent));
  const studioEl = stage.closest('.studio');
  document.documentElement.style.setProperty('--season', theme.accent);
  document.documentElement.dataset.season = theme.season.id;
  if (theme.holiday) document.documentElement.dataset.holiday = theme.holiday.id;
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
