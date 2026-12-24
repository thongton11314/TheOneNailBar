// Serves the GitHub Pages site on theonenailbaraubrey.com. It runs on Cloudflare
// as the Worker "theonenailbar" and passes each request on to GitHub Pages, so a
// push to `main` updates the domain too. Changes to this file have to be
// uploaded to Cloudflare; the GitHub workflow doesn't do it.
//
// It also counts taps on the booking and phone links (sent by static/script.js)
// and shows the numbers at /taps?key=TAPS_KEY. That needs two bindings, which
// every upload has to keep: DB, the D1 database "theonenailbar-taps" (table in
// cloudflare/taps.sql), and TAPS_KEY, a secret. Without them the site still works.
const ORIGIN = 'https://thongton11314.github.io/TheOneNailBar';
const HOST = 'theonenailbaraubrey.com';

// Pages the site has without a slash at the end, so an address with one is sent
// there. The first four are the old WordPress pages that search engines know;
// the salon's QR codes, app and text messages link to the others.
const SLASH = /^\/(services|gallery|about-us|contact-us|qr-code|privacy-policy|terms-of-service)\/+$/;

// Counts taps per day, page and kind only: nothing about who tapped is stored.
const TAP_PAGES = ['/', '/services', '/gallery', '/about-us', '/contact-us'];
const TAP_KINDS = ['book', 'call'];
const salonDay = (time) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(time);

async function countTap(request, env) {
  const [kind, page] = (await request.text()).slice(0, 60).split(' ');
  if (request.headers.get('origin') !== `https://${HOST}` || !TAP_KINDS.includes(kind) || !TAP_PAGES.includes(page)) {
    return new Response(null, { status: 400 });
  }
  try {
    await env.DB.prepare('INSERT INTO taps (day, page, kind, n) VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1')
      .bind(salonDay(Date.now()), page, kind).run();
  } catch (error) {
    console.error('tap not counted', error);
  }
  return new Response(null, { status: 204 });
}

async function tapsPage(env) {
  const { results } = await env.DB.prepare('SELECT day, page, kind, n FROM taps ORDER BY day').all();
  // The last 30 salon days, today first. Noon keeps clock changes from skipping a day.
  const today = salonDay(Date.now());
  const days = Array.from({ length: 30 }, (_, i) => new Date(Date.parse(`${today}T12:00Z`) - i * 864e5).toISOString().slice(0, 10));
  const sum = (kind, keep) => results.reduce((n, r) => (r.kind === kind && keep(r) ? n + r.n : n), 0);
  const cells = (keep) => TAP_KINDS.map((kind) => `<td>${sum(kind, keep)}</td>`).join('');
  const table = (first, rows) => `<table><thead><tr><th>${first}</th><th>Booking</th><th>Phone</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
  const label = (day) => new Date(`${day}T12:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const names = { '/': 'Home', '/services': 'Services', '/gallery': 'Gallery', '/about-us': 'About', '/contact-us': 'Contact' };
  const body = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Booking and call taps</title><style>
body{font:17px/1.5 system-ui,sans-serif;color:#171012;max-width:34rem;margin:0 auto;padding:2rem 1.2rem 4rem}
h1{font-size:1.7rem;margin:0}h2{font-size:1.15rem;margin:2.4rem 0 .4rem}p{color:#5c4e51;margin:.4rem 0 1.4rem}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{padding:.55rem 0;border-bottom:1px solid #ddd5d2;text-align:right}
th:first-child{text-align:left}thead th{color:#5c4e51;font-weight:500}tbody th{font-weight:400}.total td{font-size:1.4rem;font-weight:600}
</style></head><body><h1>Booking and call taps</h1>
<p>How many times visitors tapped a Reserve button or the phone number on the website. A tap opens the booking page or the phone. It doesn't mean they finished booking.</p>
<div class="total">${table('', [
    `<tr><th>Today</th>${cells((r) => r.day === today)}</tr>`,
    `<tr><th>Last 7 days</th>${cells((r) => r.day >= days[6])}</tr>`,
    `<tr><th>Last 30 days</th>${cells((r) => r.day >= days[29])}</tr>`,
    `<tr><th>Since ${results.length ? label(results[0].day) : 'the start'}</th>${cells(() => true)}</tr>`,
  ])}</div>
<h2>By page, last 30 days</h2>${table('Page', TAP_PAGES.map((page) => `<tr><th>${names[page]}</th>${cells((r) => r.page === page && r.day >= days[29])}</tr>`))}
<h2>By day</h2>${table('Day', days.map((day) => `<tr><th>${label(day)}</th>${cells((r) => r.day === day)}</tr>`))}
</body></html>`;
  return new Response(body, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex' },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === `www.${HOST}` || (url.hostname === HOST && url.protocol === 'http:')) {
      return Response.redirect(`https://${HOST}${url.pathname}${url.search}`, 301);
    }
    if (request.method === 'POST' && url.pathname === '/tap') return countTap(request, env);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    }
    if (url.pathname === '/taps' && env.TAPS_KEY && url.searchParams.get('key') === env.TAPS_KEY) return tapsPage(env);
    if (url.pathname === '/sitemap_index.xml') return Response.redirect(`${url.origin}/sitemap.xml`, 301);
    const slash = url.pathname.match(SLASH);
    if (slash) return Response.redirect(`${url.origin}/${slash[1]}${url.search}`, 301);

    const headers = new Headers();
    for (const name of ['accept', 'if-none-match', 'if-modified-since', 'range']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    // Styles and scripts are linked with a version, like gallery.js?v=1a2b…, that
    // changes with their content. Passing it on makes Cloudflare fetch the new
    // file right away instead of keeping the old one for hours.
    const version = url.searchParams.get('v') ?? '';
    const query = /^[0-9a-f]{16}$/.test(version) ? `?v=${version}` : '';
    const page = await fetch(ORIGIN + url.pathname + query, { method: request.method, headers, redirect: 'manual' });
    // Any other address that doesn't exist goes to the home page. The query is
    // kept, because Google Ads puts its click ID there.
    if (page.status === 404 && request.headers.get('accept')?.includes('text/html')) {
      return Response.redirect(`${url.origin}/${url.search}`, 302);
    }
    return page;
  },
};
