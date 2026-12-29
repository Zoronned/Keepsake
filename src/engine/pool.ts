import { Input, ALL_FORMATS, BlobSource, VideoSampleSink, type VideoSample, type InputVideoTrack } from 'mediabunny';
import { placed, srcAt, type Asset, type Clip, type Project } from '../model';
import { getBlob } from './db';
import type { Renderer, Src } from './gl';

const inputs = new Map<string, Promise<{ track: InputVideoTrack; sink: VideoSampleSink } | null>>();
export function openVideo(id: string) {
  let p = inputs.get(id); if (p) { inputs.delete(id); inputs.set(id, p); return p; }
  p = (async () => { const b = await getBlob('orig:' + id); if (!b) return null; const input = new Input({ source: new BlobSource(b, { maxCacheSize: 24 << 20 }), formats: ALL_FORMATS }); const track = await input.getPrimaryVideoTrack(); return track ? { track, sink: new VideoSampleSink(track) } : null; })();
  inputs.set(id, p); p.catch(() => inputs.delete(id)); while (inputs.size > 8) inputs.delete(inputs.keys().next().value!); return p;
}

const TOUCH = /iPhone|iPad|Android/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1, DEEP = TOUCH ? 5 : 8;
/** Feeds frames of one clip. It keeps a couple of frames ready ahead of the clock and never blocks drawing. */
class Feed {
  cur: VideoSample | null = null; q: VideoSample[] = []; it: AsyncGenerator<VideoSample, void, unknown> | null = null; run = 0; pos = -1; ended = false; busy = false; want = -1; at = 0; tex: WebGLTexture | null = null; ver = 0; shown = -1; gen = 0; dead = false; waiters: (() => void)[] = []; mix = false; private tex2: WebGLTexture | null = null; private has2 = -1; private now = 0; seeking = false; err = 0;
  constructor(public id: string, public asset: Asset, public key: string) { }
  private wake() { const w = this.waiters; this.waiters = []; w.forEach(f => f()); }
  private set(s: VideoSample) { if (this.cur && this.cur !== s) this.cur.close(); this.cur = s; this.ver++; }
  private drain() { this.q.forEach(s => s.close()); this.q = []; }
  stop() { this.run++; const it = this.it; this.it = null; it?.return?.().catch(() => { }); this.drain(); this.ended = false; }
  /** Paused or scrubbing: show the frame at t. Only the newest request matters. */
  async seek(t: number): Promise<void> {
    this.want = t; if (this.seeking) return; this.seeking = true; if (this.it) this.stop();
    try { while (!this.dead) { const w = this.want; const v = await openVideo(this.asset.id); if (!v || this.dead) break; let s = await v.sink.getSample(w); if (!s && w > .05) s = await v.sink.getSample(Math.max(0, this.asset.dur - .08)); if (this.dead) { s?.close(); break; } if (s) { this.set(s); this.pos = w; } if (this.want === w) break; } } catch (e) { this.err++; } finally { this.seeking = false; this.wake(); }
  }
  /** Playing: run the decoder forward from t. */
  play(t: number, ahead = 3) {
    if (this.dead || this.seeking) return; const last = this.q.length ? this.q[this.q.length - 1].timestamp : this.cur?.timestamp ?? -9;
    if (!this.busyStart && (!this.it && !this.ended || this.fresh && (t < (this.cur?.timestamp ?? t) - .25 || t > last + 1.2 && !this.ended))) this.start(t, ahead); this.want = t; this.advance(t); this.wake();
  }
  private busyStart = false; private fresh = true;
  private async start(t: number, ahead: number) {
    this.stop(); const my = this.run; this.busyStart = true; this.fresh = false; const guard = setTimeout(() => { this.busyStart = false; }, 1500);
    try {
      const v = await openVideo(this.asset.id); if (!v || my !== this.run) return; const it = this.it = v.sink.samples(Math.max(0, t));
      while (my === this.run) {
        const r = await it.next(); if (r.done) { this.ended = true; this.wake(); break; } if (my !== this.run) { r.value.close(); break; } this.busyStart = false; clearTimeout(guard);
        this.q.push(r.value); this.wake(); while (my === this.run && this.q.length >= ahead) await new Promise<void>(res => this.waiters.push(res));
      }
    } catch (e) { console.warn('Decoder', this.asset.name, e); this.err++; if (my === this.run) { this.it = null; if (this.err > 3) this.ended = true; } } finally { clearTimeout(guard); if (my === this.run) this.busyStart = false; }
  }
  private advance(t: number) { this.now = t; if (!this.fresh && this.q.length) { this.fresh = true; this.set(this.q.shift()!); this.pos = t; } while (this.q.length && this.q[0].timestamp <= t + .004) { const s = this.q.shift()!; this.set(s); this.pos = t; } if (!this.cur && this.q.length) this.set(this.q.shift()!); }
  /** Export: waits until the exact frame for t is here. */
  async exact(t: number) {
    if (!this.it && !this.ended) this.start(t, DEEP); const t0 = performance.now();
    while (true) { this.advance(t); this.wake(); if (this.q.length || this.ended || this.dead) { this.wake(); return; } if (!this.it && !this.busyStart) { this.start(t, DEEP); continue; } if (performance.now() - t0 > 20000) throw new Error(`A video stopped responding: ${this.asset.name}`); await new Promise<void>(r => { this.waiters.push(r); setTimeout(r, 250); }); }
  }
  /** Export: gets the decoder going before the shot starts. */
  lead(t: number) { if (!this.it && !this.ended && !this.busyStart) this.start(t, 3); }
  src(r: Renderer): Src | null {
    if (this.gen !== r.gen) { this.tex = null; this.tex2 = null; this.has2 = -1; this.gen = r.gen; this.shown = -1; } const s = this.cur;
    if (s && this.shown !== this.ver && this.tex2 && this.has2 === s.timestamp) { const x = this.tex; this.tex = this.tex2; this.tex2 = x; this.has2 = -1; this.shown = this.ver; }
    if (s && this.shown !== this.ver) { try { const f = s.toVideoFrame(); this.tex = r.upload(this.tex, f as any); f.close(); this.shown = this.ver; } catch { } }
    if (!this.tex) return null; const nx = this.mix && s ? this.q[0] : null; let k = 0; if (nx && nx.timestamp - s!.timestamp < .15) { k = Math.max(0, Math.min(1, (this.now - s!.timestamp) / (nx.timestamp - s!.timestamp))); if (k > .04 && this.has2 !== nx.timestamp) try { const f = nx.toVideoFrame(); this.tex2 = r.upload(this.tex2, f as any); f.close(); this.has2 = nx.timestamp; } catch { k = 0; } if (this.has2 !== nx.timestamp) k = 0; }
    return { ...(k > .04 ? { next: this.tex2!, mix: k } : {}), tex: this.tex, w: this.asset.w, h: this.asset.h, rot: s ? s.rotation : this.asset.rotation || 0, key: this.key, ver: this.ver, fx: this.asset.focus?.x, fy: this.asset.focus?.y };
  }
  dispose(r: Renderer) { this.dead = true; this.stop(); this.cur?.close(); this.cur = null; if (this.tex && this.gen === r.gen) r.drop(this.tex); if (this.tex2 && this.gen === r.gen) r.drop(this.tex2); this.tex = this.tex2 = null; this.wake(); }
}

