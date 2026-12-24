// srs.ts：SM-2 變體。純函式，不碰畫面與資料庫。
export type Grade = 0 | 1 | 2 | 3; // 忘了／勉強／記得／秒答

export interface SrsState {
  ease: number;        // SM-2 的 EF，1.3–2.8
  interval: number;    // 目前間隔（天），0 = 還沒學
  due: number;         // 到期日（日序；凌晨 4 點換日）
  last: number | null; // 上次複習的日序
  reps: number;        // 連續答對次數
  lapses: number;      // 學會後又忘記的次數
}

export const SRS = {
  easeInit: 2.5, easeMin: 1.3, easeMax: 2.8,
  easeStep: [-0.15, -0.05, 0, 0.1],
  second: 6, hardFactor: 1.2, easyBonus: 1.2,
  maxInterval: 180, leechLapses: 4,
};

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export const newState = (today: number): SrsState =>
  ({ ease: SRS.easeInit, interval: 0, due: today, last: null, reps: 0, lapses: 0 });

/** modifier：每週依實際答對率微調的全域倍率，見 tuneModifier */
export function review(s: SrsState, g: Grade, today: number, modifier = 1): SrsState {
  if (s.last === today) {
    // 同一天再遇到（任務、跟讀、第二次作答）：答對不加分；答錯改成明天再看
    return g === 0 ? { ...s, interval: 1, due: today + 1, reps: 0 } : s;
  }
  const ease = clamp(s.ease + SRS.easeStep[g], SRS.easeMin, SRS.easeMax);
  const learned = s.interval > 0;

  if (g === 0) {
    // 忘了：不管原本間隔多長，明天一定再見一次。易度下降，所以之後會長得比較慢
    return { ease, interval: 1, due: today + 1, last: today, reps: 0, lapses: s.lapses + (learned ? 1 : 0) };
  }

  let next: number;
  if (!learned) next = g === 3 ? 4 : 1;
  else if (s.reps <= 1 && s.interval < SRS.second) next = Math.max(s.interval, g === 1 ? 3 : SRS.second);
  else {
    const elapsed = today - s.last!;
    const late = elapsed - s.interval;
    // 晚複習仍答對：多等的天數算一半。提早複習：只算真正經過的天數，不灌水
    const base = late >= 0 ? s.interval + late / 2 : elapsed;
    const factor = g === 1 ? SRS.hardFactor : g === 2 ? ease : ease * SRS.easyBonus;
    next = Math.max(late >= 0 ? s.interval + 1 : s.interval, Math.round(base * factor * modifier));
  }
  next = Math.min(next, SRS.maxInterval);
  return { ease, interval: next, due: today + next, last: today, reps: s.reps + 1, lapses: s.lapses };
}

/** 作答結果換成評分，使用者不用自己按「難／易」 */
export function autoGrade(a: {
  correct: boolean; guessed: boolean; hintUsed: boolean;
  ms: number; medianMs: number; reps: number;
}): Grade {
  if (!a.correct || a.guessed) return 0;             // 「我是猜的」等於不會
  if (a.hintUsed) return 1;
  if (a.ms > 60_000) return 2;                       // 人離開了，不拿時間扣分
  if (a.ms > Math.max(6_000, a.medianMs * 2)) return 1;
  if (a.ms < a.medianMs * 0.6 && a.reps >= 2) return 3;
  return 2;
}

/** 每週跑一次：把熟卡（間隔 15 天以上）最近 200 次的答對率拉回 85–90%。
 *  只看熟卡：新卡本來就容易忘，算進去會把間隔越縮越短 */
export function tuneModifier(m: number, correct: number, total: number): number {
  if (total < 100) return m;
  const rate = correct / total;
  return clamp(rate < 0.85 ? m - 0.05 : rate > 0.9 ? m + 0.05 : m, 0.7, 1.4);
}
