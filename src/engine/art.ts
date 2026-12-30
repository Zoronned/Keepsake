// Draws every sticker from shapes, never from a picture, so it is sharp at any size.
import { ART } from '../data/art'; import { font } from '../data/titles'; import { fontsVersion, fontsReady, fontsSettled } from './text-fonts'; import type { Project } from '../model'; import { stampBox, drawStamp, stampName } from './stamps';
type G = CanvasRenderingContext2D; interface Grad { r: boolean; c: number[]; stops: [number, string][]; m?: DOMMatrix } type Ink = string | Grad;
interface Op { p: Path2D; m: DOMMatrix; fill?: Ink; rule: CanvasFillRule; line?: Ink; lw: number; cap: CanvasLineCap; join: CanvasLineJoin; a: number; clips: Path2D[] }
let EMOJI: Record<string, string> | null = null; const plain = (s: string) => s.replace(/\ufe0f/g, '');
/** The emoji drawings are a file of their own, read once when the app opens. */
export const loadArt = async () => { if (!EMOJI) { EMOJI = (await import('../data/emoji.json')).default as Record<string, string>; ops.clear(); fontsReady(); } };

const ops = new Map<string, Op[]>();
const matrix = (t: string | null) => { let m = new DOMMatrix(); for (const [, f, v] of (t || '').matchAll(/(\w+)\(([^)]*)\)/g)) { const n = (v.match(/-?[\d.]+(?:e-?\d+)?/g) || []).map(Number); m = f === 'matrix' ? m.multiply(new DOMMatrix(n)) : f === 'translate' ? m.translate(n[0], n[1] || 0) : f === 'scale' ? m.scale(n[0], n[1] ?? n[0]) : f === 'rotate' ? m.translate(n[1] || 0, n[2] || 0).rotate(n[0]).translate(-(n[1] || 0), -(n[2] || 0)) : m; } return m; };
const rgba = (c: string, a: number) => { if (a >= 1 || !c.startsWith('#')) return c; const h = c.length < 6 ? [...c.slice(1)].map(x => x + x).join('') : c.slice(1); return `rgba(${[0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).join(',')},${a})`; };
/** Reads the small part of SVG that the drawings use. */
function read(body: string): Op[] {
  const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 128 128">${body}</svg>`, 'image/svg+xml'), root = doc.documentElement, out: Op[] = [], ids = new Map([...root.querySelectorAll('[id]')].map(e => [e.id, e]));
  const ref = (s: string | null) => s ? ids.get(s.replace(/^url\(['"]?#|^#|['"]?\)$/g, '')) : undefined, href = (e: Element) => ref(e.getAttribute('href') || e.getAttribute('xlink:href'));
  const shape = (e: Element) => { const v = (k: string) => +(e.getAttribute(k) || 0), p = new Path2D(e.tagName === 'path' ? e.getAttribute('d') || '' : ''); if (e.tagName === 'circle') p.arc(v('cx'), v('cy'), v('r'), 0, 7); else if (e.tagName === 'ellipse') p.ellipse(v('cx'), v('cy'), v('rx'), v('ry'), 0, 0, 7); else if (e.tagName === 'rect') p.roundRect(v('x'), v('y'), v('width'), v('height'), v('rx')); return p; };
  const box = (e: Element) => { const s = document.importNode(root, true) as unknown as SVGSVGElement; s.innerHTML = ''; s.append(document.importNode(e, true)); s.setAttribute('style', 'position:fixed;left:-999px;width:128px;height:128px'); document.body.append(s); const b = (s.firstChild as SVGGraphicsElement).getBBox(); s.remove(); return b; };
  const ink = (s: string | null, e: Element): Ink | undefined => {
    if (!s || s === 'none') return; if (!s.startsWith('url')) return s; const q = ref(s); if (!q) return; const get = (k: string) => { let x: Element | undefined = q; while (x) { const v = x.getAttribute(k); if (v != null) return v; x = href(x); } return null; }; let h: Element | undefined = q; while (h && !h.querySelector('stop')) h = href(h);
    const N = (k: string, d: number) => { const v = get(k); return v == null ? d : v.endsWith('%') ? parseFloat(v) / 100 : +v; }, r = q.tagName === 'radialGradient'; let m = matrix(get('gradientTransform')); if (get('gradientUnits') !== 'userSpaceOnUse') { const b = box(e); m = new DOMMatrix([b.width, 0, 0, b.height, b.x, b.y]).multiply(m); }
    const cx = N('cx', .5), cy = N('cy', .5); return { r, c: r ? [N('fx', cx), N('fy', cy), 0, cx, cy, N('r', .5)] : [N('x1', 0), N('y1', 0), N('x2', 1), N('y2', 0)], m: m.isIdentity ? undefined : m, stops: [...(h?.querySelectorAll('stop') || [])].map(x => { const o = x.getAttribute('offset') || '0'; return [Math.min(1, Math.max(0, o.endsWith('%') ? parseFloat(o) / 100 : +o)), rgba(x.getAttribute('stop-color') || '#000', +(x.getAttribute('stop-opacity') ?? 1))]; }) };
  };
  const walk = (e: Element, m0: DOMMatrix, a0: number, up: Record<string, string>, clips0: Path2D[]) => {
    if (['defs', 'linearGradient', 'radialGradient', 'clipPath'].includes(e.tagName)) return; let m = m0.multiply(matrix(e.getAttribute('transform'))); const a = a0 * +(e.getAttribute('opacity') ?? 1), st = { ...up }; for (const k of ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'fill-rule']) { const v = e.getAttribute(k); if (v != null) st[k] = v; } let clips = clips0;
    const cl = ref(e.getAttribute('clip-path')); if (cl) { const p = new Path2D(); for (const c of cl.children) { const s = c.tagName === 'use' ? href(c) : c; if (s) p.addPath(shape(s), m.multiply(matrix(s.getAttribute('transform')))); } clips = [...clips, p]; }
    if (e.tagName === 'use') { const t = href(e); if (t) walk(t, m.translate(+(e.getAttribute('x') || 0), +(e.getAttribute('y') || 0)), a, st, clips); return; }
    if (e.tagName === 'g' || e.tagName === 'svg') { for (const c of e.children) walk(c, m, a, st, clips); return; }
    out.push({ p: shape(e), m, a, clips, fill: ink(st.fill ?? '#000', e), line: ink(st.stroke || null, e), lw: +(st['stroke-width'] || 1), cap: (st['stroke-linecap'] || 'butt') as CanvasLineCap, join: (st['stroke-linejoin'] || 'miter') as CanvasLineJoin, rule: (st['fill-rule'] || 'nonzero') as CanvasFillRule });
  }; walk(root, new DOMMatrix(), 1, {}, []); return out;
}
const paint = (g: G, i: Grad) => { const c = i.c, q = i.r ? g.createRadialGradient(c[0], c[1], c[2], c[3], c[4], Math.max(.01, c[5])) : g.createLinearGradient(c[0], c[1], c[2], c[3]); for (const [o, k] of i.stops) q.addColorStop(o, k); return q; };
function play(g: G, list: Op[]) {
  for (const o of list) {
    g.save(); for (const c of o.clips) g.clip(c); g.transform(o.m.a, o.m.b, o.m.c, o.m.d, o.m.e, o.m.f); g.globalAlpha *= o.a;
    if (o.fill) { if (typeof o.fill === 'string') { g.fillStyle = o.fill; g.fill(o.p, o.rule); } else if (o.fill.m) { const m = o.fill.m, inv = m.inverse(); if (isFinite(inv.a)) { const q = new Path2D(); q.addPath(o.p, inv); g.save(); g.transform(m.a, m.b, m.c, m.d, m.e, m.f); g.fillStyle = paint(g, o.fill); g.fill(q, o.rule); g.restore(); } } else { g.fillStyle = paint(g, o.fill); g.fill(o.p, o.rule); } }
    if (o.line) { g.strokeStyle = typeof o.line === 'string' ? o.line : paint(g, o.line); g.lineWidth = o.lw; g.lineCap = o.cap; g.lineJoin = o.join; g.stroke(o.p); } g.restore();
  }
}
const listOf = (k: string) => { let l = ops.get(k); if (!l) { const a = k.startsWith('art:') ? ART[k.slice(4)]?.svg() : EMOJI?.[plain(k)]; if (!a) return null; try { l = read(a); } catch (e) { console.error(e); return null; } if (ops.size > 160) ops.clear(); ops.set(k, l); } return l; };

/** Words as stickers. Each line: text, font, size, and a colour of its own if it has one. */
interface Say { name: string; l: [string, string, number, string?][]; ink?: string; edge?: string; top?: [string, number]; gap?: number }
const INKS: Record<string, string[]> = { gold: ['#fff2c0', '#f2c65c', '#c9862a', '#ffe08a'], rose: ['#ff9db4', '#e23d6d'], pink: ['#ffb8cf', '#e8688f'], green: ['#4fbfa5', '#17695f'], blue: ['#8fd3ff', '#3a7fd0'], plum: ['#a98bff', '#5a3fb0'], ink: ['#3a2b42', '#2a1f30'], sun: ['#ffcf5c', '#f2803c'], foil: ['#ffe1d2', '#f0a98f', '#b9614f', '#ffd0bd'], white: ['#ffffff', '#ffffff'] };
const NAVY = '#1d1838', year = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() > 8 ? 1 : 0); };
const s1 = (name: string, text: string, f: string, size: number, ink: string, edge?: string, top?: [string, number]): Say => ({ name, l: [[text, f, size]], ink, edge, top });
const SAY: Record<string, (x: string) => Say> = {
  year: y => ({ name: 'The year', l: [[y || String(year()), 'Abril Fatface', 1.5]], ink: 'gold', edge: NAVY, top: ['art:fire', .9], gap: -.1 }), hello: y => ({ name: 'Hello, new year', l: [['Hello', 'Great Vibes', .95, 'white'], [y || String(year()), 'Bebas Neue', 1.25]], ink: 'gold', edge: NAVY }),
  hny: () => ({ name: 'Happy New Year', l: [['Happy', 'Great Vibes', .95, 'white'], ['NEW YEAR', 'Cinzel', .72]], ink: 'gold', edge: NAVY, top: ['✨', .6] }), nyar: () => ({ name: 'سنة جديدة سعيدة', l: [['سنة جديدة', 'Aref Ruqaa', .95], ['سعيدة', 'Aref Ruqaa', .8, 'white']], ink: 'gold', edge: NAVY }), wish: () => ({ name: 'كل عام وأنتم بخير', l: [['كل عام', 'Aref Ruqaa', .9], ['وأنتم بخير', 'Aref Ruqaa', .9]], ink: 'gold', edge: NAVY }),
  rk: () => ({ name: 'Ramadan Kareem', l: [['Ramadan', 'Great Vibes', 1.05], ['KAREEM', 'Cinzel', .5, 'white']], ink: 'gold', edge: '#123f3d', top: ['art:moon', .62] }), mubarak: () => ({ name: 'Ramadan Mubarak', l: [['Ramadan', 'Playball', .95], ['Mubarak', 'Playball', .8]], ink: 'green', edge: '#ffffff', top: ['art:fanous', .75] }),
  rkar: () => ({ name: 'رمضان كريم', l: [['رمضان', 'Aref Ruqaa', 1.2], ['كريم', 'Aref Ruqaa', 1]], ink: 'gold', edge: '#123f3d', top: ['art:moon', .55] }), rmar: () => ({ name: 'رمضان مبارك', l: [['رمضان مبارك', 'Rakkas', 1]], ink: 'green', edge: '#ffffff' }),
  em: () => ({ name: 'Eid Mubarak', l: [['Eid', 'Great Vibes', 1.15], ['MUBARAK', 'Cinzel', .55, 'white']], ink: 'gold', edge: '#123f3d', top: ['art:star8', .5] }), emar: () => ({ name: 'عيد مبارك', l: [['عيد', 'Aref Ruqaa', 1.35], ['مبارك', 'Aref Ruqaa', 1.15]], ink: 'gold', edge: '#123f3d' }), adha: () => ({ name: 'عيد أضحى مبارك', l: [['عيد أضحى', 'Lalezar', .85], ['مبارك', 'Lalezar', .95]], ink: 'green', edge: '#ffffff', top: ['art:sheep', .8] }), fitr: () => ({ name: 'عيد فطر سعيد', l: [['عيد فطر', 'Lalezar', .85], ['سعيد', 'Lalezar', .95]], ink: 'sun', edge: '#ffffff', top: ['art:moon', .6] }), asakum: () => ({ name: 'عساكم من عواده', l: [['عساكم', 'Rakkas', 1], ['من عواده', 'Rakkas', .85]], ink: 'plum', edge: '#ffffff' }),
  hbd: () => ({ name: 'Happy Birthday', l: [['Happy', 'Pacifico', .72, 'blue'], ['Birthday', 'Pacifico', .85]], ink: 'pink', edge: '#ffffff' }), hbdar: () => ({ name: 'عيد ميلاد سعيد', l: [['عيد ميلاد', 'Lemonada', .72], ['سعيد', 'Lemonada', .85, 'blue']], ink: 'pink', edge: '#ffffff' }), hbdar2: () => ({ name: 'كل عام وأنت بخير', l: [['كل عام', 'Marhey', .8, 'sun'], ['وأنت بخير', 'Marhey', .8]], ink: 'rose', edge: '#ffffff' }), party: () => s1('Let’s party', 'Let’s party!', 'Lobster', .85, 'plum', '#ffffff'),
  love: () => ({ name: 'I love you', l: [['I love', 'Dancing Script', .8], ['you', 'Dancing Script', 1.1]], ink: 'rose', edge: '#ffffff' }), lovear: () => s1('أحبك', 'أحبك', 'Aref Ruqaa', 1.5, 'rose', '#ffffff'), forever: () => s1('Forever', 'Forever', 'Great Vibes', 1.15, 'white'), mylove: () => s1('حبيبتي', 'حبيبتي', 'Aref Ruqaa', 1.35, 'rose', '#ffffff', ['art:heart', .4]), both: () => s1('You & me', 'You & me', 'Allura', 1.15, 'white'),
  mabrouk: () => s1('ألف مبروك', 'ألف مبروك', 'Aref Ruqaa', 1.1, 'gold', NAVY), mr: () => ({ name: 'Mr & Mrs', l: [['Mr & Mrs', 'Great Vibes', 1.1]], ink: 'gold', edge: '#ffffff' }), years: () => ({ name: 'Happy anniversary', l: [['Happy', 'Allura', .85, 'white'], ['ANNIVERSARY', 'Cinzel', .46]], ink: 'gold', edge: NAVY, top: ['art:rings', .7] }),
  baby: () => ({ name: 'Hello, baby', l: [['hello', 'Fredoka', .65, 'blue'], ['baby', 'Fredoka', 1.05]], ink: 'pink', edge: '#ffffff' }), babyar: () => ({ name: 'نورت الدنيا', l: [['نورت', 'Lemonada', .85], ['الدنيا', 'Lemonada', .85]], ink: 'blue', edge: '#ffffff', top: ['⭐', .45] }), first: () => ({ name: 'My first time', l: [['my very', 'Fredoka', .5, 'sun'], ['FIRST', 'Fredoka', 1]], ink: 'green', edge: '#ffffff' }),
  congrats: () => s1('Congratulations', 'Congrats!', 'Lobster', 1, 'sun', '#ffffff'), proud: () => s1('So proud', 'So proud', 'Pacifico', .85, 'plum', '#ffffff'), cosy: () => s1('Stay cosy', 'stay cosy', 'Satisfy', .95, 'blue', '#ffffff', ['art:flake', .5]),
  family: () => s1('Family', 'Family', 'Great Vibes', 1.25, 'white'), familyar: () => s1('عائلتي', 'عائلتي', 'Aref Ruqaa', 1.25, 'white'), mum: () => ({ name: 'Best mum', l: [['best', 'Dancing Script', .65, 'plum'], ['MUM', 'Fredoka', 1.1]], ink: 'pink', edge: '#ffffff', top: ['art:heart', .4] }), mumar: () => ({ name: 'أمي الغالية', l: [['أمي', 'Rakkas', 1.15], ['الغالية', 'Rakkas', .8]], ink: 'rose', edge: '#ffffff' }), dad: () => ({ name: 'Best dad', l: [['best', 'Dancing Script', .65, 'sun'], ['DAD', 'Fredoka', 1.1]], ink: 'blue', edge: '#ffffff' }), home: () => ({ name: 'Home sweet home', l: [['home', 'Satisfy', .95], ['SWEET HOME', 'Quicksand', .3]], ink: 'white' }),
  go: () => s1('Let’s go', 'LET’S GO!', 'Bebas Neue', 1.25, 'sun', '#ffffff'), holiday: () => ({ name: 'On holiday', l: [['on', 'Satisfy', .6, 'sun'], ['HOLIDAY', 'Righteous', .85]], ink: 'blue', edge: '#ffffff' }),
};
for (let i = 0; i < 10; i++) SAY['n' + i] = () => s1(`Number ${i}`, String(i), 'Fredoka', 1.9, 'foil', '#ffffff');
const said = (k: string) => { const [, id, x] = k.split(':'); return SAY[id]?.(x || ''); };
const isAr = (t: string) => /[\u0600-\u06ff]/.test(t), face = (g: G, f: string, px: number) => { const x = font(f); g.font = `${x.weight} ${px}px ${x.css},"Tajawal","Instrument Sans Variable",sans-serif`; };
interface Line { t: string; f: string; px: number; ink: string[]; l: number; r: number; up: number; dn: number; y: number } const PAD = .16;
/** Measures words on a scale of 100, by the ink of the letters and not by their line height. */
function lay(k: string): { w: number; h: number; lines: Line[]; s: Say; top: number } | null {
  const key = k + fontsVersion, had = laid.get(key); if (had) return had; const s = said(k); if (!s) return null; mg ||= document.createElement('canvas').getContext('2d')!; mg.textAlign = 'left'; mg.textBaseline = 'alphabetic'; const U = 100, edge = s.edge ? .11 : .03, gap = (s.gap ?? .1) + (s.edge ? .05 : 0); let y = (PAD + edge) * U, w = 0; const top = s.top ? s.top[1] * U : 0; if (top) y += top + gap * U * .4;
  const lines = s.l.map(([t, f, size, c], i) => { const px = size * U; face(mg!, f, px); mg!.direction = isAr(t) ? 'rtl' : 'ltr'; const m = mg!.measureText(t); if (i) y += gap * U; const q = { t, f, px, ink: INKS[c || s.ink || 'white'], l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, up: m.actualBoundingBoxAscent, dn: m.actualBoundingBoxDescent, y: 0 }; y += q.up; q.y = y; y += q.dn; w = Math.max(w, q.l + q.r); return q; });
  const r = { w: Math.max(w, top) + (PAD + edge) * 2 * U, h: y + (PAD + edge) * U, lines, s, top }; if (laid.size > 120) laid.clear(); laid.set(key, r); return r;
}
let mg: G | null = null; const laid = new Map<string, NonNullable<ReturnType<typeof lay>>>();
function speak(g: G, k: string) {
  const b = lay(k); if (!b) return; const { s } = b; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineCap = 'round';
  const each = (f: (q: Line, x: number) => void) => { for (const q of b.lines) { face(g, q.f, q.px); g.direction = isAr(q.t) ? 'rtl' : 'ltr'; f(q, b.w / 2 + (q.l - q.r) / 2); } }, soft = (a: number) => { const t = g.getTransform().a; g.shadowColor = `rgba(12,6,16,${a})`; g.shadowBlur = 9 * t; g.shadowOffsetY = 3 * t; }, off = () => { g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetY = 0; };
  if (s.edge) { g.strokeStyle = s.edge; soft(.4); each((q, x) => { g.lineWidth = 20; g.strokeText(q.t, x, q.y); }); off(); each((q, x) => { g.lineWidth = 20; g.strokeText(q.t, x, q.y); }); } else soft(.55);
  each((q, x) => { const c = g.createLinearGradient(0, q.y - q.up, 0, q.y + q.dn); q.ink.forEach((k, i) => c.addColorStop(i / (q.ink.length - 1), k)); g.fillStyle = c; g.fillText(q.t, x, q.y); }); off();
  if (s.top) { const l = listOf(s.top[0]); if (l) { const z = b.top / 128; g.save(); g.translate(b.w / 2 - b.top / 2, PAD * 100); g.scale(z, z); play(g, l); g.restore(); } }
}

/** Size of a sticker when the unit is 1, with the empty edge around it. */
export function stickerBox(k: string): { w: number; h: number } { if (k.startsWith('stamp:')) return stampBox(k); if (k.startsWith('say:')) { const b = lay(k); if (b) return { w: b.w / 100, h: b.h / 100 }; } return k.startsWith('art:') ? { w: 1.75, h: 1.75 } : { w: 1.4, h: 1.4 }; }
/** What can be seen of it, for touch and for the frame around it. */
export const stickerInk = (k: string) => { const b = stickerBox(k), e = k.startsWith('stamp:') ? .3 : k.startsWith('say:') ? .24 : .26; return { w: b.w - e, h: b.h - e }; };
/** A canvas larger than this can fail on a phone. */
const SIDE = 3000;
export function drawSticker(cv: HTMLCanvasElement, k: string, want: number): { w: number; h: number } {
  const b = stickerBox(k), u = Math.min(want, SIDE / Math.max(b.w, b.h)), z = want / u; if (k.startsWith('stamp:')) { const d = drawStamp(cv, k, u); return { w: d.w * z, h: d.h * z }; }
  const w = Math.max(1, Math.ceil(b.w * u)), h = Math.max(1, Math.ceil(b.h * u)); cv.width = w; cv.height = h; const g = cv.getContext('2d')!;
  if (k.startsWith('say:')) { g.scale(u / 100, u / 100); speak(g, k); } else { const l = listOf(k), s = (k.startsWith('art:') ? 1.5 : 1.14) * u; if (l) { g.translate((w - s) / 2, (h - s) / 2); g.scale(s / 128, s / 128); play(g, l); } else if (!/^\w+:/.test(k)) { g.font = `${u}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k, w / 2, h / 2 + u * .06); } }
  return { w: w * z, h: h * z };
}
export const stickerName = (k: string) => stampName(k) || said(k)?.name || (k.startsWith('art:') ? ART[k.slice(4)]?.name || 'Sticker' : '');
/** The year is fixed on the day the sticker is added, so an old film keeps its own. */
export const fixed = (k: string) => k === 'say:year' || k === 'say:hello' ? `${k}:${year()}` : k;
/** Before a film or picture is saved: every drawing and every font in it must be here. */
export const readyFor = async (p: Project) => { await loadArt().catch(e => console.error(e)); for (const o of p.overlays) if (o.kind === 'text') font(o.font); else if (o.kind === 'sticker') stickerBox(o.glyph); await fontsSettled(); };
