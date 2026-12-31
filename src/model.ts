export type AssetKind = 'photo' | 'video' | 'audio';
export interface Face { x: number; y: number; s: number }
export interface Shot { t: number; sharp: number; bright: number; motion: number; faces: number }
export interface Asset {
  id: string; kind: AssetKind; name: string; w: number; h: number; dur: number; taken: number; added: number;
  rotation?: number;
  hasAudio?: boolean; audio?: 'pending' | 'ready' | 'none'; loud?: number;
  strip?: { n: number; tw: number; th: number; times: number[] };
  faces?: Face[]; focus?: { x: number; y: number };
  sharp?: number; bright?: number; hash?: string; shots?: Shot[]; tone?: string;
  builtin?: string; beats?: Beats; hidden?: boolean; gps?: { la: number; lo: number }; full?: boolean;
  ear?: { v: 1; talk: [number, number, number][]; live: number[] };
}
export interface Beats { bpm: number; first: number; meter: number; bars?: number; outro?: number; sections?: [number, number, number][] }

export interface Adjust { exposure: number; contrast: number; saturation: number; warmth: number; tint: number; highlights: number; shadows: number; fade: number; sharpen: number; vignette: number; grain: number }
export const ADJ0: Adjust = { exposure: 0, contrast: 0, saturation: 0, warmth: 0, tint: 0, highlights: 0, shadows: 0, fade: 0, sharpen: 0, vignette: 0, grain: 0 };

/** A point in time where position, size, angle and opacity are fixed. Between points they glide. t is seconds from the start of the item. */
export interface Key { t: number; x: number; y: number; s: number; r: number; o: number; /** How the movement runs from this point to the next: a name from EASES, or four numbers for a hand-made curve. */ e?: string | number[] }
/** A slower or faster part of a video. a and b are seconds in the original video, v is the speed there, r is how long each change of speed takes. */
export interface Slow { a: number; b: number; v: number; r: number }
export type Fit = 'fill' | 'blur' | 'solid' | 'print';
export type Motion = 'none' | 'in' | 'out' | 'left' | 'right' | 'up' | 'down' | 'drift';
export interface Clip {
  id: string; kind: 'photo' | 'video' | 'collage' | 'color';
  asset?: string; assets?: string[]; layout?: string;
  in: number; dur: number; speed: number; vol: number;
  fit: Fit; bg: string; bg2?: string;
  zoom: number; x: number; y: number; rot: number; flip: boolean;
  motion: Motion; amt: number;
  look: string; lookAmt: number; adj: Adjust;
  fx: string; fxAmt: number;
  trans: string; transDur: number; // transition INTO this clip
  // Added in version 2. All optional, so older films open unchanged.
  keys?: Key[]; ramp?: string; mix?: number[][]; voice?: boolean; fwd?: { asset: string; a: number; b: number };
  // Added in version 3.
  slow?: Slow[]; blend?: boolean; soft?: { k: 'round' | 'band'; x: number; y: number; r: number; a: number };
}
export interface OverlayBase { id: string; start: number; dur: number; x: number; y: number; scale: number; rot: number; opacity: number; keys?: Key[]; enter?: string; off?: boolean }
export interface TextItem extends OverlayBase {
  kind: 'text'; text: string; sub: string; font: string; size: number; color: string; accent: string;
  look: 'plain' | 'shadow' | 'outline' | 'box' | 'glow'; align: 'left' | 'center' | 'right';
  caps: boolean; spacing: number; animIn: string; animOut: string; preset?: string; rule?: boolean;
}
export interface StickerItem extends OverlayBase { kind: 'sticker'; glyph: string; loop: string }
export interface PipItem extends OverlayBase { kind: 'pip'; asset: string; in: number; speed: number; vol: number; shape: 'rect' | 'round' | 'circle' | 'print'; blend?: string; key?: { c: string; t: number; soft: number } }
export type Overlay = TextItem | StickerItem | PipItem;
export interface AudioItem { id: string; kind: 'music' | 'voice' | 'sfx' | 'sound'; asset: string; start: number; in: number; dur: number; vol: number; fadeIn: number; fadeOut: number; duck: boolean; voice?: boolean }

