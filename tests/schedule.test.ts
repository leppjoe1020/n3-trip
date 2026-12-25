import { describe, expect, it } from 'vitest';
import { SRS, autoGrade, newState, review, tuneModifier, type Grade, type SrsState } from '../src/core/srs.ts';
import { buildQueue, streak } from '../src/core/queue.ts';
import { BACK_LIMIT, FINAL_DAYS, NEW_CAP, comeback, pace } from '../src/core/pace.ts';
import { BACK_SETS, SETS, STOPS, daysUntil, plan, setsFor } from '../src/core/route.ts';
import { axisScores, lamp, mastery, recordTag, weakestAxis, type TagStat } from '../src/core/weakness.ts';
import { WARMUP_LENGTH, ability, nextQuestion, type Asked } from '../src/core/warmup.ts';
import { seeded } from '../src/core/pool.ts';
import { blindSpots } from '../src/data/content.ts';
import { TAGS, type GrammarTag } from '../src/data/types.ts';
import type { CardRow, DayRow } from '../src/store/db.ts';
import { cleanSettings } from '../src/store/actions.ts';

const run = (grades: Grade[], start = 100) => {
  let s = newState(start), day = start;
  const intervals: number[] = [];
  for (const g of grades) { s = review(s, g, day); intervals.push(s.interval); day = s.due; }
  return { s, intervals };
};

describe('SM-2 變體', () => {
  it('一路記得：間隔越來越長，不超過上限', () => {
    const { intervals } = run(Array(10).fill(2));
    expect(intervals.slice(0, 3)).toEqual([1, 6, 15]);
    expect(intervals).toEqual([...intervals].sort((a, b) => a - b));
    expect(Math.max(...intervals)).toBeLessThanOrEqual(SRS.maxInterval);
  });
  it('不管間隔多長，答錯就是明天', () => {
    const { s } = run([2, 2, 2, 2, 2]);
    expect(s.interval).toBeGreaterThan(60);
    const f = review(s, 0, s.due);
    expect(f).toMatchObject({ interval: 1, due: s.due + 1, lapses: 1 });
    expect(f.ease).toBeLessThan(s.ease);
  });
  it('同一天重複作答：答對不加分，答錯改明天', () => {
    const a = review(newState(10), 2, 10);
    expect(review(a, 3, 10)).toBe(a);
    const b = run([2, 2, 2]).s;
    expect(review({ ...b, last: 50 }, 0, 50).due).toBe(51);
  });
  it('任何評分都不會讓答對的卡間隔縮短，也不會出現 NaN 或負數', () => {
    const rnd = seeded(7);
    for (let n = 0; n < 3000; n++) {
      let s: SrsState = newState(0), day = 0;
      for (let i = 0; i < 12; i++) {
        const g = Math.floor(rnd() * 4) as Grade;
        const before = s.interval;
        s = review(s, g, day, 0.7 + rnd() * 0.7);
        expect(Number.isInteger(s.interval) && s.interval >= 1 && s.interval <= SRS.maxInterval).toBe(true);
        expect(s.due).toBeGreaterThan(day);
        if (g > 0) expect(s.interval).toBeGreaterThanOrEqual(before);
        day += Math.max(1, Math.round(s.interval * (0.3 + rnd() * 2)));
      }
    }
  });
  it('跨時區讓日期倒退一天也不會壞', () => {
    const s = review(run([2, 2, 2]).s, 2, 99);
    expect(s.interval).toBeGreaterThan(0);
  });
  it('自動評分', () => {
    const base = { correct: true, guessed: false, hintUsed: false, ms: 5000, medianMs: 5000, reps: 3 };
    expect(autoGrade(base)).toBe(2);
    expect(autoGrade({ ...base, correct: false })).toBe(0);
    expect(autoGrade({ ...base, guessed: true })).toBe(0);
    expect(autoGrade({ ...base, hintUsed: true })).toBe(1);
    expect(autoGrade({ ...base, ms: 2000 })).toBe(3);
    expect(autoGrade({ ...base, ms: 20_000 })).toBe(1);
    expect(autoGrade({ ...base, ms: 200_000 })).toBe(2);
  });
  it('每週微調：樣本不夠不動，而且有上下限', () => {
    expect(tuneModifier(1, 50, 60)).toBe(1);
    expect(tuneModifier(1, 160, 200)).toBeCloseTo(0.95);
    expect(tuneModifier(1.4, 199, 200)).toBe(1.4);
  });
});

