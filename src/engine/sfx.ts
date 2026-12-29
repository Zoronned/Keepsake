import { wearSound } from './audio';
import { extractBuffer, RATE } from './pcm'; import { db } from './db'; import type { Asset } from '../model';
/** Short sounds, worked out by the app itself, so there is nothing to download and nothing to license. */
export const SFX: { id: string; name: string; dur: number }[] = [
  { id: 'whoosh', name: 'Whoosh', dur: .7 }, { id: 'swish', name: 'Swish', dur: .35 }, { id: 'pop', name: 'Pop', dur: .18 }, { id: 'shutter', name: 'Camera', dur: .32 }, { id: 'ding', name: 'Ding', dur: 1.8 }, { id: 'sparkle', name: 'Sparkle', dur: 1.7 },
  { id: 'boom', name: 'Boom', dur: 2.2 }, { id: 'riser', name: 'Riser', dur: 2.4 }, { id: 'heart', name: 'Heartbeat', dur: 1.8 }, { id: 'tick', name: 'Clock', dur: 2 }, { id: 'waves', name: 'Sea waves', dur: 8 }, { id: 'vinyl', name: 'Vinyl crackle', dur: 8 },
];
function make(id: string, dur: number): [Float32Array, Float32Array] {
  const n = Math.round(dur * RATE), L = new Float32Array(n), R = new Float32Array(n); let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 1073741823.5 - 1; }; const T = 2 * Math.PI, sin = Math.sin, exp = Math.exp;
  const band = () => { let l = 0, b = 0; return (x: number, f: number, q: number) => { const k = 2 * sin(Math.PI * Math.min(f, 9000) / RATE); l += k * b; const h = x - l - q * b; b += k * h; return b; }; };
  const a = band(), b = band(), c = band(); let ph = 0, crack = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, u = t / dur, w = sin(Math.PI * u); let l = 0, r = 0;
    if (id === 'whoosh' || id === 'swish') { const f = id === 'whoosh' ? 260 + 1900 * w * w : 900 + 4200 * w, e = Math.pow(w, 2.2) * (id === 'whoosh' ? .9 : .55), x = a(rnd(), f, .5) * e; const p = .5 + .42 * (u - .5) * 2; l = x * Math.sqrt(1 - p) * 1.5; r = x * Math.sqrt(p) * 1.5; }
    else if (id === 'pop') { ph += T * (320 + 900 * exp(-t * 50)) / RATE; l = r = sin(ph) * exp(-t * 32) * .8; }
    else if (id === 'shutter') { const k = (o: number, d: number) => t < o ? 0 : exp(-(t - o) * d); l = r = a(rnd(), 2600, .7) * (k(0, 90) + .8 * k(.09, 70) + .25 * k(.03, 40)) * .9 + b(rnd(), 500, .9) * (k(0, 60) + k(.09, 50)) * .5; }
    else if (id === 'ding') { l = r = (sin(T * 1318.5 * t) * .5 * exp(-t * 2.6) + sin(T * 2637 * t) * .22 * exp(-t * 4) + sin(T * 3955 * t) * .1 * exp(-t * 7)) * Math.min(1, t * 400) * .75; }
    else if (id === 'sparkle') { const ns = [1568, 1976, 2349, 3136, 2637, 3951, 4699]; ns.forEach((f, k) => { const o = k * .11, q = t - o; if (q < 0) return; const x = sin(T * f * q) * exp(-q * 5) * Math.min(1, q * 600) * .2, p = k % 2 ? .75 : .25; l += x * (1 - p) * 1.4; r += x * p * 1.4; }); }
    else if (id === 'boom') { ph += T * (34 + 70 * exp(-t * 9)) / RATE; l = r = Math.tanh(sin(ph) * exp(-t * 2.1) * 1.7) * .8 + a(rnd(), 180, .8) * exp(-t * 5) * .5; }
    else if (id === 'riser') { const e = u * u * Math.min(1, (1 - u) * 40), x = a(rnd(), 300 + 6000 * u * u, .35) * e * .6; ph += T * (110 * Math.pow(4, u)) / RATE; const y = (sin(ph) + .5 * sin(ph * 1.005 * 2)) * e * .22; l = x + y; r = b(rnd(), 300 + 6000 * u * u, .35) * e * .6 + y; }
    else if (id === 'heart') { const k = (o: number, g: number) => { const q = t - o; return q < 0 ? 0 : sin(T * (52 * q + 2.2 * (1 - exp(-q * 30)))) * exp(-q * 15) * Math.min(1, q * 200) * g; }; l = r = k(0, .95) + k(.24, .6) + k(.95, .95) + k(1.19, .6); }
    else if (id === 'tick') { const q = t % .5, k = Math.floor(t / .5) % 2; l = r = a(rnd(), k ? 2100 : 2900, .25) * exp(-q * 160) * .9 + sin(T * (k ? 900 : 1200) * q) * exp(-q * 110) * .25; }
    else if (id === 'waves') { const e = .28 + .72 * Math.pow(.5 - .5 * Math.cos(T * u * 2), 1.6), g = Math.min(1, t * 1.5, (dur - t) * 1.5); l = (a(rnd(), 420 + 700 * e, .9) * .5 + rnd() * .012) * e * g; r = (b(rnd(), 460 + 650 * e, .9) * .5 + rnd() * .012) * e * g; }
    else if (id === 'vinyl') { if (rnd() > .99972) crack = (rnd() * .5 + .4) * .5; crack *= .9; const h = c(rnd(), 1500, 1) * .018, g = Math.min(1, t * 4, (dur - t) * 4); l = (crack * rnd() + h) * g; r = (crack * rnd() * .8 + h) * g; }
    L[i] = l; R[i] = r;
  }
  let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(L[i]), Math.abs(R[i])); const want = id === 'vinyl' ? .5 : id === 'waves' ? .5 : .72, k = want / (m || 1); for (let i = 0; i < n; i++) { const f = Math.min(1, (n - i) / 400); L[i] *= k * f; R[i] *= k * f; } return [L, R];
}
export async function sfxAsset(id: string, have?: Asset): Promise<Asset> { if (have?.audio === 'ready') return have; const s = SFX.find(x => x.id === id)!, k = 'sfx-' + id, x = await extractBuffer(k, make(id, s.dur), RATE); const a: Asset = { id: k, kind: 'audio', name: s.name, w: 0, h: 0, dur: x.dur, taken: 0, added: 0, hasAudio: true, audio: 'ready', loud: x.loud, builtin: k, hidden: true }; await db.put('assets', k, a); return a; }
let ctx: AudioContext | null = null, src: AudioBufferSourceNode | null = null;
export function hearSfx(id: string) { if (ctx?.state !== 'running') { ctx?.close().catch(() => { }); ctx = new AudioContext(); } ctx.resume(); wearSound(); src?.stop(); const s = SFX.find(x => x.id === id)!, [l, r] = make(id, Math.min(3, s.dur)), b = ctx.createBuffer(2, l.length, RATE); b.copyToChannel(l as any, 0); b.copyToChannel(r as any, 1); src = ctx.createBufferSource(); src.buffer = b; src.connect(ctx.destination); src.start(); }
