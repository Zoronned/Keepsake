// Moves what is being typed in above the keyboard, in one glide. Nothing is laid out again while the keyboard is open: the panel slides up as it is and the picture moves with it, so nothing can jump or flicker.
const TEXT = 'textarea,input:not([type]),input[type=text],input[type=search],input[type=number],input[type=email],input[type=url],[contenteditable=true]';
type Field = HTMLInputElement | HTMLTextAreaElement; const field = () => { const e = document.activeElement as Field | null; return e?.matches?.(TEXT) ? e : null; };
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
/** Gives a field the focus without letting Safari push the page: for that moment the field stands above the screen, so Safari finds nothing it has to bring into view. */
export function calm(f: Field | null) { if (!f || document.activeElement === f) return; if (!IOS) { f.focus({ preventScroll: true }); return; } const was = f.style.transform; f.style.transform = 'translateY(-2000px)'; f.focus({ preventScroll: true }); requestAnimationFrame(() => { f.style.transform = was; }); }

/** Where something stands when nothing is moved, from the top of the app. */
const rest = (e: HTMLElement) => { let y = 0; for (let n: HTMLElement | null = e; n; n = n.offsetParent as HTMLElement | null) { y += n.offsetTop; if (n !== e) y += n.clientTop; } for (let n = e.parentElement; n; n = n.parentElement) y -= n.scrollTop; return y; };
const GAP = 12;

