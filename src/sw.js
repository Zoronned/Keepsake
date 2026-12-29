// Stores the whole app on the device. Photos, videos and films never pass through here.
const VERSION = '__VERSION__', FILES = __FILES__, NAME = 'keepsake-app-' + VERSION;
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
