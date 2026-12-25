// 配速：新教材平均排到考前四週，最後四週只複習和模擬。中斷回來的那兩天特別少。純函式。
import type { DayRow } from '../store/db.ts';

/** 考前最後幾天不放新教材 */
export const FINAL_DAYS = 28;
/** 每天最多幾張新的（每天 1、2、3、4 份）。算出來需要更多，也不超過這個數，否則之後的複習量會做不完 */
export const NEW_CAP = [0, 6, 10, 14, 18];
const NEW_MIN = 4;

export interface Pace {
  /** 今天放幾張新的 */
  perDay: number;
  /** 要全部學完，每天需要幾張 */
  need: number;
  /** 還有幾天可以放新的 */
  days: number;
  /** 照這個速度，考前四週時會學到幾張新的 */
  reach: number;
}

/** due：今天到期的複習張數。還很少的時候（剛開始那幾天）多放一半，先存一點進度，之後中斷才有本錢 */
export function pace(left: number, today: number, exam: number, setsPerDay: number, due = 99): Pace {
  const days = Math.max(0, exam - today - FINAL_DAYS);
  if (!days || left <= 0) return { perDay: 0, need: 0, days, reach: 0 };
  const need = Math.ceil(left / days);
  const base = Math.max(NEW_MIN, need);
  const perDay = Math.min(left, NEW_CAP[setsPerDay], due < 20 ? base + Math.ceil(base / 2) : base);
  return { perDay, need, days, reach: Math.min(left, Math.min(NEW_CAP[setsPerDay], base) * days) };
}

/** 停了幾天以上，才算「中斷後回來」 */
export const GAP_DAYS = 3;
export interface Comeback {
  /** 中間停了幾天 */
  gap: number;
  /** 回來的第幾天。只有前兩天特別對待 */
  nth: 1 | 2;
}
const came = (d: DayRow) => d.seconds >= 180 || Object.values(d.done).some(Boolean);

export function comeback(days: DayRow[], today: number): Comeback | null {
  const past = days.filter(d => came(d) && d.day < today).map(d => d.day).sort((a, b) => b - a);
  let next = today;
  for (const [i, d] of past.slice(0, 2).entries()) {
    const gap = next - d - 1;
    if (gap >= GAP_DAYS) return { gap, nth: (i + 1) as 1 | 2 };
    next = d;
  }
  return null;
}
/** 回來那兩天，十分鐘就算做完 */
export const BACK_SECONDS = 600;
/** 回來那天整輪最多幾張、放幾張新的 */
export const BACK_LIMIT = { 1: { cards: 20, fresh: 0 }, 2: { cards: 30, fresh: 3 } } as const;
