import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { blankNote, blankTag, checkBlank, liveDiff, makeItem, type Blank, type BlankKind } from '../../core/dictation.ts';
import { lengthOf, pickLines, seeded, type PoolLine } from '../../core/pool.ts';
import { kana, plain } from '../../core/ruby.ts';
import type { GrammarTag } from '../../data/types.ts';
import { say, stop } from '../../speech/speak.ts';
import { finishStation, submit } from '../../store/actions.ts';
import { dayIndex, db } from '../../store/db.ts';
import { useLibrary, type Library } from '../../store/library.ts';
import { usePrefs } from '../../store/prefs.ts';
import { Mark, NextStop, Panel, Segment, lineVar } from '../../ui/bits.tsx';
import { ChunkText, JP, Speak, useSpeech } from '../../ui/jp.tsx';
import type { PitchTable } from '../Studio.tsx';

const GOAL = 5;
type Kind = BlankKind | 'both';

export function Dictation(_: { pitch: PitchTable }) {
  const lib = useLibrary();
  const known = useLiveQuery(async () => new Set((await db.cards.where('kind').equals('ctx').toArray()).map(c => c.ref)), []);
  const [kind, setKind] = useState<Kind>('both');
  const [round, setRound] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const items = useMemo(() => known && pickLines(lib.lines, known, dayIndex() * 100 + round * 10 + { particle: 1, form: 2, both: 3 }[kind], GOAL,
    l => /^c\d+\.(travel|textbook)$/.test(l.id) && lengthOf(l.jp) <= 32 && makeItem(l.jp, kind).blanks.length > 0), [known === undefined, lib, round, kind]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!items) return null;
  const restart = (k: Kind) => { setKind(k); setResults([]); setRound(r => r + 1); };
  if (results.length >= items.length) {
    const ok = results.filter(Boolean).length;
    return (
      <Panel>
        <h2 className="text-xl font-bold">聽寫完成，全對 {ok}／{items.length} 句</h2>
        <p>{ok === items.length ? '助詞和句型都聽到了。' : '寫錯的句子已經放進卡片，明天會再出現。'}</p>
        <NextStop here="dictation" onStay={() => restart(kind)}><button type="button" className="btn" onClick={() => restart(kind)}>再練 5 句</button></NextStop>
      </Panel>
    );
  }
  const l = items[results.length];
  return (
    <div className="grid gap-4" style={lineVar('studio')}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segment label="挖哪裡" value={kind} onChange={restart} options={[{ v: 'both' as Kind, zh: '混合' }, { v: 'particle' as Kind, zh: '只挖助詞' }, { v: 'form' as Kind, zh: '只挖句型' }]} className="[&>button[aria-pressed=true]]:bg-ink [&>button[aria-pressed=true]]:text-panel" />
        <p className="text-sm text-sub">第 {results.length + 1}／{items.length} 句</p>
      </div>
      <Sheet key={`${round}.${kind}.${l.id}`} l={l} kind={kind} lib={lib} seed={dayIndex() + results.length} onDone={ok => {
        if (results.length + 1 === items.length) void finishStation('dictation');
        setResults(r => [...r, ok]);
      }} />
    </div>
  );
}

