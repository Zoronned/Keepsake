import { Input, ALL_FORMATS, BlobSource, CanvasSink, EncodedPacketSink, type InputAudioTrack } from 'mediabunny';
import { uid, type Asset, type Shot } from '../model';
import { db, putBlob, isFull } from './db';
import { extract, findBeats } from './pcm'; import { listen } from './listen';

const crew = Array.from({ length: (navigator.hardwareConcurrency || 2) > 2 ? 2 : 1 }, () => new Worker(new URL('./analyze.worker.ts', import.meta.url), { type: 'module' })); const wait = new Map<number, (r: any) => void>(); let seq = 0;
for (const w of crew) { w.onmessage = e => { wait.get(e.data.id)?.(e.data); wait.delete(e.data.id); }; w.onerror = () => { wait.forEach(f => f(null)); wait.clear(); }; }
const BASE = new URL('./', location.href).href;
/** Frames of one video share a stream number and one worker, which compares each with the one before. */
function analyze(cv: HTMLCanvasElement | OffscreenCanvas, stream = 0): Promise<any> { const g = cv.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D; const d = g.getImageData(0, 0, cv.width, cv.height); return new Promise(r => { const id = ++seq; wait.set(id, r); crew[(stream || id) % crew.length].postMessage({ id, base: BASE, w: cv.width, h: cv.height, data: d.data, stream }, [d.data.buffer]); setTimeout(() => { if (wait.delete(id)) r(null); }, 15000); }); }
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const toBlob = (c: HTMLCanvasElement, q = .88) => new Promise<Blob>((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Could not read this picture')), 'image/jpeg', q));
export class ImportError extends Error { }

const EXT: Record<string, string> = { jpg: 'photo', jpeg: 'photo', png: 'photo', webp: 'photo', heic: 'photo', heif: 'photo', avif: 'photo', gif: 'photo', bmp: 'photo', mov: 'video', mp4: 'video', m4v: 'video', webm: 'video', mkv: 'video', mp3: 'audio', m4a: 'audio', aac: 'audio', wav: 'audio', ogg: 'audio', flac: 'audio' };
export function kindOf(f: File): 'photo' | 'video' | 'audio' | null { const ext = f.name.split('.').pop()!.toLowerCase(); if (f.type.startsWith('image/')) return 'photo'; if (f.type.startsWith('video/')) return 'video'; if (f.type.startsWith('audio/')) return 'audio'; return (EXT[ext] as any) || null; }

const EDGE = 2560, FULL = 4096;
async function photo(f: File, a: Asset, full = false) {
  let taken = 0; const facts = (async () => { const x = (await import('exifr')).default; await Promise.all([x.parse(f, ['DateTimeOriginal', 'CreateDate']).then((x: any) => { const d = x?.DateTimeOriginal || x?.CreateDate; if (d) taken = +new Date(d); }).catch(() => { }), x.gps(f).then((g: any) => { if (g && isFinite(g.latitude) && (g.latitude || g.longitude)) a.gps = { la: g.latitude, lo: g.longitude }; }).catch(() => { })]); })().catch(() => { });
  let src: ImageBitmap | HTMLImageElement; let blob: Blob = f;
  const load = async (b: Blob) => { try { return await createImageBitmap(b, { imageOrientation: 'from-image' }); } catch { const u = URL.createObjectURL(b); try { const i = new Image(); i.src = u; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); } } };
  try { src = await load(f); } catch (e) { if (!/hei[cf]/i.test(f.type + f.name)) throw new ImportError('This picture could not be opened.'); const { heicTo } = await import('heic-to'); blob = await heicTo({ blob: f, type: 'image/jpeg', quality: .92 }); src = await load(blob); }
  const w0 = 'naturalWidth' in src ? src.naturalWidth : src.width, h0 = 'naturalHeight' in src ? src.naturalHeight : src.height; if (!w0) throw new ImportError('This picture could not be opened.'); const k = Math.min(1, EDGE / Math.max(w0, h0)); a.w = Math.round(w0 * k); a.h = Math.round(h0 * k);
  if (full && Math.max(w0, h0) > EDGE) { const q = Math.min(1, FULL / Math.max(w0, h0)), b = canvas(w0 * q, h0 * q), x = b.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, b.width, b.height); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, b.width, b.height); await putBlob('full:' + a.id, await toBlob(b, .93)); a.full = true; b.width = b.height = 1; }
  const c = canvas(a.w, a.h); const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, a.w, a.h); if ('close' in src) src.close();
  const small = (edge: number) => { const q = edge / Math.max(a.w, a.h), s = canvas(a.w * q, a.h * q); const x = s.getContext('2d', { willReadFrequently: edge < 400 })!; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, s.width, s.height); return s; };
  const [r, view, thumb] = await Promise.all([analyze(small(320)), toBlob(c, .9), toBlob(small(420), .82), facts]); a.taken = taken || f.lastModified || Date.now(); if (r) Object.assign(a, { sharp: r.sharp, bright: r.bright, hash: r.hash, faces: r.faces, focus: r.focus, tone: r.tone });
  await Promise.all([putBlob('view:' + a.id, view), putBlob('thumb:' + a.id, thumb)]); c.width = c.height = 1; a.dur = 0;
}

