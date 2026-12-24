// 這一輪卡片要出哪幾張。卡片頁和「虛擬學習者」模擬用的是同一份，模擬結果才算數。純函式。
import type { CardRow, DayRow } from '../store/db.ts';
import { BACK_LIMIT, FINAL_DAYS, comeback, pace, type Comeback } from './pace.ts';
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

/**
 * 考前四週的總複習：到期的看完還有空位，就把這段時間還沒見過的卡提早拿出來。
 * 照「到考試那天最可能忘掉」排：上次看到考試的距離，相對於它的間隔越長，越先看。
 */
export function finalReview(rows: CardRow[], today: number, exam: number, room: number, rounds = 1): string[] {
  const left = exam - today;
  if (left <= 0 || left > FINAL_DAYS || room <= 0) return [];
  const risk = (r: CardRow) => (exam - r.state.last!) / Math.max(1, r.state.interval);
  const todo = rows.filter(r => r.status === 'active' && r.state.last !== null && r.state.due > today && r.state.last < exam - FINAL_DAYS);
  // 平均分到最後一週之前，不要擠在總複習的第一週；最後一週留給還會錯的
  const share = Math.ceil(todo.length / Math.max(1, left - 7) / rounds);
  return todo.sort((a, b) => risk(b) - risk(a) || a.id.localeCompare(b.id)).slice(0, Math.min(room, share)).map(r => r.id);
}

export function session({ rows, fresh, days, today, exam, setsPerDay }: SessionInput): Session {
  const day = days.find(d => d.day === today), learnedToday = day?.newCards ?? 0;
  /** 今天還會看幾輪（含這一輪） */
  const rounds = Math.max(1, setsPerDay - (day?.done.cards ?? 0));
  const back = comeback(days, today);
  // 今天已經看過的也算進來，做完第一輪之後份量才不會變
  const due = rows.filter(r => r.status === 'active' && r.state.interval > 0 && (r.state.due <= today || r.state.last === today)).length - learnedToday;
  const perDay = back ? (exam - today > FINAL_DAYS ? BACK_LIMIT[back.nth].fresh : 0) : pace(fresh.length + learnedToday, today, exam, setsPerDay, due).perDay;
  const rest = Math.max(0, perDay - learnedToday), limit = back ? BACK_LIMIT[back.nth].cards : SESSION;
  const ids = buildQueue(rows, fresh, today, back ? rest : Math.min(rest, Math.ceil(perDay / setsPerDay)), limit, !!back || due > SESSION * 2, back ? 1 : rounds);
  return { back, perDay, ids: [...ids, ...finalReview(rows, today, exam, limit - ids.length, back ? 1 : rounds)] };
}
