/** Listens to a video once: where people talk or laugh, and where something loud and lively happens. All on this device. */
import { readPcm, RATE } from './pcm';
/** talk: from, to, loudness. live: 0 to 1 for every half second. */
export interface Ear { v: 1; talk: [number, number, number][]; live: number[] }
const F = 50; // steps of 20 ms
export async function listen(id: string, dur: number): Promise<Ear> {
  const n = Math.max(1, Math.floor(Math.min(dur, 3600) * F)), lev = new Float32Array(n), raw = new Float32Array(n), pitch = new Float32Array(n), D = 12, per = RATE / D / F /* 80 samples at 4 kHz */; let x1 = 0, y1 = 0, tail = new Float32Array(per * 2);
  for (let f = 0; f < n; f += 200) { // four seconds at a time
    const m = Math.min(200, n - f), src = await readPcm(id, f * RATE / F, m * RATE / F), s = new Float32Array(per * 2 + m * per); s.set(tail);
    for (let i = 0; i < m * per; i++) { let v = 0; for (let j = 0; j < D; j++) { const k = (i * D + j) * 2; v += src[k] + src[k + 1]; } v /= D * 2; raw[f + (i / per | 0)] += v * v; const y = .8 * (y1 + v - x1); x1 = v; y1 = y; s[per * 2 + i] = y; } // without the rumble of wind
    for (let h = 0; h < m; h++) { const o = h * per + per; let e = 0; for (let i = 0; i < per * 2; i++) e += s[o + i] ** 2; lev[f + h] = Math.sqrt(e / per / 2); if (lev[f + h] < .0012) continue; let best = 0; for (let L = 10; L <= 57; L++) { let c = 0, q = 1e-9, w = 1e-9; for (let i = 57; i < per * 2; i++) { const a = s[o + i], b = s[o + i - L]; c += a * b; q += a * a; w += b * b; } c /= Math.sqrt(q * w); if (c > best) best = c; } pitch[f + h] = best; }
    tail = s.slice(s.length - per * 2); await new Promise(r => setTimeout(r));
  }
  const order = Float32Array.from(lev).sort(), floor = Math.max(.0012, order[n * .12 | 0]), mid = Math.max(.002, order[n >> 1]), db = lev.map(v => 20 * Math.log10(v + 1e-4)), up = Math.min(floor * 2.4, Math.max(.004, order[n * .9 | 0] * .4));
  // Speech has a pitch for part of the time and rises and falls several times a second. Music and engines hold on, wind has no pitch.
  const talk = new Uint8Array(n), W = 30; for (let i = 0; i < n; i++) { let v = 0, a = 0, s = 0, q = 0, c = 0; for (let k = Math.max(0, i - W); k <= Math.min(n - 1, i + W); k += 2) { c++; if (lev[k] > up) { a++; if (pitch[k] > .62) v++; } s += db[k]; q += db[k] * db[k]; } const sd = Math.sqrt(Math.max(0, q / c - (s / c) ** 2)); talk[i] = v / c > .2 && a / c > .3 && sd > 4.2 && lev[i] > up ? 1 : 0; }
  const out: Ear['talk'] = []; let a = -1, z = -1; const end = () => { if (a >= 0 && z - a >= 22) { let e = 0; for (let k = a; k <= z; k++) e += raw[k] / per; const r = Math.sqrt(e / (z - a + 1)); if (r > .006) out.push([+(a / F).toFixed(2), +((z + 1) / F).toFixed(2), +r.toFixed(4)]); } a = -1; }; for (let i = 0; i < n; i++) if (talk[i]) { if (a >= 0 && i - z > 18) end(); if (a < 0) a = i; z = i; } end();
  const live: number[] = []; for (let i = 0; i < n; i += F / 2) { let m = 0; for (let k = i; k < Math.min(n, i + F / 2); k++) m += lev[k]; m /= Math.min(n - i, F / 2); live.push(m < .008 ? 0 : +Math.max(0, Math.min(1, Math.log2(m / mid) / 2.5)).toFixed(2)); }
  return { v: 1, talk: out, live };
}
