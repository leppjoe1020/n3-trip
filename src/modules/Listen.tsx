import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { listenToday, pickItems } from '../core/listen.ts';
import { listening, replyVoice } from '../data/content.ts';
import { LISTEN, TRAPS, type ListenItem, type ListenType, type Markup } from '../data/types.ts';
import { say, stop } from '../speech/speak.ts';
import { finishStation, submit } from '../store/actions.ts';
import { dayIndex, db } from '../store/db.ts';
import { openMocks } from '../store/mock.ts';
import { Mark, NextStop, PageHead, Panel, lineVar } from '../ui/bits.tsx';
import { JP, Speak, SpeechNotice, useSpeech } from '../ui/jp.tsx';
import { useKeys } from '../ui/keys.ts';

const NUM = ['いち。', 'に。', 'さん。', 'よん。'];
/** 選項用看的還是用聽的 */
export const printed = (x: ListenItem) => x.type === 'task' || x.type === 'point';

/** 聽解：一次四題，題型輪流 */
export function Listen({ arg }: { arg: string }) {
  const [round, setRound] = useState(0);
  const one = listening.find(x => x.id === arg);
  const picked = useLiveQuery(async () => {
    const rows = new Map((await db.cards.where('kind').equals('listen').toArray()).map(r => [r.ref, r]));
    return { ids: pickItems(listening, rows, await openMocks('listen'), listenToday(dayIndex() + round), dayIndex()), done: rows.size };
  }, [round]);
  // 作答會改到資料庫，但這一輪的題目不能跟著換
  const frozen = useRef<{ round: number; ids: ListenItem[]; done: number } | null>(null);
  if (picked && frozen.current?.round !== round) frozen.current = { round, ...picked };
  const items = one ? [one] : frozen.current?.ids;
  const [at, setAt] = useState(0);
  const [marks, setMarks] = useState<boolean[]>([]);
  useEffect(() => stop, []);
  if (!items) return <PageHead title="聽解" line="studio" />;
  const again = () => { setAt(0); setMarks([]); setRound(r => r + 1); };
  if (at >= items.length) {
    const ok = marks.filter(Boolean).length;
    return (
      <>
        <PageHead title={`聽解完成，對 ${ok}／${items.length} 題`} line="studio" sub={ok === items.length ? '四種題型都聽到重點了。' : '錯的題目幾天後會再出現，那時再聽一次。'} />
        <NextStop here="listen" onStay={again}><button type="button" className="btn" onClick={again}>再練 4 題</button></NextStop>
      </>
    );
  }
  const x = items[at];
  return (
    <>
      <PageHead title="聽解" line="studio" sub={<>第 {at + 1}／{items.length} 題，{LISTEN[x.type].zh}（<span lang="ja">{LISTEN[x.type].jp}</span>）。{LISTEN[x.type].what}</>} />
      <SpeechNotice />
      <ListenCard key={x.id} x={x} onDone={(ok, ms, plays) => {
        void submit({ kind: 'listen', ref: x.id, grade: ok ? (plays > 1 ? 1 : 2) : 0, ms, from: 'listen', keep: true });
        setMarks(m => [...m, ok]);
        if (at + 1 === items.length) void finishStation('listen');
      }} onNext={() => { stop(); setAt(at + 1); }} last={at + 1 === items.length} />
    </>
  );
}

type Step = { jp: Markup; who: 'm' | 'f'; line?: number; opt?: number };
const script = (x: ListenItem): Step[] => [
  ...(x.type === 'reply' ? [] : [{ jp: x.intro.jp, who: 'f' as const }]),
  ...(printed(x) && x.ask ? [{ jp: x.ask.jp, who: 'f' as const }] : []),
  ...x.lines.map((l, i) => ({ jp: l.jp, who: l.who === 'M' ? ('m' as const) : ('f' as const), line: i })),
  ...(x.ask ? [{ jp: x.ask.jp, who: 'f' as const }] : []),
  ...(printed(x) ? [] : x.options.flatMap((o, i) => [{ jp: NUM[i], who: 'f' as const, opt: i }, { jp: o.text, who: replyVoice(x), opt: i }])),
];
const wait = (ms: number) => new Promise(ok => setTimeout(ok, ms));

/**
 * 一題。exam：模擬考模式，只播一次、作答後不給對錯，直接回報選了哪個。
 * 正式考試只播一次；平常練習可以重聽，但第二次才答對算「勉強」。
 */
