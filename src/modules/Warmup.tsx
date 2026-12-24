import { useEffect, useMemo, useRef, useState } from 'react';
import { WARMUP_LENGTH, nextQuestion, type Asked, type Picked } from '../core/warmup.ts';
import { weakestAxis, type TagStat } from '../core/weakness.ts';
import { blindSpots } from '../data/content.ts';
import { TAGS, type GrammarTag } from '../data/types.ts';
import { finishStation, submit } from '../store/actions.ts';
import { dayIndex, db } from '../store/db.ts';
import { useAxes } from '../store/hooks.ts';
import { autoGrade } from '../core/srs.ts';
import { Mark, NextStop, PageHead, Panel, Radar } from '../ui/bits.tsx';
import { JP, Speak } from '../ui/jp.tsx';
import { useKeys } from '../ui/keys.ts';
import { draft } from '../ui/router.ts';

const shuffle = <T,>(a: T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/** 做到一半重新整理，回來接著做；過了凌晨 4 點就重新開始 */
const load = (): Asked[] => {
  try {
    const d = JSON.parse(draft.get('warmup') || 'null');
    return d?.day === dayIndex() && Array.isArray(d.asked) && d.asked.length < WARMUP_LENGTH ? d.asked : [];
  } catch {
    return [];
  }
};

export function Warmup() {
  const [asked, setAsked] = useState<Asked[]>(load);
  const [start, setStart] = useState<{ stats: Map<GrammarTag, TagStat>; recent: Set<string> } | null>(null);
  const [now, setNow] = useState<Picked | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    void (async () => {
      const [tags, logs] = await Promise.all([db.tags.toArray(), db.logs.where('day').aboveOrEqual(dayIndex() - 2).toArray()]);
      const s = { stats: new Map(tags.map(t => [t.tag, t])), recent: new Set(logs.filter(l => l.card.startsWith('drill:')).map(l => l.card.slice(6))) };
      setStart(s);
      setNow(nextQuestion(blindSpots, asked, s.stats, s.recent));
    })();
    // 只在開始（或再做一輪）時抽題；之後由 advance 決定
  }, [round]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!start) return <PageHead title="先補洞，再衝 N3" line="gap" />;
  if (!now) return <Result asked={asked} again={() => { draft.set('warmup', ''); setAsked([]); setStart(null); setRound(r => r + 1); }} />;

  const advance = (a: Asked) => {
    const list = [...asked, a];
    draft.set('warmup', list.length < WARMUP_LENGTH ? JSON.stringify({ day: dayIndex(), asked: list }) : '');
    if (list.length === WARMUP_LENGTH) void finishStation('warmup');
    setAsked(list);
    setNow(nextQuestion(blindSpots, list, start.stats, start.recent));
  };
  return (
    <>
      <PageHead title="先補洞，再衝 N3" line="gap" sub={`第 ${asked.length + 1}／${WARMUP_LENGTH} 題。不會就選「不確定」，不用猜。`} />
      <ol className="mb-4 flex gap-1.5" aria-label="這一輪的結果">
        {Array.from({ length: WARMUP_LENGTH }, (_, i) => (
          <li key={i} className={`h-2 flex-1 rounded-full ${asked[i] ? (asked[i].ok ? 'bg-ok' : 'bg-no') : i === asked.length ? 'bg-ink' : 'bg-rule'}`}>
            <span className="sr-only">{asked[i] ? `第 ${i + 1} 題${asked[i].ok ? '答對' : '答錯'}` : ''}</span>
          </li>
        ))}
      </ol>
      <Question key={now.q.id} now={now} onDone={advance} />
    </>
  );
}

