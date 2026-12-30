import { placed, clamp, duration, warp, srcAt, tlAt, type Project, type Asset, type PipItem } from '../model';
import { readPcm, RATE } from './pcm';

/** Changes speed without changing pitch (overlap-add with a best-match search). Whole clips are cached. */
const stretched = new Map<string, Promise<Float32Array>>();
async function stretch(asset: string, from: number, dur: number, speed: number, ramp?: string, map?: (t: number) => number): Promise<Float32Array> {
  const span = map ? map(dur) : dur * speed, N = Math.ceil(dur * RATE), WIN = 1440, HOP = 720, SEEK = 360; const src = await readPcm(asset, Math.round(from * RATE) - SEEK, Math.ceil(span * RATE) + WIN * 2 + SEEK * 2); const out = new Float32Array((N + WIN) * 2); const S = src.length / 2;
  const win = new Float32Array(WIN); for (let i = 0; i < WIN; i++) win[i] = .5 - .5 * Math.cos(2 * Math.PI * i / WIN); let prev = SEEK, t0 = performance.now();
  for (let k = 0, o = 0; o < N; k++, o += HOP) {
    const want = Math.round(map ? map(o / RATE) * RATE : ramp ? warp(ramp, o / N) * N * speed : o * speed) + SEEK; let best = want;
    if (k) { let bs = -Infinity; const tgt = prev + HOP; for (let d = -SEEK; d <= SEEK; d += 6) { const c = want + d; if (c < 0 || c + HOP >= S) continue; let s = 0, e = 1e-6; for (let i = 0; i < HOP; i += 6) { const a = src[(tgt + i) * 2] || 0, b = src[(c + i) * 2]; s += a * b; e += b * b; } s /= Math.sqrt(e); if (s > bs) { bs = s; best = c; } } }
    for (let i = 0; i < WIN; i++) { const a = (best + i) * 2; if (a + 1 >= src.length) break; out[(o + i) * 2] += src[a] * win[i]; out[(o + i) * 2 + 1] += src[a + 1] * win[i]; } prev = best;
    if (k % 60 === 59 && performance.now() - t0 > 10) { await new Promise(r => setTimeout(r)); t0 = performance.now(); }
  }
  return out;
}
async function source(asset: string, at: number, inn: number, dur: number, speed: number, n: number, ramp?: string, map?: (t: number) => number, mk = ''): Promise<Float32Array> { // at: seconds into the item
  if (Math.abs(speed - 1) < .01 && !ramp && !map) return readPcm(asset, Math.round((inn + at) * RATE), n);
  const k = `${asset}|${inn.toFixed(3)}|${dur.toFixed(3)}|${speed}|${ramp || ''}|${mk}`; let p = stretched.get(k); if (!p) { p = stretch(asset, inn, dur, speed, ramp, map); stretched.set(k, p); while (stretched.size > 6) stretched.delete(stretched.keys().next().value!); }
  const a = await p, o = new Float32Array(n * 2), s = Math.round(at * RATE) * 2; for (let i = 0; i < o.length; i++) { const j = s + i; if (j >= 0 && j < a.length) o[i] = a[j]; } return o;
}
/** Makes speech easier to hear: takes out rumble, quiets hiss between words, lifts clarity and evens the volume. A lead-in lets the filters settle, so any block can be made on its own. */
async function clear(read: (at: number, n: number) => Promise<Float32Array>, at: number, n: number): Promise<Float32Array> {
  const PRE = 24000, lead = Math.min(PRE, Math.round(at * RATE)), x = await read(at - lead / RATE, n + lead), out = new Float32Array(n * 2);
  const bi = (type: 'hp' | 'pk', f: number, q: number, db = 0) => { const w = 2 * Math.PI * f / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = Math.pow(10, db / 40); const [b0, b1, b2, a0, a1, a2] = type === 'hp' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al] : [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A]; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (v: number) => { const y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; }; };
  const f = [0, 1].map(() => [bi('hp', 95, .7), bi('pk', 300, 1, -2.5), bi('pk', 3200, .9, 4.5)]); let env = .02, g = 1;
  for (let i = 0; i < n + lead; i++) {
    let l = x[i * 2], r = x[i * 2 + 1]; for (const k of f[0]) l = k(l); for (const k of f[1]) r = k(r); const p = Math.max(Math.abs(l), Math.abs(r)); env += (p - env) * (p > env ? .01 : .0004);
    const quiet = env < .012 ? Math.max(.12, env / .012) : 1, even = env > .02 ? Math.pow(.16 / Math.max(env, .02), .5) : 2.4; g += (quiet * Math.min(2.4, even) - g) * .0015; const o = i - lead; if (o >= 0) { out[o * 2] = l * g; out[o * 2 + 1] = r * g; }
  }
  return out;
}
/** from, to, and how far the music steps back */
type Duck = [number, number, number];
interface Voice { asset: string; start: number; end: number; in: number; speed: number; vol: number; fi: number; fo: number; duck: boolean; speech: boolean; ramp?: string; clear?: boolean; map?: (t: number) => number; mk?: string; words?: [number, number][] }
const plans = new WeakMap<Project, { A: Record<string, Asset>; v: Voice[]; talk: Duck[] }>();
function plan(p: Project, A: Record<string, Asset>) {
  let r = plans.get(p); if (r?.A === A) return r; const v: Voice[] = []; const words = (a: Asset, at: (s: number) => number) => a.ear?.talk.map(k => [at(k[0]), at(k[1])] as [number, number]);
  for (const q of placed(p)) { const a = q.clip.asset && A[q.clip.asset]; if (q.clip.kind === 'video' && a && a.audio === 'ready' && q.clip.vol > 0) v.push({ asset: a.id, start: q.start, end: q.end, in: q.clip.in, speed: q.clip.speed, vol: q.clip.vol, fi: Math.max(.03, q.tin), fo: Math.max(.03, q.tout), duck: false, speech: true, ramp: q.clip.ramp && q.clip.ramp !== 'none' ? q.clip.ramp : undefined, clear: q.clip.voice, ...(q.clip.slow?.length ? { map: (t: number) => srcAt(q.clip, t) - q.clip.in, mk: JSON.stringify(q.clip.slow) } : {}), words: words(a, s => q.start + (q.clip.ramp && q.clip.ramp !== 'none' ? (s - q.clip.in) / q.clip.speed : tlAt(q.clip, s))) }); }
  for (const o of p.overlays) if (o.kind === 'pip' && !o.off) { const a = A[(o as PipItem).asset]; if (a?.kind === 'video' && a.audio === 'ready' && o.vol > 0) v.push({ asset: a.id, start: o.start, end: o.start + o.dur, in: o.in, speed: o.speed, vol: o.vol, fi: .05, fo: .05, duck: false, speech: true, words: words(a, s => o.start + (s - (o as PipItem).in) / ((o as PipItem).speed || 1)) }); }
  const film = duration(p); for (const m of p.audio) if (m.vol > 0 && m.start < film && A[m.asset]?.audio === 'ready') v.push({ asset: m.asset, start: m.start, end: Math.min(film, m.start + m.dur), in: m.in, speed: 1, vol: m.vol, fi: Math.max(.01, m.fadeIn), fo: m.start + m.dur > film + .05 ? Math.max(1.6, m.fadeOut) : Math.max(.01, m.fadeOut), duck: m.duck && m.kind === 'music', speech: m.kind === 'voice' || m.kind === 'sound', clear: m.voice, words: m.kind === 'sound' ? words(A[m.asset], s => m.start + s - m.in) : undefined });
  // The music steps back while someone talks, not for the whole of every video. Where the app has not listened yet it only steps back a little.
  const j: Duck[] = []; const add = (a: number, b: number, k: number) => { if (b - a < .15) return; const l = j.findLast(d => d[2] === k); if (l && a < l[1] + 1.2) l[1] = Math.max(l[1], b); else j.push([a, b, k]); };
  for (const x of v.filter(x => x.speech && x.vol > .15 && x.end - x.start > .4).sort((a, b) => a.start - b.start)) if (x.words) for (const [a, b] of x.words) add(Math.max(a, x.start), Math.min(b, x.end), .3); else add(x.start, x.end, A[x.asset].kind === 'video' ? .6 : .26);
  r = { A, v, talk: j }; plans.set(p, r); return r;
}
const R = .45;
const duckAt = (talk: Duck[], t: number) => { let g = 1; for (const [a, b, d] of talk) { if (t < a - R || t > b + R) continue; const k = t < a ? (a - t) / R : t > b ? (t - b) / R : 0; const e = k * k * (3 - 2 * k); g = Math.min(g, d + (1 - d) * e); } return g; };
const curve = (x: number) => Math.sin(clamp(x, 0, 1) * Math.PI / 2);
/** The one mixer, used for preview and for export, so what she hears is what she gets. */
export async function mix(p: Project, A: Record<string, Asset>, s0: number, n: number, L: Float32Array, Rr: Float32Array) {
  const { v, talk } = plan(p, A), t0 = s0 / RATE, t1 = t0 + n / RATE; L.fill(0); Rr.fill(0);
  await Promise.all(v.map(async x => {
    if (x.end <= t0 || x.start >= t1) return; const a = Math.max(0, Math.round(x.start * RATE) - s0), b = Math.min(n, Math.round(x.end * RATE) - s0); if (b <= a) return;
    const at = (s0 + a) / RATE - x.start, get1 = (at: number, n: number) => source(x.asset, at, x.in, x.end - x.start, x.speed, n, x.ramp, x.map, x.mk), d = x.clear ? await clear(get1, at, b - a) : await get1(at, b - a); let g0 = 0, g1 = 0; const STEP = 128;
    const gain = (i: number) => { const t = (s0 + i) / RATE; return x.vol * curve((t - x.start) / x.fi) * curve((x.end - t) / x.fo) * (x.duck ? duckAt(talk, t) : 1); };
    for (let i = a; i < b; i += STEP) { g0 = i === a ? gain(i) : g1; const m = Math.min(STEP, b - i); g1 = gain(i + m); for (let j = 0; j < m; j++) { const g = g0 + (g1 - g0) * j / m, q = (i - a + j) * 2; L[i + j] += d[q] * g; Rr[i + j] += d[q + 1] * g; } }
  }));
  for (const c of [L, Rr]) for (let i = 0; i < n; i++) { const x = c[i], y = Math.abs(x); if (y > .8) c[i] = Math.sign(x) * (.8 + .19 * Math.tanh((y - .8) / .19)); }
}

