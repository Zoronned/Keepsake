import { Output, Mp4OutputFormat, BufferTarget, VideoSampleSource, VideoSample } from 'mediabunny';
import { openVideo } from './pool'; import { importFile } from './importer'; import { extractBuffer, readPcm, RATE } from './pcm'; import { db } from './db'; import type { Asset } from '../model';
/** Writes part of a video backwards into a new one. It works through short pieces from the end, so memory stays small. */
export async function reverseVideo(a: Asset, from: number, to: number, on: (p: number) => void, signal: AbortSignal): Promise<Asset> {
  const v = await openVideo(a.id); if (!v) throw new Error('This video could not be read.'); const k = Math.min(1, 1080 / Math.min(a.w, a.h)), W = Math.round(a.w * k / 2) * 2, H = Math.round(a.h * k / 2) * 2, FPS = 30, total = Math.max(1, Math.round((to - from) * FPS)), PART = W * H > 1.5e6 ? 12 : 20;
  const target = new BufferTarget(), out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target }), vs = new VideoSampleSource({ codec: 'avc', bitrate: Math.round(W * H * FPS * .16), keyFrameInterval: 1 }); out.addVideoTrack(vs, { frameRate: FPS }); await out.start();
  const cs = Array.from({ length: PART }, () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; });
  try {
    for (let n = 0; n < total;) {
      if (signal.aborted) throw new DOMException('Stopped', 'AbortError'); const m = Math.min(PART, total - n), ts = Array.from({ length: m }, (_, i) => Math.max(from, to - (n + m - i) / FPS)); let i = 0;
      for await (const s of v.sink.samplesAtTimestamps(ts)) { const g = cs[i++].getContext('2d')!; if (s) { s.draw(g, 0, 0, W, H); s.close(); } }
      for (let j = 0; j < m; j++) { const s = new VideoSample(cs[m - 1 - j], { timestamp: (n + j) / FPS, duration: 1 / FPS }); await vs.add(s); s.close(); } n += m; on(n / total * .85); await new Promise(r => setTimeout(r));
    }
    await out.finalize();
  } catch (e) { await out.cancel().catch(() => { }); throw e; } finally { cs.forEach(c => { c.width = c.height = 1; }); }
  const b = await importFile(new File([target.buffer!], a.name.replace(/\.\w+$/, '') + ' backwards.mp4', { type: 'video/mp4', lastModified: a.taken })); b.taken = a.taken; b.hidden = true; b.audio = 'none'; b.hasAudio = false;
  if (a.audio === 'ready') { const n = Math.round((to - from) * RATE), x = await readPcm(a.id, Math.round(from * RATE), n), l = new Float32Array(n), r = new Float32Array(n); for (let i = 0; i < n; i++) { l[i] = x[(n - 1 - i) * 2]; r[i] = x[(n - 1 - i) * 2 + 1]; } const q = await extractBuffer(b.id, [l, r], RATE); b.audio = 'ready'; b.hasAudio = true; b.loud = q.loud; }
  await db.put('assets', b.id, b); on(1); return b;
}
