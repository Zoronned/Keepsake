// Stores the whole app on the device. Photos, videos and films never pass through here.
const VERSION = '7e22cb9a4f', FILES = {"assets/amiri-arabic-400-normal-OWfI88AO.woff2":"e570f3fd52","assets/amiri-arabic-700-normal-DhnL0bfg.woff2":"5e615c1770","assets/analyze.worker-C8GOMPD7.js":"c0cbd6110d","assets/anton-latin-400-normal-BN8C3kLj.woff2":"5868ee5347","assets/aref-ruqaa-arabic-400-normal-DLay5ZSb.woff2":"c176d2ef65","assets/bodoni-moda-latin-500-normal-DArv6sr4.woff2":"929f7d16be","assets/caveat-latin-600-normal-Bnug-K-Y.woff2":"13e5c1ea99","assets/cormorant-garamond-latin-500-normal-X0buVreZ.woff2":"29861a916d","assets/dev-CG6C3m1-.js":"d22e45eb8d","assets/full.esm-DjxjpC9W.js":"de72297a2a","assets/great-vibes-latin-400-normal-B5DA03An.woff2":"80702a61a2","assets/heic-to-D_6jDjAg.js":"32180e4780","assets/index-42JDxx_u.js":"5a05a846cf","assets/index-DotQgDDe.css":"b7cff189fe","assets/instrument-sans-extra-wght-normal-tfZwbwdb.woff2":"1ee412c371","assets/instrument-sans-latin-ext-wght-normal-8NMZjYNS.woff2":"3b2f38eeaf","assets/instrument-sans-latin-wght-normal-C3if3YWj.woff2":"b9cbb9d1f8","assets/josefin-sans-latin-300-normal-CmwaxqK_.woff2":"a1a9d9c0f6","assets/josefin-sans-latin-400-normal-Cr5ek9A2.woff2":"be5615a1f9","assets/josefin-sans-latin-600-normal-De1mwejF.woff2":"94236e4ae8","assets/playfair-display-latin-600-normal-7b82meI1.woff2":"ecb52048a9","assets/rakkas-arabic-400-normal-DsBHlFNZ.woff2":"cb4500aa61","assets/reverse-DpBdUb65.js":"a8a9cc0f5d","assets/syne-latin-700-normal-DHhoIaZd.woff2":"005c338f19","assets/tajawal-arabic-400-normal-DIrt2kxZ.woff2":"39b223eba8","facefinder.bin":"d8014993e7","icons/apple-touch-icon.png":"3025037c2b","icons/icon-192.png":"3a87828ebf","icons/icon-512.png":"86ee6e1684","icons/maskable-512.png":"8e5d91bad7","index.html":"1bde847220","manifest.webmanifest":"aff12664a8","music/city-lights.m4a":"da898159ee","music/first-light.m4a":"815e42fee8","music/golden-hour.m4a":"fed8590e9a","music/grand-day.m4a":"3f42a544d4","music/little-steps.m4a":"ce6a0c02c6","music/old-film.m4a":"577f9ab058","places.txt":"83e9ecf953","recorder.js":"4dc2175997"}, NAME = 'keepsake-app-' + VERSION;
const keyOf = f => new URL(`./${f}?v=${FILES[f]}`, self.registration.scope).href;
const tell = async m => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(m); };

// Right after an update a host can still hand out an old copy, so only the exact file is kept.
const same = async (r, want) => { const b = await r.arrayBuffer(), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 10); return h === want ? new Response(b, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } }) : null; };

async function store() {
  const cache = await caches.open(NAME), names = Object.keys(FILES); let done = 0;
  const one = async f => {
    const key = keyOf(f);
    if (!await cache.match(key)) {
      let r = await caches.match(key); // unchanged since the last version
      for (let n = 0; !r && n < 4; n++) {
        try { const x = await fetch(new URL(f, self.registration.scope), { cache: n ? 'reload' : 'no-cache' }); if (x.ok) r = await same(x, FILES[f]); } catch { }
        if (!r) await new Promise(k => setTimeout(k, 500 * 2 ** n));
      }
      if (!r) throw new Error('Could not store ' + f);
      await cache.put(key, r);
    }
    tell({ offline: ++done / names.length });
  };
  const queue = [...names]; await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.shift()); }));
}

// Older versions stay stored until the app has opened again, because a page that is still open may need their files.
const tidy = async () => { for (const n of await caches.keys()) if (n.startsWith('keepsake-app-') && n !== NAME) await caches.delete(n); };
self.addEventListener('install', e => e.waitUntil(store().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  await self.clients.claim(); tell({ offline: 1 });
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), scope = new URL(self.registration.scope);
  if (e.request.method !== 'GET' || u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname)) return;
  let f = decodeURIComponent(u.pathname.slice(scope.pathname.length)); if (e.request.mode === 'navigate') f = 'index.html';
  if (e.request.mode === 'navigate') e.waitUntil(new Promise(k => setTimeout(k, 4000)).then(tidy));
  if (!(f in FILES)) return e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
  e.respondWith((async () => {
    const r = await (await caches.open(NAME)).match(keyOf(f)); if (!r) return fetch(e.request);
    // Safari asks for sound in pieces and refuses to play it otherwise.
    const m = /^bytes=(\d+)-(\d*)$/.exec(e.request.headers.get('range') || ''); if (!m) return r;
    const b = await r.blob(), from = +m[1], to = Math.min(m[2] ? +m[2] : b.size - 1, b.size - 1); if (from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${b.size}` } });
    return new Response(b.slice(from, to + 1), { status: 206, headers: { 'content-type': r.headers.get('content-type') || 'audio/mp4', 'content-range': `bytes ${from}-${to}/${b.size}`, 'accept-ranges': 'bytes' } });
  })());
});
