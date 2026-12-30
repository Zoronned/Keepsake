import { readyFor } from './art'; import { Output, Mp4OutputFormat, StreamTarget, BufferTarget, BufferSource, Input, ALL_FORMATS, VideoSampleSink, VideoSampleSource, AudioSampleSource, VideoSample, AudioSample, canEncodeVideo } from 'mediabunny'; import { Grab } from './grab';
import { registerAacEncoder } from '@mediabunny/aac-encoder';
import { Renderer } from './gl'; import { Pool } from './pool'; import { Composer } from './compose'; import { mix } from './audio'; import { RATE } from './pcm';
import { duration, ratio, type Asset, type Project } from '../model';
let aac = false; const NAME = 'export.mp4';
export interface ExportOpts { height: number; fps: number; signal: AbortSignal; onProgress: (p: number, left: number) => void; onFrame?: (c: HTMLCanvasElement) => void }
const dims = (p: Project, s: number) => { const R = ratio(p.aspect), even = (x: number) => Math.round(x / 2) * 2; return R >= 1 ? [even(s * R), s] : [s, even(s / R)]; };
const rate = (w: number, h: number, fps: number) => Math.round(w * h * fps * (w * h > 4e6 ? .13 : .17));
export async function qualities(p: Project): Promise<number[]> { const out: number[] = []; for (const s of [720, 1080, 2160]) { const [w, h] = dims(p, s); if (await canEncodeVideo('avc', { width: w, height: h, bitrate: rate(w, h, 30) }).catch(() => false)) out.push(s); } return out; }
export const guessSize = (p: Project, s: number, fps: number) => { const [w, h] = dims(p, s); return duration(p) * (rate(w, h, fps) * .8 + 192e3) / 8; };
export async function clearExports() { try { const d = await navigator.storage.getDirectory(); await d.removeEntry(NAME); } catch { } }

