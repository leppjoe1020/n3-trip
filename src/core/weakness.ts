// 弱點標籤：每個標籤只看「最近約 20 次」的對錯。
import { AXES, TAGS, type Axis, type GrammarTag } from '../data/types.ts';

export interface TagStat {
  tag: GrammarTag;
  hit: number;
  miss: number;
  at: number;
}
export type Lamp = 'unknown' | 'red' | 'amber' | 'green';

const DECAY = 0.95;

export const recordTag = (t: TagStat, ok: boolean, weight: number, at: number): TagStat => ({
  tag: t.tag,
  at,
  hit: t.hit * DECAY + (ok ? weight : 0),
  miss: t.miss * DECAY + (ok ? 0 : weight),
});

export const mastery = (t: Pick<TagStat, 'hit' | 'miss'>) => (t.hit + 1) / (t.hit + t.miss + 2);

export function lamp(t: TagStat | undefined): Lamp {
  if (!t || t.hit + t.miss < 2.8) return 'unknown';
  const p = mastery(t);
  return p < 0.6 ? 'red' : p < 0.8 ? 'amber' : 'green';
}

export interface AxisScore {
  axis: Axis;
  zh: string;
  /** 0–1；還沒有紀錄是 null */
  value: number | null;
  worst?: GrammarTag;
}

/** 雷達的六個軸：同一軸的標籤依作答次數加權平均 */
export function axisScores(stats: TagStat[]): AxisScore[] {
  return (Object.keys(AXES) as Axis[]).map(axis => {
    const mine = stats.filter(s => TAGS[s.tag]?.axis === axis && s.hit + s.miss > 0);
    if (!mine.length) return { axis, zh: AXES[axis], value: null };
    const n = mine.reduce((a, s) => a + s.hit + s.miss, 0);
    const value = mine.reduce((a, s) => a + mastery(s) * (s.hit + s.miss), 0) / n;
    const worst = [...mine].sort((a, b) => mastery(a) - mastery(b))[0].tag;
    return { axis, zh: AXES[axis], value, worst };
  });
}

export const weakestAxis = (scores: AxisScore[]) =>
  scores.filter(s => s.value !== null).sort((a, b) => a.value! - b.value!)[0] ?? null;
