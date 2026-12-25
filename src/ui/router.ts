import { useEffect, useSyncExternalStore } from 'react';

export type Page = 'home' | 'warmup' | 'anime' | 'trip' | 'cards' | 'studio' | 'read' | 'gaps' | 'me' | 'listen' | 'quiz' | 'exam';
const PAGES: Page[] = ['home', 'warmup', 'anime', 'trip', 'cards', 'studio', 'read', 'gaps', 'me', 'listen', 'quiz', 'exam'];

/** 網址用單純的 #名稱：#trip、#trip-m03、#studio-shadow */
export function parseHash(hash: string): { page: Page; arg: string } {
  const [page, ...rest] = hash.replace(/^#/, '').split('-');
  return PAGES.includes(page as Page) ? { page: page as Page, arg: rest.join('-') } : { page: 'home', arg: '' };
}

const subscribe = (f: () => void) => {
  addEventListener('hashchange', f);
  return () => removeEventListener('hashchange', f);
};
export function useRoute() {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  // 換頁後捲回頂端，並把焦點放到標題，螢幕報讀器才知道換頁了
  useEffect(() => {
    scrollTo(0, 0);
    document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
  }, [hash]);
  return parseHash(hash);
}
export const go = (hash: string) => { location.hash = hash; };

/** 重新整理也不會不見的草稿。寫不進去就算了 */
export const draft = {
  get(key: string): string {
    try { return sessionStorage.getItem(`n3trip.${key}`) ?? ''; } catch { return ''; }
  },
  set(key: string, v: string) {
    try { if (v) sessionStorage.setItem(`n3trip.${key}`, v); else sessionStorage.removeItem(`n3trip.${key}`); } catch { /* 沒有就沒有 */ }
  },
};
