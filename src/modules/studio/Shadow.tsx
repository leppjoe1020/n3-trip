import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { withPitch } from '../../core/prosody.ts';
import { lengthOf, pickLines } from '../../core/pool.ts';
import { plain } from '../../core/ruby.ts';
import { split } from '../../core/split.ts';
import { checklist, moraCount, pauseCount, timeline, type CheckItem } from '../../core/shadow.ts';
import { MIC_HELP, advise, record, type MicError, type Recording, type Take } from '../../speech/recorder.ts';
import { rateFor, say, stop } from '../../speech/speak.ts';
import { finishStation, submit } from '../../store/actions.ts';
import { touch } from '../../store/clock.ts';
import { dayIndex, db } from '../../store/db.ts';
import { useLibrary } from '../../store/library.ts';
import { setPrefs, usePrefs } from '../../store/prefs.ts';
import { Mark, NextStop, Panel, Segment, lineVar } from '../../ui/bits.tsx';
import { receive, sendTo } from '../../ui/handoff.ts';
import { JP, Speak } from '../../ui/jp.tsx';
import { Pitch } from '../../ui/Pitch.tsx';
import { draft } from '../../ui/router.ts';
import type { PitchTable } from '../Studio.tsx';

const GOAL = 3;
const SPEEDS = [
  { v: 5, zh: '慢 5' },
  { v: 6.5, zh: '一般 6.5' },
  { v: 8, zh: '自然 8' },
];
type Style = 'echo' | 'sync';
type Phase = { kind: 'idle' } | { kind: 'count'; n: number } | { kind: 'listen' } | { kind: 'speak' };
interface Item { id: string; jp: string; zh: string }

export function Shadow({ pitch }: { pitch: PitchTable }) {
  const lib = useLibrary();
  const known = useLiveQuery(async () => new Set((await db.cards.where('kind').equals('ctx').toArray()).map(c => c.ref)), []);
  const [round, setRound] = useState(0);
  const [n, setN] = useState(0);
  const [handed] = useState(() => {
    const p = receive();
    return p ? { id: 'own', ...p } : null;
  });
  useEffect(() => draft.set('studio.line', ''), []); // 拿到就清掉，下次進來才會是新的句子
  const items = useMemo<Item[] | null>(() => {
    if (!known) return null;
    const rest = pickLines(lib.lines, known, dayIndex() * 10 + round, GOAL + 1, l => /^(c\d+\.(travel|anime)|m\d+\.\d\.0)$/.test(l.id) && lengthOf(l.jp) >= 10 && lengthOf(l.jp) <= 26);
    return (handed && round === 0 ? [handed, ...rest] : rest).slice(0, GOAL);
  }, [known === undefined, lib, round]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!items) return null;
  const more = () => { setN(0); setRound(r => r + 1); };
  if (n >= items.length) {
    return (
      <Panel>
        <h2 className="text-xl font-bold">跟完 {items.length} 句</h2>
        <p>自評有 ✕ 的句子，明天會以「看中文說日文」的卡片再出現。</p>
        <NextStop here="shadow" onStay={more}><button type="button" className="btn" onClick={more}>再練 3 句</button></NextStop>
      </Panel>
    );
  }
  const next = () => {
    if (n + 1 === items.length) void finishStation('shadow');
    setN(n + 1);
  };
  return <Drill key={`${round}.${n}`} item={items[n]} nth={n + 1} total={items.length} pitch={pitch} onDone={next} />;
}

const wait = (ms: number) => new Promise<void>(ok => setTimeout(ok, ms));

