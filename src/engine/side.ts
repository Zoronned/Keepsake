import { Renderer } from './gl'; import { Pool } from './pool';
/** One small drawing engine for previews, covers and swatches. It is made once and kept, because making one takes long enough to feel. */
let r: Renderer | null = null, chain: Promise<unknown> = Promise.resolve();
const engine = () => { if (!r || r.lost) { r = new Renderer(document.createElement('canvas')); r.size(16, 16); r.warm(); } return r; };
export function side<T>(w: number, h: number, edge: number, f: (r: Renderer, pool: Pool) => Promise<T>): Promise<T> {
  const go = async () => { const e = engine(); e.size(w, h); const pool = new Pool(e, edge); try { return await f(e, pool); } finally { pool.clear(); } };
  const p = chain.then(go, go); chain = p.catch(() => { }); return p;
}
/** Makes it ready while nothing else is going on. */
export const sideSoon = () => { const f = () => { try { engine(); } catch { } }; 'requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 1200); };
