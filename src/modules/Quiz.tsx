import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { pickItems, quizToday } from '../core/listen.ts';
import { quiz } from '../data/content.ts';
import { QUIZ, type QuizItem } from '../data/types.ts';
import { finishStation, submit } from '../store/actions.ts';
import { dayIndex, db } from '../store/db.ts';
import { openMocks } from '../store/mock.ts';
import type { DisplayMode } from '../store/prefs.ts';
import { Mark, NextStop, PageHead, Panel, lineVar } from '../ui/bits.tsx';
import { JP } from '../ui/jp.tsx';
import { useKeys } from '../ui/keys.ts';

const ASK: Record<QuizItem['type'], string> = {
  yomi: '劃線的字怎麼唸？',
  hyoki: '劃線的字，漢字怎麼寫？',
  bunmyaku: '空格填哪個詞？',
  iikae: '哪一個和劃線的意思最接近？',
  yoho: '哪一句用對了？',
  bunpo: '空格填哪一個？',
  narabe: '把四塊排成一句，★ 是哪一塊？',
  bunsho: '這個空格填哪一個？',
};

/** 考題：一次六題，單字和句型混著出 */
export function Quiz() {
  const [round, setRound] = useState(0);
  const picked = useLiveQuery(async () => {
    const rows = new Map((await db.cards.where('kind').equals('quiz').toArray()).map(r => [r.ref, r]));
    return pickItems(quiz, rows, await openMocks('vocab', 'read'), quizToday(dayIndex() + round), dayIndex());
  }, [round]);
  const frozen = useRef<{ round: number; items: QuizItem[] } | null>(null);
  if (picked && frozen.current?.round !== round) frozen.current = { round, items: picked };
  const items = frozen.current?.items;
  const [at, setAt] = useState(0);
  const [marks, setMarks] = useState<boolean[]>([]);
  if (!items) return <PageHead title="考題" line="gap" />;
  const again = () => { setAt(0); setMarks([]); setRound(r => r + 1); };
  if (at >= items.length) {
    const ok = marks.filter(Boolean).length;
    return (
      <>
        <PageHead title={`考題完成，對 ${ok}／${items.length} 題`} line="gap" sub={ok === items.length ? '六題都對。' : '錯的題目過幾天會再出現。'} />
        <NextStop here="quiz" onStay={again}><button type="button" className="btn" onClick={again}>再練 {items.length} 題</button><a href="#exam" className="btn btn-quiet">模擬考</a></NextStop>
      </>
    );
  }
  const x = items[at];
  return (
    <>
      <PageHead title="考題" line="gap" sub={<>第 {at + 1}／{items.length} 題，{QUIZ[x.type].zh}（<span lang="ja">{QUIZ[x.type].jp}</span>）</>} />
      <QuizCard key={x.id} x={x} onPick={(ok, ms) => {
        void submit({ kind: 'quiz', ref: x.id, grade: ok ? 2 : 0, ms, from: 'quiz', keep: true });
        setMarks(m => [...m, ok]);
        if (at + 1 === items.length) void finishStation('quiz');
      }} onNext={() => { setAt(at + 1); scrollTo(0, 0); }} last={at + 1 === items.length} />
    </>
  );
}

