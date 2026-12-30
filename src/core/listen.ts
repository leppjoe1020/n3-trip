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
  /** 文章填空三格共用一篇，挑到一格就把同一篇的一起帶出來，不然每一格都要重讀一篇新的 */
  const text = (x: T) => (x.type === 'bunsho' ? x.id.replace(/-\d+$/, '') : '');
  let same = '';
  for (const types of want) {
    const best = pool.filter(x => types.includes(x.type) && !used.has(x.id)).map((x, i) => ({ x, k: same && text(x) === same ? -1e9 : rank(x), i })).sort((a, b) => a.k - b.k || a.i - b.i)[0];
    if (!best) continue;
    used.add(best.x.id);
    same = text(best.x) || same;
    out.push(best.x);
  }
  // 同一篇的三格照 ①②③ 出
  const at = out.findIndex(x => x.type === 'bunsho');
  return at < 0 ? out : [...out.slice(0, at), ...out.slice(at).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }))];
}

/**
 * 聽解一站 4 題，約 4 分鐘。課題和重點輪流，概要和發話輪流。
 * 一天只做一份的人，四天才輪到一次聽解，所以不能只看單雙日：那樣永遠碰不到其中一半的題型。
 */
export const listenToday = (today: number, round = 0) =>
  ((today + Math.floor(today / 4) + round) % 2 ? [['task'], ['say'], ['reply'], ['reply']] : [['point'], ['gist'], ['reply'], ['reply']]) as readonly string[][];

const QUIZ_SETS: readonly (readonly string[])[] = [
  ['bunpo', 'bunmyaku', 'hyoki', 'bunpo', 'iikae', 'bunmyaku'],
  ['bunpo', 'bunmyaku', 'yomi', 'bunpo', 'narabe', 'yoho'],
  ['bunpo', 'yomi', 'iikae', 'bunpo', 'hyoki', 'bunmyaku'],
  // 文章填空一篇三格，抵三題
  ['bunpo', 'narabe', 'yomi', 'bunsho', 'bunsho', 'bunsho'],
];
/** 考題一站 6 題，約 4 分鐘。四種組合輪流；一天只做一份的人隔天才有考題，所以兩天換一種 */
export const quizToday = (today: number, round = 0): readonly string[][] => QUIZ_SETS[(Math.floor(today / 2) + round) % QUIZ_SETS.length].map(t => [t]);
