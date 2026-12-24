// 日語朗讀。依序嘗試：自然語音（連線）→ 裝置語音 → 其他雲端語音 → 內建音檔 → 只看文字。
// 每一層失敗就往下一層走，畫面永遠拿得到「實際用了哪一層」。
import { parse, plain, speakText } from '../core/ruby.ts';
import { chunkMoras } from '../core/prosody.ts';
import type { Markup } from '../data/types.ts';
import { isWebKit } from '../ui/platform.ts';

export type Layer = 'local' | 'cloud' | 'file' | 'text';
export interface Spoken {
  layer: Layer;
  /** 從真的出聲到唸完 */
  ms: number;
  /** 被 stop() 或下一句打斷 */
  cut: boolean;
}
export interface SpeechState {
  /** 正在唸哪一句（呼叫端給的 key） */
  key: string | null;
  layer: Layer | null;
  /** null＝還在找 */
  voices: number | null;
}

let prefs = { rate: 1, voiceURI: null as string | null };
export const setSpeechPrefs = (p: Partial<typeof prefs>) => { prefs = { ...prefs, ...p }; };

/* ── 給 React 訂閱的狀態 ── */
let state: SpeechState = { key: null, layer: null, voices: null };
const subs = new Set<() => void>();
const set = (p: Partial<SpeechState>) => {
  state = { ...state, ...p };
  subs.forEach(f => f());
};
export const speechStore = { get: () => state, subscribe: (f: () => void) => (subs.add(f), () => void subs.delete(f)) };

const synth = () => (typeof globalThis.speechSynthesis === 'undefined' ? null : globalThis.speechSynthesis);

/** 設定裡選這個，就一律播內建音檔，不用系統語音 */
export const FILE_VOICE = 'file';

/* ── iPhone 的聲音要先過三關 ──
   1. 第一次出聲必須在點擊的當下發生，之後程式才能自己播。
   2. 切到別的 App 再回來，朗讀引擎可能卡在「排隊中」，要清空佇列才會動。
   3. 用過麥克風之後，聲音會改走聽筒，要自己切回喇叭。 */
type SessionType = 'auto' | 'playback' | 'play-and-record';
export function audioSession(type: SessionType) {
  const a = (globalThis.navigator as { audioSession?: { type: string } } | undefined)?.audioSession; // 只有 Safari 有
  try { if (a && a.type !== type) a.type = type; } catch { /* 不給改就照瀏覽器預設 */ }
}

const SILENCE = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';
let player: HTMLAudioElement | null = null;
let primed = false;
/** 每次點擊都會呼叫；已經解鎖過就什麼都不做。從背景回來後會再解鎖一次 */
export function unlockAudio() {
  if (primed) return;
  primed = true;
  audioSession('playback');
  player ??= new Audio();
  // 靜音播放就能解鎖，而且不會打斷正在放的音樂
  player.muted = true;
  player.src = SILENCE;
  player.play().catch((e: unknown) => { if ((e as DOMException)?.name === 'NotAllowedError') primed = false; });
  // 空字串不會出聲，但 iOS 會記住「使用者同意朗讀」
  const s = synth();
  if (s && !s.speaking) s.speak(new SpeechSynthesisUtterance(''));
}

/** 離開畫面：iOS 會把聲音掐斷，而且不給任何事件。自己先停乾淨，才不會有流程一直等下去 */
export function sleep() {
  stop();
  synth()?.cancel();
}
/** 回到畫面：清掉卡住的佇列，並重新給引擎機會 */
export function wake() {
  primed = false;
  strikes = 0;
  deadUntil = 0;
  const s = synth();
  if (!s) return;
  s.cancel();
  s.resume?.();
  cancelledAt = Date.now();
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' ? sleep() : wake()));
  addEventListener('pagehide', sleep);
  addEventListener('pageshow', e => { if (e.persisted) wake(); });
}

/* ── 語音清單 ── */
const isJa = (v: SpeechSynthesisVoice) => /^ja([-_]|$)/i.test(v.lang); // Android 會回傳 ja_JP
const NOVELTY = /Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley|eloquence/; // iOS 的趣味語音，音調不準
const NATURAL = /natural|neural|premium|enhanced|siri/i;

/** 名稱會翻成系統語言，voiceURI 不會，所以兩個都看 */
const score = (v: SpeechSynthesisVoice) => {
  const id = `${v.name} ${v.voiceURI}`;
  return (v.voiceURI === prefs.voiceURI ? 100 : 0) + (NATURAL.test(id) ? 10 : 0) + (v.localService ? 5 : 0) - (NOVELTY.test(id) ? 20 : 0);
};

let searched = false; // 等過一次還是沒有，之後就不再每句都等 1.5 秒

