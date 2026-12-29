import { useRef, useState } from 'react'; import { commit } from '../store'; import { clamp } from '../model'; import { player } from '../engine/player';
/** A turn that keeps counting past half a circle. G remembers the last angle of the fingers. */
export const wind = (G: { la?: number; tot?: number }, a: number) => { let d = a - (G.la ?? a); d = ((d + 540) % 360) - 180; G.la = a; return G.tot = (G.tot || 0) + d; };
/** Within one full circle either way, and it holds on to straight angles. */
export const angle = (r: number) => { while (r > 361.5) r -= 360; while (r < -361.5) r += 360; const s = Math.round(r / 90) * 90; return Math.abs(r - s) < 2.5 ? s : clamp(r, -360, 360); };

/** Turning, as a circle: drag around it as far as 360 degrees. */
export function Dial({ v, on, label = 'Turn', done = commit }: { v: number; on: (v: number) => void; label?: string; done?: () => void }) {
  const g = useRef<any>(null), r = useRef<SVGSVGElement>(null); const a = (e: React.PointerEvent) => { const b = r.current!.getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180 / Math.PI; };
  const R = 52, L = 2 * Math.PI * R, p = Math.min(1, Math.abs(v) / 360), step = (d: number) => { on(clamp(Math.round(v) + d, -360, 360)); done(); };
  return <div className="dial"><svg ref={r} viewBox="-70 -70 140 140" role="slider" tabIndex={0} aria-label={label} aria-valuemin={-360} aria-valuemax={360} aria-valuenow={Math.round(v)} onKeyDown={e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); step(d * (e.shiftKey ? 15 : 1)); } }}
    onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); g.current = { la: a(e), v, id: e.pointerId }; }} onPointerMove={e => { const G = g.current; if (!G || G.id !== e.pointerId) return; const n = clamp(G.v + wind(G, a(e)), -360, 360); if (n !== G.v + G.tot) { G.tot = n - G.v; } const s = angle(n), was = G.s; G.s = s; if (s !== was && s % 90 === 0) navigator.vibrate?.(5); on(+s.toFixed(1)); }} onPointerUp={e => { if (g.current?.id === e.pointerId) { g.current = null; done(); } }} onPointerCancel={() => { g.current = null; done(); }}>
    <circle r="66" className="hitc" /><circle r={R} className="ring" />{Array.from({ length: 24 }, (_, i) => <path key={i} className={'tick' + (i % 6 ? '' : ' big')} d={`M0 ${i % 6 ? -41 : -38}V-44`} transform={`rotate(${i * 15})`} />)}
    <circle r={R} className="arc" strokeDasharray={`${p * L} ${L}`} transform={v < 0 ? 'rotate(-90) scale(1 -1)' : 'rotate(-90)'} /><g transform={`rotate(${v})`}><circle cy={-R} r="12" className="knob" /></g><text y="2" textAnchor="middle" dominantBaseline="middle">{Math.round(v)}°</text></svg>
    <span><button type="button" aria-label="One degree less" onClick={() => step(-1)}>−</button><button type="button" className="zero" disabled={!v} onClick={() => { on(0); done(); }}>Straight</button><button type="button" aria-label="One degree more" onClick={() => step(1)}>+</button></span></div>;
}

/** The enlarged view that shows a small thing while a finger is on it. x, y and span are in the picture's own pixels. */
export function lens(el: HTMLCanvasElement | null, src: HTMLCanvasElement, x: number, y: number, span: number, finger: number) {
  if (!el) return; const d = Math.min(3, devicePixelRatio || 1), S = Math.round(136 * d); if (el.width !== S) { el.width = S; el.height = S; } el.style.display = 'block'; el.classList.toggle('right', finger < .5);
  const g = el.getContext('2d')!; g.fillStyle = '#17131c'; g.fillRect(0, 0, S, S); const k = S / span, x0 = x - span / 2, y0 = y - span / 2, a = Math.max(0, x0), b = Math.max(0, y0), c = Math.min(src.width, x0 + span), e = Math.min(src.height, y0 + span); if (c > a && e > b) g.drawImage(src, a, b, c - a, e - b, (a - x0) * k, (b - y0) * k, (c - a) * k, (e - b) * k);
}

/** The white line above Play. Up gives the timeline and the menus more room, down gives the picture more. */
const KEY = 'keepsake-split'; export const split0 = () => { try { return +(localStorage.getItem(KEY) || 0) || 0; } catch { return 0; } };
export function Grab({ dx, set }: { dx: number; set: (v: number) => void }) {
  const g = useRef<any>(null), [on, setOn] = useState(false); const keep = (v: number) => { set(v); try { localStorage.setItem(KEY, String(Math.round(v))); } catch { } };
  const room = (el: Element) => { const m = el.closest('.editor')!, s = m.querySelector('.stage')!.getBoundingClientRect().height, t = m.querySelector('.tl')!.getBoundingClientRect().height; return [dx - Math.max(0, t - 92), dx + Math.max(0, s - 120)]; };
  const end = (e: React.PointerEvent) => { const G = g.current; if (!G || G.id !== e.pointerId) return; g.current = null; setOn(false); player.sizing = false; player.refit(); if (G.moved) { keep(G.now); return; } const n = performance.now(); if (n - last < 350) keep(0); last = n; };
  return <div className={'grab' + (on ? ' on' : '')} role="separator" aria-orientation="horizontal" aria-label="Size of the picture and the timeline. Drag up or down. Tap twice to go back." aria-valuenow={Math.round(dx)} tabIndex={0} onKeyDown={e => { const d = e.key === 'ArrowUp' ? 24 : e.key === 'ArrowDown' ? -24 : 0; if (!d) return; e.preventDefault(); e.stopPropagation(); const [a, b] = room(e.currentTarget); keep(clamp(dx + d, Math.min(a, dx), Math.max(b, dx))); }}
    onPointerDown={e => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); const [a, b] = room(e.currentTarget); g.current = { id: e.pointerId, y: e.clientY, a, b, now: dx, from: dx, moved: false, el: e.currentTarget.closest('.editor') }; setOn(true); player.sizing = true; }}
    onPointerMove={e => { const G = g.current; if (!G || G.id !== e.pointerId) return; const d = G.y - e.clientY; if (!G.moved && Math.abs(d) < 4) return; G.moved = true; G.now = clamp(G.from + d, G.a, G.b); if (Math.abs(G.now) < 8) G.now = 0; G.el.style.setProperty('--dx', G.now + 'px'); }} onPointerUp={end} onPointerCancel={end}><i /></div>;
}
let last = 0;
