import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { plain } from '../core/ruby.ts';
import { diff } from '../core/text.ts';
import { LEVELS, politeness, translate, type Level, type Step } from '../core/translate.ts';
import { animeLines } from '../data/content.ts';
import type { AnimeLine, Markup } from '../data/types.ts';
import { enroll, finishStation } from '../store/actions.ts';
import { useLibrary } from '../store/library.ts';
import { Gauge, NextStop, PageHead, Panel, lineVar, type LineColor } from '../ui/bits.tsx';
import { JP, Speak, SpeechNotice } from '../ui/jp.tsx';
import { draft } from '../ui/router.ts';
import { sendTo } from '../ui/handoff.ts';

/** 打進來的句子和收錄句幾乎一樣，就用人工寫好的版本 */
function nearest(text: string, dict: Map<string, string>): AnimeLine | null {
  const best = animeLines.map(a => ({ a, s: diff(text, a.anime.jp, dict).similarity })).sort((x, y) => y.s - x.s)[0];
  return best.s >= 0.9 ? best.a : null;
}

const GOAL = 3;

export function Anime() {
  const lib = useLibrary();
  const [text, setText] = useState(() => draft.get('anime'));
  const [asked, setAsked] = useState<string | null>(null);
  const seen = useRef(new Set<string>());
  const [count, setCount] = useState(0);
  const result = useRef<HTMLDivElement>(null);

  const run = (s: string) => {
    const v = s.trim();
    if (!v) return;
    setAsked(v);
    if (!seen.current.has(v)) {
      seen.current.add(v);
      setCount(seen.current.size);
      if (seen.current.size === GOAL) void finishStation('anime');
    }
  };
  const submitForm = (e: FormEvent) => { e.preventDefault(); draft.set('anime', text); run(text); };
  useEffect(() => { if (asked) result.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [asked]);
  const hit = useMemo(() => (asked ? nearest(asked, lib.readings.dict) : null), [asked, lib]);

  return (
    <>
      <PageHead title="動漫→旅遊翻譯機" line="anime" sub="輸入或挑一句台詞，看它的課本形，再看旅行時怎麼說才得體。" />
      <SpeechNotice />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          <form onSubmit={submitForm} className="flex flex-wrap gap-2">
            <label className="min-w-0 flex-1 basis-56">
              <span className="sr-only">動漫台詞</span>
              <input lang="ja" className="field" value={text} onChange={e => setText(e.target.value)} placeholder="例：もう間に合わねえ！" autoComplete="off" spellCheck={false}
                onKeyDown={e => { if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault(); }} />
            </label>
            <button type="submit" className="btn btn-go min-h-12">換成旅行說法</button>
          </form>
          <div ref={result} className="mt-5" role="status">
            {asked && (hit ? <Preset key={hit.id} a={hit} /> : <Rule key={asked} text={asked} />)}
            {!asked && <p className="border-l-4 border-anime bg-panel px-3 py-3">從清單挑一句，或自己打一句。常見的〜ちゃう、〜てる、〜ねえ、命令形都認得。</p>}
          </div>
          {count >= GOAL && <NextStop />}
        </div>
        <Panel>
          <h2 className="font-bold">挑一句台詞</h2>
          <ul className="mt-1 divide-y divide-rule">
            {animeLines.map(a => {
              const on = hit?.id === a.id;
              return (
                <li key={a.id}>
                  <button type="button" aria-pressed={on} onClick={() => { setText(''); draft.set('anime', ''); run(plain(a.anime.jp)); }} className={`block min-h-12 w-full py-1.5 pl-2 text-left hover:bg-ground ${on ? 'border-l-4 border-anime font-bold' : 'border-l-4 border-transparent'}`}>
                    <span lang="ja" className="block leading-snug">{plain(a.anime.jp)}</span>
                    <span className="block text-xs text-sub">{a.zh}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </>
  );
}

const Out = ({ line, title, src, text, level, children }: { line: LineColor; title: string; src?: Markup; text: string; level: Level; children?: ReactNode }) => (
  <section style={lineVar(line)} className="border-l-[6px] border-line py-1 pl-3">
    <h2 className="text-sm font-bold text-line">{title}<span className="ml-2 font-medium text-sub">{LEVELS[level].zh}</span></h2>
    <div className="flex items-start gap-1">
      <div className="min-w-0 flex-1 text-xl font-medium">{src ? <JP src={src} peek /> : <span lang="ja" className="leading-loose">{text}</span>}</div>
      <Speak src={src ?? text} />
    </div>
    {children}
  </section>
);

function Actions({ travel, zh, card }: { travel: Markup; zh: string; card?: string }) {
  const [added, setAdded] = useState<number | null>(null);
  return (
    <div className="flex flex-wrap gap-2">
      {card && <button type="button" className="btn btn-sm" disabled={added !== null} onClick={() => void enroll([{ kind: 'anime', ref: card }]).then(setAdded)}>{added === null ? '加進卡片' : added ? '已加，明天複習' : '本來就在卡片裡'}</button>}
      <button type="button" className="btn btn-sm" onClick={() => sendTo('studio-shadow', { jp: travel, zh })}>跟讀這句</button>
      <button type="button" className="btn btn-sm" onClick={() => sendTo('studio-split', { jp: travel, zh })}>拆開來看</button>
    </div>
  );
}

function Preset({ a }: { a: AnimeLine }) {
  const { steps } = useMemo(() => translate(plain(a.anime.jp)), [a]);
  return (
    <Panel className="grid gap-4">
      <p className="text-lg font-bold">{a.zh}</p>
      <Gauge marks={[{ level: a.anime.level, zh: '動漫', color: 'anime' }, { level: a.textbook.level, zh: '課本', color: 'card' }, { level: a.travel.level, zh: '旅行', color: 'trip' }]} />
      <Out line="anime" title="動漫語氣" src={a.anime.jp} text="" level={a.anime.level}><Steps steps={steps} /></Out>
      <Out line="card" title="教科書原形" src={a.textbook.jp} text="" level={a.textbook.level} />
      <Out line="trip" title="自然旅遊日文" src={a.travel.jp} text="" level={a.travel.level}><p className="text-sm">{a.note_zh}</p></Out>
      <Actions travel={a.travel.jp} zh={a.zh} card={a.id} />
    </Panel>
  );
}

function Rule({ text }: { text: string }) {
  const r = useMemo(() => translate(text), [text]);
  const ja = /[ぁ-んァ-ヶ一-龯]/.test(text);
  if (!ja) return <p role="alert" className="border-l-4 border-no bg-panel px-3 py-3">這裡只收日文句子。可以用假名或漢字輸入，例如「もう食えねえ」。</p>;
  const lv = (s: string) => politeness(s);
  return (
    <Panel className="grid gap-4">
      <p className="text-sm text-sub">這句沒有收錄，以下是用規則推算的，口語省略的助詞不會自動補回來。正式場合請再查證。</p>
      <Gauge marks={[{ level: r.level, zh: '動漫', color: 'anime' }, ...(r.sure ? [{ level: lv(r.textbook), zh: '課本', color: 'card' as const }, { level: lv(r.travel), zh: '旅行', color: 'trip' as const }] : [])]} />
      <Out line="anime" title="你輸入的" text={text} level={r.level}><Steps steps={r.steps} /></Out>
      {r.plain !== text && <Out line="anime" title="還原縮約後" text={r.plain} level={lv(r.plain)} />}
      {r.sure ? (
        <>
          <Out line="card" title="教科書原形" text={r.textbook} level={lv(r.textbook)} />
          <Out line="trip" title="自然旅遊日文" text={r.travel} level={lv(r.travel)} />
          {r.rude && <p className="border-l-4 border-no pl-3 text-sm">這句的內容本身就失禮，換成敬語一樣會得罪人。旅行時換個說法，或直接不說。</p>}
          <Actions travel={r.travel} zh="" />
        </>
      ) : (
        <p className="border-l-4 border-soso pl-3 text-sm">句尾的寫法超出規則能處理的範圍，只能還原到這裡。試著把句子縮短，只留最後的動詞。</p>
      )}
    </Panel>
  );
}

function Steps({ steps }: { steps: Step[] }) {
  if (!steps.length) return null;
  return (
    <ul className="mt-1 grid gap-0.5 text-sm">
      {steps.map((s, i) => (
        <li key={i}><span lang="ja" className="font-bold">{s.from}</span><span className="mx-1 text-sub">＝</span><span lang="ja" className="font-bold">{s.to}</span><span className="ml-2 text-sub">{s.note}</span></li>
      ))}
    </ul>
  );
}
