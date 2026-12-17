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
  const designButtons = [...document.querySelectorAll('.design-picker button')];
  const fingerButtons = [...document.querySelectorAll('.finger-picker button')];
  const caption = document.getElementById('design-caption');
  const FINGER_NAMES = ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'];
  const nameOf = (id) => designButtons.find((b) => b.dataset.design === id)?.dataset.name ?? '';
  // Design shown on each nail (index, middle, ring, pinky, thumb).
  const fingerDesign = Array(5).fill(designButtons[0]?.dataset.design);
  let finger = null; // null = all fingers
  let hand = null;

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
      ? (current ? nameOf(current) : 'Your mix')
      : `${FINGER_NAMES[finger]} \u00b7 ${nameOf(current)}`;
  }

  function selectFinger(f, { fromHand = false } = {}) {
    finger = f;
    if (hand && !fromHand) hand.focusFinger(f);
    render();
  }

  fingerButtons.forEach((b) => b.addEventListener('click', () => {
    selectFinger(b.dataset.finger === 'all' ? null : Number(b.dataset.finger));
  }));

  designButtons.forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.design;
    if (finger === null) fingerDesign.fill(id);
    else fingerDesign[finger] = id;
    if (hand) hand.setDesign(id, finger);
    render();
  }));

  const loadHand = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    loadHand.disconnect();
    try {
      const { mountHand } = await import('./hand3d.js');
      hand = mountHand(document.getElementById('hand3d'), {
        onReady: () => stage.classList.add('hand-ready'),
        onFocusChange: (f) => selectFinger(f, { fromHand: true }),
      });
      if (hand) {
        fingerDesign.forEach((id, i) => hand.setDesign(id, i));
        if (finger !== null) hand.focusFinger(finger);
      } else {
        document.querySelector('.finger-picker')?.remove();
      }
    } catch (err) {
      console.warn('3D hand unavailable, showing still version', err);
      document.querySelector('.finger-picker')?.remove();
    }
  }, { rootMargin: '300px' });
  loadHand.observe(stage);
  render();
}
