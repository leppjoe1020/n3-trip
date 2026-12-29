// 讀解：下一篇選哪個、關鍵句在哪、生字出自哪一句。純函式。
import type { Passage, PassageLine, Trap } from '../data/types.ts';
import { HAN, plain } from './ruby.ts';

export interface ReadResult {
  id: string;
  ok: number;
  total: number;
  secs: number;
  at: number;
  times: number;
  traps: Partial<Record<Trap, number>>;
}

/** 平常看得到的文章。模擬考用的，做完那一回才放進來 */
export const visible = (all: Passage[], open: ReadonlySet<string>) => all.filter(p => !p.use || open.has(p.use));

/** 長文約 8 分鐘，等於讀解加考題兩站。今天還有考題站可以抵的時候才排，每天的份量才不會變多 */
export const LONG_COVERS = 'quiz' as const;
/** 沒讀過的先，短篇兩篇配一篇長的；都讀過就挑答對率最低、最久沒碰的。long：今天排不排得下長文 */
export function nextPassage(every: Passage[], done: Map<string, ReadResult>, long = true): Passage {
  const all = long ? every : every.filter(p => p.kind !== 'long');
  const fresh = all.filter(p => !done.has(p.id));
  if (fresh.length) {
    const short = fresh.filter(p => p.kind === 'short'), big = fresh.filter(p => p.kind !== 'short');
    const wantLong = done.size % 3 === 2;
    return (wantLong ? (big[0] ?? short[0]) : (short[0] ?? big[0]))!;
  }
  return [...all].sort((a, b) => {
    const x = done.get(a.id)!, y = done.get(b.id)!;
    return x.ok / x.total - y.ok / y.total || x.at - y.at;
  })[0];
}

export const linesOf = (p: Passage): PassageLine[] => p.docs.flatMap(d => d.lines);
/** 第 n 題（從 1 開始）的關鍵句 */
export const evidence = (p: Passage, n: number) => linesOf(p).filter(l => l.keys?.includes(n));

/** 生字出現在哪一句。動詞會變化，所以只比漢字的部分 */
export function lineOfWord(p: Passage, kanji: string): { jp: string; zh: string } | null {
  const stem = [...kanji].filter(c => HAN.test(c)).join('') || kanji;
  const han = (s: string) => [...plain(s)].filter(c => HAN.test(c)).join('');
  // 先找內文，再找標題和發布者
  const all = [...linesOf(p).flatMap(l => l.jp.map(jp => ({ jp, zh: l.zh }))), { jp: p.title, zh: p.title_zh }, ...p.docs.map(d => ({ jp: d.from, zh: d.from_zh }))];
  for (const l of all) if (plain(l.jp).includes(kanji) || (HAN.test(kanji) && han(l.jp).includes(stem))) return l;
  return null;
}

export const worstTrap = (rows: ReadResult[]): { trap: Trap; n: number } | null => {
  const sum = new Map<Trap, number>();
  for (const r of rows) for (const [t, n] of Object.entries(r.traps) as [Trap, number][]) sum.set(t, (sum.get(t) ?? 0) + n);
  const top = [...sum].sort((a, b) => b[1] - a[1])[0];
  return top ? { trap: top[0], n: top[1] } : null;
};
