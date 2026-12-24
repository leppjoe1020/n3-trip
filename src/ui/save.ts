// 存檔。一般瀏覽器用下載連結；iPhone 主畫面版沒有下載，改叫出分享選單「儲存到檔案」；
// 在 Claude 的預覽頁裡要走它提供的下載功能。
import { isIOS } from './platform.ts';

interface Host { use?: (name: string) => Promise<{ save: (f: { filename: string; data: string }) => Promise<unknown> }> }
/** again：準備太久，瀏覽器忘了使用者剛剛按過，要請他再按一次 */
export type SaveResult = 'saved' | 'cancelled' | 'again' | 'failed';

export async function saveFile(filename: string, data: string): Promise<SaveResult> {
  const host = (window as unknown as { claude?: Host }).claude;
  if (host?.use) {
    try {
      const d = await host.use('downloads');
      await d.save({ filename, data });
      return 'saved';
    } catch {
      return 'failed';
    }
  }
  if (isIOS() && navigator.canShare) {
    const files = [new File([data], filename, { type: 'application/json' })];
    if (navigator.canShare({ files })) {
      try {
        await navigator.share({ files });
        return 'saved';
      } catch (e) {
        const name = (e as DOMException)?.name;
        return name === 'AbortError' ? 'cancelled' : name === 'NotAllowedError' ? 'again' : 'failed';
      }
    }
  }
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'saved';
}
