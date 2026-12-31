import { useEffect, useRef, useState, useSyncExternalStore } from 'react'; import { get, set, useStore } from '../store'; import { SETS } from '../data/stickers'; import { drawSticker, stickerBox, stickerName } from '../engine/art'; import { has, toned } from '../engine/emoji'; import { onFonts } from '../engine/text-fonts'; import { FONTS } from '../data/titles'; import type { Overlay, TextItem } from '../model'; import { Pic, Seg } from './parts'; import { Icon } from './icons';

/** Small pictures of stickers are drawn a few at a time, so that a full page of them never holds up a finger. */
const queue = new Set<() => void>(); let busy = 0; const turn = () => { const t = performance.now(); for (const f of queue) { queue.delete(f); f(); if (performance.now() - t > 9) break; } busy = queue.size ? requestAnimationFrame(turn) : 0; }; const later = (f: () => void) => { queue.add(f); busy ||= requestAnimationFrame(turn); return () => { queue.delete(f); }; };
export function Sticker({ k, w = 56, h = w }: { k: string; w?: number; h?: number }) {
  const r = useRef<HTMLCanvasElement>(null); useEffect(() => { const f = () => { const c = r.current; if (!c) return; const b = stickerBox(k), u = Math.min(w / b.w, h / b.h) * (/^say:(?!s?n\d)/.test(k) ? 1 : 1.16); drawSticker(c, k, u * Math.min(3, devicePixelRatio || 1)); c.style.width = b.w * u + 'px'; c.style.height = b.h * u + 'px'; }; let stop = later(f); const un = onFonts(() => { stop(); stop = later(f); }); return () => { stop(); un(); }; }, [k, w, h]);
  return <span className="stk" style={{ width: w, height: h }}><canvas ref={r} width={1} height={1} /></span>;
}

