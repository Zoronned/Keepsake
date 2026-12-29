import { useUpdate, useBusy, updateNow, later, check, again } from '../update'; import { useStore } from '../store'; import { Icon } from './icons';
const pct = (p: number) => `${Math.min(99, Math.floor(p * 100))}%`;
/** The notice about a new version: first how far the download is, then the choice. */
export function UpdateNote() {
  const { stage, p, hidden } = useUpdate(), busy = useBusy(); if (hidden) return null;
  if (stage === 'down') return <div className="upd small"><p role="status">Downloading an update</p><span className="num">{pct(p)}</span><div className="bar" role="progressbar" aria-label="Update download" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(p * 100)}><i style={{ width: pct(p) }} /></div></div>;
  if (stage === 'retry') return <div className="upd small"><i className="spin" /><p role="status">Trying again</p></div>;
  if (stage === 'restart') return <div className="upd small"><i className="spin" /><p role="status">Updating Keepsake</p></div>;
  if (busy) return null;
  if (stage === 'ready') return <div className="upd" role="alertdialog" aria-label="An update is ready"><strong>An update is ready</strong><p>Keepsake restarts for a moment. Your work is saved.</p><div className="upd-b"><button className="btn" onClick={later}>Later</button><button className="btn primary" onClick={updateNow}>Update now</button></div></div>;
  if (stage === 'failed') return <div className="upd" role="alert"><strong>The update did not finish downloading</strong><p>Keepsake still works as before. Check your connection and try again.</p><div className="upd-b"><button className="btn" onClick={later}>Later</button><button className="btn primary" onClick={again}>Try again</button></div></div>;
  return null;
}
/** The same thing in Settings, where she can also look for a new version herself. */
export function UpdateRow({ before }: { before: () => void }) {
  const { stage, p } = useUpdate(), files = useStore(s => s.jobs.some(j => j.state === 'run' || j.state === 'wait')); if (!('serviceWorker' in navigator)) return null;
  const say = { idle: '', checking: 'Looking for an update', newest: 'You have the newest version.', offline: 'Could not check. Connect to the internet and try again.', down: `Downloading an update, ${pct(p)}`, ready: files ? 'An update is ready. It can start when your files are in.' : 'An update is ready.', failed: 'The update did not finish downloading.', retry: 'Trying again', restart: 'Updating Keepsake' }[stage];
  return <div className="upd-row"><div><strong>Version {__APP__}</strong>{say && <p className="dim" role="status">{say}</p>}</div>{stage === 'ready' ? <button className="btn small primary" disabled={files} onClick={() => { before(); updateNow(); }}>Update now</button> : ['checking', 'down', 'retry', 'restart'].includes(stage) ? <i className="spin" /> : stage === 'newest' ? <Icon n="check" /> : <button className="btn small" onClick={() => stage === 'failed' ? again() : check(true)}>{stage === 'idle' ? 'Check for updates' : 'Try again'}</button>}</div>;
}
