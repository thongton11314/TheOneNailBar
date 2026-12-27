// Serves the GitHub Pages site on theonenailbaraubrey.com. It runs on Cloudflare
// as the Worker "theonenailbar" and passes each request on to GitHub Pages, so a
// push to `main` updates the domain too. Changes to this file have to be
// uploaded to Cloudflare; the GitHub workflow doesn't do it.
//
// It also adds up what static/count.js sends to /tap, and gives the totals to the
// salon's private page, /taps?key=TAPS_KEY (templates/insights.html). That needs
// two bindings, which every upload has to keep: DB, the D1 database
// "theonenailbar-taps" (tables in cloudflare/taps.sql), and TAPS_KEY, a secret.
// Without them the site still works.
const ORIGIN = 'https://thongton11314.github.io/TheOneNailBar';
const HOST = 'theonenailbaraubrey.com';

// Pages the site has without a slash at the end, so an address with one is sent
// there. The first four are the old WordPress pages that search engines know;
// the salon's QR codes, app and text messages link to the others.
const SLASH = /^\/(services|gallery|about-us|contact-us|qr-code|privacy-policy|terms-of-service)\/+$/;

// Only totals are stored, with nothing about who did what. A line is a kind and an
// item: taps are kept by page, and everything else by what it is.
const PAGES = ['/', '/services', '/gallery', '/about-us', '/contact-us', '/qr-code', '/privacy-policy', '/terms-of-service'];
const TAPS = ['book', 'call', 'map', 'review', 'instagram', 'facebook', 'yelp', 'email'];
const FROM = ['google', 'search', 'instagram', 'facebook', 'assistant', 'qr', 'ad', 'yelp', 'other', 'direct'];
const COUNTS = {
  page: (item) => PAGES.includes(item),
  from: (item) => FROM.includes(item),
  led: (item) => FROM.includes(item), // visits that led to a booking or phone tap
  device: (item) => ['phone', 'computer'].includes(item),
  service: (item) => /^[a-z0-9-]{1,40}$/.test(item),
  look: (item) => /^[a-z0-9-]{1,40}$/.test(item),
  group: (item) => /^[a-z0-9-]{1,40}$/.test(item),
  question: (item) => /^[a-z0-9-]{1,60}$/.test(item),
  fast: (item) => PAGES.includes(item), // how soon the page started to show
  fair: (item) => PAGES.includes(item),
  slow: (item) => PAGES.includes(item),
  // Each at most once per visit. 'engaged' is any of: stayed, opened a second page, tapped something.
  visit: (item) => ['start', 'stayed', 'pages', 'engaged'].includes(item),
};
const BOTS = /bot|crawl|spider|headless|lighthouse|preview/i;
const inAubrey = (options) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', ...options }).format(Date.now());
const salonDay = () => inAubrey({ year: 'numeric', month: '2-digit', day: '2-digit' });
const daysBefore = (day, n) => new Date(Date.parse(`${day}T12:00Z`) - n * 864e5).toISOString().slice(0, 10);

// The city Cloudflare estimates from the connection, like "Aubrey, TX".
const cityOf = ({ city, country, regionCode } = {}) => (city ? `${city}, ${country === 'US' && regionCode ? regionCode : country}`.slice(0, 60) : 'Unknown');

async function count(request, env) {
  if (request.headers.get('origin') !== `https://${HOST}`) return new Response(null, { status: 400 });
  if (BOTS.test(request.headers.get('user-agent') ?? '')) return new Response(null, { status: 204 });
  const lines = (await request.text()).slice(0, 400).split('\n').slice(0, 4).map((line) => line.split(' '));
  const day = salonDay();
  const add = [];
  try {
    const tap = env.DB.prepare('INSERT INTO taps (day, page, kind, n) VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1');
    const other = env.DB.prepare('INSERT INTO counts (day, kind, item, n) VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1');
    for (const [kind, item = ''] of lines) {
      if (TAPS.includes(kind) && PAGES.includes(item)) add.push(tap.bind(day, item, kind));
      else if (Object.hasOwn(COUNTS, kind) && COUNTS[kind](item)) add.push(other.bind(day, kind, item));
      else return new Response(null, { status: 400 });
      if (kind === 'from') {
        add.push(other.bind(day, 'hour', inAubrey({ hour: '2-digit', hourCycle: 'h23' })));
        add.push(other.bind(day, 'city', cityOf(request.cf)));
      }
      if (kind === 'led') add.push(other.bind(day, 'cityled', cityOf(request.cf)));
    }
    await env.DB.batch(add);
  } catch (error) {
    console.error('not counted', error);
  }
  return new Response(null, { status: 204 });
}

