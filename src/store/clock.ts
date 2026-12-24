// 學習計時。只有「畫面看得到、停在練習頁、60 秒內有動作」才算時間。
import { addSeconds } from './actions.ts';
import { onSpeak } from '../speech/speak.ts';

const IDLE = 60_000;
const FLUSH = 5;
let active = false;
let touched = 0;
let pending = 0;

export const touch = () => { touched = Date.now(); };
/** 進出練習頁時切換 */
export const setStudying = (on: boolean) => {
  if (on) touch();
  else flush();
  active = on;
};
function flush() {
  if (!pending) return;
  const n = pending;
  pending = 0;
  void addSeconds(n).catch(() => { pending += n; }); // 寫入失敗就留到下次
}

export function startClock(): () => void {
  const tick = setInterval(() => {
    if (!active || document.visibilityState !== 'visible' || Date.now() - touched > IDLE) return;
    if (++pending >= FLUSH) flush();
  }, 1000);
  const hide = () => { if (document.visibilityState === 'hidden') flush(); };
  const events = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
  events.forEach(e => addEventListener(e, touch, { passive: true }));
  document.addEventListener('visibilitychange', hide);
  addEventListener('pagehide', flush);
  const off = onSpeak(touch);
  return () => {
    clearInterval(tick);
    events.forEach(e => removeEventListener(e, touch));
    document.removeEventListener('visibilitychange', hide);
    removeEventListener('pagehide', flush);
    off();
    flush();
  };
}
