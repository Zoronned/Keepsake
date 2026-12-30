import './fonts'; import './app.css'; import { createRoot } from 'react-dom/client'; import { loadFonts } from './fonts'; import { boot } from './store'; import { App, Safe } from './ui/App'; import { keepFresh, welcomeBack } from './update'; import { manyFingers } from './touch'; import { watchKeyboard } from './keyboard'; import { clearExports } from './engine/exporter';
if (import.meta.env.DEV || location.hash === '#test') import('./dev');
loadFonts().then(() => { import('./engine/player').then(m => { m.player.dirty = true; }); }); boot().then(() => { clearExports(); if (import.meta.env.PROD) welcomeBack(); }); createRoot(document.getElementById('root')!).render(<Safe><App /></Safe>);
if (import.meta.env.PROD) keepFresh(); manyFingers(); watchKeyboard();
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => { if (!(e.target as HTMLElement).closest('input,textarea')) e.preventDefault(); });
