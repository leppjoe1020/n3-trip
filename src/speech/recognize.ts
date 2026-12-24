// 語音辨識：只當打字的替代，不拿來評發音。iPhone 上不穩定，所以不開。
type Ctor = new () => {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
};
const get = (): Ctor | undefined => {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const canListen = () => !!get() && !isApple();

const HELP: Record<string, string> = {
  'not-allowed': '瀏覽器擋住了麥克風，改成允許後再試，或直接打字。',
  'no-speech': '沒聽到聲音，靠近一點再說一次。',
  network: '語音辨識需要網路，先用打字作答。',
  'audio-capture': '找不到麥克風，先用打字作答。',
  'language-not-supported': '這個瀏覽器不支援日語辨識，先用打字作答。',
};

/** 聽一句日文。回傳文字；失敗時丟出給人看的說明 */
export function listen(onInterim: (t: string) => void): { result: Promise<string>; stop: () => void } {
  const R = get()!;
  const r = new R();
  r.lang = 'ja-JP';
  r.interimResults = true;
  r.maxAlternatives = 1;
  r.continuous = false;
  let text = '';
  const result = new Promise<string>((ok, no) => {
    r.onresult = e => {
      text = Array.from(e.results, x => x[0].transcript).join('');
      onInterim(text);
    };
    r.onerror = e => { if (e.error !== 'aborted') no(HELP[e.error] ?? '語音辨識中斷了，先用打字作答。'); };
    r.onend = () => (text ? ok(text) : no(HELP['no-speech']));
    try { r.start(); } catch { no('語音辨識還在忙，稍等一秒再按。'); }
  });
  return { result, stop: () => r.stop() };
}
