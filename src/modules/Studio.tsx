import { useEffect, useState } from 'react';
import type { Markup } from '../data/types.ts';
import { PageHead } from '../ui/bits.tsx';
import { SpeechNotice } from '../ui/jp.tsx';
import { Dictation } from './studio/Dictation.tsx';
import { Shadow } from './studio/Shadow.tsx';
import { Split } from './studio/Split.tsx';

const TABS = [
  { id: 'shadow', zh: '跟讀', sub: '聽一句，照著節奏說一句，再對照三件事：重音、停頓、尾音。' },
  { id: 'dictation', zh: '聽寫', sub: '聽整句，把挖掉的助詞或句型寫回去。邊打就會知道對不對。' },
  { id: 'split', zh: '拆句', sub: '把句子拆成一節一節的詞塊，看懂助詞在做什麼、哪裡該停。' },
] as const;

/** 音高資料 40 KB，進到聽說頁才載入 */
export type PitchTable = Record<string, string>;
function usePitch(): PitchTable | null {
  const [t, set] = useState<PitchTable | null>(null);
  useEffect(() => { void import('../data/prosody.json').then(m => set(m.default as Record<Markup, string>)); }, []);
  return t;
}

export function Studio({ arg }: { arg: string }) {
  const tab = TABS.find(t => t.id === arg) ?? TABS[0];
  const pitch = usePitch();
  return (
    <>
      <PageHead title={tab.zh} line="studio" sub={tab.sub} />
      <nav aria-label="聽說訓練" className="mb-5">
        <ul className="flex gap-1 border-b-2 border-ink">
          <li><a href="#listen" className="flex min-h-11 items-center rounded-t-sign px-4 font-bold text-sub no-underline hover:text-ink">聽解</a></li>
          {TABS.map(t => (
            <li key={t.id}><a href={`#studio-${t.id}`} aria-current={t === tab ? 'page' : undefined} className={`flex min-h-11 items-center rounded-t-sign px-4 font-bold no-underline ${t === tab ? 'bg-ink text-panel' : 'text-sub hover:text-ink'}`}>{t.zh}</a></li>
          ))}
        </ul>
      </nav>
      <SpeechNotice />
      {pitch && (tab.id === 'shadow' ? <Shadow pitch={pitch} /> : tab.id === 'dictation' ? <Dictation pitch={pitch} /> : <Split pitch={pitch} />)}
    </>
  );
}
