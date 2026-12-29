import { newClip, newText, newProject, ratio, clamp, uid, place, ADJ0, type Asset, type Aspect, type Beats, type Clip, type Project, type AudioItem, type Motion } from '../model';
import { STYLES, type Style } from '../data/styles';
import { SONGS } from '../data/music';
import { TITLES } from '../data/titles';

export interface AutoOpts { style: string; length: 'auto' | '30' | '60' | '120' | 'all'; aspect: Aspect; title: string; sub: string; end: string; seed: number; voices: boolean; song?: Asset }
const rng = (s: number) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ham = (a = '', b = '') => { if (a.length !== b.length || !a) return 64; let n = 0; for (let i = 0; i < a.length; i += 2) { let v = parseInt(a.slice(i, i + 2), 16) ^ parseInt(b.slice(i, i + 2), 16); while (v) { n += v & 1; v >>= 1; } } return n; };
const soft = (x: number, k: number) => x / (x + k);
export const quality = (a: Asset) => soft(a.sharp ?? 100, 90) * 1.1 + Math.min(1.2, (a.faces || []).reduce((s, f) => s + .35 + f.s, 0)) - Math.abs((a.bright ?? .5) - .5) * 1.4;

/** Drops near-identical photos taken moments apart, keeping the best of each burst. */
export function dedupe(ps: Asset[]): { keep: Asset[]; dropped: Asset[] } {
  const keep: Asset[] = [], dropped: Asset[] = [];
  for (const a of ps) { const i = a.kind === 'photo' ? keep.findIndex((k, j) => j >= keep.length - 6 && k.kind === 'photo' && Math.abs(k.taken - a.taken) < 90e3 && ham(k.hash, a.hash) <= 9) : -1; if (i < 0) keep.push(a); else if (quality(a) > quality(keep[i])) { dropped.push(keep[i]); keep[i] = a; } else dropped.push(a); }
  return { keep, dropped };
}
interface Slot { t: number; d: number; e: number; turn: boolean }
interface Unit { assets: Asset[]; at?: number; score: number; talk: boolean; long: number }
/** The strongest moments of a video, in order, well apart from each other. */
function moments(a: Asset, max: number): { t: number; s: number }[] {
  const S = a.shots || []; if (S.length < 2 || a.dur < 2) return [{ t: a.dur / 2, s: .6 }]; const mm = S.map(x => x.motion).sort((x, y) => x - y)[S.length >> 1] || .01;
  const sc = S.map((x, i) => soft(x.sharp, 90) + Math.min(1.2, x.faces) - Math.abs(x.bright - .5) * 1.5 + .3 * Math.min(1.5, x.motion / (mm + .01)) - (x.motion > .22 ? .6 : 0) - (i === 0 || i === S.length - 1 ? .25 : 0)); const pick: { t: number; s: number }[] = [];
  const order = sc.map((s, i) => [s, i]).sort((x, y) => y[0] - x[0]); for (const [s, i] of order) { if (pick.length >= max) break; if (pick.every(p => Math.abs(p.t - S[i].t) > Math.max(4, a.dur / (max + 1) * .7))) pick.push({ t: S[i].t, s }); } return pick.sort((x, y) => x.t - y.t);
}

function structure(b: Beats, dur: number, bodyBars: number): { from: number; bars: number; e: number[] }[] {
  const bar = 60 / b.bpm * b.meter, total = b.outro ?? Math.max(4, Math.floor((dur - b.first) / bar / 4) * 4 - 4); const en = (i: number) => { for (const [s, n, e] of b.sections || []) if (i >= s && i < s + n) return e; const k = i / total; return k < .12 ? .35 : k < .35 ? .6 : .85; };
  const seg = (from: number, bars: number) => ({ from, bars, e: Array.from({ length: bars }, (_, i) => en(from + i)) }); const out: { from: number; bars: number; e: number[] }[] = []; let left = bodyBars;
  if (left >= total) { out.push(seg(0, total)); left -= total; const loop = Math.min(16, Math.floor(total / 8) * 4); while (left > 0) { const n = Math.min(left, total - loop); out.push(seg(total - n, n)); left -= n; } }
  else { const intro = left <= 4 ? 2 : left <= 8 ? 4 : left <= 20 ? 4 : 8; if (left <= intro) out.push(seg(0, left)); else { out.push(seg(0, intro)); out.push(seg(total - (left - intro), left - intro)); } }
  return out;
}