const row = (id: string, due: number, p: Partial<CardRow> = {}): CardRow => ({
  id, kind: 'ctx', ref: id, priority: 0, status: 'active', addedAt: 0, state: { ease: 2.5, interval: 3, due, last: due - 3, reps: 2, lapses: 0 }, ...p,
});
describe('複習佇列', () => {
  it('昨天答錯的最先，其餘逾期越久越先，新卡墊後', () => {
    const q = buildQueue([row('a', 100), row('b', 90), row('c', 100, { priority: 1 }), row('future', 101)], ['n1', 'n2', 'a'], 100, 5);
    expect(q).toEqual(['c', 'b', 'a', 'n1', 'n2']);
  });
  it('收起來、卡住、還沒學的不出現', () => {
    const q = buildQueue([row('p', 1, { status: 'parked' }), row('l', 1, { status: 'leech' }), row('z', 1, { state: newState(1) })], [], 100, 5);
    expect(q).toEqual([]);
  });
  it('積欠太多時減少新卡', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => row(`d${String(i).padStart(3, '0')}`, 90));
    const fresh = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6'];
    expect(buildQueue(many(10), fresh, 100, 6, 40)).toHaveLength(16);
    expect(buildQueue(many(30), fresh, 100, 6, 40)).toHaveLength(33);
    expect(buildQueue(many(50), fresh, 100, 6, 40)).toHaveLength(40);
  });
  it('新卡額度用完（負數）也不會多給', () => expect(buildQueue([], ['n1'], 100, -3)).toEqual([]));
});

const day = (d: number, seconds = 900): DayRow => ({ day: d, seconds, done: {}, newCards: 0, ok: 0, ng: 0 });
describe('配速', () => {
  it('平均排到考前四週，最後四週不放新的', () => {
    expect(pace(1000, 0, 200, 3)).toMatchObject({ perDay: 6, days: 200 - FINAL_DAYS });
    expect(pace(1000, 0, 200, 3).reach).toBe(1000);
    expect(pace(500, 0, FINAL_DAYS, 3).perDay).toBe(0);
    expect(pace(500, 10, 0, 3).perDay).toBe(0); // 考試日已過
    expect(pace(0, 0, 200, 3).perDay).toBe(0);
  });
  it('來不及時不超過每天的上限，並算出會學到幾張', () => {
    for (const sets of [1, 2, 3, 4]) expect(pace(5000, 0, 60, sets).perDay).toBe(NEW_CAP[sets]);
    expect(pace(5000, 0, 60, 1).reach).toBe(NEW_CAP[1] * (60 - FINAL_DAYS));
  });
  it('剛開始幾天複習還很少，多放一半', () => {
    expect(pace(1000, 0, 200, 3, 5).perDay).toBe(9);
    expect(pace(1000, 0, 200, 3, 40).perDay).toBe(6);
    expect(pace(1000, 0, 200, 1, 5).perDay).toBe(NEW_CAP[1]); // 仍然不超過上限
  });
  it('剩很少時也每天有新的，但不會多給', () => {
    expect(pace(30, 0, 200, 1).perDay).toBe(4);
    expect(pace(2, 0, 200, 1).perDay).toBe(2);
  });
});

