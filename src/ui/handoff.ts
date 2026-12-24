// 把一句話帶去另一頁練：網址只能是單純的 #名稱，所以句子放 sessionStorage
import { draft, go } from './router.ts';
import type { Markup } from '../data/types.ts';

export interface Picked {
  jp: Markup;
  zh: string;
}
export const sendTo = (hash: 'studio-split' | 'studio-shadow', p: Picked) => {
  draft.set('studio.line', JSON.stringify(p));
  go(hash);
};
export const receive = (): Picked | null => {
  try {
    const p = JSON.parse(draft.get('studio.line') || 'null');
    return typeof p?.jp === 'string' ? { jp: p.jp, zh: String(p.zh ?? '') } : null;
  } catch {
    return null;
  }
};
