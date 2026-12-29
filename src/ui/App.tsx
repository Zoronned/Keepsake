import { Component, type ReactNode } from 'react';
import { useEffect, useState } from 'react'; import { useStore, set } from '../store'; import { Home } from './Home'; import { Create } from './Create'; import { Watch } from './Watch'; import { Editor } from './Editor'; import { Photo } from './Photo'; import { Photos } from './Photos'; import { Export } from './Export'; import { Settings, Gift } from './Settings';
export function App() { const screen = useStore(s => s.screen), p = useStore(s => s.p), sheet = useStore(s => s.sheet), toast = useStore(s => s.toast), ready = useStore(s => s.ready); const [gift, setGift] = useState(false); useEffect(() => { if (ready) setGift(useStore.getState().prefs.gift); }, [ready]); const close = () => set({ sheet: null });
  return <>{screen === 'home' ? <Home /> : screen === 'create' ? <Create /> : screen === 'photos' ? <Photos /> : p ? screen === 'photo' ? <Photo /> : screen === 'watch' ? <Watch /> : <Editor /> : <Home />}{sheet === 'export' && p && <Export onClose={close} />}{sheet === 'settings' && <Settings onClose={close} />}{gift && <Gift />}<div className="toast-h" aria-live="polite">{toast && <div key={toast.at} className={'toast' + (toast.bad ? ' bad' : '')}>{toast.msg}</div>}</div></>; }

/** If a screen ever fails, she gets a way back instead of a blank page. Films are saved as she works. */
export class Safe extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? <main className="hello safe"><h1>That did not go as planned</h1><p>Your work is saved on this device. Open Keepsake again to carry on.</p><button className="btn primary big" onClick={() => location.reload()}>Open again</button></main> : this.props.children; }
}
