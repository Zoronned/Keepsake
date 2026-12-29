import { placed, clamp, duration, keyed, type Asset, type Project, type Overlay } from '../model';
import type { Renderer, Src } from './gl';
import type { Pool } from './pool';
import { fontsVersion } from "./text-fonts";
import { drawText, drawGlyph, isStill } from './text';
import { drawStamp, stampBox } from './stamps';

const hexc = (h: string) => { const n = parseInt(h.slice(1, 7), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
interface Card { cv: HTMLCanvasElement; tex: WebGLTexture | null; key: string; w: number; h: number; gen: number; at: number }
/** Draws one frame of a film. Preview and export both come through here. */
export class Composer {
  private cards = new Map<string, Card>(); private n = 0;
  /** Id of a shot to show without its colours, for comparing. */
  plain?: string;
  constructor(public r: Renderer, public pool: Pool) { }
  private srcs(p: Project, A: Record<string, Asset>, i: number): (Src | null)[] { const c = p.clips[i]; return c.kind === 'collage' ? (c.assets || []).map((a, k) => this.pool.get(c.id + k, A[a])) : c.asset ? [this.pool.get(c.id, A[c.asset])] : []; }
  draw(p: Project, A: Record<string, Asset>, t: number, hide?: string) {
    const r = this.r; if (r.lost) return; r.begin(); const ps = placed(p); if (!ps.length) { r.black(.06); return; }
    const end = duration(p); t = clamp(t, 0, end - 1e-4); let i = ps.length - 1; while (i > 0 && t < ps[i].start) i--; const q = ps[i], prev = ps[i - 1];
    if (q.tin > 0 && t < q.start + q.tin && prev) {
      const a = r.layer(); r.clip(prev.clip, this.srcs(p, A, i - 1), t - prev.start, a); const b = r.layer(); r.clip(q.clip, this.srcs(p, A, i), t - q.start, b); r.transition(a, b, q.clip.trans, (t - q.start) / q.tin, q.clip.id);
    } else r.clip(q.clip, this.srcs(p, A, i), t - q.start, null, this.plain === q.clip.id);
    r.bars(p.bars); this.n++;
    for (const o of p.overlays) if (t >= o.start && t < o.start + o.dur && o.id !== hide && !o.off) this.overlay(o, A, t - o.start);
    if (this.cards.size > 24) for (const [k, c] of this.cards) if (this.n - c.at > 300) { if (c.tex && c.gen === r.gen) r.drop(c.tex); c.cv.width = c.cv.height = 1; this.cards.delete(k); }
    if (p.auto) { const o = Math.min(clamp(t / .7, 0, 1), clamp((end - t) / 1.2, 0, 1)); r.fade(o * o * (3 - 2 * o)); }
  }
  private overlay(o0: Overlay, A: Record<string, Asset>, t: number) {
    const o = keyed(o0, t);
    const r = this.r, W = r.W, H = r.H, base = Math.min(W, H), rot = o.rot * Math.PI / 180;
    if (o.kind === 'pip') {
      const s = this.pool.get(o.id, A[o.asset]); if (!s) return; const k = clamp(Math.min(t, o.dur - t) / .42, 0, 1), e = 1 - Math.pow(1 - k, 3), en = o.enter || 'soft', back = en === 'pop' && k < 1 ? 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2) : 1; const ex = en === 'left' ? -(1 - e) * W * .5 : en === 'right' ? (1 - e) * W * .5 : 0, ey = en === 'up' ? (1 - e) * H * .4 : 0, er = en === 'spin' ? (1 - e) * -1.6 : 0; let w = base * .42 * o.scale * (en === 'pop' ? Math.max(.01, back) : en === 'spin' ? .3 + .7 * e : en === 'soft' ? .92 + .08 * e : 1), h = w * s.h / s.w; if (h > w * 1.5) { w *= .8; h = w * s.h / s.w; } let iw = w, ih = h; if (o.shape === 'circle') { const d = Math.min(w, h); w = h = d; }
      const bw = o.shape === 'print' ? base * .016 : 0; const bare = o.shape === 'rect' || !!o.key || !!o.blend && o.blend !== 'normal'; r.quad(null, s, [o.x * W + ex, o.y * H + ey, w + bw * 2, h + bw * 2], { w: iw, h: ih, x: 0, y: 0 }, { rot: rot + er, mode: o.blend, key: o.key ? [...hexc(o.key.c), .12 + o.key.t * .7] : undefined, soft: o.key?.soft, rad: o.shape === 'circle' ? w / 2 : o.shape === 'round' ? w * .07 : o.shape === 'print' ? bw * .2 : 0, border: bw, shadow: bare ? 0 : base * .035, edge: true, alpha: o.opacity * (en === 'none' ? 1 : e) }); return;
    }
    let c = this.cards.get(o.id); if (!c) { c = { cv: document.createElement('canvas'), tex: null, key: '', w: 0, h: 0, gen: r.gen, at: 0 }; this.cards.set(o.id, c); } if (c.gen !== r.gen) { c.tex = null; c.key = ''; c.gen = r.gen; } c.at = this.n;
    if (o.kind === 'text') {
      const still = isStill(o, t); const key = still ? `${W}x${H}|${o.text}|${o.sub}|${o.font}|${o.size}|${o.scale}|${o.color}|${o.accent}|${o.look}|${o.align}|${o.caps}|${o.spacing}|${o.rule}|${fontsVersion}` : '';
      if (!still || c.key !== key) { const d = drawText(c.cv, o, t, W, H); if (!d) return; if (c.w !== d.w || c.h !== d.h) { if (c.tex) r.drop(c.tex); c.tex = null; } c.w = d.w; c.h = d.h; c.tex = r.upload(c.tex, c.cv); c.key = key; }
      const pad = 0; const x = o.align === 'left' && o.x < .5 ? o.x * W + c.w / 2 - pad : o.align === 'right' && o.x > .5 ? o.x * W - c.w / 2 : o.x * W;
      r.quad(null, { tex: c.tex! }, [x, o.y * H, c.w, c.h], { w: c.w, h: c.h, x: 0, y: 0 }, { rot, alpha: o.opacity }); return;
    }
    const stamp = o.glyph.startsWith('stamp:'), px = Math.round(base * .2 * o.scale), key = o.glyph + px + (stamp ? fontsVersion : ''); if (c.key !== key) { const d = stamp ? drawStamp(c.cv, o.glyph, Math.min(px, 500)) : drawGlyph(c.cv, o.glyph, Math.min(px, 700)), k = px / Math.min(px, stamp ? 500 : 700); if (c.tex) r.drop(c.tex); c.tex = r.upload(null, c.cv); c.w = d.w * k; c.h = d.h * k; c.key = key; }
    const i = clamp(t / .4, 0, 1), u = clamp((o.dur - t) / .3, 0, 1); let k = i < 1 ? 1 + 2.4 * Math.pow(i - 1, 3) + 1.4 * Math.pow(i - 1, 2) : 1, a = Math.min(1, i * 3) * u, dy = 0, dr = 0;
    if (o.loop === 'float') { dy = Math.sin(t * 2) * base * .012; dr = Math.sin(t * 1.3) * .05; } else if (o.loop === 'beat') k *= 1 + .1 * Math.pow(Math.max(0, Math.sin(t * 5.2)), 3); else if (o.loop === 'wiggle') dr = Math.sin(t * 7) * .12; else if (o.loop === 'spin') dr = t * 1.4; else if (o.loop === 'twinkle') { a *= .55 + .45 * Math.sin(t * 4); k *= .92 + .08 * Math.sin(t * 4); }
    r.quad(null, { tex: c.tex! }, [o.x * W, o.y * H + dy, c.w * k, c.h * k], { w: c.w * k, h: c.h * k, x: 0, y: 0 }, { rot: rot + dr, alpha: o.opacity * a });
  }
  /** Size of an overlay in the frame, in pixels, for hit tests and the selection box. */
  box(o0: Overlay, A: Record<string, Asset>, t = 0): { x: number; y: number; w: number; h: number } | null {
    const o = keyed(o0, t), W = this.r.W, H = this.r.H, base = Math.min(W, H); if (o.kind === 'pip') { const a = A[o.asset]; if (!a) return null; let w = base * .42 * o.scale, h = w * a.h / a.w; if (h > w * 1.5) { w *= .8; h = w * a.h / a.w; } if (o.shape === 'circle') w = h = Math.min(w, h); return { x: o.x * W, y: o.y * H, w, h }; }
    if (o.kind === 'sticker' && o.glyph.startsWith('stamp:')) { const d = stampBox(o.glyph), s = base * .2 * o.scale; return { x: o.x * W, y: o.y * H, w: d.w * s, h: d.h * s }; } if (o.kind === 'sticker') { const s = base * .22 * o.scale; return { x: o.x * W, y: o.y * H, w: s, h: s }; } const c = this.cards.get(o.id); if (!c?.w) return null; const x = o.align === 'left' && o.x < .5 ? o.x * W + c.w / 2 : o.align === 'right' && o.x > .5 ? o.x * W - c.w / 2 : o.x * W; const pad = (o.size * base * o.scale) * .4; return { x, y: o.y * H, w: Math.max(40, c.w - pad * 2), h: Math.max(30, c.h - pad * 2) };
  }
}
