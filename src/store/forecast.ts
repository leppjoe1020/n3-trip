// 首頁的預測：從資料庫撈出「第一次作答」和「隔天以後還記得幾張」，算法在 core/forecast.ts
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { RECENT_ITEMS, forecast, nextExam, type Count, type Forecast } from '../core/forecast.ts';
import { MOCKS, PART_IDS, isRight, questions, type MockLog, type Subject } from '../core/mock.ts';
import { dayOf } from '../core/route.ts';
import { listening, passages, quiz } from '../data/content.ts';
import { db, type LogRow } from './db.ts';
import { useComeback, useDays, useSettings, useToday } from './hooks.ts';
import { learnedNew, totalNew, useLibrary } from './library.ts';
import { readMocks } from './mock.ts';

/** 平常練習的題目屬於哪一科。模擬考的題目另外從模擬考紀錄算，這裡不算，才不會重複 */
const SUBJECT = new Map<string, Subject>([
  ...quiz.filter(x => x.use === 'p').map(x => [`quiz:${x.id}`, 'lang'] as const),
  ...listening.filter(x => x.use === 'p').map(x => [`listen:${x.id}`, 'listening'] as const),
  ...passages.filter(p => !p.use).flatMap(p => p.questions.map(q => [`read:${q.id}`, 'reading'] as const)),
]);

/** logs 依時間順序。同一題只算第一次；聽第二遍才對的不算對，考試只播一次 */
export function evidence(logs: LogRow[], mocks: MockLog): Record<Subject, Count> {
  const all: Record<Subject, { at: number; ok: boolean }[]> = { lang: [], reading: [], listening: [] };
  const seen = new Set<string>();
  for (const l of logs) {
    const k = SUBJECT.get(l.card);
    if (!k || seen.has(l.card)) continue;
    seen.add(l.card);
    if (l.elapsed === 0) all[k].push({ at: l.at, ok: k === 'listening' ? l.grade >= 2 : l.grade > 0 });
  }
  for (const id of MOCKS) for (const part of PART_IDS) {
    const r = mocks[id]?.[part];
    if (!r) continue;
    questions(id, part).forEach((q, i) => all[q.kind === 'read' ? 'reading' : q.kind === 'listen' ? 'listening' : 'lang'].push({ at: r.at, ok: isRight(q, r.picks[i]) }));
  }
  const count = (xs: { at: number; ok: boolean }[]): Count => {
    const last = xs.sort((a, b) => b.at - a.at).slice(0, RECENT_ITEMS);
    return { ok: last.filter(x => x.ok).length, total: last.length };
  };
  return { lang: count(all.lang), reading: count(all.reading), listening: count(all.listening) };
}
/** 隔天以後的複習，記得幾張。只看最近 30 天 */
export function retention(logs: LogRow[], today: number): Count {
  const mine = logs.filter(l => l.elapsed >= 1 && l.day > today - 30 && /^(ctx|word|drill|line|anime):/.test(l.card));
  return { ok: mine.filter(l => l.grade > 0).length, total: mine.length };
}

export interface HomeForecast extends Forecast {
  seen: Record<Subject, Count>;
  mocks: MockLog;
  back: boolean;
}
/** 還在讀取時是 undefined */
export function useForecast(): HomeForecast | undefined {
  const today = useToday();
  const days = useDays();
  const lib = useLibrary();
  const { examDate } = useSettings();
  const back = !!useComeback();
  const got = useLiveQuery(async () => {
    // 只讀最近三個月，作答紀錄很多時首頁也不會變慢
    const logs = await db.logs.where('day').above(today - 90).sortBy('id');
    const mocks = await readMocks();
    return { seen: evidence(logs, mocks), kept: retention(logs, today), learned: await learnedNew(), mocks };
  }, [today]);
  return useMemo(() => got && {
    ...forecast({ today, exam: dayOf(examDate), days, learned: got.learned, total: totalNew(lib), seen: got.seen, kept: got.kept, back, next: dayOf(nextExam(examDate)) }),
    seen: got.seen, mocks: got.mocks, back,
  }, [got, today, days, lib, examDate, back]);
}
