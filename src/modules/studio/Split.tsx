import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { describePitch, withPitch } from '../../core/prosody.ts';
import { pickLines } from '../../core/pool.ts';
import { PUNCT, plain } from '../../core/ruby.ts';
import { backChain } from '../../core/shadow.ts';
import { ROLE_INFO, pauseAfter, split } from '../../core/split.ts';
import type { Role } from '../../data/types.ts';
import { sayChunks, stop } from '../../speech/speak.ts';
import { dayIndex } from '../../store/db.ts';
import { useLibrary } from '../../store/library.ts';
import { usePrefs } from '../../store/prefs.ts';
import { Panel, lineVar } from '../../ui/bits.tsx';
import { receive, sendTo, type Picked } from '../../ui/handoff.ts';
import { ChunkText, Speak, useSpeech } from '../../ui/jp.tsx';
import { Pitch } from '../../ui/Pitch.tsx';
import { draft } from '../../ui/router.ts';
import { chunkRomaji, type Chunk } from '../../core/ruby.ts';
import type { PitchTable } from '../Studio.tsx';

/** 詞塊轉回標記，給朗讀用（保留人工標的讀音） */
const markup = (cs: Chunk[]) => cs.map(c => c.toks.map(t => (t.r !== undefined ? `${t.t}[${t.r}]` : t.t)).join('')).join('/');