function Sheet({ l, kind, lib, seed, onDone }: { l: PoolLine; kind: Kind; lib: Library; seed: number; onDone: (ok: boolean) => void }) {
  const { slow, mode } = usePrefs();
  const item = useMemo(() => makeItem(l.jp, kind, 3, seeded(seed)), [l, kind, seed]);
  const [vals, setVals] = useState<string[]>(() => item.blanks.map(() => ''));
  const [graded, setGraded] = useState<boolean[] | null>(null);
  const [plays, setPlays] = useState(0);
  const [hint, setHint] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const next = useRef<HTMLButtonElement>(null);
  const t0 = useRef(performance.now());
  const layer = useSpeech().layer;
  const card = lib.card.get(l.id.split('.')[0]);

  const play = (rate = 1) => { setPlays(p => p + 1); void say(l.jp, { rate, key: `dict${rate}` }); };
  useEffect(() => stop, []);
  useEffect(() => { if (graded) next.current?.focus({ preventScroll: true }); }, [graded]);

  const check = (e?: FormEvent) => {
    e?.preventDefault();
    if (graded) return;
    const empty = vals.findIndex(v => !v.trim());
    if (empty >= 0 && document.activeElement !== inputs.current[empty]) return inputs.current[empty]?.focus();
    const ok = item.blanks.map((b, i) => checkBlank(vals[i], b));
    setGraded(ok);
    const wrong = ok.indexOf(false);
    const tag: GrammarTag | undefined = blankTag(item.blanks[Math.max(0, wrong)], card?.grammar_tag);
    void submit({ kind: 'line', ref: l.id, tag, from: 'dictation', ms: performance.now() - t0.current, grade: wrong >= 0 ? 0 : hint || plays > 3 ? 1 : 2 });
    stop();
  };
  const all = graded?.every(Boolean) ?? false;

  return (
    <Panel>
      <form onSubmit={check}>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={`btn ${plays ? '' : 'btn-go'}`} onClick={() => play()}>{plays ? '再聽一次' : '播放句子'}</button>
          <button type="button" className="btn" onClick={() => play(slow)}>慢速</button>
          {!hint && !graded && <button type="button" className="btn btn-quiet btn-sm" onClick={() => setHint(true)}>看中文提示</button>}
        </div>
        {layer === 'text' && plays > 0 && !graded && <p className="mt-2 text-sm text-soso">沒有聲音可播，先看中文提示作答，把這題當填空練習。</p>}
        {(hint || graded || (layer === 'text' && plays > 0)) && <p className="mt-2 font-medium">{l.zh}</p>}

        <div lang="ja" className="jp mt-4 flex flex-wrap items-end gap-y-2 text-xl font-medium sm:text-2xl">
          {item.pieces.map((p, i) => ('text' in p
            ? <span key={i} className="pb-6"><ChunkText c={{ toks: p.text, text: '', kana: '', key: false }} show={mode === 'kana'} /></span>
            : <BlankInput key={i} b={item.blanks[p.blank]} n={p.blank} value={vals[p.blank]} graded={graded?.[p.blank]}
                refTo={el => { inputs.current[p.blank] = el; }}
                onChange={v => setVals(x => x.map((y, j) => (j === p.blank ? v : y)))}
                onEnter={() => { const nextOne = inputs.current[p.blank + 1]; if (nextOne) nextOne.focus(); else check(); }} />))}
        </div>
        {!graded && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="submit" className="btn btn-go" disabled={vals.every(v => !v.trim())}>對答案</button>
            <p className="text-sm text-sub">假名、漢字、羅馬字都收。綠色是目前都對，紅色是從那裡開始不一樣。</p>
          </div>
        )}
      </form>
      {graded && (
        <div role="status" className="a-rise mt-4 grid gap-3 border-t border-rule pt-4">
          <div className="flex items-start gap-1 text-xl"><div className="min-w-0 flex-1"><JP src={l.jp} peek /></div><Speak src={l.jp} /></div>
          <ul className="grid gap-2">
            {item.blanks.map((b, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-3">
                <Mark v={graded[i] ? 'natural' : 'misread'} label={graded[i] ? '對' : '錯'} size={20} />
                <b lang="ja" className="text-lg">{plain(b.answer)}</b>
                {plain(b.answer) !== kana(b.answer) && <span lang="ja" className="text-sub">{kana(b.answer)}</span>}
                <span className="text-sm">{blankNote(b) || (card ? `${card.kanji}：${card.meaning_zh}${blankTag(b, card.grammar_tag) ? `。${card.common_trap}` : ''}` : '')}</span>
              </li>
            ))}
          </ul>
          <button ref={next} type="button" className="btn btn-go justify-self-start" onClick={() => onDone(all)}>下一句</button>
        </div>
      )}
    </Panel>
  );
}

/**
 * 一個空格。輸入法組字時只更新文字，不判對錯；選字完成才比對。
 * 選字用的 Enter 不會送出：看 isComposing，再加 keyCode 229（Safari 的 Enter 會在組字結束後才到）。
 */
function BlankInput({ b, n, value, graded, onChange, onEnter, refTo }: { b: Blank; n: number; value: string; graded?: boolean; onChange: (v: string) => void; onEnter: () => void; refTo: (el: HTMLInputElement | null) => void }) {
  const [composing, setComposing] = useState(false);
  const live = composing ? null : liveDiff(value, b);
  const bad = live?.some(x => x.s === 'bad');
  const good = live && live.length > 0 && !bad && live.every(x => x.s === 'ok');
  const width = Math.max(2.4, Math.min(12, [...kana(b.answer)].length + 1.2));
  const tone = graded === true ? 'border-ok' : graded === false || bad ? 'border-no' : good ? 'border-ok' : 'border-ink';
  return (
    <span className="mx-1 inline-flex flex-col leading-none">
      <input ref={refTo} value={value} disabled={graded !== undefined} aria-label={`第 ${n + 1} 格，${b.kind === 'particle' ? '助詞' : '句型'}`} aria-invalid={bad || undefined}
        className={`h-11 rounded-sign border-2 border-b-4 bg-panel px-1.5 text-center text-xl disabled:opacity-100 ${tone}`} style={{ width: `${width}em` }}
        autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="next"
        onChange={e => onChange(e.target.value)}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={e => { setComposing(false); onChange(e.currentTarget.value); }}
        onKeyDown={e => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
          onEnter();
        }} />
      <span aria-hidden="true" className="flex h-6 items-center justify-center text-sm">
        {graded === undefined && live?.map((x, i) => <span key={i} className={x.s === 'ok' ? 'text-ok' : x.s === 'bad' ? 'font-bold text-no underline decoration-wavy' : 'text-sub'}>{x.t}</span>)}
        {graded === undefined && !live?.length && <span className="text-xs text-sub">{b.kind === 'particle' ? '助詞' : '句型'}</span>}
      </span>
    </span>
  );
}
