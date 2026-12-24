// iPhone 從螢幕左右邊緣往內滑，系統會當成「上一頁／下一頁」。滑卡片時要擋下來。
import { useEffect, useRef, type RefObject } from 'react';
import { isIOS } from './platform.ts';

/** 系統從邊緣約 25 px 內開始認手勢，多留一點 */
export const EDGE = 32;
export const nearEdge = (x: number, width: number) => x < EDGE || x > width - EDGE;

/**
 * 在 touchstart 就擋下從邊緣開始的觸控，系統手勢便不會啟動（iOS 13.4 起有效）。
 * 代價是這次觸控不會自己捲動頁面，也不會產生 click，所以上下捲動和點按在這裡補回來。
 */
export function useEdgeGuard(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !isIOS()) return;
    let t0: { id: number; x: number; y: number; lastY: number; axis: 'x' | 'y' | null; target: Element } | null = null;
    const mine = (e: TouchEvent) => (t0 ? [...e.changedTouches].find(t => t.identifier === t0!.id) : undefined);
    const start = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (e.touches.length > 1 || !e.cancelable || !nearEdge(t.clientX, innerWidth)) return;
      e.preventDefault();
      t0 = { id: t.identifier, x: t.clientX, y: t.clientY, lastY: t.clientY, axis: null, target: e.target as Element };
    };
    const move = (e: TouchEvent) => {
      const t = mine(e);
      if (!t || !t0) return;
      const dx = t.clientX - t0.x, dy = t.clientY - t0.y;
      if (!t0.axis && Math.hypot(dx, dy) > 8) t0.axis = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : 'y';
      if (t0.axis === 'y') scrollBy(0, t0.lastY - t.clientY);
      t0.lastY = t.clientY;
    };
    const end = (e: TouchEvent) => {
      if (!mine(e) || !t0) return;
      const { axis, target } = t0;
      t0 = null;
      if (!axis && e.type === 'touchend') target.closest<HTMLElement>('button, a, summary')?.click();
    };
    el.addEventListener('touchstart', start, { passive: false });
    el.addEventListener('touchmove', move, { passive: true });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
    };
  }, [ref]);
}

/**
 * 第二層保險：頁面還在滑動時，系統手勢擋不住。先墊一筆同網址的歷史紀錄，被滑回去也還在這一頁。
 * 只墊一筆，而且要再動到卡片才會重墊，所以真的想離開時，連滑兩次就出得去。
 */
export function useBackCushion(): () => void {
  const armed = useRef(false);
  const arm = () => {
    if (armed.current || !isIOS()) return;
    armed.current = true;
    history.pushState({ ...history.state, cushion: true }, '');
  };
  useEffect(() => {
    const pop = () => { armed.current = !!(history.state as { cushion?: boolean } | null)?.cushion; };
    addEventListener('popstate', pop);
    return () => removeEventListener('popstate', pop);
  }, []);
  return arm;
}
