import { useEffect, useMemo, useRef, useState } from 'react';
import { MOCKS, PARTS, PART_IDS, PASS_EACH, PASS_TOTAL, SUBJECT_ZH, isRight, questions, scores, weakest, type MockId, type MockQ, type PartId, type Score, type Subject } from '../core/mock.ts';
import { LISTEN, QUIZ } from '../data/types.ts';
import { finished, savePart, useMocks } from '../store/mock.ts';
import { submit } from '../store/actions.ts';
import { Mark, PageHead, Panel, lineVar } from '../ui/bits.tsx';
import { JP } from '../ui/jp.tsx';
import { draft, go } from '../ui/router.ts';
import { ListenCard, Script } from './Listen.tsx';
import { Options, QuizStem } from './Quiz.tsx';
import { Doc } from './Read.tsx';

const NAME: Record<MockId, string> = { m1: '第 1 回', m2: '第 2 回', m3: '第 3 回' };
const WHEN: Record<MockId, string> = { m1: '現在做，知道起點在哪', m2: '三月底、四月初', m3: '六月初，考前一個月' };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;

export function Exam({ arg }: { arg: string }) {
  const [id, part] = arg.split('-') as [MockId, PartId | 'result' | undefined];
  if (MOCKS.includes(id) && part && part in PARTS) return <Sitting key={arg} id={id} part={part as PartId} />;
  if (MOCKS.includes(id) && part === 'result') return <Review id={id} />;
  return <Board />;
}

