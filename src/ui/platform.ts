// 認出 iPhone／iPad 和 WebKit。只用在瀏覽器行為真的不同、又沒有功能可以偵測的地方。
const ua = () => (typeof navigator === 'undefined' ? '' : (navigator.userAgent ?? ''));

/** iPhone、iPad。iPadOS 會自稱是 Mac，所以多看有沒有觸控 */
export const isIOS = () => /iPhone|iPad|iPod/.test(ua()) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Safari，以及 iPhone 上的所有瀏覽器（底層都是 WebKit） */
export const isWebKit = () => /AppleWebKit/.test(ua()) && !/Chrome\/|Android/.test(ua());
/** 從主畫面圖示打開 */
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