// A page of the site that GitHub Pages didn't give a visitor.
async function failed(request, page, env) {
  if (!PAGES.includes(page) || BOTS.test(request.headers.get('user-agent') ?? '')) return;
  console.error('page failed', page);
  try {
    await env.DB.prepare("INSERT INTO counts (day, kind, item, n) VALUES (?, 'failed', ?, 1) ON CONFLICT DO UPDATE SET n = n + 1").bind(salonDay(), page).run();
  } catch (error) {
    console.error('not counted', error);
  }
}

// The totals for a number of days in Aubrey, up to today, and for as many days before.
async function totals(url, env) {
  const days = [1, 7, 30, 90, 180, 365].find((n) => String(n) === url.searchParams.get('days')) ?? 7;
  const today = salonDay();
  const start = daysBefore(today, days - 1);
  const before = daysBefore(today, 2 * days - 1);
  const all = (sql, ...values) => env.DB.prepare(sql).bind(...values);
  const answers = await env.DB.batch([
    // Only booking and phone taps are shown by day. The rest is added up, so a year stays small.
    all("SELECT CASE WHEN day < ? THEN ? WHEN kind IN ('book', 'call') THEN day ELSE ? END AS day, page, kind, SUM(n) AS n FROM taps WHERE day >= ? GROUP BY 1, 2, 3", start, before, start, before),
    all('SELECT kind, item, SUM(CASE WHEN day >= ? THEN n ELSE 0 END) AS now, SUM(CASE WHEN day < ? THEN n ELSE 0 END) AS before FROM counts WHERE day >= ? GROUP BY kind, item', start, start, before),
    all("SELECT day, SUM(n) AS n FROM counts WHERE kind = 'from' AND day >= ? GROUP BY day", before),
    all("SELECT strftime('%w', day) AS weekday, item AS hour, SUM(n) AS n FROM counts WHERE kind = 'hour' AND day >= ? GROUP BY 1, 2", daysBefore(today, 29)),
    all("SELECT kind, SUM(n) AS n FROM taps WHERE kind IN ('book', 'call') GROUP BY kind"),
    all("SELECT (SELECT MIN(day) FROM taps) AS taps, (SELECT MIN(day) FROM counts) AS visits, (SELECT MIN(day) FROM counts WHERE kind IN ('fast', 'fair', 'slow')) AS speed, (SELECT MIN(day) FROM counts WHERE kind = 'visit') AS interest"),
  ]);
  const [taps, counted, visits, hours, ever, [first]] = answers.map((answer) => answer.results);
  // A city with fewer than 3 visits is only shown as part of "Other".
  const known = new Set(counted.filter((r) => r.kind === 'city' && r.now >= 3).map((r) => r.item));
  const items = counted.filter((r) => !r.kind.startsWith('city'));
  for (const kind of ['city', 'cityled']) {
    const rows = counted.filter((r) => r.kind === kind);
    items.push(...rows.filter((r) => known.has(r.item)));
    const now = rows.filter((r) => !known.has(r.item)).reduce((n, r) => n + r.now, 0);
    if (now) items.push({ kind, item: 'Other', now, before: 0 });
  }
  return Response.json({ days, today, start, before, taps, items, visits, hours, ever, first }, { headers: PRIVATE });
}
const PRIVATE = { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex' };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === `www.${HOST}` || (url.hostname === HOST && url.protocol === 'http:')) {
      return Response.redirect(`https://${HOST}${url.pathname}${url.search}`, 301);
    }
    if (request.method === 'POST' && url.pathname === '/tap') return count(request, env);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    }
    if (/^\/taps(\/data)?$/.test(url.pathname) && env.TAPS_KEY && url.searchParams.get('key') === env.TAPS_KEY) {
      if (url.pathname === '/taps/data') return totals(url, env);
      const page = await fetch(`${ORIGIN}/insights`);
      return new Response(page.body, { status: page.status, headers: { 'content-type': 'text/html; charset=utf-8', ...PRIVATE } });
    }
    if (url.pathname === '/sitemap_index.xml') return Response.redirect(`${url.origin}/sitemap.xml`, 301);
    // The old site's menu was a picture, which Google still shows.
    if (/^\/wp-content\/.*the-one-menu[^/]*$/i.test(url.pathname)) return Response.redirect(`${url.origin}/services`, 301);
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
    let page;
    try {
      page = await fetch(ORIGIN + url.pathname + query, { method: request.method, headers, redirect: 'manual' });
    } catch (error) {
      ctx.waitUntil(failed(request, url.pathname, env));
      throw error;
    }
    if (page.status >= 400) ctx.waitUntil(failed(request, url.pathname, env));
    // Any other address that doesn't exist goes to the home page. The query is
    // kept, because Google Ads puts its click ID there.
    if (page.status === 404 && request.headers.get('accept')?.includes('text/html')) {
      return Response.redirect(`${url.origin}/${url.search}`, 302);
    }
    return page;
  },
};
