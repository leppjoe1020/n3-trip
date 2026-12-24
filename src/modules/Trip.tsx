import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { gradeFree, type FreeResult } from '../core/grade.ts';
import { align, plain } from '../core/ruby.ts';
import { LEVELS } from '../core/translate.ts';
import { missions } from '../data/content.ts';
import type { Line, Markup, Mission, MissionOption, MissionTurn } from '../data/types.ts';
import { canListen, listen } from '../speech/recognize.ts';
import { say, stop } from '../speech/speak.ts';
import { enroll, finishStation, saveMission, submit } from '../store/actions.ts';
import { useDay, useMissions, useSettings } from '../store/hooks.ts';
import { useLibrary } from '../store/library.ts';
import { DiffView } from '../ui/DiffView.tsx';
import { Mark, NextStop, PageHead, Panel, Segment, lineVar } from '../ui/bits.tsx';
import { JP, Speak, SpeechNotice } from '../ui/jp.tsx';
import { useKeys } from '../ui/keys.ts';
import { draft } from '../ui/router.ts';
import { Stamp, Stars } from '../ui/stamps.tsx';

export function Trip({ arg }: { arg: string }) {
  const m = missions.find(x => x.id === arg);
  return m ? <Play key={m.id} m={m} /> : <TripMap />;
}

const code = (m: Mission) => `T${m.id.slice(1)}`;

