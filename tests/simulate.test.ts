import { describe, expect, it } from 'vitest';
import { LEARNERS, simulate, summary } from '../scripts/simulate.ts';
import { FINAL_DAYS } from '../src/core/pace.ts';
import { dayOf } from '../src/core/route.ts';
import { finalReview, session, SESSION } from '../src/core/session.ts';
import { newState } from '../src/core/srs.ts';
import type { CardRow, DayRow } from '../src/store/db.ts';

// 每一型各跑三次，運氣不同，結論要一樣
const runs = Object.fromEntries(LEARNERS.map(l => [l.id, [1, 2, 3].map(seed => simulate(l, { seed }))]));
const every = (f: (r: ReturnType<typeof simulate>, s: ReturnType<typeof summary>, id: string) => void) => {
  for (const [id, rs] of Object.entries(runs)) for (const r of rs) f(r, summary(r), id);
};

describe('虛擬學習者模擬到考試日', () => {
  it('複習量不會雪崩：每一天都在份數的範圍內，考前積欠還得完', () => {
    every((r, s, id) => {
      const sets = Math.max(...r.days.map(d => d.sets));
      expect(s.cardsTop, id).toBeLessThanOrEqual(sets * (SESSION + 5));
      expect(s.minMid, id).toBeLessThanOrEqual(sets * 15 + 3);
      expect(s.minTop, id).toBeLessThanOrEqual(sets * 15 + 10);
      expect(s.backlogEnd, id).toBeLessThanOrEqual(SESSION);
    });
  });
  it('停兩週回來：第一天十分鐘以內、最多 20 張，兩週內還清', () => {
    for (const r of runs.break) {
      const s = summary(r);
      expect(s.back!.times).toBe(2);
      expect(s.backlogMax).toBeGreaterThan(150); // 真的有積下來，不是沒東西可還
      expect(s.back!.cards).toBeLessThanOrEqual(20);
      expect(s.back!.minutes).toBeLessThanOrEqual(10);
      expect(s.back!.clear).toBeLessThanOrEqual(14);
    }
  });
  it('每一型都有合理的路：句型全部學過，學過的考試當天還記得九成', () => {
    const least = { steady: 0.97, fits: 0.55, break: 0.7, commute: 0.3 } as Record<string, number>;
    every((r, _s, id) => {
      expect(r.learned / r.total, id).toBeGreaterThanOrEqual(least[id]);
      expect(r.grammar[0], `${id} 句型`).toBe(r.grammar[1]);
      expect(r.memory, id).toBeGreaterThan(0.9);
      expect(r.kept, id).toBeGreaterThan(0.82);
    });
  });
  it('一天只做一份的人，也讀得到長文、碰得到考題八種和聽解五種題型', () => {
    every((r, _s, id) => {
      expect(r.reads[1], `${id} 長文`).toBeGreaterThanOrEqual(3);
      expect(r.types, id).toEqual([8, 5]);
    });
  });
  it('最後四週不放新教材', () => {
    every((r, _s, id) => expect(r.days.slice(-FINAL_DAYS).reduce((n, d) => n + d.fresh, 0), id).toBe(0));
  });
  it('一個月內，首頁就有足夠的題目可以估分', () => every((r, _s, id) => expect(r.enough, id).toBeLessThanOrEqual(30)));
});

describe('考前四週的總複習', () => {
  const exam = dayOf('2027-07-04');
  const card = (id: string, interval: number, last: number): CardRow => ({ id: `ctx:${id}`, kind: 'ctx', ref: id, state: { ...newState(last), interval, due: last + interval, last, reps: 3 }, priority: 0, status: 'active', addedAt: 0 });
  it('到期的看完，就把這段時間還沒見過的卡提早拿出來，最可能忘的在前面', () => {
    const rows = [card('a', 100, exam - 60), card('b', 60, exam - 45), card('c', 90, exam - 30), card('seen', 40, exam - 15)];
    expect(finalReview(rows, exam - 9, exam, 10)).toEqual(['ctx:b', 'ctx:a'].slice(0, 2));
    expect(finalReview(rows, exam - 40, exam, 10)).toEqual([]); // 還沒進入總複習
    expect(finalReview(rows, exam, exam, 10)).toEqual([]); // 考試當天不排
  });
  it('考前才回來，也不會塞新卡', () => {
    const today = exam - 20, past: DayRow[] = [{ day: today - 20, seconds: 900, done: { cards: 1 }, newCards: 5, ok: 1, ng: 0 }];
    const s = session({ rows: [], fresh: ['ctx:n1', 'ctx:n2'], days: past, today, exam, setsPerDay: 3 });
    expect(s.back).toMatchObject({ nth: 1 });
    expect(s.ids).toEqual([]);
    expect(session({ rows: [], fresh: ['ctx:n1'], days: [...past, { ...past[0], day: today - 1 }], today, exam, setsPerDay: 3 }).ids).toEqual([]);
  });
});
