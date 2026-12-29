/** Places and weather. Finding a place works offline, from a list of cities inside the app. Weather needs a connection, and only a rounded position is sent. */
export interface City { n: string; cc: string; la: number; lo: number; ar?: string }
let list: Promise<City[]> | null = null;
export const cities = () => list ||= fetch(new URL('places.txt', new URL('./', location.href))).then(r => { if (!r.ok) throw new Error('places'); return r.text(); }).then(t => t.split('\n').map(l => { const [n, cc, la, lo, ar] = l.split('|'); return { n, cc, la: +la / 100, lo: +lo / 100, ar }; })).catch(e => { list = null; throw e; });
export const country = (cc: string, lang = 'en') => { try { return new Intl.DisplayNames([lang], { type: 'region' }).of(cc) || cc; } catch { return cc; } };
const km = (a: number, b: number, c: number, d: number) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
export async function near(la: number, lo: number, n = 5) { const L = await cities(); return L.map((c, i) => ({ c, d: Math.abs(c.la - la) > 2 ? 1e9 : km(la, lo, c.la, c.lo) + i / 9000 })).sort((a, b) => a.d - b.d).slice(0, n).filter(x => x.d < 200).map(x => x.c); }
const flat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0652’‘'`ʿʾ-]/g, '').replace(/[أإآ]/g, 'ا').toLowerCase().trim();
export async function find(q: string, n = 6) { const L = await cities(), f = flat(q); if (!f) return []; const a: City[] = [], b: City[] = []; for (const c of L) { const x = flat(c.n); if (x.startsWith(f) || c.ar && flat(c.ar).includes(f)) a.push(c); else if (b.length < n && x.includes(f)) b.push(c); if (a.length >= n) break; } return [...a, ...b].slice(0, n); }
export class Denied extends Error { }
export const here = () => new Promise<{ la: number; lo: number }>((res, rej) => { if (!navigator.geolocation) return rej(new Error('none')); navigator.geolocation.getCurrentPosition(p => res({ la: p.coords.latitude, lo: p.coords.longitude }), e => rej(e.code === 1 ? new Denied() : new Error('gps')), { enableHighAccuracy: false, timeout: 12000, maximumAge: 6e5 }); });

export type Sky = 'sun' | 'moon' | 'part' | 'partn' | 'cloud' | 'rain' | 'storm' | 'snow' | 'fog' | 'dust' | 'wind';
export const sky = (code: number, day: boolean): Sky => code <= 1 ? day ? 'sun' : 'moon' : code === 2 ? day ? 'part' : 'partn' : code === 3 ? 'cloud' : code <= 48 ? 'fog' : code <= 67 || (code >= 80 && code <= 82) ? 'rain' : code <= 77 || code === 85 || code === 86 ? 'snow' : 'storm';
/** Weather at a place and moment, from Open-Meteo. The position is rounded to about 10 km, and nothing else is sent. */
export async function weather(la: number, lo: number, at = Date.now()): Promise<{ temp: number; w: Sky }> {
  const now = Date.now(), age = now - at, q = `latitude=${la.toFixed(1)}&longitude=${lo.toFixed(1)}`, vars = 'temperature_2m,weather_code,is_day'; const get = async (u: string) => { const r = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(12000) }); if (!r.ok) throw new Error('weather ' + r.status); return r.json(); };
  if (age < 36e5) { const j = await get(`https://api.open-meteo.com/v1/forecast?${q}&current=${vars}`); return { temp: j.current.temperature_2m, w: sky(j.current.weather_code, !!j.current.is_day) }; }
  const h = new Date(Math.round(at / 36e5) * 36e5).toISOString(), d = h.slice(0, 10); const j = await get(age < 85 * 864e5 ? `https://api.open-meteo.com/v1/forecast?${q}&hourly=${vars}&start_date=${d}&end_date=${d}` : `https://archive-api.open-meteo.com/v1/archive?${q}&hourly=${vars}&start_date=${d}&end_date=${d}`);
  const i = Math.max(0, (j.hourly.time as string[]).indexOf(h.slice(0, 16))), t = j.hourly.temperature_2m[i]; if (t == null) throw new Error('no data'); return { temp: t, w: sky(j.hourly.weather_code[i], !!j.hourly.is_day[i]) };
}
