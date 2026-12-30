import { newClip, newText, newProject, ratio, clamp, uid, place, ADJ0, type Asset, type Aspect, type Beats, type Clip, type Project, type AudioItem, type Motion } from '../model';
import { STYLES, type Style } from '../data/styles';
import { SONGS } from '../data/music';
import { TITLES } from '../data/titles'; import { steady, differs } from './steady';

export interface AutoOpts { style: string; /** auto, all, or a number of seconds. */ length: string; aspect: Aspect; title: string; sub: string; end: string; seed: number; voices: boolean; song?: Asset }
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
interface Unit { assets: Asset[]; part?: Part; score: number; long: number }
/** A stretch of a video worth showing. talk: someone speaks in it, and it starts and ends with the words. */
export interface Part { a: number; b: number; s: number; talk: boolean; loud: number }
const G = .25;
/** How good each quarter of a second of a video is, from the picture and the sound. */
function worth(a: Asset, voices: boolean): Float32Array {
  const S = a.shots || [], n = Math.max(1, Math.ceil(a.dur / G)), out = new Float32Array(n), med = (f: (x: typeof S[0]) => number) => S.map(f).sort((x, y) => x - y)[S.length >> 1] || .01, mm = med(x => x.motion), ms = med(x => x.sharp);
  const pic = S.map(x => soft(x.sharp, 90) + .5 * (Math.min(1.3, x.sharp / ms) - 1) + .8 * Math.min(1.2, x.faces) - Math.abs(x.bright - .48) * 1.5 - (x.bright < .1 ? .6 : 0) + .3 * Math.min(1.6, x.motion / (mm + .01)) - (x.motion > .25 ? .5 : 0)); let j = 0;
  for (let i = 0; i < n; i++) {
    const t = (i + .5) * G; let v = .5; if (S.length) { while (j < S.length - 1 && S[j + 1].t <= t) j++; const p = S[j], q = S[Math.min(j + 1, S.length - 1)], k = q.t > p.t ? clamp((t - p.t) / (q.t - p.t), 0, 1) : 0; v = pic[j] * (1 - k) + pic[Math.min(j + 1, S.length - 1)] * k; }
    v += .45 * (a.ear?.live[t * 2 | 0] || 0); if (voices && a.ear?.talk.some(x => t > x[0] && t < x[1])) v += .4; const h = steady(a.id, t); if (h != null) v -= (1 - h) * 1.1; if (a.dur > 5 && (t < .6 || t > a.dur - .8)) v -= .5; out[i] = v; // the phone is being raised and lowered there
  }
  return out;
}
const mean = (w: Float32Array, a: number, b: number) => { let s = 0, n = 0; for (let i = Math.max(0, Math.floor(a / G)); i < Math.min(w.length, Math.ceil(b / G)); i++) { s += w[i]; n++; } return n ? s / n : 0; };
/** How much is going on, 0 to about 2: talking, laughter and other lively sound, people, and more movement than this video usually has. */
function going(a: Asset, voices: boolean): Float32Array {
  const S = a.shots || [], n = Math.max(1, Math.ceil(a.dur / G)), out = new Float32Array(n), mm = S.map(x => x.motion).sort((x, y) => x - y)[S.length >> 1] || .01; let j = 0;
  for (let i = 0; i < n; i++) { const t = (i + .5) * G; while (j < S.length - 1 && Math.abs(S[j + 1].t - t) <= Math.abs(S[j].t - t)) j++; const x = S[j]; let v = x ? .4 * Math.min(1, x.faces) + (x.motion > .03 ? .6 * clamp(x.motion / (mm + .005) - 1.3, 0, 1) : 0) : 0; v += .8 * (a.ear?.live[t * 2 | 0] || 0); if (voices && a.ear?.talk.some(k => t > k[0] - .2 && t < k[1] + .2)) v += .8; out[i] = v; }
  return out.map((_, i) => { let s = 0, c = 0; for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) { s += out[k]; c++; } return s / c; });
}
/** The best parts of a video, in order. While something is going on the part keeps running, and it ends with the last word. A second part is only taken when something else happens later: after a real pause, and in a picture that looks different or with other words. */
export function moments(a: Asset, max: number, voices: boolean, longest = 9): Part[] {
  const w = worth(a, voices), on = going(a, voices), talk = voices && a.audio === 'ready' ? a.ear?.talk || [] : [], N = w.length; const near = (x: number, y: number) => talk.filter(t => t[1] > x + .1 && t[0] < y - .1);
  const make = (x: number, y: number): Part => { const t = near(x, y); return { a: x, b: y, s: mean(w, x, y) + .5 * Math.min(1, mean(on, x, y)) + (t.length ? .2 : 0), talk: t.length > 0, loud: Math.max(0, ...t.map(k => k[2])) }; };
  if (a.dur <= 4) return [make(0, a.dur)];
  const lo = a.dur > 5 ? .3 : 0, hi = a.dur - (a.dur > 5 ? .4 : 0), base = Math.min(3.4, hi - lo), all: Part[] = [];
  for (let t = lo; t + base <= hi + .01; t += G * 2) {
    let x = t, y = t + base; const live = (s: number) => on[clamp(Math.floor(s / G), 0, N - 1)] > .32 && w[clamp(Math.floor(s / G), 0, N - 1)] > -.2; let l = mean(on, x, y) > .2, r = l;
    while ((l || r) && y - x < longest) { if (r) { r = y + G <= hi && (live(y) || live(y + .75)); if (r) y += G; } if (l && y - x < longest) { l = x - G >= lo && (live(x - G) || live(x - 1)); if (l) x -= G; } }
    for (const k of near(x, y)) { if (k[0] < x && y - k[0] < longest + 2) x = Math.max(0, k[0] - .25); else if (k[0] < x) x = Math.min(y - 1.5, k[1] + .1); if (k[1] > y && k[1] - x < longest + 2) y = Math.min(a.dur, k[1] + .35); else if (k[1] > y && k[0] > x + 2) y = k[0] - .1; }
    if (y - x > 1.2) all.push(make(x, y));
  }
  const pick: Part[] = [], apart = (p: Part, q: Part) => { const d = Math.max(p.a - q.b, q.a - p.b); if (d < 3) return false; const m = differs(a.id, (p.a + p.b) / 2, (q.a + q.b) / 2); return p.talk && q.talk && d > 5 || (m ?? d > 12); };
  for (const p of all.sort((x, y) => y.s - x.s || (y.b - y.a) - (x.b - x.a))) { if (pick.length >= max || pick.length && p.s < pick[0].s - .6) break; if (pick.every(q => apart(p, q))) pick.push(p); }
  return pick.length ? pick.sort((x, y) => x.a - y.a) : [make(lo, hi)];
}
/** Where a clip of a given length should start so that it holds its part, stays on good picture and does not cut into a word. */
function settle(a: Asset, p: Part, len: number, lead: number, tail: number, voices: boolean): number {
  const max = a.dur - len; if (max <= 0) return 0; const w = worth(a, voices), core = p.b - p.a; let best = 0, bs = -1e9; const cut = (t: number) => a.ear?.talk.some(x => t > x[0] + .08 && t < x[1] - .08) ? 1 : 0;
  for (let k = 0; k <= Math.floor(max / .1); k++) { const s = k * .1, on = s + lead, off = s + len - tail, miss = Math.max(0, on - p.a) * (p.talk ? 2 : 1) + Math.max(0, Math.min(p.b, p.a + len) - off); const v = mean(w, on, off) - miss / Math.min(core, len) * 1.6 - (p.talk ? .7 * cut(on) + .7 * cut(off) : 0) - Math.abs((on + off) / 2 - (p.a + p.b) / 2) * .03; if (v > bs) { bs = v; best = s; } }
  return best;
}
/** How many parts of a video a film may use. Anything up to 14 seconds stays in one piece. */
const share = (a: Asset, all: boolean, few: boolean) => a.dur < 14 ? 1 : all ? clamp(Math.ceil(a.dur / 14), 2, 7) : clamp(Math.round(a.dur / 14), 1, few ? 4 : 2);
const seconds = (o: AutoOpts) => +o.length || 0;
const PHOTO = 5.5, LONGEST = 15;
/** How far a video can fill a film: its best parts, each up to 15 seconds. */
const fills = (a: Asset) => Math.min(a.dur, share(a, true, false) * LONGEST);
/** The longest film these photos and videos can fill without a shot standing still for too long, in seconds. */
export const roomFor = (media: Asset[]) => media.reduce((s, a) => s + (a.kind === 'photo' ? PHOTO : a.kind === 'video' ? fills(a) : 0), media.some(a => a.kind === 'photo') ? 4 : 0);
/** How long one part may run, and whether every file is needed to reach the length. */
function plan(vis: Asset[], o: AutoOpts): { span: number; all: boolean } {
  const n = seconds(o); if (!n) return o.length === 'all' ? { span: LONGEST, all: true } : { span: 9, all: false };
  const usual = n <= 30 ? 4.5 : n <= 60 ? 4.5 + (n - 30) / 20 : n <= 120 ? 6 + (n - 60) / 30 : Math.min(12, 8 + (n - 120) / 60), have = vis.reduce((s, a) => s + (a.kind === 'photo' ? 3.5 : Math.min(a.dur, share(a, false, vis.length < 6) * usual)), 0); return have < n ? { span: LONGEST, all: true } : { span: usual, all: false };
}
export const partsOf = (media: Asset[], o: AutoOpts) => { const vis = media.filter(a => a.kind !== 'audio'), w = plan(vis, o); return vis.filter(a => a.kind === 'video').map(a => ({ a, parts: moments(a, share(a, w.all, vis.length < 6) + 2, o.voices, w.span) })); };

