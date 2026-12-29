import { useEffect, useRef, useState } from 'react';
import { get } from '../store'; import { side } from '../engine/side'; import { player } from '../engine/player'; import { Renderer } from '../engine/gl'; import { LOOKS, FX } from '../data/looks'; import { placed, srcEnd, type Clip, type Project } from '../model';
const frame = () => new Promise<number>(r => requestAnimationFrame(r));
const plain = (c: Clip): Clip => ({ ...c, trans: 'none', keys: undefined, ramp: undefined, slow: undefined, dur: Math.min(c.dur, 3), ...(c.kind === 'video' ? { in: c.in + Math.min(c.dur * c.speed / 2, 2) } : {}) });
const shape = () => { const R = player.r.W / player.r.H || 1.78; return R >= 1.2 ? [184, Math.round(184 / R / 2) * 2] : R > .9 ? [150, 150] : [Math.round(190 * R / 2) * 2, 190]; };

/** Pictures of this shot in every look or effect, drawn with the real engine a few at a time, so the panel opens at once. */
const kept = new Map<string, Record<string, string>>();
export function useSwatches(c: Clip | undefined, kind: 'look' | 'fx') {
  const key = c ? [kind, c.id, c.asset, c.in, c.fit, c.zoom, c.x, c.y, c.rot, c.flip, player.r?.W > player.r?.H, kind === 'fx' ? c.look + c.lookAmt : ''].join() : ''; const [m, setM] = useState<Record<string, string>>(kept.get(key) || {});
  useEffect(() => {
    const had = kept.get(key); setM(had || {}); if (!c || had) return; let on = true; const [w, h] = shape(), base = plain(c);
    side(w, h, 400, async (r, pool) => {
      if (!on) return; const A = get().assets, p: Project = { ...get().p!, clips: [base], overlays: [], audio: [] }; await pool.exact(pool.needs(p, A, 0, 0)); const out: Record<string, string> = {}; let last = performance.now();
      const srcs = c.kind === 'collage' ? c.assets!.map((a, i) => pool.get(c.id + i, A[a])) : [pool.get(c.id, A[c.asset!])], todo = [...(kind === 'look' ? LOOKS : FX)].map(x => ({ ...base, ...(kind === 'look' ? { look: x.id, lookAmt: 1 } : { fx: x.id, fxAmt: .9 }), mix: undefined, _: x.id }) as Clip & { _: string }); todo.forEach(x => r.ready(Renderer.key(x)));
      while (todo.length && on) { const i = todo.findIndex(x => r.ready(Renderer.key(x))); if (i < 0) { await frame(); continue; } const x = todo.splice(i, 1)[0]; r.begin(); r.clip(x, srcs, .9, null); out[x._] = (r.canvas as HTMLCanvasElement).toDataURL('image/jpeg', .8); if (performance.now() - last > 9) { setM({ ...out }); await frame(); last = performance.now(); } }
      if (on) { setM(out); kept.set(key, out); if (kept.size > 12) kept.delete(kept.keys().next().value!); }
    }).catch(() => { }); return () => { on = false; };
  }, [key]); return m;
}

/** Moving previews of transitions between the two real shots. Only tiles on screen are drawn, a few milliseconds of work per frame. */
export function useLiveCuts(a: Clip | undefined, b: Clip | undefined) {
  const tiles = useRef(new Map<Element, string>()), seen = useRef(new Set<Element>()), io = useRef<IntersectionObserver | null>(null); io.current ||= new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? seen.current.add(e.target) : seen.current.delete(e.target)), { rootMargin: '30px' });
  const refs = useRef(new Map<string, (el: HTMLCanvasElement | null) => void>()); const ref = (id: string) => { let f = refs.current.get(id); if (!f) { let was: Element | null = null; refs.current.set(id, f = el => { if (was) { io.current!.unobserve(was); tiles.current.delete(was); seen.current.delete(was); } was = el; if (el) { tiles.current.set(el, id); io.current!.observe(el); } }); } return f; };
  useEffect(() => () => { io.current?.disconnect(); io.current = null; }, []);
  useEffect(() => {
    if (!a || !b) return; let on = true; const [w, h] = shape(), still = matchMedia('(prefers-reduced-motion:reduce)').matches; const A0 = { ...plain(a), id: a.id + '-a', ...(a.kind === 'video' ? { in: Math.max(0, srcEnd(a) - 1) } : {}), dur: 2 }, B0 = { ...plain(b), id: b.id + '-b', in: b.in, dur: 2, trans: 'dissolve', transDur: .5 };
    side(w, h, 400, async (r, pool) => {
      if (!on) return; const A = get().assets, p: Project = { ...get().p!, clips: [A0, B0], overlays: [], audio: [] }, q = placed(p)[1]; await pool.exact(pool.needs(p, A, q.start + q.tin / 2, 0)); const srcs = (c: Clip) => c.kind === 'collage' ? c.assets!.map((x, i) => pool.get(c.id + i, A[x])) : [pool.get(c.id, A[c.asset!])];
      const fa = r.hold(f => r.clip(A0, srcs(A0), 1.7, f)), fb = r.hold(f => r.clip(B0, srcs(B0), .3, f)); const t0 = performance.now(), drew = new Map<Element, number>(); let turn = 0;
      try {
        while (on) {
          const now = await frame(); if (!on || r.lost) break; if (player.playing || player.starting || document.hidden) continue; const list = [...seen.current]; if (!list.length) continue; const s = performance.now(); let left = list.length;
          while (left-- && performance.now() - s < 5) {
            const el = list[turn++ % list.length] as HTMLCanvasElement, id = tiles.current.get(el); if (!id) continue; const was = drew.get(el); if (was !== undefined && (still || now - was < 38)) continue; if (id !== 'none' && !r.ready(Renderer.tkey(id))) continue;
            if (el.width !== w || el.height !== h) { el.width = w; el.height = h; } const u = still ? .5 : ((now - t0) / 2300 + .12) % 1, x = Math.min(1, Math.max(0, (u - .2) / .5)); r.begin(); r.transition(fa, fb, id === 'none' ? 'dissolve' : id, id === 'none' ? (x < .5 ? 0 : 1) : x, 'preview'); el.getContext('2d')!.drawImage(r.canvas as HTMLCanvasElement, 0, 0); if (was === undefined) el.classList.add('in'); drew.set(el, now);
          }
        }
      } finally { r.release(fa); r.release(fb); }
    }).catch(() => { }); return () => { on = false; };
  }, [a?.id, a?.asset, a?.look, b?.id, b?.asset, b?.look, a?.dur, a?.in, b?.in]); return ref;
}
