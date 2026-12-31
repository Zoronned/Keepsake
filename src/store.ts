import { create } from 'zustand';
import { db, getBlob, sweep, removeAsset, isFull } from './engine/db';
import { importFile, importSound, ImportError, kindOf } from './engine/importer';
import { extract, hasPcm } from './engine/pcm'; import { listen } from './engine/listen';
import { Input, ALL_FORMATS, BlobSource } from 'mediabunny';
import { SONGS } from './data/music';
import { duration, type Asset, type Project } from './model';

export interface Job { id: string; name: string; p: number; state: 'wait' | 'run' | 'done' | 'error'; msg?: string; asset?: string }
export type Sel = { t: 'clip' | 'overlay' | 'audio' | 'trans'; id: string } | null;
export interface Prefs { owner: string; note: string; gift: boolean; seenEditor: boolean; quality: string; fps: number; /** Save films so that old devices can play them too. Empty: the app decides. */ plain?: boolean }
interface S {
  ready: boolean; screen: 'home' | 'create' | 'watch' | 'edit' | 'photos' | 'photo'; projects: Project[]; assets: Record<string, Asset>; p: Project | null; sel: Sel; past: Project[]; future: Project[]; jobs: Job[]; sheet: string | null; toast: { msg: string; bad?: boolean; at: number } | null; t: number; playing: boolean; prefs: Prefs; tray: string[]; /** The film that is being made again. */ redo: Project | null; saveFailed: boolean;
}
export const useStore = create<S>(() => ({ ready: false, screen: 'home', projects: [], assets: {}, p: null, sel: null, past: [], future: [], jobs: [], sheet: null, toast: null, t: 0, playing: false, prefs: { owner: '', note: '', gift: false, seenEditor: false, quality: '1080', fps: 30 }, tray: [], redo: null, saveFailed: false }));
export const get = useStore.getState, set = useStore.setState;
export const say = (msg: string, bad = false) => { const at = Date.now(); set({ toast: { msg, bad, at } }); setTimeout(() => { if (get().toast?.at === at) set({ toast: null }); }, bad ? 6000 : 2600); };

export async function boot() {
  try { const [ps, as, pr] = await Promise.all([db.all<Project>('projects'), db.all<Asset>('assets'), db.get<Prefs>('kv', 'prefs')]); const A: Record<string, Asset> = {}; as.forEach(a => A[a.id] = a); set({ projects: ps.sort((a, b) => b.updated - a.updated), assets: A, prefs: { ...get().prefs, ...pr }, ready: true }); as.filter(a => a.audio === 'pending' && !a.builtin).forEach(a => sound(a)); }
  catch (e) { console.error(e); set({ ready: true }); say('Storage is not available. Private browsing can cause this.', true); }
}
export const setPrefs = (p: Partial<Prefs>) => { const n = { ...get().prefs, ...p }; set({ prefs: n }); db.put('kv', 'prefs', n).catch(() => { }); };