function Drill({ item, nth, total, pitch, onDone }: { item: Item; nth: number; total: number; pitch: PitchTable; onDone: () => void }) {
  const { loops, slow, mode } = usePrefs();
  const [target, setTarget] = useState(6.5);
  const [style, setStyle] = useState<Style>('echo');
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [loop, setLoop] = useState(0);
  const [lit, setLit] = useState(-1);
  const [silent, setSilent] = useState(false);
  const [played, setPlayed] = useState(false);
  const token = useRef(0);
  const raf = useRef(0);

  // 收錄的句子用人工標記；翻譯機推算出來的句子沒有標記，用規則切塊、補上認得的讀音，拍數才算得準
  const lib = useLibrary();
  const chunks = useMemo(() => split(plain(item.jp), lib.readings, lib.known).chunks, [item, lib]);
  const contour = pitch[plain(item.jp)];
  const per = useMemo(() => withPitch(chunks, contour), [chunks, contour]);
  const items = useMemo(() => checklist(chunks, contour), [chunks, contour]);
  const offsets = useMemo(() => per.reduce<number[]>((a, ms) => [...a, a.at(-1)! + ms.length], [0]), [per]);

  /** 節拍條從現在開始跑 */
  const beat = (rate: number) => {
    cancelAnimationFrame(raf.current);
    const { at, total: ms } = timeline(chunks, rate);
    const t0 = performance.now();
    const step = () => {
      const t = performance.now() - t0;
      if (t > ms) return setLit(-1);
      setLit(at.findLastIndex(x => x <= t));
      raf.current = requestAnimationFrame(step);
    };
    step();
    return ms;
  };
  const halt = () => {
    token.current++;
    cancelAnimationFrame(raf.current);
    stop();
    setLit(-1);
    setLoop(0);
    setPhase({ kind: 'idle' });
  };
  useEffect(() => () => { token.current++; cancelAnimationFrame(raf.current); stop(); }, []);

  const run = async () => {
    const mine = ++token.current;
    const on = () => token.current === mine;
    for (let i = 1; i <= loops; i++) {
      setLoop(i);
      for (let k = i === 1 ? 3 : 1; k > 0; k--) {
        setPhase({ kind: 'count', n: k });
        await wait(600);
        if (!on()) return;
      }
      touch();
      setPhase({ kind: style === 'sync' ? 'speak' : 'listen' });
      const r = await say(item.jp, { rate: rateFor(target), exact: true, key: 'shadow', onStart: () => beat(target) });
      if (!on()) return;
      if (r.layer === 'text') { // 沒有任何聲音：節拍條自己跑，當節拍器用
        setSilent(true);
        await wait(beat(target));
        if (!on()) return;
      }
      if (style === 'echo') {
        setPhase({ kind: 'speak' });
        await wait(180);
        if (!on()) return;
        await wait(beat(target) + 500);
        if (!on()) return;
      }
      setPlayed(true);
    }
    halt();
  };
  const busy = phase.kind !== 'idle';

  return (
    <div className="grid gap-5" style={lineVar('studio')}>
      <Panel>
        <p className="text-sm font-medium text-sub">第 {nth}／{total} 句</p>
        <div className="mt-1 text-2xl font-medium"><JP src={item.jp} peek /></div>
        {item.zh && <p className="text-sub">{item.zh}</p>}
        <div className="mt-3 flex flex-wrap items-end gap-x-3 gap-y-2" aria-label="節拍條">
          {per.map((ms, i) => <Pitch key={i} ms={ms} kana={mode !== 'blind'} lit={lit >= offsets[i] && lit < offsets[i + 1] ? lit - offsets[i] : -1} />)}
        </div>

        <div className="mt-4 grid gap-3 border-t border-rule pt-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
            <span className="flex items-center gap-2"><span className="font-bold">目標語速</span><Segment label="目標語速，每秒幾拍" value={target} onChange={v => { halt(); setTarget(v); }} options={SPEEDS} className="[&>button[aria-pressed=true]]:bg-ink [&>button[aria-pressed=true]]:text-panel" /><span className="text-sub">拍／秒</span></span>
            <span className="flex items-center gap-2"><span className="font-bold">循環</span><Segment label="循環次數" value={loops} onChange={v => { halt(); setPrefs({ loops: v }); }} options={[1, 2, 3, 5].map(v => ({ v, zh: `${v}` }))} className="[&>button[aria-pressed=true]]:bg-ink [&>button[aria-pressed=true]]:text-panel" /><span className="text-sub">次</span></span>
            <span className="flex items-center gap-2"><span className="font-bold">方式</span><Segment label="跟讀方式" value={style} onChange={v => { halt(); setStyle(v); }} options={[{ v: 'echo' as Style, zh: '聽完再說' }, { v: 'sync' as Style, zh: '同步跟' }]} className="[&>button[aria-pressed=true]]:bg-ink [&>button[aria-pressed=true]]:text-panel" /></span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={`btn min-w-44 ${busy ? '' : 'btn-go'}`} onClick={() => (busy ? halt() : void run())}>{busy ? '停止' : played ? '再跟一輪' : '開始跟讀'}</button>
            <Speak src={item.jp} rate={slow} id="shadow-slow" className="btn">慢速聽一次</Speak>
            <button type="button" className="btn btn-quiet" onClick={() => sendTo('studio-split', item)}>拆開來看</button>
            <p role="status" aria-live="assertive" className="ml-auto flex min-h-12 items-center gap-2 text-lg font-bold">
              {phase.kind === 'count' && <span className="text-4xl tabular-nums leading-none">{phase.n}</span>}
              {phase.kind === 'listen' && '先聽'}
              {phase.kind === 'speak' && <span className="bg-tactile px-3 py-1 text-[#122b3a]">{style === 'sync' ? '一起說' : '換你說'}</span>}
              {busy && <span className="text-sm font-medium text-sub">{loop}／{loops}</span>}
            </p>
          </div>
          {silent && <p className="text-sm text-sub">這台裝置沒有聲音可播，節拍條會照目標語速走，跟著亮點唸。</p>}
        </div>
      </Panel>
      <Compare item={item} chunksInfo={{ moras: moraCount(chunks), pauses: pauseCount(chunks) }} target={target} onBefore={halt} />
      <SelfCheck item={item} items={items} onDone={() => { halt(); onDone(); }} last={nth === total} />
    </div>
  );
}

