import { useEffect, useState } from 'react'; import { Icon } from './icons'; import { useStore, setPrefs } from '../store';
let evt: any = null; const subs = new Set<() => void>(); window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); evt = e; subs.forEach(f => f()); }); window.addEventListener('appinstalled', () => { evt = null; subs.forEach(f => f()); });
export const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true; export const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export function Install() {
  const [, up] = useState(0), [off, setOff] = useState(false); useEffect(() => { const f = () => up(x => x + 1); subs.add(f); return () => { subs.delete(f); }; }, []); void useStore(s => s.prefs); void setPrefs; if (off || standalone() || (!isIOS && !evt)) return null;
  return <aside className="install"><Icon n="phone" s={24} /><div>{isIOS ? <><strong>Put Keepsake on your Home Screen</strong><p>Tap <Icon n="share" s={16} /> Share, then “Add to Home Screen”. Open it from there, so your films are kept and it works offline.</p></> : <><strong>Install Keepsake</strong><p>It opens in its own window and works offline.</p></>}</div>{!isIOS && <button className="btn small primary" onClick={async () => { await evt?.prompt(); evt = null; up(x => x + 1); }}>Install</button>}<button className="icon" aria-label="Hide" onClick={() => setOff(true)}><Icon n="close" s={18} /></button></aside>;
}

/** How much of the app is stored on this device. 1 means it opens without internet. */
let kept = navigator.serviceWorker?.controller ? 1 : 0; const kfs = new Set<() => void>();
navigator.serviceWorker?.addEventListener('message', e => { if (typeof e.data?.offline === 'number' && kept < 1) { kept = e.data.offline; kfs.forEach(f => f()); } });
export const Kept = () => {
  const [, up] = useState(0); useEffect(() => { const f = () => up(x => x + 1); kfs.add(f); return () => { kfs.delete(f); }; }, []);
  if (!('serviceWorker' in navigator)) return null;
  return kept >= 1 ? <span className="kept">Ready to use without internet.</span> : <span className="kept">{kept ? `Getting ready to work without internet, ${Math.floor(kept * 100)}%` : 'Getting ready to work without internet'}</span>;
};
