// Stores the whole app on the device. Photos, videos and films never pass through here.
const VERSION = '__VERSION__', FILES = __FILES__, SIZES = __SIZES__, NAME = 'keepsake-app-' + VERSION;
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