/** Three ways to hand a drawn picture to the encoder: the canvas itself, copied out in the encoder's own format, or by way of a plain canvas. */
export type Route = 'direct' | 'planes' | 'flat';
function sender(kind: Route, cv: HTMLCanvasElement, gl: WebGL2RenderingContext, W: number, H: number, vs: VideoSampleSource) {
  const give = async (s: VideoSample) => { try { await vs.add(s); } finally { s.close(); } };
  if (kind === 'planes') { const g = new Grab(gl, W, H); const wrap = (v: VideoFrame) => give(new VideoSample(v)); return { put: async (t: number, d: number) => { const v = g.put(t, d); if (v) await wrap(v); }, end: async () => { for (let v = g.take(); v; v = g.take()) await wrap(v); } }; }
  if (kind === 'flat') { const f = document.createElement('canvas'); f.width = W; f.height = H; const x = f.getContext('2d', { alpha: false })!; return { put: async (t: number, d: number) => { x.drawImage(cv, 0, 0); await give(new VideoSample(f, { timestamp: t, duration: d })); }, end: async () => { } }; }
  return { put: (t: number, d: number) => give(new VideoSample(cv, { timestamp: t, duration: d })), end: async () => { } };
}
/** Some browsers hand the picture over upside down or in the wrong colours. So each way saves a few test frames and they are read back. */
type HW = 'prefer-hardware' | 'no-preference'; let good: Promise<Record<Route, boolean>> | null = null;
const goodRoutes = () => good ||= check(640, 360);
export const pickRoute = async (): Promise<Route> => { const g = await goodRoutes(); return g.direct ? 'direct' : g.flat ? 'flat' : g.planes ? 'planes' : 'direct'; };
async function check(w: number, h: number): Promise<Record<Route, boolean>> {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: false, antialias: false }); cv.width = w; cv.height = h; if (!gl) return { direct: false, planes: false, flat: true }; const N = 8;
  const test = async (kind: Route) => {
    try {
      const target = new BufferTarget(), out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target }), vs = new VideoSampleSource({ codec: 'avc', bitrate: rate(w, h, 30), latencyMode: 'quality' }); out.addVideoTrack(vs, { frameRate: 30 }); await out.start(); const to = sender(kind, cv, gl, w, h, vs);
      for (let i = 0; i < N; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, h / 2, w, h / 2); gl.clearColor(.85, .15, .15, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.scissor(0, 0, w, h / 2); gl.clearColor(.15, .25, .8, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.scissor(i * 8, h / 2 - 20, 60, 40); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST); await to.put(i / 30, 1 / 30); }
      await to.end(); await out.finalize(); const track = await new Input({ source: new BufferSource(target.buffer!), formats: ALL_FORMATS }).getPrimaryVideoTrack(); const s = await new VideoSampleSink(track!).getSample(.2); if (!s) return false; const k = document.createElement('canvas'); k.width = 32; k.height = 32; const x = k.getContext('2d', { willReadFrequently: true })!; s.draw(x, 0, 0, 32, 32); s.close(); const near = (X: number, Y: number, q: number[]) => { const p = x.getImageData(X, Y, 1, 1).data; return q.every((v, i) => Math.abs(p[i] - v * 255) < (kind === 'planes' ? 20 : 48)); };
      return near(4, 5, [.85, .15, .15]) && near(28, 5, [.85, .15, .15]) && near(4, 27, [.15, .25, .8]) && near(28, 27, [.15, .25, .8]);
    } catch (e) { if (kind === 'planes') console.info('Keepsake: quick copy not used here', e); return false; }
  };
  try { const direct = await test('direct'), planes = Grab.fits(w) && await test('planes'); return { direct, planes, flat: direct ? true : await test('flat') }; } finally { gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
/** Which way is quickest differs from one browser to the next, so both are timed on a picture from this very film. */
async function quickest(cv: HTMLCanvasElement, gl: WebGL2RenderingContext, W: number, H: number, hw: HW, bitrate: number, draw: () => void): Promise<Route> {
  const g = await goodRoutes(), usual = await pickRoute(); if (usual === 'planes' || !g.planes || !Grab.fits(W)) return usual;
  const time = async (kind: Route) => { const out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() }), vs = new VideoSampleSource({ codec: 'avc', bitrate, latencyMode: 'quality', hardwareAcceleration: hw }); out.addVideoTrack(vs, { frameRate: 30 }); try { await out.start(); const to = sender(kind, cv, gl, W, H, vs); let t0 = 0; for (let i = 0; i < 13; i++) { if (i === 4) t0 = performance.now(); draw(); await to.put(i / 30, 1 / 30); } const ms = performance.now() - t0; await to.end(); return ms; } catch { return Infinity; } finally { await out.cancel().catch(() => { }); } };
  const a = await time(usual), b = await time('planes'); (window as any).ksRoute = { [usual]: Math.round(a), planes: Math.round(b) }; return b < a * 1.08 ? 'planes' : usual;
}

