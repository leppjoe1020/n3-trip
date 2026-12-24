// 頂部安全區。iOS 各版本對「主畫面版的網頁從哪裡開始」做法不同：
// 多數版本網頁從狀態列下面開始，不用再讓；少數版本會蓋到狀態列底下，才要讓開。
// 還有版本兩件事同時發生（網頁已經讓開，env() 卻還回報高度），直接用 env() 會多一條空白，所以量過再決定。
import { isInstalled } from './platform.ts';

export function topInset(o: { inset: number; screenH: number; innerH: number; standalone: boolean }): number {
  if (o.inset <= 0) return 0;
  if (!o.standalone) return o.inset; // 瀏覽器裡只有橫放之類的情況才會大於 0，照用
  return o.screenH - o.innerH >= o.inset - 2 ? 0 : o.inset; // 網頁比螢幕矮了這麼多，表示已經讓開
}

export function watchViewport() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:0;visibility:hidden;pointer-events:none;height:env(safe-area-inset-top)';
  document.documentElement.append(probe);
  const measure = () => {
    const portrait = innerHeight >= innerWidth;
    const long = Math.max(screen.width, screen.height), short = Math.min(screen.width, screen.height); // iOS 橫放時 screen 的寬高不會對調
    const sat = topInset({ inset: probe.offsetHeight, screenH: portrait ? long : short, innerH: innerHeight, standalone: isInstalled() });
    document.documentElement.style.setProperty('--sat', `${sat}px`);
  };
  measure();
  addEventListener('resize', measure);
  addEventListener('pageshow', measure);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(measure, 300); });
}
