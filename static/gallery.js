// The nail collection: filters, "show more", and the full-screen viewer.
// Runs after script.js and uses its `theme` and `setShade`. Without scripts, the
// whole grid shows and each photo opens as a plain image.
(() => {
  const grid = document.querySelector('.gallery-grid');
  const filterBar = document.querySelector('.look-filters');
  const viewer = document.getElementById('look-viewer');
  if (!grid || !filterBar || !viewer?.showModal) return;

  const $ = (id) => document.getElementById(id);
  const filters = [...filterBar.querySelectorAll('button')];
  const more = $('look-more');
  const status = $('look-status');
  let looks = [...grid.querySelectorAll('.look')];
  // Design inspiration, in its own sets, never mixed with the photos of finished sets
  const ideaSets = [...document.querySelectorAll('.look-ideas')];
  const ideas = ideaSets.flatMap((s) => [...s.querySelectorAll('.look')]);
  const groups = (look) => look.dataset.in.split(' ');

  // The group for the current holiday or season leads, with its photos first.
  const now = [theme?.holiday?.id, theme?.season.id].filter(Boolean);
  const lead = now
    .map((id) => filters.find((b) => (b.dataset.when ?? '').split(' ').includes(id)))
    .find(Boolean);
  if (lead) {
    filters[0].after(lead);
    const inSeason = (l) => groups(l).includes(lead.dataset.filter);
    looks = [...looks.filter(inSeason), ...looks.filter((l) => !inSeason(l))];
    grid.append(...looks);
  }

  // A look's story belongs to its first group, so it stays out of the others.
  const tellsStory = (l) => Boolean(l.dataset.story) && ['all', groups(l)[0]].includes(filter);

  const pageSize = () => (window.matchMedia('(max-width: 760px)').matches ? 8 : 12);
  // /gallery#wedding opens with that group chosen.
  let filter = filters.find((b) => `#${b.dataset.filter}` === location.hash)?.dataset.filter ?? 'all';
  let expanded = false;
  const matching = () => looks.filter((l) => filter === 'all' || groups(l).includes(filter));

  function render() {
    const found = matching();
    const shown = expanded ? found : found.slice(0, pageSize());
    looks.forEach((l) => { l.hidden = !shown.includes(l); });
    [...looks, ...ideas].forEach((l) => {
      const moment = l.querySelector('.look-moment');
      if (moment) moment.hidden = filter === 'all' || !tellsStory(l);
    });
    filters.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
    ideas.forEach((l) => { l.hidden = !groups(l).includes(filter); });
    ideaSets.forEach((s) => { s.hidden = !s.querySelector('.look:not([hidden])'); });
    more.hidden = shown.length === found.length;
    more.textContent = `Show all ${found.length} looks`;
    return found;
  }
  filters.forEach((b) => b.addEventListener('click', () => {
    filter = b.dataset.filter;
    expanded = false;
    status.textContent = `${render().length} looks`;
    b.scrollIntoView({ block: 'nearest', inline: 'center' });
  }));
  more.addEventListener('click', () => {
    const firstNew = matching()[pageSize()];
    expanded = true;
    render();
    firstNew?.focus({ preventScroll: true });
  });

  // ---- Viewer ----
  let list = [];
  let at = 0;
  let current = null;
  const img = $('viewer-img');
  const note = $('viewer-note');
  const photoNote = note.textContent;

  function show(i) {
    at = (i + list.length) % list.length;
    current = list[at];
    const photo = current.querySelector('img');
    img.src = current.href;
    img.alt = photo.alt;
    const idea = ideas.includes(current);
    $('viewer-count').textContent = `${idea ? 'Design inspiration ' : ''}${at + 1} of ${list.length}`;
    note.textContent = idea
      ? 'This is a design idea, not a photo of a finished set. Bring it to your nail artist, and we’ll make it yours. Each set turns out a little different, and the price depends on length and design.'
      : photoNote;
    $('viewer-name').textContent = current.querySelector('.look-name').textContent;
    $('viewer-text').textContent = photo.alt.replace(/^Design inspiration: /, '');
    const story = tellsStory(current);
    viewer.classList.toggle('has-story', story);
    $('viewer-story').hidden = !story;
    $('viewer-text').hidden = story;
    if (story) {
      $('viewer-moment').textContent = current.querySelector('.look-moment').textContent;
      $('viewer-tale').textContent = current.dataset.story;
    }
    $('viewer-shape').textContent = current.dataset.shape;
    $('viewer-shade').style.setProperty('--s', current.dataset.shade);
    $('viewer-share').textContent = 'Share this look';
    history.replaceState(history.state, '', `#${current.id}`);
    document.dispatchEvent(new CustomEvent('look', { detail: current.id.replace('look-', '') })); // for count.js
    new Image().src = list[(at + 1) % list.length].href;
  }
  const fromLink = () => [...looks, ...ideas].find((l) => `#${l.id}` === location.hash);
  function open(look) {
    if (ideas.includes(look)) {
      if (look.hidden) { [filter] = groups(look); render(); }
      list = ideas.filter((l) => !l.hidden && l.parentElement === look.parentElement);
    } else {
      list = matching();
      if (!list.includes(look)) list = looks;
    }
    if (!viewer.open) viewer.showModal();
    document.documentElement.classList.add('viewer-open');
    viewer.scrollTop = 0;
    show(list.indexOf(look));
  }
  // Opening a photo adds a step to the browser's history, so the phone's own
  // back button or swipe also returns to the collection.
  viewer.addEventListener('close', () => {
    document.documentElement.classList.remove('viewer-open');
    if (history.state?.look) history.back();
    else if (location.hash.startsWith('#look-')) history.replaceState(null, '', location.pathname + location.search);
    if (current?.hidden) { expanded = true; render(); }
    current?.focus();
  });
  window.addEventListener('popstate', () => {
    const look = fromLink();
    if (look) open(look);
    else {
      if (viewer.open) viewer.close();
      history.scrollRestoration = 'auto';
    }
  });
  [grid, ...ideaSets].forEach((box) => box.addEventListener('click', (e) => {
    const look = e.target.closest('.look');
    if (!look || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    history.scrollRestoration = 'manual'; // stay at this photo when coming back
    history.pushState({ look: true }, '', `#${look.id}`);
    open(look);
  }));
  $('viewer-prev').addEventListener('click', () => show(at - 1));
  $('viewer-next').addEventListener('click', () => show(at + 1));
  $('viewer-back').addEventListener('click', () => viewer.close());
  $('viewer-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(at - 1);
    if (e.key === 'ArrowRight') show(at + 1);
  });

  // Swipe between photos
  let from = null;
  const photoBox = viewer.querySelector('.viewer-photo');
  photoBox.addEventListener('touchstart', (e) => {
    from = e.touches.length === 1 ? e.touches[0] : null;
  }, { passive: true });
  photoBox.addEventListener('touchend', (e) => {
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from.clientX;
    const dy = e.changedTouches[0].clientY - from.clientY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) show(at + (dx < 0 ? 1 : -1));
    from = null;
  });

  $('viewer-shade').addEventListener('click', () => {
    const { shade, shadeName } = current.dataset;
    viewer.close();
    setShade({ name: shadeName, color: shade });
    window.scrollTo({ top: 0 });
  });
  $('viewer-share').addEventListener('click', async () => {
    const button = $('viewer-share');
    const url = `${location.origin}${location.pathname}#${current.id}`;
    const title = `${$('viewer-name').textContent} at The One Nail Bar`;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        button.textContent = 'Link copied';
      }
    } catch (err) {
      if (err.name !== 'AbortError') button.textContent = url;
    }
  });

  render();
  // A shared link, like #look-nails-14, opens that photo.
  const shared = fromLink();
  if (shared) open(shared);
})();
