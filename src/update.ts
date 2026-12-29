import { useEffect } from 'react'; import { create } from 'zustand'; import { db } from './engine/db'; import { useStore, get, set, commit, save, openProject, say } from './store';
/**
 * New versions download while the app is in use, and the page says so. When one is ready she is asked: update now, or later.
 * Nothing ever restarts by itself. Until it restarts, the open page keeps using the files it started with.
 */
export type Stage = 'idle' | 'checking' | 'newest' | 'offline' | 'down' | 'ready' | 'failed' | 'retry' | 'restart';
interface U { stage: Stage; p: number; hidden: boolean; held: number }
export const useUpdate = create<U>(() => ({ stage: 'idle', p: 0, hidden: false, held: 0 })); const u = useUpdate.getState, put = useUpdate.setState;
const SEEN = 'keepsake-version', BACK = 'keepsake-back'; const EVERY = 30 * 6e4;
let reg: ServiceWorkerRegistration | null = null, asked = 0, seen: ServiceWorker | null = null;

/** While something is open that a restart would lose, the question waits. */
export function useHold(on = true) { useEffect(() => { if (!on) return; put({ held: u().held + 1 }); return () => put({ held: u().held - 1 }); }, [on]); }
/** True while a restart would lose something or get in the way: files coming in, a film being set up, playing or saving. */
export function useBusy() { const held = useUpdate(s => s.held); return useStore(s => s.playing || s.screen === 'create' || s.jobs.some(j => j.state === 'run' || j.state === 'wait')) || held > 0; }

function follow(w: ServiceWorker | null) {
  if (!w || !reg?.active || reg.active === w || w === seen) return; seen = w; // the very first download is shown on the first screen instead
  put({ stage: 'down', p: 0, hidden: false });
  const f = () => { if (w.state === 'activated') put({ stage: 'ready', p: 1, hidden: false }); else if (w.state === 'redundant' && u().stage === 'down') put({ stage: 'failed', hidden: false }); };
  w.addEventListener('statechange', f); f();
}
/** Looks for a new version. Only a check she asked for herself says that there is none. */
export async function check(loud = false) {
  if (!reg || ['down', 'ready', 'restart', 'checking', 'retry'].includes(u().stage)) return; const was = u().stage; asked = Date.now(); if (loud) put({ stage: 'checking' });
  try { await reg.update(); follow(reg.installing); if (loud && u().stage === 'checking') put({ stage: 'newest' }); } catch { if (loud && u().stage === 'checking') put({ stage: 'offline' }); else if (!loud) put({ stage: was }); }
}
/** From the notice about a download that stopped. */
export async function again() {
  if (!reg || u().stage !== 'failed') return; put({ stage: 'retry' }); asked = Date.now(); let away = false; try { await reg.update(); follow(reg.installing); } catch { away = true; }
  if (u().stage === 'retry') { put({ stage: 'failed' }); say(away ? 'Still no connection. Try again in a moment.' : 'The update is not available right now. Try again later.', true); } // a download that starts moves the stage on
}
export const later = () => put({ hidden: true });
/** Saves everything, starts the new version and comes back to the same place. */
export async function updateNow() {
  if (u().stage !== 'ready') return; put({ stage: 'restart', hidden: false }); commit(); await db.put('kv', 'prefs', get().prefs).catch(() => { }); await save(true);
  const { p, screen, saveFailed } = get(); if (p && saveFailed) { put({ stage: 'ready', hidden: true }); return; } // the store has already said why
  try { if (p && screen !== 'home') sessionStorage.setItem(BACK, JSON.stringify([p.id, screen])); } catch { }
  location.reload();
}
/** After the start: back to where she was, and a word that the update worked. */
export function welcomeBack() {
  try {
    const b = sessionStorage.getItem(BACK); sessionStorage.removeItem(BACK); if (b) { const [id, screen] = JSON.parse(b), p = get().projects.find(x => x.id === id); if (p && ['watch', 'edit', 'photo'].includes(screen)) openProject(p, screen); }
    const v = localStorage.getItem(SEEN); localStorage.setItem(SEEN, __APP__); if (v && v !== __APP__) say(`Keepsake is updated to version ${__APP__}.`);
  } catch { set({}); }
}
export function keepFresh() {
  const sw = navigator.serviceWorker; if (!sw) return; const quiet = () => { if (!document.hidden && Date.now() - asked > EVERY) check(); };
  sw.addEventListener('message', e => { const p = e.data?.offline; if (typeof p === 'number' && u().stage === 'down') put({ p: Math.max(u().p, p) }); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked > 6e4) check(); }); setInterval(quiet, 6e4);
  const start = () => { asked = Date.now(); sw.register('./sw.js').then(r => { reg = r; r.addEventListener('updatefound', () => follow(r.installing)); follow(r.installing || r.waiting); }).catch(() => { }); };
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
}
