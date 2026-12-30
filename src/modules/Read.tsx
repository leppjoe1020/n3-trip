import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { LONG_COVERS, evidence, nextPassage, visible, worstTrap } from '../core/reading.ts';
import type { Chunk } from '../core/ruby.ts';
import { passages as every } from '../data/content.ts';
import { TRAPS, type Passage, type PassageDoc, type PassageLine, type ReadingQuestion, type Trap } from '../data/types.ts';
import { cardId, enroll, finishStation, saveRead, submit } from '../store/actions.ts';
import { db } from '../store/db.ts';
import { usePlan, useReads } from '../store/hooks.ts';
import { useLibrary } from '../store/library.ts';
import { useOpen } from '../store/mock.ts';
import { setPrefs, usePrefs } from '../store/prefs.ts';
import { Mark, NextStop, PageHead, Panel, lineVar } from '../ui/bits.tsx';
import { JP, Speak, useSpeech } from '../ui/jp.tsx';
import { useKeys } from '../ui/keys.ts';

const KIND = { short: '短篇', compare: '兩份對照', search: '找資料', mid: '中篇文章', long: '長篇文章' } as const;
const clock = (s: number) => (s < 60 ? `${s} 秒` : `${Math.floor(s / 60)} 分${s % 60 ? ` ${s % 60} 秒` : '鐘'}`);
/** 中了哪種陷阱，下次怎麼防 */
const TIP: Record<Trap, string> = {
  swap: '先分清楚這條規定在說誰、說哪一家，再看內容。',
  number: '把數字和它的單位一起看：一件、一小時、一個人。',
  time: '看到時間，先問是「截止」「開始」還是「公布」。',
  over: '選項出現 全部、必ず、毎日，就回去找有沒有例外。',
  none: '聽起來合理但文中找不到根據的，一律不選。',
  reverse: '注意 〜ない、〜前、〜後，意思常常剛好相反。',
  part: '選項前半對，也要把後半看完。',
  cond: '條件通常不只一個，每個都要符合。',
  sound: '聽到一樣的字不代表就是答案，要聽整句的意思。',
  who: '先分清楚是誰要做、誰說的。',
  polite: '意思對還不夠，要看是對誰說。',
};

export function Read({ arg }: { arg: string }) {
  const done = useReads();
  const open = useOpen();
  const passages = useMemo(() => visible(every, open ?? new Set()), [open]);
  const p = passages.find(x => x.id === arg);
  const roomy = usePlan().stops.some(s => s.station === LONG_COVERS && !s.done);
  const next = done && open ? nextPassage(passages, done, roomy).id : null;
  useEffect(() => { if (arg === 'next' && next) location.replace(`#read-${next}`); }, [arg, next]);
  if (p) return <Paper key={p.id} p={p} />;
  if (!next || !done || arg === 'next') return <PageHead title="讀解" line="read" />;
  return <Board done={done} next={next} passages={passages} />;
}

const GROUPS: { zh: string; kinds: Passage['kind'][] }[] = [
  { zh: '短篇：公告、優惠券、訊息', kinds: ['short'] },
  { zh: '文章：隨筆、來信', kinds: ['mid', 'long'] },
  { zh: '對照與找資料：菜單、票券、時刻表', kinds: ['compare', 'search'] },
];

