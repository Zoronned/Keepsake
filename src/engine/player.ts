import { Renderer } from './gl'; import { Pool } from './pool'; import { Composer } from './compose'; import { AudioOut } from './audio'; import { side } from './side'; import { onFonts } from './text-fonts';
import { duration, placed, ratio, clamp } from '../model'; import { get, set, useStore } from '../store';

/** Preview: one canvas, one clock. Draws only when something changed, so a paused editor costs no battery. */
class Player {
  canvas = document.createElement('canvas'); r!: Renderer; pool!: Pool; c!: Composer; audio = new AudioOut(); t = 0; playing = false; starting = false; dirty = true; hide?: string; onframe = new Set<(t: number) => void>(); stopAt = 0; loop = false; off = false; sizing = false; after?: () => void;
  private raf = 0; private q = 1; private box = { w: 0, h: 0 }; private slow = 0; private last = 0; private hold = 0; private run = 0; error = '';
  constructor() {
    this.canvas.className = 'film'; try { this.r = new Renderer(this.canvas); this.r.warm(); this.pool = new Pool(this.r); this.c = new Composer(this.r, this.pool); this.pool.onready = () => { this.dirty = true; }; this.r.onrestore = () => { this.dirty = true; this.r.warm(); const p = get().p; if (p) this.r.need(p.clips); }; } catch (e: any) { this.error = e.message; }
    let p = get().p, A = get().assets; useStore.subscribe(s => { if (s.p !== p || s.assets !== A) { const wasPhoto = !!p?.photo; const swap = s.p !== p, id = p?.id; if (s.p && s.p.clips !== p?.clips) this.r?.need(s.p.clips); const arr = p?.audio !== s.p?.audio || p?.clips !== s.p?.clips || p?.overlays !== s.p?.overlays; const as = s.assets !== A; p = s.p; A = s.assets; this.dirty = true; if (p?.photo) { this.off = true; this.pool?.clear(); return; } if (wasPhoto) this.off = false; if (!p || p.id !== id) { this.pause(); this.t = 0; if (!p) this.pool?.clear(); } else if (swap && arr && this.playing) this.replay(); else if (as && this.playing) this.replay(); if (p) { const d = duration(p); if (this.t > d) this.seek(Math.max(0, d - .01)); } this.fit(); } });
    onFonts(() => { this.dirty = true; }); document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); else { this.dirty = true; this.r && (this.last = 0); } });
    const tick = (n: number) => { this.raf = requestAnimationFrame(tick); try { this.frame(n); } catch (e) { console.error(e); } }; if (!this.error) this.raf = requestAnimationFrame(tick);
  }
  private replayT: any = 0; private replay() { clearTimeout(this.replayT); this.replayT = setTimeout(() => { if (this.playing) { const t = this.t; this.audio.start(get().p!, get().assets, t, duration(get().p!)); } }, 140); }
  resize(w: number, h: number) { this.box = { w, h }; this.fit(); }
  private fit() { const p = get().p; if (this.off || !p || !this.box.w || !this.r) return; const R = ratio(p.aspect); let w = this.box.w, h = w / R; if (h > this.box.h) { h = this.box.h; w = h * R; } const d = Math.min(3, devicePixelRatio || 1), cap = navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 600 ? 1600 : 1800; const k = Math.min(1, cap / (Math.max(w, h) * d)) * d * (this.playing ? this.q : 1); const W = Math.max(2, Math.round(w * k / 2) * 2), H = Math.max(2, Math.round(h * k / 2) * 2); this.canvas.style.width = `${Math.round(w)}px`; this.canvas.style.height = `${Math.round(h)}px`; if (!this.sizing && (W !== this.r.W || H !== this.r.H)) { this.r.size(W, H); this.dirty = true; this.paint(); } }
  refit() { this.fit(); }
  private paint() { if (!this.r.W) return; const p = get().p; if (p && p.clips.length) this.c.draw(p, get().assets, this.t, this.hide); else { this.r.begin(); this.r.black(.07); } this.after?.(); }
  private frame(now: number) {
    const p = get().p; if (!p || this.off || this.r.lost) return; const again = this.r.cold > 0 && this.r.W > 0 && this.r.warmOne(); if (again && !this.playing) this.dirty = true; const A = get().assets, end = this.stopAt || duration(p);
    if (this.playing) {
      if (this.audio.ctx && this.audio.ctx.state !== 'running') { this.pause(); return; }
      let t = this.audio.now(); if (t >= end) { if (this.loop) { this.seek(0); this.play(); return; } this.t = Math.max(0, end - .001); this.pause(); this.t = this.stopAt ? this.t : duration(p); this.stopAt = 0; this.emit(); this.ended?.(); return; }
      this.t = t; const ns = this.pool.needs(p, A, t); this.pool.prepare(ns, true);
      if (this.pool.ready(ns) || this.hold > 24 || again) { this.paint(); this.hold = 0; } else this.hold++; // keep the last picture up rather than flash black
      const dt = now - this.last; if (this.last && dt < 400) { this.slow = this.slow * .95 + (dt > 38 ? 1 : 0) * .05; if (this.slow > .45 && this.q > .5) { this.q *= .75; this.slow = 0; this.fit(); } } this.last = now; this.emit();
    } else if (this.dirty) { this.dirty = false; this.pool.quick = now - this.moved < 260; if (this.pool.quick) this.settle(); const ns = this.pool.needs(p, A, Math.min(this.t, duration(p) - .001), .8); this.pool.prepare(ns, false); if (this.pool.ready(ns) || !this.painted || again) { this.painted = this.pool.ready(ns); this.paint(); } this.last = 0; }
  }
  private moved = -9; private settleT: any = 0; private settle() { clearTimeout(this.settleT); this.settleT = setTimeout(() => { this.dirty = true; }, 280); }
  private painted = false; ended?: () => void; private lastT = 0;
  private emit() { this.onframe.forEach(f => f(this.t)); const n = performance.now(); if (n - this.lastT > 200 || !this.playing) { this.lastT = n; if (get().t !== this.t) set({ t: this.t }); } }
  seek(t: number) { const p = get().p; if (!p) return; if (this.playing || this.starting) this.pause(); const n = clamp(t, 0, duration(p)); if (Math.abs(n - this.t) > 1e-4) this.moved = performance.now(); this.t = n; this.dirty = true; this.emit(); }
  async play(from?: number, to?: number) {
    const p = get().p; if (!p || !p.clips.length || this.playing || this.starting || this.error) return; const end = duration(p); let t = from ?? this.t; if (t >= end - .05) t = 0; this.t = t; this.stopAt = to || 0; this.audio.ensure(); this.starting = true; const my = ++this.run; set({ playing: true });
    const ns = () => this.pool.needs(get().p!, get().assets, t); this.pool.prepare(ns(), true); const t0 = performance.now(); while (!this.pool.ready(ns()) && performance.now() - t0 < 1500) { await new Promise(r => setTimeout(r, 16)); if (my !== this.run) return; this.pool.prepare(ns(), true); }
    const A = get().assets, ok = await this.audio.start(p, A, t, end); if (my !== this.run || !ok) { this.starting = false; return; } this.starting = false; this.playing = true; if (this.q < 1) this.fit(); this.last = 0; this.hold = 0; this.slow = 0; if (get().p !== p || get().assets !== A) this.replay(); // a song became ready, or something changed, while the sound was starting
  }
  pause() { this.run++; this.starting = false; if (this.playing || get().playing) { this.playing = false; this.audio.stop(); this.pool?.idle(); this.dirty = true; if (this.q < 1) this.fit(); set({ playing: false, t: this.t }); } }
  toggle() { this.playing || this.starting ? this.pause() : this.play(); }
  /** A still of the film, for its cover or to keep as a picture. */
  async still(t: number, w = 640, q = .84): Promise<Blob | null> { const p = get().p; if (!p?.clips.length) return null; const R = ratio(p.aspect); return side(w, Math.round(w / R / 2) * 2, Math.min(2560, Math.max(1280, w)), async (r, pool) => { const c = new Composer(r, pool); await pool.exact(pool.needs(p, get().assets, t, 0)); c.draw({ ...p, auto: undefined }, get().assets, t); return new Promise<Blob | null>(z => (r.canvas as HTMLCanvasElement).toBlob(z, 'image/jpeg', q)); }).catch(() => null); }
}
export const player = new Player();
export const clipStart = (id: string) => { const p = get().p; return p ? placed(p).find(q => q.clip.id === id)?.start ?? 0 : 0; };
