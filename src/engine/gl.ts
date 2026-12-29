import { VS, COPY, QUAD, BLUR, GRADE, TRANSITION } from './shaders';
import { look, FX, TRANS_ORDER } from '../data/looks';
import { clamp, lerp, keyed, type Clip, type Adjust } from '../model';

export interface Src { tex: WebGLTexture; w: number; h: number; rot: number; key: string; ver: number; fx?: number; fy?: number; mip?: boolean; next?: WebGLTexture; mix?: number } // w,h after rotation
interface Fbo { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number }
interface Prog { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
const TR = TRANS_ORDER;
const ADJ: (keyof Adjust)[] = ['exposure', 'contrast', 'saturation', 'warmth', 'tint', 'highlights', 'shadows', 'fade', 'sharpen', 'vignette', 'grain'];
const hex = (h: string) => { const n = parseInt(h.slice(1, 7), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const seedOf = (id: string) => { let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997; return h / 10; };

/** Cells of a collage, as fractions of the frame: x, y, w, h. */
export function cells(layout: string, n: number, wide: boolean): number[][] {
  const row = (k: number) => Array.from({ length: k }, (_, i) => [i / k, 0, 1 / k, 1]);
  const col = (k: number) => Array.from({ length: k }, (_, i) => [0, i / k, 1, 1 / k]);
  if (layout === 'row') return row(n); if (layout === 'col') return col(n);
  if (n === 2) return wide ? row(2) : col(2);
  if (n === 3) return layout === 'hero' ? (wide ? [[0, 0, .6, 1], [.6, 0, .4, .5], [.6, .5, .4, .5]] : [[0, 0, 1, .6], [0, .6, .5, .4], [.5, .6, .5, .4]]) : wide ? row(3) : col(3);
  if (n === 4) return [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]];
  return [[0, 0, 1, 1]];
}

export class Renderer {
  gl!: WebGL2RenderingContext; W = 0; H = 0; gen = 0; lost = false;
  private progs: Record<string, Prog> = {}; private pool: Fbo[] = []; private used = 0;
  private blurs = new Map<string, { f: Fbo; ver: number; at: number }>(); private tick = 0; private vao!: WebGLVertexArrayObject;
  onrestore?: () => void;
  constructor(public canvas: HTMLCanvasElement | OffscreenCanvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance', desynchronized: false }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('This browser cannot draw video. Please update it and try again.');
    this.gl = gl;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.init(); this.onrestore?.(); });
    this.init();
  }
  private init() {
    const gl = this.gl; this.gen++; this.pool = []; this.blurs.clear(); this.progs = {}; this.pend.clear(); this.hot.clear(); this.want = []; this.spare = null; this.white = null; this.par = gl.getExtension('KHR_parallel_shader_compile');
    this.vao = gl.createVertexArray()!; gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }
  private pend = new Map<string, WebGLProgram>(); private hot = new Set<string>(); private par: any;
  /** Starts compiling one effect without waiting. Each effect and transition is its own small program, so phones never run code they do not need. */
  private begin1(key: string) {
    if (this.progs[key] || this.pend.has(key)) return; const gl = this.gl, [name, v = '0', x = ''] = key.split(':'); const src = { copy: COPY, quad: QUAD, blur: BLUR, grade: GRADE, trans: TRANSITION }[name]!.replaceAll('KIND', v).replaceAll('MIX', x ? 'true' : 'false');
    const mk = (type: number, s: string) => { const h = gl.createShader(type)!; gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); gl.deleteShader(h); return h; };
    const p = gl.createProgram()!; mk(gl.VERTEX_SHADER, VS); mk(gl.FRAGMENT_SHADER, src); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); this.pend.set(key, p);
  }
  private done1(key: string) { const p = this.pend.get(key); return !p || !this.par || this.gl.getProgramParameter(p, this.par.COMPLETION_STATUS_KHR) === true; }
  private prog(key: string): Prog {
    if (this.progs[key]) return this.progs[key]; const gl = this.gl; this.begin1(key); const p = this.pend.get(key)!; this.pend.delete(key);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(key + ': ' + gl.getProgramInfoLog(p) + (gl.getAttachedShaders(p) || []).map(s => gl.getShaderInfoLog(s)).join(' '));
    const u: Prog['u'] = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i)!; const nm = a.name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, a.name); }
    return this.progs[key] = { p, u };
  }
  static key(c: Clip) { return `grade:${Math.max(0, FX.findIndex(f => f.id === c.fx))}${c.mix ? ':m' : ''}`; }
  static tkey(id: string) { return `trans:${Math.max(0, TR.indexOf(id))}`; }
  private want: string[] = [];
  /** Everything a film needs, so nothing has to be compiled while it plays. */
  need(clips: Clip[]) { const w = new Set(['copy', 'quad', 'blur']); clips.forEach((c, i) => { w.add(Renderer.key(c)); if (i && c.trans !== 'none') w.add(Renderer.tkey(c.trans)); }); this.want = [...w].filter(k => !this.hot.has(k)); this.want.slice(0, 40).forEach(k => this.begin1(k)); }
  /** Finishes at most one waiting program. Drivers complete the work only when a program draws, so it draws one pixel. Returns true when the picture must be drawn again. */
  warmOne(wait = false): boolean {
    const i = this.want.findIndex(k => wait || this.done1(k)); if (i < 0) return false; const k = this.want.splice(i, 1)[0]; this.heat(k); return true;
  }
  get cold() { return this.want.length; }
  private spare: Fbo | null = null;
  private heat(k: string) {
    if (this.hot.has(k)) return; this.hot.add(k); const gl = this.gl, p = this.prog(k), f = this.spare ||= this.fbo(4, 4); gl.useProgram(p.p); this.white ||= this.upload(null, new ImageData(new Uint8ClampedArray([255, 255, 255, 255]), 1, 1)); for (let i = 0; i < 2; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.white); } if (p.u.b) gl.uniform1i(p.u.b, 1);
    gl.viewport(0, 0, 1, 1); for (const t of [f.fb, null]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t); for (const on of k === 'quad' || k === 'copy' ? [false, true] : [false]) { on ? gl.enable(gl.BLEND) : gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } } gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0);
  }
  warm() { for (const k of ['copy', 'quad', 'blur', 'grade:0']) this.begin1(k); for (const k of ['copy', 'quad', 'blur', 'grade:0']) this.heat(k); }
  size(w: number, h: number) { if (this.W === w && this.H === h) return; this.W = w; this.H = h; this.canvas.width = w; this.canvas.height = h; this.pool.forEach(f => this.free(f)); this.pool = []; }
  private free(f: Fbo) { this.gl.deleteTexture(f.tex); this.gl.deleteFramebuffer(f.fb); }
  private fbo(w: number, h: number): Fbo {
    const gl = this.gl, tex = gl.createTexture()!, fb = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); this.params();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return { tex, fb, w, h };
  }
  private params(min?: number) { const gl = this.gl; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min ?? gl.LINEAR); }
  private take() { if (!this.pool[this.used]) this.pool[this.used] = this.fbo(this.W, this.H); return this.pool[this.used++]; }
  upload(tex: WebGLTexture | null, src: TexImageSource, mip = false) {
    const gl = this.gl; const t = tex || gl.createTexture()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D); if (!tex) this.params(mip ? gl.LINEAR_MIPMAP_LINEAR : undefined); return t;
  }
  drop(tex: WebGLTexture) { this.gl.deleteTexture(tex); }
  private use(name: string, target: Fbo | null, rect?: number[], rot = 0, pad = 0) {
    const gl = this.gl, g = this.prog(name), w = target ? target.w : this.W, h = target ? target.h : this.H;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null); gl.viewport(0, 0, w, h); gl.useProgram(g.p);
    gl.uniform2f(g.u.uRes, w, h); gl.uniform1f(g.u.uDown, target ? 1 : 0); gl.uniform4fv(g.u.uRect, rect || [w / 2, h / 2, w, h]); gl.uniform1f(g.u.uRot, rot); gl.uniform1f(g.u.uPad, pad); return g;
  }
  private bind(g: Prog, name: string, unit: number, tex: WebGLTexture) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(g.u[name], unit); }
  private go() { this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4); }

  /** Draws a source into a cell. rect is centre and size in pixels; img describes the picture inside it. */
  quad(target: Fbo | null, src: { tex: WebGLTexture; rot?: number }, rect: number[], img: { w: number; h: number; x: number; y: number; rot?: number; flip?: boolean }, o: { rot?: number; rad?: number; border?: number; borderCol?: number[]; shadow?: number; alpha?: number; edge?: boolean; pre?: boolean; fill?: number[]; blend?: boolean; mode?: string; key?: number[]; soft?: number } = {}) {
    const gl = this.gl, pad = (o.shadow || 0) * 1.4 + (o.edge ? 1 : 0); const g = this.use('quad', target, rect, o.rot || 0, pad);
    // local px -> uv
    const c = Math.cos(-(img.rot || 0)), s = Math.sin(-(img.rot || 0)), fx = img.flip ? -1 : 1;
    let a = c / img.w * fx, b = -s / img.w * fx, tx = .5 - (c * img.x - s * img.y) / img.w * fx, d = s / img.h, e = c / img.h, ty = .5 - (s * img.x + c * img.y) / img.h;
    const r = ((src.rot || 0) % 360 + 360) % 360; // stored rotation: turn display uv back into texture uv
    if (r === 90) [a, b, tx, d, e, ty] = [d, e, ty, -a, -b, 1 - tx]; else if (r === 180) [a, b, tx, d, e, ty] = [-a, -b, 1 - tx, -d, -e, 1 - ty]; else if (r === 270) [a, b, tx, d, e, ty] = [-d, -e, 1 - ty, a, b, tx];
    gl.uniformMatrix3fv(g.u.uM, false, [a, d, 0, b, e, 0, tx, ty, 1]);
    gl.uniform2f(g.u.uHalf, rect[2] / 2, rect[3] / 2); gl.uniform1f(g.u.uRad, o.rad || 0); gl.uniform1f(g.u.uBorder, o.border || 0); gl.uniform1f(g.u.uShadow, o.shadow || 0); gl.uniform1f(g.u.uAlpha, o.alpha ?? 1); gl.uniform1f(g.u.uEdge, o.edge ? 1 : 0); gl.uniform1f(g.u.uPre, o.pre === false ? 0 : 1);
    gl.uniform4fv(g.u.uBorderCol, o.borderCol || [.985, .975, .955, 1]); gl.uniform4fv(g.u.uFill, o.fill || [0, 0, 0, 0]); this.bind(g, 'a', 0, src.tex);
    gl.uniform4fv(g.u.uKey, o.key || [0, 0, 0, 0]); gl.uniform1f(g.u.uSoft, o.soft || 0);
    if (o.blend !== false) gl.enable(gl.BLEND); const m = o.mode && o.mode !== 'normal' ? o.mode : ''; if (m === 'screen') gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); else if (m === 'multiply') gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA); else if (m === 'add') gl.blendFunc(gl.ONE, gl.ONE); this.go(); if (m) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND);
  }
  private blurOf(key: string, ver: number, draw: (f: Fbo) => void, w: number): Fbo {
    let e = this.blurs.get(key); const h = Math.max(8, Math.round(w * this.H / this.W));
    if (e && (e.f.w !== w || e.f.h !== h)) { this.free(e.f); e = undefined; }
    if (!e) { if (this.blurs.size > 7) { const old = [...this.blurs].sort((a, b) => a[1].at - b[1].at)[0]; this.free(old[1].f); this.blurs.delete(old[0]); } e = { f: this.fbo(w, h), ver: -1, at: 0 }; this.blurs.set(key, e); }
    e.at = ++this.tick;
    if (e.ver !== ver) {
      e.ver = ver; draw(e.f); const tmpKey = '~' + w + 'x' + h; let t = this.blurs.get(tmpKey); if (!t) { t = { f: this.fbo(w, h), ver: 0, at: 0 }; this.blurs.set(tmpKey, t); } t.at = ++this.tick;
      for (const k of [1, 2.2]) { for (const [from, to, dx, dy] of [[e.f, t.f, k / w, 0], [t.f, e.f, 0, k / h]] as [Fbo, Fbo, number, number][]) { const g = this.use('blur', to); this.gl.uniform2f(g.u.d, dx, dy); this.bind(g, 'a', 0, from.tex); this.go(); } }
    }
    return e.f;
  }

  /** Camera position for a clip at progress p (0..1). */
  static move(c: Clip, p: number) {
    const e = lerp(p, p * p * (3 - 2 * p), .3), a = c.amt; let z = 1, x = 0, y = 0;
    switch (c.motion) {
      case 'in': z = 1 + .13 * a * e; break; case 'out': z = 1 + .13 * a * (1 - e); break;
      case 'left': z = 1 + .12 * a; x = .055 * a * (1 - 2 * e); break; case 'right': z = 1 + .12 * a; x = -.055 * a * (1 - 2 * e); break;
      case 'up': z = 1 + .12 * a; y = .055 * a * (1 - 2 * e); break; case 'down': z = 1 + .12 * a; y = -.055 * a * (1 - 2 * e); break;
      case 'drift': z = 1 + .06 * a + .06 * a * e; x = .025 * a * (1 - 2 * e); y = -.015 * a * (1 - 2 * e); break;
    }
    return { z, x, y };
  }
  private cell(target: Fbo, s: Src, c: Clip, rect: number[], p: number, o: Parameters<Renderer['quad']>[4] = {}, contain = false, user = true) {
    const [, , w, h] = rect, sa = s.w / s.h, m = Renderer.move(c, p), z = (user ? c.zoom : 1) * m.z * (user && c.zoom < 1 ? 1 : 1 + 5 / Math.max(200, Math.min(w, h)));
    let iw = contain ? Math.min(w, h * sa) : Math.max(w, h * sa); iw *= z; const ih = iw / sa;
    let x = 0, y = 0; const rot = user ? c.rot * Math.PI / 180 : 0;
    if (!contain) { const mx = Math.max(0, (iw - w) / 2 - 1.5), my = Math.max(0, (ih - h) / 2 - 1.5); x = clamp((.5 - (s.fx ?? .5)) * iw, -mx, mx); y = clamp((.5 - (s.fy ?? .5)) * ih, -my, my); }
    x += (user ? c.x * w : 0) + m.x * w; y += (user ? c.y * h : 0) + m.y * h;
    if (!contain && !rot) { const mx = Math.max(0, (iw - w) / 2 - 1.5), my = Math.max(0, (ih - h) / 2 - 1.5); if (z >= 1) { x = clamp(x, -mx, mx); y = clamp(y, -my, my); } }
    this.quad(target, s, rect, { w: iw, h: ih, x, y, rot, flip: user && c.flip }, o);
  }
  private backdrop(target: Fbo, c: Clip, s?: Src) {
    const gl = this.gl;
    if (s && (c.fit === 'blur' || c.fit === 'print')) {
      const b = this.blurOf('bg' + s.key, s.ver, f => { const sa = s.w / s.h, iw = Math.max(f.w, f.h * sa) * 1.15; this.quad(f, s, [f.w / 2, f.h / 2, f.w, f.h], { w: iw, h: iw / sa, x: 0, y: 0 }, { blend: false, fill: [0, 0, 0, 1] }); }, 112);
      const g = this.use('copy', target); this.bind(g, 'a', 0, b.tex); gl.uniform1f(g.u.k, c.fit === 'print' ? .62 : .7); this.go(); return;
    }
    const a = hex(c.bg), b = hex(c.bg2 || c.bg); gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
    if (!c.bg2) { gl.clearColor(a[0], a[1], a[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    gl.enable(gl.SCISSOR_TEST); const N = 48; // a gentle vertical gradient, drawn as bands and smoothed by the grade's dither
    for (let i = 0; i < N; i++) { const k = i / (N - 1), e = k * k * (3 - 2 * k); gl.scissor(0, Math.floor(i * target.h / N), target.w, Math.ceil(target.h / N) + 1); gl.clearColor(lerp(a[0], b[0], e), lerp(a[1], b[1], e), lerp(a[2], b[2], e), 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.disable(gl.SCISSOR_TEST);
  }
  /** Draws one clip, graded, into a frame. */
  clip(c0: Clip, srcs: (Src | null)[], lt: number, target: Fbo | null, plain = false): void {
    const c = keyed(c0, lt);
    const W = this.W, H = this.H, p = clamp(lt / c.dur, 0, 1), s0 = srcs.find(Boolean) || undefined; const raw = this.take(), gl = this.gl;
    this.backdrop(raw, c, s0 as Src);
    if (c.kind === 'collage') {
      const gap = Math.round(Math.min(W, H) * .012), cs = cells(c.layout || 'auto', srcs.length, W > H);
      cs.forEach((k, i) => {
        const s = srcs[i]; if (!s) return; const d = Math.min(.22, c.dur * .08) * i, q = clamp((lt - d) / Math.min(.9, c.dur * .35), 0, 1), e = 1 - Math.pow(1 - q, 4);
        const vert = k[3] >= 1, off = (1 - e) * (i % 2 ? 1 : -1);
        const l = k[0] === 0 ? 0 : gap / 2, r = k[0] + k[2] >= .999 ? 0 : gap / 2, t = k[1] === 0 ? 0 : gap / 2, b = k[1] + k[3] >= .999 ? 0 : gap / 2;
        const x0 = k[0] * W + l, x1 = (k[0] + k[2]) * W - r, y0 = k[1] * H + t, y1 = (k[1] + k[3]) * H - b;
        const mv = { ...c, motion: c.motion === 'none' ? 'none' : (i % 2 ? 'out' : 'in') } as Clip;
        this.cell(raw, s, mv, [(x0 + x1) / 2 + (vert ? 0 : off * W * .14), (y0 + y1) / 2 + (vert ? off * H * .1 : 0), x1 - x0, y1 - y0], p, { alpha: Math.min(1, q * 2.2) }, false, false);
      });
    } else if (s0) {
      if (c.fit === 'print') {
        const m = Renderer.move(c, p), sa = s0.w / s0.h, base = Math.min(W * .8, H * .84 * sa) * c.zoom * (1 + (m.z - 1) * .6), bw = Math.min(W, H) * .022; const enter = 1 - Math.pow(1 - clamp(lt / .9, 0, 1), 3);
        const tilt = (seedOf(c.id) % 2 - 1) * .022 * (1 - .5 * p);
        const rect = [W / 2 + (c.x + m.x * .5) * W, H / 2 + (c.y + m.y * .5) * H + (1 - enter) * H * .03, base + bw * 2, base / sa + bw * 2];
        this.quad(raw, s0, rect, { w: base, h: base / sa, x: 0, y: 0, flip: c.flip }, { rot: c.rot * Math.PI / 180 + tilt, border: bw, rad: bw * .18, shadow: Math.min(W, H) * .05, edge: true, fill: [.985, .975, .955, 1] });
      } else this.cell(raw, s0, c, [W / 2, H / 2, W, H], p, {}, c.fit !== 'fill'); if (s0.next && c.fit !== 'print') this.cell(raw, { ...s0, tex: s0.next, next: undefined }, c, [W / 2, H / 2, W, H], p, { alpha: s0.mix }, c.fit !== 'fill');
    }
    if (plain) { const g = this.use('copy', target); this.bind(g, 'a', 0, raw.tex); gl.uniform1f(g.u.k, 1); this.go(); return; }
    let soft: WebGLTexture = raw.tex;
    if (c.fx === 'dreamy') soft = this.blurOf('fx' + (target ? 'x' : 'y'), ++this.tick, f => { const g = this.use('copy', f); this.bind(g, 'a', 0, raw.tex); gl.uniform1f(g.u.k, 1); this.go(); }, 224).tex;
    const g = this.use(Renderer.key(c), target), L = look(c.look), la = L.id === 'none' ? 0 : c.lookAmt;
    this.bind(g, 'a', 0, raw.tex); this.bind(g, 'b', 1, soft);
    const A = ADJ.map(k => c.adj[k]); A[9] += (L.vig || 0) * la; A[10] += (L.grain || 0) * la;
    gl.uniform1fv(g.u.uA, A); gl.uniform1fv(g.u.uL, [la, L.exp || 0, L.con || 0, L.sat || 0, L.warm || 0, L.tint || 0, L.fade || 0, L.bw || 0]); gl.uniform3fv(g.u.uSh, L.sh || [0, 0, 0]); gl.uniform3fv(g.u.uHi, L.hi || [0, 0, 0]);
    if (c.mix) gl.uniform3fv(g.u.uC, c.mix.flat()); gl.uniform1f(g.u.fa, c.fxAmt); gl.uniform1f(g.u.t, lt + 3); gl.uniform1f(g.u.p, p); gl.uniform1f(g.u.seed, seedOf(c.id)); this.go();
  }
  begin() { this.used = 0; const gl = this.gl; gl.bindVertexArray(this.vao); gl.disable(gl.BLEND); }
  layer() { return this.take(); }
  transition(a: Fbo, b: Fbo, id: string, p: number, seed: string) {
    const gl = this.gl, g = this.use(Renderer.tkey(id), null); this.bind(g, 'a', 0, a.tex); this.bind(g, 'b', 1, b.tex); gl.uniform1f(g.u.p, clamp(p, 0, 1)); gl.uniform1f(g.u.seed, seedOf(seed)); this.go();
  }
  /** Keeps two pictures for transition previews. */
  hold(draw: (f: Fbo) => void): Fbo { this.begin(); const f = this.fbo(this.W, this.H); draw(f); return f; }
  release(f: Fbo) { this.free(f); }
  prepare(id: string) { return this.ready(Renderer.tkey(id)); }
  /** Gets a program ready without holding anything up. Ask again until it says yes. */
  ready(k: string) { if (this.progs[k]) return true; this.begin1(k); if (!this.done1(k)) return false; this.prog(k); return true; }
  black(k = 0) { const gl = this.gl; if (!this.W) return; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(k, k, k, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
  bars(amount: number) {
    if (amount <= 0) return; const gl = this.gl, W = this.W, H = this.H, h = Math.round(W > H ? (H - W / 2.35) / 2 * amount : H * .06 * amount); if (h < 1) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 1); gl.scissor(0, 0, W, h); gl.clear(gl.COLOR_BUFFER_BIT); gl.scissor(0, H - h, W, h); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
  }
  fade(k: number) { // darken the whole frame, for the opening and the ending
    if (k >= 1) return; const gl = this.gl; gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_ALPHA); const g = this.use('copy', null); this.white ||= this.upload(null, new ImageData(new Uint8ClampedArray([255, 255, 255, 255]), 1, 1)); this.bind(g, 'a', 0, this.white); gl.uniform1f(g.u.k, clamp(k, 0, 1)); this.go(); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND);
  }
  private white: WebGLTexture | null = null;
}
