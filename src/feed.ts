/** Photos and videos that are still coming in join the film one after another, so the film can be edited meanwhile. */
import { get, set, save, edit, addFiles, dragging, say } from './store'; import { player } from './engine/player'; import { anchor, clipFor } from './ops'; import { db } from './engine/db'; import { placed, type Asset, type Clip, type Project } from './model';

/** One batch on its way into one film. `after` is the clip it follows, `mine` the clips it has brought so far. */
export interface Line { film: string; date: boolean; after: string | null; at: number; mine: Set<string>; ready: Asset[] }
const lines = new Set<Line>(), fingers = new Set<number>(); let timer: any = 0;
window.addEventListener('pointerdown', e => { if (e.isPrimary) fingers.clear(); fingers.add(e.pointerId); }, true); for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, e => fingers.delete((e as PointerEvent).pointerId), true);

const has = (p: Project, l: Line) => p.clips.some(c => l.mine.has(c.id));
function put(p: Project, l: Line, as: Asset[], cs: Clip[]): Project {
  const A = get().assets, clips = p.clips.slice();
  cs.forEach((c, k) => { let i = -1; clips.forEach((x, j) => { if (l.mine.has(x.id) && (!l.date || (A[x.asset!]?.taken ?? 0) <= as[k].taken)) i = j; }); if (i < 0) { const first = clips.findIndex(x => l.mine.has(x.id)); i = first >= 0 ? first - 1 : l.after === null ? -1 : clips.findIndex(x => x.id === l.after); if (i < 0 && l.after !== null && first < 0) i = clips.length - 1; } clips.splice(i + 1, 0, c); l.mine.add(c.id); });
  if (clips[1] && p.clips[0] && clips[0] !== p.clips[0] && clips[0].trans !== 'none') clips[0] = { ...clips[0], trans: 'none' };
  return { ...p, clips, overlays: anchor(p.clips, clips, p.overlays), updated: Date.now() };
}
function join(l: Line) {
  const as = l.ready.splice(0); const s = get(), before = new Set(l.mine); if (s.p?.id !== l.film) { // the film was closed meanwhile
    const p = s.projects.find(x => x.id === l.film); if (!p || before.size && !has(p, l)) return; const n = put(p, l, as, as.map(clipFor)); set({ projects: get().projects.map(x => x.id === n.id ? n : x) }); db.put('projects', n.id, n).catch(() => say('The new photos could not be saved in the film.', true)); return;
  }
  const cs = as.map(clipFor), t = player.t, q = [...placed(s.p)].reverse().find(q => t >= q.start - .01); const stay = () => { const n = q && placed(get().p!).find(x => x.clip.id === q.clip.id); if (n && Math.abs(n.start - q.start) > 1e-4) player.seek(n.start + t - q.start); };
  if (!before.size) { edit(p => put(p, l, as, cs)); if (Math.abs(t - l.at) < .01) { const n = placed(get().p!).find(x => x.clip.id === cs[0].id)!; set({ sel: { t: 'clip', id: cs[0].id } }); player.seek(n.start + .01); } else stay(); return; }
  // Later ones belong to the same step, so one Undo takes the whole batch away, and undoing something else leaves it alone.
  let on = false; const f = (p: Project) => { on ||= p.clips.some(c => before.has(c.id)); if (!on) return p; const mine = l.mine; l.mine = new Set(before); const n = put(p, l, as, cs); l.mine = new Set([...mine, ...l.mine]); return n; };
  const past = s.past.map(f), p = f(s.p), future = s.future.map(f); if (p === s.p) { set({ past, future }); return; } set({ past, p, future }); stay(); save();
}
function flush() { clearTimeout(timer); timer = 0; const s = get(); let left = false; for (const l of lines) if (l.ready.length) { if (s.p?.id === l.film && (dragging() || fingers.size || s.playing)) left = true; else join(l); } if (left) timer = setTimeout(flush, 200); }
const give = (l: Line, a: Asset) => { if (a.kind === 'audio') return; l.ready.push(a); if (!timer) timer = setTimeout(flush, 60); };

/** Adds files to the open film after the shot under the white line, in the order they were chosen. */
export async function bring(files: File[]) {
  const p = get().p!, t = player.t, q = [...placed(p)].reverse().find(q => t >= q.start - .01), i = !q ? 0 : t > q.start + q.clip.dur / 2 || p.clips.length === 1 ? q.i + 1 : q.i; const l: Line = { film: p.id, date: false, after: i ? p.clips[i - 1].id : null, at: t, mine: new Set(), ready: [] }; lines.add(l);
  const got: (Asset | null)[] = []; let next = 0; await addFiles(files, false, (a, k) => { got[k] = a; while (got[next] !== undefined) { const x = got[next++]; if (x) give(l, x); } }); left();
}
/** The film was opened before everything had come in: the rest finds its place by date. */
export function rest(p: Project) { const l: Line = { film: p.id, date: true, after: null, at: -1, mine: new Set(p.clips.map(c => c.id)), ready: [] }; lines.add(l); return (a: Asset) => give(l, a); }
/** Pictures that are waiting to join must not be swept away as unused. */
export const waiting = () => [...lines].flatMap(l => l.ready.map(a => a.id));
export function left() { const bad = get().jobs.filter(j => j.state === 'error'); if (bad.length) say(`${bad.length === 1 ? 'One file was' : `${bad.length} files were`} left out. ${bad[0].msg}`, true); }