function structure(b: Beats, dur: number, bodyBars: number): { from: number; bars: number; e: number[] }[] {
  const bar = 60 / b.bpm * b.meter, total = b.outro ?? Math.max(4, Math.floor((dur - b.first) / bar / 4) * 4 - 4); const en = (i: number) => { for (const [s, n, e] of b.sections || []) if (i >= s && i < s + n) return e; const k = i / total; return k < .12 ? .35 : k < .35 ? .6 : .85; };
  const seg = (from: number, bars: number) => ({ from, bars, e: Array.from({ length: bars }, (_, i) => en(from + i)) }); const out: { from: number; bars: number; e: number[] }[] = []; let left = bodyBars;
  if (left >= total) { out.push(seg(0, total)); left -= total; const loop = Math.min(16, Math.floor(total / 8) * 4); while (left > 0) { const n = Math.min(left, total - loop); out.push(seg(total - n, n)); left -= n; } }
  else { let intro = left <= 4 ? 2 : left <= 20 ? 4 : 8; if (left > intro) intro += (4 - (total - left + intro) % 4) % 4; /* the song is joined again where a phrase begins */ if (left <= intro) out.push(seg(0, left)); else { out.push(seg(0, intro)); out.push(seg(total - (left - intro), left - intro)); } }
  return out;
}

