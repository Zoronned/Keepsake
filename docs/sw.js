// Stores the whole app on the device. Photos, videos and films never pass through here.
const VERSION = 'cce0a777a2', FILES = {"assets/amiri-arabic-400-normal-OWfI88AO.woff2":"e570f3fd52","assets/amiri-arabic-700-normal-DhnL0bfg.woff2":"5e615c1770","assets/analyze.worker-Rwcn06PI.js":"dc40fdc966","assets/anton-latin-400-normal-BN8C3kLj.woff2":"5868ee5347","assets/aref-ruqaa-arabic-400-normal-DLay5ZSb.woff2":"c176d2ef65","assets/bodoni-moda-latin-500-normal-DArv6sr4.woff2":"929f7d16be","assets/caveat-latin-600-normal-Bnug-K-Y.woff2":"13e5c1ea99","assets/cormorant-garamond-latin-500-normal-X0buVreZ.woff2":"29861a916d","assets/dev-BwMtNj6i.js":"5ca6e7cc57","assets/full.esm-C3rfPdd1.js":"ab816a4049","assets/great-vibes-latin-400-normal-B5DA03An.woff2":"80702a61a2","assets/heic-to-D_6jDjAg.js":"32180e4780","assets/index-5St-SsS8.js":"4074803d9a","assets/index-BQKpXoJS.css":"3069950a2a","assets/instrument-sans-extra-wght-normal-tfZwbwdb.woff2":"1ee412c371","assets/instrument-sans-latin-ext-wght-normal-8NMZjYNS.woff2":"3b2f38eeaf","assets/instrument-sans-latin-wght-normal-C3if3YWj.woff2":"b9cbb9d1f8","assets/josefin-sans-latin-300-normal-CmwaxqK_.woff2":"a1a9d9c0f6","assets/josefin-sans-latin-400-normal-Cr5ek9A2.woff2":"be5615a1f9","assets/josefin-sans-latin-600-normal-De1mwejF.woff2":"94236e4ae8","assets/playfair-display-latin-600-normal-7b82meI1.woff2":"ecb52048a9","assets/rakkas-arabic-400-normal-DsBHlFNZ.woff2":"cb4500aa61","assets/reverse-Dg609pJu.js":"186ebcee78","assets/syne-latin-700-normal-DHhoIaZd.woff2":"005c338f19","assets/tajawal-arabic-400-normal-DIrt2kxZ.woff2":"39b223eba8","facefinder.bin":"d8014993e7","icons/apple-touch-icon.png":"3025037c2b","icons/icon-192.png":"3a87828ebf","icons/icon-512.png":"86ee6e1684","icons/maskable-512.png":"8e5d91bad7","index.html":"5e95a42cb7","manifest.webmanifest":"aff12664a8","music/city-lights.m4a":"da898159ee","music/evening-tide.m4a":"1206e483b5","music/first-light.m4a":"815e42fee8","music/golden-hour.m4a":"fed8590e9a","music/grand-day.m4a":"3f42a544d4","music/lantern.m4a":"ebbb2f1fa6","music/little-steps.m4a":"ce6a0c02c6","music/moonlit.m4a":"3643c41998","music/morning-letters.m4a":"2786de7d26","music/old-film.m4a":"577f9ab058","music/quiet-garden.m4a":"698efceb9d","music/slow-dance.m4a":"2ed602efb2","music/soft-focus.m4a":"55015b84ad","music/still-water.m4a":"7b46ccafd5","places.txt":"83e9ecf953","recorder.js":"4dc2175997"}, SIZES = {"assets/amiri-arabic-400-normal-OWfI88AO.woff2":108316,"assets/amiri-arabic-700-normal-DhnL0bfg.woff2":99788,"assets/analyze.worker-Rwcn06PI.js":3718,"assets/anton-latin-400-normal-BN8C3kLj.woff2":19640,"assets/aref-ruqaa-arabic-400-normal-DLay5ZSb.woff2":37940,"assets/bodoni-moda-latin-500-normal-DArv6sr4.woff2":14988,"assets/caveat-latin-600-normal-Bnug-K-Y.woff2":50424,"assets/cormorant-garamond-latin-500-normal-X0buVreZ.woff2":23560,"assets/dev-BwMtNj6i.js":258,"assets/full.esm-C3rfPdd1.js":73664,"assets/great-vibes-latin-400-normal-B5DA03An.woff2":44152,"assets/heic-to-D_6jDjAg.js":3225480,"assets/index-5St-SsS8.js":2378306,"assets/index-BQKpXoJS.css":63398,"assets/instrument-sans-extra-wght-normal-tfZwbwdb.woff2":2632,"assets/instrument-sans-latin-ext-wght-normal-8NMZjYNS.woff2":10424,"assets/instrument-sans-latin-wght-normal-C3if3YWj.woff2":29248,"assets/josefin-sans-latin-300-normal-CmwaxqK_.woff2":12572,"assets/josefin-sans-latin-400-normal-Cr5ek9A2.woff2":12868,"assets/josefin-sans-latin-600-normal-De1mwejF.woff2":12772,"assets/playfair-display-latin-600-normal-7b82meI1.woff2":23196,"assets/rakkas-arabic-400-normal-DsBHlFNZ.woff2":24440,"assets/reverse-Dg609pJu.js":1649,"assets/syne-latin-700-normal-DHhoIaZd.woff2":13468,"assets/tajawal-arabic-400-normal-DIrt2kxZ.woff2":8492,"facefinder.bin":239632,"icons/apple-touch-icon.png":11315,"icons/icon-192.png":12530,"icons/icon-512.png":46703,"icons/maskable-512.png":39172,"index.html":1447,"manifest.webmanifest":607,"music/city-lights.m4a":2773172,"music/evening-tide.m4a":2104705,"music/first-light.m4a":3041520,"music/golden-hour.m4a":2741272,"music/grand-day.m4a":2764871,"music/lantern.m4a":1651790,"music/little-steps.m4a":2572655,"music/moonlit.m4a":2038566,"music/morning-letters.m4a":1873029,"music/old-film.m4a":2359664,"music/quiet-garden.m4a":2278567,"music/slow-dance.m4a":2035201,"music/soft-focus.m4a":2149283,"music/still-water.m4a":1921413,"places.txt":576661,"recorder.js":333}, NAME = 'keepsake-app-' + VERSION;
const keyOf = f => new URL(`./${f}?v=${FILES[f]}`, self.registration.scope).href;
const tell = async m => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(m); };