let last = ''; const used = (key = 'ks-stickers'): string[] => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } }, use = (k: string, key = 'ks-stickers') => { try { localStorage.setItem(key, JSON.stringify([k, ...used(key).filter(x => x !== k)].slice(0, 24))); } catch { /* a private window may refuse */ } };
const Tabs = ({ v, on, items }: { v: string; on: (id: string) => void; items: { id: string; name: string }[] }) => { const r = useRef<HTMLDivElement>(null); useEffect(() => { r.current?.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, []); return <div className="chips" ref={r}>{items.map(s => <button key={s.id} className={v === s.id ? 'on' : ''} aria-pressed={v === s.id} onClick={() => on(s.id)}>{s.name}</button>)}</div>; };
/** Stickers by occasion. The ones used lately are kept in a list of their own. */
export function StickerPicker({ onAdd }: { onAdd: (k: string) => void }) {
  const [mine] = useState(() => used().filter(k => /^(art:s-|say:s)/.test(k))), [tab, setTab] = useState(last || SETS[0].id); const art = tab === 'recent' ? mine : (SETS.find(s => s.id === tab) || SETS[0]).art;
  const add = (k: string) => { use(k); onAdd(k); };
  return <><Tabs v={tab} on={id => { last = id === 'recent' ? '' : id; setTab(id); }} items={[...(mine.length ? [{ id: 'recent', name: 'Recent' }] : []), ...SETS]} /><div className="stickers" key={tab}>{art.map(k => { const say = k.startsWith('say:') && !/^say:s?n\d$/.test(k); return <button key={k} data-k={k} className={say ? 'say' : ''} aria-label={stickerName(k) || k} onClick={() => add(k)}><Sticker k={k} w={say ? 122 : 54} h={say ? 72 : 54} /></button>; })}</div></>;
}

let lastE = ''; const TONES = ['#ffcc33', '#f8dcc0', '#e3bd97', '#c4956c', '#9b6b47', '#5e4334'];
/** Every regular emoji, as this device draws them, in the order of its keyboard. */
export function EmojiPicker({ onAdd }: { onAdd: (k: string) => void }) {
  const [mine] = useState(() => used('ks-emoji')), [tab, setTab] = useState(lastE || (mine.length ? 'recent' : 'smile')), [tone, setTone] = useState(() => +(localStorage.getItem('ks-tone') || 0) || 0), [all, setAll] = useState<{ id: string; name: string; all: string }[]>([]); useEffect(() => { let on = true; import('../data/emoji.json').then(m => on && setAll(m.default)); return () => { on = false; }; }, []);
  const list = tab === 'recent' ? mine : (all.find(g => g.id === tab)?.all.split(' ') || []).filter(e => !e.endsWith('?') || has(e.replace(/[+?]+$/, ''))), skin = tab === 'people' || tab === 'smile' && list.some(e => e.includes('+'));
  return <><Tabs key={all.length} v={tab} on={id => { lastE = id === 'recent' ? '' : id; setTab(id); }} items={[...(mine.length ? [{ id: 'recent', name: 'Recent' }] : []), ...all]} />{skin && <div className="tones" role="group" aria-label="Skin tone">{TONES.map((c, i) => <button key={c} aria-label={i ? `Skin tone ${i}` : 'Yellow'} aria-pressed={tone === i} className={tone === i ? 'on' : ''} style={{ background: c }} onClick={() => { setTone(i); try { localStorage.setItem('ks-tone', String(i)); } catch { /* fine */ } }} />)}</div>}<div className="emojis" key={tab}>{list.map(e => { const b = e.replace(/[+?]+$/, ''), k = /\+\??$/.test(e) ? toned(b, tone) : b; return <button key={b} data-k={b} onClick={() => { use(k, 'ks-emoji'); onAdd(k); }}>{k}</button>; })}</div></>;
}

/** One thing on the picture, in screen pixels from the corner of the picture. */
export interface Spot { o: Overlay; x: number; y: number; w: number; h: number; rot: number }
const away = (s: Spot, x: number, y: number) => { const a = -s.rot * Math.PI / 180, dx = x - s.x, dy = y - s.y, u = Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) - s.w / 2, v = Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) - s.h / 2; return Math.max(u, v) <= 0 ? Math.max(u, v) : Math.hypot(Math.max(0, u), Math.max(0, v)); };
const tiny = (s: Spot) => Math.min(s.w, s.h) < 90;
/** What a finger meant: the thing whose middle is nearest among those under it, or a small one it just missed. The list goes from front to back. */
export function meant(list: Spot[], x: number, y: number): Overlay | null {
  const hits: Spot[] = []; for (const s of list) { if (away(s, x, y) > 0) continue; if (s.o.kind === 'pip') { if (!hits.length) hits.push(s); break; } hits.push(s); }
  if (hits.length) { const f = (s: Spot) => Math.hypot(x - s.x, y - s.y) / Math.hypot(s.w, s.h); return hits.reduce((a, b) => f(b) < f(a) - .02 ? b : a).o; }
  let best: Spot | null = null, d = 1e9; for (const s of list) { const v = away(s, x, y); if (v < (tiny(s) ? 22 : 10) && v < d) { d = v; best = s; } } return best && best.o;
}
/** True where several small things are so close that a finger covers more than one. */
export const crowd = (list: Spot[], x: number, y: number) => list.filter(s => tiny(s) && away(s, x, y) < 20).length > 1;

