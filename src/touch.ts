/** Phones only make a click from the first finger. This lets a second finger press buttons while the first one is busy, for example sliding the timeline. */
export function manyFingers() {
  const down = new Map<number, { el: HTMLElement; x: number; y: number }>(); let made: HTMLElement | null = null, at = 0;
  const find = (t: EventTarget | null) => { const el = (t as HTMLElement)?.closest?.<HTMLElement>('button,label,summary,a,[role=button]'); return el && !(el as HTMLButtonElement).disabled && !el.closest('.selbox') ? el : null; };
  window.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || e.isPrimary) return; const el = find(e.target); if (el) down.set(e.pointerId, { el, x: e.clientX, y: e.clientY }); }, { capture: true, passive: true });
  window.addEventListener('pointerup', e => { const d = down.get(e.pointerId); if (!d) return; down.delete(e.pointerId); if (!d.el.isConnected || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14 || find(document.elementFromPoint(e.clientX, e.clientY)) !== d.el) return; made = d.el; at = performance.now(); d.el.click(); }, { capture: true });
  window.addEventListener('pointercancel', e => { down.delete(e.pointerId); }, { capture: true });
  window.addEventListener('click', e => { if (e.isTrusted && made && performance.now() - at < 450 && made.contains(e.target as Node)) { e.stopPropagation(); e.preventDefault(); made = null; } }, { capture: true }); // in case the browser makes one as well
}