async function firstAudio(input: Input): Promise<InputAudioTrack | null> { const ts = await input.getAudioTracks(); for (const t of ts) if (await t.canDecode().catch(() => false)) return t; return ts[0] || null; }
async function video(f: File, a: Asset, progress: (p: number) => void) {
  const input = new Input({ source: new BlobSource(f), formats: ALL_FORMATS }); const track = await input.getPrimaryVideoTrack().catch(() => null); if (!track) throw new ImportError('This video could not be opened.');
  if (!(await track.canDecode())) { const hevc = (await track.getCodec()) === 'hevc'; throw new ImportError(hevc ? 'This browser cannot play HEVC videos. On a PC, use Chrome or Edge with graphics acceleration on, or in Photos on the iPhone export the video as Most Compatible.' : 'This device cannot play this kind of video.'); }
  a.w = await track.getDisplayWidth(); a.h = await track.getDisplayHeight(); a.rotation = await track.getRotation(); a.dur = await track.computeDuration();
  let taken = 0; try { const m: any = await input.getMetadataTags(); if (m?.date) taken = +new Date(m.date); } catch { } a.taken = taken > 1e11 ? taken : f.lastModified || Date.now();
  const N = Math.max(4, Math.min(72, Math.ceil(a.dur / Math.max(.8, a.dur / 72)))), pk = new EncodedPacketSink(track); const times: number[] = []; const wantKey = a.dur > 8;
  for (let i = 0; i < N; i++) { const t = (i + .5) * a.dur / N; let u = t; if (wantKey) { const k = await pk.getKeyPacket(t, { metadataOnly: true }).catch(() => null); if (k && t - k.timestamp < Math.max(1.1, a.dur / N)) u = Math.max(0, k.timestamp + 1e-3); } if (times.length && u <= times[times.length - 1]) u = t; times.push(u); }
  const vert = a.h > a.w, th = 120, tw = Math.round(th * a.w / a.h), W = vert ? 270 : 480, H = Math.round(W * a.h / a.w); const cols = Math.min(N, Math.floor(4000 / tw)), strip = canvas(tw * cols, th * Math.ceil(N / cols)), sg = strip.getContext('2d')!; const sink = new CanvasSink(track, { width: W, height: H, fit: 'fill', poolSize: 6 });
  const shots: Shot[] = []; let i = 0, best = -1, tones = ''; const q = Math.min(1, 256 / Math.max(W, H)), sm = canvas(W * q, H * q), smg = sm.getContext('2d', { willReadFrequently: true })!; const thumb = canvas(W, H);
  let fx = 0, fy = 0, fk = 0; const faces: any[] = [], stream = ++seq; const due: (() => Promise<void>)[] = [];
  const judge = (r: any, pic: CanvasImageSource, j: number) => { if (!r) return; const s = { t: times[j], sharp: r.sharp, bright: r.bright, motion: r.motion, faces: r.faces.reduce((n: number, f: any) => n + Math.min(1, f.s * 5), 0) }; shots.push(s); if (r.faces.length) { fx += r.focus.x; fy += r.focus.y; fk++; } const sc = Math.min(1, s.sharp / 200) + s.faces - Math.abs(s.bright - .5) + (j / N < .1 ? -.2 : 0); if (sc > best) { best = sc; tones = r.tone; a.hash = r.hash; faces.splice(0, 9, ...r.faces); thumb.getContext('2d')!.drawImage(pic, 0, 0, W, H); } };
  for await (const c of sink.canvasesAtTimestamps(times)) {
    const j = i++; if (!c) continue; sg.drawImage(c.canvas, j % cols * tw, Math.floor(j / cols) * th, tw, th); smg.drawImage(c.canvas, 0, 0, sm.width, sm.height); const r = analyze(sm, stream), pic = c.canvas; due.push(async () => judge(await r, pic, j)); if (due.length > 2) await due.shift()!(); // the next picture is unpacked while this one is looked at
    progress(j / N * .9);
  }
  for (const f of due) await f();
  if (!i) throw new ImportError('This video could not be read.'); if (best < 0) thumb.getContext('2d')!.drawImage(strip, 0, 0, tw, th, 0, 0, W, H);
  a.shots = shots; a.tone = tones; a.faces = faces; a.focus = fk ? { x: fx / fk, y: fy / fk } : { x: .5, y: .5 }; a.strip = { n: N, tw, th, times }; a.sharp = shots.reduce((s, x) => s + x.sharp, 0) / Math.max(1, shots.length); a.bright = shots.reduce((s, x) => s + x.bright, 0) / Math.max(1, shots.length);
  await putBlob('strip:' + a.id, await toBlob(strip, .78)); await putBlob('thumb:' + a.id, await toBlob(thumb, .82)); await putBlob('orig:' + a.id, f);
  a.hasAudio = !!(await firstAudio(input)); a.audio = a.hasAudio ? 'pending' : 'none'; strip.width = thumb.width = 1;
}