function Board() {
  const all = useMocks();
  if (!all) return <PageHead title="模擬考" line="gap" />;
  return (
    <>
      <PageHead title="半份模擬考" line="gap" sub="題型和日檢 N3 相同，題數和時間都是一半：53 題，70 分鐘。分三段，可以分三天做完。" />
      <div className="grid gap-5 md:grid-cols-3">
        {MOCKS.map(id => (
          <Panel key={id}>
            <h2 className="text-xl font-bold">{NAME[id]}</h2>
            <p className="text-sm text-sub">建議時間：{WHEN[id]}</p>
            <ul className="mt-3 grid gap-2">
              {PART_IDS.map(p => {
                const r = all[id]?.[p];
                const ok = r && questions(id, p).filter((q, i) => isRight(q, r.picks[i])).length;
                return (
                  <li key={p}>
                    <a href={`#exam-${id}-${r ? 'result' : p}`} className="flex min-h-12 items-center justify-between gap-3 rounded-sign border-2 border-ink px-3 py-2 no-underline hover:bg-ground">
                      <span><b>{PARTS[p].zh}</b><span className="block text-xs text-sub">{PARTS[p].minutes} 分鐘</span></span>
                      <span className="text-sm font-medium">{r ? `${ok}／${r.picks.length}` : '開始'}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
            {finished(all, id) && <a href={`#exam-${id}-result`} className="btn btn-go mt-3">看成績和補強方向</a>}
          </Panel>
        ))}
      </div>
      <Panel className="mt-5 text-sm">
        <h2 className="font-bold">考前先知道</h2>
        <ul className="mt-1 list-disc pl-5">
          <li>正式考試：文字・語彙 30 分、文法・讀解 70 分、聽解 40 分，共 102 題左右。</li>
          <li>總分 180 分，要 {PASS_TOTAL} 分以上，而且言語知識、讀解、聽解每科都要 {PASS_EACH} 分以上才算過。</li>
          <li>題目都是自己寫的，不是考古題。難度盡量貼近，但沒有經過官方校準。</li>
        </ul>
      </Panel>
    </>
  );
}

/** 作答中。每選一題就存草稿，切到別的 App 或重新整理都能接著做 */
function Sitting({ id, part }: { id: MockId; part: PartId }) {
  const qs = useMemo(() => questions(id, part), [id, part]);
  const key = `mock.${id}.${part}`;
  const saved = useMemo(() => { try { return JSON.parse(draft.get(key) || 'null') as { picks: (number | null)[]; secs: number; at: number } | null; } catch { return null; } }, [key]);
  const [on, setOn] = useState(false);
  const [picks, setPicks] = useState<(number | null)[]>(() => saved?.picks ?? qs.map(() => null));
  const [at, setAt] = useState(saved?.at ?? 0);
  const [secs, setSecs] = useState(saved?.secs ?? 0);
  const limit = PARTS[part].minutes * 60;
  const over = secs >= limit;
  const sent = useRef(false);
  const top = useRef<HTMLDivElement>(null);

  // 看得到畫面才計時
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') setSecs(s => s + 1); }, 1000);
    return () => clearInterval(t);
  }, [on]);
  useEffect(() => { if (on) draft.set(key, JSON.stringify({ picks, secs, at })); }, [on, key, picks, at, secs]);
  useEffect(() => { if (on) top.current?.scrollIntoView({ block: 'start' }); }, [on, at]);

  const hand = async () => {
    if (sent.current) return;
    sent.current = true;
    await savePart(id, part, { picks, secs, at: Date.now() });
    // 錯的題目排進平常的複習；讀解題沿用讀解的補救卡
    for (const [i, q] of qs.entries()) {
      const ok = isRight(q, picks[i]);
      const options = q.kind === 'read' ? q.p.questions[q.n].options : q.x.options;
      if (!ok) await submit({ kind: q.kind, ref: q.id, grade: 0, ms: 0, from: q.kind, keep: true, ...(picks[i] != null ? { picked: options[picks[i]!].text } : {}) });
    }
    draft.set(key, '');
    go(`exam-${id}-result`);
  };

  if (!on) {
    return (
      <>
        <PageHead title={`${NAME[id]}　${PARTS[part].zh}`} line="gap" back={{ hash: 'exam', zh: '回模擬考' }} sub={PARTS[part].what} />
        <Panel className="max-w-[36rem]">
          <p>{qs.length} 題，{PARTS[part].minutes} 分鐘。{part === 'listen' ? '找個安靜的地方或戴耳機，每題只播一次。' : '作答中不標假名，做完才看得到對錯。'}</p>
          <p className="mt-2 text-sm text-sub">時間到了可以繼續做完，成績會記下超過多久。中途離開也會留著。</p>
          <button type="button" className="btn btn-go mt-4" onClick={() => setOn(true)}>{saved ? `接著做（還剩 ${clock(limit - secs)}）` : '開始計時'}</button>
        </Panel>
      </>
    );
  }
  const q = qs[at];
  const left = picks.filter(p => p === null).length;
  const choose = (i: number) => setPicks(ps => ps.map((p, k) => (k === at ? i : p)));
  return (
    <div ref={top} className="scroll-mt-32">
      <header className="mb-3 mt-5 flex items-center justify-between gap-3">
        <h1 tabIndex={-1} className="text-lg font-bold outline-none">{PARTS[part].zh}　{at + 1}／{qs.length}</h1>
        <p className={`text-xl font-bold tabular-nums ${over ? 'text-no' : ''}`} role="timer">{over ? `超過 ${clock(secs - limit)}` : clock(limit - secs)}</p>
      </header>
      <Ask q={q} pick={picks[at]} onPick={choose} onNext={() => { if (at + 1 < qs.length) setAt(at + 1); }} last={at + 1 === qs.length} />
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {q.kind !== 'listen' && at > 0 && <button type="button" className="btn" onClick={() => setAt(at - 1)}>上一題</button>}
        {at + 1 < qs.length && (q.kind !== 'listen' || picks[at] !== null) && <button type="button" className={`btn ${picks[at] !== null ? 'btn-go' : ''}`} onClick={() => setAt(at + 1)}>{picks[at] === null ? '先跳過' : '下一題'}</button>}
        {(at + 1 === qs.length || left === 0) && <button type="button" className="btn btn-go" onClick={() => void hand()}>{left ? `交卷（還有 ${left} 題沒答）` : '交卷'}</button>}
      </div>
      {q.kind !== 'listen' && (
        <nav aria-label="題號" className="mt-5 flex flex-wrap gap-1.5">
          {qs.map((x, i) => <button key={x.id} type="button" aria-current={i === at ? 'step' : undefined} aria-label={`第 ${i + 1} 題${picks[i] === null ? '，還沒答' : ''}`} onClick={() => setAt(i)} className={`h-10 w-10 rounded-sign border-2 text-sm font-medium tabular-nums ${i === at ? 'border-ink bg-tactile text-[#122b3a]' : picks[i] === null ? 'border-rule bg-panel text-sub' : 'border-ink bg-panel'}`}>{i + 1}</button>)}
        </nav>
      )}
    </div>
  );
}

function Ask({ q, pick, onPick, onNext, last }: { q: MockQ; pick: number | null; onPick: (i: number) => void; onNext: () => void; last: boolean }) {
  if (q.kind === 'listen') return <><p className="mb-3 text-sm text-sub">{LISTEN[q.x.type].zh}　{LISTEN[q.x.type].what}</p><ListenCard key={q.id} x={q.x} exam onDone={(_ok, _ms, _plays, i) => onPick(i)} onNext={onNext} last={last} /></>;
  if (q.kind === 'quiz') {
    return (
      <Panel style={lineVar('gap')}>
        <p className="mb-2 text-sm font-medium text-sub">{QUIZ[q.x.type].zh}　<span lang="ja">{QUIZ[q.x.type].jp}</span>{q.x.type === 'narabe' ? '　★ 是哪一塊？' : ''}</p>
        <QuizStem x={q.x} mode="blind" />
        <Options x={q.x} pick={pick} show={false} onPick={onPick} mode="blind" />
      </Panel>
    );
  }
  const it = q.p.questions[q.n];
  return (
    <div className="paper grid items-start gap-4 lg:grid-cols-[1.1fr_1fr]" style={lineVar('read')}>
      <div className="grid gap-4">{q.p.docs.map((d, i) => <Doc key={i} p={q.p} d={d} lit={() => []} zh={false} onPeek={() => {}} />)}</div>
      <Panel>
        <h2 className="text-lg font-bold"><JP src={it.ask} mode="blind" /></h2>
        <Options x={{ type: 'bunpo', options: it.options }} pick={pick} show={false} onPick={onPick} mode="blind" />
      </Panel>
    </div>
  );
}

/** 一科的分數：範圍畫成一條，19 分畫線 */
export function ScoreBar({ s, zh, pass = PASS_EACH, max = 60 }: { s: Pick<Score, 'lo' | 'mid' | 'hi'> | null; zh: string; pass?: number; max?: number }) {
  const at = (x: number) => `${(x / max) * 100}%`;
  return (
    <div>
      <p className="flex items-baseline justify-between text-sm"><b>{zh}</b><span className="tabular-nums">{s ? <>約 <b className="text-lg">{s.lo}–{s.hi}</b>／{max}</> : '還沒有資料'}</span></p>
      <div className="relative mt-1 h-3 rounded-full bg-ink/12" role="img" aria-label={s ? `${zh}：估計 ${s.lo} 到 ${s.hi} 分，滿分 ${max}，門檻 ${pass}` : `${zh}：還沒有資料`}>
        {s && <span className={`absolute inset-y-0 rounded-full ${s.lo >= pass ? 'bg-ok' : s.hi >= pass ? 'bg-soso' : 'bg-no'}`} style={{ left: at(s.lo), width: `max(6px, ${((s.hi - s.lo) / max) * 100}%)` }} />}
        <span className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: at(pass) }} />
      </div>
    </div>
  );
}

