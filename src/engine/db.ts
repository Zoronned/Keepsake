/** Everything lives in this browser's IndexedDB. Nothing is ever sent anywhere. */
import type { Asset, Project } from '../model';
let dbp: Promise<IDBDatabase> | null = null;
const open = () => dbp ||= new Promise((res, rej) => {
  const r = indexedDB.open('keepsake', 1);
  r.onupgradeneeded = () => { const d = r.result; for (const s of ['projects', 'assets', 'blobs', 'kv']) d.createObjectStore(s); };
  r.onsuccess = () => { const d = r.result; d.onclose = () => { dbp = null; }; d.onversionchange = () => { d.close(); dbp = null; }; res(d); }; r.onerror = () => { dbp = null; rej(r.error); }; r.onblocked = () => rej(new Error('Please close other tabs of this app.'));
});
async function tx<T>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void, again = true): Promise<T> {
  try {
    const d = await open(); return await new Promise<T>((res, rej) => { const t = d.transaction(store, mode); const r = f(t.objectStore(store)); t.oncomplete = () => res((r ? r.result : undefined) as T); t.onerror = t.onabort = () => rej(t.error || new Error('Storage failed')); });
  } catch (e: any) { if (again && (e?.name === 'InvalidStateError' || e?.name === 'UnknownError')) { dbp = null; return tx(store, mode, f, false); } throw e; } // iOS can drop the connection while the app sleeps
}
export const db = {
  get: <T,>(s: string, k: string) => tx<T | undefined>(s, 'readonly', o => o.get(k) as IDBRequest<T | undefined>),
  put: (s: string, k: string, v: unknown) => tx<any>(s, 'readwrite', o => { o.put(v, k); }),
  del: (s: string, k: string) => tx<any>(s, 'readwrite', o => { o.delete(k); }),
  all: <T,>(s: string) => tx<T[]>(s, 'readonly', o => o.getAll() as IDBRequest<T[]>),
  keys: (s: string) => tx<IDBValidKey[]>(s, 'readonly', o => o.getAllKeys()),
  delPrefix: (s: string, p: string) => tx<any>(s, 'readwrite', o => { o.delete(IDBKeyRange.bound(p, p + '\uffff')); }),
};
const blobs = new Map<string, Promise<Blob | undefined>>();
export const getBlob = (k: string) => { let b = blobs.get(k); if (!b) { b = db.get<Blob | { raw: ArrayBuffer; type: string }>('blobs', k).then(v => v && 'raw' in v ? new Blob([v.raw], { type: v.type }) : v); blobs.set(k, b); b.then(v => { if (!v) blobs.delete(k); }, () => blobs.delete(k)); if (blobs.size > 60) blobs.delete(blobs.keys().next().value!); } return b; };
let rawOnly = false; // Safari's private windows cannot store files as they are, so keep their bytes instead
export const putBlob = async (k: string, b: Blob) => { blobs.delete(k); if (!rawOnly) try { return await db.put('blobs', k, b); } catch (e) { if (isFull(e)) throw e; } await db.put('blobs', k, { raw: await b.arrayBuffer(), type: b.type }); rawOnly = true; };
const urls = new Map<string, string>();
export async function blobUrl(k: string) { const u = urls.get(k); if (u) return u; const b = await getBlob(k); if (!b) return ''; const n = URL.createObjectURL(b); urls.set(k, n); if (urls.size > 400) { const f = urls.entries().next().value!; URL.revokeObjectURL(f[1]); urls.delete(f[0]); } return n; }
export const dropUrl = (k: string) => { const u = urls.get(k); if (u) { URL.revokeObjectURL(u); urls.delete(k); } };

export async function removeAsset(id: string) { for (const s of ['orig', 'view', 'full', 'thumb', 'strip']) { blobs.delete(`${s}:${id}`); await db.del('blobs', `${s}:${id}`); } await db.delPrefix('blobs', `pcm:${id}:`); await db.del('blobs', `peaks:${id}`); await db.del('assets', id); }
/** Deletes media that no film uses any more. */
export async function sweep(keep: Set<string>) { const ps = await db.all<Project>('projects'); for (const p of ps) used(p).forEach(a => keep.add(a)); for (const a of await db.all<Asset>('assets')) if (!keep.has(a.id) && !a.builtin) await removeAsset(a.id); }
export function used(p: Project) { const s = new Set<string>(); for (const c of p.clips) { if (c.asset) s.add(c.asset); c.assets?.forEach(a => s.add(a)); if (c.fwd) s.add(c.fwd.asset); } for (const o of p.overlays) if (o.kind === 'pip') s.add(o.asset); for (const a of p.audio) s.add(a.asset); p.auto?.assets.forEach(a => s.add(a)); return s; }
export const isFull = (e: any) => /quota|full|exceed/i.test(`${e?.name} ${e?.message}`);
