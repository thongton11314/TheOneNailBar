// Serves the GitHub Pages site on theonenailbaraubrey.com. It runs on Cloudflare
// as the Worker "theonenailbar" and passes each request on to GitHub Pages, so a
// push to `main` updates the domain too. Changes to this file have to be
// uploaded to Cloudflare; the GitHub workflow doesn't do it.
const ORIGIN = 'https://thongton11314.github.io/TheOneNailBar';
const HOST = 'theonenailbaraubrey.com';

// Pages the site has without a slash at the end, so an address with one is sent
// there. The first four are the old WordPress pages that search engines know;
// the salon's QR codes, app and text messages link to the others.
const SLASH = /^\/(services|gallery|about-us|contact-us|qr-code|privacy-policy|terms-of-service)\/+$/;

// The salon's Google rating for /about-us, asked for fresh each time. Google's
// terms don't allow keeping these numbers, so nothing here is cached. It needs
// two settings on the Worker: the secret GOOGLE_MAPS_KEY and the variable
// GOOGLE_PLACE_ID. Without them, or once Google's daily limit is reached, it
// answers 204 and the page shows a plain link to the reviews.
async function googleRating(request, env) {
  const headers = { 'cache-control': 'no-store' };
  const none = () => new Response(null, { status: 204, headers });
  // Each call counts toward Google's free limit, so only our own pages may ask.
  if (request.method !== 'GET' || request.headers.get('sec-fetch-site') !== 'same-origin') return none();
  if (!env.GOOGLE_MAPS_KEY || !env.GOOGLE_PLACE_ID) return none();
  try {
    const answer = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(env.GOOGLE_PLACE_ID)}`, {
      headers: { 'x-goog-api-key': env.GOOGLE_MAPS_KEY, 'x-goog-fieldmask': 'rating,userRatingCount' },
      signal: AbortSignal.timeout(4000),
    });
    if (!answer.ok) return none();
    const { rating, userRatingCount } = await answer.json();
    if (!rating || !userRatingCount) return none();
    return Response.json({ rating, count: userRatingCount }, { headers });
  } catch {
    return none();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === `www.${HOST}` || (url.hostname === HOST && url.protocol === 'http:')) {
      return Response.redirect(`https://${HOST}${url.pathname}${url.search}`, 301);
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    }
    if (url.pathname === '/api/google-rating') return googleRating(request, env);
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