/** 錄自己的聲音，和原音前後對照，並量出語速與停頓 */
function Compare({ item, chunksInfo, target, onBefore }: { item: Item; chunksInfo: { moras: number; pauses: number }; target: number; onBefore: () => void }) {
  const [state, setState] = useState<'idle' | 'count' | 'rec' | 'work'>('idle');
  const [take, setTake] = useState<Take | null>(null);
  const [err, setErr] = useState<MicError | null>(null);
  const [mine, setMine] = useState(false);
  const rec = useRef<Recording | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const audio = useRef<HTMLAudioElement | null>(null);
  const alive = useRef(true);
  const url = useRef<string | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
      rec.current?.cancel(); // 離開頁面就放掉麥克風
      audio.current?.pause();
      if (url.current) URL.revokeObjectURL(url.current);
    };
  }, []);

  const finish = async () => {
    clearTimeout(timer.current);
    const r = rec.current;
    if (!r) return;
    rec.current = null;
    setState('work');
    const t = await r.stop();
    if (!alive.current) return URL.revokeObjectURL(t.url);
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = t.url;
    setTake(t);
    setState('idle');
  };
  const begin = async () => {
    onBefore();
    setErr(null);
    setState('count');
    try {
      const r = await record();
      if (!alive.current) return r.cancel();
      rec.current = r;
      touch();
      setState('rec');
      // 忘了按停也會自己停：目標長度的 2.5 倍再加 2 秒
      timer.current = setTimeout(() => void finish(), (chunksInfo.moras / target) * 2500 + 2000);
    } catch (e) {
      if (!alive.current) return;
      setErr(typeof e === 'string' ? (e as MicError) : 'unsupported');
      setState('idle');
    }
  };
  const playMine = () => new Promise<void>(ok => {
    if (!take) return ok();
    audio.current?.pause();
    const a = new Audio(take.url);
    audio.current = a;
    setMine(true);
    const end = () => { setMine(false); ok(); };
    a.onended = end;
    a.onpause = end;
    a.onerror = end;
    a.play().catch(end);
  });
  const both = async () => {
    const r = await say(item.jp, { rate: rateFor(target), exact: true, key: 'compare' });
    if (!r.cut && alive.current) await playMine();
  };
  const a = take?.analysis && advise(take.analysis, chunksInfo.moras, target, chunksInfo.pauses);

  return (
    <Panel>
      <h2 className="font-bold">錄下來對照</h2>
      <p className="text-sm text-sub">錄音只留在這個分頁，不會上傳。戴耳機錄，才不會收到原音。</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {state === 'rec'
          ? <button type="button" className="btn border-no text-no" onClick={() => void finish()}>說完了，停止錄音</button>
          : <button type="button" className="btn" disabled={state !== 'idle'} onClick={() => void begin()}>{state === 'count' ? '等待麥克風' : state === 'work' ? '整理中' : take ? '重錄一次' : '錄一次自己的'}</button>}
        {take && state === 'idle' && <button type="button" className="btn btn-go" onClick={() => void both()}>原音和我的連著播</button>}
        {take && state === 'idle' && <button type="button" className="btn btn-quiet" onClick={() => { stop(); void playMine(); }}>{mine ? '播放中' : '只聽我的'}</button>}
      </div>
      {err && <p role="alert" className="mt-3 border-l-4 border-no pl-3 text-sm">{MIC_HELP[err]}</p>}
      {take && !take.analysis && <p className="mt-3 text-sm text-soso">幾乎沒錄到聲音。靠近麥克風一點，再錄一次。</p>}
      {take?.analysis && a && (
        <div className="mt-4 grid gap-2">
          <Envelope a={take.analysis} />
          <p>{a.speed !== 'unsure' && <><b className="tabular-nums">{a.rate.toFixed(1)}</b> 拍／秒，目標 {target}。</>}{a.text}</p>
          <p className="text-xs text-sub">這裡只量節奏和停頓，發音像不像要靠你自己連著聽。</p>
        </div>
      )}
    </Panel>
  );
}

