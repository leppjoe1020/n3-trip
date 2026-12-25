import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { comeback, type Comeback } from '../core/pace.ts';
import { plan, type Plan } from '../core/route.ts';
import { streak } from '../core/queue.ts';
import type { ReadResult } from '../core/reading.ts';
import { axisScores, type TagStat } from '../core/weakness.ts';
import type { GrammarTag } from '../data/types.ts';
import { DEFAULTS, getSettings, type Settings } from './actions.ts';
import { dayIndex, db, type DayRow, type MissionRow } from './db.ts';

/** 今天的日序；跨過凌晨 4 點或從背景回來時會更新 */
export function useToday(): number {
  const [day, setDay] = useState(dayIndex);
  useEffect(() => {
    const check = () => setDay(dayIndex());
    const t = setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return day;
}

export const useSettings = (): Settings => useLiveQuery(getSettings, [], DEFAULTS);

const EMPTY: Omit<DayRow, 'day'> = { seconds: 0, done: {}, newCards: 0, ok: 0, ng: 0 };
export function useDay(): DayRow {
  const today = useToday();
  return useLiveQuery(() => db.days.get(today), [today]) ?? { day: today, ...EMPTY };
}
export const useDays = (): DayRow[] => useLiveQuery(() => db.days.orderBy('day').toArray(), [], []);
export function useStreak() {
  const today = useToday();
  return streak(useDays(), today);
}
/** 停了好幾天才回來時，前兩天另外安排 */
export function useComeback(): Comeback | null {
  const today = useToday();
  const days = useDays();
  return useMemo(() => comeback(days, today), [days, today]);
}
export function usePlan(): Plan {
  const { done } = useDay();
  const { setsPerDay } = useSettings();
  const today = useToday();
  return plan(done, setsPerDay, { today, back: !!useComeback() });
}
export const useTags = (): TagStat[] => useLiveQuery(() => db.tags.toArray(), [], []);
export const useTagMap = (): Map<GrammarTag, TagStat> => new Map(useTags().map(t => [t.tag, t]));
export const useAxes = () => axisScores(useTags());
/** 還在讀取時是 undefined */
export const useReads = (): Map<string, ReadResult> | undefined => {
  const rows = useLiveQuery(() => db.reads.toArray(), []);
  return useMemo(() => rows && new Map(rows.map(r => [r.id, r])), [rows]);
};
export const useMissions = (): Map<string, MissionRow> => new Map(useLiveQuery(() => db.missions.toArray(), [], [] as MissionRow[]).map(m => [m.id, m]));
