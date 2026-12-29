import { clamp, type TextItem } from '../model';
import { font } from '../data/titles';

type C2 = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;
const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new (Intl as any).Segmenter(undefined, { granularity: 'grapheme' }) : null;
const letters = (s: string): string[] => seg ? [...seg.segment(s)].map((x: any) => x.segment) : [...s];
interface Unit { s: string; x: number; w: number; word: number; line: number; n: number }
interface Block { units: Unit[]; font: string; px: number; y: number[]; w: number; h: number; lines: { w: number; y: number }[]; words: number; sub: boolean }
const out3 = (x: number) => 1 - Math.pow(1 - x, 3), out5 = (x: number) => 1 - Math.pow(1 - x, 5);
const back = (x: number) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);

export const cssFont = (px: number, css: string, w: number) => `${w} ${px}px ${css},"Instrument Sans Variable",system-ui,sans-serif`;

function layout(g: C2, text: string, fnt: string, px: number, spacing: number, maxW: number, split: boolean, sub: boolean, lh: number): Block {
  g.font = fnt; const sp = spacing * px; const lines: string[][] = [];
  const width = (s: string) => RTL.test(s) ? g.measureText(s).width : g.measureText(s).width + sp * letters(s).length;
  const space = g.measureText(' ').width + sp;
  for (const para of text.split('\n')) { let cur: string[] = [], w = 0; for (const word of para.split(/\s+/).filter(Boolean)) { const ww = width(word); if (cur.length && w + space + ww > maxW) { lines.push(cur); cur = []; w = 0; } w += (cur.length ? space : 0) + ww; cur.push(word); } lines.push(cur); }
  const units: Unit[] = []; const ls: Block['lines'] = []; let W = 0, wi = 0, n = 0;
  lines.forEach((words, li) => {
    const full = words.join(' '), anyR = RTL.test(full), pure = words.every(w => RTL.test(w) || !/[A-Za-z]/.test(w));
    if (anyR && !pure) { const w = g.measureText(full).width; units.push({ s: full, x: 0, w, word: wi++, line: li, n: n++ }); ls.push({ w, y: li * px * lh }); W = Math.max(W, w); return; }
    const total = words.reduce((a, w, i) => a + width(w) + (i ? space : 0), 0) - (anyR ? 0 : sp); let x = anyR ? total : 0;
    for (const w of words) {
      const ww = width(w);
      if (anyR) { x -= ww; units.push({ s: w, x, w: ww, word: wi, line: li, n: n++ }); x -= space; }
      else { if (split || sp) { let pre = ''; letters(w).forEach((ch, i) => { const at = g.measureText(pre).width + sp * i; pre += ch; units.push({ s: ch, x: x + at, w: g.measureText(ch).width, word: wi, line: li, n: n++ }); }); } else units.push({ s: w, x, w: ww, word: wi, line: li, n: n++ }); x += ww + space; }
      wi++;
    }
    ls.push({ w: total, y: li * px * lh }); W = Math.max(W, total);
  });
  return { units, font: fnt, px, y: [], w: W, h: lines.length * px * lh, lines: ls, words: wi, sub };
}

export const animTimes = (i: { dur: number; animIn: string; animOut: string; text: string }) => ({ din: i.animIn === 'none' ? 0 : Math.min(i.animIn === 'type' ? Math.max(.6, i.text.length * .06) : 1.25, i.dur * .45), dout: i.animOut === 'none' ? 0 : Math.min(.6, i.dur * .3) });