/** Safari can leave a sound output that says it is running but plays nothing, after the app was out of sight or another app or the file picker used the sound (WebKit bug 276687). So after any of those the next play gets a new one. */
/** Set by hand for headphones that do not report their delay. Kept on this device only. */
const DK = 'keepsake-sound-delay'; let delay = 0; try { delay = clamp(+(localStorage.getItem(DK) || 0) || 0, -.2, .6); } catch { }
export const soundDelay = () => delay, setSoundDelay = (s: number) => { delay = clamp(s, -.2, .6); try { localStorage.setItem(DK, String(delay)); } catch { } };

let worn = false; export const wearSound = () => { worn = true; };
document.addEventListener('visibilitychange', () => { if (document.hidden) worn = true; }); window.addEventListener('pageshow', e => { if (e.persisted) worn = true; });
const session = () => { try { const s = (navigator as any).audioSession; if (s && s.type !== 'playback') s.type = 'playback'; } catch { } }; // playback: heard even when the ring switch is silent
/** iPhones and iPads get a new output for every press of Play, always made inside the tap, because one that was left alone may have gone silent without saying so. */
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1, tapped = () => (navigator as any).userActivation?.isActive ?? true;
/** The way the sound leaves the app: straight out, or through a media player element. If one is silent on a phone, the other can be chosen by hand. */
const WK = 'keepsake-sound-way'; let way: 'straight' | 'element' = 'straight'; try { if (localStorage.getItem(WK) === 'element') way = 'element'; } catch { }
export const soundWay = () => way; export function setSoundWay(w: typeof way) { way = w; worn = true; try { localStorage.setItem(WK, w); } catch { } }

