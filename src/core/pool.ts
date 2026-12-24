// 跟讀與聽寫要練哪幾句：學過的優先，用日期當種子，所以每天不同、同一天固定。純函式。
import { parse } from './ruby.ts';
import { chunkMoras } from './prosody.ts';
import type { Markup } from '../data/types.ts';

export interface PoolLine {
  id: string;
  jp: Markup;
  zh: string;
}

/** mulberry32：小而穩定的亂數，同一個種子永遠給同一串 */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const lengthOf = (jp: Markup) => parse(jp).reduce((n, c) => n + chunkMoras(c).length, 0);

/** known：學過的語境卡 id。同一張卡不會一次出兩句 */
export function pickLines(lines: PoolLine[], known: Set<string>, seed: number, n: number, test: (l: PoolLine) => boolean): PoolLine[] {
  const rnd = seeded(seed);
  const ranked = lines
    .filter(test)
    .map(l => ({ l, owner: l.id.split('.')[0], r: rnd() + (known.has(l.id.split('.')[0]) ? 0 : 1) }))
    .sort((a, b) => a.r - b.r);
  const used = new Set<string>();
  const out: PoolLine[] = [];
  for (const { l, owner } of ranked) {
    if (out.length === n) break;
    if (used.has(owner)) continue;
    used.add(owner);
    out.push(l);
  }
  return out;
}