/* ───────────── 路線圖：12 站環狀線 ───────────── */
function TripMap() {
  const done = useMissions();
  const next = missions.find(m => !done.has(m.id)) ?? null;
  return (
    <>
      <PageHead title="獨旅現場模擬" line="trip" sub="每一站三段對話。講得自然就過關，講錯對方真的會誤會。想先去哪一站都可以。" />
      <div style={lineVar('trip')} className="relative md:py-6">
        {/* 寬螢幕：左邊往下、右邊往上，繞成一圈 */}
        <span aria-hidden="true" className="absolute inset-y-0 left-[11px] hidden w-[calc(50%+28px)] rounded-[28px] border-8 border-line md:block" />
        <ol className="relative grid gap-y-1 md:grid-cols-2 md:gap-x-10">
        {missions.map((m, i) => {
          const d = done.get(m.id);
          const here = m === next;
          return (
            <li key={m.id} className="relative pl-9 md:[grid-area:var(--spot)]" style={{ '--spot': i < 6 ? `${i + 1} / 1` : `${12 - i} / 2` } as CSSProperties}>
              <span aria-hidden="true" className={`absolute left-[11px] w-2 bg-line md:hidden ${i === 0 ? 'top-1/2' : 'top-0'} ${i === missions.length - 1 ? 'bottom-1/2' : '-bottom-1'}`} />
              <span aria-hidden="true" className={`absolute left-[3px] top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border-[5px] border-line ${d ? 'bg-line' : here ? 'bg-tactile' : 'bg-panel'}`} />
              <a href={`#trip-${m.id}`} className={`flex min-h-[6.2rem] items-center gap-3 rounded-sign border bg-panel px-3 py-2 no-underline hover:border-ink ${here ? 'border-ink' : 'border-rule'}`}>
                <span className="grid shrink-0 place-items-center rounded-sign border-[3px] border-line px-1 py-0.5 text-sm font-bold leading-tight">{code(m)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-bold leading-snug">{m.title_zh}</span>
                  <span lang="ja" className="block text-sm text-sub"><JP src={align(m.kanji, m.kana) ?? m.kana} /></span>
                  {here && <span className="mt-0.5 inline-block bg-tactile px-1.5 text-xs font-bold text-[#122b3a]">建議下一站</span>}
                  {d && <Stars n={d.stars} />}
                </span>
                <Stamp m={m} stars={d?.stars ?? 0} size={74} />
              </a>
            </li>
          );
        })}
        </ol>
      </div>
    </>
  );
}

/* ───────────── 對話 ───────────── */
interface Bubble extends Line {
  who: string | null; // null＝自己
  raw?: boolean; // 自己打的字：不是標記語法，原樣顯示
}
type Mode = 'pick' | 'type' | 'talk';
type Outcome = { kind: 'pick'; o: MissionOption } | { kind: 'free'; text: string; r: FreeResult };

const shuffle = <T,>(a: T[]) => a.map(v => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map(x => x[1]);

function Play({ m }: { m: Mission }) {
  const { autoplay } = useSettings();
  const lib = useLibrary();
  const [turn, setTurn] = useState(0);
  const [log, setLog] = useState<Bubble[]>([]);
  const [mode, setMode] = useState<Mode>('pick');
  const [out, setOut] = useState<Outcome | null>(null);
  const [hints, setHints] = useState(false);
  const flags = useRef({ hinted: false, clean: true, tries: 0 });
  const [end, setEnd] = useState<0 | 1 | 2 | 3>(0);
  const t = m.turns[turn];
  const options = useMemo(() => shuffle(t.options), [t]);
  const t0 = useRef(performance.now());
  const foot = useRef<HTMLDivElement>(null);

  // 進到新的一段：對方先開口
  useEffect(() => {
    t0.current = performance.now();
    if (autoplay) void say(t.npc.jp, { key: `${m.id}.${turn}.npc` });
  }, [turn, m]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => stop, []);
  useEffect(() => { if (turn > 0 || out) foot.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [turn, out]);

  const natural = t.options.find(o => o.verdict === 'natural')!;
  const ref = (i = turn) => `${m.id}.${i}.${m.turns[i].options.findIndex(o => o.verdict === 'natural')}`;
  const verdict = out?.kind === 'pick' ? out.o.verdict : out?.r.verdict;
  const reply = out?.kind === 'pick' ? out.o.reply : out?.r.match?.reply;

  const answer = (o: Outcome) => {
    if (out) return;
    const v = o.kind === 'pick' ? o.o.verdict : o.r.verdict;
    const f = flags.current;
    const firstTry = f.tries++ === 0;
    if (v !== 'natural') f.clean = false;
    setOut(o);
    const back = o.kind === 'pick' ? o.o.reply : o.r.match?.reply;
    if (back && autoplay) void say(back.jp);
    if (!firstTry) return; // 重說只給回饋，不重複計分
    const tag = (o.kind === 'pick' ? o.o.tag : o.r.match?.tag) ?? t.options.find(x => x.tag)?.tag;
    void submit({
      kind: 'line', ref: ref(), tag, from: 'trip', ms: performance.now() - t0.current,
      weight: o.kind === 'pick' ? 0.7 : 1,
      grade: v === 'misread' ? 0 : v === 'awkward' || hints ? 1 : 2,
    });
  };
  const retry = () => { setOut(null); stop(); };
  const forward = () => {
    const mine: Bubble = out?.kind === 'free' && out.r.verdict === 'natural' ? { who: null, jp: out.text, zh: '', raw: true } : { who: null, jp: natural.jp, zh: natural.zh };
    const next = [...log, { who: t.npc.speaker, jp: t.npc.jp, zh: t.npc.zh }, mine];
    setOut(null);
    setHints(false);
    flags.current.tries = 0;
    if (turn < 2) { setLog(next); setTurn(turn + 1); return; }
    const stars = (1 + Number(flags.current.clean) + Number(!flags.current.hinted)) as 1 | 2 | 3;
    setLog([...next, { who: m.ending.speaker, jp: m.ending.jp, zh: m.ending.zh }]);
    if (autoplay) void say(m.ending.jp);
    void saveMission(m.id, stars);
    void finishStation('trip');
    setEnd(stars);
  };
  useKeys(k => {
    const i = Number(k) - 1;
    if (end || out || mode !== 'pick' || !(i >= 0 && i < options.length)) return false;
    answer({ kind: 'pick', o: options[i] });
  });

  return (
    <>
      <PageHead title={m.title_zh} line="trip" back={{ hash: 'trip', zh: '路線圖' }} sub={<>{m.scene_zh}<b className="block text-ink">目標：{m.goal_zh}</b></>} />
      <SpeechNotice />
      {m.safety_zh && <p className="mb-4 border-l-4 border-no bg-panel px-3 py-2 text-sm"><b>安全提醒</b>　{m.safety_zh}</p>}
      {m.fact && <Fact fact={m.fact} />}

      <div className="grid gap-3">
        {log.map((b, i) => <Say key={i} b={b} />)}
        {!end && <Say key={`npc${turn}`} b={{ who: t.npc.speaker, ...t.npc }} id={`${m.id}.${turn}.npc`} live />}
        {!end && out && <Say b={{ who: null, jp: out.kind === 'pick' ? out.o.jp : out.text, zh: out.kind === 'pick' ? out.o.zh : '', raw: out.kind === 'free' }} />}
        {!end && out && reply && <Say b={{ who: t.npc.speaker, ...reply }} live />}
      </div>

      {end ? <Arrived m={m} stars={end} lines={m.turns.map((_, i) => ref(i))} /> : (
        <Panel className="mt-5" style={lineVar('trip')}>
          {!out ? (
            <>
              <p className="font-bold"><span className="mr-2 text-sm font-medium text-sub">第 {turn + 1}／3 段</span>{t.task_zh}</p>
              {hints && (
                <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 border-l-4 border-tactile pl-3">
                  {t.hints.map(h => <li key={h.jp} className="text-base"><JP src={h.jp} mode="kana" /><span className="ml-1.5 text-sm text-sub">{h.zh}</span></li>)}
                </ul>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Segment label="作答方式" value={mode} onChange={setMode} options={[{ v: 'pick', zh: '選答' }, { v: 'type', zh: '打字' }, ...(canListen() ? [{ v: 'talk' as const, zh: '用說的' }] : [])]} className="[&>button[aria-pressed=true]]:bg-ink [&>button[aria-pressed=true]]:text-panel" />
                {!hints && <button type="button" className="btn btn-quiet btn-sm" onClick={() => { setHints(true); flags.current.hinted = true; }}>看關鍵字提示</button>}
              </div>
              {mode === 'pick'
                ? (
                  <div className="mt-4 grid gap-2.5" role="group" aria-label="你要怎麼說">
                    {options.map((o, i) => (
                      <button key={o.jp} type="button" onClick={() => answer({ kind: 'pick', o })} className="btn w-full justify-start text-left text-lg font-medium">
                        <span aria-hidden="true" className="w-4 shrink-0 text-sm text-sub max-md:hidden">{i + 1}</span>
                        <span className="min-w-0 flex-1"><JP src={o.jp} /></span>
                      </button>
                    ))}
                  </div>
                )
                : <Free key={`${m.id}.${turn}.${mode}`} t={t} talk={mode === 'talk'} id={`${m.id}.${turn}`} onSend={text => answer({ kind: 'free', text, r: gradeFree(text, t, lib.readings.dict) })} />}
            </>
          ) : (
            <Feedback out={out} natural={natural} onRetry={verdict === 'natural' ? undefined : retry} onNext={forward} />
          )}
        </Panel>
      )}
      <div ref={foot} className="scroll-mb-24" />
    </>
  );
}

function Fact({ fact }: { fact: NonNullable<Mission['fact']> }) {
  const age = Math.floor((Date.now() - Date.parse(fact.checked_at)) / 86_400_000);
  const stale = age > fact.recheck_days;
  return (
    <p className={`mb-4 border-l-4 bg-panel px-3 py-2 text-sm ${stale ? 'border-no' : 'border-soso'}`}>
      <b>現行規定</b>　{fact.note_zh}（{fact.checked_at} 查證{stale && '，已經超過建議的複查期限，出發前請再確認'}）{' '}
      <a href={fact.source} target="_blank" rel="noreferrer" className="font-bold underline">官方說明</a>
    </p>
  );
}

/** 對話氣泡：對方在左，自己在右 */
function Say({ b, id, live }: { b: Bubble; id?: string; live?: boolean }) {
  const [zh, setZh] = useState(false);
  const me = b.who === null;
  return (
    <div className={`flex flex-col ${me ? 'items-end' : 'items-start'} ${live ? 'a-rise' : ''}`}>
      <span className="px-1 text-xs font-medium text-sub">{me ? '你' : b.who}</span>
      <div style={lineVar('trip')} className={`max-w-[min(100%,34rem)] rounded-sign border-2 px-3 py-2 ${me ? 'border-line bg-[color-mix(in_srgb,var(--line)_12%,var(--panel))]' : 'border-ink bg-panel'}`}>
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1 text-lg">{b.raw ? <span lang="ja">{b.jp}</span> : <JP src={b.jp} peek />}</div>
          {!b.raw && <Speak src={b.jp} id={id} />}
        </div>
        {b.zh && (zh || me ? <p className="text-sm text-sub">{b.zh}</p> : <button type="button" className="min-h-10 text-sm font-medium text-sub underline" onClick={() => setZh(true)}>看中文</button>)}
      </div>
    </div>
  );
}

function Free({ t, talk, id, onSend }: { t: MissionTurn; talk: boolean; id: string; onSend: (text: string) => void }) {
  const [text, setText] = useState(() => draft.get(id));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const session = useRef<ReturnType<typeof listen> | null>(null);
  const change = (v: string) => { setText(v); draft.set(id, v); };
  useEffect(() => () => session.current?.stop(), []);

  const send = (e?: FormEvent) => {
    e?.preventDefault();
    if (!text.trim()) return setErr('先寫一句再送出。假名、漢字、羅馬字都可以。');
    draft.set(id, '');
    onSend(text.trim());
  };
  const mic = async () => {
    if (busy) return session.current?.stop();
    setErr('');
    stop();
    setBusy(true);
    try {
      session.current = listen(change);
      change(await session.current.result);
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
      session.current = null;
    }
  };
  return (
    <form onSubmit={send} className="mt-4 grid gap-2.5">
      {talk && <button type="button" onClick={mic} className={`btn justify-self-start ${busy ? 'border-no text-no' : ''}`}>{busy ? '說完了' : '開始說'}</button>}
      <label className="grid gap-1">
        <span className="text-sm font-medium">{talk ? '聽到的內容（可以改）' : '你會怎麼說？'}</span>
        <input lang="ja" className="field" value={text} onChange={e => change(e.target.value)} placeholder="例：nimotsu… 或 荷物…" autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="send"
          onKeyDown={e => { if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault(); /* 選字的 Enter 不能送出 */ }} />
      </label>
      {err && <p role="alert" className="text-sm font-medium text-no">{err}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-go">說出口</button>
        <p className="max-w-[26rem] text-xs text-sub">打字的評分看關鍵字、相似度和禮貌程度，不是文法檢查。要說到：{t.must.map(g => g[0]).join('、')}。</p>
      </div>
    </form>
  );
}

function Feedback({ out, natural, onRetry, onNext }: { out: Outcome; natural: MissionOption; onRetry?: () => void; onNext: () => void }) {
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => next.current?.focus({ preventScroll: true }), []);
  const v = out.kind === 'pick' ? out.o.verdict : out.r.verdict;
  let body: ReactNode;
  if (out.kind === 'pick') body = <p>{out.o.why}</p>;
  else {
    const { r } = out;
    body = (
      <div className="grid gap-3">
        {r.match ? <p>{r.match.why}</p> : (
          <p>
            {r.missing.length > 0 ? <>少了關鍵資訊：<b lang="ja">{r.missing.join('、')}</b>。</> : '該說的都說到了。'}
            {r.level <= 2 && <>語氣是「{LEVELS[r.level].zh}」，句尾改成です、ます 會比較合適。</>}
          </p>
        )}
        <DiffView d={r.diff} />
        <p className="text-xs text-sub">關鍵字比對 {r.score} 分。同一個意思有很多說法，沒標到不一定是錯。</p>
      </div>
    );
  }
  return (
    <div role="status">
      <div className="mb-2 text-lg"><Mark v={v} /></div>
      {body}
      {v !== 'natural' && out.kind === 'pick' && (
        <div className="mt-3 border-l-4 border-ok pl-3">
          <p className="text-xs font-bold text-sub">自然的說法</p>
          <div className="flex items-start gap-1 text-lg"><div className="min-w-0 flex-1"><JP src={natural.jp} peek /></div><Speak src={natural.jp} /></div>
          <p className="text-sm text-sub">{natural.why}</p>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {onRetry && v === 'misread' && <button type="button" className="btn btn-go" ref={next} onClick={onRetry}>重說一次</button>}
        <button type="button" ref={onRetry && v === 'misread' ? undefined : next} className={`btn ${v === 'misread' ? '' : 'btn-go'}`} onClick={onNext}>{v === 'natural' ? '繼續' : '用自然的說法繼續'}</button>
        {onRetry && v === 'awkward' && <button type="button" className="btn" onClick={onRetry}>重說一次</button>}
      </div>
    </div>
  );
}

function Arrived({ m, stars, lines }: { m: Mission; stars: 1 | 2 | 3; lines: string[] }) {
  const [added, setAdded] = useState<number | null>(null);
  const day = useDay();
  const lib = useLibrary();
  return (
    <Panel className="mt-5">
      <div className="flex flex-wrap items-center gap-5">
        <Stamp m={m} stars={stars} size={128} fresh />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold">到站，蓋章！</h2>
          <ul className="mt-1 text-sm">
            <li>達成目標</li>
            <li className={stars >= 2 ? '' : 'text-sub'}>{stars === 3 ? '全程自然，而且沒看提示' : stars === 2 ? '全程自然，或沒看提示：再拿一顆就滿分' : '下次試試看不看提示，一次就說對'}</li>
          </ul>
          <p className="mt-1 text-sm text-sub">今天闖了 {day.done.trip ?? 1} 關。</p>
        </div>
      </div>
      <h3 className="mt-5 font-bold">這一站帶走的三句</h3>
      <ul className="mt-1 grid gap-1">
        {lines.map(id => {
          const l = lib.line.get(id)!;
          return <li key={id} className="flex items-start gap-1 border-b border-rule py-1"><div className="min-w-0 flex-1"><JP src={l.jp} peek className="text-lg" /><p className="text-sm text-sub">{l.zh}</p></div><Speak src={l.jp as Markup} /></li>;
        })}
      </ul>
      <NextStop>
        <button type="button" className="btn" disabled={added !== null} onClick={() => void enroll(lines.map(ref => ({ kind: 'line', ref }))).then(setAdded)}>
          {added === null ? '三句都加進卡片' : added ? `已加 ${added} 張，明天開始複習` : '本來就在卡片裡了'}
        </button>
        <a href="#trip" className="btn btn-quiet">回路線圖</a>
      </NextStop>
      <span className="sr-only">{plain(m.ending.jp)}</span>
    </Panel>
  );
}
