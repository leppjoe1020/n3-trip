// 儲存出狀況時告訴使用者，而不是默默掉資料
import { useSyncExternalStore } from 'react';

export type Health = 'ok' | 'full' | 'failed' | 'stale';
export const HEALTH_ZH: Record<Exclude<Health, 'ok'>, string> = {
  full: '瀏覽器空間滿了，剛才的作答沒存進去。到「我的」下載備份，再清出空間。',
  failed: '剛才的作答沒存進去。重新整理後再試；一直這樣就先下載備份。',
  stale: '這個網站在另一個分頁更新了。重新整理後再繼續，才不會存錯。',
};

let now: Health = 'ok';
const subs = new Set<() => void>();
export const setHealth = (h: Health) => {
  if (h === now) return;
  now = h;
  subs.forEach(f => f());
};
export const useHealth = () => useSyncExternalStore(f => (subs.add(f), () => void subs.delete(f)), () => now, () => now);

/** 包住每一次寫入：成功就清掉警告，失敗就亮出來再往外丟 */
export async function guarded<T>(work: Promise<T>): Promise<T> {
  try {
    const r = await work;
    if (now === 'full' || now === 'failed') setHealth('ok');
    return r;
  } catch (e) {
    const err = e as { name?: string; inner?: { name?: string } };
    const name = `${err?.name} ${err?.inner?.name}`;
    setHealth(/Quota/.test(name) ? 'full' : /DatabaseClosed|InvalidState/.test(name) ? 'stale' : 'failed');
    throw e;
  }
}
