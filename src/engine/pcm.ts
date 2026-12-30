/** Sound is unpacked once, on import, into short blocks of 16-bit samples. Playback and export then read
 *  exactly what they need, at any position, without a decoder and without holding a whole song in memory. */
import { db } from './db';
import { AudioSampleSink, type InputAudioTrack, Input, ALL_FORMATS, BlobSource, Output, Mp4OutputFormat, BufferTarget, Conversion } from 'mediabunny';
export const RATE = 48000, BLOCK = RATE * 4;
const cache = new Map<string, Int16Array | Promise<Int16Array | null>>();
function block(id: string, i: number): Int16Array | Promise<Int16Array | null> {
  const k = `pcm:${id}:${String(i).padStart(5, '0')}`; const c = cache.get(k); if (c) { cache.delete(k); cache.set(k, c); return c; }
  const p = db.get<ArrayBuffer>('blobs', k).then(b => { if (!b) { cache.delete(k); return null; } const a = new Int16Array(b); cache.set(k, a); return a; }).catch(async () => { await new Promise(r => setTimeout(r, 80)); try { const b = await db.get<ArrayBuffer>('blobs', k); if (b) { const a = new Int16Array(b); cache.set(k, a); return a; } } catch { } cache.delete(k); return null; }); // storage can fail for a moment on a phone that just woke up
  cache.set(k, p); while (cache.size > 40) cache.delete(cache.keys().next().value!); return p;
}
/** Is the unpacked sound really there? */
export const hasPcm = async (id: string) => { try { return !!await db.get('blobs', `pcm:${id}:00000`); } catch { return true; } };
export const forgetPcm = (id: string) => { for (const k of cache.keys()) if (k.startsWith(`pcm:${id}:`)) cache.delete(k); };
/** Reads n stereo frames from frame s into interleaved floats, silent outside the recording. */
export async function readPcm(id: string, s: number, n: number): Promise<Float32Array> {
  const o = new Float32Array(n * 2); let i = Math.max(0, s); const end = s + n;
  while (i < end) { const bi = Math.floor(i / BLOCK), r = block(id, bi); const b = r instanceof Promise ? await r : r; const at = i - bi * BLOCK, m = Math.min(end - i, BLOCK - at); if (!b) break; const lim = Math.min(m, b.length / 2 - at); for (let j = 0, a = at * 2, q = (i - s) * 2; j < lim * 2; j++) o[q + j] = b[a + j] / 32768; if (lim < m) break; i += m; }
  return o;
}
class Writer {
  buf = new Int16Array(BLOCK * 2); n = 0; bi = 0; total = 0; peaks: number[] = []; pk = 0; pn = 0; sum = 0; prev = [0, 0]; frac = 0;
  constructor(public id: string) { }
  private put(l: number, r: number): void | Promise<any> {
    const L = l > 1 ? 1 : l < -1 ? -1 : l, R = r > 1 ? 1 : r < -1 ? -1 : r; this.buf[this.n * 2] = L * 32767; this.buf[this.n * 2 + 1] = R * 32767; this.n++; this.total++;
    const a = Math.max(Math.abs(L), Math.abs(R)); if (a > this.pk) this.pk = a; this.sum += L * L; if (++this.pn === RATE / 50) { this.peaks.push(Math.round(this.pk * 255)); this.pk = 0; this.pn = 0; }
    if (this.n === BLOCK) return this.flush();
  }
  async flush() { if (!this.n) return; const b = this.buf.slice(0, this.n * 2).buffer; const k = `pcm:${this.id}:${String(this.bi++).padStart(5, '0')}`; this.n = 0; await db.put('blobs', k, b); }
  async silence(frames: number) { for (let i = 0; i < frames; i++) { const w = this.put(0, 0); if (w) await w; } }
  /** Adds planar samples at any rate, resampling to 48 kHz. */
  async add(l: Float32Array, r: Float32Array, rate: number) {
    if (rate === RATE) { for (let i = 0; i < l.length; i++) { const w = this.put(l[i], r[i]); if (w) await w; } return; }
    const step = rate / RATE; let x = this.frac; const at = (c: Float32Array, i: number, ch: number) => i < 0 ? this.prev[ch] : c[i];
    while (x < l.length - 1) { const i = Math.floor(x), f = x - i; const w = this.put(at(l, i, 0) * (1 - f) + at(l, i + 1, 0) * f, at(r, i, 1) * (1 - f) + at(r, i + 1, 1) * f); if (w) await w; x += step; }
    this.frac = x - l.length; this.prev = [l[l.length - 1], r[r.length - 1]];
  }
  async done() { await this.flush(); const p = new Uint8Array(this.peaks); await db.put('blobs', `peaks:${this.id}`, p.buffer); return { dur: this.total / RATE, loud: Math.sqrt(this.sum / Math.max(1, this.total)) }; }
}
export async function getPeaks(id: string): Promise<Uint8Array | null> { const b = await db.get<ArrayBuffer>('blobs', `peaks:${id}`); return b ? new Uint8Array(b) : null; }