// Right after an update a host can still hand out an old copy, so only the exact file is kept.
const same = async (b, r, want) => { const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 10); return h === want ? new Response(b, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } }) : null; };

// Reads a file piece by piece, so the page can show how far the download is.
async function read(r, step) {
  if (!r.body?.getReader) { const b = await r.arrayBuffer(); step(b.byteLength); return b; }
  const parts = [], rd = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; step(value.length); }
  const b = new Uint8Array(n); let i = 0; for (const x of parts) { b.set(x, i); i += x.length; } return b.buffer;
}

async function store() {
  const cache = await caches.open(NAME), queue = []; let got = 0, last = -1;
  for (const f of Object.keys(FILES)) { const key = keyOf(f); if (await cache.match(key)) continue; const old = await caches.match(key); if (old) await cache.put(key, old); else queue.push(f); } // unchanged since the last version
  const total = queue.reduce((n, f) => n + SIZES[f], 0) || 1; const step = n => { got += n; const p = Math.min(.99, Math.floor(got / total * 100) / 100); if (p > last) { last = p; tell({ offline: p }); } }; step(0);
  const one = async f => {
    for (let n = 0; n < 4; n++) {
      let mine = 0; try { const x = await fetch(new URL(f, self.registration.scope), { cache: n ? 'reload' : 'no-cache' }); if (x.ok) { const r = await same(await read(x, k => { mine += k; step(k); }), x, FILES[f]); if (r) return await cache.put(keyOf(f), r); } } catch { }
      got -= mine; await new Promise(k => setTimeout(k, 500 * 2 ** n));
    }
    throw new Error('Could not store ' + f);
  };
  await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.shift()); }));
}

// Older versions stay stored until the app has opened again, because a page that is still open may need their files.
// Each version removes only those that were there before it, and never while another one is coming in.
const OLDER = new URL('./older-versions', self.registration.scope).href, still = () => self.registration.installing || self.registration.waiting;
const note = async () => { const c = await caches.open(NAME); if (!await c.match(OLDER)) await c.put(OLDER, new Response(JSON.stringify((await caches.keys()).filter(n => n.startsWith('keepsake-app-') && n !== NAME)))); };
const tidy = async () => { if (still()) return; await store(); const r = await (await caches.open(NAME)).match(OLDER), old = r ? await r.json() : []; for (const n of old) if (!still() && n !== NAME) await caches.delete(n); };
self.addEventListener('install', e => e.waitUntil(note().then(store).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  await note().then(store).catch(() => { }); // version 3.0.0 could remove these files while they came in
  await self.clients.claim(); tell({ offline: 1 });
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), scope = new URL(self.registration.scope);
  if (e.request.method !== 'GET' || u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname)) return;
  let f = decodeURIComponent(u.pathname.slice(scope.pathname.length)); if (e.request.mode === 'navigate') f = 'index.html';
  if (e.request.mode === 'navigate') e.waitUntil(new Promise(k => setTimeout(k, 4000)).then(tidy).catch(() => { }));
  if (!(f in FILES)) return e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
  e.respondWith((async () => {
    const r = await (await caches.open(NAME)).match(keyOf(f)); if (!r) return fetch(e.request);
    // Safari asks for sound in pieces and refuses to play it otherwise.
    const m = /^bytes=(\d+)-(\d*)$/.exec(e.request.headers.get('range') || ''); if (!m) return r;
    const b = await r.blob(), from = +m[1], to = Math.min(m[2] ? +m[2] : b.size - 1, b.size - 1); if (from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${b.size}` } });
    return new Response(b.slice(from, to + 1), { status: 206, headers: { 'content-type': r.headers.get('content-type') || 'audio/mp4', 'content-range': `bytes ${from}-${to}/${b.size}`, 'accept-ranges': 'bytes' } });
  })());
});
