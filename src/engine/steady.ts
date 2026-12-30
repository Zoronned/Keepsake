/** A closer look at the parts of a video that may be used: is the camera held still, does it swing, is it dark? */
import { Input, ALL_FORMATS, BlobSource, CanvasSink } from 'mediabunny';
import { getBlob } from './db'; import type { Asset } from '../model';
const STEP = .2, W = 96, H = 54, seen = new Map<string, Map<number, number>>(), views = new Map<string, Map<number, Float32Array>>();
/** 1 is steady, 0 is unusable, undefined is not looked at. */
export const steady = (id: string, t: number) => seen.get(id)?.get(Math.round(t / STEP));
/** Does the picture look different at two moments? undefined if either was not looked at. */
export function differs(id: string, t1: number, t2: number): boolean | undefined {
  const m = views.get(id), at = (t: number) => { const k = Math.round(t / STEP); for (const d of [0, 1, -1, 2, -2]) { const v = m?.get(k + d); if (v) return v; } }; const a = at(t1), b = at(t2); if (!a || !b) return undefined;
  let best = 1e9; for (let s = -14; s <= 14; s += 2) { let e = 0, n = 0; for (let i = Math.max(0, s); i < Math.min(W, W + s); i++) { e += Math.abs(a[i - s] - b[i]); n++; } best = Math.min(best, e / n); } let r = 0; for (let i = W; i < W + H; i++) r += Math.abs(a[i] - b[i]) / H; return best + r > 26;
}
const lines = (d: Uint8ClampedArray) => { const c = new Float32Array(W), r = new Float32Array(H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, v = d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1; c[x] += v / H; r[y] += v / W; } return { c, r }; };
/** How far a picture moved, from its column or row sums. */
const shift = (a: Float32Array, b: Float32Array) => { const n = a.length, M = Math.round(n * .2); let best = 0, bs = 1e9; for (let s = -M; s <= M; s++) { let e = 0, k = 0, m = 0; for (let i = Math.max(0, s); i < Math.min(n, n + s); i++) { m += a[i - s] - b[i]; k++; } m /= k; for (let i = Math.max(0, s); i < Math.min(n, n + s); i++) e += Math.abs(a[i - s] - b[i] - m); e = e / k + Math.abs(s) * .02; if (e < bs) { bs = e; best = s; } } return best / n; };
export async function look(a: Asset, parts: [number, number][], until: number) {
  const m = seen.get(a.id) || new Map<number, number>(); seen.set(a.id, m); const ks = new Set<number>(); for (const [x, y] of parts) for (let k = Math.ceil(Math.max(0, x) / STEP); k * STEP <= Math.min(a.dur - .05, y); k++) if (!m.has(k)) ks.add(k); const list = [...ks].sort((x, y) => x - y); if (!list.length) return;
  const b = await getBlob('orig:' + a.id); if (!b) return; const track = await new Input({ source: new BlobSource(b), formats: ALL_FORMATS }).getPrimaryVideoTrack(); if (!track) return;
  const sink = new CanvasSink(track, { width: W, height: H, fit: 'fill', poolSize: 1 }), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true })!; let was: ReturnType<typeof lines> | null = null, pk = -9, vx = 0, vy = 0, i = 0, run = 0;
  for await (const c of sink.canvasesAtTimestamps(list.map(k => k * STEP))) {
    const k = list[i++]; if (!c) continue; g.drawImage(c.canvas as CanvasImageSource, 0, 0); const l = lines(g.getImageData(0, 0, W, H).data); { let vs = views.get(a.id); if (!vs) views.set(a.id, vs = new Map()); const f = new Float32Array(W + H); f.set(l.c); f.set(l.r, W); vs.set(k, f); } const light = l.r.reduce((s, v) => s + v, 0) / H;
    if (was && k === pk + 1) { const x = shift(was.c, l.c), y = shift(was.r, l.r); const jerk = run ? Math.hypot(x - vx, y - vy) : 0, pan = Math.hypot(x, y); m.set(k, Math.max(0, 1 - Math.min(1, Math.max(0, jerk - .015) * 12) - Math.min(.8, Math.max(0, pan - .06) * 8) - (light < 14 ? .7 : 0))); vx = x; vy = y; run++; } else { m.set(k, light < 14 ? .3 : 1); run = 0; } was = l; pk = k; if (performance.now() > until) break;
  }
}