export function watchKeyboard() {
  const vv = window.visualViewport, root = document.getElementById('root')!, html = document.documentElement; if (!vv) return;
  /** Height without a keyboard, for each width, and the height that the last keyboard left free. That one is kept for the next time the app is opened. */
  const whole = new Map<number, number>(), KEY = 'ks-keyboard'; let left: Record<string, number> = {}; try { left = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* not kept in a private window */ }
  let on: Field | null = null, seen = false, timer = 0, since = 0, last = '', moved: HTMLElement[] = [], grown: ResizeObserver | null = null, rolled: [HTMLElement, number] | null = null;
  const free = () => Math.round(vv.height), width = () => Math.round(innerWidth), full = () => whole.get(width()) || Math.max(innerHeight, root.offsetHeight);
  const measure = () => { if (!on && !field() && vv.scale < 1.05) whole.set(width(), Math.max(free(), innerHeight, root.offsetHeight)); };
  /** The first time ever, the size is a guess from the shape of the screen. It is corrected in the same glide. */
  const guess = () => left[width()] || (IOS ? Math.round(full() * (innerWidth > innerHeight ? .45 : Math.min(innerWidth, innerHeight) > 700 ? .66 : .55)) : 0);
  const shift = (e: HTMLElement, y: number, s = 1, origin = '') => { e.style.translate = y ? `0 ${-Math.round(y)}px` : '0 0'; e.style.scale = s === 1 ? '1' : s.toFixed(4); if (origin) e.style.transformOrigin = origin; if (!moved.includes(e)) moved.push(e); };
  function place(h: number, again = false) {
    const f = on!; if (!again && last === h + '') return; last = h + ''; html.classList.add('kb', 'kb-room'); html.style.setProperty('--free', h + 'px');
    const mover = f.closest<HTMLElement>('.panel,.sheet') || root, group = f.closest<HTMLElement>('.fact') || f;
    // What is typed in goes to the top of its panel, so the panel has to come up as little as possible.
    let y = rest(group); for (let e = f.parentElement; e && e !== mover.parentElement; e = e.parentElement) { const o = getComputedStyle(e).overflowY; if (o !== 'auto' && o !== 'scroll') continue; if (mover === root || e.scrollHeight <= e.clientHeight + 1) break; const was = e.scrollTop, to = Math.max(0, Math.min(e.scrollHeight - e.clientHeight, y - rest(e) + was - GAP)); if (rolled?.[0] !== e) rolled = [e, was]; if (Math.abs(to - was) > 2) e.scrollTo({ top: to, behavior: 'smooth' }); y += was - to; break; }
    const up = Math.max(0, Math.min(y + group.offsetHeight + GAP - h, y - 64)); moved.filter(e => e !== mover && !e.classList.contains('stage')).forEach(e => shift(e, 0)); shift(mover, up);
    // The picture goes to the middle of the room that is left above the panel, smaller only if it has to be.
    const stage = mover.closest('.editor')?.querySelector<HTMLElement>('.stage'), film = stage?.querySelector<HTMLElement>('.film-hold'); if (!stage || !film || !film.offsetHeight) return;
    const side = mover.getBoundingClientRect().left > stage.getBoundingClientRect().left + stage.offsetWidth * .5, a = (stage.closest('.editor')!.querySelector<HTMLElement>('.top')?.offsetHeight || 0) + 6, b = Math.min(h, side ? h : rest(mover) - up) - 10, sr = stage.getBoundingClientRect(), fr = film.getBoundingClientRect(), now = sr.height / stage.offsetHeight || 1, ft = rest(stage) + (fr.top - sr.top) / now, fh = fr.height / now; if (b - a < 60) return;
    if (ft >= a - 8 && ft + fh <= b) { shift(stage, 0); return; } const s = Math.min(1, (b - a) / fh), mid = ft + fh / 2; shift(stage, mid - (a + b) / 2, s, `50% ${Math.round(mid - rest(stage))}px`);
  }
  const back = () => { if (!on) return; on = null; seen = false; last = ''; grown?.disconnect(); grown = null; clearInterval(timer); timer = 0; html.classList.remove('kb'); rolled?.[0].scrollTo({ top: rolled[1], behavior: 'smooth' }); rolled = null; const m = moved; moved = []; m.forEach(e => shift(e, 0)); root.style.transform = ''; if (scrollX || scrollY) scrollTo(0, 0); setTimeout(() => { if (on) return; html.classList.remove('kb-room'); m.forEach(e => { e.style.translate = e.style.scale = e.style.transformOrigin = ''; }); }, 340); };
  const look = () => {
    const f = field(); if (!f) { back(); measure(); return; } if (vv.scale > 1.05 || f !== on) return; if (scrollX || scrollY) scrollTo(0, 0);
    const push = Math.round(vv.offsetTop); root.style.transform = push > 0 ? `translateY(${push}px)` : ''; // only if Safari pushed the page all the same
    if (full() - free() > 140) { seen = true; if (left[width()] !== free()) { left[width()] = free(); try { localStorage.setItem(KEY, JSON.stringify(left)); } catch { /* fine */ } } place(free()); } else if (seen ? performance.now() - since > 350 : performance.now() - since > 1100) { if (last) { last = ''; html.classList.remove('kb'); moved.forEach(e => shift(e, 0)); } } // put away, or a real keyboard is in use
  };
  document.addEventListener('focusin', () => {
    const f = field(); if (!f) return; const first = !on; if (on !== f) { on = f; grown?.disconnect(); let h0 = 0; const g = f.closest<HTMLElement>('.fact') || f; const film = f.closest('.editor')?.querySelector<HTMLElement>('.film-hold'); grown = new ResizeObserver(() => { const h1 = g.offsetHeight + (film?.offsetHeight || 0) * 1e4; if (h0 && h1 !== h0 && last) place(+last, true); h0 = h1; }); grown.observe(g); if (film) grown.observe(film); } since = performance.now(); const h = guess();
    if (last) place(+last, true); else if (first && h && matchMedia('(pointer: coarse)').matches) place(h); if (!timer) timer = window.setInterval(look, 300);
  });
  document.addEventListener('focusout', () => setTimeout(() => { if (!field()) back(); }, 30));
  // Safari can leave the text cursor where the field was before it moved.
  document.addEventListener('transitionend', e => { const f = on; if (f && e.propertyName === 'translate' && (e.target as HTMLElement).contains(f)) try { const a = f.selectionStart, b = f.selectionEnd; if (a != null) f.setSelectionRange(a, b); } catch { /* not every field has a selection */ } });
  if (IOS) { let x = 0, y = 0; document.addEventListener('touchstart', e => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true }); document.addEventListener('touchend', e => { const f = (e.target as HTMLElement).closest?.(TEXT) as Field | null, t = e.changedTouches[0]; if (!f || f === document.activeElement || Math.hypot(t.clientX - x, t.clientY - y) > 9) return; e.preventDefault(); calm(f); try { f.setSelectionRange(f.value.length, f.value.length); } catch { /* fine */ } }, { passive: false }); }
  vv.addEventListener('resize', look); vv.addEventListener('scroll', look); addEventListener('resize', look); addEventListener('orientationchange', () => setTimeout(() => { last = ''; look(); }, 300)); measure();
}