/** 題目本身。考試模式和作答前的漢字讀音題都不標假名 */
export function QuizStem({ x, mode }: { x: QuizItem; mode?: DisplayMode }) {
  if (x.passage) {
    return (
      <div className="grid gap-3 text-lg leading-loose">
        {x.passage.map((l, i) => <p key={i}><JP src={l.jp} mode={mode} /></p>)}
        <p className="font-bold">（{'①②③④⑤'[x.blank! - 1]}）</p>
      </div>
    );
  }
  if (x.type === 'narabe') {
    const [a, b = ''] = x.jp.split('（　）');
    return (
      <div className="text-xl font-medium leading-loose">
        {/[^/]/.test(a) && <JP src={a.replace(/\/$/, '')} mode={mode} />}
        <span className="mx-1 inline-flex gap-1.5 align-middle" aria-label={`四個空格，★ 在第 ${x.star} 格`}>
          {[1, 2, 3, 4].map(n => <span key={n} aria-hidden="true" className={`inline-grid h-9 w-10 place-items-center border-b-2 border-ink text-lg ${n === x.star ? 'bg-tactile/40 font-bold' : ''}`}>{n === x.star ? '★' : ''}</span>)}
        </span>
        {/[^/]/.test(b) && <JP src={b.replace(/^\//, '')} mode={mode} />}
      </div>
    );
  }
  return <div className={`font-medium ${x.type === 'yoho' ? 'text-2xl' : 'text-xl leading-loose'}`}><JP src={x.jp} mode={mode} /></div>;
}

export function QuizCard({ x, onPick, onNext, last }: { x: QuizItem; onPick: (ok: boolean, ms: number) => void; onNext: () => void; last: boolean }) {
  const [pick, setPick] = useState<number | null>(null);
  const t0 = useRef(performance.now());
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (pick !== null) next.current?.focus({ preventScroll: true }); }, [pick]);
  const choose = (i: number) => {
    if (pick !== null) return;
    setPick(i);
    onPick(x.options[i].ok, performance.now() - t0.current);
  };
  useKeys(k => {
    if (/^[1-4]$/.test(k)) return choose(Number(k) - 1);
    if (k === 'Enter' && pick !== null) return onNext();
    return false;
  });
  const done = pick !== null;
  // 考讀音的題目，標了假名就是洩題
  const mode = !done && (x.type === 'yomi' || x.type === 'hyoki') ? 'blind' : undefined;
  return (
    <Panel style={lineVar('gap')}>
      <QuizStem x={x} mode={mode} />
      <h2 className="mt-3 text-sm font-medium text-sub">{ASK[x.type]}</h2>
      <Options x={x} pick={pick} show={done} onPick={choose} mode={mode} />
      {done && (
        <div role="status" className="a-rise mt-4 grid gap-2 border-t border-rule pt-3">
          {x.type === 'narabe' && x.order && <p className="text-lg"><JP src={`${x.jp.split('（　）')[0]}{${x.order.map(o => o.replace(/[{}]/g, '')).join('/')}}${x.jp.split('（　）')[1] ?? ''}`} /></p>}
          <p>{x.why}</p>
          {!x.passage && <p className="text-sub">{x.zh}</p>}
          {x.passage && <details><summary className="min-h-10 text-sm font-medium">對照中文</summary><div className="grid gap-2 text-sm text-sub">{x.passage.map((l, i) => <p key={i}>{l.zh}</p>)}</div></details>}
          <button ref={next} type="button" className="btn btn-go justify-self-start" onClick={onNext}>{last ? '看結果' : '下一題'}</button>
        </div>
      )}
    </Panel>
  );
}

/** 四個選項。show：作答後標出對錯；考試模式只標自己選的 */
export function Options({ x, pick, show, onPick, mode }: { x: Pick<QuizItem, 'options' | 'type'>; pick: number | null; show: boolean; onPick: (i: number) => void; mode?: DisplayMode }) {
  return (
    <ol className="mt-3 grid gap-2.5">
      {x.options.map((o, i) => {
        const mine = pick === i;
        return (
          <li key={i}>
            <button type="button" disabled={show} aria-pressed={!show && mine} onClick={() => onPick(i)}
              className={`flex min-h-12 w-full items-start gap-3 rounded-sign border-2 px-3 py-2 text-left disabled:opacity-100 ${show ? (o.ok ? 'border-ok bg-panel' : mine ? 'border-no bg-panel' : 'border-rule bg-panel') : mine ? 'border-ink bg-ink text-panel' : 'border-ink bg-panel hover:bg-ground'}`}>
              <span className={`mt-1.5 w-4 shrink-0 text-sm ${!show && mine ? '' : 'text-sub'}`}>{i + 1}</span>
              <span className="min-w-0 flex-1 text-lg"><JP src={x.type === 'yoho' && mode === 'blind' ? o.text.replace(/[{}]/g, '') : o.text} mode={mode} /></span>
              {show && (o.ok || mine) && <span className="mt-1.5"><Mark v={o.ok ? 'natural' : 'misread'} size={22} label={o.ok ? '正解' : '你選的'} /></span>}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
