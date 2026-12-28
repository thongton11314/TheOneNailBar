// Counts what visitors do, as totals only (cloudflare/worker.js adds them up and
// /taps shows them): visits and what brought them, pages, booking, phone and other
// taps, the services, photos and questions that get attention, how soon pages start
// to show, and whether a visit stays or leaves quickly. No cookies and nothing about
// who did what. For the length of a visit, the tab remembers only what kind of
// website brought it, its seconds on screen (up to 30) and what it was
// counted for. The preview and the GitHub address don't count, and neither does a
// phone the salon switched off on the /taps page.
(() => {
  const HOST = 'theonenailbaraubrey.com';
  const read = (store, key) => { try { return window[store].getItem(key); } catch { return null; } };
  const write = (key, value) => { try { sessionStorage.setItem(key, value); } catch { /* counts still work */ } };
  if (location.hostname !== HOST || navigator.webdriver || read('localStorage', 'count-off')) return;

  const page = location.pathname;
  const sent = new Set();
  const send = (lines) => navigator.sendBeacon?.('/tap', lines.join('\n'));
  // Attention counts once per page view, taps every time.
  const once = (line) => { if (!sent.has(line)) { sent.add(line); send([line]); } };

  // ---- Is the visitor interested? ----
  // Each is counted once per visit. A visit that is never 'engaged' left quickly.
  function mark(item) {
    const had = read('sessionStorage', 'visit')?.split(' ');
    if (!had) return;
    const add = [...new Set([item, 'engaged'])].filter((name) => !had.includes(name));
    if (!add.length) return;
    write('visit', [...had, ...add].join(' '));
    send(add.map((name) => `visit ${name}`));
  }
  // Seconds on screen, over all pages of the visit.
  const clock = setInterval(() => {
    if (document.visibilityState !== 'visible' || !read('sessionStorage', 'visit')) return;
    const seconds = Number(read('sessionStorage', 'seconds')) + 1;
    write('seconds', seconds);
    if (seconds >= 30) { clearInterval(clock); mark('stayed'); }
  }, 1000);

  // ---- What brought the visitor ----
  const FROM = [
    [/(^|\.)(chatgpt|openai|claude|perplexity|meta)\.(com|ai)$|^(gemini|copilot)\./, 'assistant'],
    [/(^|\.)instagram\.com$/, 'instagram'],
    [/(^|\.)facebook\.com$|^fb\./, 'facebook'],
    [/(^|\.)yelp\./, 'yelp'],
    [/(^|\.)google\.|googlequicksearchbox/, 'google'],
    [/(^|\.)(bing|duckduckgo|yahoo|ecosia|brave)\./, 'search'],
  ];
  function source(host) {
    const query = new URLSearchParams(location.search);
    const tag = (query.get('utm_source') ?? '').toLowerCase();
    if (['gclid', 'gbraid', 'wbraid'].some((id) => query.has(id)) || /cpc|paid|ads/i.test(query.get('utm_medium') ?? '')) return 'ad';
    if (page === '/qr-code') return 'qr';
    const app = /Instagram/.test(navigator.userAgent) ? 'instagram' : /FBA[NV]/.test(navigator.userAgent) ? 'facebook' : '';
    for (const name of [host, tag, tag && `${tag}.com`]) {
      const known = name && FROM.find(([match]) => match.test(name));
      if (known) return known[1];
    }
    return app || (host || tag ? 'other' : 'direct');
  }
  function start() {
    const step = performance.getEntriesByType('navigation')[0]?.type ?? 'navigate';
    if (step !== 'navigate') return; // a reload or the back button is not another view
    let host = '';
    try { host = new URL(document.referrer).hostname; } catch { /* no referrer */ }
    const lines = [`page ${page}`];
    const inside = host === HOST;
    if (!inside && (host || !read('sessionStorage', 'from'))) {
      const from = source(host);
      write('from', from);
      write('led', '');
      write('visit', 'start');
      write('seconds', 0);
      lines.push(`from ${from}`, `device ${matchMedia('(hover: none) and (pointer: coarse)').matches ? 'phone' : 'computer'}`);
      // Without storage a visit can't be followed, and would look like it left.
      if (read('sessionStorage', 'visit')) lines.push('visit start');
    }
    send(lines);
    if (inside) mark('pages');
    speed();
  }
  // How soon the first text or picture showed. A tab opened in the background
  // shows late for another reason, so it is left out.
  function speed() {
    if (document.visibilityState !== 'visible') return;
    try {
      new PerformanceObserver((list, observer) => {
        const paint = list.getEntriesByName('first-contentful-paint')[0];
        if (!paint) return;
        observer.disconnect();
        const wait = paint.startTime - (performance.getEntriesByType('navigation')[0]?.activationStart ?? 0);
        send([`${wait <= 2000 ? 'fast' : wait <= 4000 ? 'fair' : 'slow'} ${page}`]);
      }).observe({ type: 'paint', buffered: true });
    } catch { /* an older browser */ }
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', start, { once: true });
  else start();

  // ---- Taps ----
  const booking = document.querySelector('.site-nav .btn')?.href;
  function tapKind(link) {
    if (link.dataset.tap) return link.dataset.tap;
    // On the QR code page the phone number is there for complaints.
    if (link.protocol === 'tel:') return page === '/qr-code' ? '' : 'call';
    if (link.protocol === 'mailto:') return 'email';
    if (link.href === booking) return 'book';
    const host = link.hostname.replace(/^www\./, '');
    return { 'maps.app.goo.gl': 'map', 'instagram.com': 'instagram', 'facebook.com': 'facebook', 'yelp.com': 'yelp' }[host] ?? '';
  }
  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[href]');
    const kind = link ? tapKind(link) : '';
    if (kind) {
      const lines = [`${kind} ${page}`];
      // Once per visit: this visit led to a booking or phone tap.
      const from = read('sessionStorage', 'from');
      if ((kind === 'book' || kind === 'call') && from && !read('sessionStorage', 'led')) {
        write('led', '1');
        lines.push(`led ${from}`);
      }
      send(lines);
    }
    if (e.target.closest?.('a, button, summary, input, canvas')) mark('engaged');
    const tab = e.target.closest?.('.menu-tabs a');
    if (tab) once(`service ${tab.hash.slice(1)}`);
    const filter = e.target.closest?.('.look-filters button');
    if (filter && filter.dataset.filter !== 'all') once(`group ${filter.dataset.filter}`);
  }, true);

  // ---- Attention ----
  // A part of the price menu counts after 3 seconds in the middle of the screen.
  const timers = new Map();
  const middle = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
    clearTimeout(timers.get(target));
    if (isIntersecting) timers.set(target, setTimeout(() => once(`service ${target.id}`), 3000));
  }), { rootMargin: '-50% 0px -50% 0px' });
  document.querySelectorAll('.menu-card, #drinks').forEach((card) => middle.observe(card));
  document.querySelectorAll('details[data-question]').forEach((box) => box.addEventListener('toggle', () => {
    if (box.open) once(`question ${box.dataset.question}`);
  }));
  document.addEventListener('look', (e) => once(`look ${e.detail}`)); // from gallery.js
})();