let shown = false; const heard = new Set<() => void>(); export const showList = (v: boolean) => { if (shown !== v) { shown = v; heard.forEach(f => f()); } }; const useShown = () => useSyncExternalStore(f => { heard.add(f); return () => { heard.delete(f); }; }, () => shown);
const what = (o: Overlay) => o.kind === 'text' ? o.text.replace(/\s+/g, ' ') || 'Words' : o.kind === 'pip' ? 'Picture' : stickerName(o.glyph) || o.glyph;
/** The things at this moment, front first, as buttons under the picture. The same numbers stand on the picture. */
export function Things({ now, spots, onOpen, base }: { /** The photo under everything, when it can be chosen too. */ base?: { id: string; asset?: string }; now: (o: Overlay, t: number) => boolean; spots: () => Spot[]; onOpen?: () => void }) {
  const all = useStore(s => s.p?.overlays), t = useStore(s => s.t), sel = useStore(s => s.sel), playing = useStore(s => s.playing), open = useShown(), bar = useRef<HTMLDivElement>(null); const list = (all || []).filter(o => !o.off && now(o, t)).reverse();
  useEffect(() => { if (open) bar.current?.querySelector('.on')?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' }); }, [sel?.id, open]);
  const n = list.length + (base ? 1 : 0); if (!all?.length || (!open && (n < 2 || playing))) return null;
  if (!open) return <button className="things-b" aria-label={`Choose from ${n} things on the picture`} onClick={() => showList(true)}><Icon n="layers" s={18} />{n}</button>;
  return <div className="things"><div className="things-l" ref={bar} role="listbox" aria-label="On the picture now">{list.map((o, i) => <button key={o.id} role="option" data-id={o.id} aria-selected={sel?.id === o.id} aria-label={`${i + 1}, ${what(o)}`} className={sel?.id === o.id ? 'on' : ''} onClick={() => { if (sel?.id === o.id) onOpen?.(); else set({ sel: { t: 'overlay', id: o.id } }); }}>{o.kind === 'pip' ? <Pic k={'thumb:' + o.asset} /> : o.kind === 'text' ? <span className="word" dir="auto" style={{ fontFamily: FONTS.find(f => f.id === o.font)?.css }}>{what(o)}</span> : <Sticker k={o.glyph} w={o.glyph.startsWith('say:') || o.glyph.startsWith('stamp:') ? 70 : 40} h={40} />}<i>{i + 1}</i></button>)}{base && <button role="option" data-id={base.id} aria-selected={sel?.id === base.id} aria-label={`${n}, the photo`} className={sel?.id === base.id ? 'on' : ''} onClick={() => { if (sel?.id === base.id) onOpen?.(); else set({ sel: { t: 'clip', id: base.id } }); }}><Pic k={'thumb:' + base.asset} /><i>{n}</i></button>}{!n && <p>Nothing on the picture at this moment.</p>}</div><button className="icon" aria-label="Close the list" onClick={() => showList(false)}><Icon n="check" s={20} /></button>{!playing && list.length > 1 && <Tags spots={spots} />}</div>;
}
/** The numbers on the picture. They follow the things while they move. */
function Tags({ spots }: { spots: () => Spot[] }) { const r = useRef<HTMLSpanElement>(null); useEffect(() => { const host = r.current!.closest('.stage')!.querySelector('.film-hold')!, box = document.createElement('div'); box.className = 'tags'; host.append(box); let raf = 0; const f = () => { raf = requestAnimationFrame(f); const l = spots(), s = get().sel?.id; while (box.children.length < l.length) box.append(document.createElement('i')); while (box.children.length > l.length) box.lastChild!.remove(); l.forEach((q, i) => { const e = box.children[i] as HTMLElement, a = q.rot * Math.PI / 180, u = -q.w / 2, v = -q.h / 2; e.textContent = String(i + 1); e.className = q.o.id === s ? 'on' : ''; e.style.transform = `translate(${(q.x + u * Math.cos(a) - v * Math.sin(a)).toFixed(1)}px,${(q.y + u * Math.sin(a) + v * Math.cos(a)).toFixed(1)}px) scale(var(--zi,1))`; }); }; f(); return () => { cancelAnimationFrame(raf); box.remove(); }; }, []); return <span ref={r} hidden />; }

const AR = /[\u0600-\u06ff]/;
/** Every font, shown in the words that are being written. */
export function FontPicker({ o, on }: { o: Pick<TextItem, 'text' | 'font'>; on: (id: string) => void }) {
  const [ar, setAr] = useState(() => AR.test(o.text) ? 'ar' : 'en'), box = useRef<HTMLDivElement>(null); const own = o.text.replace(/\s+/g, ' ').trim(), fits = !!own && AR.test(own) === (ar === 'ar'), t = fits ? [...own].slice(0, 18).join('') : ar === 'ar' ? 'أجمل الذكريات' : 'Sweet moments'; useEffect(() => { box.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }, [ar]);
  return <><Seg label="Letters" v={ar} on={setAr} items={[['en', 'English'], ['ar', 'العربية']]} /><div className="fonts" ref={box}>{FONTS.filter(f => !!f.label === (ar === 'ar')).map(f => <button key={f.id} data-f={f.id} className={o.font === f.id ? 'on' : ''} aria-pressed={o.font === f.id} aria-label={f.id} onClick={() => on(f.id)}><span dir="auto" style={{ fontFamily: f.css, fontWeight: f.weight, fontSize: t.length < 11 ? 21 : t.length < 15 ? 18 : 15 }}>{t}</span><em>{f.label || f.id}</em></button>)}</div></>;
}
