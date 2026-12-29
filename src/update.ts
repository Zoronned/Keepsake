import { useStore } from './store';
/** Fetches new versions quietly. The page only starts again when nothing would be lost: on the first screen, before she has touched anything or once the app is out of sight. */
export function keepFresh() {
  const sw = navigator.serviceWorker; if (!sw) return; let had = !!sw.controller, waiting = false, touched = false, asked = 0; const idle = () => { const s = useStore.getState(); return s.screen === 'home' && !s.sheet && !s.jobs.some(j => j.state === 'run' || j.state === 'wait'); };
  addEventListener('pointerdown', () => { touched = true; }, { capture: true, passive: true });
  sw.addEventListener('controllerchange', () => { if (!had) { had = true; return; } waiting = true; if (!touched && idle()) location.reload(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (waiting && idle()) location.reload(); } else if (Date.now() - asked > 18e5) { asked = Date.now(); sw.getRegistration().then(r => r?.update()).catch(() => { }); } });
  addEventListener('load', () => { asked = Date.now(); sw.register('./sw.js').catch(() => { }); });
}
