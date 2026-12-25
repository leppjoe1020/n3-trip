import { describe, expect, it } from 'vitest';
import { MIN_ITEMS, forecast, monthZh, nextExam, tempo, type ForecastInput } from '../src/core/forecast.ts';
import { scaled, sumScores, questions } from '../src/core/mock.ts';
import { comeback } from '../src/core/pace.ts';
import { dayOf, plan, setsFor } from '../src/core/route.ts';
import { quiz, listening, passages } from '../src/data/content.ts';
import { evidence, retention } from '../src/store/forecast.ts';
import type { DayRow, LogRow } from '../src/store/db.ts';

const exam = dayOf('2027-07-04'), today = dayOf('2027-02-01');
const day = (d: number, newCards = 7, seconds = 900): DayRow => ({ day: d, seconds, done: { cards: 1 }, newCards, ok: 20, ng: 3 });
const every = (n: number, newCards = 7) => Array.from({ length: n }, (_, i) => day(today - i, newCards));
const base: ForecastInput = {
  today, exam, days: every(30), learned: 300, total: 1165,
  seen: { lang: { ok: 30, total: 40 }, reading: { ok: 20, total: 30 }, listening: { ok: 20, total: 30 } },
  kept: { ok: 88, total: 100 },
};
const seen = (ok: number, total: number) => ({ lang: { ok, total }, reading: { ok, total }, listening: { ok, total } });

describe('首頁預測', () => {
  it('題目不夠就說不知道，不拿平均值充數', () => {
    const f = forecast({ ...base, seen: { ...base.seen, listening: { ok: 7, total: MIN_ITEMS - 1 } } });
    expect(f.level).toBe('unknown');
    expect(f.sum).toBeNull();
    expect(f.now.listening).toBeNull();
    expect(f.now.lang).not.toBeNull();
  });
  it('程度越好，結論越好；全部猜的一定過不了', () => {
    const order = ['far', 'short', 'close', 'safe'];
    const at = [0.25, 0.45, 0.55, 0.65, 0.75, 0.9, 1].map(p => order.indexOf(forecast({ ...base, seen: seen(Math.round(p * 40), 40) }).level));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(at[0]).toBe(0);
    expect(at.at(-1)).toBe(3);
  });
  it('總分夠，但有一科在門檻下面，就不說會過', () => {
    const f = forecast({ ...base, seen: { lang: { ok: 40, total: 40 }, reading: { ok: 40, total: 40 }, listening: { ok: 11, total: 40 } }, learned: 1165 });
    expect(f.sum!.mid).toBeGreaterThanOrEqual(95);
    expect(['short', 'far']).toContain(f.level);
    expect(f.gaps[0]).toMatchObject({ kind: 'subject', hash: 'listen' });
    expect(f.gaps[0].text).toContain('單科門檻');
  });
  it('題數越少，範圍越寬', () => {
    const few = scaled(6, 8), many = scaled(30, 40);
    expect(few.hi - few.lo).toBeGreaterThan(many.hi - many.lo);
  });
  it('三科的誤差互相獨立：總分的範圍比直接相加窄', () => {
    const s = scaled(20, 30), t = sumScores([s, s, s]);
    expect(t.mid).toBe(s.mid * 3);
    expect(t.hi - t.lo).toBeLessThan((s.hi - s.lo) * 3);
  });
  it('教材學得越完，考前估得越高；已經全部學完就不再加', () => {
    const slow = forecast({ ...base, days: every(30, 1) }), fast = forecast({ ...base, days: every(30, 8) });
    expect(fast.sum!.mid).toBeGreaterThan(slow.sum!.mid);
    const done = forecast({ ...base, learned: 1165 });
    expect(done.then).toEqual(done.now);
  });
  it('步調：沒來的日子也算進平均；太慢會說要一天幾張', () => {
    const days = every(28, 7).filter((_, i) => i % 2 === 0);
    const t = tempo({ ...base, days });
    expect(t.came).toBe(14);
    expect(t.perDay).toBeCloseTo(3.6, 1); // 第一天來的那天算起，共 27 天
    const f = forecast({ ...base, days });
    expect(f.gaps.find(g => g.kind === 'pace')!.text).toContain('來了 14 天');
  });
  it('剛開始不到三天，先假設照排的做，不列步調的問題', () => {
    const f = forecast({ ...base, days: every(1), learned: 7 });
    expect(f.tempo.assumed).toBe(true);
    expect(f.tempo.reach).toBe(1165);
    expect(f.gaps.some(g => g.kind === 'pace')).toBe(false);
  });
  it('中斷剛回來的那兩天不唸步調', () => {
    const days = every(40).filter(d => d.day < today - 12);
    expect(forecast({ ...base, days }).gaps.some(g => g.kind === 'pace')).toBe(true);
    expect(forecast({ ...base, days, back: true }).gaps.some(g => g.kind === 'pace' || g.kind === 'days')).toBe(false);
  });
  it('考前四週內不再放新教材', () => {
    const t = tempo({ ...base, today: exam - 20 });
    expect(t).toMatchObject({ daysLeft: 0, need: 0, reach: 300 });
  });
  it('這次把握不大，而下一次比較好，就把下一次也說出來', () => {
    const slow = { ...base, days: every(28, 7).filter((_, i) => i % 3 === 0), learned: 200, seen: seen(24, 40), next: dayOf('2027-12-05') };
    const f = forecast(slow);
    expect(f.level).toBe('short');
    expect(f.later).toBe('close');
    expect(forecast({ ...slow, seen: seen(40, 40) }).later).toBeNull(); // 這次就夠了，不用提下一次
    expect(forecast({ ...slow, seen: seen(8, 40) }).later).toBeNull(); // 下一次也不會比較好，不說好聽話
  });
  it('下一次考試：七月和十二月的第一個星期日', () => {
    expect(nextExam('2027-07-04')).toBe('2027-12-05');
    expect(nextExam('2027-12-05')).toBe('2028-07-02');
    expect(nextExam('2027-07-01')).toBe('2027-07-04');
  });
  it('月份跟著設定的考試日', () => {
    expect([monthZh('2027-07-04'), monthZh('2027-12-05')]).toEqual(['七月', '十二月']);
  });
});

