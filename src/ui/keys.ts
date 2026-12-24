import { useEffect, useRef } from 'react';

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/**
 * 全頁快捷鍵。handler 回傳 false 代表沒有處理，瀏覽器照原本的行為走。
 * 打字中、輸入法組字中、按著不放、搭配 Ctrl／⌘／Alt 時一律不觸發。
 */
export function useKeys(handler: (key: string, e: KeyboardEvent) => boolean | void) {
  const latest = useRef(handler); // 永遠呼叫最新的 handler，不會拿到舊畫面的狀態
  latest.current = handler;
  useEffect(() => {
    let swallow = false;
    const down = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      if (latest.current(e.key, e) === false) return;
      e.preventDefault();
      swallow = e.key === ' '; // 焦點在按鈕上時，空白鍵放開還會再觸發一次 click
    };
    const up = (e: KeyboardEvent) => {
      if (swallow && e.key === ' ') e.preventDefault();
      swallow = false;
    };
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
    };
  }, []);
}
