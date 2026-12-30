/** Goes up whenever letters may look different, so that drawings made before are made again. */
export let fontsVersion = 0; const heard = new Set<() => void>(), asked = new Map<string, Promise<unknown>>();
export const fontsReady = () => { fontsVersion++; heard.forEach(f => f()); }; export const onFonts = (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; };
/** A canvas does not wait for a font. The many fonts beyond the first ones are loaded when something is written in them, and then drawn again. */
export function ask(id: string, weight: number, css: string) { if (asked.has(id) || !globalThis.document?.fonts) return; const f = `${weight} 20px ${css}`; if (document.fonts.check(f, 'Aa1أب')) { asked.set(id, Promise.resolve()); return; } const j: Promise<unknown> = document.fonts.load(f, 'Aa1أب').then(() => fontsReady(), () => { asked.delete(id); }); asked.set(id, j); }
/** Waits until every font asked for so far is there. */
export const fontsSettled = () => Promise.all(asked.values());
