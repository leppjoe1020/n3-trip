// 這一輪卡片要出哪幾張。卡片頁和「虛擬學習者」模擬用的是同一份，模擬結果才算數。純函式。
import type { CardRow, DayRow } from '../store/db.ts';
import { BACK_LIMIT, comeback, pace, type Comeback } from './pace.ts';
import { buildQueue } from './queue.ts';

/** 一輪最多幾張，約 6 分鐘 */
export const SESSION = 40;

export interface SessionInput {
  /** 有內容可看的卡 */
  rows: CardRow[];
  /** 還沒學過的，照順序 */
  fresh: string[];
  days: DayRow[];
  today: number;
  exam: number;
  setsPerDay: number;
}
export interface Session {
  ids: string[];
  back: Comeback | null;
  /** 今天一共放幾張新的 */
  perDay: number;
}

export function session({ rows, fresh, days, today, exam, setsPerDay }: SessionInput): Session {
  const learnedToday = days.find(d => d.day === today)?.newCards ?? 0;
  const back = comeback(days, today);
  // 今天已經看過的也算進來，做完第一輪之後份量才不會變
  const due = rows.filter(r => r.status === 'active' && r.state.interval > 0 && (r.state.due <= today || r.state.last === today)).length - learnedToday;
  const perDay = back ? BACK_LIMIT[back.nth].fresh : pace(fresh.length + learnedToday, today, exam, setsPerDay, due).perDay;
  const rest = Math.max(0, perDay - learnedToday);
  return {
    back, perDay,
    ids: buildQueue(rows, fresh, today, back ? rest : Math.min(rest, Math.ceil(perDay / setsPerDay)), back ? BACK_LIMIT[back.nth].cards : SESSION, !!back || due > SESSION * 2),
  };
}
