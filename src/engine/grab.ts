/** Takes finished pictures off the graphics chip in the encoder's own colour format. That is about a third of the data, and the copy runs while the next picture is being drawn. */
const VS = `#version 300 es
void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const FS = `#version 300 es
precision highp float; precision highp int; uniform sampler2D a; uniform ivec2 S; out vec4 o;
vec3 at(int x,int y){ return texelFetch(a,ivec2(min(x,S.x-1),max(S.y-1-y,0)),0).rgb; }
float Y(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
void main(){ ivec2 f=ivec2(gl_FragCoord.xy); int x=f.x*4;
  if(f.y<S.y){ o=(16.+219.*vec4(Y(at(x,f.y)),Y(at(x+1,f.y)),Y(at(x+2,f.y)),Y(at(x+3,f.y))))/255.; return; }
  int y=(f.y-S.y)*2; vec4 r; for(int i=0;i<2;i++){ int q=x+i*2; vec3 c=(at(q,y)+at(q+1,y)+at(q,y+1)+at(q+1,y+1))*.25; float l=Y(c); vec2 k=(128.+224.*vec2((c.b-l)/1.8556,(c.r-l)/1.5748))/255.; if(i==0) r.xy=k; else r.zw=k; } o=r;
}`;
export class Grab {
  private p: WebGLProgram; private tex: WebGLTexture; private out: WebGLTexture; private fb: WebGLFramebuffer; private vao: WebGLVertexArrayObject; private ring: { b: WebGLBuffer; t: number; d: number; s: WebGLSync | null }[] = []; private free: WebGLBuffer[] = []; private mem: Uint8Array; private uA: WebGLUniformLocation | null; private uS: WebGLUniformLocation | null;
  static fits = (w: number) => w % 4 === 0;
  constructor(private gl: WebGL2RenderingContext, private W: number, private H: number) {
    const sh = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); return x; }; const p = this.p = gl.createProgram()!; gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Copy program failed ' + gl.getProgramInfoLog(p) + gl.getAttachedShaders(p)?.map(s => gl.getShaderInfoLog(s)).join()); this.uA = gl.getUniformLocation(p, 'a'); this.uS = gl.getUniformLocation(p, 'S');
    const mk = (w: number, h: number, f: number) => { const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; }; this.tex = mk(W, H, gl.RGB8); this.out = mk(W / 4, H * 1.5, gl.RGBA8); this.fb = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.out, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Copy target failed');
    this.vao = gl.createVertexArray()!; this.mem = new Uint8Array(W * H * 1.5); for (let i = 0; i < 3; i++) { const b = gl.createBuffer()!; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, this.mem.length, gl.STREAM_READ); this.free.push(b); } gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** Call straight after drawing. Gives back an earlier picture once there is one ready. */
  put(t: number, d: number): VideoFrame | null {
    const { gl, W, H } = this, old = this.free.length ? null : this.take(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, W / 4, H * 1.5); gl.disable(gl.BLEND); gl.useProgram(this.p); gl.bindVertexArray(this.vao); gl.uniform1i(this.uA, 0); gl.uniform2i(this.uS, W, H); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const b = this.free.pop()!; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.readPixels(0, 0, W / 4, H * 1.5, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.ring.push({ b, t, d, s: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) }); gl.flush(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null); return old;
  }
  take(): VideoFrame | null {
    const q = this.ring.shift(); if (!q) return null; const { gl, W, H } = this; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, q.b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.mem); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); if (q.s) gl.deleteSync(q.s); this.free.push(q.b);
    return new VideoFrame(this.mem, { format: 'NV12', codedWidth: W, codedHeight: H, timestamp: Math.round(q.t * 1e6), duration: Math.round(q.d * 1e6), layout: [{ offset: 0, stride: W }, { offset: W * H, stride: W }], colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } });
  }
}
