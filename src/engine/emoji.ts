// Regular emoji, in the look of the device: on an iPhone they are the iPhone's own.
type G = CanvasRenderingContext2D; export const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
/** Windows draws its emoji from shapes. The other systems keep them as pictures of one size, 160 pixels at Apple. */
const SHAPES = /Windows/.test(navigator.userAgent), OWN = /iPhone|iPad|iPod|Mac/.test(navigator.userAgent) ? 160 : 109;
interface Master { x: number; y: number; w: number; h: number; big: HTMLCanvasElement[] } const kept = new Map<string, Master>();
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const write = (g: G, k: string, px: number, x: number, y: number) => { g.font = `${px}px ${EMOJI_FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#000'; g.fillText(k, x, y); };
/** The picture at its own size, and where it stands around the start of the line. */
function master(k: string): Master {
  let m = kept.get(k); if (m) { kept.delete(k); kept.set(k, m); return m; } const N = OWN * 2, c = canvas(N, N), g = c.getContext('2d', { willReadFrequently: true })!, X = Math.round(OWN * .3), Y = Math.round(OWN * 1.4); write(g, k, OWN, X, Y);
  const d = g.getImageData(0, 0, N, N).data; let a = N, b = N, e = -1, f = -1; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3] > 8) { if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y; } if (e < 0) { a = b = 0; e = f = 1; }
  a = Math.max(0, a - 2); b = Math.max(0, b - 2); const w = Math.min(N, e + 3) - a, h = Math.min(N, f + 3) - b, s = canvas(w, h); s.getContext('2d')!.drawImage(c, -a, -b); m = { x: a - X, y: b - Y, w, h, big: [s] }; kept.set(k, m); if (kept.size > 14) kept.delete(kept.keys().next().value!); return m;
}
/** Twice the size, with the edges drawn tight again. No pixel goes beyond the ones around it, so no bright lines appear along the edges. */
function twice(s: HTMLCanvasElement) {
  const c = canvas(s.width * 2, s.height * 2), g = c.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, c.width, c.height); const w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), o = im.data, p = new Float32Array(w * h * 4); for (let i = 0; i < p.length; i += 4) { const a = o[i + 3] / 255; p[i] = o[i] * a; p[i + 1] = o[i + 1] * a; p[i + 2] = o[i + 2] * a; p[i + 3] = o[i + 3]; }
  const r = 2, q = new Float32Array(4); for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) { const i = (y * w + x) * 4; for (let j = 0; j < 4; j++) { const v = p[i + j], A = p[i + j - 4 * r], B = p[i + j + 4 * r], C = p[i + j - 4 * r * w], D = p[i + j + 4 * r * w], E = p[i + j - 4], F = p[i + j + 4], H = p[i + j - 4 * w], I = p[i + j + 4 * w], lo = Math.min(v, A, B, C, D, E, F, H, I), hi = Math.max(v, A, B, C, D, E, F, H, I); q[j] = Math.max(lo, Math.min(hi, v + 1.5 * (v - (A + B + C + D + E + F + H + I) / 8))); } const a = q[3] / 255; if (a > 0) { o[i] = q[0] / a; o[i + 1] = q[1] / a; o[i + 2] = q[2] / a; } o[i + 3] = q[3]; }
  g.putImageData(im, 0, 0); return c;
}
/** Draws an emoji in the middle of a square, its longer side as long as asked. */
export function drawEmoji(g: G, k: string, cx: number, cy: number, side: number) {
  const m = master(k), z = side / (Math.max(m.w, m.h) - 4); if (SHAPES || z <= 1) { write(g, k, OWN * z, cx - (m.x + m.w / 2) * z, cy - (m.y + m.h / 2) * z); return; }
  let i = 0; while (i < 2 && z > 2 ** i * 1.15) { i++; m.big[i] ||= twice(m.big[i - 1]); } g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(m.big[i], cx - m.w * z / 2, cy - m.h * z / 2, m.w * z, m.h * z);
}
let tg: G | null = null; const can = new Map<string, boolean>();
/** Whether this device has a picture for an emoji. One it does not know becomes a box without colour, or falls apart into two. */
export function has(k: string) { let v = can.get(k); if (v == null) { tg ||= Object.assign(canvas(40, 40), {}).getContext('2d', { willReadFrequently: true })!; tg.clearRect(0, 0, 40, 40); write(tg, k, 24, 2, 28); const d = tg.getImageData(0, 0, 40, 40).data; let col = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 100 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 24) col++; v = col > 6 && tg.measureText(k).width < tg.measureText('😀').width * 1.4; can.set(k, v); } return v; }
/** The same emoji in a skin tone, 1 to 5. */
export const toned = (k: string, t: number) => t ? k.replace(/(\p{Emoji_Modifier_Base})\ufe0f?/gu, (_, b) => b + String.fromCodePoint(0x1f3fa + t)) : k;