let timer: any = 0;
export function save(now = false) { clearTimeout(timer); const go = async () => { const p = get().p; if (!p) return; try { await db.put('projects', p.id, p); set({ projects: [p, ...get().projects.filter(x => x.id !== p.id)], saveFailed: false }); } catch (e) { if (!get().saveFailed) say(isFull(e) ? 'This device is full, so your latest changes are not saved.' : 'Your latest changes could not be saved.', true); set({ saveFailed: true }); } }; if (now) return go(); timer = setTimeout(go, 500); }
let gesture: Project | null = null;
/** Changes the film. During a drag pass live=true, then commit() once, so a drag is one undo step. */
export function edit(f: (p: Project) => Project, live = false) { const p = get().p; if (!p) return; const n = f(p); if (n === p) return; n.updated = Date.now(); if (live) { gesture ||= p; set({ p: n }); } else { set({ p: n, past: [...get().past.slice(-79), gesture || p], future: [] }); gesture = null; } save(); }
export const dragging = () => !!gesture;
export const base = () => gesture || get().p!;
export function commit() { if (gesture) { const g = gesture; gesture = null; if (g !== get().p) set({ past: [...get().past.slice(-79), g], future: [] }); save(); } }
const keepSel = (p: Project) => { const s = get().sel; if (!s) return null; const l = s.t === 'overlay' ? p.overlays : s.t === 'audio' ? p.audio : p.clips; return (l as { id: string }[]).some(x => x.id === s.id) ? s : null; };
export function undo() { commit(); const { past, p, future } = get(); if (!past.length || !p) return; const q = past[past.length - 1]; set({ p: q, past: past.slice(0, -1), future: [p, ...future], sel: keepSel(q) }); save(); }
export function redo() { const { past, p, future } = get(); if (!future.length || !p) return; const q = future[0]; set({ p: q, future: future.slice(1), past: [...past, p], sel: keepSel(q) }); save(); }
export function openProject(p: Project, screen: S['screen'] = 'edit') { gesture = null; set({ p, past: [], future: [], sel: null, t: 0, screen, sheet: null }); for (const id of new Set(p.audio.map(a => a.asset))) sure(id); hearAll(p); }
export async function closeProject() { commit(); await save(true); set({ screen: 'home', p: null, sel: null, sheet: null, playing: false, past: [], future: [] }); }
export async function deleteProject(id: string) { await db.del('projects', id); await db.del('blobs', 'cover:' + id); set({ projects: get().projects.filter(p => p.id !== id) }); const { waiting } = await import('./feed'); await sweep(new Set([...get().tray, ...waiting(), ...get().jobs.flatMap(j => j.asset || []), ...get().projects.flatMap(p => [...(p.auto?.assets || [])])])); const as = await db.all<Asset>('assets'); const A: Record<string, Asset> = {}; as.forEach(a => A[a.id] = a); set({ assets: A }); }
export const putAsset = (a: Asset) => set({ assets: { ...get().assets, [a.id]: a } });

const upd = (id: string, j: Partial<Job>) => set({ jobs: get().jobs.map(x => x.id === id ? { ...x, ...j } : x) });
let sounds: Promise<unknown> = Promise.resolve();
const dead = new Set<string>(); interface Task { f: File; id: string; w: number; full: boolean; done: (a: Asset | null) => void }
const line: Task[] = []; let load = 0; const live = (j: Job) => j.state === 'wait' || j.state === 'run';
/** Two ordinary photos at a time. A video or a very large photo has the phone to itself, so a hundred files never strain its memory. */
const pump = () => { while (line.length && load + line[0].w <= 2) { const t = line.shift()!; load += t.w; work(t).then(t.done).finally(() => { load -= t.w; setTimeout(pump); }); } };
async function work({ f, id, full }: Task): Promise<Asset | null> {
  if (dead.delete(id)) return null; upd(id, { state: 'run' }); for (let i = 0; get().playing && i < 30; i++) await new Promise(r => setTimeout(r, 200)); // a film that plays goes first, for a few seconds
  try { let a = await importFile(f, p => upd(id, { p }), full); if (a.kind === 'audio') a = await importSound(a, f, p => upd(id, { p })); putAsset(a); upd(id, { state: 'done', p: 1, asset: a.id }); if (a.kind === 'video' && a.audio === 'pending') sound(a, f); return a; } catch (e) { upd(id, { state: 'error', msg: e instanceof ImportError ? e.message : 'This file could not be read.' }); return null; }
}
/** Brings files in. `each` hears of every file as soon as it is in, or null if it was left out. A single file, such as a song, does not wait behind a large batch. */
export async function addFiles(files: File[], full = false, each?: (a: Asset | null, i: number) => void): Promise<Asset[]> {
  navigator.storage?.persist?.().catch(() => { }); const ok = files.filter(f => kindOf(f)); if (ok.length < files.length) say(files.length - ok.length === 1 ? 'One file was skipped because it is not a photo, video or song.' : `${files.length - ok.length} files were skipped because they are not photos, videos or songs.`, true); if (!ok.length) return [];
  const jobs = ok.map(f => ({ f, j: { id: Math.random().toString(36).slice(2), name: f.name, p: 0, state: 'wait' as const } })); set({ jobs: [...get().jobs.filter(j => j.state !== 'done' || get().jobs.some(live)), ...jobs.map(x => x.j)] });
  const all = jobs.map(({ f, j }, i) => new Promise<Asset | null>(done => { const t: Task = { f, id: j.id, full, w: full || kindOf(f) !== 'photo' || f.size > 6e6 ? 2 : 1, done: a => { done(a); each?.(a, i); } }; if (ok.length === 1) line.unshift(t); else line.push(t); })); pump();
  const out = (await Promise.all(all)).filter(a => !!a); setTimeout(() => { if (!get().jobs.some(live)) set({ jobs: get().jobs.filter(j => j.state !== 'done') }); }, 900); return out;
}
export const cancelJobs = () => { get().jobs.forEach(j => { if (j.state === 'wait') dead.add(j.id); }); set({ jobs: get().jobs.filter(j => j.state === 'run' || j.state === 'done') }); };
export const clearErrors = () => set({ jobs: get().jobs.filter(j => j.state !== 'error') });
function sound(a: Asset, f?: Blob) { sounds = sounds.then(async () => { const b = f || await getBlob('orig:' + a.id); if (!b || !get().assets[a.id]) return; putAsset(await importSound(a, b)); }).catch(() => { }); return sounds; }
export const soundsReady = () => sounds;

