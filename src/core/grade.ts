// 關卡裡打字（或用說的）作答時的評分。
// 這是關鍵字＋相似度比對，不是文法檢查，畫面上要老實說明。
import { politeness, type Level } from './translate.ts';
import { diff, normKana, type Diff } from './text.ts';
import type { MissionOption, MissionTurn } from '../data/types.ts';

export type Verdict = MissionOption['verdict'];
export interface FreeResult {
  verdict: Verdict;
  score: number;
  /** 和哪個寫好的選項幾乎一樣；有的話直接用它的說明 */
  match: MissionOption | null;
  best: MissionOption;
  diff: Diff;
  /** 沒提到的關鍵資訊，每組給第一個寫法 */
  missing: string[];
  level: Level;
}

export function gradeFree(input: string, turn: MissionTurn, dict?: Map<string, string>): FreeResult {
  const best = turn.options.find(o => o.verdict === 'natural')!;
  const compared = turn.options.map(o => ({ o, d: diff(input, o.jp, dict) }));
  const top = [...compared].sort((a, b) => b.d.similarity - a.d.similarity)[0];
  const d = compared.find(c => c.o === best)!.d;

  const kana = d.mine.map(u => u.k).join('');
  const raw = input.normalize('NFKC').replace(/\s/g, '');
  const groups = turn.must.map(g => g.some(k => raw.includes(k) || kana.includes(normKana(k))));
  const missing = turn.must.filter((_, i) => !groups[i]).map(g => g[0]);
  // 用羅馬字作答時，口氣要看轉成假名後的句子
  const level = politeness(/[a-z]{3,}/i.test(raw) ? kana : raw);

  const must = groups.filter(Boolean).length / Math.max(1, groups.length);
  const score = Math.round(60 * must + 25 * d.similarity + 15 * (level >= 3 ? 1 : level === 2 ? 0.3 : 0));
  const verdict: Verdict = score >= 80 ? 'natural' : score >= 50 ? 'awkward' : 'misread';
  if (top.d.similarity >= 0.92) return { verdict: top.o.verdict, score: top.o === best ? Math.max(score, 95) : Math.min(score, 75), match: top.o, best, diff: d, missing, level };
  return { verdict, score, match: null, best, diff: d, missing, level };
}