export type Aspect = '16:9' | '9:16' | '1:1' | '4:5';
export interface Project {
  id: string; name: string; created: number; updated: number; aspect: Aspect;
  clips: Clip[]; overlays: Overlay[]; audio: AudioItem[]; bars: number;
  auto?: { style: string; seed: number; length: string; title: string; sub: string; end: string; assets: string[] };
  /** Set for photo designs. The photos are the clips, and words and stickers are the overlays, so every tool works in both modes. */
  photo?: PhotoDoc;
}
/** One line that splits an area in two. d is 'v' for a line that runs down, 'h' for across. a and b are where it starts and ends, so a line can lean. */
export interface Split { d: 'v' | 'h'; a: number; b: number; x: Node; y: Node }
export type Node = Split | 0;
export interface Free { x: number; y: number; w: number; h: number; r: number; print?: boolean }
export interface Ink { c: string; w: number; k: 'pen' | 'marker' | 'glow' | 'erase'; p: number[] }
export interface PhotoDoc { r: number; tpl?: string; root: Node; free?: Free[]; cells: string[]; gap: number; edge: number; round: number; box?: number[]; mask?: string; bg: { k: 'color' | 'grad' | 'blur'; c: string; c2?: string }; line?: string; ink?: Ink[]; /** A single photo as a layer of its own: how far it is moved, its size and its turn. Words and stickers do not follow it. */ pic?: { x: number; y: number; s: number; r: number } }

export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
export const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ratio = (a: Aspect) => { const [w, h] = a.split(':').map(Number); return w / h; };
export const MIN = 0.3;

export const newClip = (p: Partial<Clip> & Pick<Clip, 'kind'>): Clip => ({
  id: uid(), in: 0, dur: 3, speed: 1, vol: 1, fit: 'fill', bg: '#17131c', zoom: 1, x: 0, y: 0, rot: 0, flip: false,
  motion: 'none', amt: 1, look: 'none', lookAmt: 1, adj: { ...ADJ0 }, fx: 'none', fxAmt: .7, trans: 'none', transDur: .6, ...p,
});
export const newText = (p: Partial<TextItem>): TextItem => ({
  id: uid(), kind: 'text', start: 0, dur: 3, x: .5, y: .5, scale: 1, rot: 0, opacity: 1, text: 'Your title', sub: '', font: 'Playfair Display', size: .09,
  color: '#ffffff', accent: '#ffffff', look: 'shadow', align: 'center', caps: false, spacing: 0, animIn: 'rise', animOut: 'fade', ...p,
});
export const newProject = (name: string, aspect: Aspect): Project => ({ id: uid(), name, created: Date.now(), updated: Date.now(), aspect, clips: [], overlays: [], audio: [], bars: 0 });