/** 清單是非同步載入的：每 100 ms 問一次，最多等 1.5 秒 */
export async function jaVoices(timeout = searched ? 0 : 1500): Promise<SpeechSynthesisVoice[]> {
  const s = synth();
  if (!s) { set({ voices: 0 }); return []; }
  for (const t0 = Date.now(); ; ) {
    const ja = s.getVoices().filter(isJa);
    if (ja.length || Date.now() - t0 >= timeout) {
      if (timeout) searched = true;
      if (state.voices !== ja.length) set({ voices: ja.length });
      return ja.sort((a, b) => score(b) - score(a));
    }
    await new Promise(r => setTimeout(r, 100));
  }
}

/* ── 一句話的三種唸法 ── */
let ticket = 0;
let cancelledAt = 0;
let warm = false; // 引擎這次開站後出過聲了嗎。第一次要載入聲音，比較慢
let strikes = 0; // 連續幾次叫了不出聲
let deadUntil = 0; // 引擎沒反應：先用備援，過一陣子再試，不要每句都等逾時
const PENALTY = [20_000, 60_000, 300_000];
let holding: SpeechSynthesisUtterance | null = null; // 留著參照：沒人引用的 utterance 會被回收，onend 就不來了
type Outcome = 'ok' | 'fail' | 'cut' | 'dead';
const wait = (ms: number) => new Promise<void>(ok => setTimeout(ok, ms));

/** 剛取消上一句就馬上開口，新的一句會收不到事件，甚至被吃掉。Safari 要隔久一點 */
async function settle(mine: number) {
  const s = synth();
  const gap = cancelledAt + (isWebKit() ? 180 : 60) - Date.now();
  if (gap > 0) await wait(gap);
  for (let i = 0; i < 12 && mine === ticket && s?.speaking; i++) await wait(30);
}

function utter(text: string, voice: SpeechSynthesisVoice, rate: number, mine: number, moras: number, patience: number, began: () => void, pitch = 1): Promise<Outcome> {
  const s = synth()!;
  return new Promise(done => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = 'ja-JP';
    u.rate = rate;
    u.pitch = pitch;
    holding = u;
    let guard: ReturnType<typeof setTimeout>;
    let poll: ReturnType<typeof setInterval> | undefined;
    const drop = () => { s.cancel(); cancelledAt = Date.now(); };
    const finish = (r: Outcome) => {
      clearTimeout(guard);
      clearInterval(poll);
      if (holding === u) holding = null;
      done(mine === ticket ? r : 'cut');
    };
    // 有些環境呼叫後沒聲音也不報錯：等不到開始就放棄；開始後太久沒結束也放行，流程才不會卡住
    guard = setTimeout(() => { drop(); finish('dead'); }, patience);
    u.onstart = () => {
      if (mine === ticket) began();
      warm = true;
      strikes = 0;
      const t0 = Date.now();
      const least = (moras / 9 / rate) * 500; // 至少該唸這麼久
      clearTimeout(guard);
      guard = setTimeout(() => { drop(); finish('ok'); }, (moras / 3 / rate) * 1000 + 4000);
      // iOS 偶爾不送 onend。引擎自己說沒在唸了，就當作唸完
      let idle = 0;
      poll = setInterval(() => {
        idle = !s.speaking && !s.pending && Date.now() - t0 > least ? idle + 1 : 0;
        if (idle >= 3) finish('ok');
      }, 200);
    };
    u.onend = () => finish('ok');
    u.onerror = () => finish('fail'); // 被 stop() 打斷時 ticket 已經變了，finish 會自己改成 cut
    s.speak(u);
  });
}

/** 名稱要和 vite.config.ts 的 runtimeCaching 一致 */
const AUDIO_CACHE = 'n3-audio';
const packUrl = (name: string) => `${import.meta.env.BASE_URL}audio/${name}`;
const packs = new Map<string, Promise<ArrayBuffer | null>>();
const loadPack = (name: string) => {
  if (!packs.has(name)) {
    const p = fetch(packUrl(name)).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    packs.set(name, p);
    void p.then(b => { if (!b) packs.delete(name); }); // 失敗不快取，連上網後可以再試
  }
  return packs.get(name)!;
};

const MP3_LEAD = 0.046; // mp3 編碼會在最前面多出約 46 毫秒
const audioIndex = () => import('../data/audio-index.json').then(m => m.default as { packs: string[]; at: Record<string, number[]> });
/** 這一句有沒有內建音檔 */
const hasFile = async (text: string) => import.meta.env.MODE !== 'single' && text in (await audioIndex()).at;