function Board({ done, next, passages }: { done: NonNullable<ReturnType<typeof useReads>>; next: string; passages: Passage[] }) {
  const rows = [...done.values()].filter(r => passages.some(p => p.id === r.id));
  const ok = rows.reduce((n, r) => n + r.ok, 0), total = rows.reduce((n, r) => n + r.total, 0);
  const trap = worstTrap(rows);
  const up = passages.find(p => p.id === next)!;
  return (
    <>
      <PageHead title="讀解" line="read" sub="佔 N3 總分三分之一。題材都是旅行會遇到的公告、菜單和訊息，題型和考試一樣是四選一。" />
      <Panel className="mb-6">
        <p className="text-sm text-sub">{rows.length ? `讀過 ${rows.length}／${passages.length} 篇，答對 ${Math.round((ok / total) * 100)}%。` : '還沒讀過。先從一則短公告開始。'}{trap && <> 最常中的陷阱是<b className="text-ink">{TRAPS[trap.trap]}</b>：{TIP[trap.trap]}</>}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <a href={`#read-${up.id}`} className="btn btn-go">讀下一篇：{up.title_zh}</a>
          <span className="text-sm text-sub">{KIND[up.kind]}，{up.questions.length} 題，建議 {clock(up.seconds)}內</span>
        </div>
      </Panel>
      {GROUPS.filter(g => passages.some(p => g.kinds.includes(p.kind))).map(g => (
        <section key={g.zh} className="mb-6">
          <h2 className="border-b-2 border-ink pb-1 text-lg font-bold">{g.zh}</h2>
          <ul className="grid md:grid-cols-2 md:gap-x-6">
            {passages.filter(p => g.kinds.includes(p.kind)).map(p => {
              const r = done.get(p.id);
              return (
                <li key={p.id} className="border-b border-rule">
                  <a href={`#read-${p.id}`} className="flex min-h-14 items-center gap-3 py-2 no-underline hover:bg-panel">
                    <span className="min-w-0 flex-1"><b className="block">{p.title_zh}</b><span className="block text-sm text-sub">{p.place_zh}，{p.questions.length} 題</span></span>
                    {r ? <Mark v={r.ok === r.total ? 'natural' : r.ok ? 'awkward' : 'misread'} size={20} label={`${r.ok}／${r.total}`} /> : <span className="text-sm text-sub">還沒讀</span>}
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

/** 畫面看得到的時候才計時 */
function useSeconds(on: boolean) {
  const s = useRef(0);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') s.current++; }, 1000);
    return () => clearInterval(t);
  }, [on]);
  return s;
}

function Paper({ p }: { p: Passage }) {
  const [picks, setPicks] = useState<(number | null)[]>(() => p.questions.map(() => null));
  const [n, setN] = useState(0);
  const [zh, setZh] = useState(false);
  const [peeked, setPeeked] = useState<ReadonlySet<string>>(new Set());
  const finished = picks.every(x => x !== null);
  const secs = useSeconds(!finished);
  const since = useRef(0);
  const { mode } = usePrefs();
  const q = p.questions[n];
  // 長文抵讀解和考題兩站，前提是今天的考題還沒做
  const quizLeft = usePlan().stops.some(s => s.station === LONG_COVERS && !s.done);
  const covers = p.kind === 'long' && quizLeft;

  const choose = (i: number) => {
    if (picks[n] !== null) return;
    const now = picks.map((x, k) => (k === n ? i : x));
    setPicks(now);
    const o = q.options[i];
    void submit({ kind: 'read', ref: q.id, grade: o.ok ? 2 : 0, ms: (secs.current - since.current) * 1000, from: 'read', ...(o.ok ? {} : { picked: o.text }) });
    since.current = secs.current;
    if (now.some(x => x === null)) return;
    const chosen = p.questions.map((x, k) => x.options[now[k]!]);
    void saveRead({ id: p.id, ok: chosen.filter(x => x.ok).length, total: chosen.length, secs: secs.current, traps: chosen.flatMap(x => (x.trap ? [x.trap] : [])) });
    void finishStation('read').then(() => (covers ? finishStation(LONG_COVERS) : undefined));
  };
  const jump = (k: number) => {
    const l = evidence(p, k + 1)[0];
    if (l) document.getElementById(`${p.id}-${l.id}`)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  useKeys(k => {
    if (/^[1-4]$/.test(k) && picks[n] === null && q.options[Number(k) - 1]) return choose(Number(k) - 1);
    if (k === 'Enter' && picks[n] !== null && n + 1 < p.questions.length) return setN(n + 1);
    return false;
  });
  /** 這一行要畫哪一題的顏色：答過的題目裡，題號最大的那個 */
  const lit = (l: PassageLine) => l.keys?.filter(k => picks[k - 1] !== null) ?? [];

  return (
    <>
      <PageHead title={p.title_zh} line="read" back={{ hash: 'read', zh: '全部文章' }} sub={`${KIND[p.kind]}，${p.questions.length} 題。建議 ${clock(p.seconds)}內讀完並作答。${covers && !finished ? '比較長，今天的考題那一站就不用做了。' : ''}`} />
      <p className="mb-4 flex flex-wrap items-center gap-x-3 text-sm text-sub">
        {mode === 'blind'
          ? '考試模式：沒有假名，不會唸的詞點一下可以偷看。'
          : <>正式考試幾乎沒有假名。<button type="button" className="min-h-10 font-bold text-ink underline" onClick={() => setPrefs({ mode: 'blind' })}>改用考試模式讀</button></>}
      </p>
      <div className="paper grid items-start gap-5 lg:grid-cols-[1.1fr_1fr]" style={lineVar('read')}>
        <div className="grid gap-4">
          {(p.kind === 'compare' || p.kind === 'search') && !finished && <p className="border-l-4 border-line pl-3 text-sm"><b>先看要找什麼：</b><JP src={q.ask} /></p>}
          {p.docs.map((d, i) => <Doc key={i} p={p} d={d} lit={lit} zh={zh} onPeek={c => setPeeked(s => new Set(s).add(c.text))} />)}
          {finished && <button type="button" className="btn btn-sm justify-self-start" aria-pressed={zh} onClick={() => setZh(!zh)}>{zh ? '收起中文' : '逐句對照中文'}</button>}
        </div>
        <div className="grid gap-4 lg:sticky lg:top-32">
          <Question key={q.id} q={q} n={n} total={p.questions.length} pick={picks[n]} onPick={choose} onJump={() => jump(n)}>
            {n + 1 < p.questions.length && <button type="button" className="btn btn-go" onClick={() => setN(n + 1)}>第 {n + 2} 題</button>}
          </Question>
          {finished && <Result p={p} picks={picks as number[]} secs={secs.current} show={setN} />}
          {finished && <Words p={p} peeked={peeked} />}
          {finished && <NextStop here="read" onStay={() => location.replace('#read-next')}><a href="#read-next" className="btn">再讀一篇</a></NextStop>}
        </div>
      </div>
    </>
  );
}

function Question({ q, n, total, pick, onPick, onJump, children }: { q: ReadingQuestion; n: number; total: number; pick: number | null; onPick: (i: number) => void; onJump: () => void; children?: ReactNode }) {
  const mine = pick === null ? null : q.options[pick];
  return (
    <Panel>
      <p className="text-sm font-medium text-sub">第 {n + 1}／{total} 題　{q.skill}</p>
      <h2 className="mt-1 text-lg font-bold"><JP src={q.ask} /></h2>
      {mine && <p className="text-sm text-sub">{q.zh}</p>}
      <ol className="mt-3 grid gap-2.5">
        {q.options.map((o, i) => {
          const chosen = pick === i;
          return (
            <li key={i}>
              <button type="button" disabled={pick !== null} onClick={() => onPick(i)}
                className={`flex min-h-12 w-full items-start gap-3 rounded-sign border-2 px-3 py-2 text-left ${mine === null ? 'border-ink bg-panel hover:bg-ground' : o.ok ? 'border-ok bg-panel' : chosen ? 'border-no bg-panel' : 'border-rule bg-panel'}`}>
                <span className="mt-2 w-4 shrink-0 text-sm text-sub">{i + 1}</span>
                <span className="min-w-0 flex-1 text-lg"><JP src={o.text} /></span>
                {mine && (o.ok || chosen) && <span className="mt-1.5"><Mark v={o.ok ? 'natural' : 'misread'} size={22} label={o.ok ? '正解' : '你選的'} /></span>}
              </button>
              {mine && <p className="mt-1 pl-3 text-sm">{o.trap && <b className={chosen ? 'text-no' : 'text-soso'}>{TRAPS[o.trap]}　</b>}{o.why}</p>}
            </li>
          );
        })}
      </ol>
      {mine && (
        <div className="mt-4 flex flex-wrap items-center gap-2" role="status">
          {children}
          <button type="button" className="btn" onClick={onJump}>看劃線的關鍵句</button>
          {!mine.ok && <span className="text-sm text-sub">這題明天會變成一張卡再考你。</span>}
        </div>
      )}
    </Panel>
  );
}

function Result({ p, picks, secs, show }: { p: Passage; picks: number[]; secs: number; show: (n: number) => void }) {
  const chosen = p.questions.map((q, i) => q.options[picks[i]]);
  const ok = chosen.filter(o => o.ok).length;
  const traps = [...new Set(chosen.flatMap(o => (o.trap ? [o.trap] : [])))];
  return (
    <Panel>
      <h2 className="text-xl font-bold">{p.questions.length} 題對 {ok} 題</h2>
      <p className="text-sub">用了 {clock(secs)}，建議 {clock(p.seconds)}內。{secs > p.seconds * 1.3 ? '先求看懂，速度之後會上來。' : ''}</p>
      <div className="mt-2 flex flex-wrap gap-1">{chosen.map((o, i) => <button key={i} type="button" className="btn btn-quiet btn-sm" onClick={() => show(i)}><Mark v={o.ok ? 'natural' : 'misread'} size={18} label={`第 ${i + 1} 題`} /></button>)}</div>
      {traps.length > 0 && <ul className="mt-2 grid gap-1 border-t border-rule pt-2 text-sm">{traps.map(t => <li key={t}><b className="text-no">{TRAPS[t]}</b>　{TIP[t]}</li>)}</ul>}
    </Panel>
  );
}

/** 這篇的生字。已經有語境卡的字，直接排那張卡，不另外做一張 */
function Words({ p, peeked }: { p: Passage; peeked: ReadonlySet<string> }) {
  const lib = useLibrary();
  const have = useLiveQuery(async () => new Set((await db.cards.toArray()).map(c => c.id)), []);
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [added, setAdded] = useState(0);
  const items = useMemo(() => p.words.map(w => {
    const ctx = lib.cards.find(c => c.kanji === w.kanji && c.kana === w.kana);
    const saw = [...peeked].some(t => t.includes(w.kanji.replace(/[ぁ-ん]+$/, '')));
    return { ...w, saw, kind: ctx ? ('ctx' as const) : ('word' as const), ref: ctx?.id ?? w.kanji };
  }), [p, lib, peeked]);
  if (!have) return null;
  const isIn = (i: (typeof items)[number]) => have.has(cardId(i.kind, i.ref));
  const todo = items.filter(i => !isIn(i) && !off.has(i.kanji));
  const add = async () => setAdded((await enroll(todo)) ?? 0);
  return (
    <Panel>
      <h2 className="font-bold">這篇的生字</h2>
      <ul className="mt-1 divide-y divide-rule">
        {items.map(i => (
          <li key={i.kanji} className="flex items-center gap-2">
            <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
              <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--ink)]" disabled={isIn(i)} checked={isIn(i) || !off.has(i.kanji)}
                onChange={() => setOff(s => { const t = new Set(s); if (!t.delete(i.kanji)) t.add(i.kanji); return t; })} />
              <span className="min-w-0"><b lang="ja" className="text-lg">{i.kanji}</b><span lang="ja" className="ml-2 text-sm text-sub">{i.kana}</span><span className="ml-2">{i.zh}</span></span>
            </label>
            {isIn(i) ? <span className="text-sm text-sub">複習中</span> : i.saw ? <span className="text-sm text-soso">剛剛偷看過</span> : null}
          </li>
        ))}
      </ul>
      <div className="mt-3" role="status">
        {todo.length > 0
          ? <button type="button" className="btn btn-go" onClick={() => void add()}>把 {todo.length} 個生字加入複習</button>
          : <p className="text-sm">{added ? `加了 ${added} 個，明天開始出現在卡片裡。` : '這篇的生字都在複習裡了。'}</p>}
      </div>
    </Panel>
  );
}

/* ───────────── 各種版面 ───────────── */

/** exam：考試中不標讀音，也不能點詞塊偷看 */
interface DocProps { p: Passage; d: PassageDoc; lit: (l: PassageLine) => number[]; zh: boolean; onPeek: (c: Chunk) => void; exam?: boolean }

function Line({ p, l, cell = 0, lit, zh, onPeek, exam = false, className = '' }: Omit<DocProps, 'd'> & { l: PassageLine; cell?: number; className?: string }) {
  const on = lit(l);
  const canSay = !!useSpeech().voices; // 文章沒有內建音檔，有日語語音的裝置才能聽
  return (
    <div id={cell ? undefined : `${p.id}-${l.id}`} className={`line ${className}`} style={on.length ? ({ '--key': `var(--mark-${on.at(-1)})` } as CSSProperties) : undefined}>
      <JP src={l.jp[cell]} {...(exam ? { mode: 'blind' as const } : { peek: true, onPeek })} />
      {on.length > 0 && l.kind !== 't' && <Tag on={on} />}
      {zh && l.kind !== 't' && <p className="text-sm leading-relaxed text-sub">{l.zh}{canSay && <Speak src={l.jp[0]} className="ml-1 inline-flex min-h-10 min-w-10 items-center justify-center align-middle text-ink" />}</p>}
    </div>
  );
}
const Tag = ({ on }: { on: number[] }) => <span className="ml-1 whitespace-nowrap align-middle">{on.map(k => <span key={k} className="mr-1 inline-block rounded-sm px-1 text-xs font-bold text-ink" style={{ background: `var(--mark-${k})` }}>第 {k} 題</span>)}</span>;

export function Doc(o: DocProps) {
  const { d, p } = o;
  const mode = o.exam ? 'blind' as const : undefined;
  const from = <span><JP src={d.from} mode={mode} /></span>;
  /** 連續的條列、表格列併成一組 */
  const groups: PassageLine[][] = [];
  for (const l of d.lines) {
    const g = groups.at(-1);
    if (g && g[0].kind === l.kind && (l.kind === 'l' || l.kind === 't')) g.push(l);
    else groups.push([l]);
  }
  const body = groups.map((g, i) => {
    const l = g[0];
    if (l.kind === 't') return <Table key={i} rows={g} {...o} />;
    if (l.kind === 'l') return <ul key={i} className="grid gap-1.5">{g.map(x => <li key={x.id} className="flex gap-1.5"><span aria-hidden="true" className="mt-1">・</span><Line {...o} l={x} className="min-w-0 flex-1" /></li>)}</ul>;
    if (l.kind === 'n') return <div key={i} className="flex gap-1.5 text-[0.95em]"><span aria-hidden="true" className="mt-0.5">※</span><Line {...o} l={l} className="min-w-0 flex-1" /></div>;
    return <Line key={i} {...o} l={l} className={l.kind === 'h' ? (d.style === 'coupon' ? 'text-center text-xl font-bold' : 'text-lg font-bold') : l.kind === 's' ? 'text-right' : ''} />;
  });

  if (d.style === 'coupon') {
    return (
      <article className="coupon bg-[color-mix(in_srgb,var(--line)_16%,var(--panel))] px-7 py-4">
        <p className="text-center text-sm font-bold">{from}</p>
        {body[0]}
        <div className="mt-3 grid gap-2 border-t-2 border-dashed border-ink/40 pt-3">{body.slice(1)}</div>
      </article>
    );
  }
  if (d.style === 'chat') {
    return (
      <article className="rounded-sign border border-rule bg-[color-mix(in_srgb,var(--line)_10%,var(--panel))] p-3 sm:p-4">
        <p className="mb-2 text-sm font-bold">{from}</p>
        <div className="grid justify-items-start gap-2">{d.lines.map(l => <Line key={l.id} {...o} l={l} className="max-w-[94%] rounded-2xl rounded-tl-sm bg-panel px-3.5 py-2" />)}</div>
      </article>
    );
  }
  if (d.style === 'mail') {
    return (
      <article className="rounded-sign border border-rule bg-panel">
        <dl lang="ja" className="grid grid-cols-[auto_1fr] gap-x-3 border-b border-rule px-4 py-2 text-sm">
          <dt className="text-sub">差出人</dt><dd>{from}</dd>
          <dt className="text-sub">件名</dt><dd className="font-bold"><JP src={p.title} mode={mode} /></dd>
        </dl>
        <div className="grid gap-2 p-4">{body}</div>
      </article>
    );
  }
  if (d.style === 'menu') {
    return (
      <article className="border-4 border-double border-ink bg-panel p-4">
        <p className="mb-2 border-b border-ink pb-1 text-center text-lg font-bold tracking-wide">{from}</p>
        <div className="grid gap-2">{body}</div>
      </article>
    );
  }
  return (
    <article className="overflow-hidden rounded-sign border-2 border-ink bg-panel">
      <header className="lit bg-line px-4 py-1.5 text-white" style={lineVar('read')}>
        {d.style === 'notice' && <p className="text-lg font-bold"><JP src={p.title} mode="blind" /></p>}
        <p className={d.style === 'notice' ? 'text-sm' : 'font-bold'}><JP src={d.from} mode="blind" /></p>
      </header>
      <div className="grid gap-2 p-4">{body}</div>
    </article>
  );
}

function Table({ rows, ...o }: DocProps & { rows: PassageLine[] }) {
  const [head, ...rest] = rows;
  return (
    <div className="-mx-2 overflow-x-auto">
      <table className="w-full border-collapse text-[0.83rem] sm:text-base [&_.chunk]:whitespace-nowrap">
        <thead><tr>{head.jp.map((_, i) => <th key={i} scope="col" className="border-b-2 border-ink px-1.5 py-1 text-left align-bottom"><Line {...o} l={head} cell={i} /></th>)}</tr></thead>
        <tbody>
          {rest.map(l => {
            const on = o.lit(l);
            return [
              <tr key={l.id}>{l.jp.map((_, i) => <td key={i} className={`px-1.5 py-1 align-top ${on.length || o.zh ? '' : 'border-b border-rule'}`}><Line {...o} l={l} cell={i} /></td>)}</tr>,
              on.length > 0 && <tr key={`${l.id}t`}><td colSpan={l.jp.length} className={`px-1.5 pb-1 text-right ${o.zh ? '' : 'border-b border-rule'}`}><Tag on={on} /></td></tr>,
              o.zh && <tr key={`${l.id}z`}><td colSpan={l.jp.length} className="border-b border-rule px-2 pb-1 text-sm text-sub">{l.zh.replace(/;/g, '　')}</td></tr>,
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}
