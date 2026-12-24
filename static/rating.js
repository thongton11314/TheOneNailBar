// The live Google rating on /about-us. The Worker (cloudflare/worker.js) asks
// Google for it. The numbers are never saved, because Google's terms don't
// allow that. Each request counts toward Google's free monthly limit, so it is
// only made when the section comes near the screen. If anything fails, the page
// keeps the plain link to the reviews.
(() => {
  const box = document.getElementById('google-rating');
  if (!box) return;

  const show = async () => {
    const response = await fetch('api/google-rating', { cache: 'no-store' });
    if (response.status !== 200) return;
    const { rating, count } = await response.json();
    if (typeof rating !== 'number' || typeof count !== 'number') return;
    document.getElementById('rating-value').textContent = rating.toFixed(1);
    document.getElementById('rating-count').textContent = `out of 5, from ${count.toLocaleString('en-US')} reviews on Google Maps`;
    document.getElementById('rating-fallback').hidden = true;
    box.hidden = false;
  };

  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    show().catch(() => {});
  }, { rootMargin: '300px' });
  near.observe(box.parentElement);
})();