/** Draws a title at local time t. Returns the drawn size, or null when nothing shows. */
export function drawText(cv: HTMLCanvasElement, it: TextItem, t: number, W: number, H: number): { w: number; h: number } | null {
  const g = cv.getContext('2d')!; const f = font(it.font), base = Math.min(W, H); let px = it.size * base * it.scale; const text = it.caps ? it.text.toUpperCase() : it.text;
  const split = ['letters', 'track', 'type'].includes(it.animIn) || it.animOut === 'letters'; const maxW = W * .9;
  let m = layout(g, text, cssFont(px, f.css, f.weight), px, it.spacing, maxW, split, false, it.font === 'Anton' ? 1.12 : 1.18);
  if (m.w > maxW) { px *= maxW / m.w * .99; m = layout(g, text, cssFont(px, f.css, f.weight), px, it.spacing, maxW, split, false, 1.18); }
  const spx = Math.max(base * .022, px * (it.font === 'Josefin Sans' ? .62 : .3)); const s = it.sub ? layout(g, it.sub, cssFont(spx, f.sub, f.subW), spx, RTL.test(it.sub) ? 0 : .14, maxW, false, true, 1.35) : null;
  const gap = s ? px * (it.rule ? .5 : .16) : 0, pad = Math.ceil(px * .55 + 8), bw = Math.max(m.w, s ? s.w : 0), w = Math.ceil(bw + pad * 2), h = Math.ceil(m.h + gap + (s ? s.h : 0) + pad * 2);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); }
  const { din, dout } = animTimes({ ...it, text }); const a = din ? clamp(t / din, 0, 1) : 1, b = dout ? clamp((it.dur - t) / dout, 0, 1) : 1; const alignX = (lw: number) => it.align === 'left' ? 0 : it.align === 'right' ? bw - lw : (bw - lw) / 2;
  g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.direction = 'ltr'; g.lineJoin = 'round';
  if (it.look === 'box') { const k = Math.min(out3(a), b); g.globalAlpha = .82 * k; g.fillStyle = it.accent; const r = px * .28, x0 = pad + alignX(bw) - px * .45, y0 = pad - px * .12; g.beginPath(); g.roundRect(x0, y0, bw + px * .9, h - pad * 2 + px * .3, r); g.fill(); g.globalAlpha = 1; }
  const wipe = (k: number, inv: boolean, draw: () => void) => { if (k >= 1) return draw(); draw(); g.globalCompositeOperation = 'destination-in'; const r2l = RTL.test(text) !== inv, x = r2l ? w - k * (w + px) : k * (w + px) - px; const gr = g.createLinearGradient(x, 0, x + px, 0); gr.addColorStop(0, r2l ? 'rgba(0,0,0,0)' : '#000'); gr.addColorStop(1, r2l ? '#000' : 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; };
  const block = (m: Block, top: number, delay: number) => {
    g.font = m.font; const N = m.units.length, cnt = Math.max(1, N - 1);
    for (const u of m.units) {
      const lx = pad + alignX(m.lines[u.line].w), y = top + m.lines[u.line].y + m.px * .93; let x = lx + u.x, dy = 0, al = 1, sc = 1;
      const kind = m.sub ? (it.animIn === 'none' ? 'none' : 'fade') : it.animIn; const A = m.sub ? clamp((a - delay) / (1 - delay), 0, 1) : a;
      const casc = (i: number, n: number, sp: number) => clamp(A * (1 + sp) - (n > 1 ? i / (n - 1) : 0) * sp, 0, 1);
      switch (kind) {
        case 'fade': al = out3(A); break;
        case 'rise': { const k = casc(u.word, m.words, .8); al = out3(k); dy = (1 - out5(k)) * m.px * .75; break; }
        case 'letters': { const k = casc(u.n, N, 1.4); al = k; dy = (1 - out3(k)) * m.px * .35; break; }
        case 'type': al = A * (cnt + 1) >= u.n + .001 || A >= 1 ? 1 : 0; break;
        case 'track': { const k = out5(A); al = out3(A); x += (u.x + u.w / 2 - m.lines[u.line].w / 2) * -(1 - k) * .16; break; }
        case 'focus': al = out3(A); sc = 1 + (1 - out5(A)) * .22; break;
        case 'pop': { const k = casc(u.word, m.words, .6); al = clamp(k * 4, 0, 1); sc = k ? Math.max(0, back(k)) : 0; break; }
        case 'slide': { const k = out5(casc(u.word, m.words, .4)); al = k; x -= (1 - k) * m.px * 1.4; break; }
      }
      if (b < 1) switch (it.animOut) {
        case 'fade': al *= b; break; case 'drop': al *= b; dy += (1 - b) * (1 - b) * m.px * .6; break; case 'focus': al *= b; sc *= 1 + (1 - b) * .1; break;
        case 'letters': al *= clamp(b * 2.2 - (1 - u.n / cnt) * 1.2, 0, 1); break;
      }
      if (al <= .003 || sc <= .003) continue; g.globalAlpha = al; g.save();
      if (sc !== 1) { const cx = kind === 'pop' ? x + u.w / 2 : w / 2, cy = kind === 'pop' ? y - m.px * .3 : h / 2; g.translate(cx, cy); g.scale(sc, sc); g.translate(-cx, -cy); }
      const yy = y + dy; g.direction = RTL.test(u.s) ? 'rtl' : 'ltr';
      if (it.look === 'shadow') { g.shadowColor = 'rgba(12,6,16,.55)'; g.shadowBlur = m.px * .22; g.shadowOffsetY = m.px * .03; }
      if (it.look === 'glow') { g.shadowColor = it.accent; g.fillStyle = it.accent; g.shadowBlur = m.px * .5; g.fillText(u.s, x, yy); g.shadowBlur = m.px * .2; g.fillText(u.s, x, yy); }
      if (it.look === 'outline' && !m.sub) { g.strokeStyle = it.color; g.lineWidth = Math.max(1.5, m.px * .028); g.strokeText(u.s, x, yy); } else { g.fillStyle = it.color; g.fillText(u.s, x, yy); }
      g.restore();
    }
    g.globalAlpha = 1;
  };
  const all = () => {
    block(m, pad, 0);
    if (s) {
      if (it.rule) { const k = out5(clamp(a * 1.3 - .3, 0, 1)) * Math.min(1, b * 1.4), L = Math.min(m.w * .5, px * 1.6) * k, y = pad + m.h + gap * .42, x = it.align === 'left' ? pad : it.align === 'right' ? pad + bw - L : pad + (bw - L) / 2; g.globalAlpha = .85 * b; g.fillStyle = it.color; g.fillRect(x, y, L, Math.max(1, base * .0016)); g.globalAlpha = 1; }
      block(s, pad + m.h + gap, .35);
    }
  };
  if (it.animIn === 'wipe' && a < 1) wipe(1 - Math.pow(1 - a, 2), false, all); else if (it.animOut === 'wipe' && b < 1) wipe(b, true, all); else all();
  return { w, h };
}
export const isStill = (it: TextItem, t: number) => { const { din, dout } = animTimes(it); return t >= din && t <= it.dur - dout; };

export function drawGlyph(cv: HTMLCanvasElement, s: string, px: number) { const w = Math.ceil(px * 1.4); cv.width = cv.height = w; const g = cv.getContext('2d')!; g.font = `${px}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, w / 2, w / 2 + px * .06); return { w, h: w }; }