export function Question({ now: { spot, q, probing }, onDone, from = 'warmup' }: { now: Picked; onDone: (a: Asked) => void; from?: 'warmup' | 'gaps' }) {
  const options = useMemo(() => shuffle(q.options), [q]);
  const right = q.options.find(o => o.ok)!;
  const [picked, setPicked] = useState<number | null>(null); // -1＝不確定
  const [guessed, setGuessed] = useState(false);
  const t0 = useRef(performance.now());
  const next = useRef<HTMLButtonElement>(null);
  const ok = picked !== null && picked >= 0 && options[picked].ok;

  const choose = (i: number) => {
    if (picked !== null) return; // 連點兩下只算一次
    setPicked(i);
    const correct = i >= 0 && options[i].ok;
    void submit({
      kind: 'drill', ref: q.id, tag: spot.tag, from, weight: i < 0 ? 1 : 0.7, ms: performance.now() - t0.current,
      grade: autoGrade({ correct, guessed: false, hintUsed: false, ms: performance.now() - t0.current, medianMs: 9000, reps: 0 }),
      picked: i >= 0 && !correct ? options[i].text : undefined,
    });
  };
  useEffect(() => { if (picked !== null) next.current?.focus(); }, [picked]);
  useKeys(k => {
    const i = Number(k) - 1;
    if (picked !== null || !Number.isInteger(i) || i < 0 || i > options.length) return false;
    choose(i === options.length ? -1 : i);
  });
  const admit = () => {
    if (guessed) return;
    setGuessed(true);
    void submit({ kind: 'drill', ref: q.id, tag: spot.tag, from, grade: 0, ms: 0 });
  };
  const filled = q.jp.includes('（　）') ? q.jp.replace('（　）', `{${right.text}}`) : q.jp;

  return (
    <Panel>
      <p className="mb-2 text-sm font-medium text-sub">{probing ? `剛剛答錯，退一步看基礎：${TAGS[spot.tag].zh}` : TAGS[spot.tag].zh}</p>
      <div className="text-xl font-medium sm:text-2xl"><JP src={picked === null ? q.jp : filled} peek /></div>
      <p className="mt-1 text-sub">{q.zh}</p>
      <div className="mt-4 grid gap-2.5" role="group" aria-label="選項">
        {options.map((o, i) => {
          const shown = picked !== null && (o.ok || i === picked);
          return (
            <button key={o.text} type="button" disabled={picked !== null} onClick={() => choose(i)}
              className={`btn w-full justify-start text-left text-lg font-medium disabled:opacity-100 ${shown ? (o.ok ? 'border-ok' : 'border-no') : picked !== null ? 'border-rule text-sub' : ''}`}>
              <span aria-hidden="true" className="w-5 shrink-0 text-sm text-sub">{i + 1}</span>
              <span className="min-w-0 flex-1"><JP src={o.text} /></span>
              {shown && <Mark v={o.ok ? 'natural' : 'misread'} label={o.ok ? '正解' : '你選的'} size={22} />}
            </button>
          );
        })}
        <button type="button" disabled={picked !== null} onClick={() => choose(-1)} className="btn btn-quiet justify-start disabled:opacity-60">
          <span aria-hidden="true" className="w-5 shrink-0 text-left text-sm text-sub">{options.length + 1}</span>不確定
        </button>
      </div>
      {picked !== null && (
        <div className="a-rise mt-4 border-t border-rule pt-4" role="status">
          {picked >= 0 && !ok && <p className="mb-2"><b className="text-no">你選的：</b>{options[picked].why}</p>}
          <p><b className="text-ok">正解：</b>{right.why}</p>
          <p className="mt-2 text-sm text-sub">{ok && !guessed ? spot.rule_zh : `${spot.rule_zh}　已做成補救卡，明天排在最前面。`}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button ref={next} type="button" className="btn btn-go" onClick={() => onDone({ id: q.id, tag: spot.tag, level: q.level, ok: ok && !guessed })}>繼續</button>
            <Speak src={q.jp.replace('（　）', right.text)}>聽整句</Speak>
            {ok && !guessed && <button type="button" className="btn btn-quiet btn-sm" onClick={admit}>其實是猜的</button>}
          </div>
        </div>
      )}
    </Panel>
  );
}

function Result({ asked, again }: { asked: Asked[]; again: () => void }) {
  const axes = useAxes();
  const ok = asked.filter(a => a.ok).length;
  const wrong = asked.filter(a => !a.ok).map(a => ({ a, spot: blindSpots.find(s => s.tag === a.tag)! }));
  const weak = weakestAxis(axes);
  return (
    <>
      <PageHead title={`暖身完成，答對 ${ok}／${asked.length} 題`} line="gap" sub={wrong.length ? `答錯的 ${wrong.length} 題已經做成補救卡，明天排在最前面。` : '全對。下次會直接從 N3 考法開始。'} />
      <div className="grid items-start gap-5 md:grid-cols-[auto_1fr]">
        <Panel className="justify-self-center"><Radar axes={axes} size={300} labels />{weak && <p className="mt-1 text-center text-sm">目前最弱的是<b>{weak.zh}</b></p>}</Panel>
        <div>
          <ul className="grid gap-3">
            {wrong.map(({ a, spot }) => {
              const q = spot.drills.find(d => d.id === a.id)!;
              const right = q.options.find(o => o.ok)!;
              return (
                <li key={a.id} className="border-l-4 border-no bg-panel px-4 py-3">
                  <JP src={q.jp.includes('（　）') ? q.jp.replace('（　）', `{${right.text}}`) : q.jp} className="text-lg" />
                  <p className="text-sm">{right.why}</p>
                  <a href={`#gaps-${spot.id}`} className="text-sm font-bold underline">看「{spot.title}」的完整說明</a>
                </li>
              );
            })}
          </ul>
          <NextStop here="warmup" onStay={again}><button type="button" className="btn" onClick={again}>再做 10 題</button></NextStop>
        </div>
      </div>
    </>
  );
}
