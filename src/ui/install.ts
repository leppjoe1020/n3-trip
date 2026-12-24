// 「安裝到主畫面」：Chrome 系會給一個事件，要先攔下來，等使用者按按鈕才跳出
import { useSyncExternalStore } from 'react';

interface PromptEvent extends Event { prompt(): Promise<void> }
let event: PromptEvent | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); event = e as PromptEvent; emit(); });
  addEventListener('appinstalled', () => { event = null; emit(); });
}
export const useInstall = () => useSyncExternalStore(f => (subs.add(f), () => void subs.delete(f)), () => event, () => null);
export const install = async () => { await event?.prompt(); event = null; emit(); };
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
