import { useState } from 'react';
import { isIOS, isInstalled } from './platform.ts';
import { draft } from './router.ts';

export const InstallSteps = () => (
  <p className="text-sm">在 Safari 按分享鈕，選「加入主畫面」（有「網頁 App」開關就保持打開），之後都從那個圖示進來。Safari 裡的進度不會跟過去，而且 7 天沒打開就會被清掉，所以先裝再練。</p>
);

/** 用 iPhone 的 Safari 打開時，首頁最上面先請他裝到主畫面 */
export function InstallHint() {
  const [seen, setSeen] = useState(() => draft.get('install-hint') !== '');
  if (seen || import.meta.env.MODE === 'single' || !isIOS() || isInstalled()) return null;
  return (
    <section aria-label="加到主畫面" className="bg-tactile text-[#122b3a]">
      <div className="safe-x mx-auto max-w-[1080px] py-3">
        <h2 className="font-bold">先加到主畫面，再開始練</h2>
        <InstallSteps />
        <button type="button" className="mt-1 min-h-10 text-sm font-bold underline" onClick={() => { draft.set('install-hint', '1'); setSeen(true); }}>我只是先逛逛</button>
      </div>
    </section>
  );
}
