// 自適應暖身：答錯就在同一個盲點往下找洞，答對就換盲點、加難度。
import { TAGS, type BlindSpot, type DrillQuestion, type GrammarTag } from '../data/types.ts';
import { lamp, type TagStat } from './weakness.ts';

export const WARMUP_LENGTH = 10;

export interface Asked {
  id: string;
  tag: GrammarTag;
  level: 1 | 2 | 3;
  ok: boolean;
}
export interface Picked {
  spot: BlindSpot;
  q: DrillQuestion;
  /** 因為上一題答錯，往下退一階來找洞 */
  probing: boolean;
}

/** 目前程度：從 2 開始，答對 +0.5，答錯 −0.5 */
export const ability = (asked: Asked[]) => asked.reduce((a, x) => Math.min(3, Math.max(1, a + (x.ok ? 0.5 : -0.5))), 2);

export function nextQuestion(
  spots: BlindSpot[], asked: Asked[], stats: Map<GrammarTag, TagStat>, recent: Set<string> = new Set(), rnd: () => number = Math.random,
): Picked | null {
  if (asked.length >= WARMUP_LENGTH) return null;
  const used = new Set(asked.map(a => a.id));
  const last = asked.at(-1);
  if (last && !last.ok) {
    const spot = spots.find(s => s.tag === last.tag)!;
    const easier = spot.drills.filter(q => q.level < last.level && !used.has(q.id)).sort((a, b) => b.level - a.level)[0];
    if (easier) return { spot, q: easier, probing: true };
  }
  const level = Math.round(ability(asked));
  const touched = new Set(asked.map(a => a.tag));
  const perAxis = new Map<string, number>();
  for (const a of asked) perAxis.set(TAGS[a.tag].axis, (perAxis.get(TAGS[a.tag].axis) ?? 0) + 1);
  const need = { red: 3, unknown: 2.5, amber: 2, green: 0.5 };
  const best = spots
    .filter(s => !touched.has(s.tag) && s.drills.some(q => !used.has(q.id)))
    .map(s => ({ s, score: need[lamp(stats.get(s.tag))] - 0.7 * (perAxis.get(TAGS[s.tag].axis) ?? 0) + rnd() * 0.4 }))
    .sort((a, b) => b.score - a.score)[0];
  if (!best) return null;
  const want = lamp(stats.get(best.s.tag)) === 'red' ? Math.max(1, level - 1) : level;
  const q = best.s.drills
    .filter(d => !used.has(d.id))
    .sort((a, b) => Number(recent.has(a.id)) - Number(recent.has(b.id)) || Math.abs(a.level - want) - Math.abs(b.level - want))[0];
  return { spot: best.s, q, probing: false };
}