export function Split({ pitch }: { pitch: PitchTable }) {
  const lib = useLibrary();
  const { mode, slow } = usePrefs();
  const samples = useMemo(() => pickLines(lib.lines, new Set(), dayIndex(), 6, l => /^(c\d+\.(travel|textbook)|m\d+\.\d\.0)$/.test(l.id) && l.jp.split('/').length >= 3), [lib]);
  const [line, setLine] = useState<Picked>(() => receive() ?? samples[0]);
  const [text, setText] = useState(() => draft.get('split'));
  const [pick, setPick] = useState(0);
  const [chain, setChain] = useState<number | null>(null);
  const token = useRef(0);
  const playing = useSpeech().key;

  const { chunks, guessed, rolesGuessed } = useMemo(() => {
    const s = plain(line.jp);
    return split(s, lib.readings, lib.known);
  }, [line, lib]);
  const pitches = useMemo(() => withPitch(chunks, pitch[plain(line.jp)]), [chunks, pitch, line]);
  const src = markup(chunks);
  useEffect(() => () => { token.current++; stop(); }, []);
  const choose = (p: Picked) => { token.current++; stop(); draft.set('studio.line', ''); setChain(null); setPick(0); setLine(p); };

  const play = (from: number, to: number, rate = 1) => sayChunks(src, from, to, { rate, key: `car${from}-${to}` });
  /** 倒疊：先練最後一塊，每次往前多加一塊，每層唸兩次 */
  const runChain = async () => {
    const mine = ++token.current;
    for (const [k, [from, to]] of backChain(chunks.length).entries()) {
      for (let i = 0; i < 2; i++) {
        if (token.current !== mine) return;
        setChain(k);
        const r = await play(from, to, i === 0 ? slow : 1);
        if (r.cut || token.current !== mine) return setChain(null);
        await new Promise(ok => setTimeout(ok, Math.max(900, r.ms * 1.1))); // 留給你跟著說
      }
    }
    setChain(null);
  };
  const c = chunks[pick] as Chunk | undefined;
  const active = (i: number) => (chain !== null ? i >= chunks.length - 1 - chain : playing === `car${i}-${i + 1}`);

  return (
    <div className="grid gap-6">
      <form className="flex flex-wrap gap-2" onSubmit={(e: FormEvent) => { e.preventDefault(); if (text.trim()) { draft.set('split', text); choose({ jp: text.trim().replace(/[[\]{}/^]/g, ''), zh: '' }); } }}>
        <label className="min-w-0 flex-1 basis-56">
          <span className="sr-only">要拆的日文句子</span>
          <input lang="ja" className="field" value={text} onChange={e => setText(e.target.value)} placeholder="貼上任何一句日文" autoComplete="off" spellCheck={false}
            onKeyDown={e => { if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault(); }} />
        </label>
        <button type="submit" className="btn btn-go min-h-12">拆開</button>
      </form>

      <section aria-label="拆開的句子" style={lineVar('studio')}>
        {line.zh && <p className="mb-2 text-lg font-bold">{line.zh}</p>}
        {guessed && <p className="mb-2 border-l-4 border-soso bg-panel px-3 py-2 text-sm">這句沒有收錄，詞塊和助詞功能是規則推測的，也沒有音高。沒標讀音的漢字代表沒把握。</p>}
        <ol className="flex flex-wrap items-stretch gap-y-3">
          {chunks.map((k, i) => {
            const pause = pauseAfter(k, i === chunks.length - 1);
            return (
              <Fragment key={i}>
                <li className="max-w-full">
                  <button type="button" aria-pressed={pick === i} onClick={() => { token.current++; setChain(null); setPick(i); void play(i, i + 1); }}
                    className={`flex h-full max-w-full flex-col items-center rounded-t-lg rounded-b-sm border-2 border-b-[7px] bg-panel px-2 pt-1.5 ${active(i) ? 'border-ink bg-[color-mix(in_srgb,var(--tactile)_28%,var(--panel))]' : pick === i ? 'border-ink' : 'border-line'}`}>
                    <Pitch ms={pitches[i]} kana={mode !== 'blind'} />
                    <span lang="ja" className="text-xl font-medium leading-relaxed"><ChunkText c={k} show={false} /></span>
                    {mode === 'romaji' && <span className="text-xs text-sub">{chunkRomaji(k)}</span>}
                    <span className="mb-1 mt-auto min-h-5 pt-0.5 text-xs font-bold text-line">{k.role ? `${k.role}${rolesGuessed ? '？' : ''}` : ''}</span>
                  </button>
                </li>
                {i < chunks.length - 1 && (
                  <li aria-label={pause === 'long' ? '長停' : pause === 'short' ? '短停' : undefined} aria-hidden={pause === 'none'} className="flex w-6 flex-col items-center justify-end pb-3.5">
                    {pause !== 'none' && <span className="mb-1 text-[0.65rem] font-bold leading-tight text-gap">{pause === 'long' ? '停' : '稍停'}</span>}
                    <span className={`h-1 w-full ${pause === 'none' ? 'bg-line' : 'bg-[repeating-linear-gradient(90deg,var(--gap)_0_4px,transparent_4px_8px)]'}`} />
                  </li>
                )}
              </Fragment>
            );
          })}
        </ol>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Speak src={src} className="btn btn-go">整句</Speak>
          <Speak src={src} rate={slow} className="btn">慢速整句</Speak>
          <button type="button" className="btn" onClick={() => { if (chain !== null) { token.current++; stop(); setChain(null); } else void runChain(); }}>{chain !== null ? '停止倒疊' : '從句尾倒疊'}</button>
          <button type="button" className="btn btn-quiet" onClick={() => sendTo('studio-shadow', line)}>拿去跟讀</button>
        </div>
      </section>

      {c && (
        <Panel>
          <h2 className="text-lg font-bold" lang="ja">{c.text.replace(PUNCT, '')}</h2>
          <dl className="mt-1 grid gap-x-4 gap-y-1.5 sm:grid-cols-[5rem_1fr]">
            <dt className="font-bold text-sub">助詞功能</dt>
            <dd>{c.role ? (rolesGuessed ? `推測是${c.role}。${ROLE_INFO[c.role as Role] ?? '同一個助詞有好幾種用法，看後面的動詞判斷。'}` : `${c.role}。${ROLE_INFO[c.role as Role]}`) : '這一塊沒有助詞，直接接到下一塊。'}</dd>
            <dt className="font-bold text-sub">音調</dt>
            <dd>{describePitch(pitches[pick]) || '沒有音高資料，先播一次照著模仿。'}</dd>
            <dt className="font-bold text-sub">停頓</dt>
            <dd>{{ none: '後面不停，直接連到下一塊。', short: '唸完停半拍再接下去。', long: '一句話結束，停滿一拍。' }[pauseAfter(c, pick === chunks.length - 1)]}</dd>
          </dl>
        </Panel>
      )}

      <section>
        <h2 className="font-bold">換一句</h2>
        <ul className="mt-1 divide-y divide-rule border-y border-rule">
          {samples.map(s => (
            <li key={s.id}><button type="button" onClick={() => choose(s)} className="block min-h-12 w-full py-1.5 text-left hover:bg-panel"><span lang="ja" className="block leading-snug">{plain(s.jp)}</span><span className="block text-xs text-sub">{s.zh}</span></button></li>
          ))}
        </ul>
      </section>
      <p className="text-sm text-sub">音高由 OpenJTalk 推算，屬於標準語（東京）口音，少數詞可能和真人不同。</p>
    </div>
  );
}
