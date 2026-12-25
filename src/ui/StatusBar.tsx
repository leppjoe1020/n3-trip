import { usePlan, useAxes, useDay, useDays, useStreak } from '../store/hooks.ts';
import { FLOOR_SECONDS, SET_SECONDS, studied } from '../core/queue.ts';
import { BACK_SECONDS } from '../core/pace.ts';
import { weakestAxis } from '../core/weakness.ts';
import { setPrefs, usePrefs, type DisplayMode } from '../store/prefs.ts';
import { Radar, Segment } from './bits.tsx';

export const MODES: { v: DisplayMode; zh: string; aria: string }[] = [
  { v: 'kana', zh: '假名', aria: '標假名' },
  { v: 'romaji', zh: '羅馬字', aria: '標羅馬拼音' },
  { v: 'blind', zh: '盲測', aria: '純漢字盲測，不標讀音' },
];

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** 車廂門上方的顯示器：今天的 15 分鐘、連續天數、弱點、標註切換。手機捲動後只留下面那排，省出閱讀空間 */
export function StatusBar() {
  const day = useDay();
  const p = usePlan();
  const s = useStreak();
  const total = useDays().filter(studied).length;
  const axes = useAxes();
  const weak = weakestAxis(axes);
  const { mode } = usePrefs();
  // 一份 15 分鐘：滿了就從下一份重新開始；全部達標後停在滿格
  const goal = p.back ? BACK_SECONDS : SET_SECONDS;
  const full = day.seconds >= goal * p.sets;
  const inSet = full ? goal : day.seconds % goal;
  const nth = Math.min(p.sets, Math.floor(day.seconds / goal) + 1);

  return (
    <div className="sticky top-[calc(var(--sat,0px)-3rem)] z-30 bg-lcd text-lcd-ink md:top-[var(--sat,0px)]">
      <div className="safe-x mx-auto grid max-w-[1080px] grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-2 md:grid-cols-[minmax(15rem,1fr)_auto_auto_auto] md:gap-x-7">
        <a href="#home" className="flex min-h-10 min-w-0 flex-col justify-center no-underline" aria-label={`回首頁。今天第 ${nth} 份，已經練習 ${clock(day.seconds)}`}>
          <span className="flex items-baseline justify-between gap-3 text-sm font-medium">
            <span className="whitespace-nowrap">{p.back ? '今天這樣就好' : `今天第 ${nth}／${p.sets} 份`}</span>
            <span className="whitespace-nowrap tabular-nums"><b className="text-base">{clock(inSet)}</b><span className="text-lcd-sub"> / {clock(goal)}</span></span>
          </span>
          <span className="relative mt-1 block h-2 rounded-full bg-white/18" role="progressbar" aria-label="這一份的進度" aria-valuemin={0} aria-valuemax={goal / 60} aria-valuenow={Math.floor(inSet / 60)}>
            <span className="absolute inset-y-0 left-0 rounded-full bg-tactile" style={{ width: `${(inSet / goal) * 100}%` }} />
            <span className="absolute top-1/2 h-3.5 w-0.5 -translate-y-1/2 bg-lcd-ink" style={{ left: `${(FLOOR_SECONDS / goal) * 100}%` }} title="滿 3 分鐘，今天就算有來" />
          </span>
        </a>
        <p className="whitespace-nowrap text-right text-sm font-medium md:text-left" title={s.usedPass ? '中間漏掉的一天已經自動補上，每 7 天可以補一次' : undefined}>
          {/* 斷過之後從 0 算起只會讓人不想回來，改顯示一共來過幾天，這個數字不會倒退 */}
          {s.count === 0 && total > 0 ? '來過' : '連續'} <b className="text-xl leading-none tabular-nums">{s.count === 0 && total > 0 ? total : s.count}</b> 天
        </p>
        <a href="#me" className="flex min-h-10 items-center gap-2 text-sm font-medium no-underline">
          <Radar axes={axes} size={38} stroke="var(--lcd-ink)" />
          <span className="whitespace-nowrap">{weak ? <>最弱：<b>{weak.zh}</b></> : `${p.setsDone ? '弱點' : '暖身後'}顯示弱點`}</span>
        </a>
        <Segment label="讀音標註" value={mode} options={MODES} onChange={v => setPrefs({ mode: v })} className="justify-self-end [&>button[aria-pressed=true]]:bg-lcd-ink [&>button[aria-pressed=true]]:text-lcd" />
      </div>
    </div>
  );
}
