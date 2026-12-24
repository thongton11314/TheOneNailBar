// Serves the GitHub Pages site on theonenailbaraubrey.com. It runs on Cloudflare
// as the Worker "theonenailbar" and passes each request on to GitHub Pages, so a
// push to `main` updates the domain too. Changes to this file have to be
// uploaded to Cloudflare; the GitHub workflow doesn't do it.
const ORIGIN = 'https://thongton11314.github.io/TheOneNailBar';
const HOST = 'theonenailbaraubrey.com';

// Pages of the old WordPress site, and where their content is now.
const OLD_PAGES = {
  '/services': '/#services',
  '/gallery': '/#gallery',
  '/about-us': '/#about',
  '/contact-us': '/#visit',
  '/sitemap_index.xml': '/sitemap.xml',
};

// Pages the salon's QR codes, app and text messages link to. The site has them
// without a slash at the end, so an address with one is sent there.
const SLASH = /^\/(qr-code|privacy-policy|terms-of-service)\/+$/;

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.hostname === `www.${HOST}` || (url.hostname === HOST && url.protocol === 'http:')) {
      return Response.redirect(`https://${HOST}${url.pathname}${url.search}`, 301);
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    }
    const old = OLD_PAGES[url.pathname.replace(/\/+$/, '')];
    if (old) return Response.redirect(url.origin + old, 302);
    const slash = url.pathname.match(SLASH);
    if (slash) return Response.redirect(`${url.origin}/${slash[1]}${url.search}`, 301);

    const headers = new Headers();
    for (const name of ['accept', 'if-none-match', 'if-modified-since', 'range']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const page = await fetch(ORIGIN + url.pathname, { method: request.method, headers, redirect: 'manual' });
    // Any other address that doesn't exist goes to the home page.
    if (page.status === 404 && request.headers.get('accept')?.includes('text/html')) {
      return Response.redirect(`${url.origin}/`, 302);
    }
    return page;
  },
};