const down = (planes: Float32Array[]): [Float32Array, Float32Array] => { if (planes.length === 1) return [planes[0], planes[0]]; if (planes.length < 6) return [planes[0], planes[1]]; const n = planes[0].length, l = new Float32Array(n), r = new Float32Array(n); for (let i = 0; i < n; i++) { l[i] = planes[0][i] * .7 + planes[2][i] * .5 + planes[4][i] * .35; r[i] = planes[1][i] * .7 + planes[2][i] * .5 + planes[5][i] * .35; } return [l, r]; };
const small = async (blob: Blob) => { const C = (window.OfflineAudioContext || (window as any).webkitOfflineAudioContext); const ctx = new C(2, 128, RATE); return await ctx.decodeAudioData(await blob.arrayBuffer()); };

export async function extract(id: string, blob: Blob, track: InputAudioTrack | null, progress?: (p: number) => void) {
  await db.delPrefix('blobs', `pcm:${id}:`); forgetPcm(id); const w = new Writer(id); const breathe = () => new Promise(r => setTimeout(r));
  if (track && 'AudioDecoder' in window && await track.canDecode()) {
    const total = await track.computeDuration(); const sink = new AudioSampleSink(track); let skip = 0, n = 0;
    for await (const s of sink.samples(0)) {
      const m = s.numberOfFrames; if (!m) { s.close(); continue; }
      const gap = Math.round(s.timestamp * RATE) - w.total; if (gap > RATE * (w.total ? .04 : .005)) await w.silence(gap); // sound that starts late, or has a hole in it, stays with its picture
      skip = w.total || s.timestamp >= 0 ? 0 : Math.min(m, Math.round(-s.timestamp * s.sampleRate)); // and what comes before the first picture is left out
      const planes = Array.from({ length: s.numberOfChannels }, (_, c) => { const a = new Float32Array(m); s.copyTo(a, { planeIndex: c, format: 'f32-planar' }); return a; }); const rate = s.sampleRate, ts = s.timestamp; s.close();
      const [l, r] = down(planes); if (skip < m) await w.add(skip ? l.subarray(skip) : l, skip ? r.subarray(skip) : r, rate); if (++n % 40 === 0) { progress?.(ts / total); await breathe(); }
    }
    return w.done();
  }
  // Older Safari has no audio decoder for us: copy just the sound into a small file and let Web Audio read that.
  let src = blob;
  if (track && blob.size > 2e7) { const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS }); const target = new BufferTarget(); const conv = await Conversion.init({ input, output: new Output({ format: new Mp4OutputFormat(), target }), video: { discard: true } }); await conv.execute(); src = new Blob([target.buffer!]); }
  const a = await small(src); const l = a.getChannelData(0), r = a.numberOfChannels > 1 ? a.getChannelData(1) : l;
  for (let i = 0; i < l.length; i += RATE * 4) { await w.add(l.subarray(i, i + RATE * 4), r.subarray(i, i + RATE * 4), a.sampleRate); progress?.(i / l.length); await breathe(); }
  return w.done();
}
export const extractBuffer = async (id: string, planes: Float32Array[], rate: number) => { const w = new Writer(id); await w.add(planes[0], planes[1] || planes[0], rate); return w.done(); };

/** Finds tempo and the first beat of a song from its peaks, so cuts can land on the beat. */
export async function findBeats(id: string): Promise<{ bpm: number; first: number; meter: number } | undefined> {
  const dur = 60, n = RATE * dur, x = await readPcm(id, 0, n), hop = 480, F = Math.floor(n / hop); const e = new Float32Array(F); let lp = 0;
  for (let f = 0; f < F; f++) { let s = 0; for (let i = 0; i < hop; i++) { const v = x[(f * hop + i) * 2]; lp += (v - lp) * .06; s += lp * lp * 3 + (v - lp) * (v - lp) * .6; } e[f] = Math.log(1e-5 + s); }
  const o = new Float32Array(F); for (let i = 2; i < F; i++) o[i] = Math.max(0, e[i] - (e[i - 1] + e[i - 2]) / 2); let mean = 0; for (const v of o) mean += v; mean /= F; if (mean < 1e-4) return; for (let i = 0; i < F; i++) o[i] = Math.max(0, o[i] - mean);
  let best = 0, lag = 0; for (let L = 32; L <= 100; L++) { let s = 0; for (let i = 0; i < F - L * 4; i++) s += o[i] * (o[i + L] + .5 * o[i + 2 * L] + .35 * o[i + 4 * L]); const bpm = 6000 / L; s *= Math.exp(-.5 * Math.pow(Math.log2(bpm / 112) / .75, 2)); if (s > best) { best = s; lag = L; } }
  if (!lag) return; let bl = lag, bs = -1, bp = 0; for (let L = lag - .6; L <= lag + .6; L += .02) for (let ph = 0; ph < L; ph += 1) { let s = 0; for (let i = ph; i < F - 1; i += L) { const k = i | 0; s += o[k] + .5 * o[k + 1]; } if (s > bs) { bs = s; bl = L; bp = ph; } }
  let m0 = 0, ms = -1; for (let q = 0; q < 4; q++) { let s = 0; for (let i = bp + q * bl; i < F; i += 4 * bl) s += o[i | 0] + e[i | 0] * .02; if (s > ms) { ms = s; m0 = q; } }
  return { bpm: 6000 / bl, first: (bp + m0 * bl) / 100, meter: 4 };
}