export interface Placed { clip: Clip; i: number; start: number; end: number; tin: number; tout: number } // tin/tout: overlap with neighbours
/** Lays the main track out. A transition overlaps two neighbours, and never takes more than 45% of either. */
export function place(clips: Clip[]): Placed[] {
  const out: Placed[] = []; let t = 0;
  for (let i = 0; i < clips.length; i++) {
    const c = clips[i], prev = clips[i - 1];
    const tin = prev && c.trans !== 'none' ? Math.min(c.transDur, prev.dur * .45, c.dur * .45) : 0;
    const start = t - tin; if (i) out[i - 1].tout = tin;
    out.push({ clip: c, i, start, end: start + c.dur, tin, tout: 0 }); t = start + c.dur;
  }
  return out;
}
const cache = new WeakMap<Clip[], Placed[]>();
export const placed = (p: Project) => { let r = cache.get(p.clips); if (!r) cache.set(p.clips, r = place(p.clips)); return r; };
export const duration = (p: Project) => { const a = placed(p); return a.length ? a[a.length - 1].end : 0; };
export const clipAt = (p: Project, t: number) => { const a = placed(p); for (let i = a.length - 1; i >= 0; i--) if (t >= a[i].start - 1e-6) return a[i]; return a[0]; };
export const fmt = (t: number, frac = false) => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${frac ? s.toFixed(1).padStart(4, '0') : String(Math.floor(s)).padStart(2, '0')}`; };
/** Longest a clip can be on the timeline, given its source. */
export const maxDur = (c: Clip, a?: Asset) => c.kind === 'video' && a ? Math.max(MIN, tlAt(c, a.dur)) : 60;

const ease = (x: number) => x * x * (3 - 2 * x);
/** Named ways to move from one point to the next. Four numbers are the two handles of a curve, as in professional editors. */
export const EASES: { id: string; name: string; b?: number[] }[] = [
  { id: 'flow', name: 'Flow' }, { id: 'smooth', name: 'Smooth', b: [.42, 0, .58, 1] }, { id: 'in', name: 'Start slow', b: [.55, 0, .9, .55] }, { id: 'out', name: 'End slow', b: [.1, .45, .45, 1] }, { id: 'strong', name: 'Snappy', b: [.8, 0, .15, 1] }, { id: 'linear', name: 'Steady', b: [0, 0, 1, 1] }, { id: 'over', name: 'Overshoot', b: [.34, 1.5, .55, 1] }, { id: 'antic', name: 'Wind up', b: [.45, -.5, .5, 1] }, { id: 'bounce', name: 'Bounce' }, { id: 'hold', name: 'Hold' },
];
export function bez(b: number[], x: number) { if (x <= 0) return 0; if (x >= 1) return 1; const f = (p: number, q: number, u: number) => ((1 - 3 * q + 3 * p) * u + (3 * q - 6 * p)) * u * u + 3 * p * u; let lo = 0, hi = 1, u = x; for (let i = 0; i < 22; i++) { u = (lo + hi) / 2; if (f(b[0], b[2], u) < x) lo = u; else hi = u; } return f(b[1], b[3], u); }
export function easeAt(e: Key['e'], u: number): number {
  if (!e || e === 'flow') return ease(u); if (typeof e !== 'string') return bez(e, u); if (e === 'hold') return u >= 1 ? 1 : 0;
  if (e === 'bounce') { const n = 7.5625, d = 2.75; let x = u; return x < 1 / d ? n * x * x : x < 2 / d ? n * (x -= 1.5 / d) * x + .75 : x < 2.5 / d ? n * (x -= 2.25 / d) * x + .9375 : n * (x -= 2.625 / d) * x + .984375; }
  return bez(EASES.find(k => k.id === e)?.b || [.42, 0, .58, 1], u);
}
/** The way from one angle to the next: the short way, unless one of them was turned past half a circle on purpose. */
const turn = (a: number, b: number) => { if (Math.abs(a) > 180.01 || Math.abs(b) > 180.01) return b - a; let d = (b - a) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; };
/** Everything between two points. "Flow" passes through middle points without stopping, and never swings past them. */
export function keyAt(ks: Key[], t: number): Key {
  let i = ks.findIndex(k => k.t > t); if (i === 0) return ks[0]; if (i < 0) return ks[ks.length - 1]; const a = ks[i - 1], b = ks[i], h = Math.max(1e-3, b.t - a.t), x = clamp((t - a.t) / h, 0, 1);
  if (a.e === 'flow') {
    const p = ks[i - 2]?.e === 'flow' ? ks[i - 2] : null, n = b.e === 'flow' ? ks[i + 1] : null; const slope = (d0: number, h0: number, d1: number, h1: number) => { const s0 = d0 / h0, s1 = d1 / h1; return s0 * s1 <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / s0 + (h1 + 2 * h0) / s1); };
    const go = (f: (u: Key, v: Key) => number) => { const d = f(a, b), m0 = p ? slope(f(p, a), a.t - p.t || 1e-3, d, h) : 0, m1 = n ? slope(d, h, f(b, n), n.t - b.t || 1e-3) : 0, x2 = x * x, x3 = x2 * x; return (x3 - 2 * x2 + x) * h * m0 + (3 * x2 - 2 * x3) * d + (x3 - x2) * h * m1; };
    return { t, e: a.e, x: a.x + go((u, v) => v.x - u.x), y: a.y + go((u, v) => v.y - u.y), s: a.s * Math.exp(go((u, v) => Math.log(v.s / u.s))), r: a.r + go((u, v) => turn(u.r, v.r)), o: clamp(a.o + go((u, v) => v.o - u.o), 0, 1) };
  }
  const u = easeAt(a.e, x); return { t, e: a.e, x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), s: a.s * Math.pow(b.s / a.s, u), r: a.r + turn(a.r, b.r) * u, o: clamp(lerp(a.o, b.o, u), 0, 1) };
}
/** The item as it stands t seconds in, with its key points worked out. */
export function keyed<T extends Clip | Overlay>(it: T, t: number): T { if (!it.keys?.length) return it; const k = keyAt(it.keys, t); return 'zoom' in it ? { ...it, x: k.x, y: k.y, zoom: k.s, rot: k.r } : { ...it, x: k.x, y: k.y, scale: k.s, rot: k.r, opacity: k.o }; }
export const shiftKeys = (ks: Key[] | undefined, d: number) => ks?.length ? [keyAt(ks, d), ...ks.filter(k => k.t > d + .02)].map(k => ({ ...k, t: k.t - d })) : ks;

/** Speed curves, as speed at even steps through the shot. The shot keeps its length; only the pace inside it changes. */
export const RAMPS: { id: string; name: string; f: number[] }[] = [
  { id: 'none', name: 'Steady', f: [1, 1] }, { id: 'hero', name: 'Hero moment', f: [1.8, 1.7, .9, .35, .3, .35, .9, 1.7, 1.8] }, { id: 'bullet', name: 'Bullet', f: [3.4, 3.2, .9, .22, .2, .22, .9, 3.2, 3.4] }, { id: 'montage', name: 'Montage', f: [.5, .8, 2.4, .8, .45, .8, 2.4, .8, .5] },
  { id: 'rushin', name: 'Rush in', f: [3, 2.6, 1.6, .8, .6, .55, .5] }, { id: 'rushout', name: 'Rush out', f: [.5, .55, .6, .8, 1.6, 2.6, 3] }, { id: 'pulse', name: 'Heartbeat', f: [.6, 1.8, .6, 1.8, .6, 1.8, .6] },
];
const warps = new Map<string, Float64Array>();
/** Share of the source used after share u of the shot. */
export function warp(id: string | undefined, u: number): number {
  if (!id || id === 'none' || u <= 0 || u >= 1) return u <= 0 ? 0 : u >= 1 ? 1 : u; let w = warps.get(id);
  if (!w) { const f = RAMPS.find(r => r.id === id)?.f || [1, 1], N = 240; w = new Float64Array(N + 1); for (let i = 1; i <= N; i++) { const x = (i - .5) / N * (f.length - 1), k = Math.floor(x), q = ease(x - k); w[i] = w[i - 1] + f[k] * (1 - q) + f[k + 1] * q; } const all = w[N]; for (let i = 0; i <= N; i++) w[i] /= all; warps.set(id, w); }
  const x = u * (w.length - 1), i = Math.floor(x); return w[i] + (w[i + 1] - w[i]) * (x - i);
}
/** Which second of the source shows t seconds into a clip. */
export const srcAt = (c: Clip, t: number) => c.slow?.length ? slowAt(c, t) : c.in + c.speed * c.dur * warp(c.ramp, t / c.dur);
/** Seconds of film that the original video takes from its start up to second s. A change of speed is centred on its edge, so half-speed for one second always adds exactly one second. */
function spent(sl: Slow[], s: number) { let t = s; const S = (x: number) => x <= 0 ? 0 : x >= 1 ? x - .5 : x * x * x - x * x * x * x / 2; for (const k of sl) { const r = Math.max(1e-4, Math.min(k.r, k.b - k.a)), k0 = 1 / k.v - 1; t += k0 * r * (S((s - k.a + r / 2) / r) - S((s - k.b + r / 2) / r)); } return t; }
/** Speed at second s of the original. */
export function speedAt(sl: Slow[] | undefined, s: number) { let p = 1; for (const k of sl || []) { const r = Math.max(1e-4, Math.min(k.r, k.b - k.a)), w = (x: number) => ease(clamp((s - x + r / 2) / r, 0, 1)); p += (1 / k.v - 1) * (w(k.a) - w(k.b)); } return 1 / p; }
/** Where second s of the original lands in the clip. */
export const tlAt = (c: Clip, s: number) => c.slow?.length ? (spent(c.slow, s) - spent(c.slow, c.in)) / c.speed : (s - c.in) / c.speed;
function slowAt(c: Clip, t: number) { const sl = c.slow!, want = spent(sl, c.in) + t * c.speed; let lo = Math.min(0, c.in) - 1, hi = c.in + 1; while (spent(sl, lo) > want) lo -= Math.max(1, want - lo + 1); while (spent(sl, hi) < want) hi += Math.max(1, (want - spent(sl, hi)) * 4 + .1); for (let i = 0; i < 34; i++) { const m = (lo + hi) / 2; if (spent(sl, m) < want) lo = m; else hi = m; } return (lo + hi) / 2; }
export const srcEnd = (c: Clip) => srcAt(c, c.dur);
export const EDITED = (a: Clip['mix']) => !!a?.some(x => x.some(v => Math.abs(v) > .001));