export function ListenCard({ x, exam = false, onDone, onNext, last }: { x: ListenItem; exam?: boolean; onDone: (ok: boolean, ms: number, plays: number, pick: number) => void; onNext: () => void; last: boolean }) {
  const [step, setStep] = useState<Step | null>(null);
  const [plays, setPlays] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [heard, setHeard] = useState(false);
  const run = useRef(0);
  const t0 = useRef(performance.now());
  const layer = useSpeech().layer;
  const steps = useMemo(() => script(x), [x]);
  useEffect(() => () => { run.current++; stop(); }, []);

  const play = async () => {
    const mine = ++run.current;
    setPlays(p => p + 1);
    for (const s of steps) {
      if (mine !== run.current) return;
      setStep(s);
      const r = await say(s.jp, { who: s.who, key: `listen:${x.id}` });
      if (mine !== run.current || r.cut) { if (mine === run.current) setStep(null); return; }
      await wait(s.opt === undefined ? 420 : 260);
    }
    if (mine !== run.current) return;
    setStep(null);
    setHeard(true);
  };
  const halt = () => { run.current++; stop(); setStep(null); };
  const choose = (i: number) => {
    if (pick !== null || !plays) return;
    halt();
    setPick(i);
    onDone(x.options[i].ok, performance.now() - t0.current, plays, i);
    if (exam) onNext();
  };
  useKeys(k => {
    if (/^[1-4]$/.test(k) && x.options[Number(k) - 1]) return choose(Number(k) - 1);
    if (k === 'p' || k === 'P') return void play();
    if (k === 'Enter' && pick !== null) return onNext();
    return false;
  });
  const mute = layer === 'text' && plays > 0;
  const done = pick !== null && !exam;

  return (
    <div className="grid gap-4" style={lineVar('studio')}>
      <Panel>
        {printed(x) && x.ask && <p className="mb-3 text-lg font-bold"><JP src={x.ask.jp} /></p>}
        <div className="flex flex-wrap items-center gap-3">
          {step
            ? <button type="button" className="btn" onClick={halt}>停止</button>
            : <button type="button" className={`btn ${pick === null && !(exam && plays) ? 'btn-go' : ''}`} disabled={exam && plays > 0} onClick={() => void play()}>{plays ? (exam ? '只播一次' : '再聽一次') : '開始播放'}</button>}
          <p role="status" className="text-sm text-sub">
            {step ? (step.opt !== undefined ? `正在唸第 ${step.opt + 1} 個` : step.line !== undefined ? '對話中' : '旁白') : plays ? (heard ? '選一個答案' : '可以直接作答') : printed(x) ? '先看問題和選項，再按播放' : '選項也是用聽的，準備好再播放'}
          </p>
        </div>
        {step && step.line !== undefined && x.lines.length > 1 && (
          <p aria-hidden="true" className="mt-3 flex gap-1">{x.lines.map((l, i) => <i key={i} className={`h-1.5 flex-1 rounded-full ${i <= step.line! ? (l.who === 'M' ? 'bg-ink' : 'bg-line') : 'bg-ink/15'}`} />)}</p>
        )}
        <ol className="mt-4 grid gap-2.5">
          {x.options.map((o, i) => {
            const mine = pick === i;
            const show = printed(x) || done || mute;
            return (
              <li key={i}>
                <button type="button" disabled={pick !== null || !plays} onClick={() => choose(i)}
                  className={`flex min-h-12 w-full items-start gap-3 rounded-sign border-2 px-3 py-2 text-left disabled:opacity-100 ${done ? (o.ok ? 'border-ok bg-panel' : mine ? 'border-no bg-panel' : 'border-rule bg-panel') : step?.opt === i ? 'border-line bg-ground' : plays ? 'border-ink bg-panel hover:bg-ground' : 'border-rule bg-panel'}`}>
                  <span className="mt-1.5 w-4 shrink-0 text-sm text-sub">{i + 1}</span>
                  <span className="min-w-0 flex-1 text-lg">{show ? <JP src={o.text} /> : <span className="text-base text-sub">第 {i + 1} 個</span>}</span>
                  {done && (o.ok || mine) && <span className="mt-1.5"><Mark v={o.ok ? 'natural' : 'misread'} size={22} label={o.ok ? '正解' : '你選的'} /></span>}
                </button>
                {done && <p className="mt-1 pl-3 text-sm">{o.trap && <b className={mine ? 'text-no' : 'text-soso'}>{TRAPS[o.trap]}　</b>}{o.why}</p>}
              </li>
            );
          })}
        </ol>
        {done && <button type="button" className="btn btn-go mt-4" onClick={onNext}>{last ? '看結果' : '下一題'}</button>}
      </Panel>
      {(done || mute) && <Script x={x} />}
    </div>
  );
}

/** 答完才看得到的逐句稿 */
export function Script({ x }: { x: ListenItem }) {
  const rows: { tag: string; jp: Markup; zh: string; who: 'm' | 'f' }[] = [
    ...(x.intro.jp ? [{ tag: '旁白', jp: x.intro.jp, zh: x.intro.zh, who: 'f' as const }] : []),
    ...x.lines.map(l => ({ tag: l.who === 'M' ? '男' : '女', jp: l.jp, zh: l.zh, who: l.who === 'M' ? ('m' as const) : ('f' as const) })),
    ...(x.ask ? [{ tag: '問題', jp: x.ask.jp, zh: x.ask.zh, who: 'f' as const }] : []),
  ];
  return (
    <Panel>
      {x.tip && <p className="mb-3 border-l-4 border-line pl-3 text-sm"><b>怎麼聽</b>　{x.tip}</p>}
      <h2 className="font-bold">逐句對照</h2>
      <ul className="mt-1 divide-y divide-rule">
        {rows.map((r, i) => (
          <li key={i} className="grid grid-cols-[2.5rem_1fr_auto] items-start gap-2 py-2">
            <span className="mt-1.5 text-sm font-bold text-sub">{r.tag}</span>
            <div className="min-w-0"><div className="text-lg"><JP src={r.jp} peek /></div><p className="text-sm text-sub">{r.zh}</p></div>
            <Speak src={r.jp} who={r.who} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** 聽說頁上方的入口：五種題型各做了幾題 */
export function ListenBoard() {
  const rows = useLiveQuery(async () => new Map((await db.cards.where('kind').equals('listen').toArray()).map(r => [r.ref, r])), []);
  if (!rows) return null;
  return (
    <ul className="grid gap-x-6 sm:grid-cols-2">
      {(Object.keys(LISTEN) as ListenType[]).map(t => {
        const mine = listening.filter(x => x.type === t && x.use === 'p');
        return <li key={t} className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5 text-sm"><span><b>{LISTEN[t].zh}</b>　<span lang="ja" className="text-sub">{LISTEN[t].jp}</span></span><span className="tabular-nums text-sub">做過 {mine.filter(x => rows.has(x.id)).length}／{mine.length}</span></li>;
      })}
    </ul>
  );
}