/** Turns chosen photos and videos into a finished, fully editable film. */
export function autoFilm(media: Asset[], o: AutoOpts): Project {
  const st: Style = STYLES.find(s => s.id === o.style) || STYLES[0], rand = rng(o.seed * 7919 + 13), pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)]; const R = ratio(o.aspect), wide = R > 1.05, tall = R < .95;
  const sorted = media.filter(a => a.kind !== 'audio').slice().sort((a, b) => a.taken - b.taken || a.added - b.added); if (!sorted.length) return newProject(o.title || 'My film', o.aspect); const need = plan(sorted, o), want = seconds(o) ? Math.min(seconds(o), roomFor(sorted)) : 0; let vis = need.all ? sorted : dedupe(sorted).keep; if (!need.all && vis.length > 8) { const good = vis.filter(a => a.kind === 'video' || !((a.sharp ?? 99) < 12 && !a.faces?.length || (a.bright ?? .5) < .06 || (a.bright ?? .5) > .96)); if (good.length > vis.length * .7) vis = good; } // pocket shots and blurred ones
  const song = SONGS.find(s => s.id === st.song)!, B: Beats = o.song?.beats || (o.song ? { bpm: 100, first: 0, meter: 4 } : song.beats), songDur = o.song?.dur || song.dur; const beat = 60 / B.bpm, bar = beat * B.meter;

  // 1. Break the media into units: a photo, a group of photos shown together, or one moment of a video.
  const crop = (a: Asset) => { const r = a.w / a.h; return Math.min(r / R, R / r); }; const units: Unit[] = []; let run: Asset[] = []; const flush = () => { while (run.length) { let n = 1; if (run.length >= 2 && want < roomFor(sorted) * .6) { const third = run.length >= 3 && run.length !== 4 && (wide ? R > 1.5 : true) && rand() < .55; n = third ? 3 : 2; if (rand() < .22 && units.length && n === 2 && run.length < 3) n = 1; } const g = run.splice(0, n); units.push({ assets: g, score: g.reduce((s, a) => s + quality(a), 0) / g.length + (n > 1 ? .25 : 0), long: n > 1 ? 1.25 : 1 }); } };
  for (const a of vis) {
    if (a.kind === 'photo') { if (crop(a) < .62 && R !== 1) { if (run.length && Math.abs(run[run.length - 1].taken - a.taken) > 36 * 3600e3) flush(); run.push(a); if (run.length >= 5) flush(); } else { flush(); units.push({ assets: [a], score: quality(a), long: 1 }); } }
    else { flush(); const ms = moments(a, share(a, need.all, vis.length < 6), o.voices, need.span), top = Math.max(...ms.map(m => m.s)); let k = 0; for (const m of ms) units.push({ assets: [a], part: m, score: m.s + (m.s === top ? .45 : .1 - .1 * k++) + (m.talk ? .2 : 0), long: a.dur > 3 ? 1.35 : 1 }); }
  } flush();
  const whole = (u: Unit, i: number) => !u.part || !units.some((x, j) => x !== u && x.assets[0] === u.assets[0] && units.slice(Math.min(i, j)).some(y => y.assets[0] !== u.assets[0])); // a video is not split up around other shots
  const late = units.map((u, i) => [u, i] as const).slice(-Math.max(3, Math.ceil(units.length * .3))).filter(([u, i]) => whole(u, i)).map(x => x[0]); const last = units.length > 2 && late.length ? late.reduce((a, b) => b.score + (!b.part ? .4 : 0) > a.score + (!a.part ? .4 : 0) ? b : a) : units[units.length - 1]; // the ending: a strong late one, a photo if possible
  // 2. Decide the length in bars and lay out the cuts, always on a beat.
  const outroBars = B.bars && B.outro ? B.bars - B.outro : Math.max(1, Math.round(4 / bar)); const few = units.length < 4 || want > 0 && want <= 40, quick = !want || need.all ? 1 : clamp(.55 + want / 200, .65, 1); // a short film shows more, for less time each
  const ring = outroBars * bar + (B.outro != null ? .9 : 0); let outroSec = Math.max(4.2, few ? Math.min(ring, 6.4) : ring), exact = 0;
  // For a length that was asked for, the ending takes what whole bars leave over, so the film is that long to the moment.
  if (want) { let best = 1e9; const most = B.outro != null ? Math.max(4.2, ring) : Math.max(9, bar + 4.2), likes = outroSec; for (let n = 1; n * bar < want; n++) { const x = want - n * bar; if (x > most || x < 3.4) continue; const cost = Math.abs(x - likes) * (few ? 1 : .5) + (n % 4 ? 2.5 : 0) + (n % 2 ? 2.5 : 0) + (x < 4.2 ? 4 : 0); if (cost < best) { best = cost; exact = n; } } if (exact) outroSec = want - exact * bar; }
  const half = Math.floor(outroBars / 2), lead = !few && outroSec > 7.5 && outroSec - half * bar > 3.6 ? half : 0; // long endings carry one more shot
  const layout = (bodyBars: number) => {
    const segs = structure(B, songDur, bodyBars), slots: Slot[] = []; let b0 = 0; const r = rng(o.seed + 5);
    for (const s of segs) { let i = 0; while (i < s.bars) { const e = s.e[i], sec = (4.05 - 2.3 * e) * st.pace * quick; let n = Math.max(1, Math.round(sec / bar)); const turn = i === 0 && b0 + i > 0 || i > 0 && s.e[i] !== s.e[i - 1]; if (B.meter % 2 === 0 && (sec < bar * .8 || e >= 1 && bar > 2 && r() < .3)) { const h = B.meter / 2; slots.push({ t: b0 + i, d: h / B.meter, e, turn }, { t: b0 + i + h / B.meter, d: h / B.meter, e, turn: false }); i++; continue; } if (e > .85 && r() < .3 && n > 1) n--; n = Math.min(n, s.bars - i); slots.push({ t: b0 + i, d: n, e, turn }); i += n; } b0 += s.bars; }
    if (lead) slots.push({ t: bodyBars, d: lead, e: .22, turn: true });
    return { segs, slots, bodyBars };
  };
  // A video needs time to read and a sentence time to end, so they take over neighbouring slots. A photo is never just a blink.
  let grow = 0; const most = (a: Asset) => Math.min(a.dur * .95, fills(a) / Math.max(1, units.filter(u => u.part && u.assets[0] === a).length)), least = (u: Unit) => u.part ? (x => x + Math.max(0, most(u.assets[0]) - x) * grow)(Math.min(clamp(u.part.b - u.part.a, 2.6, need.span + 2), u.assets[0].dur * .95)) : u.assets.length > 1 ? 2.1 : st.pace >= .95 ? 1.6 : 1.2;
  const assign = (us: Unit[], sl: Slot[]) => { const out: { u: Unit; s: Slot }[] = []; let i = 0; for (const u of us) { if (i >= sl.length) break; let s = { ...sl[i++] }; const min = least(u); while (s.d * bar < min - .15 && i < sl.length && (!sl[i].turn || min - s.d * bar > 1)) { s.d += sl[i++].d; } out.push({ u, s }); } return { out, left: sl.length - i, over: us.length - out.length }; };
  const steps: number[] = [2]; for (let n = 4; n <= 720; n += 4) steps.push(n);
  let L = layout(4); if (want) L = layout(exact || 1); else { const cap = o.length === 'all' ? 1800 : 140; for (const n of steps) { if (n > 4 && n * bar > cap) break; L = layout(n); if (!assign(units.length > 1 ? units.filter(u => u !== last) : units, L.slots).over) break; } }
  // 3. Choose units for the slots. Keep the story in order; drop the weakest when there are too many.
  let us = units.slice(); if (us.length > 1) us = us.filter(u => u !== last);
  // When there is time to fill, the videos run on before the photos stand still.
  if (want) { const body = L.bodyBars * bar, held = () => us.reduce((s, u) => s + (u.part ? least(u) : 4), 0); while (grow < 1 && held() < body) grow = Math.min(1, grow + .1); while (grow > 0 && assign(us, L.slots).over > 0) grow = Math.max(0, grow - .1); if (grow < .01) grow = 0; }
  while (assign(us, L.slots).over > 0) { const n = Math.max(1, Math.ceil(assign(us, L.slots).over * .7)); const cut = new Set(us.map((u, i) => [u.score + (i === 0 ? .8 : 0), i] as const).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1])); us = us.filter((_, i) => !cut.has(i)); }
  // Spare slots are joined, the shortest pairs first, but never so that a shot loses its place. What is left over goes to the last one.
  let slots = L.slots.slice(); for (;;) { if (slots.length < 2 || assign(us, slots).left <= 0) break; const order = slots.slice(1).map((s, i) => [slots[i].d + s.d + (s.turn ? .5 : 0), i]).sort((x, y) => x[0] - y[0]); let done = false; for (const [, k] of order) { const t = slots.slice(); t.splice(k, 2, { ...slots[k], d: slots[k].d + slots[k + 1].d }); if (assign(us, t).over <= 0) { slots = t; done = true; break; } } if (!done) break; }
  const fit = assign(us, slots), pairs = fit.out; if (pairs.length && fit.left > 0) for (const s of slots.slice(-fit.left)) pairs[pairs.length - 1].s.d += s.d;
  // 4. Build the clips. A transition is centred on its beat.
  const total = L.bodyBars * bar, clips: Clip[] = []; let lastMotion = '', carry = 0, special = 0, turnNo = Math.floor(rand() * 9); const tr: { id: string; d: number }[] = [];
  const seq: { u: Unit; t0: number; t1: number; e: number; turn: boolean }[] = pairs.map(({ u, s }) => ({ u, t0: s.t * bar, t1: (s.t + s.d) * bar, e: s.e, turn: s.turn })); seq.push({ u: last, t0: seq.length ? total + lead * bar : 0, t1: total + outroSec, e: .2, turn: true });
  // A photo that would stand still for long passes time on to its neighbours, a bar at a time.
  if (want) { const cap = (u: Unit) => u.part ? most(u.assets[0]) : PHOTO, len = (i: number) => seq[i].t1 - seq[i].t0; for (let n = 0; n < 600 && seq.some((s, i) => !s.u.part && len(i) > 9); n++) { let moved = false; for (let i = 0; i + 1 < seq.length; i++) { if (len(i) - bar < 2.6 && len(i + 1) - bar < 2.6) continue; const a = len(i) / cap(seq[i].u), b = len(i + 1) / cap(seq[i + 1].u), d = a > b ? -bar : bar; if (Math.min(len(i) + d, len(i + 1) - d) < 2.6 || Math.max(a, b) <= Math.max((len(i) + d) / cap(seq[i].u), (len(i + 1) - d) / cap(seq[i + 1].u)) + 1e-6) continue; seq[i].t1 += d; seq[i + 1].t0 += d; moved = true; } if (!moved) break; } }
  // Two parts of one video that would meet, because there is time to spare, become one running shot.
  for (let i = 1; i < seq.length; i++) { const q = seq[i - 1], s = seq[i], x = q.u.part, y = s.u.part; if (!x || !y || q.u.assets[0].id !== s.u.assets[0].id) continue; const spare = Math.max(0, q.t1 - q.t0 - (x.b - x.a)) + Math.max(0, s.t1 - s.t0 - (y.b - y.a)); if (y.a - x.b > spare + 2.5) continue; q.u = { ...q.u, part: { a: x.a, b: y.b, s: Math.max(x.s, y.s), talk: x.talk || y.talk, loud: Math.max(x.loud, y.loud) } }; q.t1 = s.t1; seq.splice(i--, 1); }
  // Most joins are a plain cut on the beat or a soft dissolve. The one special transition of the style marks a new chapter: another day or place, or a turn in the music.
  seq.forEach((s, i) => {
    if (!i) { tr.push({ id: 'none', d: 0 }); return; } const q = seq[i - 1], A = q.u.assets[q.u.assets.length - 1], Z = s.u.assets[0], len = Math.min(s.t1 - s.t0, q.t1 - q.t0), gap = Math.abs(Z.taken - A.taken), alike = ham(A.hash, Z.hash) < 14, same = A.id === Z.id, chapter = gap > 5 * 3600e3, since = s.t0 - special, talk = !!(q.u.part?.talk || s.u.part?.talk); let id = 'dissolve', d: number;
    if (i === seq.length - 1) d = clamp(beat * 2, .9, 1.4); else if (same) { id = 'silk'; d = .8; } else if (chapter && since > 14 || s.turn && since > 26) { id = st.turn[turnNo++ % st.turn.length]; d = clamp(beat * 2, .8, 1.2); special = s.t0; } else if (chapter || s.turn) d = clamp(beat * 2, .8, 1.2);
    else if (s.e > .72) { d = clamp(beat * .8, .35, .6); if (!alike && rand() < st.cut) id = 'none'; } else { id = pick(st.soft); d = clamp(beat * 1.3, .55, 1); if (!alike && rand() < st.cut * .3) id = 'none'; }
    if (talk) d = Math.min(d, .6); d = Math.min(d, len * .4); tr.push({ id, d: id === 'none' ? 0 : d });
  });
  seq.forEach((s, i) => {
    const d0 = tr[i].d, d1 = tr[i + 1]?.d || 0, a = s.u.assets[0]; let dur = s.t1 - s.t0 + d0 / 2 + d1 / 2 + carry; carry = 0; const ex = clamp((.47 - (a.bright ?? .47)) * .55, -.12, .2);
    const base: Partial<Clip> = { dur, look: st.look, lookAmt: st.lookAmt, adj: { ...ADJ0, exposure: Math.round(ex * 100) / 100 }, trans: tr[i].id, transDur: d0 || .6, fit: 'fill' };
    if (s.u.assets.length > 1) { clips.push(newClip({ ...base, kind: 'collage', assets: s.u.assets.map(x => x.id), layout: s.u.assets.length === 3 && rand() < .35 ? 'hero' : 'auto', motion: 'in', bg: '#f6efe8', amt: .7 })); return; }
    // A video that is too short hands its spare time to the next shot, so later cuts stay on the beat.
    if (a.kind === 'video') { const part = s.u.part!, talk = part.talk; let speed = 1; if (dur > a.dur - .05) { if (!talk) speed = clamp(a.dur / (dur + .05), .8, 1); const most = Math.max(.6, (a.dur - .02) / speed); if (dur > most) { carry = dur - most; dur = most; } } const inn = settle(a, part, dur * speed, d0 / 2, d1 / 2, o.voices); clips.push(newClip({ ...base, dur, kind: 'video', asset: a.id, in: inn, speed, vol: talk && dur > 1.2 ? Math.round(clamp(.11 / (part.loud || .11), .75, 1.5) * 100) / 100 : 0, fit: crop(a) < .5 ? 'blur' : 'fill', motion: 'none' })); return; }
    const c = crop(a); let mo: Motion[] = ['in', 'out', 'drift']; if (c < .86 && c >= .55) mo = a.w / a.h > R ? ['left', 'right', 'in'] : ['up', 'down', 'in']; if (a.faces?.length) mo = ['in', 'out', 'in', 'drift']; let m = pick(mo); if (m === lastMotion) m = mo.find(x => x !== lastMotion) || 'drift'; lastMotion = m; const fast = dur < 2;
    const fx = st.fxRate ? st.fx[0] : 'none'; clips.push(newClip({ ...base, kind: 'photo', asset: a.id, motion: m, amt: fast ? 1.15 : clamp(.75 + dur * .06, .8, 1.3), fit: c < .55 && R !== 1 || c < .5 ? st.off : 'fill', fx, fxAmt: st.fxRate }));
  });
  const p = newProject(o.title.trim() || `${st.name} film`, o.aspect); p.clips = clips; p.bars = wide ? st.bars : 0; const pl = place(clips), end = pl[pl.length - 1].end;
  // 5. Music, joined on bar lines, ending with the song's own ending.
  const songId = o.song ? o.song.id : 'song-' + song.id; const audio: AudioItem[] = []; let at = 0; const real = B.outro != null && !!B.bars;
  if (real) { const all = [...L.segs.map(s => ({ from: s.from, bars: s.bars })), { from: B.outro!, bars: outroBars }]; const join: typeof all = []; for (const s of all) { const l = join[join.length - 1]; if (l && l.from + l.bars === s.from) l.bars += s.bars; else join.push({ ...s }); } join.forEach((s, i) => { const lst = i === join.length - 1, inn = B.first + s.from * bar, start = at, len = lst ? Math.max(.5, end - start) : s.bars * bar + .12; audio.push({ id: uid(), kind: 'music', asset: songId, start, in: inn, dur: Math.min(len, songDur - inn), vol: .85, fadeIn: i ? .02 : .05, fadeOut: lst ? want && end - start < s.bars * bar - .5 ? 2.6 : 1.4 : .12, duck: true }); at += s.bars * bar; }); }
  else { let left = end, inn = B.first; while (left > .3) { const d = Math.min(left, songDur - inn); audio.push({ id: uid(), kind: 'music', asset: songId, start: at, in: inn, dur: d, vol: .85, fadeIn: at ? .05 : .05, fadeOut: left - d < .3 ? 2.2 : .1, duck: true }); at += d; left -= d; inn = B.first; if (d < .3) break; } }
  p.audio = audio;
  // 6. Words.
  const T = (id: string) => { const { name: _n, id: preset, ...r } = TITLES.find(t => t.id === id)!; return { ...r, preset }; }; const ar = (s: string) => /[\u0600-\u06ff]/.test(s);
  if (o.title.trim()) { clips[0].adj = { ...clips[0].adj, exposure: clips[0].adj.exposure - .1, vignette: .25 }; const n = clamp(Math.round(4.2 / bar), 1, 3) * bar; const preset = ar(o.title) ? 'arabic' : st.title; const big = preset === 'poster' ? .17 : undefined; const t = T(preset); p.overlays.push(newText({ ...t, ...(big ? { size: o.title.length > 9 ? .13 : big } : {}), text: o.title.trim(), sub: o.sub.trim(), start: Math.min(beat, .7), dur: Math.min(n + beat, end * .5, Math.max(2.6, pl[Math.min(1, pl.length - 1)].end - .3)) })); if (!['feature', 'chapter', 'poster'].includes(preset)) (p.overlays[0] as any).rule = false; }
  if (o.end.trim()) { const l = pl[pl.length - 1], s = l.start + l.tin * .7 + .3; p.overlays.push(newText({ ...T(ar(o.end) ? 'arabic2' : st.end), rot: 0, text: o.end.trim(), sub: '', rule: false, size: o.end.length > 26 ? .062 : .085, start: s, dur: Math.max(1.5, end - s - .35), animOut: 'fade' })); clips[clips.length - 1].adj = { ...clips[clips.length - 1].adj, exposure: clips[clips.length - 1].adj.exposure - .16, vignette: .3 }; }
  p.auto = { style: o.style, seed: o.seed, length: o.length, title: o.title, sub: o.sub, end: o.end, assets: media.map(a => a.id) }; return p;
}
