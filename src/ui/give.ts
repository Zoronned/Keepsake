import { isIOS } from './Install'; import { say } from '../store';
/** Hands a finished file over: the share sheet on phones, a download on a computer. */
export async function give(f: File) {
  if (navigator.canShare?.({ files: [f] }) && (isIOS || /Android/i.test(navigator.userAgent))) { try { await navigator.share({ files: [f] }); return true; } catch (e: any) { if (e?.name === 'AbortError') return false; } }
  const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); say('Saved to your downloads.'); return true;
}
