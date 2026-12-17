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

// 3D hand: load only when its section is close to the screen.
const stage = document.getElementById('hand-stage');
if (stage) {
  const picker = document.querySelectorAll('.design-picker button');
  const caption = document.getElementById('design-caption');
  let hand = null;
  let pending = picker[0]?.dataset.design;

  picker.forEach((btn) => btn.addEventListener('click', () => {
    picker.forEach((b) => b.setAttribute('aria-checked', String(b === btn)));
    caption.textContent = btn.dataset.name;
    pending = btn.dataset.design;
    if (hand) hand.setDesign(pending);
  }));

  const loadHand = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    loadHand.disconnect();
    try {
      const { mountHand } = await import('./hand3d.js');
      hand = mountHand(document.getElementById('hand3d'), {
        onReady: () => stage.classList.add('hand-ready'),
      });
      if (hand && pending) hand.setDesign(pending);
    } catch (err) {
      console.warn('3D hand unavailable, showing still version', err);
    }
  }, { rootMargin: '300px' });
  loadHand.observe(stage);
}
