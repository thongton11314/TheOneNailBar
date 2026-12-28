// The salon's private numbers page. The Worker serves it at /taps?key=... and
// gives the totals at /taps/data (see cloudflare/worker.js).
(() => {
  const main = document.getElementById('insights');
  const names = JSON.parse(document.getElementById('names').textContent);
  const key = new URLSearchParams(location.search).get('key');
  const buttons = [...document.querySelectorAll('.period button')];
  const PAGES = {
    '/': 'Home', '/services': 'Services', '/gallery': 'Gallery', '/about-us': 'About', '/contact-us': 'Contact',
    '/qr-code': 'QR code page', '/privacy-policy': 'Privacy policy', '/terms-of-service': 'Terms',
  };
  const FROM = {
    google: 'Google', search: 'Other search engines', instagram: 'Instagram', facebook: 'Facebook',
    assistant: 'AI assistants', qr: 'Your QR codes', ad: 'Ads', yelp: 'Yelp', other: 'Other websites', direct: 'Typed in or unknown',
  };
  // The same inside a sentence.
  const FROM_INLINE = { search: 'other search engines', qr: 'your QR codes', ad: 'your ads', other: 'other websites' };
  const OTHER = { map: 'Directions', review: 'Reviews', instagram: 'Instagram', facebook: 'Facebook', yelp: 'Yelp', email: 'Email' };
  const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const HOURS = [['Before 9 AM', 0, 9], ['9–12', 9, 12], ['12–3', 12, 15], ['3–6', 15, 18], ['6–9', 18, 21], ['After 9 PM', 21, 24]];

  // The page's own text, in the language chosen at the top. {name} is filled in from `values`.
  let lang = 'en';
  try { lang = localStorage.getItem('insights-lang') === 'vi' ? 'vi' : 'en'; } catch { /* private browsing */ }
  const t = (text, values = {}) => ((lang === 'vi' && window.VI?.[text]) || text).replace(/\{(\w+)\}/g, (_, name) => values[name]);

  const esc = (text) => String(text).replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
  const num = (n) => n.toLocaleString('en-US');
  const many = (n, one, more = `${one}s`) => `${num(n)} ${lang === 'vi' ? t(one) : n === 1 ? one : more}`;
  const date = (day, options = { month: 'short', day: 'numeric' }) => new Date(`${day}T12:00Z`).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', { ...options, timeZone: 'UTC' });
  const add = (rows) => rows.reduce((sum, row) => sum + row, 0);
  const card = (title, note, body, wide = '') => `<section class="card ${wide}"><h2>${t(title)}</h2>${note ? `<p class="note">${t(note)}</p>` : ''}${body}</section>`;

  function ranked(head, rows, { empty = 'Nothing yet.', tone = '' } = {}) {
    if (!rows.length) return `<p class="empty">${t(empty)}</p>`;
    const most = Math.max(...rows.map((row) => row[1]));
    return `<table><thead><tr>${head.map((h, i) => `<th scope="col"${i > 1 ? ' class="wrap"' : ''}>${t(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(([name, ...values]) =>
      `<tr><th scope="row">${esc(t(name))}<span class="bar ${tone}" style="width:${most ? (values[0] / most) * 100 : 0}%"></span></th>${values.map((n) => `<td>${num(n)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }

  // Bars for `spans` of days, each { name, short } with its values in `series`.
  function columns(spans, series, low = '') {
    const sums = spans.map((_, i) => add(series.map((s) => s.values[i])));
    const most = Math.max(1, ...sums);
    const label = (i) => (spans.length <= 7 || i === sums.indexOf(most) ? num(sums[i]) : '');
    const bars = spans.map((span, i) => `<div title="${span.name}: ${series.map((s) => `${s.values[i]} ${t(s.name)}`).join(', ')}"><b>${label(i)}</b>${
      [...series].reverse().filter((s) => s.values[i]).map((s) => `<i class="${s.tone}" style="height:${(s.values[i] / most) * 82}%"></i>`).join('')}</div>`).join('');
    const last = spans.length - 1;
    const marks = last < 7 ? spans : [0, last / 3, (last * 2) / 3, last].map((i) => spans[Math.round(i)]);
    return `<div class="columns ${low}">${bars}</div><div class="days ${last < 7 ? '' : 'long'}">${marks.map((span) => `<span>${span.short}</span>`).join('')}</div>`;
  }

  // The days from `from` to `to`, one by one, or by week or month when there are many.
  // Weeks end today, so the first one can be shorter.
  function split(from, to) {
    const days = [];
    for (let t = Date.parse(`${from}T12:00Z`); t <= Date.parse(`${to}T12:00Z`); t += 864e5) days.push(new Date(t).toISOString().slice(0, 10));
    if (days.length <= 31) {
      const short = days.length <= 7 ? { weekday: 'short' } : undefined;
      return ['day', days.map((day) => ({ days: [day], name: date(day, { weekday: 'short', month: 'short', day: 'numeric' }), short: date(day, short) }))];
    }
    const unit = days.length <= 180 ? 'week' : 'month';
    const groups = new Map();
    days.forEach((day, i) => {
      const group = unit === 'week' ? Math.floor((days.length - 1 - i) / 7) : day.slice(0, 7);
      groups.set(group, [...(groups.get(group) ?? []), day]);
    });
    return [unit, [...groups.values()].map((list) => ({
      days: list,
      name: unit === 'month' ? date(list[0], { month: 'long', year: 'numeric' }) : list.length > 1 ? `${date(list[0])} – ${date(list.at(-1))}` : date(list[0]),
      short: date(list[0], unit === 'month' ? { month: 'short' } : undefined),
    }))];
  }

  function show(data) {
    const { days, today, start, first } = data;
    const period = t({ 1: 'today', 7: 'in the last 7 days', 30: 'in the last 30 days', 90: 'in the last 90 days', 180: 'in the last 180 days', 365: 'in the last year' }[days]);
    const earlier = t({ 1: 'yesterday', 7: 'in the 7 days before', 30: 'in the 30 days before', 90: 'in the 90 days before', 180: 'in the 180 days before', 365: 'in the year before' }[days]);
    const tapSum = (kind, keep = () => true) => add(data.taps.filter((r) => r.kind === kind && r.day >= start && keep(r)).map((r) => r.n));
    const tapBefore = (kind) => add(data.taps.filter((r) => r.kind === kind && r.day < start).map((r) => r.n));
    const items = (kind) => data.items.filter((r) => r.kind === kind);
    const sum = (kind, when) => add(items(kind).map((r) => r[when]));
    // Named and sorted; an id the site no longer has is left out.
    const top = (kind, label, most = 99) => items(kind).filter((r) => r.now && label[r.item]).sort((a, b) => b.now - a.now).slice(0, most);

    const visits = sum('from', 'now');
    const led = sum('led', 'now');
    const book = tapSum('book');
    const call = tapSum('call');
    // An earlier period only compares when it was counted in full.
    const whole = (since) => since && data.before > since;
    const change = (now, then, since) => {
      if (days === 1) return whole(since) ? t('Yesterday: {n}', { n: num(then) }) : '';
      if (!whole(since)) return '';
      return t(now === then ? 'Same as {earlier}' : now > then ? 'Up from {n} {earlier}' : 'Down from {n} {earlier}', { n: num(then), earlier });
    };
    const rate = visits >= 20 ? Math.round((led / visits) * 100) : null;
    const from = top('from', FROM);
    const services = top('service', names.service);
    const looks = top('look', names.look, 6);

    // The short version, in words
    let said = t(visits && first.visits < start ? '{book} and {call} {period}, from {visits}.' : '{book} and {call} {period}.', {
      book: `<b>${many(book, 'booking tap')}</b>`, call: `<b>${many(call, 'phone tap')}</b>`, period, visits: many(visits, 'visit'),
    });
    const then = tapBefore('book') + tapBefore('call');
    if (days > 1 && whole(first.taps)) {
      const now = book + call;
      said += ` ${t(now === then ? "That's the same as {earlier}." : now > then ? "That's {n} more than {earlier}." : "That's {n} fewer than {earlier}.", { n: num(Math.abs(now - then)), earlier })}`;
    }
    const likes = [];
    if (visits >= 20) {
      const best = from.filter((r) => r.item !== 'direct')[0];
      if (best) likes.push(t('Most visitors we can trace came from {from}.', { from: t(FROM_INLINE[best.item] ?? FROM[best.item]) }));
      if (services[0]) likes.push(t('{service} got the most attention on the price list.', { service: esc(t(names.service[services[0].item])) }));
      if (looks[0]) likes.push(t('The most opened photo was {photo}.', { photo: esc(names.look[looks[0].item][0]) }));
    } else likes.push(t('There are too few visits so far to say more. The picture gets clearer with time.'));
    const summary = `<section class="card summary wide"><p>${said}</p><p>${likes.join(' ')}</p></section>`;

    const tile = (name, value, note, tone, big = '') => `<div class="card tile ${big}"><p>${tone ? `<span class="key ${tone}"></span>` : ''}${t(name)}</p><strong>${value}</strong><p class="note">${note}</p></div>`;
    const tiles = `<div class="tiles wide">${
      tile('Booking taps', num(book), change(book, tapBefore('book'), first.taps), 'book', 'main')}${
      tile('Phone taps', num(call), change(call, tapBefore('call'), first.taps), 'call', 'main')}${
      tile('Visits', num(visits), change(visits, sum('from', 'before'), first.visits))}${
      tile('Visits that led to a tap', rate === null ? '–' : `${rate}%`, t(rate === null ? 'Shows after 20 visits' : '{n} of every 100 visits tapped Reserve or the phone number', { n: rate }))}</div>`;

    // Interest, out of the visits counted since this began.
    const interest = (when) => {
      const n = Object.fromEntries(items('visit').map((r) => [r.item, r[when]]));
      const all = n.start ?? 0;
      return { all, stayed: n.stayed ?? 0, pages: n.pages ?? 0, left: Math.max(0, all - (n.engaged ?? 0)) };
    };
    const [seen, seenBefore] = [interest('now'), interest('before')];
    const part = (n, of) => Math.round((n / of) * 100);
    const kinds = [['Stayed 30 seconds or longer', seen.stayed], ['Looked at more than one page', seen.pages], ['Left quickly without doing anything', seen.left]];
    let stay = '';
    if (seen.all >= 20) {
      const [now, then] = [part(seen.stayed, seen.all), seenBefore.all >= 20 && whole(first.interest) ? part(seenBefore.stayed, seenBefore.all) : null];
      stay = t(then === null ? '{now}% of visits stayed 30 seconds or longer.'
        : now === then ? '{now}% of visits stayed 30 seconds or longer, the same as {earlier}.'
        : now > then ? '{now}% of visits stayed 30 seconds or longer, up from {then}% {earlier}.'
        : '{now}% of visits stayed 30 seconds or longer, down from {then}% {earlier}.', { now, then, earlier });
    }
    const interested = card('Are visitors interested?', `${first.interest > start ? `${t('Counted from {date}.', { date: date(first.interest, { month: 'long', day: 'numeric' }) })} ` : ''}${t('A visit can be in both of the first two. “Left quickly” means under 30 seconds, one page, and no taps.')}`, seen.all ? `
      ${stay ? `<p class="lead">${stay}</p>` : ''}
      <table><thead><tr><th scope="col">${t('Out of {visits}', { visits: many(seen.all, 'visit') })}</th><th scope="col">${t('Visits')}</th>${stay ? `<th scope="col">${t('Share')}</th>` : ''}</tr></thead><tbody>${kinds.map(([name, n]) =>
        `<tr><th scope="row">${t(name)}<span class="bar" style="width:${Math.min(100, (n / seen.all) * 100)}%"></span></th><td>${num(n)}</td>${stay ? `<td>${part(n, seen.all)}%</td>` : ''}</tr>`).join('')}</tbody></table>` : `<p class="empty">${t('Nothing yet.')}</p>`, 'wide');

    let trend = '';
    if (days > 1) {
      // The long views leave out the time before counting began.
      const [unit, spans] = split(days > 30 && first.taps > start ? first.taps : start, today);
      const byDay = (rows) => {
        const sums = {};
        rows.forEach((r) => { sums[r.day] = (sums[r.day] ?? 0) + r.n; });
        return spans.map((span) => add(span.days.map((day) => sums[day] ?? 0)));
      };
      const [books, calls] = ['book', 'call'].map((kind) => byDay(data.taps.filter((r) => r.kind === kind && r.day >= start)));
      const seen = byDay(data.visits);
      const title = { day: 'Day by day', week: 'Week by week', month: 'Month by month' }[unit];
      const note = [
        days > 30 && first.taps > start && t('Counted from {date}.', { date: date(first.taps, { month: 'long', day: 'numeric', year: 'numeric' }) }),
        unit !== 'day' && t(unit === 'month' ? 'The first and last month can be incomplete.' : 'The first week can be shorter.'),
      ].filter(Boolean).join(' ');
      trend = card(title, note, `
        <div class="legend"><span><span class="key book"></span>${t('Booking taps')}</span><span><span class="key call"></span>${t('Phone taps')}</span></div>
        ${columns(spans, [{ name: 'booking', tone: 'book', values: books }, { name: 'phone', tone: 'call', values: calls }])}
        <h3>${t('Visits')}</h3>${columns(spans, [{ name: 'visits', tone: '', values: seen }], 'low')}
        <details><summary>${t(`See every ${unit} as a list`)}</summary><table><thead><tr><th scope="col">${t(unit[0].toUpperCase() + unit.slice(1))}</th><th scope="col">${t('Booking')}</th><th scope="col">${t('Phone')}</th><th scope="col">${t('Visits')}</th></tr></thead><tbody>${
          spans.map((span, i) => `<tr><th scope="row">${span.name}</th><td>${num(books[i])}</td><td>${num(calls[i])}</td><td>${num(seen[i])}</td></tr>`).reverse().join('')}</tbody></table></details>`, 'wide');
    }

    const ledBy = Object.fromEntries(items('led').map((r) => [r.item, r.now]));
    const sources = card('Where visitors come from', 'And how many of those visits tapped Reserve or the phone number.',
      ranked(['From', 'Visits', 'Tapped'], from.map((r) => [FROM[r.item], r.now, ledBy[r.item] ?? 0])));
    const cityTaps = Object.fromEntries(items('cityled').map((r) => [r.item, r.now]));
    const last = (r) => r.item === 'Other' || r.item === 'Unknown';
    const towns = items('city').filter((r) => r.now).sort((a, b) => last(a) - last(b) || b.now - a.now);
    // The 10 busiest cities; the rest join "Other".
    const shown = towns.filter((r) => !last(r)).slice(0, 10);
    const rest = towns.filter((r) => r.item !== 'Unknown' && !shown.includes(r));
    const cityRows = shown.map((r) => [r.item.replace(/, TX$/, ''), r.now, cityTaps[r.item] ?? 0]);
    if (rest.length) cityRows.push([shown.length ? 'Other cities' : 'Cities with 1 or 2 visits', add(rest.map((r) => r.now)), add(rest.map((r) => cityTaps[r.item] ?? 0))]);
    towns.filter((r) => r.item === 'Unknown').forEach((r) => cityRows.push(['Unknown', r.now, cityTaps.Unknown ?? 0]));
    const cities = card('Where visitors are', "Estimated from the internet connection. Phones often show a bigger city nearby, such as Dallas. “Tapped” means Reserve or the phone number.",
      ranked(['City', 'Visits', 'Tapped'], cityRows));
    const tapPages = Object.entries(PAGES).map(([page, name]) => [name, tapSum('book', (r) => r.page === page), tapSum('call', (r) => r.page === page)])
      .filter((r) => r[1] + r[2]).sort((a, b) => b[1] + b[2] - a[1] - a[2]);
    const where = card('Where they tap', 'The page people were on.', ranked(['Page', 'Booking', 'Phone'], tapPages, { empty: 'No booking or phone taps yet.', tone: 'book' }));
    const pages = card('Most viewed pages', '', ranked(['Page', 'Views'], top('page', PAGES).map((r) => [PAGES[r.item], r.now])));
    const menu = card('Services they look at', 'Tapped on the price list, or kept on screen for 3 seconds or more.',
      ranked(['Service', 'Times'], services.map((r) => [names.service[r.item], r.now])));
    const photos = card('Nail sets they open', '', (looks.length ? `<ol class="looks">${looks.map((r) => {
      const [name, file] = names.look[r.item];
      return `<li><img src="assets/gallery/${esc(file)}" alt="" loading="lazy">${esc(name)}<b>${many(r.now, 'time')}</b></li>`;
    }).join('')}</ol>` : `<p class="empty">${t('No photos opened yet.')}</p>`)
      + `<h3>${t('Groups they choose')}</h3>${ranked(['Group', 'Times'], top('group', names.group, 5).map((r) => [names.group[r.item], r.now]))}`);
    const questions = card('Questions they open', '', ranked(['Question', 'Times'], top('question', names.question).map((r) => [names.question[r.item], r.now]), { empty: 'No questions opened yet.' }));
    const others = card('Other taps', '', ranked(['Tap', 'Times'], Object.entries(OTHER).map(([kind, name]) => [name, tapSum(kind)]).filter((r) => r[1]).sort((a, b) => b[1] - a[1]), { empty: 'No other taps yet.' }));

    const cell = (day, [, lo, hi]) => add(data.hours.filter((h) => Number(h.weekday) === day && h.hour >= lo && h.hour < hi).map((h) => h.n));
    const busiest = Math.max(1, ...WEEK.flatMap((_, day) => HOURS.map((h) => cell(day, h))));
    const phone = add(items('device').filter((r) => r.item === 'phone').map((r) => r.now));
    const devices = sum('device', 'now');
    const times = card('Busy times', 'Visits by day and hour in Aubrey, over the last 30 days. Darker means busier.', `
      <table class="hours"><thead><tr><th></th>${HOURS.map(([name]) => `<th scope="col">${t(name)}</th>`).join('')}</tr></thead><tbody>${[1, 2, 3, 4, 5, 6, 0].map((day) =>
        `<tr><th scope="row">${t(WEEK[day])}</th>${HOURS.map((h) => {
          const n = cell(day, h);
          const share = n / busiest;
          return `<td style="background:color-mix(in srgb, #a30d2d ${Math.round(4 + share * 86)}%, #fff);color:${share > 0.5 ? '#fff' : '#171012'}">${n || ''}</td>`;
        }).join('')}</tr>`).join('')}</tbody></table>
      ${devices ? `<h3>${t('Phone or computer')}</h3><p>${t('{n}% of visits {period} were on a phone or tablet.', { n: Math.round((phone / devices) * 100), period })}</p>` : ''}`);

    // Speed and failures, both counted from the day the first speed came in.
    const SPEEDS = { fast: 'Within 2 seconds', fair: '2 to 4 seconds', slow: 'Over 4 seconds' };
    const speeds = Object.keys(SPEEDS).map((kind) => [SPEEDS[kind], sum(kind, 'now')]);
    const opened = add(speeds.map((r) => r[1]));
    const fast = opened ? Math.floor((speeds[0][1] / opened) * 100) : 0;
    const views = (kind, page) => add(items(kind).filter((r) => r.item === page).map((r) => r.now));
    const slowPages = Object.keys(PAGES).filter((page) => {
      const all = add(Object.keys(SPEEDS).map((kind) => views(kind, page)));
      return all >= 10 && views('fast', page) / all < 0.75;
    });
    const failed = top('failed', PAGES);
    const health = card('Website health', first.speed > start ? t('Counted from {date}.', { date: date(first.speed, { month: 'long', day: 'numeric' }) }) : '', opened || failed.length ? `
      <h3>${t('How fast pages start to show')}</h3>
      ${opened >= 20 ? `<p>${t(fast >= 90 ? 'Fast.' : fast >= 75 ? 'Mostly fast.' : 'Slower than it should be.')} ${t('{n}% of page views started to show within 2 seconds.', { n: fast })}</p>` : ''}
      ${slowPages.length ? `<p>${t('Slowest: {pages}.', { pages: slowPages.map((page) => t(PAGES[page])).join(', ') })}</p>` : ''}
      ${ranked(['Time', 'Page views'], opened ? speeds : [])}
      <h3>${t('Pages that failed to open')}</h3>
      ${ranked(['Page', 'Times'], failed.map((r) => [PAGES[r.item], r.now]), { empty: t('None {period}.', { period }) })}` : `<p class="empty">${t('Nothing yet.')}</p>`, 'wide');

    const ever = Object.fromEntries(data.ever.map((r) => [r.kind, r.n]));
    let off = false;
    try { off = Boolean(localStorage.getItem('count-off')); } catch { /* private browsing */ }
    const about = `<section class="card about wide"><h2>${t('About these numbers')}</h2>
      ${first.taps ? `<p>${t('Since {date}: {book} and {call}.', { date: date(first.taps, { month: 'long', day: 'numeric', year: 'numeric' }), book: many(ever.book ?? 0, 'booking tap'), call: many(ever.call ?? 0, 'phone tap') })}${first.visits ? ` ${t('Visits and everything else count from {date}.', { date: date(first.visits, { month: 'long', day: 'numeric', year: 'numeric' }) })}` : ''}</p>` : ''}
      <p>${t("A tap opens the booking page or the phone. It doesn't show whether someone finished booking, so compare it with your bookings in ABC. The same person can visit and tap more than once.")}</p>
      <p>${t("“Typed in or unknown” also covers apps that don't say where a link came from.")}</p>
      <p>${t(off ? 'Your own visits in this browser are not counted.' : 'Your own visits are counted too. You can leave out this browser.')}</p>
      <button type="button" id="count-off">${t(off ? 'Count my visits again' : "Don't count my visits here")}</button></section>`;

    main.innerHTML = summary + tiles + interested + trend + `<div class="cards wide">${sources + cities + where + pages + menu + photos + questions + times + others}</div>` + health + about;
    document.getElementById('count-off').addEventListener('click', () => {
      try { if (off) localStorage.removeItem('count-off'); else localStorage.setItem('count-off', '1'); } catch { /* private browsing */ }
      show(data);
    });
  }

  const say = (text) => { main.innerHTML = `<p class="card wide">${t(text)}</p>`; };
  // What is on the page now, to show it again in the other language.
  let draw = () => say('Loading the numbers…');
  const languages = [...document.querySelectorAll('.language button')];
  function speak(choice) {
    lang = choice;
    document.documentElement.lang = lang;
    languages.forEach((b) => b.setAttribute('aria-pressed', String(b.lang === lang)));
    document.querySelectorAll('[data-text]').forEach((el) => { el.textContent = t(el.dataset.text); });
    document.title = `${t('Website insights')} | The One Nail Bar`;
    document.querySelector('.period').setAttribute('aria-label', t('Period'));
    draw();
  }
  languages.forEach((b) => b.addEventListener('click', () => {
    try { localStorage.setItem('insights-lang', b.lang); } catch { /* private browsing */ }
    speak(b.lang);
  }));

  async function load(days) {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.days) === days)));
    main.classList.add('busy');
    try {
      const answer = await fetch(`/taps/data?key=${encodeURIComponent(key)}&days=${days}`);
      const data = await answer.json();
      draw = () => show(data);
      draw();
    } catch (error) {
      console.error(error);
      draw = () => say('The numbers could not be loaded. Please try again in a minute.');
      draw();
    }
    main.classList.remove('busy');
  }
  if (!key) draw = () => say('Please open this page with your private link.');
  speak(lang);
  if (!key) return;
  buttons.forEach((b) => b.addEventListener('click', () => load(Number(b.dataset.days))));
  load(7);
})();