describe('中斷後回來', () => {
  it('停三天以上才算，第一次來不算', () => {
    expect(comeback([], 100)).toBeNull();
    expect(comeback([day(97)], 100)).toBeNull(); // 停兩天
    expect(comeback([day(96)], 100)).toEqual({ gap: 3, nth: 1 });
    expect(comeback([day(80), day(100)], 100)).toEqual({ gap: 19, nth: 1 }); // 今天做到一半還是第一天
  });
  it('只照顧前兩天', () => {
    expect(comeback([day(80), day(99)], 100)).toEqual({ gap: 18, nth: 2 });
    expect(comeback([day(80), day(98), day(99)], 100)).toBeNull();
  });
  it('那天只有兩站，沒有新卡，先看還記得的', () => {
    expect(plan({}, 3, { back: true })).toMatchObject({ next: { station: 'cards' }, stops: { length: BACK_SETS[0].length } });
    expect(plan({ cards: 1, anime: 1 }, 3, { back: true })).toMatchObject({ next: null, setsDone: 1 });
    expect(BACK_LIMIT[1].fresh).toBe(0);
    const long = row('long', 90, { state: { ease: 2.5, interval: 60, due: 90, last: 30, reps: 5, lapses: 0 } });
    const gone = row('gone', 80, { state: { ease: 2.5, interval: 1, due: 80, last: 79, reps: 1, lapses: 0 } });
    expect(buildQueue([gone, long], ['n'], 100, 0, 20, true)).toEqual(['long', 'gone']);
    expect(buildQueue([gone, long], ['n'], 100, 0, 20)).toEqual(['gone', 'long']);
  });
});

describe('連續天數', () => {
  it('沒有紀錄是 0', () => expect(streak([], 100).count).toBe(0));
  it('今天還沒做，不算斷', () => expect(streak([day(98), day(99)], 100)).toEqual({ count: 2, usedPass: false }));
  it('不到 3 分鐘不算', () => expect(streak([day(99, 170), day(100, 179)], 100).count).toBe(0));
  it('漏一天自動補上，連漏兩天就歸零', () => {
    expect(streak([day(97), day(98), day(100)], 100)).toEqual({ count: 3, usedPass: true });
    expect(streak([day(96), day(97), day(100)], 100).count).toBe(1);
  });
  it('七天內只能補一次', () => {
    expect(streak([day(94), day(95), day(97), day(98), day(100)], 100).count).toBe(3);
    expect(streak([day(90), day(91), day(93), day(94), day(95), day(96), day(97), day(98), day(100)], 100).count).toBe(9);
  });
});

describe('今天的路線', () => {
  it('每一站都有路由，路由是單純的名稱', () => {
    for (const s of SETS.flat()) expect(STOPS[s].hash).toMatch(/^[a-z-]+$/);
  });
  it('從暖身開始，做完往下一站', () => {
    expect(plan({}, 3).next).toMatchObject({ set: 0, station: 'warmup' });
    expect(plan({ warmup: 1 }, 3).next).toMatchObject({ station: 'cards' });
  });
  it('先做後面的站也會被算進去', () => {
    const p = plan({ trip: 1, cards: 1 }, 3);
    expect(p.next?.station).toBe('warmup');
    expect(plan({ trip: 1, cards: 1, warmup: 1, shadow: 1 }, 3)).toMatchObject({ set: 2, setsDone: 1 });
  });
  it('全部做完', () => expect(plan({ warmup: 1, cards: 3, shadow: 1, trip: 1, read: 2, dictation: 1, anime: 1 }, 3)).toMatchObject({ next: null, set: 3, setsDone: 3 }));
  it('四天輪完一圈：每天三份時每一種練習都碰得到，只做一份也聽說讀都有', () => {
    const over = (sets: number) => new Set([0, 1, 2, 3].flatMap(d => setsFor(d).slice(0, sets).flat()));
    expect(over(3)).toEqual(new Set(Object.keys(STOPS)));
    for (const s of ['cards', 'listen', 'read', 'shadow', 'dictation', 'quiz', 'trip'] as const) expect(over(1)).toContain(s);
    for (const d of [0, 1, 2, 3]) {
      expect(setsFor(d)[0].slice(0, 2)).toEqual(['warmup', 'cards']);
      for (const one of setsFor(d)) expect(new Set(one).size, '同一份不重複').toBe(one.length);
      expect(setsFor(d).slice(0, 3).flat().filter(s => s === 'read').length, '新文章有限，一天最多一篇').toBeLessThanOrEqual(1 + Number(d === 1));
    }
  });
  it('離考試天數', () => expect(daysUntil('2027-07-04', Date.UTC(2026, 11, 24) / 86_400_000)).toBe(192));
  it('設定被改成奇怪的值時收斂到合法範圍', () => {
    expect(cleanSettings({ setsPerDay: 9, rate: -1, examDate: 'x', voiceURI: 3 })).toMatchObject({ setsPerDay: 3, rate: 1, examDate: '2027-07-04', voiceURI: null });
    expect(cleanSettings(null).setsPerDay).toBe(3);
  });
});

