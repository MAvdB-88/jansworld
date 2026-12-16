/**
 * Serves vandenberg.work/jansworld/... from the Cloudflare Pages project "jansworld", so the rest of
 * vandenberg.work stays free for other things. Only the routes in wrangler.toml reach this Worker.
 */

const ORIGIN = 'https://jansworld.pages.dev';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    // The route is vandenberg.work/jansworld* (an exact pattern misses addresses with ?query); leave
    // other paths that merely start with "jansworld" alone
    if (url.pathname !== '/jansworld' && !url.pathname.startsWith('/jansworld/')) {
      return new Response('Not found', { status: 404 });
    }
    if (url.pathname === '/jansworld') {
      return Response.redirect(`${url.origin}/jansworld/${url.search}`, 301);
    }
    const target = new URL(url.pathname + url.search, ORIGIN);
    const response = await fetch(new Request(target, request), { redirect: 'manual' });

    // Keep redirects on this domain instead of sending the browser to pages.dev
    const location = response.headers.get('Location');
    if (location) {
      const moved = new URL(location, target);
      if (moved.origin === ORIGIN) {
        const headers = new Headers(response.headers);
        headers.set('Location', `${url.origin}${moved.pathname}${moved.search}`);
        return new Response(response.body, { status: response.status, headers });
      }
    }
    return response;
  }
};