export async function exportFilm(p: Project, A: Record<string, Asset>, o: ExportOpts): Promise<File> {
  await readyFor(p); if (!aac) { registerAacEncoder(); aac = true; } const [W, H] = dims(p, o.height), fps = o.fps, total = Math.max(1, Math.round(duration(p) * fps)), bitrate = rate(W, H, fps);
  if (!(await canEncodeVideo('avc', { width: W, height: H, bitrate }))) throw new Error('This device cannot make a video at this size. Choose a smaller size.');
  // The graphics chip encodes many times faster than the processor, but browsers do not always choose it on their own.
  const hw = await canEncodeVideo('avc', { width: W, height: H, bitrate, hardwareAcceleration: 'prefer-hardware' }).catch(() => false) ? 'prefer-hardware' as const : 'no-preference' as const;
  const cv = document.createElement('canvas'); const r = new Renderer(cv); r.size(W, H); const pool = new Pool(r, Math.max(2048, Math.min(2560, Math.max(W, H)))), c = new Composer(r, pool); r.need(p.clips); while (r.cold) r.warmOne(true);
  let handle: FileSystemFileHandle | null = null, target: StreamTarget | BufferTarget; await clearExports();
  try { const d = await navigator.storage.getDirectory(); const h = await d.getFileHandle(NAME, { create: true }); if (!('createWritable' in h)) throw 0; const w = await h.createWritable(); target = new StreamTarget(w as any, { chunked: true, chunkSize: 4 << 20 }); handle = h; } catch { target = new BufferTarget(); handle = null; }
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: handle ? false : 'in-memory' }), target }); const vs = new VideoSampleSource({ codec: 'avc', bitrate, keyFrameInterval: 2, latencyMode: 'quality', hardwareAcceleration: hw }), as = new AudioSampleSource({ codec: 'aac', bitrate: 192e3 }); out.addVideoTrack(vs, { frameRate: fps }); out.addAudioTrack(as);
  let lock: any = null; const wl = async () => { try { lock = await (navigator as any).wakeLock?.request('screen'); } catch { } }; wl(); const vis = () => { if (!document.hidden) wl(); }; document.addEventListener('visibilitychange', vis);
  let ok = false; const chan = new MessageChannel(); const breathe = () => new Promise<void>(res => { chan.port1.onmessage = () => res(); chan.port2.postMessage(0); });
  try {
    await out.start(); const mid = Math.min(duration(p) / 2, 5); await pool.exact(pool.needs(p, A, mid, 0)); const via = await quickest(cv, r.gl, W, H, hw, bitrate, () => c.draw(p, A, mid)); pool.rewind(); const to = sender(via, cv, r.gl, W, H, vs); const N = RATE; let as0 = 0; const aEnd = Math.round(total / fps * RATE); const t0 = performance.now(); let last = t0, lastUi = 0;
    // Sound is mixed alongside the pictures, a few seconds ahead, instead of making them wait.
    let want = 0, heard: any = null, poke: (() => void) | null = null; const stop = { on: false };
    const sound = (async () => { while (as0 < aEnd && !stop.on) { if (as0 >= want) { await new Promise<void>(r => { poke = r; }); continue; } const n = Math.min(N, aEnd - as0), buf = new Float32Array(n * 2); await mix(p, A, as0, n, buf.subarray(0, n), buf.subarray(n)); const s = new AudioSample({ data: buf, format: 'f32-planar', numberOfChannels: 2, sampleRate: RATE, timestamp: as0 / RATE }); await as.add(s); s.close(); as0 += n; } })().catch(e => { heard = e || new Error('Sound could not be saved.'); });
    const upTo = (s: number) => { want = s; const f = poke; poke = null; f?.(); };
    try {
      for (let i = 0; i < total; i++) {
        if (o.signal.aborted) throw new DOMException('Stopped', 'AbortError'); if (heard) throw heard; const t = i / fps; if (i % fps === 0) upTo(Math.round((t + 4) * RATE));
        await pool.exact(pool.needs(p, A, t, 1.2)); if (r.lost) throw new Error('Drawing was interrupted. Keep the app open on screen and try again.'); c.draw(p, A, t); const show = performance.now() - lastUi > 400; if (show) o.onFrame?.(cv); await to.put(t, 1 / fps);
        const n = performance.now(); if (n - last > 24) { await breathe(); last = performance.now(); } if (show) { lastUi = n; const f = (i + 1) / total; o.onProgress(f * .99, (n - t0) / f * (1 - f) / 1000); }
      }
      await to.end(); upTo(Infinity); await sound; if (heard) throw heard;
    } finally { stop.on = true; upTo(Infinity); }
    await out.finalize(); ok = true; o.onProgress(1, 0); const name = (p.name.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'My film') + '.mp4';
    if (handle) { const f = await handle.getFile(); return new File([f], name, { type: 'video/mp4' }); } return new File([(target as BufferTarget).buffer!], name, { type: 'video/mp4' });
  } finally { document.removeEventListener('visibilitychange', vis); try { lock?.release(); } catch { } if (!ok) { try { await out.cancel(); } catch { } if (handle) await clearExports(); } pool.clear(); r.gl.getExtension('WEBGL_lose_context')?.loseContext(); chan.port1.close(); }
}
