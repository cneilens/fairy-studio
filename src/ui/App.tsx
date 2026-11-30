import { useEffect, useState } from 'preact/hooks';
import { FairyDevice } from '../ble/device';
import { addDevice, deviceTick, devices, reconnectRemembered } from '../ble/lights';
import { profiles, useStore } from '../store/store';
import { CurtainStudio } from './CurtainStudio';
import { StarStudio } from './StarStudio';
import { Scenes } from './Scenes';
import { Library } from './Library';
import { Settings } from './Settings';
import { roleLabel, useAction } from './common';

type Tab = 'curtain' | 'stars' | 'scenes' | 'library' | 'settings';
const TABS: [Tab, string][] = [
  ['curtain', '🖼 Curtain'],
  ['stars', '✨ Stars'],
  ['scenes', '🎬 Scenes'],
  ['library', '📚 Library'],
  ['settings', '⚙️ Settings'],
];

function DeviceChips() {
  const list = useStore(devices);
  useStore(deviceTick);
  useStore(profiles);
  const act = useAction();
  const supported = FairyDevice.supported();
  return (
    <div class="devices">
      {list.map((d) => (
        <span class={`chip ${d.status}`} title={d.info ? `${d.info.model} ${d.info.firmware}` : d.name}>
          <span class={`dot ${d.status}`} />
          {roleLabel(d)} · {d.name.replace('Hello Fairy-', '')}
          {d.status === 'disconnected' && (
            <button class="link" onClick={() => d.connect().catch(() => undefined)}>
              reconnect
            </button>
          )}
        </span>
      ))}
      {supported ? (
        <>
          <button class="primary" disabled={act.busy} onClick={(e) => act.run('Connecting', () => addDevice((e as MouseEvent).altKey))}>
            ＋ Connect a light
          </button>
          <button
            disabled={act.busy}
            title="Lists every nearby Bluetooth device. Lights may appear as “Unknown or unsupported device”."
            onClick={() => act.run('Connecting', () => addDevice(true))}
          >
            Show all devices
          </button>
        </>
      ) : (
        <span class="status error">This browser can't use Bluetooth. Use Chrome or Edge on a Mac, PC or Android.</span>
      )}
      {act.view}
    </div>
  );
}

export function App() {
  const [tab, setTab] = useState<Tab>(() => (location.hash.slice(1) as Tab) || 'curtain');
  useEffect(() => {
    location.hash = tab;
  }, [tab]);
  useEffect(() => {
    if (FairyDevice.supported()) reconnectRemembered().catch(() => undefined);
  }, []);
  return (
    <>
      <header class="top">
        <h1>
          <span class="logo">✦</span> Fairy Studio
        </h1>
        <DeviceChips />
      </header>
      <nav class="tabs">
        {TABS.map(([k, l]) => (
          <button class={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </nav>
      <main>
        {tab === 'curtain' && <CurtainStudio />}
        {tab === 'stars' && <StarStudio />}
        {tab === 'scenes' && <Scenes />}
        {tab === 'library' && <Library openCurtain={() => setTab('curtain')} openStars={() => setTab('stars')} />}
        {tab === 'settings' && <Settings />}
      </main>
      <footer>Close the Hello Fairy phone app first: each light accepts one connection at a time.</footer>
    </>
  );
}
