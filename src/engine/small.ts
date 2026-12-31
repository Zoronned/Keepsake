// Finds how small a file can be before the eye could see a difference. It measures the result instead of guessing from the size of the picture.

/** Brightness only: that is where the eye finds lost detail first. In steps of 1/64, because whole steps add a roughness of their own. */
export function luma(src: CanvasImageSource, w: number, h: number): Uint16Array { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(src, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, o = new Uint16Array(w * h); for (let i = 0, j = 0; j < o.length; i += 4, j++) o[j] = (d[i] * 77 + d[i + 1] * 151 + d[i + 2] * 28) >> 2; c.width = 1; return o; }
/** Structural similarity in blocks of 8 by 8: 1 is the same. Gives the average, and the value that only one block in twenty is below. */
export function alike(a: Uint16Array, b: Uint16Array, w: number, h: number): { mean: number; low: number } {
  const W = w >> 3, H = h >> 3, v = new Float32Array(W * H); let sum = 0;
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) {
    let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0; for (let j = 0; j < 8; j++) { let i = (y * 8 + j) * w + x * 8; for (const e = i + 8; i < e; i++) { const p = a[i] / 64, q = b[i] / 64; sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q; } }
    const ma = sa / 64, mb = sb / 64, s = (2 * ma * mb + 6.5) * (2 * (ab / 64 - ma * mb) + 58.5) / ((ma * ma + mb * mb + 6.5) * (aa / 64 - ma * ma + bb / 64 - mb * mb + 58.5)); v[k] = s; sum += s;
  }
  v.sort(); return { mean: sum / (v.length || 1), low: v[Math.floor(v.length / 20)] ?? 1 };
}

const save = (c: HTMLCanvasElement, q: number) => new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', q));
/** The top setting is what the app always used. The limits were set against SSIMULACRA 2, where 80 cannot be told apart side by side; they keep pictures at about 84 and above. A picture full of grain never reaches the first limit, so it only has to stay close to what the top setting gives. */
const STEPS = [.8, .84, .87, .9, .92, .95], TILE = 320;
export async function smallJpeg(cv: HTMLCanvasElement): Promise<Blob | null> {
  let at = STEPS.length - 1; try {
    // Nine pieces from all over the picture stand for the whole of it, so this takes a moment and not seconds.
    const nx = Math.min(3, Math.max(1, cv.width / TILE | 0)), ny = Math.min(3, Math.max(1, cv.height / TILE | 0)), tw = Math.min(TILE, cv.width & ~15), th = Math.min(TILE, cv.height & ~15); if (tw < 16 || th < 16) return await save(cv, STEPS[at]);
    const t = document.createElement('canvas'); t.width = nx * tw; t.height = ny * th; const g = t.getContext('2d')!; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) g.drawImage(cv, (cv.width - tw) * (x + .5) / nx & ~15, (cv.height - th) * (y + .5) / ny & ~15, tw, th, x * tw, y * th, tw, th);
    const ref = luma(t, t.width, t.height), look = async (q: number) => { const b = await save(t, q); if (!b) throw new Error('no picture'); const m = await createImageBitmap(b), s = alike(ref, luma(m, t.width, t.height), t.width, t.height); m.close(); return s; }, top = await look(STEPS[at]), good = async (q: number) => { const s = await look(q); return s.mean >= .994 && s.low >= .986 || top.mean < .9958 && s.mean >= top.mean - .0045 && s.low >= top.low - .0115; };
    let lo = 0, hi = at; while (lo < hi) { const k = (lo + hi) >> 1; if (await good(STEPS[k])) hi = k; else lo = k + 1; } at = hi; t.width = 1;
  } catch (e) { console.error(e); at = STEPS.length - 1; }
  return save(cv, STEPS[at]);
}

/** Tries a few sizes on parts of the film itself. A size is good when the parts look the same as the drawn film (about 94 of 100 in VMAF), or as good as at the size the app used before. */
export async function smallest(steps: number[], start: number, score: (f: number) => Promise<number[]>, before: () => Promise<number[]>, late: () => boolean): Promise<number> {
  let ref: number[] | null = null, lo = 0, hi = steps.length - 1, k = steps.indexOf(start); const SAME = .985, avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  while (lo < hi && !late()) { const s = await score(steps[k]); let ok = avg(s) >= SAME && s.every(v => v >= SAME - .003); if (!ok) { ref ||= await before(); ok = avg(s) >= Math.min(SAME, avg(ref) - .001) && s.every((v, i) => v >= Math.min(SAME - .003, ref![i] - .002)); } if (ok) hi = k; else lo = k + 1; k = (lo + hi) >> 1; }
  return steps[hi];
}