interface Pic { tex: WebGLTexture | null; bmp: ImageBitmap | null; w: number; h: number; at: number; gen: number; load: Promise<void> | null; bytes: number; ver: number }
export interface Need { clip?: Clip; key: string; asset: Asset; t: number; soon: boolean; mix?: boolean }

/** Holds the pictures and decoders needed right now, and lets go of the rest. */
export class Pool {
  feeds = new Map<string, Feed>(); pics = new Map<string, Pic>(); tick = 0; onready?: () => void; max: number;
  constructor(public r: Renderer, public photoEdge = TOUCH ? 1600 : 2048) { this.max = TOUCH ? 150e6 : 320e6; }
  needs(p: Project, A: Record<string, Asset>, t: number, look = 1.2): Need[] {
    const out: Need[] = []; const add = (key: string, id: string | undefined, st: number, soon: boolean, mix = false) => { const a = id && A[id]; if (a) out.push({ key, asset: a, t: st, soon, mix }); };
    for (const q of placed(p)) { if (q.end <= t - .02 || q.start > t + look) continue; const soon = q.start > t; const c = q.clip; if (c.kind === 'collage') c.assets?.forEach((a, i) => add(c.id + i, a, 0, soon)); else if (c.asset) add(c.id, c.asset, c.kind === 'video' ? srcAt(c, Math.max(0, Math.min(c.dur - .02, t - q.start))) : 0, soon, !!c.blend && c.kind === 'video' && (c.speed < .99 || !!c.slow?.length)); }
    for (const o of p.overlays) if (o.kind === 'pip' && !o.off && o.start + o.dur > t && o.start < t + look) add(o.id, o.asset, o.in + Math.max(0, Math.min(o.dur - .02, t - o.start)) * o.speed, o.start > t);
    return out;
  }
  private photo(a: Asset): Pic {
    let x = this.pics.get(a.id); if (!x) { x = { tex: null, bmp: null, w: a.w, h: a.h, at: 0, gen: -1, load: null, bytes: 0, ver: 0 }; this.pics.set(a.id, x); } x.at = ++this.tick;
    if ((!x.tex || x.gen !== this.r.gen) && !x.load) { const y = x; y.load = (async () => { try { const b = await getBlob('view:' + a.id); if (!b) return; const k = Math.min(1, this.photoEdge / Math.max(a.w, a.h)); const w = Math.round(a.w * k), h = Math.round(a.h * k); let bmp: ImageBitmap; try { bmp = await createImageBitmap(b, k < 1 ? { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' } : {}); } catch { bmp = await createImageBitmap(b); } if (!this.pics.has(a.id)) { bmp.close(); return; } y.tex = this.r.upload(null, bmp, true); y.gen = this.r.gen; y.bytes = bmp.width * bmp.height * 5.4; y.ver++; bmp.close(); } catch { } finally { y.load = null; this.onready?.(); } })(); }
    return x;
  }
  /** Non-blocking: gets everything moving for time t. */
  prepare(ns: Need[], playing: boolean) {
    const live = new Set(ns.map(n => n.key));
    for (const [k, f] of this.feeds) if (!live.has(k)) { f.dispose(this.r); this.feeds.delete(k); }
    for (const n of ns) {
      if (n.asset.kind === 'photo') { this.photo(n.asset); continue; } let f = this.feeds.get(n.key); if (f && f.asset.id !== n.asset.id) { f.dispose(this.r); f = undefined; } if (!f) { f = new Feed(n.key, n.asset, n.key); this.feeds.set(n.key, f); }
      f.mix = !!n.mix; if (n.soon) { if (!f.cur && !f.seeking && !f.it && f.err < 3) { if (playing) f.play(n.t, 2); else f.seek(n.t).then(() => this.onready?.()); } }
      else if (playing) f.play(n.t); else if (f.want !== n.t || !f.cur && f.err < 3) f.seek(n.t).then(() => this.onready?.());
    }
    this.trim(ns);
  }
  /** Blocking: resolves when every frame for time t is exactly right. */
  async exact(ns: Need[]) {
    const live = new Set(ns.map(n => n.key)); for (const [k, f] of this.feeds) if (!live.has(k)) { f.dispose(this.r); this.feeds.delete(k); }
    await Promise.all(ns.map(async n => { if (n.asset.kind === 'photo') { const x = this.photo(n.asset); if (x.load && !n.soon) await x.load; return; } let f = this.feeds.get(n.key); if (!f) { f = new Feed(n.key, n.asset, n.key); this.feeds.set(n.key, f); } f.mix = !!n.mix; if (n.soon) f.lead(n.t); else await f.exact(n.t); })); this.trim(ns);
  }
  ready(ns: Need[]) { return ns.every(n => n.soon || (n.asset.kind === 'photo' ? !!this.pics.get(n.asset.id)?.tex : !!this.feeds.get(n.key)?.cur)); }
  private trim(ns: Need[]) { let sum = 0; this.pics.forEach(p => sum += p.bytes); if (sum < this.max) return; const keep = new Set(ns.map(n => n.asset.id)); for (const [k, p] of [...this.pics].sort((a, b) => a[1].at - b[1].at)) { if (sum < this.max) break; if (keep.has(k) || p.load) continue; if (p.tex && p.gen === this.r.gen) this.r.drop(p.tex); sum -= p.bytes; this.pics.delete(k); } }
  get(key: string, a?: Asset): Src | null {
    if (!a) return null; if (a.kind === 'photo') { const p = this.pics.get(a.id); if (!p?.tex || p.gen !== this.r.gen) return null; return { tex: p.tex, w: a.w, h: a.h, rot: 0, key: a.id, ver: p.ver, fx: a.focus?.x, fy: a.focus?.y }; }
    const f = this.feeds.get(key), s = f?.src(this.r) || null; if (!f || !this.quick || !a.strip || f.it || !f.seeking || (s && Math.abs((f.cur?.timestamp ?? -9) - f.want) < .6)) return s; return this.rough(a, f.want) || s;
  }
  /** Set while she slides through the film: far jumps show the small picture from the timeline until the sharp one arrives. */
  quick = false; private rolls = new Map<string, { img: ImageBitmap | null; tex: WebGLTexture | null; at: number; gen: number }>(); private cell = document.createElement('canvas');
  private rough(a: Asset, t: number): Src | null {
    let x = this.rolls.get(a.id); if (!x) { const y = x = { img: null as ImageBitmap | null, tex: null as WebGLTexture | null, at: -1, gen: -1 }; this.rolls.set(a.id, x); getBlob('strip:' + a.id).then(b => b && createImageBitmap(b)).then(i => { if (i) y.img = i; this.onready?.(); }).catch(() => { }); while (this.rolls.size > 6) { const [k, o] = this.rolls.entries().next().value!; o.img?.close(); if (o.tex && o.gen === this.r.gen) this.r.drop(o.tex); this.rolls.delete(k); } }
    if (!x.img) return null; const s = a.strip!; let i = 0, bd = 1e9; s.times.forEach((q, k) => { const d = Math.abs(q - t); if (d < bd) { bd = d; i = k; } }); if (x.gen !== this.r.gen) { x.tex = null; x.at = -1; x.gen = this.r.gen; }
    if (x.at !== i || !x.tex) { const cols = Math.min(s.n, Math.floor(4000 / s.tw)), c = this.cell; if (c.width !== s.tw || c.height !== s.th) { c.width = s.tw; c.height = s.th; } c.getContext('2d')!.drawImage(x.img, i % cols * s.tw, Math.floor(i / cols) * s.th, s.tw, s.th, 0, 0, s.tw, s.th); if (x.tex) this.r.drop(x.tex); x.tex = this.r.upload(null, c); x.at = i; }
    return { tex: x.tex, w: a.w, h: a.h, rot: 0, key: a.id + '~', ver: i, fx: a.focus?.x, fy: a.focus?.y };
  }
  dropRolls() { this.rolls.forEach(o => { o.img?.close(); if (o.tex && o.gen === this.r.gen) this.r.drop(o.tex); }); this.rolls.clear(); }
  /** Forgets where every video was, so the next request starts clean. */
  rewind() { this.feeds.forEach(f => f.dispose(this.r)); this.feeds.clear(); }
  idle() { this.feeds.forEach(f => f.stop()); }
  clear() { this.dropRolls(); this.feeds.forEach(f => f.dispose(this.r)); this.feeds.clear(); this.pics.forEach(p => { if (p.tex && p.gen === this.r.gen) this.r.drop(p.tex); }); this.pics.clear(); }
}