function Review({ id }: { id: MockId }) {
  const all = useMocks();
  const [open, setOpen] = useState<PartId | null>(null);
  if (!all) return <PageHead title="成績" line="gap" />;
  const r = all[id] ?? {};
  const s = scores(id, r);
  const weak = weakest(id, r);
  const todo = PART_IDS.filter(p => !r[p]);
  const sum = (k: 'lo' | 'mid' | 'hi') => (Object.values(s) as (Score | null)[]).reduce((n, x) => n + (x?.[k] ?? 0), 0);
  return (
    <>
      <PageHead title={`${NAME[id]}的成績`} line="gap" back={{ hash: 'exam', zh: '回模擬考' }} />
      <div className="grid items-start gap-5 md:grid-cols-2">
        <Panel>
          <h2 className="font-bold">換算成日檢分數，大概在哪</h2>
          <div className="mt-3 grid gap-4">
            {(Object.keys(SUBJECT_ZH) as Subject[]).map(k => <ScoreBar key={k} s={s[k]} zh={SUBJECT_ZH[k]} />)}
            {todo.length === 0 && <ScoreBar zh="總分" pass={PASS_TOTAL} max={180} s={{ lo: sum('lo'), mid: sum('mid'), hi: sum('hi') }} />}
          </div>
          <p className="mt-3 text-sm text-sub">直線是及格門檻。題目只有正式考試的一半，所以寫成範圍：同樣的程度再考一次，十次有八次會落在裡面。正式計分用等化，官方不公布換算表，這裡是用答對率估的。</p>
          {todo.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{todo.map(p => <a key={p} href={`#exam-${id}-${p}`} className="btn btn-go">做{PARTS[p].zh}</a>)}</div>}
        </Panel>
        <Panel>
          <h2 className="font-bold">接下來一週先補這些</h2>
          {weak.length === 0 ? <p className="mt-2">{Object.keys(r).length ? '沒有哪一種題型特別弱，照平常的路線走。' : '做完至少一段就會出現。'}</p> : (
            <ol className="mt-2 grid gap-3">
              {weak.map(w => (
                <li key={w.type} className="border-l-4 border-no pl-3">
                  <p><b>{w.zh}</b>　<span className="text-sm text-sub">{w.total} 題對 {w.ok} 題</span></p>
                  <p className="text-sm">{w.todo}</p>
                  <a href={`#${w.hash}`} className="inline-flex min-h-10 items-center text-sm font-bold underline">去練</a>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-2 text-sm text-sub">錯的題目已經排進平常的複習，這幾天會再遇到。</p>
        </Panel>
      </div>
      {PART_IDS.filter(p => r[p]).map(p => {
        const qs = questions(id, p), res = r[p]!;
        return (
          <section key={p} className="mt-6">
            <button type="button" aria-expanded={open === p} className="btn" onClick={() => setOpen(open === p ? null : p)}>{open === p ? '收起' : '看解析'}：{PARTS[p].zh}（{qs.filter((q, i) => isRight(q, res.picks[i])).length}／{qs.length}，用了 {clock(res.secs)}{res.secs > PARTS[p].minutes * 60 ? `，超過 ${clock(res.secs - PARTS[p].minutes * 60)}` : ''}）</button>
            {open === p && <ol className="mt-3 grid gap-4">{qs.map((q, i) => <Answer key={q.id} q={q} n={i + 1} pick={res.picks[i]} />)}</ol>}
          </section>
        );
      })}
    </>
  );
}

function Answer({ q, n, pick }: { q: MockQ; n: number; pick: number | null }) {
  const ok = isRight(q, pick);
  const head = <p className="mb-2 flex items-center gap-2 text-sm font-medium text-sub"><Mark v={ok ? 'natural' : 'misread'} size={20} label={`第 ${n} 題`} />{pick === null && '沒有作答'}</p>;
  if (q.kind === 'quiz') return <li><Panel>{head}<QuizStem x={q.x} /><Options x={q.x} pick={pick} show onPick={() => {}} /><p className="mt-3">{q.x.why}</p></Panel></li>;
  if (q.kind === 'read') {
    const it = q.p.questions[q.n];
    return <li><Panel>{head}<p className="font-bold"><JP src={it.ask} /></p><Options x={{ type: 'bunpo', options: it.options }} pick={pick} show onPick={() => {}} /><p className="mt-3">{it.options.find(o => o.ok)!.why}{pick !== null && !ok && <span className="block text-sm text-sub">你選的：{it.options[pick].why}</span>}</p><a href={`#read-${q.p.id}`} className="mt-1 inline-flex min-h-10 items-center text-sm font-bold underline">讀整篇</a></Panel></li>;
  }
  return <li className="grid gap-3"><Panel>{head}{q.x.ask && <p className="font-bold"><JP src={q.x.ask.jp} /></p>}<Options x={{ type: 'bunpo', options: q.x.options }} pick={pick} show onPick={() => {}} /><p className="mt-3">{q.x.options.find(o => o.ok)!.why}{pick !== null && !ok && <span className="block text-sm text-sub">你選的：{q.x.options[pick].why}</span>}</p></Panel><Script x={q.x} /></li>;
}