/** Streams the mix to the speakers in short blocks. Its clock drives the picture. */
export class AudioOut {
  ctx: AudioContext | null = null; private nodes: AudioBufferSourceNode[] = []; private run = 0; private base = 0; private at = 0; gain: GainNode | null = null; private born = 0; private el: HTMLAudioElement | null = null; private ear: AnalyserNode | null = null;
  ensure() { // must be called from a tap
    const old = this.ctx, tap = tapped(), dead = !old || old.state === 'closed', stale = worn || (old?.state as string) === 'interrupted' || IOS && !this.nodes.length && performance.now() - this.born > 4000; session();
    if (dead || stale && tap) {
      worn = false; this.halt(); this.el?.pause(); if (this.el) this.el.srcObject = null; this.el = null; this.ear = null; if (old && !dead) old.close().catch(() => { }); this.born = performance.now();
      const C = window.AudioContext || (window as any).webkitAudioContext, c: AudioContext = this.ctx = new C({ sampleRate: RATE, latencyHint: 'interactive' }); this.gain = c.createGain(); c.onstatechange = () => { if ((c.state as string) === 'interrupted') worn = true; };
      if (way === 'element' && c.createMediaStreamDestination) { const d = c.createMediaStreamDestination(); this.gain.connect(d); const e = this.el = new Audio(); (e as any).playsInline = true; e.srcObject = d.stream; } else this.gain.connect(c.destination);
    }
    const c = this.ctx!; if (c.state !== 'running') c.resume().catch(() => { }); if (this.el?.paused) this.el.play().catch(() => { }); return c;
  }
  /** How loud the app is playing right now, 0 to 1. */
  level() { if (!this.ctx || !this.gain) return 0; if (!this.ear) { this.ear = this.ctx.createAnalyser(); this.ear.fftSize = 2048; this.gain.connect(this.ear); } const d = new Float32Array(2048); this.ear.getFloatTimeDomainData(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); return Math.min(1, m); }
  private lag = -1; private seen = 0; private beat = { t: 0, at: 0 };
  /** Seconds between the clock of the sound output and what can be heard: the browser's own figures, the larger one, since each leaves something out on some devices. */
  private late() { const c = this.ctx as any; let l = typeof c.outputLatency === 'number' ? c.outputLatency : .02 + (c.baseLatency || 0); try { const s = c.getOutputTimestamp?.(); if (s && s.contextTime > 0 && s.performanceTime > 0) { const d = c.currentTime - s.contextTime - (performance.now() - s.performanceTime) / 1000; if (d > 0 && d < .6) l = Math.max(l, d + (typeof c.outputLatency === 'number' ? 0 : .02)); } } catch { } return clamp(l || 0, 0, .8); }
  /** The moment of the film that is being heard. The clock of the output moves in steps, so it is evened out here, and it never goes back. */
  now() {
    const c = this.ctx!, n = performance.now() / 1000, l = this.late(); this.lag = this.lag < 0 ? l : this.lag + (l - this.lag) * (Math.abs(l - this.lag) > .08 ? .3 : .04); const raw = c.currentTime - this.base - this.lag - soundDelay();
    const b = this.beat, dt = n - b.at; let t = b.at && dt < .3 ? b.t + dt : raw; const e = raw - t; t = Math.abs(e) > .12 ? raw : t + e * .08; this.beat = { t, at: n }; this.seen = Math.max(this.seen, t); return this.at + this.seen;
  }
  async start(p: Project, A: Record<string, Asset>, t: number, end: number) {
    const c = this.ensure(), my = ++this.run; this.halt(); const N = 12000; let s = Math.round(t * RATE); const last = Math.ceil(end * RATE); const make = async () => { const n = Math.min(N, last - s); if (n <= 0) return null; const b = c.createBuffer(2, n, RATE); await mix(p, A, s, n, b.getChannelData(0), b.getChannelData(1)); s += n; return b; };
    const q: (AudioBuffer | null)[] = [await make(), await make()]; if (my !== this.run) return false;
    if (c.state !== 'running') await Promise.race([c.resume(), new Promise(r => setTimeout(r, 400))]); if (my !== this.run) return false;
    const z = c.currentTime, w0 = performance.now(); while (c.state === 'running' && c.currentTime === z && performance.now() - w0 < 500) { await new Promise(r => setTimeout(r, 8)); if (my !== this.run) return false; } // a new output says it runs before it does
    this.zero(t); let when = this.base;
    const play = (b: AudioBuffer) => { const n = c.createBufferSource(); n.buffer = b; n.connect(this.gain!); if (when < c.currentTime) { this.base += c.currentTime - when; when = c.currentTime; } n.start(when); when += b.duration; this.nodes.push(n); n.onended = () => { const i = this.nodes.indexOf(n); if (i >= 0) this.nodes.splice(i, 1); n.disconnect(); }; };
    q.forEach(b => b && play(b)); const c0 = c.currentTime; setTimeout(() => { if (my === this.run && c.state === 'running' && c.currentTime === c0) { worn = true; c.suspend().then(() => c.resume()).catch(() => { }); } }, 700); // a clock that stands still
    (async () => { while (my === this.run) { if (when - c.currentTime > .9) { await new Promise(r => setTimeout(r, 90)); continue; } const b = await make(); if (!b || my !== this.run) return; play(b); } })();
    return true;
  }
  private zero(t: number) { this.base = this.ctx!.currentTime + .06; this.at = t; this.seen = 0; this.lag = -1; this.beat = { t: 0, at: 0 }; }
  /** A click every second, to compare with a flash. Call from a tap; end with stop(). */
  async clicks() { const c = this.ensure(), my = ++this.run; this.halt(); if (c.state !== 'running') await Promise.race([c.resume(), new Promise(r => setTimeout(r, 400))]); if (my !== this.run) return; const b = c.createBuffer(1, RATE, RATE), d = b.getChannelData(0); for (let i = 0; i < 2400; i++) d[i] = .7 * Math.sin(i * .16) * Math.exp(-i / 420); const n = c.createBufferSource(); n.buffer = b; n.loop = true; n.connect(this.gain!); this.zero(0); n.start(this.base); this.nodes.push(n); }
  halt() { this.nodes.forEach(n => { try { n.onended = null; n.stop(); n.disconnect(); } catch { } }); this.nodes = []; }
  stop() { this.run++; this.halt(); this.el?.pause(); }
}