/** 用共用的播放器播一個網址。iPhone 只有解鎖過的那個播放器能自己出聲，所以全站都走這裡 */
async function playSource(url: string, rate: number, mine: number, began: () => void, span?: { from: number; to: number }): Promise<Outcome> {
  player ??= new Audio();
  const p = player;
  let watch: ReturnType<typeof setInterval> | undefined;
  let guard: ReturnType<typeof setTimeout> | undefined;
  const off = () => {
    clearInterval(watch);
    clearTimeout(guard);
    p.onended = p.onpause = p.onerror = p.onplaying = p.onloadedmetadata = null;
  };
  try {
    return await new Promise<Outcome>(done => {
      const end = (r: Outcome) => done(mine === ticket ? r : 'cut');
      p.onended = () => end('ok');
      p.onerror = () => end('fail');
      p.onplaying = () => {
        clearTimeout(guard);
        if (mine === ticket) began();
        // 不是自己按停、也不是播完：來電、切到別的 App。沒有下文了，當作被打斷。
        // 等到真的開始播才聽這個事件：上一句的 pause 會晚一百多毫秒才到，太早掛上去會被誤認
        p.onpause = () => { if (mine !== ticket) done('cut'); else if (!p.ended) setTimeout(() => done('cut')); };
        if (span) watch ??= setInterval(() => { if (p.currentTime >= span.to) { p.pause(); end('ok'); } }, 15);
      };
      guard = setTimeout(() => end('fail'), 5000);
      p.muted = false;
      p.src = url;
      p.playbackRate = p.defaultPlaybackRate = rate;
      const go = () => {
        if (span) p.currentTime = span.from;
        p.play().catch(() => end('fail'));
      };
      // Safari 要等讀到長度之後才能跳到中間；太久沒讀到就直接播
      if (span && p.readyState < 1) {
        const late = setTimeout(() => { p.onloadedmetadata = null; go(); }, 800);
        p.onloadedmetadata = () => { clearTimeout(late); go(); };
      } else go();
    });
  } finally {
    off();
  }
}

