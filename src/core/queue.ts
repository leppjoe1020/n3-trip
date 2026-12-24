// 複習佇列與連續天數。純函式。
import type { ContextCard, GrammarTag } from '../data/types.ts';
import type { CardRow, DayRow } from '../store/db.ts';

export const FLOOR_SECONDS = 180; // 3 分鐘就算有來
export const SET_SECONDS = 900; // 一份 15 分鐘
/** 逾期多少，用間隔當單位。間隔 60 天的卡晚 5 天沒關係，間隔 1 天的卡晚 5 天多半已經忘了 */
const lateness = (r: CardRow, day: number) => (day - r.state.due) / Math.max(1, r.state.interval);

/**
 * 昨天答錯的排最前面，其餘依逾期天數由多到少，最後才是新卡。
 * rescue：積欠很多時改用另一個順序，先救「還記得、再晚就忘」的卡。已經忘掉的晚幾天看也一樣，
 * 先看它們只會一直答錯，剛回來就更不想做。
 * rounds：今天還會看幾輪。到期的本來就分給好幾輪看，全部加起來才算積欠。
 */
export function buildQueue(rows: CardRow[], freshIds: string[], day: number, newLeft: number, limit = 60, rescue = false, rounds = 1): string[] {
  const due = rows
    .filter(r => r.status === 'active' && r.state.interval > 0 && r.state.due <= day)
    .sort((a, b) => (rescue ? lateness(a, day) - lateness(b, day) : b.priority - a.priority || a.state.due - b.state.due) || a.id.localeCompare(b.id));
  const known = new Set(rows.map(r => r.id));
  const fresh = freshIds.filter(id => !known.has(id)).slice(0, Math.max(0, newLeft));
  // 積欠太多時先還債：超過一節的量就不加新卡，超過一半就減半
  const over = due.length / (limit * rounds);
  const add = over > 1 ? 0 : over > 0.5 ? Math.ceil(fresh.length / 2) : fresh.length;
  return [...due.map(r => r.id).slice(0, limit), ...fresh.slice(0, add)];
}

/** b002-13 → b002、c07 → c：同一批的卡主題相近 */
const batchOf = (id: string) => (id.includes('-') ? id.slice(0, id.lastIndexOf('-')) : id.replace(/\d+$/, ''));

type Fresh = Pick<ContextCard, 'id' | 'grammar_tag'> & Partial<Pick<ContextCard, 'group' | 'jlpt_level'>>;
/**
 * 排在整段時間的前面幾成。N3 句型先學完才有時間再見幾次；N4 是底子，也往前放。
 * reach：照最近的步調，考前學得到全部的幾成。學不完的人，句型要再往前擠，否則最值錢的反而沒學到
 */
const early = (c: Fresh, reach: number) => (c.group === 'grammar' ? Math.min(0.55, reach * 0.7) : c.jlpt_level === 'N4' ? 0.75 : 1);

/**
 * 新卡的順序。每一批平均打散：やっと、ようやく、とうとう 這種相近的字擠在同一天學，反而會互相干擾。
 * 有弱點時，弱點相關的卡和其他卡一張隔一張，不會連續好幾天都是同一種文法。
 * words：單字表，平均插在語境卡之間，回傳的代號前面有 word:
 */
export function freshOrder(cards: Fresh[], weak: Set<GrammarTag>, words: string[] = [], reach = 1): string[] {
  const size = new Map<string, number>(), seen = new Map<string, number>();
  for (const c of cards) size.set(batchOf(c.id), (size.get(batchOf(c.id)) ?? 0) + 1);
  const spread: { id: string; tag?: GrammarTag; at: number }[] = cards.map(c => {
    const b = batchOf(c.id), k = seen.get(b) ?? 0;
    seen.set(b, k + 1);
    return { id: c.id, tag: c.grammar_tag, at: ((k + 0.5) / size.get(b)!) * early(c, reach) };
  });
  // 單字表是照主題寫的，用黃金比例跳著取，同主題的字才不會連在一起
  words.forEach((w, i) => spread.push({ id: `word:${w}`, at: 0.01 + 0.99 * ((i * 0.618034 + 0.31) % 1) }));
  spread.sort((a, b) => a.at - b.at);
  const first = spread.filter(c => c.tag && weak.has(c.tag)), rest = spread.filter(c => !c.tag || !weak.has(c.tag));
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