/** Turns chosen photos and videos into a finished, fully editable film. */
export function autoFilm(media: Asset[], o: AutoOpts): Project {
  const st: Style = STYLES.find(s => s.id === o.style) || STYLES[0], rand = rng(o.seed * 7919 + 13), pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)]; const R = ratio(o.aspect), wide = R > 1.05, tall = R < .95;
  const sorted = media.filter(a => a.kind !== 'audio').slice().sort((a, b) => a.taken - b.taken || a.added - b.added); if (!sorted.length) return newProject(o.title || 'My film', o.aspect); const vis = o.length === 'all' ? sorted : dedupe(sorted).keep;
  const song = SONGS.find(s => s.id === st.song)!, B: Beats = o.song?.beats || (o.song ? { bpm: 100, first: 0, meter: 4 } : song.beats), songDur = o.song?.dur || song.dur; const beat = 60 / B.bpm, bar = beat * B.meter;

  // 1. Break the media into units: a photo, a group of photos shown together, or one moment of a video.
  const crop = (a: Asset) => { const r = a.w / a.h; return Math.min(r / R, R / r); }; const units: Unit[] = []; let run: Asset[] = []; const flush = () => { while (run.length) { let n = 1; if (run.length >= 2) { const third = run.length >= 3 && run.length !== 4 && (wide ? R > 1.5 : true) && rand() < .55; n = third ? 3 : 2; if (rand() < .22 && units.length && n === 2 && run.length < 3) n = 1; } const g = run.splice(0, n); units.push({ assets: g, score: g.reduce((s, a) => s + quality(a), 0) / g.length + (n > 1 ? .25 : 0), talk: false, long: n > 1 ? 1.25 : 1 }); } };
  for (const a of vis) {
    if (a.kind === 'photo') { if (crop(a) < .62 && R !== 1) { if (run.length && Math.abs(run[run.length - 1].taken - a.taken) > 36 * 3600e3) flush(); run.push(a); if (run.length >= 5) flush(); } else { flush(); units.push({ assets: [a], score: quality(a), talk: false, long: 1 }); } }
    else { flush(); const n = o.length === 'all' ? clamp(Math.ceil(a.dur / 7), 1, 8) : clamp(Math.round(a.dur / 9), 1, vis.length < 6 ? 6 : 3); for (const m of moments(a, n)) units.push({ assets: [a], at: m.t, score: m.s + .35, talk: o.voices && a.audio === 'ready' && (a.loud || 0) > .025 && (a.faces?.length || 0) > 0, long: a.dur > 3 ? 1.35 : 1 }); }
  } flush();
  // 2. Decide the length in bars and lay out the cuts, always on a beat.
  const outroBars = B.bars && B.outro ? B.bars - B.outro : Math.max(1, Math.round(4 / bar)); const few = units.length < 4; const outroSec = Math.max(4.2, (few ? Math.min(outroBars * bar, 6.4) : outroBars * bar) + (o.song || few ? 0 : .9)); const want = o.length === 'auto' || o.length === 'all' ? 0 : Math.min(+o.length, units.length * 6.5 + 4);
  const lead = !few && outroBars * bar > 7.5 ? Math.floor(outroBars / 2) : 0; // long endings carry one more shot
  const layout = (bodyBars: number) => {
    const segs = structure(B, songDur, bodyBars), slots: Slot[] = []; let b0 = 0; const r = rng(o.seed + 5);
    for (const s of segs) { let i = 0; while (i < s.bars) { const e = s.e[i], sec = (4.05 - 2.3 * e) * st.pace; let n = Math.max(1, Math.round(sec / bar)); const turn = i === 0 && b0 + i > 0 || i > 0 && s.e[i] !== s.e[i - 1]; if (B.meter % 2 === 0 && (sec < bar * .8 || e >= 1 && bar > 2 && r() < .3)) { const h = B.meter / 2; slots.push({ t: b0 + i, d: h / B.meter, e, turn }, { t: b0 + i + h / B.meter, d: h / B.meter, e, turn: false }); i++; continue; } if (e > .85 && r() < .3 && n > 1) n--; n = Math.min(n, s.bars - i); slots.push({ t: b0 + i, d: n, e, turn }); i += n; } b0 += s.bars; }
    if (lead) slots.push({ t: bodyBars, d: lead, e: .22, turn: true });
    return { segs, slots, bodyBars };
  };
  // A video needs time to read, so it takes over neighbouring slots until it has at least 2.4 seconds.
  const assign = (us: Unit[], sl: Slot[]) => { const out: { u: Unit; s: Slot }[] = []; let i = 0; for (const u of us) { if (i >= sl.length) break; let s = { ...sl[i++] }; const min = u.at != null ? Math.min(u.talk ? 3.6 : 2.4, u.assets[0].dur * .9) : u.assets.length > 1 ? 1.9 : 0; while (s.d * bar < min && i < sl.length && !sl[i].turn) { s.d += sl[i++].d; } out.push({ u, s }); } return { out, left: sl.length - i, over: us.length - out.length }; };
  const steps: number[] = [2]; for (let n = 4; n <= 480; n += 4) steps.push(n);
  let L = layout(4); if (want) { let best = 1e9; for (const n of steps) { const d = Math.abs(n * bar + outroSec - want); if (d < best) { best = d; L = layout(n); } } } else { const cap = o.length === 'all' ? 900 : 140; for (const n of steps) { if (n > 4 && n * bar > cap) break; L = layout(n); if (!assign(units.slice(1), L.slots).over) break; } }
  // 3. Choose units for the slots. Keep the story in order; drop the weakest when there are too many.
  let us = units.slice(); const last = us.length > 2 ? us.slice(-Math.max(3, Math.ceil(us.length * .3))).reduce((a, b) => b.score + (b.at == null ? .4 : 0) > a.score + (a.at == null ? .4 : 0) ? b : a) : us[us.length - 1]; if (us.length > 1) us = us.filter(u => u !== last);
  while (assign(us, L.slots).over > 0) { const n = Math.max(1, Math.ceil(assign(us, L.slots).over * .7)); const cut = new Set(us.map((u, i) => [u.score + (i === 0 ? .8 : 0), i] as const).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1])); us = us.filter((_, i) => !cut.has(i)); }
  const slots = L.slots.slice(); while (slots.length > 1 && assign(us, slots).left > 0) { let k = 0, bs = 1e9; for (let i = 0; i < slots.length - 1; i++) { const s = slots[i].d + slots[i + 1].d + (slots[i + 1].turn ? .5 : 0); if (s < bs) { bs = s; k = i; } } slots[k] = { ...slots[k], d: slots[k].d + slots[k + 1].d }; slots.splice(k + 1, 1); }
  const pairs = assign(us, slots).out;
  // 4. Build the clips. A transition is centred on its beat.
  const total = L.bodyBars * bar, clips: Clip[] = []; let lastMotion = ''; const tr: { id: string; d: number }[] = [];
  const seq: { u: Unit; t0: number; t1: number; e: number; turn: boolean }[] = pairs.map(({ u, s }) => ({ u, t0: s.t * bar, t1: (s.t + s.d) * bar, e: s.e, turn: s.turn })); seq.push({ u: last, t0: seq.length ? total + lead * bar : 0, t1: total + outroSec, e: .2, turn: true });
  seq.forEach((s, i) => { if (!i) { tr.push({ id: 'none', d: 0 }); return; } const len = Math.min(s.t1 - s.t0, seq[i - 1].t1 - seq[i - 1].t0); let id: string, d: number; if (s.turn) { id = pick(st.turn); d = clamp(beat * 2, .7, 1.3); } else if (s.e > .72) { if (rand() < st.cut) { id = 'none'; d = 0; } else { id = pick(st.hard); d = clamp(beat, .4, .7); } } else { id = pick(st.soft); d = clamp(beat * 1.5, .6, 1.2); } if (id === 'flash') d = Math.min(d, .5); if (id === tr[i - 1].id && id !== 'dissolve' && id !== 'none' && !s.turn) id = s.e > .72 ? 'none' : 'dissolve'; d = Math.min(d, len * .5); tr.push({ id, d: id === 'none' ? 0 : d }); });
  seq.forEach((s, i) => {
    const d0 = tr[i].d, d1 = tr[i + 1]?.d || 0, a = s.u.assets[0]; let dur = s.t1 - s.t0 + d0 / 2 + d1 / 2; const ex = clamp((.47 - (a.bright ?? .47)) * .55, -.12, .2);
    const base: Partial<Clip> = { dur, look: st.look, lookAmt: st.lookAmt, adj: { ...ADJ0, exposure: Math.round(ex * 100) / 100 }, trans: tr[i].id, transDur: d0 || .6, fit: 'fill' };
    if (s.u.assets.length > 1) { clips.push(newClip({ ...base, kind: 'collage', assets: s.u.assets.map(x => x.id), layout: s.u.assets.length === 3 && rand() < .35 ? 'hero' : 'auto', motion: 'in', bg: '#f6efe8', amt: .7 })); return; }
    if (a.kind === 'video') { let speed = 1; const span = Math.min(dur, a.dur); if (dur > a.dur - .05) speed = clamp(a.dur / (dur + .05), .5, 1); const len = Math.min(a.dur, dur * speed); const inn = clamp((s.u.at ?? a.dur / 2) - len * .45, 0, Math.max(0, a.dur - len)); if (dur * speed > a.dur - inn + .01) { dur = (a.dur - inn) / speed; } clips.push(newClip({ ...base, dur, kind: 'video', asset: a.id, in: inn, speed, vol: s.u.talk && span > 2.2 && speed === 1 ? .9 : 0, fit: crop(a) < .5 ? 'blur' : 'fill', motion: 'none' })); return; }
    const c = crop(a); let mo: Motion[] = ['in', 'out', 'drift']; if (c < .86 && c >= .55) mo = a.w / a.h > R ? ['left', 'right', 'in'] : ['up', 'down', 'in']; if (a.faces?.length) mo = ['in', 'out', 'in', 'drift']; let m = pick(mo); if (m === lastMotion) m = mo.find(x => x !== lastMotion) || 'drift'; lastMotion = m; const fast = dur < 2;
    const fx = rand() < st.fxRate ? pick(st.fx) : 'none'; clips.push(newClip({ ...base, kind: 'photo', asset: a.id, motion: m, amt: fast ? 1.15 : clamp(.75 + dur * .06, .8, 1.3), fit: c < .55 && R !== 1 || c < .5 ? st.off : 'fill', fx, fxAmt: .6 }));
  });
  // If a short video could not fill its slot, hand the spare time to the neighbour so later cuts stay on the beat.
  for (let i = 0; i < clips.length; i++) { const s = seq[i], wantDur = s.t1 - s.t0 + tr[i].d / 2 + (tr[i + 1]?.d || 0) / 2; const miss = wantDur - clips[i].dur; if (miss > .02) { const n = clips[i + 1]; if (n && n.kind !== 'video') n.dur += miss; } }
  const p = newProject(o.title.trim() || `${st.name} film`, o.aspect); p.clips = clips; p.bars = wide ? st.bars : 0; const pl = place(clips), end = pl[pl.length - 1].end;
  // 5. Music, joined on bar lines, ending with the song's own ending.
  const songId = o.song ? o.song.id : 'song-' + song.id; const audio: AudioItem[] = []; let at = 0; const real = B.outro != null && !!B.bars;
  if (real) { const all = [...L.segs.map(s => ({ from: s.from, bars: s.bars })), { from: B.outro!, bars: outroBars }]; const join: typeof all = []; for (const s of all) { const l = join[join.length - 1]; if (l && l.from + l.bars === s.from) l.bars += s.bars; else join.push({ ...s }); } join.forEach((s, i) => { const lst = i === join.length - 1, inn = B.first + s.from * bar, start = at, len = lst ? Math.max(.5, end - start) : s.bars * bar + .12; audio.push({ id: uid(), kind: 'music', asset: songId, start, in: inn, dur: Math.min(len, songDur - inn), vol: .85, fadeIn: i ? .02 : .05, fadeOut: lst ? 1.4 : .12, duck: true }); at += s.bars * bar; }); }
  else { let left = end, inn = B.first; while (left > .3) { const d = Math.min(left, songDur - inn); audio.push({ id: uid(), kind: 'music', asset: songId, start: at, in: inn, dur: d, vol: .85, fadeIn: at ? .05 : .05, fadeOut: left - d < .3 ? 2.2 : .1, duck: true }); at += d; left -= d; inn = B.first; if (d < .3) break; } }
  p.audio = audio;
  // 6. Words.
  const T = (id: string) => { const { name: _n, id: preset, ...r } = TITLES.find(t => t.id === id)!; return { ...r, preset }; }; const ar = (s: string) => /[\u0600-\u06ff]/.test(s);
  if (o.title.trim()) { clips[0].adj = { ...clips[0].adj, exposure: clips[0].adj.exposure - .1, vignette: .25 }; const n = clamp(Math.round(4.2 / bar), 1, 3) * bar; const preset = ar(o.title) ? 'arabic' : st.title; const big = preset === 'poster' ? .17 : undefined; const t = T(preset); p.overlays.push(newText({ ...t, ...(big ? { size: o.title.length > 9 ? .13 : big } : {}), text: o.title.trim(), sub: o.sub.trim(), start: Math.min(beat, .7), dur: Math.min(n + beat, end * .5, Math.max(2.6, pl[Math.min(1, pl.length - 1)].end - .3)) })); if (!['feature', 'chapter', 'poster'].includes(preset)) (p.overlays[0] as any).rule = false; }
  if (o.end.trim()) { const l = pl[pl.length - 1], s = l.start + l.tin * .7 + .3; p.overlays.push(newText({ ...T(ar(o.end) ? 'arabic2' : st.end), rot: 0, text: o.end.trim(), sub: '', rule: false, size: o.end.length > 26 ? .062 : .085, start: s, dur: Math.max(1.5, end - s - .35), animOut: 'fade' })); clips[clips.length - 1].adj = { ...clips[clips.length - 1].adj, exposure: clips[clips.length - 1].adj.exposure - .16, vignette: .3 }; }
  p.auto = { style: o.style, seed: o.seed, length: o.length, title: o.title, sub: o.sub, end: o.end, assets: media.map(a => a.id) }; return p;
}
