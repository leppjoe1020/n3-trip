// 日語朗讀。依序嘗試：自然語音（連線）→ 裝置語音 → 其他雲端語音 → 內建音檔 → 只看文字。
// 每一層失敗就往下一層走，畫面永遠拿得到「實際用了哪一層」。
import { parse, plain, speakText } from '../core/ruby.ts';
import { chunkMoras } from '../core/prosody.ts';
import type { Markup } from '../data/types.ts';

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

/* ── 解鎖：iOS 要在點擊當下先出過聲，之後程式才能自己播 ── */
const SILENCE = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';
let player: HTMLAudioElement | null = null;
let unlocked = false;
export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  player ??= new Audio();
  player.src = SILENCE;
  player.play().catch(() => {});
  const s = synth();
  if (!s || s.speaking) return;
  const u = new SpeechSynthesisUtterance('あ');
  u.volume = 0;
  u.rate = 2;
  u.lang = 'ja-JP';
  s.speak(u);
}

/* ── 語音清單 ── */
const isJa = (v: SpeechSynthesisVoice) => /^ja([-_]|$)/i.test(v.lang); // Android 會回傳 ja_JP
const NOVELTY = /Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley/; // iOS 的趣味語音，音調不準
const NATURAL = /natural|neural|premium|enhanced|siri/i;

const score = (v: SpeechSynthesisVoice) =>
  (v.voiceURI === prefs.voiceURI ? 100 : 0) + (NATURAL.test(v.name) ? 10 : 0) + (v.localService ? 5 : 0) - (NOVELTY.test(v.name) ? 20 : 0);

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
let deadUntil = 0; // 引擎叫了不出聲：接下來 5 分鐘直接用備援，不要每句都等逾時
let holding: SpeechSynthesisUtterance | null = null; // 留著參照：Chrome 會把沒人引用的 utterance 回收，onend 就不來了
type Outcome = 'ok' | 'fail' | 'cut' | 'dead';
const wait = (ms: number) => new Promise<void>(ok => setTimeout(ok, ms));

function utter(text: string, voice: SpeechSynthesisVoice, rate: number, mine: number, moras: number, began: () => void): Promise<Outcome> {
  const s = synth()!;
  return new Promise(done => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = 'ja-JP';
    u.rate = rate;
    holding = u;
    let guard: ReturnType<typeof setTimeout>;
    const finish = (r: Outcome) => {
      clearTimeout(guard);
      if (holding === u) holding = null;
      done(mine === ticket ? r : 'cut');
    };
    // 有些環境呼叫後沒聲音也不報錯：2.5 秒沒開始就放棄；開始後太久沒結束也放行，流程才不會卡住
    guard = setTimeout(() => { s.cancel(); finish('dead'); }, 2500);
    u.onstart = () => {
      if (mine === ticket) began();
      clearTimeout(guard);
      guard = setTimeout(() => { s.cancel(); finish('ok'); }, (moras / 3 / rate) * 1000 + 4000);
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

/** clip：只播整句裡的第 from 到 to 塊。索引裡存了每一塊的起訖毫秒 */
async function playFile(text: string, rate: number, mine: number, began: () => void, clip?: { from: number; to: number }): Promise<Outcome> {
  if (import.meta.env.MODE === 'single') return 'fail'; // 單檔版沒有附音檔
  const { default: index } = await import('../data/audio-index.json');
  const at = (index.at as Record<string, number[]>)[text];
  if (!at || (clip && at.length < 3 + clip.to * 2)) return 'fail';
  const buf = await loadPack(index.packs[at[0]]);
  if (!buf) return 'fail';
  if (mine !== ticket) return 'cut';
  const span = clip && { from: at[3 + clip.from * 2] / 1000 + MP3_LEAD, to: at[2 + clip.to * 2] / 1000 + MP3_LEAD + 0.02 };
  const url = URL.createObjectURL(new Blob([buf.slice(at[1], at[1] + at[2])], { type: 'audio/mpeg' }));
  player ??= new Audio();
  const p = player;
  let watch: ReturnType<typeof setInterval> | undefined;
  try {
    return await new Promise<Outcome>(done => {
      p.onended = () => done(mine === ticket ? 'ok' : 'cut');
      p.onpause = () => { if (mine !== ticket) done('cut'); };
      p.onerror = () => done('fail');
      p.onplaying = () => {
        if (mine === ticket) began();
        if (span) watch ??= setInterval(() => { if (p.currentTime >= span.to) { p.pause(); done(mine === ticket ? 'ok' : 'cut'); } }, 15);
      };
      p.src = url;
      if (span) p.currentTime = span.from;
      p.playbackRate = rate;
      p.play().catch(() => done(mine === ticket ? 'fail' : 'cut'));
    });
  } finally {
    clearInterval(watch);
    p.onended = p.onpause = p.onerror = p.onplaying = null;
    URL.revokeObjectURL(url);
  }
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
}

/** 唸一句。回傳實際用了哪一層、唸了多久 */
export async function say(src: Markup, { rate = 1, exact = false, key = src, onStart, clip }: SayOptions = {}): Promise<Spoken> {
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

  const voices = await jaVoices();
  // 剛取消上一句就馬上開口，有些 Chrome 會把新的一句也吃掉，所以隔 60 毫秒
  const gap = cancelledAt + 60 - Date.now();
  if (gap > 0) await wait(gap);
  if (mine !== ticket) return done('text', true);
  // 沒有網路就跳過雲端語音；其餘依分數一個一個試，最多試三個
  const usable = Date.now() < deadUntil ? [] : voices.filter(v => v.localService || navigator.onLine).slice(0, 3);
  for (const v of usable) {
    let out: Outcome = 'ok';
    for (const part of sentences(speakText(chunks))) {
      out = await utter(part, v, r, mine, moras, began);
      if (out !== 'ok') break;
    }
    if (out === 'ok') return done(v.localService ? 'local' : 'cloud');
    if (out === 'cut') return done('text', true);
    if (out === 'dead') { deadUntil = Date.now() + 300_000; break; } // 整個引擎沒反應，換聲音也沒用
  }
  const out = await playFile(plain(clip?.whole ?? src), r, mine, began, clip);
  return out === 'fail' ? done('text') : done('file', out === 'cut');
}

/** 只唸其中幾塊（拆句、倒疊練習用） */
export const sayChunks = (whole: Markup, from: number, to: number, opt?: Omit<SayOptions, 'clip'>) =>
  say(whole.replace(/[{}]/g, '').split('/').slice(from, to).join('/'), { ...opt, clip: { whole, from, to } });

/** 使用者裝好語音、按「試聽」時，重新給引擎一次機會 */
export const retryEngine = () => { deadUntil = 0; searched = false; };

/**
 * 下載全部備援音檔，出國前先存起來。
 * 直接寫進 service worker 用的那個快取：第一次來的時候它還沒接管頁面，光是抓一遍不會被存下來。
 */
export async function cacheAllAudio(onProgress: (done: number, total: number) => void): Promise<boolean> {
  try {
    const { default: index } = await import('../data/audio-index.json');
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
