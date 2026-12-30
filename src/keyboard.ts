// Keeps the app inside the part of the screen that the keyboard leaves free. An iPhone lays its keyboard over the page and pushes the whole page up, so without this the field that is being typed in can leave the screen.
const TEXT = 'textarea,input:not([type]),input[type=text],input[type=search],input[type=number],input[type=email],input[type=url],[contenteditable=true]';
const field = () => { const e = document.activeElement as HTMLElement | null; return e?.matches?.(TEXT) ? e : null; };

export function watchKeyboard() {
  const vv = window.visualViewport, root = document.getElementById('root')!, html = document.documentElement; if (!vv) return;
  /** Height without a keyboard, for each width, and the height that the last keyboard left free. */
  const whole = new Map<number, number>(), left = new Map<number, number>(); let on = false, timer = 0, since = 0;
  const free = () => Math.round(vv.height), width = () => Math.round(innerWidth);
  const measure = () => { if (!on && !field() && vv.scale < 1.05) whole.set(width(), Math.max(free(), innerHeight, root.offsetHeight)); };
  /** Scrolls only the list that holds the field, and undoes any push of the parts that do not scroll. */
  const show = (f: HTMLElement) => {
    let box: HTMLElement | null = null; for (let e = f.parentElement; e && e !== html; e = e.parentElement) { const o = getComputedStyle(e).overflowY; if (o === 'auto' || o === 'scroll') box ||= e; else if (e.scrollTop) e.scrollTop = 0; }
    if (!box) return; const a = f.getBoundingClientRect(), b = box.getBoundingClientRect(), gap = Math.max(4, Math.min(14, (b.height - a.height) / 2)); if (a.top < b.top + gap) box.scrollTop += a.top - b.top - gap; else if (a.bottom > b.bottom - gap) box.scrollTop += Math.min(a.bottom - b.bottom + gap, a.top - b.top - gap);
  };
  const place = (h: number) => {
    const f = field()!, fresh = !on || root.style.height !== h + 'px'; on = true; html.classList.add('kb'); if (scrollX || scrollY) scrollTo(0, 0);
    root.style.height = h + 'px'; root.style.setProperty('--free', h + 'px'); root.style.transform = `translateY(${Math.round(vv.offsetTop)}px)`; if (fresh) show(f);
  };
  const leave = () => { if (!on) return; on = false; html.classList.remove('kb'); root.style.height = root.style.transform = ''; scrollTo(0, 0); clearInterval(timer); timer = 0; };
  const look = () => {
    const f = field(); if (!f) { leave(); measure(); return; } if (vv.scale > 1.05) return;
    const full = whole.get(width()) || Math.max(innerHeight, screen.height * .9), open = full - free() > 140;
    if (open) { left.set(width(), free()); place(free()); } else if (on && performance.now() - since > 900) leave(); // the keyboard was put away, or there is none
    if (!timer) timer = window.setInterval(look, 300);
  };
  document.addEventListener('focusin', () => {
    const f = field(); if (!f) return; since = performance.now(); const h = left.get(width());
    // The size of the keyboard is known from last time: make room before it comes, so that nothing has to be pushed.
    if (h && !on && matchMedia('(pointer: coarse)').matches) place(h); else if (on) show(f); if (!timer) timer = window.setInterval(look, 300); look();
  });
  document.addEventListener('focusout', () => setTimeout(() => { if (!field()) { clearInterval(timer); timer = 0; look(); } }, 60));
  vv.addEventListener('resize', look); vv.addEventListener('scroll', look); addEventListener('resize', look); addEventListener('orientationchange', () => setTimeout(look, 300)); measure();
}
