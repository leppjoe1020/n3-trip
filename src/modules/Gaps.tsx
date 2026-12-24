import { useState } from 'react';
import { AXES, TAGS, type Axis } from '../data/types.ts';
import { blindSpots } from '../data/content.ts';
import { useTagMap } from '../store/hooks.ts';
import { Lamp, PageHead, Panel } from '../ui/bits.tsx';
import { JP, Speak, SpeechNotice } from '../ui/jp.tsx';
import { Question } from './Warmup.tsx';

export function Gaps({ arg }: { arg: string }) {
  const spot = blindSpots.find(b => b.id === arg);
  return spot ? <Detail key={spot.id} id={spot.id} /> : <List />;
}

function List() {
  const tags = useTagMap();
  return (
    <>
      <PageHead title="20 個會在 N3 爆炸的盲點" line="gap" sub="N4 沒踩穩的地方，N3 會換個樣子再考一次。燈號依你最近的作答更新。" />
      <div className="grid gap-6 md:grid-cols-2">
        {(Object.keys(AXES) as Axis[]).map(axis => {
          const mine = blindSpots.filter(b => TAGS[b.tag].axis === axis);
          if (!mine.length) return null;
          return (
            <section key={axis}>
              <h2 className="border-b-2 border-ink pb-1 text-lg font-bold">{AXES[axis]}</h2>
              <ul className="divide-y divide-rule">
                {mine.map(b => (
                  <li key={b.id}>
                    <a href={`#gaps-${b.id}`} className="flex min-h-14 items-center gap-3 py-2 no-underline hover:bg-panel">
                      <span className="min-w-0 flex-1"><b className="block" lang="ja">{b.title}</b><span className="block text-sm text-sub">{b.rule_zh.split('。')[0]}。</span></span>
                      <Lamp stat={tags.get(b.tag)} />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

function Detail({ id }: { id: string }) {
  const i = blindSpots.findIndex(b => b.id === id);
  const b = blindSpots[i];
  const next = blindSpots[(i + 1) % blindSpots.length];
  const stat = useTagMap().get(b.tag);
  const [n, setN] = useState<number | null>(null);
  const [ok, setOk] = useState(0);
  return (
    <>
      <PageHead title={b.title} line="gap" back={{ hash: 'gaps', zh: '全部盲點' }} sub={b.why_zh} />
      <SpeechNotice />
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_1fr]">
        <div className="grid gap-5">
          <Panel>
            <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">分辨的方法</h2><Lamp stat={stat} /></div>
            <p className="mt-1">{b.rule_zh}</p>
          </Panel>
          <ul className="grid gap-4">
            {b.contrast.map(c => (
              <li key={c.jp} className="border-l-4 border-gap pl-3">
                <div className="flex items-start gap-1"><div className="min-w-0 flex-1 text-xl font-medium"><JP src={c.jp} peek /></div><Speak src={c.jp} /></div>
                <p className="text-sub">{c.zh}</p>
                <p className="text-sm font-medium">{c.note}</p>
              </li>
            ))}
          </ul>
        </div>
        <div>
          {n === null && <Panel><h2 className="text-lg font-bold">做三題確認</h2><p className="mt-1 text-sub">從 N4 基礎到 N3 考法，各一題。</p><button type="button" className="btn btn-go mt-3" onClick={() => setN(0)}>開始</button></Panel>}
          {n !== null && n < 3 && <Question key={b.drills[n].id} from="gaps" now={{ spot: b, q: b.drills[n], probing: false }} onDone={a => { setOk(x => x + Number(a.ok)); setN(n + 1); }} />}
          {n === 3 && (
            <Panel>
              <h2 className="text-lg font-bold">三題對了 {ok} 題</h2>
              <p className="mt-1">{ok === 3 ? '這個盲點目前沒問題。燈號要多答幾次才會轉綠。' : '錯的題目已經做成補救卡，明天會再出現。'}</p>
              <div className="mt-4 flex flex-wrap gap-2"><a href={`#gaps-${next.id}`} className="btn btn-go">下一個：{next.title}</a><button type="button" className="btn" onClick={() => { setOk(0); setN(0); }}>再做一次</button></div>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