/** Brings one file in. Files are copied into the app, so the original can be moved or deleted. */
export async function importFile(f: File, progress: (p: number) => void = () => { }, full = false): Promise<Asset> {
  const kind = kindOf(f); if (!kind) throw new ImportError('This kind of file is not supported.');
  const a: Asset = { id: uid(), kind, name: f.name, w: 0, h: 0, dur: 0, taken: f.lastModified, added: Date.now() };
  try { if (kind === 'photo') await photo(f, a, full); else if (kind === 'video') await video(f, a, progress); else { await putBlob('orig:' + a.id, f); a.hasAudio = true; a.audio = 'pending'; } await db.put('assets', a.id, a); return a; }
  catch (e) { const { removeAsset } = await import('./db'); removeAsset(a.id).catch(() => { }); if (e instanceof ImportError) throw e; if (isFull(e)) throw new ImportError('This device is out of space. Free some storage and try again.'); console.error(e); throw new ImportError('This file could not be read.'); }
}
/** Second step, in the background: unpack the sound. */
export async function importSound(a: Asset, blob: Blob, progress?: (p: number) => void): Promise<Asset> {
  try { let track: InputAudioTrack | null = null; try { track = await firstAudio(new Input({ source: new BlobSource(blob), formats: ALL_FORMATS })); } catch { } const r = await extract(a.id, blob, track, progress); const b: Asset = { ...a, audio: r.dur > .05 ? 'ready' as const : 'none' as const, loud: r.loud, dur: a.kind === 'audio' ? r.dur : a.dur }; if (a.kind === 'video' && r.dur > .05) b.ear = await listen(a.id, r.dur).catch(() => undefined); if (a.kind === 'audio' && !a.beats) b.beats = await findBeats(a.id).catch(() => undefined); await db.put('assets', b.id, b); return b; }
  catch (e) { console.error(e); if (a.kind === 'audio') throw new ImportError(isFull(e) ? 'This device is out of space.' : 'This song could not be opened. Protected songs from Apple Music cannot be used.'); const b = { ...a, audio: 'none' as const }; await db.put('assets', b.id, b); return b; }
}