function Envelope({ a }: { a: NonNullable<Take['analysis']> }) {
  const n = a.envelope.length;
  const mid = 26;
  const top = a.envelope.map((v, i) => `${((i / (n - 1)) * 600).toFixed(1)},${(mid - v * 22).toFixed(1)}`);
  const bottom = a.envelope.map((v, i) => `${((i / (n - 1)) * 600).toFixed(1)},${(mid + v * 22).toFixed(1)}`).reverse();
  return (
    <svg viewBox="0 0 600 66" className="w-full max-w-[40rem]" role="img" aria-label={`你的錄音長 ${a.spoken.toFixed(1)} 秒，中間停了 ${a.pauses.length} 次`}>
      <polygon points={[...top, ...bottom].join(' ')} fill="var(--line)" fillOpacity="0.75" />
      {a.pauses.map(([s, e], i) => {
        const x = (s / a.spoken) * 600, w = ((e - s) / a.spoken) * 600;
        return <g key={i}><rect x={x} y="2" width={w} height="48" fill="var(--gap)" fillOpacity="0.2" /><text x={x + w / 2} y="63" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--ink)">停 {(e - s).toFixed(1)} 秒</text></g>;
      })}
    </svg>
  );
}

const RATE = [
  { v: 'natural' as const, zh: '做到了' },
  { v: 'awkward' as const, zh: '差一點' },
  { v: 'misread' as const, zh: '沒做到' },
];
function SelfCheck({ item, items, onDone, last }: { item: Item; items: CheckItem[]; onDone: () => void; last: boolean }) {
  const [got, setGot] = useState<Partial<Record<CheckItem['id'], (typeof RATE)[number]['v']>>>({});
  const t0 = useRef(performance.now());
  const done = items.every(i => got[i.id]);
  const send = () => {
    const vs = items.map(i => got[i.id]!);
    const grade = vs.includes('misread') ? 0 : vs.includes('awkward') ? 1 : 2;
    if (item.id !== 'own') void submit({ kind: 'line', ref: item.id, grade, ms: performance.now() - t0.current, from: 'shadow' });
    onDone();
  };
  return (
    <Panel>
      <h2 className="font-bold">自評三件事</h2>
      <ul className="mt-2 grid gap-4">
        {items.map(i => (
          <li key={i.id} className="grid gap-2 border-t border-rule pt-3 sm:grid-cols-[1fr_auto] sm:items-center">
            <div><p className="font-bold">{i.zh}</p>{i.tips.map(t => <p key={t} className="text-sm">{t}</p>)}</div>
            <div role="group" aria-label={i.zh} className="flex gap-1.5">
              {RATE.map(r => (
                <button key={r.v} type="button" aria-pressed={got[i.id] === r.v} onClick={() => setGot(g => ({ ...g, [i.id]: r.v }))}
                  className={`btn btn-sm flex-col gap-0 px-2.5 py-1 text-xs ${got[i.id] === r.v ? 'border-ink bg-ground' : 'border-rule'}`}><Mark v={r.v} label="" size={20} />{r.zh}</button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-go mt-4" disabled={!done} onClick={send}>{last ? '完成跟讀' : '下一句'}</button>
      {!done && <span className="ml-3 text-sm text-sub">三項都選了才能往下。</span>}
    </Panel>
  );
}