describe('弱點', () => {
  const empty = (tag: GrammarTag): TagStat => ({ tag, hit: 0, miss: 0, at: 0 });
  const feed = (tag: GrammarTag, seq: boolean[]) => seq.reduce((s, ok, i) => recordTag(s, ok, 1, i), empty(tag));
  it('答不到三次不亮燈', () => expect(lamp(feed('wa-ga', [true, true]))).toBe('unknown'));
  it('最近的表現比以前重要', () => {
    const better = feed('wa-ga', [...Array(20).fill(false), ...Array(20).fill(true)]);
    expect(mastery(better)).toBeGreaterThan(0.6);
    expect(lamp(feed('wa-ga', Array(12).fill(true)))).toBe('green');
    expect(lamp(feed('wa-ga', Array(12).fill(false)))).toBe('red');
  });
  it('雷達：沒測過的軸是 null，最弱軸只從測過的挑', () => {
    const a = axisScores([feed('wa-ga', [true, true, true]), feed('passive', [false, false, true])]);
    expect(a).toHaveLength(6);
    expect(a.find(x => x.axis === 'kanji')!.value).toBeNull();
    expect(weakestAxis(a)).toMatchObject({ axis: 'voice', worst: 'passive' });
    expect(weakestAxis(axisScores([]))).toBeNull();
  });
});

describe('自適應暖身', () => {
  const play = (answer: (level: number) => boolean, seed: number, stats = new Map<GrammarTag, TagStat>()) => {
    const rnd = seeded(seed), asked: Asked[] = [], probes: boolean[] = [];
    for (;;) {
      const p = nextQuestion(blindSpots, asked, stats, new Set(), rnd);
      if (!p) return { asked, probes };
      probes.push(p.probing);
      asked.push({ id: p.q.id, tag: p.spot.tag, level: p.q.level, ok: answer(p.q.level) });
    }
  };
  it('固定 10 題、不重複、至少跨四個軸', () => {
    for (let seed = 0; seed < 200; seed++) {
      const { asked } = play(l => (seed + l) % 3 > 0, seed);
      expect(asked).toHaveLength(WARMUP_LENGTH);
      expect(new Set(asked.map(a => a.id)).size).toBe(WARMUP_LENGTH);
      expect(new Set(asked.map(a => TAGS[a.tag].axis)).size).toBeGreaterThanOrEqual(4);
    }
  });
  it('答錯：下一題是同一個盲點、比較簡單的題', () => {
    const { asked, probes } = play(l => l === 1, 1); // 只會基礎題的人
    asked.slice(1).forEach((a, i) => {
      if (!probes[i + 1]) return;
      expect(a.tag).toBe(asked[i].tag);
      expect(a.level).toBeLessThan(asked[i].level);
    });
    expect(probes.filter(Boolean).length).toBeGreaterThan(2);
  });
  it('一直答對會升到 N3 考法，一直答錯會降到基礎', () => {
    expect(ability(play(() => true, 2).asked)).toBe(3);
    expect(play(() => true, 2).asked.at(-1)!.level).toBe(3);
    expect(ability(play(() => false, 2).asked)).toBe(1);
  });
  it('紅燈的盲點優先出', () => {
    const red: TagStat = { tag: 'passive', hit: 0, miss: 8, at: 0 };
    const green = new Map<GrammarTag, TagStat>(blindSpots.map(b => [b.tag, { tag: b.tag, hit: 9, miss: 0, at: 0 }]));
    green.set('passive', red);
    for (let s = 0; s < 30; s++) expect(play(() => true, s, green).asked[0].tag).toBe('passive');
  });
});
