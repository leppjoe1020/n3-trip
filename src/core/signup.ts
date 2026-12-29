// 首頁的報名提醒：現在該不該提、提多大聲。純函式。
import type { Sitting } from '../data/exam.ts';
import { dayOf } from './route.ts';

/** quiet 還早；soon 快到了，每天看一眼官網；open 正在報名；late 報名多半截止了 */
export type SignupState = 'quiet' | 'soon' | 'open' | 'late';
const YEAR = 365;
/** 去年的日期往後推一年。差一兩天沒關係，只用來抓大概 */
const guess = (s: Sitting) => s.signup ? { from: dayOf(s.signup.from), to: dayOf(s.signup.to) } : { from: dayOf(s.before.from) + YEAR, to: dayOf(s.before.to) + YEAR };

export function signupState(s: Sitting, today: number): SignupState {
  const { from, to } = guess(s), sure = !!s.signup;
  // 沒公布時前後都留寬一點：可能提早開始，也可能延到四月
  if (today < from - (sure ? 7 : 21)) return 'quiet';
  if (today < from) return 'soon';
  return today <= to + (sure ? 0 : 7) ? 'open' : 'late';
}
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
export function signupText(s: Sitting, today: number): string {
  const last = `${s.before.from.slice(0, 4)} 年是 ${md(s.before.from)}–${md(s.before.to)}`; // 不寫「去年」：跨年前後看，意思會不同
  const real = s.signup && `${md(s.signup.from)}–${md(s.signup.to)}`;
  switch (signupState(s, today)) {
    case 'quiet': return real ? `報名 ${real}。` : `報名日期還沒公布，${last}。`;
    case 'soon': return real ? `${real} 報名，快到了。` : `報名快開始了，${last}。每週看一次官網。`;
    case 'open': return real ? `正在報名，到 ${md(s.signup!.to)} 為止。` : `現在大概正在報名，${last}。今天就去官網確認。`;
    case 'late': return real ? '報名已經截止。沒報到的話，改準備十二月那次。' : `報名多半截止了，${last}。還沒報就先打電話問，不行就改十二月。`;
  }
}
