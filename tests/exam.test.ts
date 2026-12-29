import { describe, expect, it } from 'vitest';
import { listenToday, pickItems, quizToday } from '../src/core/listen.ts';
import { MOCKS, PARTS, PART_IDS, isRight, questions, scaled, scores, weakest, type MockResult, type PartId } from '../src/core/mock.ts';
import { nextPassage, visible } from '../src/core/reading.ts';
import { plan } from '../src/core/route.ts';
import { parse, plain } from '../src/core/ruby.ts';
import { checkListening, checkQuiz } from '../src/core/validate.ts';
import { listenLines, listening, passages, quiz } from '../src/data/content.ts';
import audio from '../src/data/audio-index.json' with { type: 'json' };
import { LISTEN, QUIZ } from '../src/data/types.ts';
import type { CardRow } from '../src/store/db.ts';

const row = (ref: string, due: number, last = due - 1): CardRow => ({ id: `quiz:${ref}`, kind: 'quiz', ref, priority: 0, status: 'active', addedAt: 0, state: { ease: 2.5, interval: 1, due, last, reps: 1, lapses: 0 } });

describe('題庫', () => {
  it('考題和聽解沒有錯誤', () => {
    expect(checkQuiz(quiz).errors).toEqual([]);
    expect(checkListening(listening).errors).toEqual([]);
  });
  it('檢查抓得到壞題目', () => {
    const y = quiz.find(x => x.type === 'yomi')!;
    expect(checkQuiz([{ ...y, options: y.options.map(o => ({ ...o, ok: true })) }]).errors.length).toBeGreaterThan(0);
    expect(checkQuiz([{ ...y, options: y.options.map(o => (o.ok ? { ...o, text: 'ちがう' } : o)) }]).errors[0].msg).toContain('正解寫');
    const l = listening.find(x => x.type === 'task')!;
    expect(checkListening([{ ...l, options: l.options.slice(1) }]).errors.length).toBeGreaterThan(0);
    expect(checkListening([{ ...l, tip: undefined }]).errors[0].msg).toContain('怎麼聽');
  });
  it('重組題：照正確順序接起來，★ 那一塊就是正解', () => {
    for (const x of quiz.filter(q => q.type === 'narabe')) expect(plain(x.options.find(o => o.ok)!.text), x.id).toBe(plain(x.order![x.star! - 1]));
  });
  it('聽解的每一句都有內建音檔，男生的話有男聲版', () => {
    const at = audio.at as Record<string, number[]>;
    for (const { id, jp, who } of listenLines()) if (jp) expect(at[`${who === 'm' ? '♂' : ''}${plain(jp)}`], `${id} ${plain(jp)}`).toBeTruthy();
    for (const n of ['いち。', 'に。', 'さん。', 'よん。']) expect(at[n], n).toBeTruthy();
  });
  it('作答前看得到的題目裡，漢字讀音題的假名要藏得住', () => {
    for (const x of quiz.filter(q => q.type === 'yomi')) expect(parse(x.jp).some(c => c.toks.some(t => t.key && t.r)), x.id).toBe(true);
  });
});

