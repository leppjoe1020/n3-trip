// LocalStorage 只放掉了也無所謂的介面偏好。讀寫都可能失敗（無痕模式、空間滿、沙盒），一律當作沒有。
import { useSyncExternalStore } from 'react';

export type DisplayMode = 'kana' | 'romaji' | 'blind';
export interface Prefs {
  mode: DisplayMode;
  theme: 'auto' | 'light' | 'dark';
  slow: number; // 慢速倍率
  loops: number; // 跟讀循環次數
}
const KEY = 'n3trip.ui.v1';
const DEFAULTS: Prefs = { mode: 'kana', theme: 'auto', slow: 0.75, loops: 3 };

const clean = (x: unknown): Prefs => {
  const p = (typeof x === 'object' && x !== null ? x : {}) as Partial<Prefs>;
  return {
    mode: p.mode === 'romaji' || p.mode === 'blind' ? p.mode : 'kana',
    theme: p.theme === 'light' || p.theme === 'dark' ? p.theme : 'auto',
    slow: typeof p.slow === 'number' && p.slow >= 0.5 && p.slow <= 0.9 ? p.slow : DEFAULTS.slow,
    loops: typeof p.loops === 'number' && p.loops >= 1 && p.loops <= 5 ? Math.round(p.loops) : DEFAULTS.loops,
  };
};
const load = (): Prefs => {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return DEFAULTS;
  }
};

let now: Prefs | null = null;
const subs = new Set<() => void>();
const get = () => (now ??= load());
const emit = () => subs.forEach(f => f());

export function setPrefs(p: Partial<Prefs>) {
  now = clean({ ...get(), ...p });
  try {
    localStorage.setItem(KEY, JSON.stringify(now));
  } catch { /* 存不進去就只在這次有效 */ }
  emit();
}
// 另一個分頁改了設定，這邊跟著變
if (typeof window !== 'undefined') addEventListener('storage', e => { if (e.key === KEY || e.key === null) { now = load(); emit(); } });

export const usePrefs = () => useSyncExternalStore(f => (subs.add(f), () => void subs.delete(f)), get, get);