const known = new Set<string>();
/** Makes sure the sound of the film can be read. If its unpacked form went missing, it is unpacked again instead of playing silence. */
async function sure(id: string) { const a = get().assets[id]; if (a?.audio === 'ready' && !known.has(id)) { if (await hasPcm(id)) { known.add(id); return; } console.warn('sound missing, unpacking again', a.name); if (a.builtin && !id.startsWith('song-')) return; putAsset({ ...a, audio: 'pending' }); if (!a.builtin) { sound(a); return; } } ensureSong(id); }
/** Videos from before version 3.3 are listened to once, so that the music only steps back while someone talks. */
async function hearAll(p: Project) { await new Promise(r => setTimeout(r, 2500)); for (const id of new Set(p.clips.map(c => c.asset!))) { while (get().playing) await new Promise(r => setTimeout(r, 700)); if (get().p?.id !== p.id) return; const a = get().assets[id]; if (a?.kind !== 'video' || a.audio !== 'ready' || a.ear) continue; try { const b = { ...a, ear: await listen(id, a.dur) }; while (get().playing) await new Promise(r => setTimeout(r, 700)); if (!get().assets[id]) continue; await db.put('assets', id, b); putAsset(b); } catch (e) { console.error(e); } } }
const songJobs = new Map<string, Promise<Asset | null>>();
/** Unpacks a built-in song the first time it is used. */
export function ensureSong(id: string): Promise<Asset | null> {
  const have = get().assets[id]; if (!id.startsWith('song-')) return Promise.resolve(have || null); if (have?.audio === 'ready') return Promise.resolve(have); let j = songJobs.get(id); if (j) return j; const s = SONGS.find(x => 'song-' + x.id === id); if (!s) return Promise.resolve(null);
  j = (async () => { try { const r = await fetch(new URL(`music/${s.id}.m4a`, new URL('./', location.href))); if (!r.ok) throw new Error('missing'); const b = await r.blob(); const input = new Input({ source: new BlobSource(b), formats: ALL_FORMATS }); const x = await extract(id, b, await input.getPrimaryAudioTrack()); const a: Asset = { id, kind: 'audio', name: s.name, w: 0, h: 0, dur: x.dur, taken: 0, added: 0, hasAudio: true, audio: 'ready', loud: x.loud, builtin: s.id, beats: s.beats }; await db.put('assets', id, a); putAsset(a); return a; } catch (e) { console.error(e); say('This song could not be loaded. Open the app once while online, then try again.', true); return null; } finally { songJobs.delete(id); } })(); songJobs.set(id, j); return j;
}
export { duration, removeAsset };