describe('預測用的證據', () => {
  let id = 0;
  const log = (card: string, grade: 0 | 1 | 2 | 3, elapsed = 0, d = today): LogRow => ({ id: ++id, at: d * 86_400_000 + id, day: d, card, grade, ms: 1, elapsed, from: 'quiz' });
  const [q1, q2] = quiz.filter(x => x.use === 'p'), l1 = listening.find(x => x.use === 'p')!, r1 = passages.find(p => !p.use)!.questions[0];
  it('同一題只算第一次；聽第二遍才對的不算對', () => {
    const e = evidence([log(`quiz:${q1.id}`, 0), log(`quiz:${q1.id}`, 2), log(`quiz:${q2.id}`, 2), log(`listen:${l1.id}`, 1), log(`read:${r1.id}`, 2), log(`quiz:${q2.id}`, 0, 5)], {});
    expect(e).toEqual({ lang: { ok: 1, total: 2 }, listening: { ok: 0, total: 1 }, reading: { ok: 1, total: 1 } });
  });
  it('只看得到重做的紀錄時，不當成第一次', () => {
    expect(evidence([log(`quiz:${q1.id}`, 2, 6)], {}).lang.total).toBe(0);
  });
  it('模擬考的題目只從模擬考紀錄算，不重複', () => {
    const qs = questions('m1', 'listen');
    const e = evidence([log(`listen:${qs[0].id}`, 0)], { m1: { listen: { picks: qs.map(() => null), secs: 1, at: 1 } } });
    expect(e.listening).toEqual({ ok: 0, total: qs.length });
  });
  it('記得率只看隔天以後的複習', () => {
    expect(retention([log('ctx:c01', 2, 0), log('ctx:c02', 2, 3), log('word:駅', 0, 2), log('ctx:c03', 2, 3, today - 60), log('listen:x', 0, 4)], today)).toEqual({ ok: 1, total: 2 });
  });
});

describe('中斷後回來', () => {
  it('停三天以上才算；前兩天只有一份、兩站', () => {
    const past = every(20).map(d => ({ ...d, day: d.day - 12 }));
    expect(comeback(past, today)).toEqual({ gap: 11, nth: 1 });
    expect(comeback([...past, day(today - 1)], today)).toEqual({ gap: 10, nth: 2 });
    expect(comeback([...past, day(today - 1), day(today - 2)], today)).toBeNull();
    expect(comeback(every(5).map(d => ({ ...d, day: d.day - 3 })), today)).toBeNull(); // 只停兩天
    const p = plan({}, 3, { today, back: true });
    expect(p).toMatchObject({ sets: 1, back: true });
    expect(p.stops.map(s => s.station)).toEqual(['cards', 'anime']);
  });
  it('一天只做一份的人，四天之內聽、說、讀、考題都碰得到', () => {
    const seen = new Set([0, 1, 2, 3].flatMap(d => setsFor(d)[0]));
    for (const s of ['cards', 'warmup', 'listen', 'read', 'shadow', 'dictation', 'quiz', 'trip'] as const) expect(seen, s).toContain(s);
  });
});