/** clip：只播整句裡的第 from 到 to 塊。索引裡存了每一塊的起訖毫秒 */
async function playFile(text: string, rate: number, mine: number, began: () => void, clip?: { from: number; to: number }): Promise<Outcome> {
  if (import.meta.env.MODE === 'single') return 'fail'; // 單檔版沒有附音檔
  const index = await audioIndex();
  const at = index.at[text];
  if (!at || (clip && at.length < 3 + clip.to * 2)) return 'fail';
  const buf = await loadPack(index.packs[at[0]]);
  if (!buf) return 'fail';
  if (mine !== ticket) return 'cut';
  const span = clip && { from: at[3 + clip.from * 2] / 1000 + MP3_LEAD, to: at[2 + clip.to * 2] / 1000 + MP3_LEAD + 0.02 };
  const url = URL.createObjectURL(new Blob([buf.slice(at[1], at[1] + at[2])], { type: 'audio/mpeg' }));
  try {
    return await playSource(url, rate, mine, began, span);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 播自己的錄音 */
export async function playRecording(url: string): Promise<void> {
  stop();
  const mine = ++ticket;
  audioSession('playback');
  await playSource(url, 1, mine, () => {});
}

export function stop() {
  ticket++;
  player?.pause();
  const s = synth();
  if (s?.speaking || s?.pending) {
    s.cancel();
    cancelledAt = Date.now();
  }
  if (state.key !== null) set({ key: null });
}

/** 雲端語音一次唸太久會被切斷：依句號切短 */
export const sentences = (s: string) => s.match(/[^。！？]+[。！？…]*/g) ?? [s];

const hooks = new Set<() => void>();
/** 播放時也算在學習，計時器會來訂閱 */
export const onSpeak = (f: () => void) => (hooks.add(f), () => void hooks.delete(f));

/* ── 目標語速：各引擎在倍率 1 時的實際速度不同，邊播邊量，再換算成倍率 ── */
const base: Record<Layer, number> = { local: 7.4, cloud: 7.2, file: 6.6, text: 7 };
/** 想要每秒幾拍 → 該給引擎多少倍率 */
export const rateFor = (morasPerSec: number) => morasPerSec / base[state.layer ?? 'local'];
function learnSpeed(layer: Layer, moras: number, ms: number, pauses: number, rate: number) {
  if (layer === 'text' || moras < 8) return;
  const got = moras / Math.max(0.3, ms / 1000 - pauses * 0.25) / rate;
  if (got > 3 && got < 14) base[layer] = base[layer] * 0.5 + got * 0.5;
}

export interface SayOptions {
  /** 相對倍率，會再乘上設定裡的朗讀速度；exact 為 true 時不乘 */
  rate?: number;
  exact?: boolean;
  key?: string;
  /** 真的出聲的那一刻，節拍條從這裡開始跑 */
  onStart?: () => void;
  /** 這次唸的是哪一句的第幾塊到第幾塊。沒有日語語音時，從整句的音檔裡切出這一段 */
  clip?: { whole: Markup; from: number; to: number };
  /** 聽解的對話分男女聲。裝置有男聲就用，沒有就把同一個聲音壓低 */
  who?: 'm' | 'f';
}
const MALE = /otoya|hattori|keita|ichiro|takumi|(^|[^e])male|男/i;

/** 唸一句。回傳實際用了哪一層、唸了多久 */
export async function say(src: Markup, { rate = 1, exact = false, key = src, onStart, clip, who }: SayOptions = {}): Promise<Spoken> {
  stop();
  // 使用者還沒點過畫面時（例如直接打開關卡網址），瀏覽器不准出聲。這不是裝置沒聲音，所以不要報錯
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return { layer: 'text', ms: 0, cut: true };
  const mine = ++ticket;
  hooks.forEach(f => f());
  set({ key });
  const chunks = parse(src);
  const r = Math.min(2, Math.max(0.4, exact ? rate : rate * prefs.rate));
  const moras = chunks.reduce((n, c) => n + chunkMoras(c).length, 0);
  const pauses = chunks.slice(0, -1).filter(c => /[、。！？…]$/.test(c.text)).length;
  let t0 = 0;
  const began = () => { if (!t0) { t0 = Date.now(); onStart?.(); } };
  const done = (layer: Layer, cut = false): Spoken => {
    const ms = t0 ? Date.now() - t0 : 0;
    if (!cut) learnSpeed(layer, moras, ms, pauses, r);
    if (mine === ticket) set(cut ? { key: null } : { key: null, layer });
    return { layer, ms, cut };
  };

  audioSession('playback');
  const whole = `${who === 'm' ? '♂' : ''}${plain(clip?.whole ?? src)}`;
  const isMale = (v: SpeechSynthesisVoice) => MALE.test(`${v.name} ${v.voiceURI}`);
  const [voices, filed] = await Promise.all([jaVoices(), hasFile(whole).catch(() => false)]);
  await settle(mine);
  if (mine !== ticket) return done('text', true);
  // 沒有網路就跳過雲端語音；其餘依分數一個一個試，最多試三個
  const usable = Date.now() < deadUntil || (filed && prefs.voiceURI === FILE_VOICE) ? [] : voices.filter(v => v.localService || navigator.onLine).sort((a, b) => (who ? Number(isMale(b) === (who === 'm')) - Number(isMale(a) === (who === 'm')) : 0)).slice(0, 3);
  for (const v of usable) {
    const pitch = who === 'm' && !isMale(v) ? 0.55 : 1;
    let out: Outcome = 'ok';
    for (const part of sentences(speakText(chunks))) {
      out = await utter(part, v, r, mine, moras, !warm ? 2600 : filed ? 1300 : 2200, began, pitch);
      if (out === 'dead' && !filed && !t0) { // 沒有音檔可退：多半是佇列卡住，清空後再給一次機會
        await settle(mine);
        if (mine === ticket) out = await utter(part, v, r, mine, moras, 1500, began, pitch);
      }
      if (out !== 'ok') break;
    }
    if (out === 'ok') return done(v.localService ? 'local' : 'cloud');
    if (out === 'cut' || mine !== ticket) return done('text', true);
    if (out === 'dead') { deadUntil = Date.now() + PENALTY[Math.min(strikes++, PENALTY.length - 1)]; break; } // 整個引擎沒反應，換聲音也沒用
  }
  const out = await playFile(whole, r, mine, began, clip);
  return out === 'fail' ? done('text') : done('file', out === 'cut');
}

/** 只唸其中幾塊（拆句、倒疊練習用） */
export const sayChunks = (whole: Markup, from: number, to: number, opt?: Omit<SayOptions, 'clip'>) =>
  say(whole.replace(/[{}]/g, '').split('/').slice(from, to).join('/'), { ...opt, clip: { whole, from, to } });

/** 使用者裝好語音、按「試聽」時，重新給引擎一次機會 */
export const retryEngine = () => { deadUntil = 0; strikes = 0; searched = false; };

/**
 * 下載全部備援音檔，出國前先存起來。
 * 直接寫進 service worker 用的那個快取：第一次來的時候它還沒接管頁面，光是抓一遍不會被存下來。
 */
/** 全部音檔的大小（MB） */
export const audioSize = async () => Object.values((await audioIndex()).at).reduce((n, v) => n + v[2], 0) / 1e6;

export async function cacheAllAudio(onProgress: (done: number, total: number) => void): Promise<boolean> {
  try {
    const index = await audioIndex();
    const cache = await caches.open(AUDIO_CACHE);
    let n = 0;
    for (const p of index.packs) {
      const url = packUrl(p);
      if (!(await cache.match(url))) await cache.add(url);
      onProgress(++n, index.packs.length);
    }
    return true;
  } catch {
    return false; // 沒有網路、空間不夠，或瀏覽器不給用快取
  }
}
