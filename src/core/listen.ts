// 聽解與考題：今天練哪幾題。錯過的到期先出，再來是沒做過的。純函式。
import type { CardRow } from '../store/db.ts';

interface Item { id: string; type: string; use: string }

/**
 * want：今天要的題型，照順序。每個位置先找到期的，再找沒做過的，最後找最久沒碰的；同一題不會出兩次。
 * open：哪幾回模擬考已經做完。模擬考的題目做完之後才放進平常練習，之前不先曝光。
 */
export function pickItems<T extends Item>(all: T[], rows: Map<string, CardRow>, open: ReadonlySet<string>, want: readonly (readonly string[])[], today: number): T[] {
  const pool = all.filter(x => x.use === 'p' || open.has(x.use));
  const used = new Set<string>();
  const rank = (x: T) => {
    const r = rows.get(x.id);
    if (!r) return x.use === 'p' ? 1e6 : 1.5e6; // 沒做過。模擬考裡答對的，排在沒看過的題目後面
    return r.state.due <= today ? r.state.due - today : 2e6 + (r.state.last ?? 0);
  };
  const out: T[] = [];
  for (const types of want) {
    const best = pool.filter(x => types.includes(x.type) && !used.has(x.id)).map((x, i) => ({ x, k: rank(x), i })).sort((a, b) => a.k - b.k || a.i - b.i)[0];
    if (!best) continue;
    used.add(best.x.id);
    out.push(best.x);
  }
  return out;
}

/** 聽解一站 4 題，約 4 分鐘。課題和重點輪流，概要和發話輪流 */
export const listenToday = (today: number) => (today % 2 ? [['task'], ['say'], ['reply'], ['reply']] : [['point'], ['gist'], ['reply'], ['reply']]) as readonly string[][];
/** 考題一站 6 題，約 4 分鐘 */
export const quizToday = (today: number) =>
  [['bunpo'], ['bunmyaku'], today % 2 ? ['yomi'] : ['hyoki'], ['bunpo'], today % 2 ? ['narabe'] : ['iikae'], today % 2 ? ['yoho'] : ['bunmyaku']] as readonly string[][];
