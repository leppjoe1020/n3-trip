// 複習佇列與連續天數。純函式。
import type { ContextCard, GrammarTag } from '../data/types.ts';
import type { CardRow, DayRow } from '../store/db.ts';

export const FLOOR_SECONDS = 180; // 3 分鐘就算有來
export const SET_SECONDS = 900; // 一份 15 分鐘
/** 每天的新卡上限：1 份 6 張、2 份 13 張、3 份 18 張、4 份 24 張 */
export const NEW_PER_DAY = [0, 6, 13, 18, 24];

/** 昨天答錯的排最前面，其餘依逾期天數由多到少，最後才是新卡 */
export function buildQueue(rows: CardRow[], freshIds: string[], day: number, newLeft: number, limit = 60): string[] {
  const due = rows
    .filter(r => r.status === 'active' && r.state.interval > 0 && r.state.due <= day)
    .sort((a, b) => b.priority - a.priority || a.state.due - b.state.due || a.id.localeCompare(b.id));
  const known = new Set(rows.map(r => r.id));
  const fresh = freshIds.filter(id => !known.has(id)).slice(0, Math.max(0, newLeft));
  // 積欠太多時先還債：超過一節的量就不加新卡，超過一半就減半
  const over = due.length / limit;
  const add = over > 1 ? 0 : over > 0.5 ? Math.ceil(fresh.length / 2) : fresh.length;
  return [...due.map(r => r.id).slice(0, limit), ...fresh.slice(0, add)];
}

/** b002-13 → b002、c07 → c：同一批的卡主題相近 */
const batchOf = (id: string) => (id.includes('-') ? id.slice(0, id.lastIndexOf('-')) : id.replace(/\d+$/, ''));

/**
 * 新卡的順序。每一批平均打散：やっと、ようやく、とうとう 這種相近的字擠在同一天學，反而會互相干擾。
 * 有弱點時，弱點相關的卡和其他卡一張隔一張，不會連續好幾天都是同一種文法。
 */
export function freshOrder(cards: Pick<ContextCard, 'id' | 'grammar_tag'>[], weak: Set<GrammarTag>): string[] {
  const size = new Map<string, number>(), seen = new Map<string, number>();
  for (const c of cards) size.set(batchOf(c.id), (size.get(batchOf(c.id)) ?? 0) + 1);
  const spread = cards
    .map((c, i) => {
      const b = batchOf(c.id), k = seen.get(b) ?? 0;
      seen.set(b, k + 1);
      return { c, i, at: (k + 0.5) / size.get(b)! };
    })
    .sort((a, b) => a.at - b.at || a.i - b.i)
    .map(x => x.c);
  const first = spread.filter(c => weak.has(c.grammar_tag)), rest = spread.filter(c => !weak.has(c.grammar_tag));
  const out: string[] = [];
  for (let i = 0; i < Math.max(first.length, rest.length); i++) for (const c of [first[i], rest[i]]) if (c) out.push(c.id);
  return out;
}

export const studied = (d: DayRow | undefined) => !!d && d.seconds >= FLOOR_SECONDS;

/**
 * 連續天數。每 7 天可以自動補一天，偶爾漏掉不會歸零。
 * 今天還沒做不算斷，只是還沒加上去。
 */
export function streak(days: DayRow[], today: number): { count: number; usedPass: boolean } {
  const ok = new Set(days.filter(studied).map(d => d.day));
  let count = 0, lastPass = Infinity, usedPass = false;
  for (let d = ok.has(today) ? today : today - 1; ; d--) {
    if (ok.has(d)) { count++; continue; }
    const bridges = count > 0 && ok.has(d - 1) && lastPass - d >= 7;
    if (!bridges) break;
    lastPass = d;
    usedPass = true;
  }
  return { count, usedPass };
}