describe('半份模擬考', () => {
  it('每一回題數一樣：18＋20＋15＝53 題以內，五種聽解題型都有', () => {
    for (const id of MOCKS) {
      expect(PART_IDS.map(p => questions(id, p).length), id).toEqual([18, 20, 15]);
      expect(new Set(questions(id, 'listen').map(q => q.type))).toEqual(new Set(Object.keys(LISTEN)));
      expect(new Set([...questions(id, 'vocab'), ...questions(id, 'read')].map(q => q.type))).toEqual(new Set([...Object.keys(QUIZ), 'reading']));
    }
  });
  it('三回沒有重複的題目，也不會先出現在平常練習', () => {
    const ids = MOCKS.flatMap(id => PART_IDS.flatMap(p => questions(id, p).map(q => q.id)));
    expect(new Set(ids).size).toBe(ids.length);
    const seen = [...Array(12).keys()].flatMap(d => [...pickItems(quiz, new Map(), new Set(), quizToday(d), d), ...pickItems(listening, new Map(), new Set(), listenToday(d), d)]);
    expect(seen.filter(x => ids.includes(x.id))).toEqual([]);
    expect(visible(passages, new Set()).some(p => p.use)).toBe(false);
    expect(visible(passages, new Set(['m1'])).filter(p => p.use).every(p => p.use === 'm1')).toBe(true);
    expect(nextPassage(visible(passages, new Set()), new Map()).use).toBeUndefined();
  });
  it('一天只做一份的人，八天內聽解五種、考題八種都碰得到', () => {
    for (const sets of [1, 2, 3]) {
      const ear = new Set<string>(), eye = new Set<string>();
      for (let d = 20600; d < 20608; d++) for (const s of plan({}, sets, { today: d }).stops) {
        if (s.station === 'listen') listenToday(d).flat().forEach(t => ear.add(t));
        if (s.station === 'quiz') quizToday(d).flat().forEach(t => eye.add(t));
      }
      expect([...ear].sort(), `${sets} 份，聽解`).toEqual(Object.keys(LISTEN).sort());
      expect([...eye].sort(), `${sets} 份，考題`).toEqual(Object.keys(QUIZ).sort());
    }
  });
  it('文章填空三格出同一篇、照順序；只錯一格時，複習也是整篇', () => {
    const want = [['bunpo'], ['narabe'], ['yomi'], ['bunsho'], ['bunsho'], ['bunsho']];
    const ids = (rows: Map<string, CardRow>) => pickItems(quiz, rows, new Set(), want, 100).filter(x => x.type === 'bunsho').map(x => x.id);
    expect(ids(new Map())).toEqual(['p163-1', 'p163-2', 'p163-3']);
    const row = (ref: string, due: number): [string, CardRow] => [ref, { id: `quiz:${ref}`, kind: 'quiz', ref, state: { ease: 2.3, interval: 1, reps: 1, lapses: 0, due, last: 90 }, priority: 0, status: 'active', addedAt: 0 }];
    const rows = new Map([row('p163-1', 130), row('p163-2', 130), row('p163-3', 130)]);
    expect(ids(rows)).toEqual(['p164-1', 'p164-2', 'p164-3']);
    rows.set(...row('p163-2', 95));
    expect(ids(rows)).toEqual(['p163-1', 'p163-2', 'p163-3']);
  });
  const sit = (id: (typeof MOCKS)[number], rate: (type: string, i: number) => boolean): MockResult =>
    Object.fromEntries(PART_IDS.map(p => [p, { secs: PARTS[p as PartId].minutes * 60, at: 0, picks: questions(id, p).map((q, i) => (q.kind === 'read' ? q.p.questions[q.n].options : q.x.options).findIndex(o => o.ok === rate(q.type, i))) }]));
  it('全對接近滿分、全錯是零分、沒作答算錯', () => {
    const all = scores('m1', sit('m1', () => true)), none = scores('m1', sit('m1', () => false));
    for (const k of ['lang', 'reading', 'listening'] as const) {
      expect(all[k]!.hi).toBe(60);
      expect(all[k]!.mid).toBeGreaterThan(52);
      expect(none[k]!.lo).toBe(0);
      expect(none[k]!.mid).toBe(0);
    }
    expect(isRight(questions('m1', 'vocab')[0], null)).toBe(false);
    expect(scores('m1', {})).toEqual({ lang: null, reading: null, listening: null });
  });
  it('分數是範圍，題目越多範圍越窄；亂猜不會有分數', () => {
    const few = scaled(6, 8), many = scaled(60, 80);
    expect(few.hi - few.lo).toBeGreaterThan(many.hi - many.lo);
    expect(scaled(25, 100).mid).toBeLessThanOrEqual(1);
    for (const n of [1, 8, 15, 30]) for (let k = 0; k <= n; k++) { const s = scaled(k, n); expect(s.lo <= s.mid && s.mid <= s.hi).toBe(true); }
  });
  it('補強方向挑錯最多的題型，最多三種', () => {
    const w = weakest('m2', sit('m2', t => t !== 'gist' && t !== 'bunpo'));
    expect(w.map(x => x.type).sort()).toEqual(['bunpo', 'gist']);
    expect(weakest('m2', sit('m2', () => true))).toEqual([]);
    expect(weakest('m2', sit('m2', () => false))).toHaveLength(3);
  });
});

describe('今天練哪幾題', () => {
  const all = [{ id: 'a', type: 'bunpo', use: 'p' }, { id: 'b', type: 'bunpo', use: 'p' }, { id: 'c', type: 'bunpo', use: 'p' }, { id: 'm', type: 'bunpo', use: 'm1' }];
  it('到期的先，再來沒做過的，最後才重複最久沒碰的', () => {
    const rows = new Map([['a', row('a', 120, 90)], ['b', row('b', 99)]]);
    expect(pickItems(all, rows, new Set(), [['bunpo'], ['bunpo'], ['bunpo']], 100).map(x => x.id)).toEqual(['b', 'c', 'a']);
  });
  it('同一輪不重複；沒有那種題型就跳過', () => {
    expect(pickItems(all, new Map(), new Set(['m1']), Array(6).fill(['bunpo']), 1).map(x => x.id)).toEqual(['a', 'b', 'c', 'm']);
    expect(pickItems(all, new Map(), new Set(), [['yomi']], 1)).toEqual([]);
  });
});
